// Structured presets: the person sets the structure (blocks, times, switches) and this fills in the
// actual workout. Everything it can pick lives in data.js, so new exercises, gear or combos need no code here.
import { EXERCISES, SLOTS, EASY_AREAS, STRUCTURED_PRESETS, READY_MADE, BLOCK_KINDS, REST_FOCUS, BASE_CONFIG, GOALS, FOCI, PUNCHES, DEFENSE, COMBO_LIBRARY, NO_PUNCH_LIBRARY, MY_COMBOS, MOTIVATION, LEVELS, ALLOWED_GEAR, fitsPerson } from './data.js';
import { INTENSITY, mulberry32, makeBag, parseCombo, describeItems, buildCombatRound, exerciseCues } from './generator.js';

const HEAT = { light: 1, moderate: 2, high: 3, extreme: 3 };
// Tokens (punches + moves) per combo at each stage of the workout.
const COMBO_LEN = { light: [2, 3], moderate: [2, 4], high: [3, 6], extreme: [3, 6] };

// ---------- where workouts come from ----------
// Built-in presets, ready-made ones, and the person's own (registered by the app when it loads or saves them).
const mine = new Map();
export function registerWorkouts(list) { mine.clear(); list.forEach((p) => mine.set(p.id, p)); }
export function registerDraft(p) { mine.set(p.id, p); }
export const presetById = (id) => mine.get(id) || STRUCTURED_PRESETS[id] || READY_MADE.find((p) => p.id === id);

export function presetConfig(id, saved = {}) {
  const c = { ...BASE_CONFIG, ...presetById(id).config, ...saved };
  return { ...c, gear: c.gear.filter((g) => ALLOWED_GEAR.includes(g)) };
}

const sum = (list) => list.reduce((t, x) => t + x, 0);
// Whole minutes that add up to total, close to the wanted shares, each at least its minimum.
function shareOut(total, wants, least) {
  const all = sum(wants) || 1;
  const out = wants.map((w, i) => Math.max(least[i], Math.floor((w / all) * total)));
  for (let guard = 0; sum(out) !== total && guard < 500; guard++) {
    const up = sum(out) < total;
    let best = -1; let gap = -Infinity;
    wants.forEach((w, i) => {
      if (!up && out[i] <= least[i]) return;
      const g = ((w / all) * total - out[i]) * (up ? 1 : -1);
      if (g > gap) { gap = g; best = i; }
    });
    if (best < 0) break;
    out[best] += up ? 1 : -1;
  }
  return out;
}

// Fit a list of blocks to a new total. The easy blocks (warm-up, stretching) stay as they are unless time is short.
// A block that can't get its minimum is left out.
export function scaleBlocks(blocks, total) {
  let list = blocks.filter((b) => BLOCK_KINDS[b.k]);
  if (sum(list.map((b) => b.min)) === total) return list;
  const least = (b) => BLOCK_KINDS[b.k].least;
  while (list.length > 1 && sum(list.map(least)) > total) list = list.slice(0, list.findLastIndex((b) => !BLOCK_KINDS[b.k].easy || list.every((x) => BLOCK_KINDS[x.k].easy))).concat(list.slice(list.findLastIndex((b) => !BLOCK_KINDS[b.k].easy || list.every((x) => BLOCK_KINDS[x.k].easy)) + 1));
  const isEasy = (b) => BLOCK_KINDS[b.k].easy;
  const main = list.filter((b) => !isEasy(b));
  if (!main.length) { const m = shareOut(total, list.map((b) => b.min), list.map(least)); return list.map((b, i) => ({ ...b, min: m[i] })); }
  const easyList = list.filter(isEasy);
  const easyNow = sum(easyList.map((b) => b.min));
  const easyWant = Math.max(sum(easyList.map(least)), Math.min(easyNow, Math.round(total * 0.35), total - sum(main.map(least))));
  const em = shareOut(easyWant, easyList.map((b) => b.min), easyList.map(least));
  const mm = shareOut(total - sum(em), main.map((b) => b.min), main.map(least));
  return list.map((b) => ({ ...b, min: isEasy(b) ? em[easyList.indexOf(b)] : mm[main.indexOf(b)] }));
}

// A sensible structure for a goal and a time.
export function blocksForGoal(goalId, total) {
  const g = GOALS.find((x) => x.id === goalId) || GOALS[GOALS.length - 1];
  return blocksFor(g.main, total);
}
export function blocksFor(main, total) {
  const warm = total < 15 ? 2 : total < 25 ? 3 : total < 45 ? 4 : 5;
  const cool = total < 15 ? 2 : total < 45 ? 3 : 5;
  const loosen = total >= 45 && !main.mobility ? 5 : 0;
  const left = total - warm - cool - loosen;
  // short workouts keep only the most important blocks
  const keys = Object.keys(main).sort((a, b) => main[b] - main[a]).slice(0, Math.max(1, Math.floor(left / 4)));
  const kept = Object.keys(main).filter((k) => keys.includes(k));
  const mins = shareOut(left, kept.map((k) => main[k]), kept.map((k) => BLOCK_KINDS[k].least));
  return [...(loosen ? [{ k: 'mobility', min: loosen }] : []), { k: 'warmup', min: warm }, ...kept.map((k, i) => ({ k, min: mins[i] })), { k: 'cooldown', min: cool }];
}

// Saved blocks ({ k, min }) -> blocks with everything the builder below needs.
export function presetBlocks(preset, cfg) {
  if (!preset.blocks[0]?.k) return preset.blocks;
  return scaleBlocks(preset.blocks, cfg.totalMin).map((b, i) => {
    const kind = BLOCK_KINDS[b.k]; const out = { ...kind, id: `${b.k}-${i}`, sec: b.min * 60 };
    if (kind.type === 'slots') out.slots = Array.from({ length: b.min }, (_, n) => kind.slots[n % kind.slots.length]);
    if (kind.type === 'circuit') { out.work = cfg.work; out.rest = cfg.workRest; }
    return out;
  });
}

// ---------- timing ----------
const isMain = (b) => ['rounds', 'format', 'circuit'].includes(b.type);
const restIsActive = (cfg, i) => (cfg.restType === 'full' ? false : cfg.restType === 'mix' ? i % 2 === 0 : true);

function planRoundsBlock(sec, c, last) {
  const time = (n) => n * c.roundSec + (n - 1) * c.restSec + (c.water ? Math.floor((n - 1) / c.waterEvery) * c.waterSec : 0);
  let n = 1;
  while (time(n + 1) <= sec) n++;
  const dur = Math.min(c.roundSec, sec); // a block shorter than one round is one short round
  let left = sec - (n === 1 ? dur : time(n));
  // finish on a rest when it fits; a plain rest only makes sense if something follows
  const tail = c.restSec > 0 && left >= c.restSec && (restIsActive(c, n - 1) || !last);
  if (tail) left -= c.restSec;
  return { rounds: n, tail, dur, left };
}

// EMOM, AMRAP, Tabata and circuits: how many fit and how long each lasts. gap = breather before another hard block.
function planSets(b, sec, gap) {
  if (b.type === 'circuit') {
    const g = gap ? b.rest : 0;
    const n = Math.max(1, Math.floor((sec - g + b.rest) / (b.work + b.rest)));
    return { sets: 1, rounds: n, dur: b.work, gap: g, left: sec - (n * b.work + (n - 1) * b.rest + g) };
  }
  const main = sec - gap;
  if (b.format === 'tabata') {
    const set = b.reps * (b.work + b.rest) - b.rest;
    const sets = Math.max(1, Math.floor((main + b.between) / (set + b.between)));
    const reps = sets > 1 || set <= main ? b.reps : Math.max(1, Math.floor((main + b.rest) / (b.work + b.rest)));
    return { sets, reps, rounds: sets * reps, dur: b.work, gap, left: main - (sets * (reps * (b.work + b.rest) - b.rest) + (sets - 1) * b.between) };
  }
  if (b.format === 'emom') {
    const mins = Math.max(1, Math.floor(main / 60));
    return { sets: Math.ceil(mins / b.chunk), rounds: mins, dur: 60, gap, left: main - mins * 60 };
  }
  const sets = Math.ceil(main / b.longest);
  const dur = Math.floor((main - (sets - 1) * b.between) / sets);
  return { sets, rounds: sets, dur, gap, left: main - (sets * dur + (sets - 1) * b.between) };
}

// Works out what fits in each block. Spare seconds go to the stretch blocks, or to an easy finish if there are none,
// so the workout always lasts exactly the time picked.
export function planBlocks(preset, cfg) {
  const blocks = presetBlocks(preset, cfg);
  const secs = Object.fromEntries(blocks.filter((b) => b.sec || b.slots).map((b) => [b.id, b.type === 'slots' ? b.slots.length * b.each : b.sec]));
  const parts = {};
  let left = 0;
  blocks.forEach((b, i) => {
    if (!isMain(b)) return;
    // a preset with its own block list has one main block that takes whatever time is left
    secs[b.id] ??= cfg.totalMin * 60 - sum(Object.values(secs));
    const next = blocks[i + 1];
    const p = b.type === 'rounds' ? planRoundsBlock(secs[b.id], cfg, !next) : planSets(b, secs[b.id], next && isMain(next) ? 30 : 0);
    parts[b.id] = p; left += p.left;
  });
  const flex = blocks.filter((b) => b.type === 'moves');
  let rest = left;
  flex.forEach((b, i) => {
    const share = i === flex.length - 1 ? rest : Math.floor(rest / (flex.length - i) / 5) * 5;
    secs[b.id] += share; rest -= share;
  });
  const all = Object.values(parts);
  return { blocks, secs, parts, finish: flex.length ? 0 : left, rounds: sum(all.map((p) => p.rounds)), dur: all[0]?.dur, boxing: sum(blocks.filter((b) => b.type === 'rounds').map((b) => parts[b.id].rounds)) };
}

// One workout per day: looking at it and starting it give the same one. Starting it (or Shuffle) moves on.
export function daySeed(recent = [], date = new Date()) {
  let h = 2166136261;
  for (const ch of `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}|${[...(recent[0]?.combos || []), ...(recent[0]?.combos?.length ? [] : recent[0]?.exercises || [])].join()}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

export function buildStructured(id, cfg, appSettings = {}, recent = [], seed = (Date.now() ^ (Math.random() * 1e9)) >>> 0) {
  const preset = presetById(id);
  // app-wide switches, plus anything this workout adds on top
  const settings = { ...appSettings, quiet: !!(appSettings.quiet || cfg.quiet), small: !!(appSettings.small || cfg.small),
    adjust: Math.max(-2, Math.min(2, (appSettings.adjust || 0) + (cfg.adjust || 0))),
    never: [...(appSettings.never || []), ...(cfg.never || [])], always: [...(appSettings.always || []), ...(cfg.always || [])] };
  const rng = mulberry32(seed);
  const cueRng = mulberry32(seed + 1); // kept apart, so voice settings never change which exercises get picked
  const adjust = settings.adjust || 0; // -2 easier to +2 harder, from how the last workouts were rated
  const levelIdx = LEVELS.indexOf(cfg.level);
  const recentEx = new Set(recent.flatMap((r) => r.exercises || []));
  const recentCombos = new Set(recent.flatMap((r) => r.combos || []));
  const used = { exercises: new Map(), combos: new Map() }; // name -> times used in this workout
  const bags = Object.fromEntries(['light', 'moderate', 'high'].map((k) => [k, makeBag(cueRng, [...MOTIVATION.general, ...(MOTIVATION[k === 'high' ? 'push' : k] || [])])]));
  const lightBag = makeBag(cueRng, MOTIVATION.light);
  const ctxFor = (intensity) => ({ rng: cueRng, cfg: { level: cfg.level, intensity }, settings, motivBag: bags[intensity], lightBag });

  // ----- areas to go easy on -----
  const easy = () => EASY_AREAS.filter((a) => cfg.easy.includes(a.id));
  const sore = () => easy().find((a) => a.area === 'arm');
  const bothArms = () => easy().filter((a) => a.area === 'arm').length > 1;
  const other = { left: 'right', right: 'left' };
  const handSide = (n) => (PUNCHES[n].hand === 'lead') === (cfg.stance !== 'southpaw') ? 'left' : 'right';
  const exerciseOk = (e, ignoreLists = false) => fitsPerson(e, { ...settings, easy: cfg.easy, skip: ignoreLists ? [] : cfg.skip, never: ignoreLists ? [] : settings.never });
  const softKnees = () => easy().some((a) => a.area === 'knee');
  const comboOk = (items) => {
    const arms = easy().filter((a) => a.area === 'arm').map((a) => a.side);
    if (softKnees() && items.some((x) => ['duck', 'roll', 'rollroll'].includes(x.key))) return false;
    return !items.some((x) => (x.type === 'p' ? arms.includes(handSide(x.n)) : arms.length && ['block', 'parry', 'catch'].includes(x.key)));
  };
  const fill = (s) => s.replace(/\{(good|sore)\}/g, (_, k) => (k === 'sore' ? sore().side : other[sore().side])).replace(/^./, (c) => c.toUpperCase());

  // ----- picking: lowest penalty wins, ties are random -----
  function choose(list, penalty) {
    let best = null; let score = Infinity;
    for (const x of list) {
      const p = penalty(x) + rng();
      if (p < score) { score = p; best = x; }
    }
    return best;
  }
  const bump = (map, k) => map.set(k, (map.get(k) || 0) + 1);

  // Exercises the person always wants go first, the first time they fit.
  const wanted = (e) => (settings.always.includes(e.name) && !used.exercises.get(e.name) ? -500 : 0);
  const MOVE_CATS = ['calisthenics', 'strength', 'conditioning'];
  const gearOk = (e) => (e.gear || []).every((g) => cfg.gear.includes(g));
  let lastPicked = null;
  // When sore areas, switches and never-lists leave nothing, widen the search step by step instead of failing.
  function widen(place) {
    const moves = (loose) => MOVE_CATS.flatMap((c) => EXERCISES[c]).filter((e) => e.group && e.lvl <= levelIdx && gearOk(e) && (!e.where || e.where === place) && exerciseOk(e, loose));
    const notLast = (l) => l.filter((e) => e.name !== lastPicked);
    for (const l of [moves(false), moves(true), EXERCISES.mobility.filter((e) => e.pos === 1 && exerciseOk(e, true)), EXERCISES.cooldown.filter((e) => e.pos === 0 && !e.loud)]) if (notLast(l).length) return notLast(l);
    return EXERCISES.cooldown;
  }

  function pickExercise(slot, maxHeat, avoid = [], place = 'rest') {
    const { cats, groups } = SLOTS[slot];
    let pool = cats.flatMap((c) => EXERCISES[c]).filter((e) => e.lvl <= levelIdx && gearOk(e) && exerciseOk(e) && (!e.where || e.where === place)
      && (!groups || groups.includes(e.group)) && (e.group || !MOVE_CATS.some((c) => cats.includes(c))));
    if (!pool.some((e) => e.name !== lastPicked)) pool = widen(place);
    // drop what is being swapped out first, then anything too hard for this point in the workout
    for (const skip of [[lastPicked], [...avoid, lastPicked]]) { const others = pool.filter((e) => !skip.includes(e.name)); if (others.length) pool = others; }
    const cool = pool.filter((e) => (e.heat || 1) <= maxHeat || wanted(e));
    if (cool.length) pool = cool;
    const e = choose(pool, (x) => (used.exercises.get(x.name) || 0) * 100 + (x.name === lastPicked ? 1e4 : 0) + (recentEx.has(x.name) ? 10 : 0) + Math.max(0, maxHeat - (x.heat || 1)) * 4 + wanted(x));
    bump(used.exercises, e.name);
    lastPicked = e.name;
    return e;
  }
  const timed = (e, start, dur, pace, slot) => ({
    key: e.name, name: e.oneArm ? fill(e.name) : e.name, cue: e.oneArm ? fill(e.cue) : e.cue,
    calls: e.calls?.map(([t, s]) => [t, e.oneArm ? fill(s) : s]), sided: e.sided, start, dur, pace, slot,
  });

  function pickCombo(intensity, avoid = []) {
    const len = { short: -1, long: 1 }[cfg.comboLen] || 0;
    const lo = Math.max(1, COMBO_LEN[intensity][0] + len); const hi = COMBO_LEN[intensity][1] + len * 2;
    const own = MY_COMBOS.map((text) => ({ text, items: parseCombo(text), own: true })).filter((c) => c.items && comboOk(c.items));
    const library = [...COMBO_LIBRARY, ...(bothArms() ? NO_PUNCH_LIBRARY : [])].map((text) => ({ text, items: parseCombo(text) }))
      .filter((c) => comboOk(c.items) && c.items.every((x) => x.type === 'p' || DEFENSE[x.key].minLevel <= levelIdx));
    const all = cfg.comboMode === 'mine' && own.length ? own : [...own, ...library.filter((c) => !own.some((o) => o.text === c.text))];
    // full combos when both arms are fine; one-hand lines are there for resting an arm
    const both = (c) => new Set(c.items.filter((x) => x.type === 'p').map((x) => PUNCHES[x.n].hand)).size === 2;
    const punches = (c) => c.items.some((x) => x.type === 'p');
    let pool = bothArms() ? all : sore() ? all.filter(punches) : all.filter((c) => c.own || both(c));
    const others = pool.filter((c) => !avoid.includes(c.text));
    if (others.length) pool = others;
    const max = Math.max(2, Math.min(hi, [3, 5, 6][levelIdx] + Math.max(0, len) * 2));
    const c = choose(pool, (x) => (used.combos.get(x.text) || 0) * 100 + (recentCombos.has(x.text) ? 10 : 0) - (x.own ? 5 : 0)
      + (Math.max(0, lo - x.items.length) + Math.max(0, x.items.length - max)) * (x.own ? 0 : 25));
    bump(used.combos, c.text);
    return c;
  }

  // ----- blocks -> rounds the engine can run -----
  const plan = planBlocks(preset, cfg);
  const rounds = [];

  function movesRound(b) {
    const dur = plan.secs[b.id];
    const n = dur < 45 ? 1 : Math.max(2, Math.round(dur / b.each));
    const seen = new Set();
    const gather = (cat) => EXERCISES[cat].filter((e) => e.lvl <= levelIdx && exerciseOk(e) && !seen.has(e.name) && seen.add(e.name));
    const pool = gather(b.category);
    const isMiddle = (e) => e.pos === 1 || e.pos === 2;
    let middle = pool.filter(isMiddle);
    if (b.category === 'mobility' && n > middle.length) middle = [...middle, ...gather('cooldown').filter(isMiddle)];
    if (!middle.length) middle = EXERCISES.cooldown.filter((e) => e.pos === 0 && !e.loud);
    const pickMoveIn = (list) => { const e = choose(list, (x) => (recentEx.has(x.name) ? 0.6 : 0)); bump(used.exercises, e.name); return e; };
    // start moving and finish on breathing where the category has those
    const edge = (pos, room) => { const l = pool.filter((e) => e.pos === pos); return l.length && room ? [pickMoveIn(l)] : []; };
    const first = edge(0, n > 0); const last = edge(3, n > first.length);
    const chosen = [...first];
    // a long block goes through the list again instead of holding one stretch for minutes
    while (chosen.length + last.length < n) {
      const pass = [];
      while (pass.length < middle.length && chosen.length + pass.length + last.length < n) pass.push(pickMoveIn(middle.filter((x) => !pass.includes(x))));
      chosen.push(...pass.sort((x, y) => x.pos - y.pos));
    }
    chosen.push(...last);
    // whole seconds that add up exactly
    const cut = (i) => Math.round((i * dur) / chosen.length);
    return { block: b.id, category: b.category, kind: 'exercise', title: b.title, focus: '', dur, gentle: true,
      exercises: chosen.map((e, i) => timed(e, cut(i), cut(i + 1) - cut(i), 'Easy pace', null)) };
  }

  let boxed = 0; // boxing rounds so far, across blocks
  function comboRound(b, dur) {
    const i = boxed++;
    const f = plan.boxing > 1 ? i / (plan.boxing - 1) : 0;
    // rated hard: longer at each easier stage. Rated easy: the hard rounds start sooner.
    const intensity = cfg.ramp === 'steady' ? (adjust > 0 ? 'high' : 'moderate')
      : cfg.ramp === 'intervals' ? (i % 2 ? 'high' : i ? 'moderate' : 'light')
        : b.ramp.find(([to], k) => { const x = k === b.ramp.length - 1 ? 1 : to * (1 - 0.25 * adjust); return f <= (x > 0.95 ? 1 : x); })[1];
    const r = { block: b.id, category: b.category, kind: 'combat', title: b.title, dur, number: i + 1, intensity, counted: true, mixed: !!b.mixed || cfg.comboMode === 'mix' };
    return callCombos(r);
  }
  // Mixed rounds call something new each time. With a sore arm or knee every call has to be checked, so those get one safe combo.
  function callCombos(r, avoid = []) {
    if (!r.mixed || sore() || softKnees()) return setCombo(r, pickCombo(r.intensity, avoid));
    const list = FOCI[r.category]; const others = list.filter((x) => x.name !== r.focus);
    const f = (others.length ? others : list)[Math.floor(rng() * (others.length || list.length))];
    r.combo = null; r.drill = null; r.tip = '';
    r.focus = f.name; r.focusMod = { ...f.mod, len: (f.mod?.len || 0) + ({ short: -1, long: 1 }[cfg.comboLen] || 0) };
    r.nextSay = `round ${r.number}. ${r.title}, ${f.name}.`;
    r.speechMul = INTENSITY[r.intensity].speech;
    r.cues = buildCombatRound(ctxFor(r.intensity), r);
    return r;
  }
  function setCombo(r, combo) {
    r.combo = combo.text; r.drill = combo.items;
    r.focus = describeItems(combo.items).text;
    r.tip = bothArms() ? 'Hands resting by your chin. No punches.' : sore() ? `Keep the ${sore().side} hand resting by your chin.` : r.number === 1 ? 'Stay on your toes between combos.' : '';
    r.nextSay = `round ${r.number}. ${describeItems(combo.items).say}.`;
    r.speechMul = INTENSITY[r.intensity].speech;
    r.cues = buildCombatRound(ctxFor(r.intensity), r);
    return r;
  }

  // ----- EMOM, AMRAP, Tabata -----
  function pickMove(groups, needReps, avoid = []) {
    const fits = (loose) => MOVE_CATS.flatMap((c) => EXERCISES[c]).filter((e) => e.group && e.lvl <= levelIdx && !e.sided && gearOk(e) && (!e.where || e.where === 'rest') && exerciseOk(e, loose) && (!needReps || e.reps));
    let all = fits(false).filter((e) => !avoid.includes(e.name));
    if (!all.length) all = [fits(false), fits(true)].find((l) => l.length) || (needReps ? [{ ...EXERCISES.cooldown.find((e) => e.pos === 0 && !e.loud), reps: 20, group: 'cardio' }] : widen('rest'));
    const own = all.filter((e) => groups.includes(e.group));
    // never the same move twice in a row: with only one left that fits, borrow from the other groups
    const pool = own.some((e) => e.name !== lastPicked) ? own : all;
    const e = choose(pool, (x) => (used.exercises.get(x.name) || 0) * 100 + (x.name === lastPicked ? 1e4 : 0) + (recentEx.has(x.name) ? 10 : 0) + (3 - (x.heat || 1)) * 3 + wanted(x));
    bump(used.exercises, e.name); lastPicked = e.name;
    return e;
  }
  const repsOf = (e) => Math.max(4, 2 * Math.round((e.reps * [0.7, 1, 1.3][levelIdx] * (1 + 0.1 * adjust)) / 2));
  const counted = (e) => `${repsOf(e)} ${e.name.toLowerCase()}`;
  function pickMoves(list) {
    const out = [];
    list.forEach((groups) => out.push(pickMove(groups, true, out.map((e) => e.name))));
    return out;
  }
  function fillFormat(r, e) { // tabata interval or EMOM minute
    const x = timed(e, 0, r.dur, r.fmt === 'tabata' ? 'All out' : r.fmt === 'emom' ? 'Then rest until the bell' : 'Strong pace', null);
    r.exercises = [r.fmt === 'emom' ? { ...x, name: counted(e) } : x];
    r.nextSay = r.exercises[0].name;
    r.cues = null;
  }
  function fillAmrap(r, moves) {
    r.moves = moves.map((e) => ({ key: e.name, name: counted(e), group: e.group }));
    const list = r.moves.map((m) => m.name).join(', ');
    r.exercises = [{ key: null, name: r.moves.map((m) => m.name).join('\n'), cue: '', start: 0, dur: r.dur, pace: '' }];
    r.nextSay = `AMRAP. ${list}`;
    const m = Math.floor(r.dur / 60); const s = r.dur % 60;
    const cues = [{ t: 0.6, kind: 'exercise', text: 'AMRAP', sub: '', say: `As many rounds as you can in ${m} minutes${s ? ` ${s}` : ''}. ${list}. Then start again.` }];
    for (let t = 80; t < r.dur - 75; t += 80) { const say = bags.high(); cues.push({ t, kind: 'motivation', text: say, sub: '', say }); }
    cues.push({ t: r.dur - 60, kind: 'time', text: 'Last minute', sub: '', say: 'Last minute. Keep moving.' }, { t: r.dur - 10, kind: 'time', text: '10 seconds', sub: '', say: 'Ten seconds.' });
    r.cues = cues;
  }
  function formatRounds(b) {
    const part = plan.parts[b.id];
    const base = { block: b.id, category: b.category, kind: 'exercise', focus: '', fmt: b.format || 'circuit', intensity: 'high', counted: true, title: b.title };
    if (b.type === 'circuit') {
      for (let k = 0; k < part.rounds; k++) {
        // one group per interval, taking turns, so a full body block is never three leg moves in a row
        const r = { ...base, set: b.id, n: 1, dur: b.work, label: `${b.title} ${k + 1} / ${part.rounds}`, groups: [b.groups[k % b.groups.length]], restAfter: k < part.rounds - 1 ? b.rest : 0 };
        fillFormat(r, pickMove(r.groups, false)); rounds.push(r);
      }
    } else if (b.format === 'tabata') {
      for (let k = 0; k < part.sets; k++) {
        const pair = b.pairs[k % b.pairs.length];
        const one = pickMove(pair[0], false); const two = pickMove(pair[1], false, [one.name]);
        for (let j = 0; j < part.reps; j++) {
          const last = j === part.reps - 1;
          const r = { ...base, set: `${b.id}.${k}`, n: k + 1, dur: b.work, label: `Set ${k + 1} · ${j + 1} / ${part.reps}`, groups: pair[j % 2], restAfter: !last ? b.rest : k < part.sets - 1 ? b.between : 0 };
          fillFormat(r, j % 2 ? two : one); rounds.push(r);
        }
      }
    } else if (b.format === 'emom') {
      let moves;
      for (let k = 0; k < part.rounds; k++) {
        if (k % b.chunk === 0) moves = pickMoves(b.moves);
        const r = { ...base, set: `${b.id}.${Math.floor(k / b.chunk)}`, n: Math.floor(k / b.chunk) + 1, dur: 60, label: `Minute ${k + 1} / ${part.rounds}`, groups: b.moves[k % b.moves.length] };
        fillFormat(r, moves[k % moves.length]); rounds.push(r);
      }
    } else {
      for (let k = 0; k < part.sets; k++) {
        const r = { ...base, set: `${b.id}.${k}`, n: k + 1, dur: part.dur, label: part.sets > 1 ? `AMRAP ${k + 1} / ${part.sets}` : 'AMRAP', want: b.moves, restAfter: k < part.sets - 1 ? b.between : 0, done: 0 };
        fillAmrap(r, pickMoves(b.moves)); rounds.push(r);
      }
    }
    if (part.gap) rounds[rounds.length - 1].restAfter = part.gap;
  }

  plan.blocks.forEach((b) => {
    if (b.type === 'moves') rounds.push(movesRound(b));
    else if (b.type === 'format' || b.type === 'circuit') formatRounds(b);
    else if (b.type === 'slots') {
      rounds.push({ block: b.id, category: b.category, kind: 'exercise', title: b.title, focus: '', dur: plan.secs[b.id], gentle: true, maxHeat: b.maxHeat,
        exercises: b.slots.map((slot, i) => timed(pickExercise(slot, b.maxHeat, [], 'warmup'), i * b.each, b.each, 'Warm-up pace', slot)) });
    } else {
      const part = plan.parts[b.id];
      const order = REST_FOCUS[cfg.restFocus]?.slots || (cfg.gear.length && b.restsWithGear) || b.rests;
      for (let i = 0; i < part.rounds; i++) {
        const r = comboRound(b, part.dur);
        rounds.push(r);
        const last = i === part.rounds - 1;
        if (last && !part.tail) continue;
        let holder = r; // the round that carries the water break
        if (cfg.restSec && restIsActive(cfg, i)) {
          const slot = order[i % order.length];
          const heat = HEAT[r.intensity];
          holder = { block: 'active', category: 'conditioning', kind: 'exercise', title: 'Active rest', focus: '', dur: cfg.restSec, active: true, maxHeat: heat, intensity: r.intensity,
            exercises: [timed(pickExercise(slot, heat), 0, cfg.restSec, INTENSITY[r.intensity].pace, slot)] };
          rounds.push(holder);
        } else r.restAfter = cfg.restSec;
        if (cfg.water && (i + 1) % cfg.waterEvery === 0 && !last) { holder.restAfter = (holder.restAfter || 0) + cfg.waterSec; holder.water = true; }
      }
    }
  });
  if (plan.finish) { plan.secs.finish = plan.finish; rounds.push(movesRound({ id: 'finish', category: 'cooldown', title: 'Easy finish', each: 40 })); }

  // ----- names, numbers and the "what's next" lines -----
  const roundCount = rounds.filter((r) => r.counted).length;
  function nextLine(i) {
    const nx = rounds[i + 1];
    if (!nx) return null;
    if (rounds[i].water) return { text: 'Next: water break', say: 'Water break next.' };
    if (nx.fmt) return { text: `Next: ${nx.fmt === 'amrap' ? 'AMRAP' : nx.nextSay}`, say: `Next, ${nx.fmt === 'amrap' ? 'the main circuit' : nx.nextSay}.` };
    if (nx.kind === 'combat') return { text: `Next: round ${nx.number} · ${nx.focus}`, say: `Next, ${nx.nextSay}` };
    return { text: `Next: ${nx.title}`, say: `${nx.title} next.` };
  }
  function cueRound(i) {
    const r = rounds[i];
    if (r.kind === 'combat' || r.fmt === 'amrap') return;
    if (r.fmt) {
      r.cues = exerciseCues(ctxFor('high'), r.exercises, { dur: r.dur, outro: r.fmt === 'emom' || (r.fmt === 'circuit' && r.restAfter < 15) ? nextLine(i) : null });
      return;
    }
    r.cues = exerciseCues(ctxFor(r.intensity || 'light'), r.exercises, { dur: r.dur, gentle: r.gentle, intro: r.active ? 'Time! ' : `${r.title}. `, outro: nextLine(i) });
  }
  function link() {
    rounds.forEach((r, i) => {
      r.restAfter ??= 0;
      r.countdown = r.kind !== 'combat';
      if (r.kind !== 'combat' && !r.fmt) { r.counted = false; r.nextSay = r.title; }
      if (!r.fmt) r.label = r.kind === 'combat' ? `Round ${r.number} / ${plan.boxing}` : r.title;
      const nx = nextLine(i);
      if (r.kind !== 'combat') {
        const out = r.cues?.find((c) => c.outro);
        if (!r.cues) cueRound(i); else if (out && nx) Object.assign(out, nx);
      }
      r.upNext = r.water ? 'Water break' : (r.fmt || r.kind === 'combat') && r.restAfter ? 'Rest' : rounds[i + 1]?.fmt ? (rounds[i + 1].moves ? 'AMRAP' : rounds[i + 1].nextSay) : rounds[i + 1] ? (rounds[i + 1].kind === 'combat' ? `Round ${rounds[i + 1].number} · ${rounds[i + 1].focus}` : rounds[i + 1].active ? rounds[i + 1].exercises[0].name : rounds[i + 1].title) : 'Finish';
    });
  }
  link();

  // Swap one thing for something similar. exIdx matters for blocks with several exercises.
  function swap(i, exIdx = 0) {
    const r = rounds[i];
    if (r.fmt === 'amrap') { // a new circuit
      const old = r.moves.map((m) => m.key);
      const next = [];
      r.want.forEach((groups) => { const e = pickMove(groups, true, [...old, ...next.map((x) => x.name)]) || pickMove(groups, true, next.map((x) => x.name)); next.push(e); });
      fillAmrap(r, next); r.done = 0;
      link();
      return 'a new circuit';
    }
    if (r.fmt) { // the move is replaced everywhere it comes up again in this set
      const key = r.exercises[0].key;
      const e = pickMove(r.groups, r.fmt === 'emom', r.fmt === 'circuit' ? [key, rounds[i - 1]?.exercises?.[0].key, rounds[i + 1]?.exercises?.[0].key] : [...new Set(rounds.filter((x) => x.fmt && x.set === r.set).map((x) => x.exercises[0].key))]);
      if (!e || e.name === key) return null;
      if (r.fmt === 'circuit') { fillFormat(r, e); link(); return r.exercises[0].name; }
      rounds.forEach((x, k) => { if (k >= i && x.fmt && x.set === r.set && x.exercises[0].key === key) fillFormat(x, e); });
      link();
      return r.exercises[0].name;
    }
    if (r.kind === 'combat') callCombos(r, [r.combo]);
    else {
      const cur = r.exercises[exIdx];
      let e;
      // not what the rests around it already have
      const near = r.active ? [-2, -1, 1, 2].flatMap((d) => (rounds[i + d]?.active || rounds[i + d]?.fmt === 'circuit' ? [rounds[i + d].exercises[0].key] : [])) : [];
      if (cur.slot) e = pickExercise(cur.slot, r.maxHeat, [cur.key, ...near], r.block.startsWith('warmup') ? 'warmup' : 'rest');
      else {
        const all = EXERCISES[r.category].filter((x) => x.name !== cur.key && x.lvl <= levelIdx);
        const same = EXERCISES[r.category].find((x) => x.name === cur.key);
        const fit = all.filter((x) => exerciseOk(x));
        const free = fit.filter((x) => !r.exercises.some((y) => y.key === x.name));
        const beside = [r.exercises[exIdx - 1]?.key, r.exercises[exIdx + 1]?.key];
        const isMiddle = (x) => x.pos === 1 || x.pos === 2;
        // same kind of stretch, then any unused one, then a repeat that isn't next to itself
        const list = [free.filter((x) => x.pos === same?.pos), free.filter(isMiddle), fit.filter((x) => isMiddle(x) && !beside.includes(x.name)), fit, all.filter((x) => exerciseOk(x, true))].find((l) => l.length);
        if (!list) return null;
        e = choose(list, () => 0);
      }
      r.exercises[exIdx] = timed(e, cur.start, cur.dur, cur.pace, cur.slot);
      cueRound(i);
    }
    link();
    return r.kind === 'combat' ? r.focus : r.exercises[exIdx].name;
  }

  // Turn an "easy on" area on or off part way through: only what no longer fits is replaced.
  function setEasy(list, from = 0, exFrom = 0) {
    cfg.easy = list;
    const lib = Object.values(EXERCISES).flat();
    for (let i = from; i < rounds.length; i++) {
      const r = rounds[i];
      if (r.moves) {
        if (r.moves.some((m) => !exerciseOk(lib.find((e) => e.name === m.key)))) swap(i);
      } else if (r.kind === 'combat' && !r.drill) {
        if (sore() || softKnees()) callCombos(r);
      } else if (r.kind === 'combat') {
        const oneHand = new Set(r.drill.filter((x) => x.type === 'p').map((x) => PUNCHES[x.n].hand)).size === 1;
        if (!comboOk(r.drill) || (!sore() && oneHand)) setCombo(r, pickCombo(r.intensity, [r.combo]));
      } else {
        r.exercises.forEach((x, k) => { if ((i > from || k >= exFrom) && !exerciseOk(lib.find((e) => e.name === x.key))) swap(i, k); });
      }
    }
    link();
  }

  return {
    seed, preset: id, title: preset.name, level: cfg.level, rounds, roundCount, layout: plan,
    config: { ...cfg, intensity: preset.intensity || { steady: 'steady', intervals: 'intervals' }[cfg.ramp] || 'builds up', categories: [...new Set(rounds.map((r) => r.category))], warmup: true },
    totalSec: rounds.reduce((s, r) => s + r.dur + r.restAfter, 0),
    speechMul: 1, createdAt: Date.now(), swap, setEasy,
    get used() { return { exercises: rounds.flatMap((r) => [...(r.moves || []), ...(r.exercises || [])].map((e) => e.key).filter(Boolean)), combos: rounds.filter((r) => r.combo).map((r) => r.combo) }; },
  };
}

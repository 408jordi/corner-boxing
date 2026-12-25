// Structured presets: the person sets the structure (blocks, times, switches) and this fills in the
// actual workout. Everything it can pick lives in data.js, so new exercises, gear or combos need no code here.
import { EXERCISES, SLOTS, EASY_AREAS, STRUCTURED_PRESETS, PUNCHES, DEFENSE, COMBO_LIBRARY, MOTIVATION, LEVELS, ALLOWED_GEAR, noiseOk } from './data.js';
import { INTENSITY, mulberry32, makeBag, parseCombo, describeItems, buildCombatRound, exerciseCues } from './generator.js';

const HEAT = { light: 1, moderate: 2, high: 3, extreme: 3 };
// Tokens (punches + moves) per combo at each stage of the workout.
const COMBO_LEN = { light: [2, 3], moderate: [2, 4], high: [3, 6], extreme: [3, 6] };

export function presetConfig(id, saved = {}) {
  const c = { ...STRUCTURED_PRESETS[id].config, ...saved };
  return { ...c, gear: c.gear.filter((g) => ALLOWED_GEAR.includes(g)) };
}

const roundsTime = (n, c) => n * c.roundSec + (n - 1) * c.restSec + (c.water ? Math.floor((n - 1) / c.waterEvery) * c.waterSec : 0);

// Works out how many rounds fit and hands any spare time to an extra active rest and the stretch blocks,
// so the blocks always add up to exactly the time picked.
export function planBlocks(preset, cfg) {
  const total = cfg.totalMin * 60;
  const secs = Object.fromEntries(preset.blocks.filter((b) => b.sec || b.slots).map((b) => [b.id, b.type === 'slots' ? b.slots.length * b.each : b.sec]));
  const main = total - Object.values(secs).reduce((a, b) => a + b, 0);
  const fb = preset.blocks.find((b) => b.type === 'format');
  if (fb) return planFormat(fb, preset, main, secs);
  let n = 1;
  while (roundsTime(n + 1, cfg) <= main) n++;
  let left = main - roundsTime(n, cfg);
  const tail = left >= cfg.restSec; // finish the main workout on an active rest
  if (tail) left -= cfg.restSec;
  spread(preset, secs, left);
  return { rounds: n, tail, secs };
}

function spread(preset, secs, left) {
  const flex = preset.blocks.filter((b) => b.type === 'moves');
  flex.forEach((b, i) => {
    const share = i === flex.length - 1 ? left : Math.floor(left / (flex.length - i) / 5) * 5;
    secs[b.id] += share; left -= share;
  });
}

// EMOM, AMRAP and Tabata: how many sets fit, how long each lasts, spare seconds to the cooldown.
function planFormat(b, preset, main, secs) {
  let p;
  if (b.format === 'tabata') {
    const set = b.reps * (b.work + b.rest) - b.rest;
    const sets = Math.max(1, Math.floor((main + b.between) / (set + b.between)));
    p = { sets, rounds: sets * b.reps, dur: b.work, used: sets * set + (sets - 1) * b.between };
  } else if (b.format === 'emom') {
    const mins = Math.max(1, Math.floor(main / 60));
    p = { sets: Math.ceil(mins / b.chunk), rounds: mins, dur: 60, used: mins * 60 };
  } else {
    const sets = Math.ceil(main / b.longest);
    const dur = Math.floor((main - (sets - 1) * b.between) / sets);
    p = { sets, rounds: sets, dur, used: sets * dur + (sets - 1) * b.between };
  }
  spread(preset, secs, main - p.used);
  return { ...p, tail: false, secs };
}

// One workout per day: looking at it and starting it give the same one. Starting it (or Shuffle) moves on.
export function daySeed(recent = [], date = new Date()) {
  let h = 2166136261;
  for (const ch of `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}|${[...(recent[0]?.combos || []), ...(recent[0]?.combos?.length ? [] : recent[0]?.exercises || [])].join()}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

export function buildStructured(id, cfg, settings = {}, recent = [], seed = (Date.now() ^ (Math.random() * 1e9)) >>> 0) {
  const preset = STRUCTURED_PRESETS[id];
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
  const other = { left: 'right', right: 'left' };
  const handSide = (n) => (PUNCHES[n].hand === 'lead') === (cfg.stance !== 'southpaw') ? 'left' : 'right';
  const exerciseOk = (e) => {
    const areas = new Set(easy().map((a) => a.area));
    if (!noiseOk(e, settings.quiet)) return false;
    if (e.oneArm && !areas.has('arm')) return false;
    return !(e.loads || []).some((a) => areas.has(a));
  };
  const comboOk = (items) => {
    const arms = easy().filter((a) => a.area === 'arm').map((a) => a.side);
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

  function pickExercise(slot, maxHeat, avoid = []) {
    const { cats, groups } = SLOTS[slot];
    let pool = cats.flatMap((c) => EXERCISES[c]).filter((e) => e.lvl <= levelIdx && (e.gear || []).every((g) => cfg.gear.includes(g)) && exerciseOk(e)
      && (!groups || groups.includes(e.group)) && (e.group || !['strength', 'calisthenics', 'conditioning'].some((c) => cats.includes(c))));
    // drop what is being swapped out first, then anything too hard for this point in the workout
    const others = pool.filter((e) => !avoid.includes(e.name));
    if (others.length) pool = others;
    const cool = pool.filter((e) => (e.heat || 1) <= maxHeat);
    if (cool.length) pool = cool;
    const e = choose(pool, (x) => (used.exercises.get(x.name) || 0) * 100 + (recentEx.has(x.name) ? 10 : 0) + Math.max(0, maxHeat - (x.heat || 1)) * 4);
    bump(used.exercises, e.name);
    return e;
  }
  const timed = (e, start, dur, pace, slot) => ({
    key: e.name, name: e.oneArm ? fill(e.name) : e.name, cue: e.oneArm ? fill(e.cue) : e.cue,
    calls: e.calls?.map(([t, s]) => [t, e.oneArm ? fill(s) : s]), sided: e.sided, start, dur, pace, slot,
  });

  function pickCombo(intensity, avoid = []) {
    const [lo, hi] = COMBO_LEN[intensity];
    const all = COMBO_LIBRARY.map((text) => ({ text, items: parseCombo(text) }))
      .filter((c) => comboOk(c.items) && c.items.every((x) => x.type === 'p' || DEFENSE[x.key].minLevel <= levelIdx));
    // full combos when both arms are fine; one-hand lines are there for resting an arm
    const both = (c) => new Set(c.items.filter((x) => x.type === 'p').map((x) => PUNCHES[x.n].hand)).size === 2;
    let pool = sore() ? all : all.filter(both);
    const others = pool.filter((c) => !avoid.includes(c.text));
    if (others.length) pool = others;
    const max = Math.min(hi, [3, 5, 6][levelIdx]);
    const c = choose(pool, (x) => (used.combos.get(x.text) || 0) * 100 + (recentCombos.has(x.text) ? 10 : 0)
      + (Math.max(0, lo - x.items.length) + Math.max(0, x.items.length - max)) * 25);
    bump(used.combos, c.text);
    return c;
  }

  // ----- blocks -> rounds the engine can run -----
  const plan = planBlocks(preset, cfg);
  const rounds = [];

  function movesRound(b) {
    const dur = plan.secs[b.id];
    const n = Math.max(2, Math.round(dur / b.each));
    const seen = new Set();
    const pool = EXERCISES[b.category].filter((e) => e.lvl <= levelIdx && exerciseOk(e) && !seen.has(e.name) && seen.add(e.name));
    const chosen = [];
    const take = (list) => {
      const e = choose(list.filter((x) => !chosen.includes(x)), (x) => (recentEx.has(x.name) ? 0.6 : 0));
      if (e) { chosen.push(e); bump(used.exercises, e.name); }
      return e;
    };
    // start moving and finish on breathing where the category has those
    [0, 3].forEach((pos) => { const l = pool.filter((e) => e.pos === pos); if (l.length) take(l); });
    const middle = pool.filter((e) => e.pos === 1 || e.pos === 2);
    while (chosen.length < n && take(middle));
    chosen.sort((a, c) => a.pos - c.pos);
    // whole seconds that add up exactly
    const cut = (i) => Math.round((i * dur) / chosen.length);
    return { block: b.id, category: b.category, kind: 'exercise', title: b.title, focus: '', dur, gentle: true,
      exercises: chosen.map((e, i) => timed(e, cut(i), cut(i + 1) - cut(i), 'Easy pace', null)) };
  }

  function comboRound(b, i) {
    const f = plan.rounds > 1 ? i / (plan.rounds - 1) : 0;
    // rated hard: longer at each easier stage. Rated easy: the hard rounds start sooner.
    const intensity = b.ramp.find(([to], k) => { const x = k === b.ramp.length - 1 ? 1 : to * (1 - 0.25 * adjust); return f <= (x > 0.95 ? 1 : x); })[1];
    return setCombo({ block: b.id, category: b.category, kind: 'combat', title: b.title, dur: cfg.roundSec, number: i + 1, intensity, counted: true }, pickCombo(intensity));
  }
  function setCombo(r, combo) {
    r.combo = combo.text; r.drill = combo.items;
    r.focus = describeItems(combo.items).text;
    r.tip = sore() ? `Keep the ${sore().side} hand resting by your chin.` : r.number === 1 ? 'Stay on your toes between combos.' : '';
    r.nextSay = `round ${r.number}. ${describeItems(combo.items).say}.`;
    r.speechMul = INTENSITY[r.intensity].speech;
    r.cues = buildCombatRound(ctxFor(r.intensity), r);
    return r;
  }

  // ----- EMOM, AMRAP, Tabata -----
  const MOVE_CATS = ['calisthenics', 'strength', 'conditioning'];
  function pickMove(groups, needReps, avoid = []) {
    const all = MOVE_CATS.flatMap((c) => EXERCISES[c]).filter((e) => e.group && e.lvl <= levelIdx && !e.sided && exerciseOk(e) && (!needReps || e.reps) && !avoid.includes(e.name));
    const pool = all.filter((e) => groups.includes(e.group));
    const e = choose(pool.length ? pool : all, (x) => (used.exercises.get(x.name) || 0) * 100 + (recentEx.has(x.name) ? 10 : 0) + (3 - x.heat) * 3);
    if (e) bump(used.exercises, e.name);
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
    const x = timed(e, 0, r.dur, r.fmt === 'tabata' ? 'All out' : 'Then rest until the bell', null);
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
    const base = { block: b.id, category: b.category, kind: 'exercise', focus: '', fmt: b.format, intensity: 'high', counted: true, title: b.title };
    if (b.format === 'tabata') {
      for (let k = 0; k < plan.sets; k++) {
        const pair = b.pairs[k % b.pairs.length];
        const one = pickMove(pair[0], false); const two = pickMove(pair[1], false, [one.name]);
        for (let j = 0; j < b.reps; j++) {
          const last = j === b.reps - 1;
          const r = { ...base, set: k, dur: b.work, label: `Set ${k + 1} · ${j + 1} / ${b.reps}`, groups: pair[j % 2], restAfter: !last ? b.rest : k < plan.sets - 1 ? b.between : 0 };
          fillFormat(r, j % 2 ? two : one); rounds.push(r);
        }
      }
    } else if (b.format === 'emom') {
      let moves;
      for (let k = 0; k < plan.rounds; k++) {
        if (k % b.chunk === 0) moves = pickMoves(b.moves);
        const r = { ...base, set: Math.floor(k / b.chunk), dur: 60, label: `Minute ${k + 1} / ${plan.rounds}`, groups: b.moves[k % b.moves.length] };
        fillFormat(r, moves[k % moves.length]); rounds.push(r);
      }
    } else {
      for (let k = 0; k < plan.sets; k++) {
        const r = { ...base, set: k, dur: plan.dur, label: plan.sets > 1 ? `AMRAP ${k + 1} / ${plan.sets}` : 'AMRAP', want: b.moves, restAfter: k < plan.sets - 1 ? b.between : 0, done: 0 };
        fillAmrap(r, pickMoves(b.moves)); rounds.push(r);
      }
    }
  }

  preset.blocks.forEach((b) => {
    if (b.type === 'moves') rounds.push(movesRound(b));
    else if (b.type === 'format') formatRounds(b);
    else if (b.type === 'slots') {
      rounds.push({ block: b.id, category: b.category, kind: 'exercise', title: b.title, focus: '', dur: plan.secs[b.id], gentle: true, maxHeat: b.maxHeat,
        exercises: b.slots.map((slot, i) => timed(pickExercise(slot, b.maxHeat), i * b.each, b.each, 'Warm-up pace', slot)) });
    } else {
      const order = cfg.gear.length ? b.restsWithGear : b.rests;
      for (let i = 0; i < plan.rounds; i++) {
        const r = comboRound(b, i);
        rounds.push(r);
        if (i === plan.rounds - 1 && !plan.tail) break;
        const slot = order[i % order.length];
        const heat = HEAT[r.intensity];
        const rest = { block: 'active', category: 'conditioning', kind: 'exercise', title: 'Active rest', focus: '', dur: cfg.restSec, active: true, maxHeat: heat, intensity: r.intensity,
          exercises: [timed(pickExercise(slot, heat), 0, cfg.restSec, INTENSITY[r.intensity].pace, slot)] };
        if (cfg.water && (i + 1) % cfg.waterEvery === 0 && i < plan.rounds - 1) { rest.restAfter = cfg.waterSec; rest.water = true; }
        rounds.push(rest);
      }
    }
  });

  // ----- names, numbers and the "what's next" lines -----
  const roundCount = plan.rounds;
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
      r.cues = exerciseCues(ctxFor('high'), r.exercises, { dur: r.dur, outro: r.fmt === 'emom' ? nextLine(i) : null });
      return;
    }
    r.cues = exerciseCues(ctxFor(r.intensity || 'light'), r.exercises, { dur: r.dur, gentle: r.gentle, intro: r.active ? 'Time! ' : `${r.title}. `, outro: nextLine(i) });
  }
  function link() {
    rounds.forEach((r, i) => {
      r.restAfter ??= 0;
      r.countdown = r.kind !== 'combat';
      if (r.kind !== 'combat' && !r.fmt) { r.counted = false; r.nextSay = r.title; }
      if (!r.fmt) r.label = r.kind === 'combat' ? `Round ${r.number} / ${roundCount}` : r.title;
      const nx = nextLine(i);
      if (r.kind !== 'combat') {
        const out = r.cues?.find((c) => c.outro);
        if (!r.cues) cueRound(i); else if (out && nx) Object.assign(out, nx);
      }
      r.upNext = r.water ? 'Water break' : r.fmt && r.restAfter ? 'Rest' : rounds[i + 1]?.fmt ? (rounds[i + 1].moves ? 'AMRAP' : rounds[i + 1].nextSay) : rounds[i + 1] ? (rounds[i + 1].kind === 'combat' ? `Round ${rounds[i + 1].number} · ${rounds[i + 1].focus}` : rounds[i + 1].active ? rounds[i + 1].exercises[0].name : rounds[i + 1].title) : 'Finish';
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
      const e = pickMove(r.groups, r.fmt === 'emom', [...new Set(rounds.filter((x) => x.fmt && x.set === r.set).map((x) => x.exercises[0].key))]);
      if (!e) return null;
      rounds.forEach((x, k) => { if (k >= i && x.fmt && x.set === r.set && x.exercises[0].key === key) fillFormat(x, e); });
      link();
      return r.exercises[0].name;
    }
    if (r.kind === 'combat') setCombo(r, pickCombo(r.intensity, [r.combo]));
    else {
      const cur = r.exercises[exIdx];
      let e;
      if (cur.slot) e = pickExercise(cur.slot, r.maxHeat, [cur.key]);
      else {
        const taken = r.exercises.map((x) => x.key);
        const same = EXERCISES[r.category].find((x) => x.name === cur.key);
        const list = EXERCISES[r.category].filter((x) => !taken.includes(x.name) && x.lvl <= levelIdx && exerciseOk(x));
        const near = list.filter((x) => x.pos === same?.pos);
        e = choose(near.length ? near : list.filter((x) => x.pos === 1 || x.pos === 2), () => 0);
        if (!e) return null;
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
    config: { ...cfg, intensity: preset.intensity || 'builds up', categories: [...new Set(rounds.map((r) => r.category))], warmup: true },
    totalSec: rounds.reduce((s, r) => s + r.dur + r.restAfter, 0),
    speechMul: 1, createdAt: Date.now(), swap, setEasy,
    get used() { return { exercises: rounds.flatMap((r) => [...(r.moves || []), ...(r.exercises || [])].map((e) => e.key).filter(Boolean)), combos: rounds.filter((r) => r.combo).map((r) => r.combo) }; },
  };
}

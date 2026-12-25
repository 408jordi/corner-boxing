// Workout generator + coach cue scheduler. Pure functions, deterministic with a seed.
import {
  PUNCHES, DEFENSE, MOVES, CLASSIC_COMBOS, CATEGORY_BY_ID, FOCI, EXERCISES,
  MOTIVATION, LEVELS, noiseOk, fitsPerson,
} from './data.js';
import { CLIP_COMBOS } from './videos.js';

// ---------- RNG ----------
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
const randInt = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
const between = (rng, lo, hi) => lo + rng() * (hi - lo);
function shuffle(rng, arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
// Shuffle bag: draws every item once before any repeats, and never repeats across a refill boundary.
export function makeBag(rng, items) {
  let bag = [];
  let last = null;
  return () => {
    if (!bag.length) {
      bag = shuffle(rng, items);
      if (bag.length > 1 && bag[bag.length - 1] === last) bag.unshift(bag.pop());
    }
    last = bag.pop();
    return last;
  };
}

// ---------- Tuning tables ----------
export const INTENSITY = {
  light: { gap: 5.0, motiv: 75, burst: 0, exInterval: 60, lenAdj: -1, pace: 'Steady pace', powerMul: 1, speech: 0.95 },
  moderate: { gap: 3.2, motiv: 55, burst: 0, exInterval: 45, lenAdj: 0, pace: 'Strong pace', powerMul: 1, speech: 1 },
  high: { gap: 1.9, motiv: 45, burst: 0.025, exInterval: 40, lenAdj: 0, pace: 'Fast pace', powerMul: 0.95, speech: 1.08 },
  extreme: { gap: 1.0, motiv: 40, burst: 0.04, exInterval: 30, lenAdj: 1, pace: 'All-out pace', powerMul: 0.9, speech: 1.15 },
};
export const LEVEL = {
  beginner: { idx: 0, len: [1, 3], punch: 0.6, extra: 1.6, defInCombo: 0, body: 0, again: 0.05 },
  intermediate: { idx: 1, len: [2, 4], punch: 0.45, extra: 0.7, defInCombo: 0.18, body: 0.12, again: 0.08 },
  advanced: { idx: 2, len: [2, 6], punch: 0.36, extra: 0.2, defInCombo: 0.32, body: 0.18, again: 0.1 },
};
const MOTIV_FREQ = { off: Infinity, low: 1.8, normal: 1, high: 0.65 };

// Rough speech duration estimate (seconds) for scheduling.
export function speechTime(text, rate = 1) {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const pauses = (text.match(/[,.!?]/g) || []).length;
  return (words * 0.34 + pauses * 0.12) / rate + 0.25;
}

// ---------- Combinations ----------
function punchItem(n, body = false) {
  return { type: 'p', n, body };
}

function randomPunches(rng, len, opts) {
  const out = [];
  let prev = null;
  for (let i = 0; i < len; i++) {
    let n;
    if (i === 0) {
      const r = rng();
      if (r < 0.45 + (opts.jab || 0) * 0.5) n = 1;
      else if (r < 0.65) n = 2;
      else if (r < 0.8) n = 3;
      else n = pick(rng, [4, 5, 6]);
    } else {
      const prevHand = PUNCHES[prev].hand;
      const alternate = rng() < 0.85;
      if (prev === 1 && rng() < 0.15 && i < 2) n = 1; // double jab
      else {
        const wantHand = alternate ? (prevHand === 'lead' ? 'rear' : 'lead') : prevHand;
        const pool = wantHand === 'lead' ? [1, 3, 3, 5] : [2, 2, 4, 6];
        n = pick(rng, pool);
        if (n === prev) n = wantHand === 'lead' ? 3 : 2;
      }
    }
    out.push(n);
    prev = n;
  }
  return out;
}

export function makeCombo(rng, level, intensity, focus = {}, allowDefense = false) {
  const L = LEVEL[level];
  const I = INTENSITY[intensity];
  const minLen = L.len[0];
  const maxLen = Math.max(minLen, L.len[1] + I.lenAdj + (focus.len || 0));
  // bias toward middle lengths
  const len = Math.round((randInt(rng, minLen, maxLen) + randInt(rng, minLen, maxLen)) / 2);
  let nums;
  const classics = CLASSIC_COMBOS.filter((c) => c.length === len);
  if (classics.length && rng() < 0.5) nums = pick(rng, classics).slice();
  else nums = randomPunches(rng, len, focus);
  if (focus.jab && rng() < focus.jab && nums[0] !== 1) nums.unshift(1);
  if (nums.length > maxLen + 1) nums.length = maxLen + 1;

  const bodyProb = L.body + (focus.body || 0) * (L.idx > 0 ? 1 : 0.4);
  let items = nums.map((n, i) => punchItem(n, [2, 3, 4].includes(n) && i > 0 && rng() < bodyProb));
  if (focus.body && L.idx === 0 && !items.some((x) => x.body) && items.length > 1 && [2, 3].includes(items[items.length - 1].n) && rng() < 0.5) {
    items[items.length - 1].body = true;
  }

  // Defense inside the combination (intermediate+): punch(es), defend, counter.
  if (allowDefense && L.idx > 0 && rng() < L.defInCombo + (focus.counter || 0)) {
    const defs = Object.entries(DEFENSE).filter(([, d]) => d.minLevel <= L.idx).map(([k]) => k);
    const pref = (focus.prefer || []).filter((k) => DEFENSE[k].minLevel <= L.idx);
      const dk = pref.length && rng() < 0.7 ? pick(rng, pref) : pick(rng, defs);
    const cut = Math.max(1, Math.min(items.length, randInt(rng, 1, 3)));
    items = items.slice(0, cut);
    items.push({ type: 'd', key: dk });
    const counter = pick(rng, L.idx > 1 ? [[2], [3, 2], [2, 3], [6, 3], [1, 2]] : [[2], [3], [1, 2]]);
    counter.forEach((n) => items.push(punchItem(n)));
  }
  return items;
}

export function itemTokens(items) {
  return items.map((x) => (x.type === 'p' ? `p${x.n}${x.body ? 'b' : ''}` : `d:${x.key}`));
}

// Callouts by number ("one, two") or by name ("jab, cross").
let callNames = false;
export const setCallStyle = (style) => { callNames = style === 'name'; };

export function describeItems(items) {
  const text = items.map((x) => (x.type === 'p' ? `${x.n}${x.body ? ' body' : ''}` : DEFENSE[x.key].label)).join(' · ');
  const sub = items.map((x) => (x.type === 'p' ? `${PUNCHES[x.n].name}${x.body ? ' (body)' : ''}` : DEFENSE[x.key].label)).join(' · ');
  const say = items.map((x) => (x.type === 'p' ? `${callNames ? PUNCHES[x.n].name.toLowerCase() : PUNCHES[x.n].word}${x.body ? ' body' : ''}` : DEFENSE[x.key].say)).join(', ');
  return { text, sub, say };
}

// Parse a typed combo like "1-2-3", "1 2b 3", "jab cross slip 2" into items. Returns null if nothing usable.
const WORD_PUNCH = { jab: 1, cross: 2, hook: 3, uppercut: 5, upper: 5 };
export function parseCombo(text) {
  const items = [];
  for (let tok of String(text).toLowerCase().split(/[\s\-·,/]+/).filter(Boolean)) {
    let body = false;
    if (/^[1-6]b$/.test(tok)) { body = true; tok = tok[0]; }
    if (/^[1-6]$/.test(tok)) { items.push(punchItem(+tok, body)); continue; }
    if (WORD_PUNCH[tok]) { items.push(punchItem(WORD_PUNCH[tok])); continue; }
    if (tok === 'body' && items.length && items[items.length - 1].type === 'p') { items[items.length - 1].body = true; continue; }
    const dk = Object.keys(DEFENSE).find((k) => k === tok || DEFENSE[k].say === tok) || (tok === 'bob' || tok === 'weave' ? 'roll' : null);
    if (dk) items.push({ type: 'd', key: dk });
  }
  return items.length ? items : null;
}
export function parseComboList(text) {
  return String(text || '').split(/[,\n;]+/).map(parseCombo).filter(Boolean);
}

export function execTime(items, level, power = false, intensity = 'moderate') {
  const L = LEVEL[level];
  const mul = (power ? 1.35 : 1) * INTENSITY[intensity].powerMul;
  return items.reduce((s, x) => s + (x.type === 'p' ? L.punch * mul : DEFENSE[x.key].time), 0);
}

// ---------- Round builders ----------
const COMBAT_WEIGHTS = {
  shadow: { combo: 0.62, defense: 0.13, move: 0.15, burst: 0.04, again: 0.06 },
  bag: { combo: 0.74, defense: 0.04, move: 0.1, burst: 0.06, again: 0.06 },
  footwork: { combo: 0.22, defense: 0.1, move: 0.62, burst: 0.02, again: 0.04 },
  defense: { combo: 0.2, defense: 0.62, move: 0.12, burst: 0.02, again: 0.04 },
};

function weightedPick(rng, weights) {
  const entries = Object.entries(weights).filter(([, w]) => w > 0);
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = rng() * total;
  for (const [k, w] of entries) {
    if ((r -= w) <= 0) return k;
  }
  return entries[entries.length - 1][0];
}

export function buildCombatRound(ctx, round) {
  const { rng, cfg, motivBag, settings } = ctx;
  const { level, intensity } = cfg;
  const L = LEVEL[level];
  const I = INTENSITY[intensity];
  const rate = (settings.voiceRate || 1) * I.speech;
  const dur = round.dur;
  const focus = round.focusMod || {};
  const cat = round.category;
  const cues = [];

  const weights = { ...COMBAT_WEIGHTS[cat] };
  weights.burst = I.burst ? weights.burst * (I.burst / 0.05) : 0;
  let bursts = 0;
  if (focus.defense) weights.defense += focus.defense;
  if (focus.move) weights.move += focus.move;
  if (focus.counter) weights.defense += focus.counter / 2;

  const push = (cue) => { cues.push(cue); return cue; };
  // Drill mode: the same combination for the whole round.
  const drill = round.drill ? { items: round.drill, d: describeItems(round.drill) } : null;
  let reps = 0;

  // Intro
  const introSay = drill
    ? `Round ${round.number}. ${round.title}. Same combo all round. ${drill.d.say}.${round.tip ? ` ${round.tip}` : ''}`
    : `Round ${round.number}. ${round.title}. ${round.focus}.`;
  push({ t: 0.6, kind: 'intro', text: round.title, sub: round.focus, say: introSay });
  let t = 0.6 + speechTime(introSay, rate) + 0.9;

  // Fixed time marks
  const marks = [];
  if (dur >= 90) {
    const say = intensity === 'light' ? 'Thirty seconds.' : pick(rng, ['Thirty seconds. Pick it up!', 'Last thirty. Push!', 'Thirty seconds left!']);
    marks.push({ t: dur - 30, kind: 'time', text: '30 seconds', sub: '', say, hold: speechTime(say, rate) + 0.6 });
  }
  if (dur >= 30) {
    const intense = intensity === 'high' || intensity === 'extreme';
    if (intense && cat !== 'footwork') {
      const say = drill ? 'Last ten! That combo, nonstop!' : cat === 'defense' ? 'Last ten! Slip and counter, nonstop!' : 'Last ten! Nonstop punches!';
      marks.push({ t: dur - 10, burst: 9, kind: 'burst', text: 'ALL OUT', sub: cat === 'defense' ? 'Slip and counter nonstop' : 'Nonstop punches to the bell', say, hold: 10 });
    } else {
      marks.push({ t: dur - 10, kind: 'time', text: '10 seconds', sub: '', say: 'Ten seconds.', hold: 10 });
    }
  }

  let lastMotiv = t;
  const motivEvery = I.motiv * (MOTIV_FREQ[settings.motivation || 'normal'] ?? 1);
  let lastCombo = null;
  const recent = [];
  const speedMul = 1 - (focus.speed || 0);

  while (t < dur - 2.5) {
    const mark = marks[0];
    let kind = weightedPick(rng, weights);
    if (kind === 'again' && !lastCombo) kind = 'combo';
    if (kind === 'burst' && (bursts >= 1 || t < 20 || t > dur - 35)) kind = 'combo';
    let cue;
    if (drill) {
      reps++;
      const say = reps > 1 && reps % 4 === 0 ? pick(rng, ['Again!', 'Again, sharper.', 'Same thing, faster.', 'Again. Snap it.']) : drill.d.say;
      cue = { kind: 'combo', text: drill.d.text, sub: drill.d.sub, act: itemTokens(drill.items), say, exec: execTime(drill.items, level, focus.power, intensity) };
    } else if (kind === 'combo') {
      let items; let d; let guard = 0;
      do {
        items = makeCombo(rng, level, intensity, focus, cat === 'shadow' || cat === 'defense');
        d = describeItems(items);
        guard++;
      } while (recent.includes(d.text) && guard < 6);
      recent.push(d.text); if (recent.length > 4) recent.shift();
      lastCombo = { items, d };
      cue = { kind: 'combo', ...d, act: itemTokens(items), exec: execTime(items, level, focus.power, intensity) };
    } else if (kind === 'again') {
      cue = { kind: 'combo', text: lastCombo.d.text, sub: 'Again', act: itemTokens(lastCombo.items), say: pick(rng, ['Again!', 'Double it up.', 'Again, faster.']), exec: execTime(lastCombo.items, level, focus.power, intensity) };
      lastCombo = null;
    } else if (kind === 'defense') {
      const defs = Object.entries(DEFENSE).filter(([, x]) => x.minLevel <= L.idx).map(([k]) => k);
      const pref = (focus.prefer || []).filter((k) => DEFENSE[k].minLevel <= L.idx);
      const dk = pref.length && rng() < 0.7 ? pick(rng, pref) : pick(rng, defs);
      const def = DEFENSE[dk];
      // defense with counter
      if (rng() < (L.idx === 0 ? 0.45 : 0.7)) {
        const counter = pick(rng, L.idx === 0 ? [[2], [1, 2], [3]] : L.idx === 1 ? [[2], [3, 2], [1, 2], [2, 3]] : [[2, 3], [3, 2], [6, 3, 2], [2, 3, 2], [5, 2]]);
        const items = [{ type: 'd', key: dk }, ...counter.map((n) => punchItem(n))];
        const d = describeItems(items);
        cue = { kind: 'defense', ...d, act: itemTokens(items), exec: execTime(items, level, false, intensity) };
      } else {
        cue = { kind: 'defense', text: def.label, sub: 'Defense', act: [`d:${dk}`], say: def.say.charAt(0).toUpperCase() + def.say.slice(1), exec: def.time + 0.4 };
      }
    } else if (kind === 'move') {
      const moves = MOVES.filter((m) => m.minLevel <= L.idx);
      const m = pick(rng, moves);
      // footwork rounds: sometimes combine punches with movement
      if (cat === 'footwork' && rng() < 0.45) {
        const items = makeCombo(rng, level, intensity, { len: -1 }, false).slice(0, 2);
        const d = describeItems(items);
        cue = { kind: 'move', text: `${d.text} · ${m.label}`, sub: `${d.sub} · ${m.label}`, act: [...itemTokens(items), `m:${m.label}`], say: `${d.say}, ${m.say.toLowerCase()}`, exec: execTime(items, level, false, intensity) + m.time };
      } else {
        cue = { kind: 'move', text: m.label, sub: 'Footwork', act: [`m:${m.label}`], say: m.say, exec: m.time };
      }
    } else {
      bursts++;
      const secs = intensity === 'extreme' ? 10 : 8;
      const say = `Speed burst! ${secs === 10 ? 'Ten' : 'Eight'} seconds!`;
      cue = { kind: 'burst', text: 'SPEED BURST', sub: `Fast punches · ${secs} seconds`, say, exec: secs, burst: secs };
    }

    const sp = speechTime(cue.say, rate);
    const gap = (I.gap * speedMul * (1 - 0.12 * (settings.adjust || 0)) * (settings.callGap || 1) + L.extra) * between(rng, 0.8, 1.25);
    const occupy = sp + cue.exec + gap;

    if (mark && t + sp + cue.exec > mark.t - 1.0) {
      // place the fixed time mark instead
      const { hold, ...m } = mark;
      push({ ...m, t: Math.max(t, mark.t) });
      t = Math.max(t, mark.t) + hold;
      marks.shift();
      continue;
    }
    cue.t = +t.toFixed(2);
    cue.dur = +occupy.toFixed(2);
    push(cue);
    t += occupy;

    if (t - lastMotiv > motivEvery * between(rng, 0.8, 1.3) && t < dur - 12 && (!marks[0] || t + 3 < marks[0].t)) {
      const say = motivBag();
      push({ t: +t.toFixed(2), kind: 'motivation', text: say, sub: '', say });
      t += speechTime(say, rate) + 0.7;
      lastMotiv = t;
    }
  }
  // any marks not yet placed
  for (const m of marks) {
    const { hold, ...rest } = m;
    if (m.t > (cues.length ? cues[cues.length - 1].t + 1 : 0)) push({ ...rest });
  }
  cues.sort((a, b) => a.t - b.t);
  return cues;
}

// Spoken cues for a round made of timed exercises. outro = what the coach says is coming next, near the end.
export function exerciseCues(ctx, exercises, { dur, gentle = false, intro = '', outro = null }) {
  const { cfg, settings, motivBag, lightBag } = ctx;
  const cues = [];
  exercises.forEach((e, i) => {
    const say = `${i === 0 ? intro : ''}${e.name}. ${e.cue}`;
    cues.push({ t: i === 0 ? 0.6 : e.start, kind: 'exercise', text: e.name, sub: e.cue, say, exIndex: i });
    const mid = +(e.start + e.dur / 2).toFixed(2);
    if (e.calls) {
      e.calls.filter(([t]) => t < e.dur - 8).forEach(([t, text]) => cues.push({ t: e.start + t, kind: 'time', text, sub: '', say: text }));
    } else if (e.sided) {
      cues.push({ t: mid, kind: 'time', text: 'Switch sides', sub: '', say: 'Switch sides.' });
    } else if (e.dur >= 40) {
      const m = gentle ? lightBag() : motivBag();
      if (settings.motivation !== 'off') cues.push({ t: mid, kind: 'motivation', text: m, sub: '', say: `Halfway. ${m}` });
    }
    if (i < exercises.length - 1 && e.dur >= 20) {
      const nx = exercises[i + 1];
      cues.push({ t: +(e.start + e.dur - 6).toFixed(2), kind: 'next', text: `Next: ${nx.name}`, sub: '', say: `Next up, ${nx.name}.` });
    }
  });
  if (outro) cues.push({ t: dur - Math.min(10, dur / 3), kind: 'next', outro: true, ...outro });
  else if (dur >= 30 && !gentle) {
    const say = cfg.intensity === 'high' || cfg.intensity === 'extreme' ? 'Last ten seconds. Finish strong!' : 'Ten seconds.';
    // avoid collisions with a "next" cue at the same moment
    if (!cues.some((c) => Math.abs(c.t - (dur - 10)) < 3)) cues.push({ t: dur - 10, kind: 'time', text: '10 seconds', sub: '', say });
  }
  return cues.sort((a, b) => a.t - b.t);
}

function buildExerciseRound(ctx, round) {
  const { rng, cfg, settings, usedExercises } = ctx;
  const I = INTENSITY[cfg.intensity];
  const L = LEVEL[cfg.level];
  const dur = round.dur;
  const gentle = ['mobility', 'recovery', 'warmup', 'cooldown'].includes(round.category);
  const target = gentle ? Math.max(I.exInterval, 45) : I.exInterval;
  const n = Math.max(1, Math.min(8, Math.round(dur / target)));
  const each = dur / n;

  let pool = EXERCISES[round.category].filter((e) => e.lvl <= L.idx && fitsPerson(e, settings));
  if (!pool.length) pool = EXERCISES[round.category].filter((e) => noiseOk(e, settings.quiet));
  const fresh = pool.filter((e) => !usedExercises.has(round.category + e.name));
  const chosen = shuffle(rng, fresh.length >= n ? fresh : pool).slice(0, n);
  while (chosen.length < n) chosen.push(pick(rng, pool));
  chosen.forEach((e) => usedExercises.add(round.category + e.name));

  const pace = gentle ? 'Easy pace' : I.pace;
  const exercises = chosen.map((e, i) => ({ name: e.name, cue: e.cue, sided: e.sided, start: +(i * each).toFixed(2), dur: +each.toFixed(2), pace }));
  const cues = exerciseCues(ctx, exercises, { dur, gentle, intro: `Round ${round.number}. ${round.title}. ` });
  return { cues, exercises };
}

// ---------- Workout ----------
const ORDER = ['footwork', 'defense', 'shadow', 'bag', 'conditioning', 'calisthenics', 'strength', 'mobility', 'recovery'];

export function planRounds(cfg) {
  const total = cfg.totalMin * 60;
  const R = cfg.roundSec;
  const Rest = cfg.restSec;
  let n = Math.max(1, Math.round((total + Rest) / (R + Rest)));
  const cats = ORDER.filter((c) => cfg.categories.includes(c));
  if (!cats.length) cats.push('shadow');
  const slots = [];
  let warm = false; let cool = false;
  if (cfg.warmup && n >= 3) { warm = true; n -= 1; }
  if (cfg.warmup && n >= 4 && !(cats.length === 1 && ['mobility', 'recovery'].includes(cats[0]))) { cool = true; n -= 1; }
  // distribute main rounds across categories, in training order
  const k = cats.length;
  const counts = cats.map((_, i) => Math.floor(n / k) + (i < n % k ? 1 : 0));
  if (warm) slots.push('warmup');
  cats.forEach((c, i) => { for (let j = 0; j < counts[i]; j++) slots.push(c); });
  if (cool) slots.push('cooldown');
  return slots;
}

export function generateWorkout(cfg, settings = {}, seed = (Date.now() ^ (Math.random() * 1e9)) >>> 0) {
  const rng = mulberry32(seed);
  const level = cfg.level;
  const motivPool = cfg.intensity === 'light' ? [...MOTIVATION.general, ...MOTIVATION.light]
    : cfg.intensity === 'moderate' ? MOTIVATION.general
      : [...MOTIVATION.general, ...MOTIVATION.push];
  const ctx = {
    rng, cfg, settings,
    motivBag: makeBag(rng, motivPool),
    lightBag: makeBag(rng, MOTIVATION.light),
    usedExercises: new Set(),
  };
  const slots = planRounds(cfg);
  const focusBags = {};
  // Combo mode for shadow + bag rounds: 'mix' (new combo every call), 'one' (one random combo per round), 'mine' (your own list).
  const mode = cfg.comboMode || 'mix';
  const mine = mode === 'mine' ? parseComboList(cfg.myCombos) : [];
  let drillNext = null;
  if (mode === 'one' || (mode === 'mine' && mine.length)) {
    if (mode === 'mine') { let i = 0; drillNext = () => mine[i++ % mine.length]; } else {
      const L = LEVEL[level];
      const maxLen = Math.max(2, L.len[1] + INTENSITY[cfg.intensity].lenAdj);
      // prefer combos that have their own pro clip, so the video matches the round exactly
      const fits = (c) => c.length >= 2 && c.length <= maxLen;
      const clips = CLIP_COMBOS.filter(fits);
      const pool = clips.length >= 3 ? clips : CLASSIC_COMBOS.filter(fits);
      const bag = makeBag(rng, pool);
      drillNext = () => bag().map((n) => punchItem(n));
    }
  }
  const rounds = slots.map((cat, i) => {
    const meta = CATEGORY_BY_ID[cat];
    const title = cat === 'warmup' ? 'Warm-up' : cat === 'cooldown' ? 'Cool-down' : meta.name;
    const round = { number: i + 1, category: cat, kind: meta ? meta.kind : 'exercise', title, dur: cfg.roundSec };
    if (round.kind === 'combat') {
      focusBags[cat] = focusBags[cat] || makeBag(rng, FOCI[cat]);
      const f = focusBags[cat]();
      round.focus = f.name;
      round.focusMod = f.mod;
      if (drillNext && (cat === 'shadow' || cat === 'bag')) {
        round.drill = drillNext();
        round.focus = `Combo: ${describeItems(round.drill).text}`;
      }
      round.cues = buildCombatRound(ctx, round);
    } else {
      round.focus = cat === 'warmup' ? 'Get loose' : cat === 'cooldown' ? 'Stretch and breathe' : INTENSITY[cfg.intensity].pace;
      const { cues, exercises } = buildExerciseRound(ctx, round);
      round.cues = cues;
      round.exercises = exercises;
    }
    return round;
  });
  const totalSec = rounds.reduce((s, r) => s + r.dur, 0) + Math.max(0, rounds.length - 1) * cfg.restSec;
  return { seed, config: { ...cfg }, level, rounds, totalSec, speechMul: INTENSITY[cfg.intensity].speech, createdAt: Date.now() };
}

export { LEVELS };

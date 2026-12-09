// Motion library for the visual coach: keyframed poses for punches, defence, footwork and exercises.
// A clip is { dur, loop, keys: [{ t, p, e }], view }. Poses merge partial channels over GUARD.
import { GUARD } from './boxer.js';

// ---------- easing + interpolation ----------
const EASE = {
  lin: (x) => x,
  out: (x) => 1 - (1 - x) ** 3,
  in: (x) => x * x * x,
  io: (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2),
  sine: (x) => -(Math.cos(Math.PI * x) - 1) / 2,
};
function lerpPose(a, b, t) {
  const o = {};
  for (const k in b) {
    const x = a[k]; const y = b[k];
    if (typeof y === 'number' && typeof x === 'number') o[k] = x + (y - x) * t;
    else if (Array.isArray(y) && Array.isArray(x)) o[k] = y.map((v, i) => x[i] + (v - x[i]) * t);
    else o[k] = t < 0.5 ? (x ?? y) : y;
  }
  return o;
}
export const P = (part = {}, base = GUARD) => ({ ...base, ...part });

// Build a clip from steps: [duration, partialPose, ease]. The first key is the base pose at t=0.
export function seq(steps, { base = GUARD, start = null, loop = false, view = null, name = '' } = {}) {
  let t = 0;
  const keys = [{ t: 0, p: start || P({}, base), e: 'lin' }];
  for (const [d, part, e = 'io'] of steps) {
    t += d;
    keys.push({ t, p: part === 'base' ? P({}, base) : P(part, base), e });
  }
  return { dur: t, loop, keys, view, name };
}

export function evalClip(clip, time) {
  const ks = clip.keys;
  let t = clip.loop ? ((time % clip.dur) + clip.dur) % clip.dur : Math.min(Math.max(time, 0), clip.dur);
  if (t <= ks[0].t) return ks[0].p;
  for (let i = 1; i < ks.length; i++) {
    if (t <= ks[i].t) {
      const a = ks[i - 1]; const b = ks[i];
      const x = (t - a.t) / Math.max(1e-6, b.t - a.t);
      return lerpPose(a.p, b.p, (EASE[b.e] || EASE.io)(x));
    }
  }
  return ks[ks.length - 1].p;
}

// Concatenate clips (each starting and ending on its own base pose) into one, scaled by speed.
export function chain(clips, speed = 1, gap = 0) {
  const keys = []; let t = 0; let view = null;
  clips.forEach((c, i) => {
    view = view || c.view;
    c.keys.forEach((k, j) => {
      if (i > 0 && j === 0) return;
      keys.push({ t: t + k.t / speed, p: k.p, e: k.e });
    });
    t += c.dur / speed + (i < clips.length - 1 ? gap : 0);
    if (gap && i < clips.length - 1) keys.push({ t, p: c.keys[c.keys.length - 1].p, e: 'lin' });
  });
  return { dur: t, loop: false, keys, view };
}

// ---------- shared poses ----------
const G = GUARD;
const tightL = [0.07, 0.33, 0.25];
const tightR = [-0.1, 0.33, 0.18];
const FACE = 0.39; // opponent's chin height in the fight frame
const BODY = 0.02;

// ---------- punches ----------
function jab(body = false) {
  const y = body ? BODY : FACE;
  const drop = body ? { ry: G.ry - 0.11, pitch: 16, rx: 0.02 } : {};
  return seq([
    [0.13, { L: [0.05, y, 0.88], Lp: [0.3, -1, 0], Lr: 0, R: tightR, blade: -46, cyaw: -6, croll: -4, rz: 0.03, pitch: 10, hroll: 4, ...drop }, 'out'],
    [0.05, { L: [0.05, y, 0.88], Lp: [0.3, -1, 0], Lr: 0, R: tightR, blade: -46, cyaw: -6, croll: -4, rz: 0.03, pitch: 10, hroll: 4, ...drop }, 'lin'],
    [0.17, 'base', 'io'],
  ], { name: body ? 'Jab to the body' : 'Jab' });
}
function cross(body = false) {
  const y = body ? BODY : FACE;
  const drop = body ? { ry: G.ry - 0.12, pitch: 18, rx: -0.03 } : {};
  const hit = { R: [0.0, y, 0.9], Rp: [-0.3, -1, 0], Rr: 0, L: tightL, blade: -10, cyaw: 14, croll: 4, rz: 0.06, pitch: 11, Rf: [-0.2, -0.24, -22, 48, 0], hroll: -4, ...drop };
  return seq([[0.17, hit, 'out'], [0.05, hit, 'lin'], [0.2, 'base', 'io']], { name: body ? 'Cross to the body' : 'Cross' });
}
function leadHook(body = false) {
  const y = body ? BODY + 0.02 : FACE - 0.01;
  const drop = body ? { ry: G.ry - 0.11, pitch: 14, roll: 6 } : {};
  const load = { blade: -48, L: [0.2, y - 0.02, 0.32], Lp: [1, 0.2, 0], Lr: 10, Lf: [0.12, 0.25, -18, 6, 0] };
  const hit = { blade: -4, cyaw: 20, croll: 3, L: [-0.04, y, 0.5], Lp: [1, body ? -0.2 : 0.45, 0.1], Lr: 15, R: tightR, Lf: [0.12, 0.25, -58, 24, 0], Rf: [-0.2, -0.24, -42, 14, 0], rz: 0.01, ...drop };
  return seq([[0.08, load, 'io'], [0.15, hit, 'out'], [0.05, hit, 'lin'], [0.21, 'base', 'io']], { name: body ? 'Lead hook to the body' : 'Lead hook' });
}
function rearHook(body = false) {
  const y = body ? BODY + 0.02 : FACE - 0.01;
  const drop = body ? { ry: G.ry - 0.11, pitch: 14, roll: -6 } : {};
  const load = { blade: -30, cyaw: 6, R: [-0.24, y - 0.02, 0.18], Rp: [-1, 0.2, 0], Rr: 10 };
  const hit = { blade: -66, cyaw: -16, croll: -3, R: [0.1, y, 0.5], Rp: [-1, body ? -0.2 : 0.45, 0.1], Rr: 15, L: tightL, Rf: [-0.2, -0.24, -20, 46, 0], rz: 0.02, ...drop };
  return seq([[0.08, load, 'io'], [0.16, hit, 'out'], [0.05, hit, 'lin'], [0.22, 'base', 'io']], { name: body ? 'Rear hook to the body' : 'Rear hook' });
}
function leadUpper() {
  const dip = { ry: G.ry - 0.07, roll: -7, croll: -6, blade: -44, L: [0.13, 0.14, 0.3], Lp: [0.4, -1, -0.5], Lr: 90 };
  const hit = { ry: G.ry + 0.01, roll: 3, blade: -22, cyaw: 8, L: [0.03, FACE, 0.5], Lp: [0.3, -1, -0.6], Lr: 90, R: tightR, Lf: [0.12, 0.25, -30, 14, 0] };
  return seq([[0.11, dip, 'io'], [0.15, hit, 'out'], [0.05, hit, 'lin'], [0.21, 'base', 'io']], { name: 'Lead uppercut' });
}
function rearUpper() {
  const dip = { ry: G.ry - 0.07, roll: 6, croll: 5, blade: -42, R: [-0.07, 0.13, 0.24], Rp: [-0.4, -1, -0.5], Rr: 90 };
  const hit = { ry: G.ry + 0.01, roll: -2, blade: -8, cyaw: 14, R: [0.0, FACE, 0.52], Rp: [-0.3, -1, -0.6], Rr: 90, L: tightL, Rf: [-0.2, -0.24, -24, 44, 0] };
  return seq([[0.11, dip, 'io'], [0.16, hit, 'out'], [0.05, hit, 'lin'], [0.22, 'base', 'io']], { name: 'Rear uppercut' });
}
const PUNCH = { 1: jab, 2: cross, 3: leadHook, 4: rearHook, 5: leadUpper, 6: rearUpper };
export function punch(n, body = false) { return PUNCH[n](body); }

// ---------- defence ----------
const slipR = { rx: -0.07, roll: 11, croll: 6, blade: -50, ry: G.ry - 0.04, pitch: 12, L: [0.09, 0.3, 0.3], R: [-0.1, 0.31, 0.17] };
const slipL = { rx: 0.06, roll: -10, croll: -6, blade: -30, ry: G.ry - 0.04, pitch: 12, L: [0.1, 0.3, 0.29], R: [-0.08, 0.31, 0.18] };
export const DEFENSE_CLIPS = {
  slip: () => seq([[0.18, slipR, 'out'], [0.1, slipR, 'lin'], [0.2, 'base']], { name: 'Slip' }),
  slipslip: () => seq([[0.17, slipR, 'out'], [0.06, slipR, 'lin'], [0.24, slipL, 'io'], [0.06, slipL, 'lin'], [0.2, 'base']], { name: 'Slip, slip' }),
  roll: () => seq([
    [0.16, { ry: G.ry - 0.12, rx: -0.07, roll: 9, pitch: 18, blade: -44, L: tightL, R: tightR }, 'io'],
    [0.22, { ry: G.ry - 0.19, rx: 0.0, roll: 0, pitch: 24, blade: -40, L: tightL, R: tightR }, 'sine'],
    [0.2, { ry: G.ry - 0.1, rx: 0.07, roll: -9, pitch: 16, blade: -32, L: tightL, R: tightR }, 'sine'],
    [0.2, 'base', 'io'],
  ], { name: 'Roll' }),
  rollroll: () => {
    const a = DEFENSE_CLIPS.roll();
    const b = seq([
      [0.16, { ry: G.ry - 0.12, rx: 0.07, roll: -9, pitch: 18, blade: -32 }, 'io'],
      [0.22, { ry: G.ry - 0.19, rx: 0, roll: 0, pitch: 24, blade: -40 }, 'sine'],
      [0.2, { ry: G.ry - 0.1, rx: -0.07, roll: 9, pitch: 16, blade: -44 }, 'sine'],
      [0.2, 'base', 'io'],
    ]);
    return { ...chain([a, b]), name: 'Roll, roll' };
  },
  duck: () => seq([[0.2, { ry: G.ry - 0.21, pitch: 16, hpitch: 18 }, 'out'], [0.1, { ry: G.ry - 0.21, pitch: 16, hpitch: 18 }, 'lin'], [0.24, 'base']], { name: 'Duck' }),
  pull: () => {
    const back = { rz: -0.13, pitch: -6, cpitch: -10, hpitch: 18, blade: -44, Lf: [0.12, 0.25, -18, 10, 0], Rf: [-0.2, -0.24, -52, 0, 0] };
    return seq([[0.18, back, 'out'], [0.12, back, 'lin'], [0.22, 'base']], { name: 'Pull back' });
  },
  block: () => {
    const b = { R: [-0.07, 0.43, 0.13], Rp: [-0.2, -1, 0.2], Rr: 90, L: [0.08, 0.38, 0.24], hpitch: 20, ry: G.ry - 0.03, roll: 3 };
    return seq([[0.12, b, 'out'], [0.25, b, 'lin'], [0.2, 'base']], { name: 'Block' });
  },
  parry: () => {
    const a = { R: [-0.08, 0.36, 0.3], Rp: [-0.6, -1, 0], Rr: 70 };
    const b = { R: [0.07, 0.3, 0.32], Rp: [-0.6, -1, 0], Rr: 70, cyaw: 4 };
    return seq([[0.08, a, 'io'], [0.1, b, 'out'], [0.06, b, 'lin'], [0.18, 'base']], { name: 'Parry' });
  },
  catch: () => {
    const c = { R: [-0.03, 0.39, 0.3], Rp: [-0.5, -1, 0], Rr: 90, hpitch: 16 };
    return seq([[0.1, c, 'out'], [0.22, c, 'lin'], [0.2, 'base']], { name: 'Catch' });
  },
};

// ---------- footwork (each returns to the starting spot) ----------
const shift = (pose, dx, dz) => ({ rx: (pose.rx ?? G.rx) + dx, rz: (pose.rz ?? G.rz) + dz });
const foot = (f, dx, dz, yaw = 0, heel = null) => [f[0] + dx, f[1] + dz, f[2] + yaw, heel ?? f[3], f[4]];
function steps(moves, name) {
  // moves: list of [dur, dx, dz, which('L'|'R'|'both'), yaw]
  let lf = G.Lf; let rf = G.Rf; let rx = G.rx; let rz = G.rz; let yaw = 0;
  const out = [];
  for (const [d, dx, dz, which, dyaw = 0] of moves) {
    if (which === 'L' || which === 'both') lf = foot(lf, dx, dz, 0, which === 'L' ? G.Lf[3] : lf[3]);
    if (which === 'R' || which === 'both') rf = foot(rf, dx, dz);
    rx += which === 'both' ? dx : dx / 2; rz += which === 'both' ? dz : dz / 2;
    yaw += dyaw;
    // mid-step: lift the moving foot slightly
    const lifted = which === 'L' ? { Lf: [lf[0], lf[1], lf[2], 8, 0.03] } : which === 'R' ? { Rf: [rf[0], rf[1], rf[2], 30, 0.03] } : {};
    out.push([d * 0.55, { Lf: lf, Rf: rf, rx: rx - (which === 'both' ? dx * 0.2 : dx * 0.15), rz: rz - (which === 'both' ? dz * 0.2 : dz * 0.15), yaw, ry: G.ry + 0.01, ...lifted }, 'io']);
    out.push([d * 0.45, { Lf: lf, Rf: rf, rx, rz, yaw, ry: G.ry - 0.01 }, 'out']);
  }
  return seq(out, { name });
}
export const MOVE_CLIPS = {
  'Step in': () => steps([[0.28, 0, 0.24, 'L'], [0.26, 0, 0.24, 'R'], [0.35, 0, 0, 'none'], [0.28, 0, -0.24, 'R'], [0.26, 0, -0.24, 'L']], 'Step in'),
  'Step back': () => steps([[0.28, 0, -0.24, 'R'], [0.26, 0, -0.24, 'L'], [0.35, 0, 0, 'none'], [0.28, 0, 0.24, 'L'], [0.26, 0, 0.24, 'R']], 'Step back'),
  'Double step back': () => steps([[0.24, 0, -0.22, 'R'], [0.22, 0, -0.22, 'L'], [0.24, 0, -0.22, 'R'], [0.22, 0, -0.22, 'L'], [0.3, 0, 0, 'none'], [0.3, 0, 0.44, 'L'], [0.3, 0, 0.44, 'R']], 'Double step back'),
  'In and out': () => steps([[0.24, 0, 0.26, 'L'], [0.22, 0, 0.26, 'R'], [0.24, 0, -0.26, 'R'], [0.22, 0, -0.26, 'L']], 'In and out'),
  'Shuffle in, shuffle out': () => steps([[0.25, 0, 0.18, 'both'], [0.25, 0, -0.18, 'both'], [0.25, 0, 0.18, 'both'], [0.25, 0, -0.18, 'both']], 'Shuffle in, shuffle out'),
  'Circle left': () => steps([[0.28, 0.22, 0.03, 'L', 10], [0.26, 0.22, 0.03, 'R', 10], [0.28, 0.22, 0.03, 'L', 10], [0.26, 0.22, 0.03, 'R', 10], [0.4, -0.88, -0.12, 'both', -40]], 'Circle left'),
  'Circle right': () => steps([[0.28, -0.22, 0.03, 'R', -10], [0.26, -0.22, 0.03, 'L', -10], [0.28, -0.22, 0.03, 'R', -10], [0.26, -0.22, 0.03, 'L', -10], [0.4, 0.88, -0.12, 'both', 40]], 'Circle right'),
  'Move around': () => steps([[0.3, 0.16, 0.06, 'L'], [0.28, 0.16, 0.06, 'R'], [0.3, -0.16, -0.06, 'R'], [0.28, -0.16, -0.06, 'L'], [0.3, -0.16, 0.06, 'R'], [0.28, -0.16, 0.06, 'L'], [0.3, 0.16, -0.06, 'L'], [0.28, 0.16, -0.06, 'R']], 'Move around'),
  'Cut the ring': () => steps([[0.28, 0.18, 0.18, 'L'], [0.26, 0.18, 0.18, 'R'], [0.28, -0.18, 0.18, 'R'], [0.26, -0.18, 0.18, 'L'], [0.45, 0, -0.72, 'both']], 'Cut the ring'),
  'Pivot': () => pivot(60, 'Pivot'),
  'Pivot left': () => pivot(60, 'Pivot left'),
  'Pivot right': () => pivot(-60, 'Pivot right'),
  'Angle out': () => {
    const a = steps([[0.28, 0.2, 0.16, 'L', 20], [0.26, 0.2, 0.16, 'R', 15]]);
    const b = steps([[0.3, -0.2, -0.16, 'R', -15], [0.28, -0.2, -0.16, 'L', -20]]);
    void b; return { ...chain([a, seq([[0.3, 'base', 'io']], { start: a.keys[a.keys.length - 1].p })]), name: 'Angle out' };
  },
  'Switch stance': () => {
    const sw = { blade: 38, Lf: [0.2, -0.24, 52, 24, 0], Rf: [-0.12, 0.25, 18, 0, 0], L: [0.11, 0.32, 0.2], R: [-0.1, 0.31, 0.33], Lp: [0.6, -1, -0.3], Rp: [-0.6, -1, -0.2], rz: -0.01, hyaw: 0 };
    return seq([[0.18, { ry: G.ry + 0.04, Lf: [0.12, 0.25, -18, 10, 0.05], Rf: [-0.2, -0.24, -52, 24, 0.05] }, 'io'], [0.22, sw, 'out'], [0.9, sw, 'lin'], [0.18, { ...sw, ry: G.ry + 0.04 }, 'io'], [0.24, 'base', 'out']], { name: 'Switch stance' });
  },
};
function pivot(deg, name) {
  const ox = G.Lf[0]; const oz = G.Lf[1];
  const turned = { yaw: deg, ox, oz, Rf: [G.Rf[0], G.Rf[1], G.Rf[2], 40, 0.02] };
  const done = { yaw: deg, ox, oz };
  return seq([[0.15, { ox, oz, Rf: [G.Rf[0], G.Rf[1], G.Rf[2], 35, 0] }, 'io'], [0.3, turned, 'io'], [0.12, done, 'out'], [0.5, done, 'lin'], [0.4, { ox, oz }, 'io']], { name });
}

// ---------- idle ----------
export function idleClip(intensity = 'moderate') {
  const amp = { light: 0.01, moderate: 0.016, high: 0.02, extreme: 0.024 }[intensity] || 0.016;
  const per = { light: 0.9, moderate: 0.75, high: 0.62, extreme: 0.55 }[intensity] || 0.75;
  const up = { ry: G.ry + amp, Rf: [G.Rf[0], G.Rf[1], G.Rf[2], 28, 0.008], Lf: [G.Lf[0], G.Lf[1], G.Lf[2], 6, 0.006], L: [G.L[0], G.L[1] + 0.008, G.L[2]], R: [G.R[0], G.R[1] + 0.008, G.R[2]] };
  const sway = { ry: G.ry - amp * 0.3, rx: 0.012, roll: -1.5, blade: G.blade + 2 };
  const sway2 = { ry: G.ry - amp * 0.3, rx: -0.012, roll: 1.5, blade: G.blade - 2 };
  return seq([[per / 2, up, 'sine'], [per / 2, sway, 'sine'], [per / 2, up, 'sine'], [per / 2, sway2, 'sine']], { loop: true, name: 'Guard' });
}
export function restClip() {
  const stand = { blade: -10, pitch: 2, ry: 1.0, L: [0.22, -0.32, 0.12], R: [-0.22, -0.32, 0.08], Lp: [0.3, -1, -1], Rp: [-0.3, -1, -1], Lr: 70, Rr: 70, Lf: [0.13, 0.08, -5, 0, 0], Rf: [-0.13, -0.08, -10, 0, 0], hpitch: 2, cpitch: 0 };
  const breathe = { ...stand, cpitch: -3, hpitch: -3, ry: 1.005 };
  return seq([[0.5, stand, 'io'], [1.6, breathe, 'sine'], [1.8, stand, 'sine']], { loop: true, start: P(stand), name: 'Rest' });
}

// ---------- combos and cue tokens ----------
// token: 'p1'..'p6' (+'b' for body), 'd:<defenseKey>', 'm:<Move label>'
export function tokenClip(tok) {
  if (tok[0] === 'p') return punch(+tok[1], tok.endsWith('b'));
  if (tok.startsWith('d:')) return (DEFENSE_CLIPS[tok.slice(2)] || DEFENSE_CLIPS.slip)();
  if (tok.startsWith('m:')) return (MOVE_CLIPS[tok.slice(2)] || MOVE_CLIPS['Move around'])();
  return null;
}
export function comboClip(tokens, speed = 1) {
  const clips = tokens.map(tokenClip).filter(Boolean);
  // trim the return-to-guard of punches that are followed by another punch so combos flow
  const flowing = clips.map((c, i) => {
    const next = tokens[i + 1];
    if (!next || tokens[i][0] !== 'p' || next[0] !== 'p') return c;
    const keys = c.keys.slice(); const last = keys[keys.length - 1]; const prev = keys[keys.length - 2];
    const mid = { t: prev.t + (last.t - prev.t) * 0.7, p: lerpPose(prev.p, last.p, 0.82), e: 'io' };
    keys[keys.length - 1] = mid;
    return { ...c, keys, dur: mid.t };
  });
  const clip = chain(flowing, speed);
  // make sure it ends exactly in guard
  clip.keys.push({ t: clip.dur + 0.12 / speed, p: P({}), e: 'io' });
  clip.dur += 0.12 / speed;
  return clip;
}

export { EASE, lerpPose };

// =====================================================================
// Exercises
// =====================================================================
const SIDE = { az: 90, el: 10, dist: 3.9, ty: 0.55 };
const SIDE_ST = { az: 80, el: 8, dist: 4.4, ty: 0.92 };
const FRONT34 = { az: 38, el: 9, dist: 4.4, ty: 0.95 };
const FRONT = { az: 12, el: 8, dist: 4.4, ty: 0.95 };

const STAND = P({
  blade: 0, pitch: 2, ry: 1.005, rx: 0, rz: 0, cyaw: 0, cpitch: 0, croll: 0, hpitch: 2, look: 1,
  L: [0.25, -0.33, 0.03], R: [-0.25, -0.33, 0.03], Lp: [0.3, 0, -1], Rp: [-0.3, 0, -1], Lr: 80, Rr: 80,
  Lf: [0.12, 0.0, -4, 0, 0], Rf: [-0.12, 0.0, 4, 0, 0],
});
const S = (part) => P(part, STAND);
const sq = (part = {}) => S({ Lf: [0.17, 0.0, -14, 0, 0], Rf: [-0.17, 0.0, 14, 0, 0], ...part });
const loopSeq = (steps, base, view, name) => seq(steps, { base, start: P({}, base), loop: true, view, name });

// floor bases ---------------------------------------------------------
const PLANK = P({
  blade: 0, rx: 0, rz: 0, ry: 0.5, pitch: 72, roll: 0, cyaw: 0, cpitch: 0, croll: 0, look: 0, hpitch: -8, hyaw: 0,
  hw: 1, L: [0.19, 0.06, 0.52], R: [-0.19, 0.06, 0.52], Lp: [0.7, 0, -1], Rp: [-0.7, 0, -1], Lr: 60, Rr: 60,
  Lf: [0.1, -1.05, 0, 80, 0], Rf: [-0.1, -1.05, 0, 80, 0], Lk: [0, -1, 0], Rk: [0, -1, 0],
});
const PL = (part) => P(part, PLANK);
const SUPINE = P({
  blade: 180, rx: 0, rz: 0, ry: 0.12, pitch: -88, roll: 0, cyaw: 0, cpitch: 0, croll: 0, look: 0, hpitch: 8, hyaw: 0,
  hw: 1, L: [0.3, 0.06, 0.15], R: [-0.3, 0.06, 0.15], Lp: [0, 1, 0], Rp: [0, 1, 0], Lr: 0, Rr: 0,
  Lf: [0.12, -0.55, 0, 0, 0], Rf: [-0.12, -0.55, 0, 0, 0], Lk: [0, 1, 0], Rk: [0, 1, 0],
});
const SU = (part) => P(part, SUPINE);
const SEATED = P({
  blade: 0, rx: 0, rz: 0, ry: 0.13, pitch: -45, roll: 0, cyaw: 0, cpitch: 10, croll: 0, look: 0.6, hpitch: 20,
  hw: 0, L: [0.12, 0.05, 0.35], R: [-0.12, 0.05, 0.35], Lp: [0.6, -1, -0.3], Rp: [-0.6, -1, -0.3], Lr: 90, Rr: 90,
  Lf: [0.13, 0.5, 0, -30, 0.06], Rf: [-0.13, 0.5, 0, -30, 0.06], Lk: [0, 1, 0.3], Rk: [0, 1, 0.3],
});
const SE = (part) => P(part, SEATED);
const PRONE = P({
  blade: 0, rx: 0, rz: 0, ry: 0.12, pitch: 90, roll: 0, cyaw: 0, cpitch: 0, croll: 0, look: 0, hpitch: -10,
  hw: 1, L: [0.3, 0.06, 0.25], R: [-0.3, 0.06, 0.25], Lp: [0, 1, 0], Rp: [0, 1, 0], Lr: 0, Rr: 0,
  Lf: [0.11, -0.93, 0, 80, -0.05], Rf: [-0.11, -0.93, 0, 80, -0.05], Lk: [0, -1, 0], Rk: [0, -1, 0],
});
const PR = (part) => P(part, PRONE);
const FOURS = P({
  blade: 0, rx: 0, rz: 0, ry: 0.55, pitch: 85, roll: 0, cpitch: 0, look: 0, hpitch: -5,
  hw: 1, L: [0.17, 0.06, 0.52], R: [-0.17, 0.06, 0.52], Lp: [0.6, 0, -1], Rp: [-0.6, 0, -1], Lr: 60, Rr: 60,
  Lf: [0.11, -0.45, 0, 85, 0], Rf: [-0.11, -0.45, 0, 85, 0], Lk: [0, -1, 0.1], Rk: [0, -1, 0.1],
});
const FO = (part) => P(part, FOURS);

// standing exercises ----------------------------------------------------
const EX = {
  squat: (slow) => loopSeq([
    [slow ? 2.4 : 1.1, sq({ ry: 0.66, pitch: 32, cpitch: -6, hpitch: -18, rz: -0.08, L: [0.14, 0.12, 0.42], R: [-0.14, 0.12, 0.42], Lp: [0.4, -1, 0], Rp: [-0.4, -1, 0] }), 'io'],
    [0.3, sq({ ry: 0.66, pitch: 32, cpitch: -6, hpitch: -18, rz: -0.08, L: [0.14, 0.12, 0.42], R: [-0.14, 0.12, 0.42], Lp: [0.4, -1, 0], Rp: [-0.4, -1, 0] }), 'lin'],
    [slow ? 1.0 : 0.8, sq(), 'io'],
    [0.3, sq(), 'lin'],
  ], sq(), FRONT34, 'Squat'),
  goblet: () => loopSeq([
    [1.2, sq({ ry: 0.64, pitch: 22, rz: -0.06, L: [0.06, 0.1, 0.22], R: [-0.06, 0.1, 0.22], Lp: [0.4, -1, 0], Rp: [-0.4, -1, 0], Lr: 90, Rr: 90 }), 'io'],
    [0.3, sq({ ry: 0.64, pitch: 22, rz: -0.06, L: [0.06, 0.1, 0.22], R: [-0.06, 0.1, 0.22], Lp: [0.4, -1, 0], Rp: [-0.4, -1, 0], Lr: 90, Rr: 90 }), 'lin'],
    [0.9, sq({ L: [0.06, 0.12, 0.2], R: [-0.06, 0.12, 0.2], Lp: [0.4, -1, 0], Rp: [-0.4, -1, 0], Lr: 90, Rr: 90 }), 'io'],
  ], sq({ L: [0.06, 0.12, 0.2], R: [-0.06, 0.12, 0.2], Lp: [0.4, -1, 0], Rp: [-0.4, -1, 0], Lr: 90, Rr: 90 }), FRONT34, 'Goblet squat'),
  wallsit: () => loopSeq([
    [1.5, sq({ ry: 0.56, pitch: 2, rz: -0.25, L: [0.24, -0.1, 0.1], R: [-0.24, -0.1, 0.1], Lf: [0.15, 0.1, -6, 0, 0], Rf: [-0.15, 0.1, 6, 0, 0] }), 'sine'],
    [1.5, sq({ ry: 0.565, pitch: 3, rz: -0.25, L: [0.24, -0.1, 0.1], R: [-0.24, -0.1, 0.1], Lf: [0.15, 0.1, -6, 0, 0], Rf: [-0.15, 0.1, 6, 0, 0] }), 'sine'],
  ], sq({ ry: 0.56, pitch: 2, rz: -0.25, L: [0.24, -0.1, 0.1], R: [-0.24, -0.1, 0.1], Lf: [0.15, 0.1, -6, 0, 0], Rf: [-0.15, 0.1, 6, 0, 0] }), SIDE_ST, 'Wall sit'),
  squatjump: () => loopSeq([
    [0.45, sq({ ry: 0.7, pitch: 30, L: [0.22, -0.2, -0.1], R: [-0.22, -0.2, -0.1] }), 'io'],
    [0.22, sq({ ry: 1.18, pitch: 0, L: [0.18, 0.55, 0.15], R: [-0.18, 0.55, 0.15], Lf: [0.17, 0, -14, 30, 0.16], Rf: [-0.17, 0, 14, 30, 0.16] }), 'out'],
    [0.25, sq({ ry: 0.86, pitch: 14 }), 'in'],
    [0.3, sq(), 'io'],
  ], sq(), FRONT34, 'Squat jump'),
  lunge: (twist) => {
    const down = (side) => S({
      ry: 0.6, pitch: 4, rz: side === 'R' ? 0.05 : -0.05,
      Lf: side === 'R' ? [0.12, 0.25, 0, 0, 0] : [0.12, -0.45, 0, 70, 0],
      Rf: side === 'R' ? [-0.12, -0.45, 0, 70, 0] : [-0.12, 0.25, 0, 0, 0],
      cyaw: twist ? (side === 'R' ? 40 : -40) : 0,
      L: twist ? [0.15, 0.25, 0.3] : [0.2, -0.15, 0.05], R: twist ? [-0.15, 0.25, 0.3] : [-0.2, -0.15, 0.05],
      Lp: [0.5, -1, 0], Rp: [-0.5, -1, 0], Lk: side === 'R' ? null : [0, -0.3, 1], Rk: side === 'R' ? [0, -0.3, 1] : null,
    });
    return loopSeq([[0.9, down('R'), 'io'], [0.3, down('R'), 'lin'], [0.8, STAND, 'io'], [0.9, down('L'), 'io'], [0.3, down('L'), 'lin'], [0.8, STAND, 'io']], STAND, twist ? FRONT34 : SIDE_ST, twist ? 'Rotational lunge' : 'Lunge');
  },
  jumplunge: () => {
    const a = S({ ry: 0.62, Lf: [0.12, 0.3, 0, 0, 0], Rf: [-0.12, -0.42, 0, 70, 0], L: [0.2, 0.1, -0.2], R: [-0.2, 0.25, 0.3], Lp: [0.5, -1, 0], Rp: [-0.5, -1, 0], Rk: [0, -0.3, 1] });
    const b = S({ ry: 0.62, Rf: [-0.12, 0.3, 0, 0, 0], Lf: [0.12, -0.42, 0, 70, 0], R: [-0.2, 0.1, -0.2], L: [0.2, 0.25, 0.3], Lp: [0.5, -1, 0], Rp: [-0.5, -1, 0], Lk: [0, -0.3, 1] });
    const air = S({ ry: 1.12, Lf: [0.12, -0.05, 0, 30, 0.2], Rf: [-0.12, -0.05, 0, 30, 0.2] });
    return loopSeq([[0.3, a, 'io'], [0.25, air, 'out'], [0.25, b, 'in'], [0.3, b, 'lin'], [0.25, air, 'out'], [0.25, a, 'in']], a, SIDE_ST, 'Jump lunge');
  },
  calf: () => loopSeq([[0.7, S({ Lf: [0.12, 0, -4, 38, 0], Rf: [-0.12, 0, 4, 38, 0], L: [0.25, -0.33, 0.03], R: [-0.25, -0.33, 0.03] }), 'io'], [0.3, S({ Lf: [0.12, 0, -4, 38, 0], Rf: [-0.12, 0, 4, 38, 0] }), 'lin'], [0.7, STAND, 'io']], STAND, SIDE_ST, 'Calf raise'),
  jacks: () => loopSeq([
    [0.22, S({ ry: 1.04, Lf: [0.12, 0, -4, 25, 0.06], Rf: [-0.12, 0, 4, 25, 0.06] }), 'out'],
    [0.22, S({ ry: 0.98, Lf: [0.34, 0, -15, 0, 0], Rf: [-0.34, 0, 15, 0, 0], L: [0.32, 0.72, 0.02], R: [-0.32, 0.72, 0.02], Lp: [1, 0, 0], Rp: [-1, 0, 0], Lr: 0, Rr: 0 }), 'in'],
    [0.22, S({ ry: 1.04, Lf: [0.3, 0, -10, 25, 0.06], Rf: [-0.3, 0, 10, 25, 0.06], L: [0.42, 0.45, 0.02], R: [-0.42, 0.45, 0.02], Lp: [1, 0, 0], Rp: [-1, 0, 0] }), 'out'],
    [0.22, STAND, 'in'],
  ], STAND, FRONT, 'Jumping jacks'),
  highknees: (slow) => {
    const d = slow ? 0.55 : 0.2;
    const up = (s) => S({ ry: slow ? 1.0 : 1.03, pitch: slow ? 0 : -4, Lf: s === 'L' ? [0.12, 0.2, 0, 50, slow ? 0.3 : 0.48] : [0.12, 0, -4, slow ? 0 : 20, 0], Rf: s === 'R' ? [-0.12, 0.2, 0, 50, slow ? 0.3 : 0.48] : [-0.12, 0, 4, slow ? 0 : 20, 0], L: s === 'L' ? [0.2, -0.15, -0.15] : [0.2, 0.15, 0.22], R: s === 'R' ? [-0.2, -0.15, -0.15] : [-0.2, 0.15, 0.22], Lp: [0.3, -1, -0.5], Rp: [-0.3, -1, -0.5], Lr: 90, Rr: 90 });
    return loopSeq([[d, up('L'), 'io'], [d * 0.6, up('N'), 'io'], [d, up('R'), 'io'], [d * 0.6, up('N'), 'io']], up('N'), FRONT34, slow ? 'March' : 'High knees');
  },
  rope: () => {
    const h = S({ L: [0.26, -0.18, 0.12], R: [-0.26, -0.18, 0.12], Lp: [0.6, -1, -0.3], Rp: [-0.6, -1, -0.3], Lr: 90, Rr: 90, Lf: [0.09, 0, -2, 25, 0.0], Rf: [-0.09, 0, 2, 25, 0.0], ry: 0.99 });
    const air = { ...h, ry: 1.04, Lf: [0.09, 0, -2, 30, 0.05], Rf: [-0.09, 0, 2, 30, 0.05], L: [0.27, -0.17, 0.14], R: [-0.27, -0.17, 0.14] };
    return loopSeq([[0.2, air, 'out'], [0.2, h, 'in']], h, FRONT34, 'Jump rope');
  },
  fastfeet: () => {
    const b = P({ ry: G.ry - 0.06, pitch: 14, blade: -10, L: [0.1, 0.3, 0.3], R: [-0.1, 0.3, 0.3], Lf: [0.18, 0.05, -10, 30, 0], Rf: [-0.18, -0.05, -10, 30, 0] });
    return loopSeq([[0.11, { ...b, Lf: [0.18, 0.05, -10, 40, 0.06] }, 'out'], [0.11, b, 'in'], [0.11, { ...b, Rf: [-0.18, -0.05, -10, 40, 0.06] }, 'out'], [0.11, b, 'in']], b, FRONT34, 'Fast feet');
  },
  calfsingle: null,
  rdl: (single) => {
    const down = S({ ry: 0.94, pitch: 75, cpitch: 0, hpitch: -40, rz: -0.1, L: [0.1, -0.5, 0.1], R: [-0.1, -0.5, 0.1], Lp: [0.3, 0, -1], Rp: [-0.3, 0, -1], Lr: 60, Rr: 60, Lf: [0.12, 0, 0, 0, 0], Rf: single ? [-0.12, -0.75, 0, 30, 0.55] : [-0.12, 0, 0, 0, 0], Rk: single ? [0, -1, 0] : null });
    return loopSeq([[1.2, down, 'io'], [0.3, down, 'lin'], [1.0, STAND, 'io'], [0.3, STAND, 'lin']], STAND, SIDE_ST, single ? 'Single-leg RDL' : 'Romanian deadlift');
  },
  row: () => {
    const hinge = S({ ry: 0.92, pitch: 50, hpitch: -30, rz: -0.06, L: [0.14, -0.55, 0.05], R: [-0.14, -0.55, 0.05], Lp: [0.3, 0, -1], Rp: [-0.3, 0, -1], Lr: 90, Rr: 90, Lf: [0.15, 0, -8, 0, 0], Rf: [-0.15, 0, 8, 0, 0] });
    const pull = { ...hinge, L: [0.2, -0.22, -0.12], R: [-0.2, -0.22, -0.12], Lp: [0.4, 0.3, -1], Rp: [-0.4, 0.3, -1] };
    return loopSeq([[0.7, pull, 'out'], [0.3, pull, 'lin'], [0.9, hinge, 'io']], hinge, SIDE_ST, 'Bent-over row');
  },
  press: () => {
    const rack = S({ L: [0.22, 0.32, 0.08], R: [-0.22, 0.32, 0.08], Lp: [0.6, -1, 0.1], Rp: [-0.6, -1, 0.1], Lr: 0, Rr: 0 });
    const top = S({ L: [0.15, 0.95, 0.05], R: [-0.15, 0.95, 0.05], Lp: [1, 0, 0], Rp: [-1, 0, 0], Lr: 0, Rr: 0 });
    return loopSeq([[0.8, top, 'out'], [0.3, top, 'lin'], [0.9, rack, 'io']], rack, FRONT, 'Shoulder press');
  },
  swing: () => {
    const low = S({ ry: 0.84, pitch: 55, rz: -0.12, hpitch: -30, L: [0.04, -0.55, -0.15], R: [-0.04, -0.55, -0.15], Lp: [0.3, 0, -1], Rp: [-0.3, 0, -1], Lr: 90, Rr: 90, Lf: [0.18, 0, -12, 0, 0], Rf: [-0.18, 0, 12, 0, 0] });
    const high = S({ ry: 1.0, pitch: -2, L: [0.04, 0.12, 0.6], R: [-0.04, 0.12, 0.6], Lp: [0.3, -1, 0], Rp: [-0.3, -1, 0], Lr: 90, Rr: 90, Lf: [0.18, 0, -12, 0, 0], Rf: [-0.18, 0, 12, 0, 0] });
    return loopSeq([[0.45, high, 'out'], [0.55, low, 'in']], low, SIDE_ST, 'Swing');
  },
  armcircles: () => {
    const c = (a) => { const r = 0.12; const y = 0.32 + Math.sin(a) * r; const z = 0.05 + Math.cos(a) * r; return S({ L: [0.72, y, z], R: [-0.72, y, z], Lp: [0, -1, 0], Rp: [0, -1, 0], Lr: 0, Rr: 0 }); };
    return loopSeq([[0.25, c(Math.PI / 2), 'lin'], [0.25, c(Math.PI), 'lin'], [0.25, c(Math.PI * 1.5), 'lin'], [0.25, c(0), 'lin']], c(0), FRONT, 'Arm circles');
  },
  hipcircles: () => {
    const h = (x, z, r, p) => S({ rx: x, rz: z, roll: r, pitch: p, L: [0.2, -0.12, -0.02], R: [-0.2, -0.12, -0.02], Lp: [1, 0, -0.3], Rp: [-1, 0, -0.3], Lf: [0.17, 0, -8, 0, 0], Rf: [-0.17, 0, 8, 0, 0], ry: 0.98 });
    return loopSeq([[0.5, h(0.06, 0, -6, 2), 'sine'], [0.5, h(0, 0.06, 0, 8), 'sine'], [0.5, h(-0.06, 0, 6, 2), 'sine'], [0.5, h(0, -0.06, 0, -6), 'sine']], h(0, -0.06, 0, -6), FRONT34, 'Hip circles');
  },
  legswing: () => {
    const base = S({ L: [0.32, -0.05, 0.05], R: [-0.32, -0.05, 0.05], Lp: [1, -1, 0], Rp: [-1, -1, 0] });
    return loopSeq([[0.5, { ...base, Rf: [-0.12, 0.55, 0, -30, 0.45], Rk: [0, 0, 1], pitch: -4 }, 'sine'], [0.5, { ...base, Rf: [-0.12, -0.45, 0, 40, 0.3], Rk: [0, 0, 1], pitch: 10 }, 'sine']], base, SIDE_ST, 'Leg swings');
  },
  torsotwist: () => {
    const b = S({ L: [0.16, 0.25, 0.2], R: [-0.16, 0.25, 0.2], Lp: [0.6, -1, 0], Rp: [-0.6, -1, 0], Lr: 90, Rr: 90, Lf: [0.17, 0, -8, 0, 0], Rf: [-0.17, 0, 8, 0, 0] });
    return loopSeq([[0.5, { ...b, cyaw: 45, blade: 15, Rf: [-0.17, 0, 30, 30, 0] }, 'sine'], [0.5, { ...b, cyaw: -45, blade: -15, Lf: [0.17, 0, -30, 30, 0] }, 'sine']], b, FRONT, 'Torso twists');
  },
  neck: () => loopSeq([[0.9, S({ look: 0, hroll: 25, hpitch: 0 }), 'sine'], [0.9, S({ look: 0, hpitch: 30 }), 'sine'], [0.9, S({ look: 0, hroll: -25 }), 'sine'], [0.9, S({ look: 0, hpitch: -10 }), 'sine']], S({ look: 0, hpitch: -10 }), { az: 25, el: 5, dist: 2.2, ty: 1.4 }, 'Neck mobility'),
  passthrough: () => {
    const a = S({ L: [0.35, -0.3, 0.25], R: [-0.35, -0.3, 0.25], Lp: [1, 0, 0], Rp: [-1, 0, 0], Lr: 0, Rr: 0 });
    const b = S({ L: [0.38, 0.8, 0.0], R: [-0.38, 0.8, 0.0], Lp: [1, 0, 0], Rp: [-1, 0, 0], Lr: 0, Rr: 0 });
    const c = S({ L: [0.4, 0.05, -0.45], R: [-0.4, 0.05, -0.45], Lp: [1, 0, 0], Rp: [-1, 0, 0], Lr: 0, Rr: 0 });
    return loopSeq([[0.9, b, 'sine'], [0.9, c, 'sine'], [0.9, b, 'sine'], [0.9, a, 'sine']], a, SIDE_ST, 'Shoulder pass-throughs');
  },
  wrists: () => {
    const b = S({ L: [0.12, 0.15, 0.35], R: [-0.12, 0.15, 0.35], Lp: [0.6, -1, 0], Rp: [-0.6, -1, 0] });
    return loopSeq([[0.4, { ...b, Lr: 0, Rr: 0 }, 'sine'], [0.4, { ...b, Lr: 170, Rr: 170 }, 'sine']], b, FRONT34, 'Wrist circles');
  },
  hamstring: () => {
    const d = S({ ry: 0.99, pitch: 70, hpitch: -20, rz: -0.12, L: [0.08, -0.72, 0.25], R: [-0.08, -0.72, 0.25], Lp: [0.3, 0, -1], Rp: [-0.3, 0, -1], Lf: [0.1, 0, 0, 0, 0], Rf: [-0.1, 0, 0, 0, 0] });
    return loopSeq([[1.6, d, 'sine'], [1.6, { ...d, pitch: 78, ry: 0.985 }, 'sine']], d, SIDE_ST, 'Hamstring stretch');
  },
  quad: () => {
    const d = S({ Rf: [-0.1, -0.32, 0, 60, 0.62], Rk: [0, -1, 0], R: [-0.14, -0.4, -0.25], Rp: [-0.3, 0, 1], L: [0.4, 0.25, 0.1], Lp: [1, -1, 0], ry: 1.0 });
    return loopSeq([[1.6, d, 'sine'], [1.6, { ...d, pitch: 6 }, 'sine']], d, SIDE_ST, 'Quad stretch');
  },
  chestopen: () => {
    const d = S({ L: [0.08, -0.4, -0.3], R: [-0.08, -0.4, -0.3], Lp: [1, 0, 0], Rp: [-1, 0, 0], cpitch: -12, hpitch: -12, Lr: 90, Rr: 90 });
    return loopSeq([[1.6, d, 'sine'], [1.6, { ...d, cpitch: -16, L: [0.08, -0.36, -0.36], R: [-0.08, -0.36, -0.36] }, 'sine']], d, SIDE_ST, 'Chest opener');
  },
  shoulderstretch: () => {
    const d = S({ R: [0.32, 0.26, 0.08], Rp: [-0.2, -1, 0.5], Rr: 0, L: [0.1, 0.22, 0.22], Lp: [0.6, -1, 0], cyaw: 10 });
    return loopSeq([[1.6, d, 'sine'], [1.6, { ...d, R: [0.35, 0.25, 0.06] }, 'sine']], d, FRONT, 'Shoulder stretch');
  },
  breathe: () => {
    const d = S({ L: [0.06, -0.08, 0.16], R: [-0.06, -0.12, 0.16], Lp: [1, -0.5, 0], Rp: [-1, -0.5, 0], Lr: 0, Rr: 0, hpitch: 4 });
    return loopSeq([[2, { ...d, cpitch: -5, L: [0.06, -0.06, 0.19], R: [-0.06, -0.1, 0.19], ry: 1.01 }, 'sine'], [2, d, 'sine']], d, FRONT34, 'Breathing');
  },
  shake: () => {
    const a = S({ L: [0.3, -0.3, 0.05], R: [-0.3, -0.3, 0.1], ry: 1.0, Lf: [0.13, 0, -4, 20, 0.02] });
    const b = S({ L: [0.28, -0.28, 0.1], R: [-0.28, -0.31, 0.03], ry: 0.99, Rf: [-0.13, 0, 4, 20, 0.02] });
    return loopSeq([[0.18, a, 'sine'], [0.18, b, 'sine']], b, FRONT34, 'Shake it out');
  },
  deepsquat: () => {
    const d = sq({ ry: 0.42, pitch: 38, cpitch: -10, hpitch: -20, rz: -0.12, L: [0.08, -0.05, 0.42], R: [-0.08, -0.05, 0.42], Lp: [0.5, -1, 0], Rp: [-0.5, -1, 0], Lf: [0.2, 0.02, -20, 0, 0], Rf: [-0.2, 0.02, 20, 0, 0], Lk: [0.5, 0, 1], Rk: [-0.5, 0, 1] });
    return loopSeq([[1.6, d, 'sine'], [1.6, { ...d, ry: 0.44, rx: 0.03 }, 'sine']], d, FRONT34, 'Deep squat');
  },
  anklerock: () => {
    const a = S({ ry: 0.55, Lf: [0.12, 0.25, 0, 0, 0], Rf: [-0.12, -0.42, 0, 70, 0], Rk: [0, -0.3, 1], L: [0.15, -0.1, 0.35], R: [-0.15, -0.1, 0.35], Lp: [0.5, -1, 0], Rp: [-0.5, -1, 0], pitch: 6 });
    return loopSeq([[0.9, { ...a, rz: 0.12, ry: 0.53 }, 'sine'], [0.9, a, 'sine']], a, SIDE_ST, 'Ankle rocks');
  },
  wgs: () => {
    const a = S({ ry: 0.55, pitch: 45, Lf: [0.14, 0.42, 0, 0, 0], Rf: [-0.12, -0.55, 0, 75, 0], Rk: [0, -0.3, 1], hw: 1, L: [0.4, 0.06, 0.35], R: [-0.08, 0.15, 0.35], Lp: [0.5, -1, 0], Rp: [-0.5, -1, 0], look: 0, hpitch: -10 });
    const b = { ...a, hw: 1, R: [-0.25, 1.1, 0.15], Rp: [-1, 0, 0], cyaw: -50, croll: 12, look: 0.3 };
    return loopSeq([[1.3, b, 'sine'], [0.6, b, 'lin'], [1.2, a, 'sine']], a, FRONT34, 'World’s greatest stretch');
  },
  pistol: () => {
    const d = S({ ry: 0.52, pitch: 30, rz: -0.12, Lf: [0.1, 0, 0, 0, 0], Rf: [-0.14, 0.55, 0, -20, 0.3], Rk: [0, 1, 0.5], L: [0.12, 0.1, 0.5], R: [-0.12, 0.1, 0.5], Lp: [0.4, -1, 0], Rp: [-0.4, -1, 0] });
    const up = S({ Rf: [-0.14, 0.35, 0, -20, 0.3], Rk: [0, 1, 0.5], L: [0.12, 0.1, 0.5], R: [-0.12, 0.1, 0.5], Lp: [0.4, -1, 0], Rp: [-0.4, -1, 0] });
    return loopSeq([[1.5, d, 'io'], [0.3, d, 'lin'], [1.2, up, 'io']], up, SIDE_ST, 'Pistol squat');
  },
  skater: () => {
    const l = S({ rx: 0.35, ry: 0.78, pitch: 30, blade: 10, Lf: [0.35, 0, -10, 0, 0], Rf: [0.2, -0.35, 10, 40, 0.12], L: [0.0, -0.05, 0.3], R: [0.1, 0.1, 0.45], Lp: [0.3, -1, 0], Rp: [-0.3, -1, 0] });
    const r = S({ rx: -0.35, ry: 0.78, pitch: 30, blade: -10, Rf: [-0.35, 0, 10, 0, 0], Lf: [-0.2, -0.35, -10, 40, 0.12], R: [0.0, -0.05, 0.3], L: [-0.1, 0.1, 0.45], Lp: [0.3, -1, 0], Rp: [-0.3, -1, 0] });
    const air = S({ ry: 1.08, pitch: 15, Lf: [0.12, -0.1, 0, 30, 0.15], Rf: [-0.12, -0.1, 0, 30, 0.15] });
    return loopSeq([[0.3, l, 'io'], [0.22, air, 'out'], [0.22, r, 'in'], [0.3, r, 'lin'], [0.22, air, 'out'], [0.22, l, 'in']], l, FRONT, 'Skater jumps');
  },
};

// floor exercises -------------------------------------------------------
Object.assign(EX, {
  pushup: (slow) => {
    const down = PL({ ry: 0.3, pitch: 80, Lp: [0.8, 0.3, -1], Rp: [-0.8, 0.3, -1] });
    return loopSeq([[slow ? 1.2 : 0.7, down, 'io'], [slow ? 2 : 0.1, down, 'lin'], [slow ? 0.8 : 0.6, PLANK, 'io'], [0.2, PLANK, 'lin']], PLANK, SIDE, 'Push-up');
  },
  pike: () => {
    const top = PL({ ry: 0.9, pitch: 135, rz: -0.2, L: [0.19, 0.06, 0.35], R: [-0.19, 0.06, 0.35], Lf: [0.12, -0.68, 0, 60, 0], Rf: [-0.12, -0.68, 0, 60, 0], hpitch: 20, Lk: [0, 0, 1], Rk: [0, 0, 1] });
    const dn = { ...top, ry: 0.78, rz: -0.08, pitch: 125 };
    return loopSeq([[0.9, dn, 'io'], [0.8, top, 'io']], top, SIDE, 'Pike push-up');
  },
  plank: () => {
    const f = PL({ ry: 0.36, pitch: 82, L: [0.12, 0.05, 0.62], R: [-0.12, 0.05, 0.62], Lp: [0.3, -1, 0.1], Rp: [-0.3, -1, 0.1], Lr: 90, Rr: 90, Lf: [0.1, -1.1, 0, 80, 0], Rf: [-0.1, -1.1, 0, 80, 0] });
    return loopSeq([[1.6, { ...f, ry: 0.37 }, 'sine'], [1.6, f, 'sine']], f, SIDE, 'Plank');
  },
  planktap: () => {
    const tapL = PL({ L: [0.0, 0.42, 0.42], Lp: [0.3, -1, 0], roll: -4, R: [-0.17, 0.06, 0.52], Lf: [0.15, -1.05, 0, 80, 0], Rf: [-0.15, -1.05, 0, 80, 0] });
    const tapR = PL({ R: [0.0, 0.42, 0.42], Rp: [-0.3, -1, 0], roll: 4, L: [0.17, 0.06, 0.52], Lf: [0.15, -1.05, 0, 80, 0], Rf: [-0.15, -1.05, 0, 80, 0] });
    const b = PL({ Lf: [0.15, -1.05, 0, 80, 0], Rf: [-0.15, -1.05, 0, 80, 0] });
    return loopSeq([[0.35, tapL, 'io'], [0.3, b, 'io'], [0.35, tapR, 'io'], [0.3, b, 'io']], b, FRONT34, 'Plank shoulder taps');
  },
  climbers: () => {
    const kL = PL({ Lf: [0.11, -0.3, 0, 70, 0.12], Lk: [0, -0.5, 1], ry: 0.52 });
    const kR = PL({ Rf: [-0.11, -0.3, 0, 70, 0.12], Rk: [0, -0.5, 1], ry: 0.52 });
    return loopSeq([[0.2, kL, 'io'], [0.2, kR, 'io']], kR, SIDE, 'Mountain climbers');
  },
  bear: () => {
    const b = FO({ ry: 0.52, pitch: 80, Lf: [0.13, -0.62, 0, 80, 0.0], Rf: [-0.13, -0.62, 0, 80, 0.0], Lk: [0, -0.5, 1], Rk: [0, -0.5, 1], L: [0.17, 0.06, 0.5], R: [-0.17, 0.06, 0.5] });
    const s1 = { ...b, rz: 0.06, L: [0.17, 0.06, 0.62], Rf: [-0.13, -0.5, 0, 80, 0.06] };
    const s2 = { ...b, rz: 0.12, R: [-0.17, 0.06, 0.68], L: [0.17, 0.06, 0.62], Lf: [0.13, -0.5, 0, 80, 0.06], Rf: [-0.13, -0.5, 0, 80, 0] };
    return loopSeq([[0.4, s1, 'io'], [0.4, s2, 'io'], [0.6, s1, 'io'], [0.6, b, 'io']], b, SIDE, 'Bear crawl');
  },
  burpee: () => {
    const crouch = sq({ ry: 0.48, pitch: 55, hw: 1, look: 0, hpitch: -10, L: [0.16, 0.06, 0.4], R: [-0.16, 0.06, 0.4], Lp: [0.6, 0, -1], Rp: [-0.6, 0, -1], Lf: [0.15, 0, -10, 20, 0], Rf: [-0.15, 0, 10, 20, 0] });
    const plank = PL({ L: [0.16, 0.06, 0.4], R: [-0.16, 0.06, 0.4], rz: -0.1, Lf: [0.1, -1.14, 0, 80, 0], Rf: [-0.1, -1.14, 0, 80, 0] });
    const chest = { ...plank, ry: 0.22, pitch: 84 };
    const jump = sq({ ry: 1.17, L: [0.18, 0.85, 0.05], R: [-0.18, 0.85, 0.05], Lp: [1, 0, 0], Rp: [-1, 0, 0], Lf: [0.15, 0, -10, 30, 0.14], Rf: [-0.15, 0, 10, 30, 0.14], Lr: 0, Rr: 0 });
    return loopSeq([[0.35, crouch, 'io'], [0.22, plank, 'out'], [0.3, chest, 'io'], [0.3, plank, 'io'], [0.22, crouch, 'in'], [0.3, jump, 'out'], [0.3, sq(), 'in']], sq(), SIDE, 'Burpee');
  },
  sprawl: () => {
    const sp = PL({ ry: 0.22, pitch: 82, rz: -0.12, L: [0.18, 0.06, 0.4], R: [-0.18, 0.06, 0.4], Lf: [0.25, -1.02, -20, 40, 0], Rf: [-0.25, -1.02, 20, 40, 0], hpitch: 10, Lk: [0.4, -1, 0], Rk: [-0.4, -1, 0] });
    return loopSeq([[0.25, sp, 'out'], [0.25, sp, 'lin'], [0.45, P({}), 'io'], [0.5, P({}), 'lin']], P({}), SIDE, 'Sprawl');
  },
  dips: () => {
    const up = P({ blade: 0, ry: 0.5, rz: 0.15, pitch: -5, look: 0.5, hpitch: 8, hw: 1, L: [0.2, 0.48, -0.08], R: [-0.2, 0.48, -0.08], Lp: [0.3, 0, -1], Rp: [-0.3, 0, -1], Lr: 0, Rr: 0, Lf: [0.13, 0.75, 0, -30, 0.05], Rf: [-0.13, 0.75, 0, -30, 0.05], Lk: [0, 1, 0.2], Rk: [0, 1, 0.2] });
    const dn = { ...up, ry: 0.28, pitch: -2 };
    return loopSeq([[0.8, dn, 'io'], [0.7, up, 'io']], up, SIDE, 'Chair dips');
  },
  bridge: () => {
    const down = SU({ Lf: [0.13, -0.42, 0, -10, 0.0], Rf: [-0.13, -0.42, 0, -10, 0.0] });
    const up = { ...down, ry: 0.34, pitch: -115, rz: -0.12, Lf: [0.13, -0.38, 0, -10, 0], Rf: [-0.13, -0.38, 0, -10, 0] };
    return loopSeq([[0.8, up, 'io'], [0.4, up, 'lin'], [0.8, down, 'io']], down, SIDE, 'Glute bridge');
  },
  crunch: () => {
    const d = SU({ Lf: [0.13, -0.42, 0, -10, 0], Rf: [-0.13, -0.42, 0, -10, 0], L: [0.1, 0.25, 0.42], R: [-0.1, 0.25, 0.42], hw: 1, Lp: [1, 0, 0], Rp: [-1, 0, 0] });
    const u = { ...d, cpitch: 30, pitch: -82, hpitch: 25, L: [0.1, 0.42, 0.25], R: [-0.1, 0.42, 0.25] };
    return loopSeq([[0.6, u, 'io'], [0.6, d, 'io']], d, SIDE, 'Crunch');
  },
  bicycle: () => {
    const b = SU({ cpitch: 28, hpitch: 25, L: [0.12, 0.45, 0.3], R: [-0.12, 0.45, 0.3], hw: 1, Lp: [1, 0.2, 0], Rp: [-1, 0.2, 0], Lk: [0, 1, 0.2], Rk: [0, 1, 0.2] });
    const a = { ...b, cyaw: 30, Lf: [0.13, -0.3, 0, -20, 0.35], Rf: [-0.13, -0.85, 0, -20, 0.25] };
    const c = { ...b, cyaw: -30, Rf: [-0.13, -0.3, 0, -20, 0.35], Lf: [0.13, -0.85, 0, -20, 0.25] };
    return loopSeq([[0.55, a, 'sine'], [0.55, c, 'sine']], c, SIDE, 'Bicycle crunch');
  },
  legraise: () => {
    const dn = SU({ Lf: [0.1, -0.92, 0, -10, 0.12], Rf: [-0.1, -0.92, 0, -10, 0.12], L: [0.22, 0.06, -0.15], R: [-0.22, 0.06, -0.15], Lk: [0, 1, 0], Rk: [0, 1, 0] });
    const up = { ...dn, Lf: [0.1, -0.12, 0, -10, 0.85], Rf: [-0.1, -0.12, 0, -10, 0.85] };
    return loopSeq([[0.9, up, 'io'], [1.0, dn, 'io']], dn, SIDE, 'Leg raise');
  },
  hollow: () => {
    const h = SU({ ry: 0.14, cpitch: 22, hpitch: 20, Lf: [0.08, -0.9, 0, -10, 0.25], Rf: [-0.08, -0.9, 0, -10, 0.25], L: [0.15, 0.3, 0.85], R: [-0.15, 0.3, 0.85], hw: 1, Lp: [1, 0, 0], Rp: [-1, 0, 0] });
    return loopSeq([[1.5, { ...h, ry: 0.145 }, 'sine'], [1.5, h, 'sine']], h, SIDE, 'Hollow hold');
  },
  vup: () => {
    const dn = SU({ L: [0.15, 0.08, 0.85], R: [-0.15, 0.08, 0.85], hw: 1, Lp: [1, 0, 0], Rp: [-1, 0, 0], Lf: [0.1, -0.92, 0, -10, 0.1], Rf: [-0.1, -0.92, 0, -10, 0.1] });
    const up = { ...dn, pitch: -40, ry: 0.13, cpitch: 15, L: [0.1, 0.75, -0.25], R: [-0.1, 0.75, -0.25], Lf: [0.1, -0.35, 0, -10, 0.8], Rf: [-0.1, -0.35, 0, -10, 0.8] };
    return loopSeq([[0.7, up, 'out'], [0.8, dn, 'io']], dn, SIDE, 'V-up');
  },
  twist: () => {
    const b = SE({ Lf: [0.13, 0.45, 0, -30, 0.15], Rf: [-0.13, 0.45, 0, -30, 0.15], L: [0.06, 0.12, 0.3], R: [-0.06, 0.12, 0.3] });
    return loopSeq([[0.5, { ...b, cyaw: 45 }, 'sine'], [0.5, { ...b, cyaw: -45 }, 'sine']], b, FRONT34, 'Russian twist');
  },
  sideplank: () => {
    const sp = P({ blade: 0, rx: 0, rz: 0, ry: 0.36, pitch: 0, roll: 70, cyaw: 0, cpitch: 0, croll: 0, look: 0, hpitch: 0, hroll: -20, hw: 1,
      R: [-0.56, 0.06, 0.02], Rp: [0, 0, -1], L: [-0.52, 1.02, 0.0], Lp: [0, 0, -1], Lr: 0, Rr: 90,
      Lf: [0.92, 0.1, 0, 0, 0.1], Rf: [0.92, -0.04, 0, 0, 0], Lk: [0, 0, 1], Rk: [0, 0, 1] });
    return loopSeq([[1.6, { ...sp, ry: 0.38 }, 'sine'], [1.6, sp, 'sine']], sp, { az: 0, el: 10, dist: 3.9, ty: 0.5 }, 'Side plank');
  },
  superman: () => {
    const dn = PR({ L: [0.18, 0.06, 0.95], R: [-0.18, 0.06, 0.95], Lp: [1, 0, 0], Rp: [-1, 0, 0] });
    const up = { ...dn, cpitch: -18, hpitch: -20, L: [0.18, 0.3, 0.92], R: [-0.18, 0.3, 0.92], Lf: [0.11, -0.9, 0, 80, 0.15], Rf: [-0.11, -0.9, 0, 80, 0.15] };
    return loopSeq([[0.8, up, 'io'], [0.8, up, 'lin'], [0.8, dn, 'io']], dn, SIDE, 'Superman');
  },
  catcow: () => loopSeq([[1.3, { ...FOURS, cpitch: -22, pitch: 92, hpitch: -30 }, 'sine'], [1.3, { ...FOURS, cpitch: 20, pitch: 78, hpitch: 25 }, 'sine']], FOURS, SIDE, 'Cat cow'),
  thoracic: () => loopSeq([[1.2, { ...FOURS, cyaw: 55, croll: -10, L: [0.3, 0.95, 0.35], Lp: [1, 0, 0] }, 'sine'], [1.2, FOURS, 'sine']], FOURS, FRONT34, 'Thoracic rotation'),
  childpose: () => {
    const c = FO({ ry: 0.26, pitch: 120, rz: -0.33, L: [0.16, 0.06, 0.6], R: [-0.16, 0.06, 0.6], Lp: [0.3, 1, 0], Rp: [-0.3, 1, 0], Lr: 0, Rr: 0, Lf: [0.1, -0.55, 0, 90, -0.04], Rf: [-0.1, -0.55, 0, 90, -0.04], hpitch: 20 });
    return loopSeq([[2, { ...c, ry: 0.27 }, 'sine'], [2, c, 'sine']], c, SIDE, 'Child’s pose');
  },
  hip9090: () => {
    const a = SE({ pitch: -10, ry: 0.15, cpitch: 0, look: 1, hpitch: 5, L: [0.15, -0.05, 0.25], R: [-0.15, -0.05, 0.25], hw: 0, Lf: [0.35, 0.3, 80, -30, 0.02], Rf: [-0.3, -0.25, 100, -30, 0.02], Lk: [1, 1, 0.5], Rk: [-1, 1, 0] });
    const b = { ...a, Lf: [0.3, -0.25, -100, -30, 0.02], Rf: [-0.35, 0.3, -80, -30, 0.02], Lk: [1, 1, 0], Rk: [-1, 1, 0.5] };
    return loopSeq([[1.2, b, 'sine'], [1.2, a, 'sine']], a, FRONT34, '90/90 hip switch');
  },
});

// combo-based conditioning drills
function comboLoop(tokens, speed, name) {
  const c = comboClip(tokens, speed);
  return { ...c, loop: true, name, view: FRONT34 };
}
Object.assign(EX, {
  punchout: () => comboLoop(['p1', 'p2', 'p1', 'p2'], 1.5, 'Straight punch-outs'),
  uppercuts: () => comboLoop(['p5', 'p6', 'p5', 'p6'], 1.4, 'Uppercut sprints'),
  shadow: () => comboLoop(['p1', 'p2', 'd:slip', 'p3', 'p2', 'm:Move around'], 0.85, 'Easy shadow boxing'),
  bouncejab: () => { const i = idleClip('moderate'); return { ...chain([i, punch(1), i, punch(1), punch(1)]), loop: true, name: 'Bounce and jab', view: FRONT34 }; },
  jabstep: () => { const a = steps([[0.3, 0, 0.22, 'L'], [0.3, 0, 0.22, 'R']]); const j = punch(1); const b = steps([[0.3, 0, -0.22, 'R'], [0.3, 0, -0.22, 'L']]); return { ...chain([a, j, b], 0.8), loop: true, name: 'Slow jab and step', view: FRONT34 }; },
  squatpunch: () => { const s = seq([[0.6, { ry: 0.68, pitch: 26, blade: -20 }, 'io'], [0.5, 'base', 'io']]); return { ...chain([s, punch(1), punch(2)]), loop: true, name: 'Squat to punch', view: FRONT34 }; },
  sprawlcombo: () => { const s = EX.sprawl(); const sp = { ...s, loop: false }; return { ...chain([sp, punch(1), punch(2), punch(3)]), loop: true, name: 'Sprawl to 1 2 3', view: SIDE }; },
  burpeepunch: () => { const b = { ...EX.burpee(), loop: false }; const toGuard = seq([[0.3, 'base', 'io']], { start: b.keys[b.keys.length - 1].p }); return { ...chain([b, toGuard, punch(1), punch(2), punch(3), punch(2)]), loop: true, name: 'Burpee to 4 punches', view: FRONT34 }; },
});

// name → archetype mapping (covers every exercise in data.js, with a sensible fallback)
const MAP = [
  // guided routines (plan.js): seated foot work shows a calm breathing pose
  [/ankle circle|ankle alphabet|toe curl|arch roll|plantar|legs up the wall/i, EX.breathe],
  [/calf stretch/i, EX.anklerock], [/shin stretch/i, EX.childpose], [/hip flexor/i, EX.wgs], [/pigeon/i, EX.hip9090],
  [/tempo squat/i, () => EX.squat(true)], [/goblet/i, EX.goblet], [/wall sit/i, EX.wallsit], [/pistol/i, EX.pistol],
  [/squat jump|tuck jump/i, EX.squatjump], [/squat to punch/i, EX.squatpunch], [/deep squat/i, EX.deepsquat], [/squat/i, () => EX.squat(false)],
  [/jump lunge/i, EX.jumplunge], [/rotational lunge/i, () => EX.lunge(true)], [/bulgarian|lunge/i, () => EX.lunge(false)],
  [/single-leg romanian/i, () => EX.rdl(true)], [/romanian/i, () => EX.rdl(false)], [/swing/i, EX.swing],
  [/renegade|shoulder tap/i, EX.planktap], [/row/i, EX.row], [/shoulder press/i, EX.press],
  [/pike/i, EX.pike], [/push-up/i, (n) => EX.pushup(/pause/i.test(n))], [/side plank/i, EX.sideplank], [/plank/i, EX.plank],
  [/glute bridge/i, EX.bridge], [/calf/i, EX.calf], [/superman/i, EX.superman], [/neck/i, EX.neck],
  [/bicycle/i, EX.bicycle], [/leg raise|dragon flag/i, EX.legraise], [/dips/i, EX.dips], [/russian twist/i, EX.twist],
  [/hollow/i, EX.hollow], [/v-up/i, EX.vup], [/jumping jack/i, EX.jacks], [/high knees/i, () => EX.highknees(false)],
  [/march|walk it out/i, () => EX.highknees(true)], [/mountain climber/i, EX.climbers], [/jump rope/i, EX.rope], [/fast feet/i, EX.fastfeet],
  [/punch-outs/i, EX.punchout], [/uppercut sprint/i, EX.uppercuts], [/skater/i, EX.skater], [/burpee to/i, EX.burpeepunch], [/burpee/i, EX.burpee],
  [/sprawl to/i, EX.sprawlcombo], [/sprawl/i, EX.sprawl], [/bear crawl/i, EX.bear],
  [/arm circle/i, EX.armcircles], [/hip circle/i, EX.hipcircles], [/leg swing/i, EX.legswing], [/cat cow/i, EX.catcow],
  [/thoracic/i, EX.thoracic], [/greatest stretch/i, EX.wgs], [/ankle/i, EX.anklerock], [/90 90/i, EX.hip9090],
  [/pass-through/i, EX.passthrough], [/wrist/i, EX.wrists], [/easy shadow|light shadow/i, EX.shadow], [/bounce and jab/i, EX.bouncejab],
  [/bounce on/i, () => ({ ...idleClip('light'), name: 'Bounce on the toes' })], [/box breathing/i, EX.breathe], [/hamstring/i, EX.hamstring],
  [/quad/i, EX.quad], [/chest opener/i, EX.chestopen], [/child/i, EX.childpose], [/slow jab and step/i, EX.jabstep],
  [/shake/i, EX.shake], [/torso twist/i, EX.torsotwist], [/shoulder stretch/i, EX.shoulderstretch],
];
export function exerciseClip(name, intensity = 'moderate') {
  const hit = MAP.find(([re]) => re.test(name));
  const clip = hit ? hit[1](name) : EX.breathe();
  const tempo = { light: 0.85, moderate: 1, high: 1.12, extreme: 1.25 }[intensity] || 1;
  return { ...clip, tempo, name: clip.name || name };
}
export function hasExerciseDemo(name) { return MAP.some(([re]) => re.test(name)); }
export const EXERCISE_ARCHETYPES = EX;

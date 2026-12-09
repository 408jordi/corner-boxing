// Weekly plan (Mon–Fri) and guided stretch routines with fixed timers and spoken cues.

// ---------- Guided routines ----------
// Each block becomes one round. sided = hold one side, then "Switch sides" at halfway.
const s = (name, sec, cue, sided = false) => ({ name, sec, cue, sided });

export const ROUTINES = {
  mobility: {
    id: 'mobility', name: 'Fighter Mobility', short: 'Full-body stretch', category: 'mobility',
    blurb: 'Neck, shoulders, spine, hips, legs. Good on rest days or after a session.',
    blocks: [
      { title: 'Neck & shoulders', focus: 'Standing', steps: [
        s('Neck rolls', 45, 'Slow half circles, ear to shoulder. No forcing.'),
        s('Arm circles', 45, 'Big circles forward, then backward.'),
        s('Shoulder stretch', 60, 'Arm across the body, pull gently at the elbow.', true),
        s('Wrist and forearm circles', 30, 'Loosen the hands and wrists.'),
      ] },
      { title: 'Spine', focus: 'On all fours', steps: [
        s('Cat cow', 60, 'Round the back as you breathe out, arch as you breathe in.'),
        s('Thoracic rotations', 60, 'Hand behind your head, open the elbow to the ceiling.', true),
        s('Child’s pose', 60, 'Sink the hips back, arms long. Breathe into your back.'),
      ] },
      { title: 'Hips', focus: 'Floor', steps: [
        s('World’s greatest stretch', 90, 'Lunge, elbow to the floor, then rotate open.', true),
        s('Half-kneeling hip flexor stretch', 90, 'Back knee down, squeeze the glute, shift forward.', true),
        s('90 90 hip switches', 60, 'Sit tall, rotate both knees side to side.'),
        s('Pigeon stretch', 90, 'Front shin across, hips square. Fold forward if it feels good.', true),
      ] },
      { title: 'Legs', focus: 'Standing', steps: [
        s('Hamstring stretch', 60, 'Hinge forward with soft knees. Let the head hang.'),
        s('Deep squat hold', 60, 'Heels down, push the knees out. Hold something if you need to.'),
        s('Ankle rocks', 60, 'Knee drives forward over the toes, heel stays down.', true),
        s('Wall calf stretch', 60, 'Hands on the wall, back leg straight, heel down. Lean in.', true),
      ] },
      { title: 'Breathe', focus: 'Lying or seated', steps: [
        s('Box breathing', 90, 'In for four, hold four, out four, hold four.'),
      ] },
    ],
  },
  feet: {
    id: 'feet', name: 'Sore Feet Recovery', short: 'Feet, calves, shins', category: 'recovery',
    blurb: 'After a long walk or long day on your feet. Mostly seated. Grab a tennis ball or a frozen water bottle if you have one.',
    blocks: [
      { title: 'Feet & ankles', focus: 'Seated', steps: [
        s('Ankle circles', 60, 'Sit down, lift one foot, draw slow circles both directions.', true),
        s('Ankle alphabet', 60, 'Trace the alphabet with your big toe. Small and slow.', true),
        s('Toe curls and spreads', 45, 'Both feet. Curl the toes hard, then spread them wide.'),
      ] },
      { title: 'Arch release', focus: 'Seated', steps: [
        s('Arch roll', 90, 'Roll a ball or frozen bottle under the arch. Firm pressure, never sharp pain.', true),
        s('Seated plantar stretch', 60, 'Foot over the knee, pull the toes back toward the shin and hold.', true),
      ] },
      { title: 'Calves & shins', focus: 'Standing, then kneeling', steps: [
        s('Wall calf stretch', 60, 'Hands on the wall, back leg straight, heel down. Lean in.', true),
        s('Bent-knee calf stretch', 60, 'Same spot, bend the back knee to reach the lower calf.', true),
        s('Kneeling shin stretch', 45, 'Kneel and sit back on your heels, tops of the feet flat. Ease off if it’s too much.'),
      ] },
      { title: 'Wind down', focus: 'Lying down', steps: [
        s('Legs up the wall', 120, 'Lie down, legs resting up the wall. Slow breaths, let the feet drain.'),
      ] },
    ],
  },
};

export const ROUTINE_REST = 10;

export function routineSeconds(r) {
  const work = r.blocks.reduce((t, b) => t + b.steps.reduce((x, st) => x + st.sec, 0), 0);
  return work + (r.blocks.length - 1) * ROUTINE_REST;
}

// Builds a workout object the existing Engine and live screen can run as-is.
export function buildRoutine(id, level = 'beginner') {
  const R = ROUTINES[id];
  const rounds = R.blocks.map((b, bi) => {
    let t = 0;
    const exercises = b.steps.map((st) => {
      const e = {
        name: st.name, cue: st.sided ? `${st.cue} Switch sides halfway.` : st.cue,
        start: t, dur: st.sec, pace: st.sided ? 'Hold · one side, then switch' : 'Hold · breathe',
      };
      t += st.sec;
      return e;
    });
    const cues = [];
    exercises.forEach((e, i) => {
      const st = b.steps[i];
      const intro = i === 0 ? `${b.title}. ` : '';
      const side = st.sided ? ' Start with your left side.' : '';
      cues.push({ t: i === 0 ? 0.6 : e.start, kind: 'exercise', text: e.name, sub: e.cue, say: `${intro}${e.name}. ${st.cue}${side}`, exIndex: i });
      if (st.sided) {
        cues.push({ t: e.start + e.dur / 2, kind: 'time', text: 'Switch sides', sub: '', say: 'Switch sides.' });
      } else if (e.dur >= 60) {
        cues.push({ t: e.start + e.dur / 2, kind: 'motivation', text: 'Breathe and relax', sub: '', say: 'Halfway. Breathe out and relax into it.' });
      }
      if (i < exercises.length - 1) {
        cues.push({ t: e.start + e.dur - 6, kind: 'next', text: `Next: ${exercises[i + 1].name}`, sub: '', say: `Next up, ${exercises[i + 1].name}.` });
      }
    });
    cues.sort((a, c) => a.t - c.t);
    return { number: bi + 1, category: R.category, kind: 'exercise', title: b.title, focus: b.focus, dur: t, cues, exercises };
  });
  const totalSec = routineSeconds(R);
  return {
    seed: 0, routine: id, title: R.name,
    config: { totalMin: Math.round(totalSec / 60), intensity: 'light', level, roundSec: rounds[0].dur, restSec: ROUTINE_REST, categories: [R.category], warmup: false },
    level, rounds, totalSec, speechMul: 0.95, createdAt: Date.now(),
  };
}

// ---------- Weekly plan ----------
// Built for weekday evenings after work: 35–40 minutes, boxing early in the week, recovery mid-late week.
export const WEEK_PLAN = [
  { id: 'mon', day: 'Mon', dow: 1, title: 'Footwork + Conditioning', why: 'Start the week moving well, then build the gas tank.',
    config: { totalMin: 35, intensity: 'moderate', roundSec: 180, restSec: 60, categories: ['footwork', 'conditioning'], warmup: true } },
  { id: 'tue', day: 'Tue', dow: 2, title: 'Heavy bag + Strength', why: 'Power on the bag, then legs, push and core.',
    config: { totalMin: 40, intensity: 'high', roundSec: 180, restSec: 60, categories: ['bag', 'strength'], warmup: true } },
  { id: 'wed', day: 'Wed', dow: 3, title: 'Defense + Core', why: 'Slips, rolls and counters, then core work.',
    config: { totalMin: 35, intensity: 'moderate', roundSec: 180, restSec: 60, categories: ['defense', 'calisthenics'], warmup: true } },
  { id: 'thu', day: 'Thu', dow: 4, title: 'Mobility + Recovery', why: 'Stretch and recover. Feet hurting? Pick Sore Feet Recovery.',
    routine: 'mobility', alt: 'feet' },
  { id: 'fri', day: 'Fri', dow: 5, title: 'Shadow combos + Bag finisher', why: 'Sharp combinations, then empty the tank on the bag.',
    config: { totalMin: 40, intensity: 'high', roundSec: 180, restSec: 60, categories: ['shadow', 'bag'], warmup: true } },
];

export function planMinutes(d) {
  return d.routine ? Math.round(routineSeconds(ROUTINES[d.routine]) / 60) : d.config.totalMin;
}

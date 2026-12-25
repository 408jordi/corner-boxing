// Beginner boxing course: short voice-led lessons from stance to a full round.
// Each lesson is timed steps ("learn") followed by slow rounds of one combo ("drill").
// {lead} and {rear} become left / right from the stance setting. Add a lesson by adding an entry.
import { mulberry32, makeBag, parseCombo, describeItems, buildCombatRound, exerciseCues, INTENSITY } from './generator.js';
import { MOTIVATION } from './data.js';

const step = (name, sec, cue, calls = []) => ({ name, sec, cue, calls });

export const COURSE = [
  { id: 'stance', name: 'Stance and guard', blurb: 'How to stand and where your hands go.',
    learn: [
      step('Your stance', 60, 'Feet shoulder width. Step your {lead} foot forward, toes slightly in. {rear} heel up a little.', [[24, 'Bend both knees. Weight in the middle.'], [42, 'Rock front to back. You should not tip over.']]),
      step('Your guard', 60, 'Hands up. {rear} hand on your cheek, {lead} hand in front at eye height.', [[22, 'Elbows in, covering your ribs.'], [40, 'Chin down, eyes forward.']]),
      step('Relax and reset', 45, 'Shake it out, then get back into your stance and guard. Again and again.', [[20, 'Shake it out. Now reset.']]),
      step('Hold it moving', 60, 'Bounce gently in your stance. Hands stay up the whole time.', [[25, 'Check your chin. Is it down?'], [42, 'Check your elbows. Keep them in.']]),
    ] },
  { id: 'steps', name: 'Moving your feet', blurb: 'Step any direction without crossing your feet.',
    learn: [
      step('Step forward', 45, '{lead} foot goes first, {rear} foot follows the same distance.', [[24, 'Small steps. Keep the same width.']]),
      step('Step back', 45, 'Now backward. {rear} foot goes first, {lead} foot follows.', [[24, 'Hands up while you back out.']]),
      step('Step to the side', 60, 'Going left, the left foot moves first. Going right, the right foot moves first.', [[24, 'Never let your feet touch.'], [42, 'Change direction.']]),
      step('Pivot', 60, 'Turn on the ball of your {lead} foot and swing the {rear} foot around.', [[24, 'Small turns. Finish in your stance.'], [42, 'Now pivot the other way.']]),
      step('Put it together', 60, 'Move around in your stance. Follow my calls.', [[12, 'Step in.'], [18, 'Step back.'], [25, 'Pivot.'], [33, 'Go left.'], [41, 'Go right.'], [49, 'Step in, step out.']]),
    ] },
  { id: 'jab', name: 'The jab (1)', blurb: 'Your {lead} straight punch. The most important one.',
    learn: [
      step('Slow jab', 60, 'Push your {lead} hand straight out, turn the palm down, bring it straight back.', [[24, 'Your {rear} hand stays on your cheek.'], [42, 'Lift the {lead} shoulder to cover your chin.']]),
      step('Snap it', 45, 'A little faster now. Quick out, quicker back.', [[22, 'Breathe out on every jab.']]),
      step('Step and jab', 60, 'Step forward and jab at the same time. Step back and reset.', [[28, 'Foot and hand land together.']]),
    ], drill: [['1', 90], ['1-1', 90]] },
  { id: 'cross', name: 'The cross (2)', blurb: 'Your {rear} straight punch, thrown from the hips.',
    learn: [
      step('Turn the hip', 45, 'No punch yet. Turn your {rear} hip forward and let the {rear} heel lift and turn out.', [[24, 'The power starts in that back foot.']]),
      step('Slow cross', 60, 'Turn the hip and send the {rear} hand straight out. Then straight back.', [[24, 'Your {lead} hand comes back to your face.'], [42, 'Stay balanced. Do not lean over your front knee.']]),
      step('Jab, then cross', 60, 'One, then two. As the jab comes back, the cross goes out.', [[28, 'Slow is fine. Keep it clean.']]),
    ], drill: [['2', 60], ['1-2', 120]] },
  { id: 'hook', name: 'The lead hook (3)', blurb: 'A short {lead} punch that comes from the side.',
    learn: [
      step('Arm shape', 45, 'Lift your {lead} elbow to shoulder height, arm bent like an L.', [[22, 'The fist and elbow stay level.']]),
      step('Turn with it', 60, 'Turn your {lead} foot, hip and shoulder together. The arm just goes along for the ride.', [[26, 'Stop in front of your face. Do not swing past.'], [44, 'Your {rear} hand stays on your cheek.']]),
      step('Cross, then hook', 60, 'Two, then three. The cross loads the hook.', [[28, 'Turn one way, then turn back.']]),
    ], drill: [['3', 60], ['2-3', 90]] },
  { id: 'combo', name: 'Your first combo (1-2-3)', blurb: 'Jab, cross, hook, all together.',
    learn: [
      step('Walk through it', 60, 'One. Two. Three. Slowly, with a pause between each.', [[28, 'Hands go back to your face every time.']]),
      step('Join it up', 60, 'Now no pauses. One smooth combo, then reset your stance.', [[28, 'Relax your shoulders. Breathe out on each punch.']]),
    ], drill: [['1-2', 60], ['1-2-3', 120], ['1-2-3', 120]] },
  { id: 'slip', name: 'Slip and roll', blurb: 'Make them miss, then punch back.',
    learn: [
      step('Slip', 60, 'Bend your knees a little and turn your shoulders, so your head moves just off the center.', [[26, 'Only a few inches. Hands stay up.'], [43, 'Slip left, then slip right.']]),
      step('Roll', 60, 'Bend your knees and draw a U with your head, under the punch and up the other side.', [[26, 'Your legs do the work, not your back.'], [43, 'Eyes stay forward.']]),
      step('Slip and answer', 45, 'Slip, then throw a two.', [[22, 'Slip and punch should feel like one move.']]),
    ], drill: [['slip 2', 90], ['1-2 slip 2', 120]] },
  { id: 'round', name: 'Your first full rounds', blurb: 'Everything together, two minutes at a time.',
    learn: [step('Loosen up', 60, 'Move around in your stance and throw easy jabs.', [[28, 'Check it. Chin down, hands up, knees bent.']])],
    drill: [['1-2', 120], ['1-2-3', 120], ['1-2 slip 2', 120]] },
];
const REST = 20;

const words = (stance) => (stance === 'southpaw' ? { lead: 'right', rear: 'left' } : { lead: 'left', rear: 'right' });
export function lessonText(s, stance) {
  const w = words(stance);
  return s.replace(/\{(lead|rear)\}/g, (_, k) => w[k]).replace(/(^|\. )([a-z])/g, (_, a, b) => a + b.toUpperCase());
}
export function lessonSeconds(l) {
  const drills = l.drill || [];
  return l.learn.reduce((t, x) => t + x.sec, 0) + drills.reduce((t, [, sec]) => t + sec, 0) + drills.length * REST;
}

export function buildLesson(id, stance, settings = {}, seed = Date.now() >>> 0) {
  const L = COURSE.find((x) => x.id === id);
  const rng = mulberry32(seed);
  const bag = makeBag(rng, MOTIVATION.light);
  const ctx = { rng, cfg: { level: 'beginner', intensity: 'light' }, settings: { ...settings, adjust: 0 }, motivBag: bag, lightBag: bag };
  let t = 0;
  const exercises = L.learn.map((x) => {
    const e = { name: x.name, cue: lessonText(x.cue, stance), calls: x.calls.map(([at, s]) => [at, lessonText(s, stance)]), start: t, dur: x.sec, pace: 'Take your time' };
    t += x.sec;
    return e;
  });
  const learn = { number: 1, category: 'lesson', kind: 'exercise', title: 'Learn', focus: '', dur: t, exercises };
  learn.cues = exerciseCues(ctx, exercises, { dur: t, gentle: true, intro: `${L.name.replace(/ \(.*\)/, '')}. ` });
  const rounds = [learn, ...(L.drill || []).map(([text, sec], i) => {
    const items = parseCombo(text);
    const r = { number: i + 2, category: 'shadow', kind: 'combat', title: 'Practice', focus: `Combo: ${describeItems(items).text}`, dur: sec, drill: items };
    r.cues = buildCombatRound(ctx, r);
    return r;
  })];
  return {
    seed, lesson: id, title: `Lesson ${COURSE.indexOf(L) + 1}: ${L.name}`, level: 'beginner', rounds,
    config: { intensity: 'light', level: 'beginner', roundSec: rounds[rounds.length - 1].dur, restSec: REST, categories: ['shadow'] },
    totalSec: lessonSeconds(L), speechMul: INTENSITY.light.speech, createdAt: Date.now(),
  };
}

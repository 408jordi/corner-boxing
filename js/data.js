// Static training content: punches, commands, exercise library, coach phrases.

export const PUNCHES = {
  1: { name: 'Jab', hand: 'lead', word: 'one' },
  2: { name: 'Cross', hand: 'rear', word: 'two' },
  3: { name: 'Lead hook', hand: 'lead', word: 'three' },
  4: { name: 'Rear hook', hand: 'rear', word: 'four' },
  5: { name: 'Lead uppercut', hand: 'lead', word: 'five' },
  6: { name: 'Rear uppercut', hand: 'rear', word: 'six' },
};

// Defensive moves that can appear inside combinations or on their own.
// time = seconds needed to execute.
export const DEFENSE = {
  slip: { label: 'Slip', say: 'slip', time: 0.7, minLevel: 0 },
  slipslip: { label: 'Slip · Slip', say: 'slip slip', time: 1.3, minLevel: 0 },
  roll: { label: 'Roll', say: 'roll', time: 1.0, minLevel: 0 },
  duck: { label: 'Duck', say: 'duck', time: 0.9, minLevel: 0 },
  pull: { label: 'Pull back', say: 'pull back', time: 0.8, minLevel: 1 },
  block: { label: 'Block', say: 'block', time: 0.6, minLevel: 0 },
  parry: { label: 'Parry', say: 'parry', time: 0.6, minLevel: 1 },
  catch: { label: 'Catch', say: 'catch', time: 0.6, minLevel: 1 },
  rollroll: { label: 'Roll · Roll', say: 'roll, roll', time: 1.8, minLevel: 1 },
};

// Footwork / movement commands (stand-alone cues).
export const MOVES = [
  { label: 'Move around', say: 'Move around', time: 4, minLevel: 0 },
  { label: 'Step back', say: 'Step back', time: 1.5, minLevel: 0 },
  { label: 'Step in', say: 'Step in', time: 1.5, minLevel: 0 },
  { label: 'Pivot', say: 'Pivot', time: 1.6, minLevel: 0 },
  { label: 'Circle left', say: 'Circle left', time: 3.5, minLevel: 0 },
  { label: 'Circle right', say: 'Circle right', time: 3.5, minLevel: 0 },
  { label: 'In and out', say: 'In and out', time: 3, minLevel: 0 },
  { label: 'Pivot left', say: 'Pivot left', time: 1.6, minLevel: 1 },
  { label: 'Pivot right', say: 'Pivot right', time: 1.6, minLevel: 1 },
  { label: 'Angle out', say: 'Angle out', time: 2, minLevel: 1 },
  { label: 'Cut the ring', say: 'Cut the ring', time: 4, minLevel: 1 },
  { label: 'Double step back', say: 'Double step back', time: 2, minLevel: 1 },
  { label: 'Switch stance', say: 'Switch stance, and back', time: 4, minLevel: 2 },
  { label: 'Shuffle in, shuffle out', say: 'Shuffle in, shuffle out', time: 3, minLevel: 2 },
];

// Classic combinations used as a base pool; random generation fills the rest.
export const CLASSIC_COMBOS = [
  [1], [2], [1, 1], [1, 2], [1, 1, 2], [1, 2, 1], [1, 2, 3], [2, 3], [3, 2], [1, 3],
  [1, 2, 3, 2], [1, 6, 3, 2], [2, 3, 2], [1, 2, 5, 2], [3, 2, 3], [5, 2, 3], [6, 3, 2],
  [1, 2, 3, 4], [1, 2, 1, 2], [1, 1, 2, 3], [1, 2, 3, 6, 3, 2], [3, 3, 2], [1, 2, 6, 3, 2],
  [5, 6, 3, 2], [2, 3, 6, 3], [1, 2, 3, 2, 1], [4, 3, 2], [1, 4, 3, 2],
];

export const LEVELS = ['beginner', 'intermediate', 'advanced'];
export const INTENSITIES = ['light', 'moderate', 'high', 'extreme'];

export const CATEGORIES = [
  { id: 'shadow', name: 'Shadow boxing', short: 'Shadow', kind: 'combat', icon: '🥊' },
  { id: 'bag', name: 'Heavy bag', short: 'Heavy bag', kind: 'combat', icon: '🎯' },
  { id: 'footwork', name: 'Footwork', short: 'Footwork', kind: 'combat', icon: '👣' },
  { id: 'defense', name: 'Defensive drills', short: 'Defense', kind: 'combat', icon: '🛡️' },
  { id: 'strength', name: 'Strength training', short: 'Strength', kind: 'exercise', icon: '🏋️' },
  { id: 'calisthenics', name: 'Calisthenics', short: 'Calisthenics', kind: 'exercise', icon: '🤸' },
  { id: 'conditioning', name: 'Conditioning', short: 'Conditioning', kind: 'exercise', icon: '🔥' },
  { id: 'mobility', name: 'Mobility', short: 'Mobility', kind: 'exercise', icon: '🧘' },
  { id: 'recovery', name: 'Active recovery', short: 'Recovery', kind: 'exercise', icon: '🌊' },
];

export const CATEGORY_BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));

// Round "focus" themes for combat rounds. Modifiers bias the cue generator.
export const FOCI = {
  shadow: [
    { name: 'Jab and movement', mod: { jab: 0.5, move: 0.1 } },
    { name: 'Combinations', mod: { len: 1 } },
    { name: 'Head movement', mod: { defense: 0.15 } },
    { name: 'Head and body', mod: { body: 0.25 } },
    { name: 'Hand speed', mod: { speed: 0.15 } },
    { name: 'Counterpunching', mod: { defense: 0.1, counter: 0.2 } },
  ],
  bag: [
    { name: 'Power shots', mod: { len: -1, power: true } },
    { name: 'Volume punching', mod: { len: 1, speed: 0.15 } },
    { name: 'Body work', mod: { body: 0.35 } },
    { name: 'Jab work', mod: { jab: 0.5 } },
    { name: 'Combinations', mod: { len: 1 } },
    { name: 'In and out', mod: { move: 0.12 } },
  ],
  footwork: [
    { name: 'Angles', mod: {} },
    { name: 'Pivots', mod: {} },
    { name: 'In and out', mod: {} },
    { name: 'Ring control', mod: {} },
  ],
  defense: [
    { name: 'Slips and counters', mod: { prefer: ['slip', 'slipslip'] } },
    { name: 'Rolls and counters', mod: { prefer: ['roll', 'rollroll'] } },
    { name: 'Duck and return', mod: { prefer: ['duck', 'pull'] } },
    { name: 'Block and parry', mod: { prefer: ['block', 'parry', 'catch'] } },
  ],
};

// Exercise library. lvl = minimum level index; eq = needs equipment ('db' dumbbells/kettlebell).
const ex = (name, cue, lvl = 0, extra = {}) => ({ name, cue, lvl, ...extra });

export const EXERCISES = {
  strength: [
    ex('Tempo squats', 'Three seconds down, drive up.'),
    ex('Reverse lunges', 'Alternate legs. Knee kisses the floor.'),
    ex('Glute bridges', 'Squeeze at the top.'),
    ex('Push-ups, 2 second pause', 'Pause at the bottom, chest tight.'),
    ex('Wall sit', 'Thighs parallel. Hold strong.'),
    ex('Plank shoulder taps', 'Hips still. Tap, tap.'),
    ex('Calf raises', 'Full range, pause at the top.'),
    ex('Rotational lunges', 'Lunge and twist toward the front leg.'),
    ex('Superman holds', 'Lift chest and legs. Squeeze your back.'),
    ex('Bulgarian split squats', 'Rear foot up. Switch legs halfway.', 1),
    ex('Single-leg Romanian deadlift', 'Hinge at the hip. Switch legs halfway.', 1),
    ex('Pike push-ups', 'Hips high. Head toward the floor.', 1),
    ex('Decline push-ups', 'Feet up. Slow and controlled.', 1),
    ex('Neck isometrics', 'Press hand into head, resist. Rotate sides.', 1),
    ex('Archer push-ups', 'Shift your weight side to side.', 2),
    ex('Pistol squat progression', 'Sit back to a box or go full depth. Switch legs halfway.', 2),
    ex('Goblet squats', 'Weight at the chest. Elbows inside the knees.', 0, { eq: 'db' }),
    ex('Dumbbell bent-over rows', 'Flat back. Pull to the hip.', 0, { eq: 'db' }),
    ex('Dumbbell shoulder press', 'Brace your core. Press overhead.', 0, { eq: 'db' }),
    ex('Dumbbell Romanian deadlift', 'Soft knees. Hinge and squeeze.', 0, { eq: 'db' }),
    ex('Renegade rows', 'Wide feet. Row without twisting.', 1, { eq: 'db' }),
    ex('Kettlebell or dumbbell swings', 'Snap the hips. Arms are just ropes.', 1, { eq: 'db' }),
  ],
  calisthenics: [
    ex('Push-ups', 'Body in one straight line.'),
    ex('Bodyweight squats', 'Chest up. Sit back.'),
    ex('Walking lunges', 'Long steps. Stay tall.'),
    ex('Plank', 'Squeeze glutes. Breathe.'),
    ex('Bicycle crunches', 'Elbow to opposite knee. Slow and controlled.'),
    ex('Leg raises', 'Lower back flat on the floor.'),
    ex('Chair dips', 'Elbows back. Shoulders down.'),
    ex('Side plank', 'Hips high. Switch sides halfway.'),
    ex('Russian twists', 'Rotate from the ribs. Like slipping punches.'),
    ex('Wide push-ups', 'Hands wide. Chest to floor.'),
    ex('Diamond push-ups', 'Hands together. Elbows tight.', 1),
    ex('Hollow body hold', 'Lower back down. Arms by ears.', 1),
    ex('V-ups', 'Reach for your toes. Control the way down.', 1),
    ex('Jump lunges', 'Switch in the air. Land soft.', 1),
    ex('Clap push-ups', 'Explode off the floor.', 2),
    ex('Dragon flag negatives', 'Lower as slow as you can.', 2),
  ],
  conditioning: [
    ex('Jumping jacks', 'Light on your feet.'),
    ex('High knees', 'Drive the knees. Pump the arms.'),
    ex('Mountain climbers', 'Shoulders over hands. Fast feet.'),
    ex('Jump rope', 'Real rope or imaginary. Stay on the toes.'),
    ex('Fast feet', 'Quick small steps in your stance.'),
    ex('Straight punch-outs', 'Nonstop ones and twos. Hands back to the chin.'),
    ex('Squat to punch', 'Squat down, stand up with a one two.'),
    ex('Skater jumps', 'Bound side to side. Stick each landing.'),
    ex('Burpees', 'Chest to floor. Explode up.', 1),
    ex('Sprawls', 'Hips down fast, back to stance.', 1),
    ex('Squat jumps', 'Load the hips and jump.', 1),
    ex('Bear crawl', 'Knees low. Opposite hand and foot.', 1),
    ex('Sprawl to 1 2 3', 'Sprawl, pop up, one two three.', 1),
    ex('Burpee to 4 punches', 'Burpee, then one two three two.', 2),
    ex('Tuck jumps', 'Knees to chest. Land soft.', 2),
    ex('Uppercut sprints', 'Nonstop fives and sixes, as fast as you can.', 1),
  ],
  mobility: [
    ex('Arm circles', 'Big circles, both directions.'),
    ex('Neck rolls', 'Slow and gentle.'),
    ex('Hip circles', 'Big circles, both ways.'),
    ex('Leg swings', 'Front to back, then side to side.'),
    ex('Cat cow', 'Move with your breath.'),
    ex('Thoracic rotations', 'On all fours, open the chest to the ceiling.'),
    ex('World’s greatest stretch', 'Lunge, elbow to the floor, rotate open.'),
    ex('Deep squat hold', 'Heels down. Push knees out.'),
    ex('Ankle rocks', 'Knee over toes, rock forward and back.'),
    ex('90 90 hip switches', 'Sit tall and rotate the knees side to side.'),
    ex('Shoulder pass-throughs', 'Use a towel. Slow and wide.'),
    ex('Wrist and forearm circles', 'Loosen up those hands.'),
  ],
  recovery: [
    ex('Easy shadow boxing', 'Loose and relaxed. Ten percent power.'),
    ex('March in place', 'Deep breaths in through the nose.'),
    ex('Bounce on the toes', 'Easy rhythm, shake the arms out.'),
    ex('Box breathing', 'In for four, hold four, out four, hold four.'),
    ex('Hamstring stretch', 'Hinge forward, soft knees.'),
    ex('Quad stretch', 'Switch legs halfway.'),
    ex('Chest opener stretch', 'Hands behind you, open the chest.'),
    ex('Child’s pose', 'Sink the hips back. Breathe.'),
    ex('Slow jab and step', 'Step in with the jab. Smooth.'),
    ex('Shake it out', 'Loosen your shoulders, arms and legs.'),
  ],
  warmup: [
    ex('Jumping jacks', 'Get the blood flowing.'),
    ex('Arm circles', 'Big circles, both directions.'),
    ex('Hip circles', 'Loosen the hips.'),
    ex('Jump rope', 'Real rope or imaginary. Easy rhythm.'),
    ex('Light shadow boxing', 'Easy punches. Find your rhythm.'),
    ex('Torso twists', 'Rotate side to side.'),
    ex('Leg swings', 'Front to back, then side to side.'),
    ex('Bounce and jab', 'Stay light. Snap the jab.'),
  ],
  cooldown: [
    ex('Walk it out', 'Slow your breathing down.'),
    ex('Hamstring stretch', 'Hinge forward, soft knees.'),
    ex('Quad stretch', 'Switch legs halfway.'),
    ex('Chest opener stretch', 'Open the chest. Breathe deep.'),
    ex('Shoulder stretch', 'Arm across the body. Switch halfway.'),
    ex('Child’s pose', 'Sink the hips back. Breathe.'),
    ex('Box breathing', 'In for four, hold four, out four, hold four.'),
    ex('Neck stretch', 'Ear to shoulder, gently.'),
  ],
};

// Motivational phrases — drawn from a shuffle bag so they never repeat back-to-back.
export const MOTIVATION = {
  general: [
    'Hands up. Stay sharp.', 'Breathe out on every punch.', 'Chin down.', 'Good work, keep it going.',
    'Snap them back to the guard.', 'Stay on your toes.', 'Relax the shoulders.', 'That’s it.',
    'Sit down on your punches.', 'Turn the hips.', 'Eyes forward.', 'Nice and sharp.',
    'Keep that rhythm.', 'Strong and smart.', 'You’re doing great.', 'Stay loose.',
    'Every round counts.', 'Feet under you.', 'Clean technique.', 'Make it crisp.',
  ],
  push: [
    'Dig deep.', 'Champions are made here.', 'Don’t slow down now.', 'Push the pace.',
    'This is where you get better.', 'Stay in the fight.', 'Empty the tank.', 'No easy rounds.',
    'Make it count.', 'You’ve got more in there.',
  ],
  light: [
    'Nice and smooth.', 'Focus on form.', 'Easy breathing.', 'Technique over power.', 'Stay relaxed.',
  ],
};

export const ROUND_END_LINES = ['Time! Good round.', 'Time. Nice work.', 'Time! Shake it out.', 'Time. Breathe.', 'Time! Strong round.'];

export const PRESETS = [
  {
    id: 'quick-bag', name: 'Bag Blast', blurb: '15 min · Heavy bag + conditioning',
    config: { totalMin: 15, intensity: 'high', level: 'intermediate', roundSec: 120, restSec: 30, categories: ['bag', 'conditioning'], warmup: false },
  },
  {
    id: 'fundamentals', name: 'Fundamentals', blurb: '20 min · Shadow, footwork, defense',
    config: { totalMin: 20, intensity: 'moderate', level: 'beginner', roundSec: 120, restSec: 45, categories: ['shadow', 'footwork', 'defense'], warmup: true },
  },
  {
    id: 'fight-camp', name: 'Fight Camp', blurb: '45 min · Full boxing session',
    config: { totalMin: 45, intensity: 'extreme', level: 'advanced', roundSec: 180, restSec: 60, categories: ['shadow', 'bag', 'defense', 'conditioning', 'strength'], warmup: true },
  },
  {
    id: 'recovery', name: 'Recovery Day', blurb: '20 min · Mobility + easy shadow',
    config: { totalMin: 20, intensity: 'light', level: 'beginner', roundSec: 180, restSec: 20, categories: ['mobility', 'recovery'], warmup: false },
  },
];

export const DEFAULT_CONFIG = {
  totalMin: 30, intensity: 'moderate', level: 'intermediate', roundSec: 180, restSec: 60,
  categories: ['shadow', 'bag'], warmup: true,
  comboMode: 'mix', myCombos: '',
};

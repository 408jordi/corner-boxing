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

// Equipment the app may use at all. Empty = the whole app is no-equipment. Anything tagged with gear
// that isn't listed here (exercises, categories, switches) stays hidden everywhere.
export const ALLOWED_GEAR = [];
const allowed = (x) => (x.gear || []).every((g) => ALLOWED_GEAR.includes(g));

const ALL_CATEGORIES = [
  { id: 'shadow', name: 'Shadow boxing', short: 'Shadow', kind: 'combat', icon: '🥊' },
  { id: 'bag', name: 'Heavy bag', short: 'Heavy bag', kind: 'combat', icon: '🎯', gear: ['bag'] },
  { id: 'footwork', name: 'Footwork', short: 'Footwork', kind: 'combat', icon: '👣' },
  { id: 'defense', name: 'Defensive drills', short: 'Defense', kind: 'combat', icon: '🛡️' },
  { id: 'strength', name: 'Strength training', short: 'Strength', kind: 'exercise', icon: '🏋️' },
  { id: 'calisthenics', name: 'Calisthenics', short: 'Calisthenics', kind: 'exercise', icon: '🤸' },
  { id: 'conditioning', name: 'Conditioning', short: 'Conditioning', kind: 'exercise', icon: '🔥' },
  { id: 'mobility', name: 'Mobility', short: 'Mobility', kind: 'exercise', icon: '🧘' },
  { id: 'recovery', name: 'Active recovery', short: 'Recovery', kind: 'exercise', icon: '🌊' },
];

export const CATEGORIES = ALL_CATEGORIES.filter(allowed);
// Includes hidden ones, so past workouts keep their labels.
export const CATEGORY_BY_ID = Object.fromEntries(ALL_CATEGORIES.map((c) => [c.id, c]));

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

// Exercise library: the single place to add exercises. Optional tags on each entry:
//   lvl    minimum level index (0 beginner, 1 intermediate, 2 advanced)
//   gear   equipment ids it needs (see GEAR). No gear = bodyweight.
//   group  cardio | core | legs | upper | full | bag | noodle (what an active rest slot asks for)
//   heat   1 easy, 2 working, 3 hard (used to build intensity through a workout)
//   loads  body areas it loads or punches with (see EASY_AREAS), so it can be swapped out
//   sided  true = coach says "Switch sides" halfway
//   pos    order inside a mobility or cooldown block: 0 moving, 1 standing, 2 floor, 3 breathing
//   calls  [seconds, text] coach lines during the exercise
//   loud   jumping or running on the spot: left out in quiet mode
//   quiet  a no-jump version: only used in quiet mode
//   reps   a sensible count, for the EMOM and AMRAP formats (leave off for holds)
//   oneArm only used when an arm is being rested; {good} and {sore} become left / right
const ex = (name, cue, lvl = 0, extra = {}) => ({ name, cue, lvl, ...extra });

// Equipment people can switch on, once it is in ALLOWED_GEAR. Tag exercises with its id.
export const GEAR = [
  { id: 'bag', name: 'Heavy bag', note: 'Adds bag work to some active rests' },
  { id: 'noodle', name: 'Pool noodle', note: 'Adds slip, roll and footwork drills with the noodle' },
].filter((g) => ALLOWED_GEAR.includes(g.id));

// Areas people can go easy on. side matters for arms, because it decides which punches are called.
// area = what gets swapped out (exercises tagged with it in LOADS or `loads`). impact: also no jumping.
export const EASY_AREAS = [
  { id: 'arm-left', area: 'arm', side: 'left', name: 'Go easy on my left arm', short: 'Left arm', note: 'Right-hand combos, slips and rolls only. No push-ups or planks.' },
  { id: 'arm-right', area: 'arm', side: 'right', name: 'Go easy on my right arm', short: 'Right arm', note: 'Left-hand combos, slips and rolls only. No push-ups or planks.' },
  { id: 'shoulder', area: 'shoulder', name: 'Go easy on my shoulders', short: 'Shoulder', note: 'No push-ups, planks or arms overhead. Punch light.' },
  { id: 'wrist', area: 'wrist', name: 'Go easy on my wrists', short: 'Wrist', note: 'No weight on your hands. Punch light, wrists straight.' },
  { id: 'back', area: 'back', impact: true, name: 'Go easy on my back', short: 'Back', note: 'No jumping, sit-ups, twists or hinging.' },
  { id: 'knee', area: 'knee', impact: true, name: 'Go easy on my knees', short: 'Knee', note: 'No jumping, squats, lunges, ducks or rolls.' },
  { id: 'ankle', area: 'ankle', impact: true, name: 'Go easy on my ankles', short: 'Ankle', note: 'No jumping, and gentler footwork.' },
];

// Which exercises lean on which area. Jumping ones are already covered by `loud`.
const LOADS = {
  shoulder: ['Step-out jacks', 'March jacks', 'Jumping jacks', 'Star jumps', 'Arm circles', 'Shoulder pass-throughs'],
  wrist: ['Push-ups', 'Push-ups, 2 second pause', 'Wide push-ups', 'Diamond push-ups', 'Clap push-ups', 'Knee push-ups', 'Pike push-ups', 'Archer push-ups', 'Decline push-ups', 'Floor dips', 'Chair dips',
    'Plank shoulder taps', 'Mountain climbers', 'Bear crawl', 'Inchworms', 'Step-back burpees', 'Burpees', 'Sprawls', 'Sprawl to 1 2 3', 'Burpee to 4 punches', 'Cat cow', 'Thoracic rotations', 'World’s greatest stretch'],
  back: ['Superman holds', 'Good mornings', 'Single-leg Romanian deadlift', 'Russian twists', 'Leg raises', 'V-ups', 'Tuck-ups', 'Hollow body hold', 'Flutter kicks', 'Reverse crunches', 'Crunches', 'Bicycle crunches',
    'Rotational lunges', 'Torso twists', 'Lying twist', 'Side bends', 'Standing knee to elbow', 'Step-back burpees', 'Inchworms', 'Bear crawl', 'Dragon flag negatives'],
  knee: ['Tempo squats', 'Reverse lunges', 'Wall sit', 'Rotational lunges', 'Bulgarian split squats', 'Split squats', 'Pistol squat progression', 'Bodyweight squats', 'Walking lunges', 'Squat to punch', 'Speed squats',
    'Squat to knee drive', 'Step-back burpees', 'Squat and slip', 'Squat pulses', 'Squat and roll', 'Lunge to knee drive', 'Mountain climbers', 'Bear crawl', 'Lateral shuffles', 'Skater steps', 'Knee push-ups',
    'Deep squat hold', '90 90 hip switches', 'World’s greatest stretch', 'Hip flexor stretch', 'Child’s pose', 'Cat cow', 'Thoracic rotations', 'Quad stretch', 'Goblet squats'],
  ankle: ['Calf raises', 'Single-leg Romanian deadlift', 'Split squats', 'Bulgarian split squats', 'Pistol squat progression', 'Walking lunges', 'Rotational lunges', 'Lateral shuffles', 'Skater steps', 'Lunge to knee drive',
    'Squat to knee drive', 'Ankle rocks', 'Footwork: glide'],
};
// Needs room to travel, so small space mode leaves it out.
const ROOMY = ['Walking lunges', 'Lateral shuffles', 'Skater jumps', 'Skater steps', 'Bear crawl', 'Inchworms', 'Footwork: angles', 'Footwork: glide'];

const ALL_EXERCISES = {
  strength: [
    ex('Tempo squats', 'Three seconds down, drive up.', 0, { group: 'legs', heat: 2 }),
    ex('Reverse lunges', 'Alternate legs. Knee kisses the floor.', 0, { group: 'legs', heat: 2, reps: 12 }),
    ex('Glute bridges', 'Squeeze at the top.', 0, { group: 'legs', heat: 1, reps: 16 }),
    ex('Push-ups, 2 second pause', 'Pause at the bottom, chest tight.', 0, { group: 'upper', heat: 2, loads: ['arm'] }),
    ex('Wall sit', 'Thighs parallel. Hold strong.', 0, { group: 'legs', heat: 2 }),
    ex('Plank shoulder taps', 'Hips still. Tap, tap.', 0, { group: 'core', heat: 2, loads: ['arm'] }),
    ex('Calf raises', 'Full range, pause at the top.', 0, { group: 'legs', heat: 1 }),
    ex('Rotational lunges', 'Lunge and twist toward the front leg.', 0, { group: 'legs', heat: 2 }),
    ex('Superman holds', 'Lift chest and legs. Squeeze your back.', 0, { group: 'full', heat: 1 }),
    ex('Bulgarian split squats', 'Rear foot up. Switch legs halfway.', 1, { group: 'legs', heat: 3, sided: true, gear: ['bench'] }),
    ex('Split squats', 'Long stance, back knee straight down. Switch legs halfway.', 0, { group: 'legs', heat: 3, sided: true }),
    ex('Single-leg Romanian deadlift', 'Hinge at the hip. Switch legs halfway.', 1, { group: 'legs', heat: 2, sided: true }),
    ex('Pike push-ups', 'Hips high. Head toward the floor.', 1, { group: 'upper', heat: 3, loads: ['arm'] }),
    ex('Decline push-ups', 'Feet up. Slow and controlled.', 1, { group: 'upper', heat: 3, loads: ['arm'], gear: ['bench'] }),
    ex('Neck isometrics', 'Press hand into head, resist. Rotate sides.', 1, { loads: ['arm'] }),
    ex('Archer push-ups', 'Shift your weight side to side.', 2, { group: 'upper', heat: 3, loads: ['arm'] }),
    ex('Pistol squat progression', 'Sit back slowly, only as deep as you can control. Switch legs halfway.', 2, { group: 'legs', heat: 3, sided: true }),
    ex('Goblet squats', 'Weight at the chest. Elbows inside the knees.', 0, { group: 'legs', heat: 2, gear: ['weights'] }),
    ex('Dumbbell bent-over rows', 'Flat back. Pull to the hip.', 0, { group: 'upper', heat: 2, loads: ['arm'], gear: ['weights'] }),
    ex('Dumbbell shoulder press', 'Brace your core. Press overhead.', 0, { group: 'upper', heat: 2, loads: ['arm'], gear: ['weights'] }),
    ex('Dumbbell Romanian deadlift', 'Soft knees. Hinge and squeeze.', 0, { group: 'legs', heat: 2, gear: ['weights'] }),
    ex('Renegade rows', 'Wide feet. Row without twisting.', 1, { group: 'upper', heat: 2, loads: ['arm'], gear: ['weights'] }),
    ex('Kettlebell or dumbbell swings', 'Snap the hips. Arms are just ropes.', 1, { group: 'full', heat: 3, loads: ['arm'], gear: ['weights'] }),
  ],
  calisthenics: [
    ex('Push-ups', 'Body in one straight line.', 0, { group: 'upper', heat: 2, loads: ['arm'], reps: 10 }),
    ex('Bodyweight squats', 'Chest up. Sit back.', 0, { group: 'legs', heat: 1, reps: 16 }),
    ex('Walking lunges', 'Long steps. Stay tall.', 0, { group: 'legs', heat: 2 }),
    ex('Plank', 'Squeeze glutes. Breathe.', 0, { group: 'core', heat: 1, loads: ['arm'] }),
    ex('Bicycle crunches', 'Elbow to opposite knee. Slow and controlled.', 0, { group: 'core', heat: 2, reps: 20 }),
    ex('Leg raises', 'Lower back flat on the floor.', 0, { group: 'core', heat: 2, reps: 10 }),
    ex('Chair dips', 'Elbows back. Shoulders down.', 0, { group: 'upper', heat: 2, loads: ['arm'], gear: ['chair'] }),
    ex('Floor dips', 'Hands on the floor behind you, hips up. Bend the elbows.', 0, { group: 'upper', heat: 2, loads: ['arm'], reps: 10 }),
    ex('Side plank', 'Hips high. Switch sides halfway.', 0, { group: 'core', heat: 2, loads: ['arm'], sided: true }),
    ex('Russian twists', 'Rotate from the ribs. Like slipping punches.', 0, { group: 'core', heat: 2, reps: 20 }),
    ex('Wide push-ups', 'Hands wide. Chest to floor.', 0, { group: 'upper', heat: 2, loads: ['arm'], reps: 10 }),
    ex('Diamond push-ups', 'Hands together. Elbows tight.', 1, { group: 'upper', heat: 3, loads: ['arm'] }),
    ex('Hollow body hold', 'Lower back down. Arms by ears.', 1, { group: 'core', heat: 2 }),
    ex('V-ups', 'Reach for your toes. Control the way down.', 1, { group: 'core', heat: 3, reps: 10 }),
    ex('Jump lunges', 'Switch in the air. Land soft.', 1, { group: 'legs', heat: 3, loud: true, reps: 10 }),
    ex('Clap push-ups', 'Explode off the floor.', 2, { group: 'upper', heat: 3, loads: ['arm'], loud: true }),
    ex('Dragon flag negatives', 'Lower as slow as you can.', 2, { group: 'core', heat: 3, loads: ['arm'], gear: ['bench'] }),
    ex('Crunches', 'Ribs to hips. Breathe out on the way up.', 0, { group: 'core', heat: 1, reps: 16 }),
    ex('Dead bugs', 'Lower back flat. Opposite arm and leg reach out.', 0, { group: 'core', heat: 1, reps: 12 }),
    ex('Flutter kicks', 'Small fast kicks. Lower back stays down.', 0, { group: 'core', heat: 2 }),
    ex('Good mornings', 'Hands by your ears. Hinge at the hips, stand tall.', 0, { group: 'legs', heat: 1 }),
    ex('Knee push-ups', 'Knees down, body straight, full range.', 0, { group: 'upper', heat: 1, loads: ['arm'], reps: 10 }),
    ex('Inchworms', 'Walk the hands out, walk them back, stand up.', 0, { group: 'full', heat: 1, loads: ['arm'] }),
    ex('Reverse crunches', 'Curl the hips off the floor. No swinging.', 0, { group: 'core', heat: 2, reps: 12 }),
    ex('Tuck-ups', 'Knees and chest meet in the middle. Keep the rhythm.', 1, { group: 'core', heat: 3 }),
  ],
  conditioning: [
    ex('Jumping jacks', 'Light on your feet.', 0, { group: 'cardio', heat: 1, loud: true }),
    ex('High knees', 'Drive the knees. Pump the arms.', 0, { group: 'cardio', heat: 2, loud: true }),
    ex('Mountain climbers', 'Shoulders over hands. Fast feet.', 0, { group: 'cardio', heat: 2, loads: ['arm'] }),
    ex('Invisible jump rope', 'No rope. Small hops, turn the wrists.', 0, { group: 'cardio', heat: 1, clipKey: 'Jump rope', loud: true }),
    ex('Fast feet', 'Quick small steps in your stance.', 0, { group: 'cardio', heat: 2, loud: true }),
    ex('Straight punch-outs', 'Nonstop ones and twos. Hands back to the chin.', 0, { group: 'full', heat: 2, loads: ['arm'] }),
    ex('Squat to punch', 'Squat down, stand up with a one two.', 0, { group: 'full', heat: 2, loads: ['arm'], reps: 12 }),
    ex('Skater jumps', 'Bound side to side. Stick each landing.', 0, { group: 'cardio', heat: 2, loud: true, reps: 16 }),
    ex('Burpees', 'Chest to floor. Explode up.', 1, { group: 'full', heat: 3, loads: ['arm'], loud: true, reps: 8 }),
    ex('Sprawls', 'Hips down fast, back to stance.', 1, { group: 'full', heat: 3, loads: ['arm'], loud: true, reps: 8 }),
    ex('Squat jumps', 'Load the hips and jump.', 1, { group: 'legs', heat: 3, loud: true, reps: 10 }),
    ex('Bear crawl', 'Knees low. Opposite hand and foot.', 1, { group: 'full', heat: 3, loads: ['arm'] }),
    ex('Sprawl to 1 2 3', 'Sprawl, pop up, one two three.', 1, { group: 'full', heat: 3, loads: ['arm'], loud: true }),
    ex('Burpee to 4 punches', 'Burpee, then one two three two.', 2, { group: 'full', heat: 3, loads: ['arm'], loud: true }),
    ex('Tuck jumps', 'Knees to chest. Land soft.', 2, { group: 'cardio', heat: 3, loud: true }),
    ex('Uppercut sprints', 'Nonstop fives and sixes, as fast as you can.', 1, { group: 'full', heat: 3, loads: ['arm'] }),
    ex('Butt kicks', 'Heels up fast. Stay light.', 0, { group: 'cardio', heat: 1, loud: true }),
    ex('Step-out jacks', 'Step side to side, arms up. No jumping needed.', 0, { group: 'cardio', heat: 1 }),
    ex('Lateral shuffles', 'Three quick steps each way. Stay low.', 0, { group: 'cardio', heat: 2 }),
    ex('Star jumps', 'Explode out wide, land soft.', 1, { group: 'cardio', heat: 3, loud: true, reps: 10 }),
    ex('Sprint in place', 'Fast as you can. Arms pumping.', 0, { group: 'cardio', heat: 3, loud: true }),
    ex('Squat jacks', 'Jump the feet out into a squat, jump them in.', 0, { group: 'legs', heat: 2, loud: true }),
    // quiet mode stand-ins
    ex('March jacks', 'Step one foot out at a time, arms all the way up.', 0, { group: 'cardio', heat: 1, quiet: true }),
    ex('Power march', 'Drive each knee high. Pump the arms, soft feet.', 0, { group: 'cardio', heat: 2, quiet: true }),
    ex('Skater steps', 'Step wide and reach across, side to side. No hop.', 0, { group: 'cardio', heat: 2, quiet: true, reps: 16 }),
    ex('Speed squats', 'Quick squats. Feet stay on the floor.', 0, { group: 'cardio', heat: 3, quiet: true, reps: 16 }),
    ex('Squat to knee drive', 'Squat, stand, drive one knee up. Alternate.', 0, { group: 'cardio', heat: 3, quiet: true, reps: 14 }),
    ex('Step-back burpees', 'Hands down, step back, step in, stand tall. No jump.', 0, { group: 'full', heat: 3, loads: ['arm'], quiet: true, reps: 8 }),
    ex('Squat and slip', 'Hold a low squat and slip side to side.', 0, { group: 'full', heat: 3, quiet: true }),
    ex('Squat pulses', 'Stay low. Small quick pulses.', 0, { group: 'legs', heat: 3 }),
    ex('Standing knee to elbow', 'Elbow to opposite knee. Alternate and keep moving.', 0, { group: 'full', heat: 1, reps: 20 }),
    ex('Squat and roll', 'Squat, then roll under a hook as you stand.', 0, { group: 'full', heat: 2, reps: 12 }),
    ex('Lunge to knee drive', 'Step back into a lunge, drive the knee up. Switch legs halfway.', 0, { group: 'full', heat: 2, sided: true }),
    ex('Slip to high knees', 'Slip left, slip right, then four fast high knees. Repeat.', 0, { group: 'full', heat: 3, loud: true }),
  ],
  mobility: [
    ex('Arm circles', 'Big circles, both directions.', 0, { pos: 1 }),
    ex('Neck rolls', 'Slow and gentle.', 0, { pos: 1 }),
    ex('Hip circles', 'Big circles, both ways.', 0, { pos: 1 }),
    ex('Leg swings', 'Front to back, then side to side.', 0, { pos: 1 }),
    ex('Cat cow', 'Move with your breath.', 0, { pos: 2 }),
    ex('Thoracic rotations', 'On all fours, open the chest to the ceiling.', 0, { pos: 2, sided: true, loads: ['arm'] }),
    ex('World’s greatest stretch', 'Lunge, elbow to the floor, rotate open.', 0, { pos: 2, sided: true, loads: ['arm'] }),
    ex('Deep squat hold', 'Heels down. Push knees out.', 0, { pos: 1 }),
    ex('Ankle rocks', 'Knee over toes, rock forward and back.', 0, { pos: 1 }),
    ex('90 90 hip switches', 'Sit tall and rotate the knees side to side.', 0, { pos: 2 }),
    ex('Shoulder pass-throughs', 'Arms straight. Sweep them up and back, slow and wide.', 0, { pos: 1, loads: ['arm'] }),
    ex('Wrist and forearm circles', 'Loosen up those hands.', 0, { pos: 1 }),
    ex('Torso twists', 'Feet planted. Rotate side to side, arms loose.', 0, { pos: 1 }),
    ex('Shoulder rolls', 'Roll them back, then forward. Let them drop.', 0, { pos: 1 }),
    ex('Knee hugs', 'Pull one knee to your chest, then the other.', 0, { pos: 1 }),
    ex('Side bends', 'Reach over the top. Alternate sides slowly.', 0, { pos: 1 }),
    ex('Hip flexor stretch', 'Back knee down, squeeze the glute, shift forward.', 0, { pos: 2, sided: true }),
  ],
  recovery: [
    ex('Easy shadow boxing', 'Loose and relaxed. Ten percent power.'),
    ex('March in place', 'Deep breaths in through the nose.'),
    ex('Bounce on the toes', 'Easy rhythm, shake the arms out.', 0, { loud: true }),
    ex('Box breathing', 'In for four, hold four, out four, hold four.'),
    ex('Hamstring stretch', 'Hinge forward, soft knees.'),
    ex('Quad stretch', 'Switch legs halfway.'),
    ex('Chest opener stretch', 'Hands behind you, open the chest.'),
    ex('Child’s pose', 'Sink the hips back. Breathe.'),
    ex('Slow jab and step', 'Step in with the jab. Smooth.'),
    ex('Shake it out', 'Loosen your shoulders, arms and legs.'),
  ],
  warmup: [
    ex('Jumping jacks', 'Get the blood flowing.', 0, { loud: true }),
    ex('Arm circles', 'Big circles, both directions.'),
    ex('Hip circles', 'Loosen the hips.'),
    ex('Invisible jump rope', 'No rope. Easy rhythm.', 0, { clipKey: 'Jump rope', loud: true }),
    ex('Light shadow boxing', 'Easy punches. Find your rhythm.'),
    ex('Torso twists', 'Rotate side to side.'),
    ex('Leg swings', 'Front to back, then side to side.'),
    ex('Bounce and jab', 'Stay light. Snap the jab.', 0, { loud: true }),
  ],
  cooldown: [
    ex('Walk it out', 'Slow your breathing down.', 0, { pos: 0 }),
    ex('Hamstring stretch', 'Hinge forward, soft knees.', 0, { pos: 1 }),
    ex('Quad stretch', 'Switch legs halfway.', 0, { pos: 1, sided: true }),
    ex('Chest opener stretch', 'Open the chest. Breathe deep.', 0, { pos: 1 }),
    ex('Shoulder stretch', 'Arm across the body. Switch halfway.', 0, { pos: 1, sided: true }),
    ex('Child’s pose', 'Sink the hips back. Breathe.', 0, { pos: 2 }),
    ex('Box breathing', 'In for four, hold four, out four, hold four.', 0, { pos: 3 }),
    ex('Neck stretch', 'Ear to shoulder, gently.', 0, { pos: 1, sided: true }),
    ex('Slow march', 'Bring the breathing down. In through the nose.', 0, { pos: 0 }),
    ex('Easy bounce and shake', 'Loose feet, shake out the arms and legs.', 0, { pos: 0, loud: true }),
    ex('Calf stretch', 'Hands on a wall, back heel down.', 0, { pos: 1, sided: true }),
    ex('Hip flexor stretch', 'Back knee down, squeeze the glute, shift forward.', 0, { pos: 2, sided: true }),
    ex('Figure four stretch', 'On your back, ankle over the knee, pull it in.', 0, { pos: 2, sided: true }),
    ex('Lying twist', 'On your back, knees to one side, look the other way.', 0, { pos: 2, sided: true }),
    ex('Butterfly stretch', 'Soles of the feet together. Sit tall.', 0, { pos: 2 }),
  ],
  // ---- used by structured presets ----
  footdrill: [
    ex('Footwork', 'Bounce on your toes, hands up.', 0, { calls: [[20, 'Step in, step out.'], [40, 'Now pivots. Both ways.']], loud: true }),
    ex('Footwork: in and out', 'Step in, step out. Stay on your toes.', 0, { calls: [[20, 'Pivot left, pivot right.'], [40, 'Now bounce. Easy rhythm.']], loud: true }),
    ex('Footwork: angles', 'Bounce, then pivot off to the side.', 0, { calls: [[20, 'Step in, step out.'], [40, 'Bounce and circle.']], loud: true }),
    ex('Footwork, soft steps', 'Step in, step out. Feet close to the floor.', 0, { quiet: true, calls: [[20, 'Pivot left, pivot right.'], [40, 'Now circle, small steps.']] }),
    ex('Footwork: glide', 'Glide side to side in your stance. No bouncing.', 0, { quiet: true, calls: [[20, 'Step in, step out.'], [40, 'Now pivots, both ways.']] }),
  ],
  lightshadow: [
    ex('Light shadowboxing', 'Just the jab. Loose and easy.', 0, { loads: ['punch'], calls: [[20, 'Add the cross. One, two.'], [40, 'Add a slip after the two.']] }),
    ex('Light shadowboxing: straight shots', 'Easy one twos. Hands back to the chin.', 0, { loads: ['punch'], calls: [[20, 'Step in with the jab.'], [40, 'Finish with an easy hook.']] }),
    ex('Light shadowboxing, {good} hand only', 'Keep the {sore} hand resting by your chin.', 0, { oneArm: true, calls: [[20, 'Add slips, side to side.'], [40, 'Add a roll, then one easy {good} hand.']] }),
  ],
  bagwork: [
    ex('Bag: nonstop straight punches', 'Light and fast. Do not stop.', 0, { gear: ['bag'], group: 'bag', heat: 2, loads: ['arm'] }),
    ex('Bag: hooks, left and right', 'Turn the hips. Medium power.', 0, { gear: ['bag'], group: 'bag', heat: 2, loads: ['arm'] }),
    ex('Bag: one two, step out', 'One two, step out, step back in.', 0, { gear: ['bag'], group: 'bag', heat: 1, loads: ['arm'] }),
    ex('Bag: body shots', 'Bend the knees, dig to the body.', 0, { gear: ['bag'], group: 'bag', heat: 3, loads: ['arm'] }),
    ex('Bag: punch-out sprints', 'Ten seconds fast, ten seconds easy.', 0, { gear: ['bag'], group: 'bag', heat: 3, loads: ['arm'] }),
    ex('Bag: push it and slip', 'Swing the bag with one light push, then slip as it comes back.', 0, { gear: ['bag'], group: 'bag', heat: 2 }),
    ex('Bag: circle it', 'Circle the bag in your stance. Change direction every few steps.', 0, { gear: ['bag'], group: 'bag', heat: 1 }),
    ex('Bag: {good} hands only', 'Single {good} hands. {sore} hand rests by your chin.', 0, { gear: ['bag'], group: 'bag', heat: 2, oneArm: true }),
  ],
  noodlework: [
    ex('Noodle: line hops', 'Noodle on the floor. Hop side to side over it.', 0, { gear: ['noodle'], group: 'noodle', heat: 2 }),
    ex('Noodle: in and out steps', 'Noodle on the floor. Step over it and back in your stance.', 0, { gear: ['noodle'], group: 'noodle', heat: 1 }),
    ex('Noodle: roll under', 'Rest it across two chairs at shoulder height. Roll under it, side to side.', 0, { gear: ['noodle'], group: 'noodle', heat: 2 }),
    ex('Noodle: slip the line', 'Stand it up in front of you. Slip your head to each side of it.', 0, { gear: ['noodle'], group: 'noodle', heat: 1 }),
    ex('Noodle: fast feet over the line', 'Noodle on the floor. Quick feet over and back, nonstop.', 0, { gear: ['noodle'], group: 'noodle', heat: 3 }),
  ],
};

Object.values(ALL_EXERCISES).flat().forEach((e) => {
  const areas = Object.keys(LOADS).filter((a) => LOADS[a].includes(e.name));
  if (areas.length) e.loads = [...(e.loads || []), ...areas];
  if (ROOMY.includes(e.name)) e.roomy = true;
});

export const EXERCISES = Object.fromEntries(Object.entries(ALL_EXERCISES).map(([cat, list]) => [cat, list.filter(allowed)]));

// Quiet mode: no jumping, and the no-jump versions step in.
export const noiseOk = (e, quiet) => (quiet ? !e.loud : !e.quiet);

// Does this exercise fit the person right now: noise, space, sore areas and their never-show list.
export function fitsPerson(e, s = {}) {
  const on = EASY_AREAS.filter((a) => (s.easy || []).includes(a.id));
  const areas = on.map((a) => a.area);
  if (!noiseOk(e, s.quiet || on.some((a) => a.impact))) return false;
  if (s.small && e.roomy) return false;
  if ((s.never || []).includes(e.name) || (s.skip || []).includes(e.group)) return false;
  if (e.oneArm && areas.filter((a) => a === 'arm').length !== 1) return false;
  return !(e.loads || []).some((l) => areas.includes(l) || (l === 'arm' && areas.includes('shoulder')) || (l === 'punch' && areas.includes('arm')));
}

// The person's own exercises and combos join the lists the app picks from.
export const MY_COMBOS = [];
export function useMine({ exercises = [], combos = [] }) {
  Object.keys(EXERCISES).forEach((c) => { EXERCISES[c] = EXERCISES[c].filter((e) => !e.mine); });
  exercises.forEach((m) => {
    const e = ex(m.name, m.note || 'Your own exercise.', 0, { mine: true, group: m.group, heat: m.heat || 2, where: m.where, link: m.link });
    if (m.loud) e.loud = true;
    if (m.arms) e.loads = ['arm', 'wrist'];
    EXERCISES[['cardio', 'full'].includes(m.group) ? 'conditioning' : 'calisthenics'].push(e);
  });
  MY_COMBOS.splice(0, MY_COMBOS.length, ...combos);
}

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
    id: 'quick-burn', name: 'Shadow Blast', blurb: '15 min · Shadowboxing + conditioning',
    config: { totalMin: 15, intensity: 'high', level: 'intermediate', roundSec: 120, restSec: 30, categories: ['shadow', 'conditioning'], warmup: false },
  },
  {
    id: 'fundamentals', name: 'Fundamentals', blurb: '20 min · Shadow, footwork, defense',
    config: { totalMin: 20, intensity: 'moderate', level: 'beginner', roundSec: 120, restSec: 45, categories: ['shadow', 'footwork', 'defense'], warmup: true },
  },
  {
    id: 'fight-camp', name: 'Fight Camp', blurb: '45 min · Full boxing session',
    config: { totalMin: 45, intensity: 'extreme', level: 'advanced', roundSec: 180, restSec: 60, categories: ['shadow', 'defense', 'conditioning', 'strength'], warmup: true },
  },
  {
    id: 'recovery', name: 'Recovery Day', blurb: '20 min · Mobility + easy shadow',
    config: { totalMin: 20, intensity: 'light', level: 'beginner', roundSec: 180, restSec: 20, categories: ['mobility', 'recovery'], warmup: false },
  },
];

export const DEFAULT_CONFIG = {
  totalMin: 30, intensity: 'moderate', level: 'intermediate', roundSec: 180, restSec: 60,
  categories: ['shadow', 'conditioning'], warmup: true,
  comboMode: 'mix', myCombos: '',
};

// ---------- Same-combo rounds ----------
// Combos for structured presets, written the way you would say them (same format as "My combos").
// One-hand combos are what gets used when an arm is being rested.
// For when both arms need a rest: head movement only.
export const NO_PUNCH_LIBRARY = ['slip', 'slipslip', 'slip slipslip', 'slip roll', 'roll slip', 'duck slip', 'slip duck', 'rollroll slip', 'slip pull', 'slipslip roll'];
export const COMBO_LIBRARY = [
  '1-2', '1-1-2', '1-2-1', '1-2-3', '2-3-2', '1-3-2', '1-1-3', '3-2-3', '1-6-3', '1-2b', '1-2b-3', '1-2-3b',
  '1-2-3-2', '1-1-2-3', '1-6-3-2', '1-2-5-2', '5-2-3', '3b-3-2', '1-2-3b-3', '1-2-3-4', '1-5-3-2', '1-2-3-5',
  '1-2 slip 2', '1-2 roll 3', '1-2 duck 2', '1 slip 2-3', 'slip 2-3-2', 'roll 3-2', '1-2-3 roll 2', '1-2 pull 2',
  '1-2 slip 2-3', '1-2-3 roll 3-2', '1-2 slipslip 2', '1-1-2-3-2', '1-2-3-2-1',
  // rear hand only
  '2', '2 slip 2', 'slip 2', '6-2', '2b-2', 'roll 4', 'duck 2b-2', 'slip 6-2', '2 roll 2', 'roll 6-2', 'pull 2',
  'slipslip 2', '2 roll 4', 'duck 6', '4-2', 'slip 2 roll 2', 'slip 2b-2 roll', 'roll 6-4',
  // lead hand only
  '1', '1-1', '1 slip 1', 'slip 1-3', '1-1-1', '5-3', '3b-3', 'roll 3', '1 roll 3', 'slip 5-3', 'pull 1-1',
  '1-3', 'slipslip 1', 'duck 1-3', '1-1 roll 3', '1 slip 3b-3', 'roll 3b-3', 'slip 1 roll 3',
];

// ---------- Structured presets ----------
// A preset is only data: an ordered list of blocks that js/structure.js fills in. Block types:
//   moves   a run of exercises from one category, about `each` seconds apiece
//   slots   one exercise per slot, `each` seconds apiece (see SLOTS)
//   format  EMOM, AMRAP or Tabata; also takes all the time that is left
//   rounds  boxing rounds alternating with active rests; it takes all the time the other blocks leave
export const SLOTS = {
  cardio: { cats: ['conditioning'], groups: ['cardio'] },
  calisthenics: { cats: ['calisthenics'] },
  strength: { cats: ['strength', 'conditioning'], groups: ['legs', 'full', 'upper', 'core'] },
  footwork: { cats: ['footdrill'] },
  shadow: { cats: ['lightshadow'] },
  core: { cats: ['calisthenics', 'strength'], groups: ['core'] },
  legs: { cats: ['strength', 'calisthenics', 'conditioning'], groups: ['legs'] },
  mix: { cats: ['strength', 'calisthenics', 'conditioning'], groups: ['full', 'upper'] },
  upper: { cats: ['strength', 'calisthenics'], groups: ['upper'] },
  full: { cats: ['conditioning', 'strength', 'calisthenics'], groups: ['full'] },
  gear: { cats: ['bagwork', 'noodlework'] },
};

// ---------- Building blocks ----------
// What people can put in their own workout. A saved workout only stores the block's key and minutes
// ({ k: 'core', min: 10 }), so a new sport or style is one new entry here.
const circuit = (name, groups, about) => ({ name, title: name, type: 'circuit', category: 'conditioning', groups, about, min: 10, least: 3 });
const RAMP = [[0.2, 'light'], [0.65, 'moderate'], [1, 'high']];
const RESTS = ['cardio', 'core', 'legs', 'mix'];
export const BLOCK_KINDS = {
  mobility: { name: 'Mobility', title: 'Mobility', type: 'moves', category: 'mobility', each: 40, easy: true, min: 5, least: 2, about: 'Loosen up your joints' },
  warmup: { name: 'Warm-up', title: 'Warm-up', type: 'slots', category: 'warmup', each: 60, maxHeat: 1, easy: true, min: 5, least: 1, slots: ['cardio', 'strength', 'footwork', 'shadow', 'calisthenics'], about: 'A minute each, easy pace' },
  boxing: { name: 'Shadowboxing', title: 'Shadowboxing', type: 'rounds', category: 'shadow', ramp: RAMP, rests: RESTS, min: 20, least: 3, about: 'Rounds with combos called out' },
  footwork: { name: 'Footwork', title: 'Footwork', type: 'rounds', category: 'footwork', mixed: true, ramp: RAMP, rests: RESTS, min: 10, least: 3, about: 'Rounds of moving, pivots and angles' },
  defense: { name: 'Defense', title: 'Defense', type: 'rounds', category: 'defense', mixed: true, ramp: RAMP, rests: RESTS, min: 10, least: 3, about: 'Rounds of slips, rolls and counters' },
  cardio: circuit('Cardio', ['cardio'], 'Keeps your heart rate up'),
  full: circuit('Full body', ['full', 'legs', 'upper', 'core'], 'A bit of everything'),
  core: circuit('Core', ['core'], 'Abs and lower back'),
  legs: circuit('Legs', ['legs'], 'Squats, lunges, bridges'),
  upper: circuit('Upper body', ['upper'], 'Push-ups, dips, shoulders'),
  tabata: { name: 'Tabata', title: 'Tabata', type: 'format', category: 'conditioning', format: 'tabata', work: 20, rest: 10, reps: 8, between: 60, min: 9, least: 4, pairs: [[['cardio', 'full'], ['core']], [['legs'], ['upper', 'full']]], about: '20 seconds on, 10 off' },
  emom: { name: 'EMOM', title: 'EMOM', type: 'format', category: 'conditioning', format: 'emom', chunk: 8, min: 8, least: 4, moves: [['full'], ['core'], ['legs', 'cardio'], ['upper']], about: 'Reps every minute, rest until the bell' },
  amrap: { name: 'AMRAP', title: 'AMRAP', type: 'format', category: 'conditioning', format: 'amrap', longest: 600, between: 60, min: 10, least: 4, moves: [['full'], ['core'], ['legs', 'cardio'], ['upper']], about: 'Loop 4 moves until time runs out' },
  cooldown: { name: 'Cooldown', title: 'Cooldown', type: 'moves', category: 'cooldown', each: 40, easy: true, min: 5, least: 2, about: 'Slow down and stretch' },
};
// What the active rests between boxing rounds work on.
export const REST_FOCUS = {
  mix: { name: 'Mix', slots: null },
  cardio: { name: 'Cardio', slots: ['cardio'] },
  core: { name: 'Core', slots: ['core'] },
  legs: { name: 'Legs', slots: ['legs'] },
  upper: { name: 'Upper body', slots: ['upper'] },
  full: { name: 'Full body', slots: ['full', 'cardio'] },
};
export const BASE_CONFIG = {
  totalMin: 30, level: 'intermediate', gear: [], easy: [], roundSec: 180, restSec: 60, restType: 'active', restFocus: 'mix',
  water: true, waterEvery: 4, waterSec: 60, ramp: 'build', comboMode: 'one', comboLen: 'normal', work: 40, workRest: 20,
};

// Quick setup goals. main = how the time after warm-up and before cooldown is shared out.
export const GOALS = [
  { id: 'weight', name: 'Lose weight', main: { boxing: 3, cardio: 1.5, core: 1 } },
  { id: 'boxing', name: 'Boxing skill', main: { footwork: 1, boxing: 3, defense: 1 }, config: { restType: 'full' } },
  { id: 'endurance', name: 'Endurance', main: { boxing: 2, cardio: 2 } },
  { id: 'strength', name: 'Strength', main: { upper: 1, legs: 1, core: 1 }, config: { work: 40, workRest: 30 } },
  { id: 'muscle', name: 'Build muscle', main: { upper: 1.3, legs: 1.3, core: 0.8 }, config: { work: 45, workRest: 30 } },
  { id: 'mobility', name: 'Mobility', main: { mobility: 1 } },
  { id: 'general', name: 'General fitness', main: { boxing: 2, full: 1.5, core: 1 } },
];

// Ready-made workouts. Copy one to change its structure.
export const READY_MADE = [
  { id: 'beginner20', name: 'Beginner 20', blurb: 'Short rounds and plenty of rest.', blocks: [{ k: 'warmup', min: 4 }, { k: 'boxing', min: 9 }, { k: 'full', min: 4 }, { k: 'cooldown', min: 3 }], config: { level: 'beginner', roundSec: 120, restType: 'full', ramp: 'steady', workRest: 30, work: 30 } },
  { id: 'fatburn', name: 'Fat burn', blurb: 'Keep moving, keep sweating.', blocks: [{ k: 'warmup', min: 4 }, { k: 'boxing', min: 12 }, { k: 'cardio', min: 8 }, { k: 'core', min: 3 }, { k: 'cooldown', min: 3 }], config: { roundSec: 120, restSec: 45, ramp: 'intervals' } },
  { id: 'skills', name: 'Boxing skills', blurb: 'Footwork, combos and defense.', blocks: [{ k: 'mobility', min: 3 }, { k: 'warmup', min: 3 }, { k: 'footwork', min: 8 }, { k: 'boxing', min: 15 }, { k: 'defense', min: 8 }, { k: 'cooldown', min: 3 }], config: { restType: 'full' } },
  { id: 'strong', name: 'No equipment strength', blurb: 'Upper body, legs and core.', blocks: [{ k: 'warmup', min: 4 }, { k: 'upper', min: 8 }, { k: 'legs', min: 8 }, { k: 'core', min: 6 }, { k: 'cooldown', min: 4 }], config: { work: 40, workRest: 30 } },
  { id: 'apartment', name: 'Quiet 25', blurb: 'No jumping, small space.', blocks: [{ k: 'warmup', min: 3 }, { k: 'boxing', min: 11 }, { k: 'full', min: 8 }, { k: 'cooldown', min: 3 }], config: { roundSec: 120, quiet: true, small: true } },
  { id: 'core15', name: 'Core 15', blurb: 'Quick abs session.', blocks: [{ k: 'warmup', min: 2 }, { k: 'core', min: 11 }, { k: 'cooldown', min: 2 }], config: {} },
].map((p) => ({ ...p, ready: true, toggles: [], config: { ...BASE_CONFIG, ...p.config, totalMin: p.blocks.reduce((t, b) => t + b.min, 0) } }));

export const STRUCTURED_PRESETS = {
  jordi: {
    id: 'jordi', name: 'Jordi', blurb: 'Shadowboxing rounds with active rests. Keep sweating, keep it fresh.',
    config: {
      totalMin: 60, level: 'intermediate', stance: 'orthodox', gear: [], easy: [],
      roundSec: 180, restSec: 60, water: true, waterEvery: 4, waterSec: 60,
    },
    minutes: [60, 75, 90],
    toggles: ['arm-left'],
    blocks: [
      { type: 'moves', id: 'mobility', title: 'Mobility', category: 'mobility', sec: 300, each: 40 },
      { type: 'slots', id: 'warmup', title: 'Warm-up', category: 'warmup', each: 60, maxHeat: 1, slots: ['cardio', 'calisthenics', 'strength', 'footwork', 'shadow'] },
      { type: 'rounds', id: 'main', title: 'Shadowboxing', category: 'shadow',
        // intensity by how far into the main workout you are
        ramp: [[0.2, 'light'], [0.65, 'moderate'], [1, 'high']],
        rests: ['cardio', 'core', 'legs', 'mix'],
        restsWithGear: ['cardio', 'gear', 'core', 'legs', 'gear', 'mix'] },
      { type: 'moves', id: 'cooldown', title: 'Cooldown', category: 'cooldown', sec: 300, each: 40 },
    ],
  },
  tabata: {
    id: 'tabata', name: 'Tabata', blurb: '20 seconds all out, 10 seconds rest, 8 times. Then a minute off.', intensity: 'high', formatLabel: 'Intervals',
    config: { totalMin: 20, level: 'intermediate', stance: 'orthodox', gear: [], easy: [], roundSec: 20, restSec: 10 },
    minutes: [15, 20, 30],
    toggles: ['arm-left'],
    blocks: [
      { type: 'slots', id: 'warmup', title: 'Warm-up', category: 'warmup', each: 60, maxHeat: 1, slots: ['cardio', 'strength', 'footwork'] },
      { type: 'format', id: 'main', title: 'Tabata', category: 'conditioning', format: 'tabata', work: 20, rest: 10, reps: 8, between: 60, pairs: [[['cardio', 'full'], ['core']], [['legs'], ['upper', 'full']]] },
      { type: 'moves', id: 'cooldown', title: 'Cooldown', category: 'cooldown', sec: 180, each: 40 },
    ],
  },
  emom: {
    id: 'emom', name: 'EMOM', blurb: 'Every minute on the minute: do the reps, rest until the next bell.', intensity: 'high', formatLabel: 'Minutes',
    config: { totalMin: 20, level: 'intermediate', stance: 'orthodox', gear: [], easy: [], roundSec: 60, restSec: 0 },
    minutes: [15, 20, 30],
    toggles: ['arm-left'],
    blocks: [
      { type: 'slots', id: 'warmup', title: 'Warm-up', category: 'warmup', each: 60, maxHeat: 1, slots: ['cardio', 'strength', 'footwork'] },
      { type: 'format', id: 'main', title: 'EMOM', category: 'conditioning', format: 'emom', chunk: 8, moves: [['full'], ['core'], ['legs', 'cardio'], ['upper']] },
      { type: 'moves', id: 'cooldown', title: 'Cooldown', category: 'cooldown', sec: 180, each: 40 },
    ],
  },
  amrap: {
    id: 'amrap', name: 'AMRAP', blurb: 'As many rounds as possible: loop the same 4 moves until time runs out.', intensity: 'high', formatLabel: 'Blocks',
    config: { totalMin: 20, level: 'intermediate', stance: 'orthodox', gear: [], easy: [], roundSec: 0, restSec: 60 },
    minutes: [15, 20, 30],
    toggles: ['arm-left'],
    blocks: [
      { type: 'slots', id: 'warmup', title: 'Warm-up', category: 'warmup', each: 60, maxHeat: 1, slots: ['cardio', 'strength', 'footwork'] },
      { type: 'format', id: 'main', title: 'AMRAP', category: 'conditioning', format: 'amrap', longest: 600, between: 60, moves: [['full'], ['core'], ['legs', 'cardio'], ['upper']] },
      { type: 'moves', id: 'cooldown', title: 'Cooldown', category: 'cooldown', sec: 180, each: 40 },
    ],
  },
};

// Technique library content: every movement the visual coach can demonstrate, with coaching points.
import { CLASSIC_COMBOS, PUNCHES, DEFENSE, MOVES, EXERCISES, CATEGORY_BY_ID } from './data.js';

const PUNCH_TIPS = {
  1: ['Snap it straight out from the guard, no wind-up.', 'Turn the fist over so the palm faces down at impact.', 'Raise the lead shoulder to cover your chin.', 'Rear hand stays glued to the cheek.', 'Return along the same line, faster than it went out.'],
  2: ['Drive off the rear foot and turn the heel out.', 'Rotate the hips and shoulders through the target.', 'Extend fully, palm down, chin behind the shoulder.', 'Lead hand comes back to protect the face.', 'Bring it straight back to the guard.'],
  3: ['Turn on the ball of the lead foot.', 'Elbow lifts to shoulder height, arm bent about 90 degrees.', 'The power comes from the hip rotation, not the arm.', 'Keep the rear hand high on the chin.', 'Stop at the centre line, then return to guard.'],
  4: ['Shift weight onto the lead leg as the hips turn.', 'Rear heel comes up and turns out.', 'Elbow up, forearm level, fist in line with the jaw.', 'Lead hand stays home to block the counter.', 'Short arc, do not loop it wide.'],
  5: ['Dip slightly onto the lead side to load it.', 'Drive up from the legs, palm facing you.', 'Keep the elbow in front of the body.', 'Stay compact: the fist travels up, not out.', 'Right hand stays on the chin.'],
  6: ['Small dip, then drive the rear hip forward.', 'Rear heel turns out as the punch rises.', 'Palm faces you, elbow tucked.', 'Aim for the chin or solar plexus.', 'Snap back to guard immediately.'],
};
const BODY_TIPS = ['Bend the knees to drop your level, don’t just reach down.', 'Keep your head off the centre line.', 'Bring the hand back high, expecting a counter.'];
const DEF_TIPS = {
  slip: ['Rotate the shoulders and bend slightly at the knees.', 'Move the head just outside the punch, a few inches is enough.', 'Eyes stay on the opponent, hands stay up.', 'Return to the centre or counter right away.'],
  slipslip: ['Slip to the outside, then back across to the inside.', 'Small movements from the waist and knees.', 'Keep the rhythm, don’t lean too far.'],
  roll: ['Bend the knees and move the head in a U shape under the punch.', 'Keep your eyes forward and hands high.', 'Come up on the other side ready to counter.'],
  rollroll: ['Roll under one side, then the other.', 'Legs do the work, not the back.', 'Finish balanced and in your stance.'],
  duck: ['Drop straight down by bending the knees.', 'Back stays mostly upright, eyes up.', 'Hands stay high, come straight back up.'],
  pull: ['Shift the weight to the back foot.', 'Lean the upper body back just out of range.', 'Keep the chin down and hands up.', 'Come forward with a counter.'],
  block: ['Bring the hand tight to the side of the head.', 'Elbow down to cover the ribs.', 'Tuck the chin and absorb with the legs.'],
  parry: ['A small slap with the rear hand to redirect the jab.', 'Don’t reach, let the punch come to you.', 'Return the hand to the chin straight away.'],
  catch: ['Open the rear hand in front of the face.', 'Absorb the jab and stay balanced.', 'Return fire with your own jab or cross.'],
};
const MOVE_TIPS = {
  'Step in': ['Lead foot steps first, rear foot follows the same distance.', 'Keep the stance width the same.', 'Never cross your feet.'],
  'Step back': ['Rear foot moves first, then the lead foot.', 'Stay on the balls of your feet.', 'Hands stay up as you exit.'],
  'Pivot': ['Turn on the ball of the lead foot.', 'Swing the rear foot around to change the angle.', 'Finish square to the new line, ready to punch.'],
  'Pivot left': ['Turn on the ball of the lead foot.', 'Rear foot swings around, about a quarter turn.', 'Stay balanced and keep the guard high.'],
  'Pivot right': ['Turn on the ball of the lead foot the other way.', 'Small, controlled rotation.', 'Keep your eyes on the target.'],
  'Circle left': ['Lead foot moves first when going left.', 'Small steps, keep the stance.', 'Circle away from the opponent’s power hand.'],
  'Circle right': ['Rear foot moves first when going right.', 'Don’t let the feet cross or come together.', 'Use the jab to cover the movement.'],
  'Move around': ['Light steps on the balls of the feet.', 'Change direction often.', 'Keep the hands up and the chin down.'],
  'In and out': ['Step in to punching range, then straight back out.', 'Explode on the way in and out.', 'Don’t stay in the pocket.'],
  'Angle out': ['Step off the centre line to the side and forward.', 'Turn to face the opponent from the new angle.', 'Punch from the angle before they can turn.'],
  'Cut the ring': ['Step diagonally to cut off escape routes.', 'Mirror the opponent instead of chasing.', 'Stay balanced and ready to punch.'],
  'Double step back': ['Two quick steps back, rear foot first each time.', 'Keep the stance width.', 'Reset and come forward.'],
  'Switch stance': ['Small hop or step to swap the lead foot.', 'Hands switch with the feet.', 'Stay balanced and return to your stance.'],
  'Shuffle in, shuffle out': ['Both feet slide together, short and quick.', 'Stay low and balanced.', 'Use it to close or open distance.'],
};

const punchToken = (n, body) => `p${n}${body ? 'b' : ''}`;

const EXTRA_CATS = { footdrill: 'Footwork', lightshadow: 'Shadow', bagwork: 'Heavy bag', noodlework: 'Pool noodle' };

export function techniqueLibrary() {
  const punches = [];
  for (let n = 1; n <= 6; n++) punches.push({ id: `p${n}`, label: String(n), name: PUNCHES[n].name, sub: `Punch ${n}`, tokens: [punchToken(n)], tips: PUNCH_TIPS[n], say: `${PUNCHES[n].word}. ${PUNCHES[n].name}.` });
  for (const n of [1, 2, 3, 4]) punches.push({ id: `p${n}b`, label: `${n}B`, name: `${PUNCHES[n].name} to the body`, sub: `Punch ${n}, body`, tokens: [punchToken(n, true)], tips: [...PUNCH_TIPS[n].slice(0, 2), ...BODY_TIPS], say: `${PUNCHES[n].word} body.` });

  const defense = Object.entries(DEFENSE).map(([k, d]) => ({ id: `d-${k}`, label: d.label.split(' ')[0].slice(0, 4).toUpperCase(), small: true, name: d.label, sub: 'Defence', tokens: [`d:${k}`], tips: DEF_TIPS[k] || [], say: d.say }));
  defense.push({ id: 'd-slip2', label: 'S+2', small: true, name: 'Slip and counter', sub: 'Slip, then cross', tokens: ['d:slip', 'p2'], tips: ['Slip the jab to the outside.', 'Fire the cross while the opponent’s hand is extended.'], say: 'slip, two' });
  defense.push({ id: 'd-roll32', label: 'R+32', small: true, name: 'Roll and return', sub: 'Roll, then hook and cross', tokens: ['d:roll', 'p3', 'p2'], tips: ['Roll under the hook.', 'Come up with your own hook and cross.'], say: 'roll, three, two' });

  const footwork = MOVES.map((m) => ({ id: `m-${m.label}`, label: m.label.split(' ').map((w) => w[0]).join('').slice(0, 3).toUpperCase(), small: true, name: m.label, sub: 'Footwork', tokens: [`m:${m.label}`], tips: MOVE_TIPS[m.label] || [], say: m.say }));

  const combos = CLASSIC_COMBOS.filter((c) => c.length >= 2).map((c) => ({
    id: `c-${c.join('')}`, label: c.join('-'), small: c.length > 3, name: c.map((n) => PUNCHES[n].name).join(', '), sub: `${c.length} punches`, tokens: c.map((n) => punchToken(n)),
    tips: ['Throw each punch from a balanced stance.', 'Let the hips turn between lead and rear hand punches.', 'Return to the guard after the last punch.'], say: c.map((n) => PUNCHES[n].word).join(', '),
  }));
  combos.push(
    { id: 'c-12s2', label: '1-2-S-2', small: true, name: 'Jab, cross, slip, cross', sub: 'Combination with defence', tokens: ['p1', 'p2', 'd:slip', 'p2'], tips: ['Slip right after the cross, then come back with another cross.'], say: 'one, two, slip, two' },
    { id: 'c-123r32', label: '123R', small: true, name: 'Jab, cross, hook, roll, hook, cross', sub: 'Combination with defence', tokens: ['p1', 'p2', 'p3', 'd:roll', 'p3', 'p2'], tips: ['Roll under the return hook, then answer with your own.'], say: 'one, two, three, roll, three, two' },
    { id: 'c-1b2', label: '1-2B-3', small: true, name: 'Jab, cross to the body, hook', sub: 'Head and body', tokens: ['p1', 'p2b', 'p3'], tips: ['Change levels with the legs for the body shot.', 'Come back up with the hook.'], say: 'one, two body, three' },
  );

  const seen = new Set();
  const exercises = [];
  for (const [cat, list] of Object.entries(EXERCISES)) {
    for (const e of list) {
      if (seen.has(e.name) || e.oneArm) continue; seen.add(e.name);
      const catName = cat === 'warmup' ? 'Warm-up' : cat === 'cooldown' ? 'Cool-down' : CATEGORY_BY_ID[cat]?.short || EXTRA_CATS[cat] || cat;
      exercises.push({ id: `e-${e.name}`, label: catName.slice(0, 3).toUpperCase(), small: true, name: e.name, sub: catName + (e.gear?.includes('weights') ? ' · weights' : ''), exercise: e.clipKey || e.name, tips: [e.cue], say: `${e.name}. ${e.cue}` });
    }
  }
  return [
    { id: 'punches', name: 'Punches', items: punches },
    { id: 'defense', name: 'Defence', items: defense },
    { id: 'footwork', name: 'Footwork', items: footwork },
    { id: 'combos', name: 'Combos', items: combos },
    { id: 'exercises', name: 'Exercises', items: exercises },
  ];
}

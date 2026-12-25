// "Tell Corner what you want": turns plain words into a workout, or changes the one you have.
// Runs on the device with no AI service and no cost. It only knows workout words, and says so when it doesn't follow.
// understand() is the single entry point, so a real AI could answer in the same shape later.
import { BLOCK_KINDS, EASY_AREAS, EXERCISES, BASE_CONFIG } from './data.js';
import { blocksFor, blocksForGoal, scaleBlocks } from './structure.js';
import { parseCombo } from './generator.js';

const total = (blocks) => blocks.reduce((t, b) => t + b.min, 0);
const clampMin = (n) => Math.max(5, Math.min(180, Math.round(n)));

// ---------- numbers ----------
const ONES = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
export function normalize(text) {
  let s = ` ${String(text).toLowerCase().replace(/[’`]/g, "'").replace(/[^\w\s'.,;:-]/g, ' ')} `;
  s = s.replace(new RegExp(`\\b(${Object.keys(TENS).join('|')})(?:[ -](${Object.keys(ONES).slice(0, 9).join('|')}))?\\b`, 'g'), (_, t, o) => String(TENS[t] + (o ? ONES[o] : 0)));
  s = s.replace(new RegExp(`\\b(${Object.keys(ONES).join('|')})\\b`, 'g'), (w) => String(ONES[w]));
  s = s.replace(/\b(an|1) hour and a half\b/g, '90 minutes').replace(/\bhalf (an )?hour\b/g, '30 minutes').replace(/\b(an|a) hour\b/g, '60 minutes')
    .replace(/\b(\d+(?:\.\d+)?) ?(?:hours?|hrs?)\b(?: (?:and )?(\d+) ?min\w*)?/g, (_, h, m) => `${Math.round(h * 60) + (+m || 0)} minutes`)
    .replace(/\b(a|1) minute and a half\b/g, '90 seconds').replace(/\b(a|one) minute\b/g, '1 minute').replace(/\b(\d+)-(min|sec|round)/g, '$1 $2');
  return s.replace(/\s+/g, ' ');
}

// ---------- words ----------
const KIND_WORDS = [
  ['warmup', 'warm ?-?ups?|warming up'], ['cooldown', 'cool ?-?downs?|cooling down'],
  ['mobility', 'mobility|stretch(?:es|ing)?|yoga|flexib\\w+|loosen\\w*'],
  ['footwork', 'foot ?work'], ['defense', 'defen[sc]e|head movement|slips and rolls'],
  ['boxing', 'shadow ?-?boxing|boxing|punching|combos?|combinations?|box'],
  ['tabata', 'tabatas?'], ['emom', 'emoms?|every minute on the minute'], ['amrap', 'amraps?|as many rounds as possible'],
  ['core', 'core|abs?|abdominals?|stomach|belly'], ['legs', 'legs?|lower body|glutes?|thighs?|quads?|hamstrings?|calves|booty|butt'],
  ['upper', 'upper(?: body)?|chest|arms?|triceps?|biceps?|shoulders?|push day'],
  ['cardio', 'cardio|conditioning|hiit|running'], ['full', 'full ?-?body|whole body|total body|calisthenics|everything|body ?weight'],
];
const kindRe = (k) => new RegExp(`\\b(?:${KIND_WORDS.find((x) => x[0] === k)[1]})\\b`);
const kindsIn = (s) => KIND_WORDS.filter(([k]) => kindRe(k).test(s)).map(([k]) => k);
const GOAL_WORDS = [['weight', /\b(lose|losing|drop|cut|burn(?:s|ing)?)\b.{0,16}\b(weight|fat|calories|pounds)\b|\bfat burn|\bsweat/], ['boxing', /\bbetter at boxing|boxing skills?|technique\b/], ['muscle', /\b(muscles?|bulk|tone|toned)\b/], ['strength', /\b(strength|stronger|strong)\b/], ['endurance', /\b(endurance|stamina|gas tank)\b/], ['general', /\b(general fitness|stay fit|get in shape|get fit)\b/]];
const AREAS = [['arm-left', /\bleft (?:arm|elbow|hand|fist|bicep|tricep|forearm)\b/], ['arm-right', /\bright (?:arm|elbow|hand|fist|bicep|tricep|forearm)\b/], ['shoulder', /\bshoulders?\b/], ['wrist', /\bwrists?\b/], ['back', /\b(?:back|spine)\b/], ['knee', /\bknees?\b/], ['ankle', /\b(?:ankles?|foot|feet|heels?|shins?)\b/]];
const SORE = /\b(sore|hurts?|hurting|aches?|aching|achy|pain|painful|bad|injur\w*|tender|stiff|tweaked|strained|sprained|easy on|careful with|messed up|recovering)\b/;
const NEG = /\b(no|not|don'?t|do not|without|skip|skipping|remove|take out|leave out|drop|minus|hate|avoid|never|get rid of|cut out|zero|can'?t do)\b/;
const EMERGENCY = /\b(chest (?:pain|hurts?|tight\w*)|pain in my chest|can'?t breathe|(?:passed|passing) out|faint(?:ed|ing)?|dizzy|heart (?:pain|hurts))\b/;
const EXERCISE_STEMS = [['push-up', /push ?-?ups?/], ['squat', /squats?/], ['lunge', /lunges?/], ['plank', /planks?/], ['burpee', /burpees?/], ['jumping jack', /jumping jacks?/], ['crunch', /crunches|crunch/], ['mountain climber', /mountain climbers?/], ['high knee', /high knees?/], ['dips', /dips/], ['jump rope', /jump ?-?rope|skipping rope/], ['leg raise', /leg raises?/], ['bridge', /bridges?/], ['sprawl', /sprawls?/], ['russian twist', /russian twists?/], ['wall sit', /wall sits?/], ['bear crawl', /bear crawls?/]];
const allNames = () => [...new Set(Object.entries(EXERCISES).flatMap(([cat, l]) => (['footdrill', 'lightshadow'].includes(cat) ? [] : l.map((e) => e.name))))];
const flat = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// Exercises named in the text. Returns { names, rest }: the text without them, so "leg raises" isn't read as "legs".
function findExercises(s) {
  let rest = s; const names = new Set(); const labels = [];
  allNames().sort((a, b) => b.length - a.length).forEach((n) => {
    const f = flat(n); if (f.split(' ').length < 2 && f.length < 6) return;
    const re = new RegExp(`\\b${f.replace(/ /g, '[ -]')}\\b`);
    if (re.test(rest)) { names.add(n); labels.push(n.toLowerCase()); rest = rest.replace(re, ' '); }
  });
  EXERCISE_STEMS.forEach(([stem, re]) => {
    const r = new RegExp(`\\b(?:${re.source})\\b`);
    if (!r.test(rest)) return;
    allNames().filter((n) => flat(n).includes(flat(stem).replace(/s$/, ''))).forEach((n) => names.add(n));
    labels.push(rest.match(r)[0].trim()); rest = rest.replace(r, ' ');
  });
  return { names: [...names], labels, rest };
}

const secs = (n, unit) => (/^s/.test(unit) ? +n : Math.round(n * 60));
const len = (s) => (s % 60 ? (s > 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s} second`) : `${s / 60} minute`);
const list = (a) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}` : a[0] || '');
const blockName = (k) => BLOCK_KINDS[k].name.replace(/^(?!EMOM|AMRAP)./, (c) => c.toLowerCase());
export const describeDraft = (d) => `${total(d.blocks)} minutes: ${d.blocks.map((b) => `${blockName(b.k)} ${b.min}`).join(', ')}`;

// text -> { draft, say, action, saveAs, combos }. draft is the changed (or new) workout; action is 'start' or 'save' when asked for.
export function understand(text, current, defaults = {}) {
  const raw = normalize(text);
  if (EMERGENCY.test(raw)) return { draft: current, stop: true, say: 'Stop and don’t train right now. If you have chest pain, trouble breathing, or feel faint, call emergency services.' };

  const out = { draft: null, action: null, saveAs: null, settings: null, combos: [] };
  const did = []; const notes = [];
  let s = raw;
  const cutOut = (re, fn) => { const m = s.match(re); if (!m) return null; s = s.replace(m[0], ' , '); fn?.(...m); return m; };

  // ----- name / save / start -----
  cutOut(/\b(?:save (?:it |this |that )?as|call (?:it|this)|name (?:it|this)) ([\w' -]{2,30}?)(?= and |[,.;]| $)/, (_, n) => { out.saveAs = n.trim().replace(/^./, (c) => c.toUpperCase()); out.action = 'save'; });
  if (cutOut(/\bsave (?:it|this|that|my workout|the workout)\b/)) out.action = 'save';
  if (cutOut(/\b(?:let'?s go|start (?:it|now|this|the workout|my workout|workout)|begin|i'?m ready)\b/) || /^ (?:start|go) $/.test(s)) { out.action = 'start'; if (/^ (?:start|go) $/.test(s)) s = ' '; }

  const aboutThis = /\b(it|this|that|more|less|longer|shorter|harder|easier|instead|swap|replace|add|also|change|remove|move|put)\b/.test(s);
  const wantsNew = /\b(new|another|different|build|create|give me|make me|i want an?|i need an?|start over)\b/.test(s);
  const fresh = !current || (wantsNew && !aboutThis) || /\b(start over|from scratch)\b/.test(s);
  const base = fresh ? { blocks: null, name: '', config: { ...BASE_CONFIG, ...defaults } } : current;
  const cfg = { ...base.config };
  let blocks = base.blocks?.map((b) => ({ ...b }));

  // ----- combos: "add combo 1-2-3" -----
  for (let guard = 0; guard < 5; guard++) {
    const m = cutOut(/\b(?:[1-6]b?)(?:(?:[ ,-]+(?:then )?)(?:[1-6]b?|slip|roll|duck|block|pull|body)\b){1,7}/, (hit) => {
      const c = parseCombo(hit.replace(/then|,/g, ' '));
      if (c) out.combos.push(c.map((x) => (x.type === 'p' ? `${x.n}${x.body ? 'b' : ''}` : x.key)).join('-'));
    });
    if (!m) break;
  }
  if (out.combos.length) { did.push(`added the combo ${list(out.combos)}`); s = s.replace(kindRe('boxing'), ' '); }

  // ----- round and rest lengths, before the total time -----
  const T = '(\\d+(?:\\.\\d+)?) ?(sec|second|min|minute)s?';
  if (cutOut(/\b(?:no|without|skip|remove|turn off)(?: the)? (?:water|water breaks?)\b/)) { cfg.water = false; did.push('no water breaks'); }
  else cutOut(/\bwater(?: breaks?)? every (\d+)(?: rounds?)?\b/, (_, n) => { cfg.water = true; cfg.waterEvery = Math.max(1, +n); did.push(`water every ${n} rounds`); });
  const setRest = (n, u) => { cfg.restSec = Math.max(10, Math.min(300, secs(n, u))); cfg.workRest = Math.min(60, cfg.restSec); did.push(`${len(cfg.restSec)} rests`); };
  const setRound = (n, u) => { cfg.roundSec = Math.max(30, Math.min(600, secs(n, u))); did.push(`${len(cfg.roundSec)} rounds`); };
  cutOut(new RegExp(`\\b${T} (?:of )?(?:active |full )?(?:rests?|breaks?)\\b(?! focus)`), (_, n, u) => setRest(n, u))
    || cutOut(new RegExp(`\\b(?:rests?|breaks?)(?: (?:for|of|is|to|time|between rounds))* ${T}\\b`), (_, n, u) => setRest(n, u));
  let nRounds = 0;
  cutOut(new RegExp(`\\b(\\d+) ?(?:x|rounds? of|times) ?${T}\\b`), (_, c, n, u) => { nRounds = +c; setRound(n, u); })
    || cutOut(new RegExp(`\\b(\\d+) ${T} rounds?\\b`), (_, c, n, u) => { nRounds = +c; setRound(n, u); });
  if (!nRounds) {
    cutOut(new RegExp(`\\b${T} rounds?\\b`), (_, n, u) => setRound(n, u)) || cutOut(new RegExp(`\\brounds? (?:of|to|for|at|lasting)? ?${T}\\b`), (_, n, u) => setRound(n, u));
    cutOut(/\b(\d+) (?:\w+ )?rounds?\b/, (_, c) => { nRounds = +c; });
  }
  if (cutOut(/\bfull rests?\b|\breal rests?\b|\bjust rest\b/)) { cfg.restType = 'full'; did.push('full rests'); }
  else if (cutOut(/\b(?:no|without) active rests?\b/)) { cfg.restType = 'full'; did.push('full rests'); }
  else if (cutOut(/\bactive rests?\b/)) { cfg.restType = 'active'; did.push('active rests'); }

  // ----- switches -----
  if (cutOut(/\b(?:i'?m )?(?:a )?(?:southpaw|left[ -]handed|lefty)\b/)) { out.settings = { stance: 'southpaw' }; did.push('southpaw stance'); } else if (cutOut(/\borthodox\b/)) { out.settings = { stance: 'orthodox' }; did.push('orthodox stance'); }
  if (/\b(dumb ?bells?|kettle ?bells?|barbell|weights?(?! loss)|bands?|heavy bag|punching bag|pull ?-?up bar|treadmill|bike|rower)\b/.test(s.replace(/\b(lose|losing|drop)\b.{0,8}\bweight\b/, ''))) notes.push('Everything here is no-equipment for now.');
  if (cutOut(/\b(?:quiet(?:ly)?|(?:no|without|don'?t want(?: any)?|not?) (?:jumping|jumps?|noise)|no loud\w*|low impact|apartment|neighbou?rs?|baby(?:'s)? (?:is )?(?:asleep|sleeping))\b/)) { cfg.quiet = true; did.push('no jumping'); while (cutOut(/\b(?:quiet|apartment|jumping(?! jack)|jumps?|low impact)\b/)); }
  if (cutOut(/\b(?:small|tiny|little|tight|not much|no) (?:space|room|apartment|area)\b|\b(?:hotel|bedroom)(?: room)?\b/)) { cfg.small = true; did.push('small space'); }
  if (cutOut(/\bsame combo\b[\w ]{0,14}(?:round)?/)) { cfg.comboMode = 'one'; did.push('one combo per round'); }
  else if (cutOut(/\b(?:mixed|different|random|mix up(?: the)?|switch up(?: the)?) combos?\b/)) { cfg.comboMode = 'mix'; did.push('mixed combos'); }
  else if (cutOut(/\b(?:only )?my (?:own )?combos\b/)) { cfg.comboMode = 'mine'; did.push('your own combos'); }
  if (cutOut(/\b(?:short|simple|basic) combos?\b/)) { cfg.comboLen = 'short'; did.push('short combos'); } else if (cutOut(/\b(?:long|longer) combos?\b/)) { cfg.comboLen = 'long'; did.push('longer combos'); }
  if (cutOut(/\b(?:beginners?|newbie|i'?m new|never (?:boxed|trained|worked out)|first time|out of shape|just starting)\b/)) { cfg.level = 'beginner'; did.push('beginner level'); }
  else if (cutOut(/\bintermediate\b/)) { cfg.level = 'intermediate'; did.push('intermediate level'); }
  else if (cutOut(/\b(?:advanced|expert|pro level)\b/)) { cfg.level = 'advanced'; did.push('advanced level'); }
  if (cutOut(/\b(?:harder|tougher|more intense|too easy|kill me|push me)\b/)) { cfg.adjust = Math.min(2, (cfg.adjust || 0) + 1); did.push('a bit harder'); }
  else if (cutOut(/\b(?:easier|less intense|too hard|take it easy|light(?:er)?|gentle|chill|easy day|easy workout)\b/)) { cfg.adjust = Math.max(-2, (cfg.adjust || 0) - 1); did.push('a bit easier'); }
  if (cutOut(/\b(?:steady|same pace)\b/)) { cfg.ramp = 'steady'; did.push('a steady pace'); } else if (cutOut(/\bintervals?\b/)) { cfg.ramp = 'intervals'; did.push('easy and hard rounds taking turns'); }

  // ----- minutes for one block: "10 minutes of core", "core for 10 minutes" -----
  const kindMin = {}; let plusMin = false;
  const any = KIND_WORDS.map((x) => x[1]).join('|');
  const claim = (m, phrase) => { const k = kindsIn(` ${phrase} `)[0]; if (k) kindMin[k] = Math.max(BLOCK_KINDS[k].least, Math.min(90, Math.round(m))); };
  const isWhole = /\bworkouts?|session|training\b/;
  for (let guard = 0; guard < 8; guard++) {
    const m = s.match(new RegExp(`\\b(\\d+) ?min\\w*(?: more)? of (?:the |some |my )?(${any})\\b(?! workout| session)`)) || s.match(new RegExp(`\\b(${any})(?: rounds)? (?:for|to) (\\d+) ?min\\w*`)) || s.match(new RegExp(`\\b(?:add|do|then|and|with|plus) (?:an? )?(\\d+) ?min\\w* (${any})\\b(?! workout| session)`));
    if (!m || isWhole.test(m[0])) break;
    if (/^\d/.test(m[1])) claim(+m[1], m[2]); else claim(+m[2], m[1]);
    if (/^add\b|\bmore\b/.test(m[0]) || new RegExp(`\\b(?:add|another|extra) $`).test(s.slice(0, m.index))) plusMin = true;
    s = s.replace(m[0], ' , ');
  }

  // ----- total time -----
  let minutes = 0; let change = 0;
  cutOut(/\b(\d+) ?min\w* (longer|shorter|more|less)\b/, (_, n, w) => { change = /longer|more/.test(w) ? +n : -n; })
    || cutOut(/\b(?:cut|take|knock) (?:off )?(\d+) ?min\w*/, (_, n) => { change = -n; })
    || cutOut(/\b(?:add|extra) (\d+) ?min\w*/, (_, n) => { change = +n; })
    || cutOut(/\b(\d+) ?min\w*/, (_, n) => { minutes = +n; });
  if (!change && !minutes) { if (cutOut(/\blonger\b/)) change = 10; else if (cutOut(/\b(?:shorter|quicker|quick|short)\b/)) { if (fresh) minutes = 15; else change = -10; } }

  // ----- the rest, clause by clause -----
  const add = new Set(Object.keys(kindMin)); const drop = new Set(); const only = /\b(only|just|nothing but)\b/.test(s);
  const never = []; const always = []; const easy = new Set(cfg.easyExtra || []); const more = new Set(); const less = new Set();
  let first = null; let lastNeg = false;
  const goal = GOAL_WORDS.find(([, re]) => re.test(s))?.[0];
  const swap = s.match(/\b(?:swap|replace|switch|trade)(?: out)?(?: the)? (.+?) (?:for|with|to) (.+?)(?=[,.;]| $)/);
  if (swap) { kindsIn(` ${swap[1]} `).forEach((k) => drop.add(k)); kindsIn(` ${swap[2]} `).forEach((k) => add.add(k)); s = s.replace(swap[0], ' '); }
  const instead = s.match(/(.+?) instead of (.+?)(?=[,.;]| $)/);
  if (instead) { kindsIn(` ${instead[1]} `).forEach((k) => add.add(k)); kindsIn(` ${instead[2]} `).forEach((k) => drop.add(k)); s = s.replace(instead[0], ' '); }
  s.split(/[,;.]|\bbut\b|\band\b|\bwith\b|\bthen\b|\bplus\b|\bbecause\b/).forEach((c0) => {
    let c = ` ${c0.trim()} `; if (!c.trim()) return;
    const sore = SORE.test(c);
    const areas = AREAS.filter(([, re]) => re.test(c)).map(([id]) => id);
    if (sore || /\btired\b/.test(c)) {
      const got = [...areas]; let hit = got.length > 0;
      if (/\b(?:left|right) shoulder\b/.test(c)) got.push(/left shoulder/.test(c) ? 'arm-left' : 'arm-right');
      if (/\b(?:left|right) wrist\b/.test(c)) got.push(/left wrist/.test(c) ? 'arm-left' : 'arm-right');
      if (!got.some((a) => a.startsWith('arm')) && /\b(?:arms?|elbows?|hands?)\b/.test(c)) { got.push('shoulder', 'wrist'); notes.push('Tell me left or right arm and I’ll change the punches too.'); hit = true; }
      got.forEach((a) => easy.add(a));
      if (hit) did.push(`going easy on your ${list([...new Set(got.map((a) => EASY_AREAS.find((x) => x.id === a).short.toLowerCase()))])}`);
      // sore muscles: leave that block and those exercises out
      ['legs', 'core', 'upper'].filter((k) => !areas.length && kindRe(k).test(c) && !(k === 'upper' && got.length)).forEach((k) => { drop.add(k); cfg.skip = [...new Set([...(cfg.skip || []), k])]; hit = true; });
      if (hit) { lastNeg = false; return; }
    }
    const neg = NEG.test(c);
    const ex = findExercises(c);
    if (ex.names.length) {
      const bare = !ex.rest.replace(/\b(any|the|or|some|do|to|my|please)\b/g, '').trim();
      if (neg || (lastNeg && bare)) { never.push(...ex.names); did.push(`no ${list(ex.labels)}`); lastNeg = true; } else { always.push(...ex.names.slice(0, 3)); did.push(`${list(ex.labels)} included`); lastNeg = false; }
      c = ex.rest;
    } else lastNeg = neg;
    const kinds = kindsIn(c);
    if (/\b(first|start with|begin with)\b/.test(c) && kinds.length) first = kinds[0];
    kinds.forEach((k) => {
      if (neg) { drop.add(k); return; }
      if (/\bmore\b/.test(c)) more.add(k); else if (/\bless\b/.test(c)) less.add(k);
      add.add(k);
    });
  });
  if (easy.size) { cfg.easyExtra = [...easy]; notes.push('Stop if anything hurts.'); }
  if (never.length) cfg.never = [...new Set([...(cfg.never || []), ...never])];
  if (always.length) cfg.always = [...new Set([...(cfg.always || []), ...always])];
  drop.forEach((k) => { if (!less.has(k)) add.delete(k); });

  // "20 minutes of cardio" on its own is the whole workout, not a block on top of a warm-up
  if (fresh && !minutes && !nRounds && add.size === 1 && Object.keys(kindMin).length === 1) { minutes = Object.values(kindMin)[0]; Object.keys(kindMin).forEach((k) => delete kindMin[k]); }

  const asked = fresh ? (add.size || goal || minutes || nRounds || did.length || out.combos.length || drop.size || /\b(workout|session|train|something|anything|surprise)\b/.test(raw)) : (add.size || drop.size || minutes || change || nRounds || did.length || first || goal);
  if (!asked) {
    if (out.action) return { ...out, draft: current, say: '' };
    return { draft: current, say: 'I didn’t get that. I only do workouts here. Try “30 minutes, no jumping, extra core” or “make it shorter”.' };
  }

  // ----- structure -----
  const boxingMin = () => Math.ceil((nRounds * cfg.roundSec + (nRounds - 1) * cfg.restSec + (cfg.water ? Math.floor((nRounds - 1) / cfg.waterEvery) * cfg.waterSec : 0)) / 60);
  if (nRounds && !kindMin.boxing) {
    nRounds = Math.min(30, nRounds);
    const k = ['boxing', 'footwork', 'defense'].find((x) => add.has(x)) || 'boxing';
    kindMin[k] = Math.max(3, boxingMin()); add.add(k);
  }
  const fixedSum = () => Object.values(kindMin).reduce((t, x) => t + x, 0);
  if (fresh) {
    const mains = [...add].filter((k) => !['warmup', 'cooldown'].includes(k));
    const easyOnly = mains.length === 1 && mains[0] === 'mobility';
    let want = minutes || (fixedSum() ? 0 : clampMin((defaults.totalMin || 30) + change));
    if (!mains.length) {
      blocks = blocksForGoal(goal || defaults.goal || 'general', clampMin(want || 30));
      if (goal) did.unshift({ weight: 'for losing weight', boxing: 'for boxing skill', muscle: 'for building muscle', strength: 'for strength', endurance: 'for endurance', general: 'for general fitness' }[goal]);
      if (goal === 'weight') cfg.ramp = 'intervals';
    } else {
      if (!want) want = fixedSum() + mains.filter((k) => !kindMin[k]).length * 8 + 7;
      const m = Object.fromEntries(mains.map((k) => [k, kindMin[k] || (k === 'boxing' ? 2 : 1)]));
      blocks = blocksFor(m, clampMin(want));
      // blocks with their own minutes keep exactly those; without a total the workout simply gets longer
      if (fixedSum()) {
        blocks = blocks.filter((b) => !mains.includes(b.k));
        const at = blocks.findIndex((b) => b.k === 'cooldown');
        const spare = Math.max(0, clampMin(want) - total(blocks) - fixedSum());
        const free = mains.filter((k) => !kindMin[k]);
        blocks.splice(at, 0, ...mains.map((k) => ({ k, min: kindMin[k] || Math.max(BLOCK_KINDS[k].least, Math.round(spare / free.length)) })));
      }
      if (easyOnly) blocks = blocks.filter((b) => b.k !== 'warmup').map((b) => (b.k === 'mobility' ? { ...b, min: b.min + 2 } : b));
    }
    if (kindMin.warmup || kindMin.cooldown) blocks = blocks.map((b) => (kindMin[b.k] ? { ...b, min: kindMin[b.k] } : b));
  } else {
    const before = total(blocks);
    let target = before;
    if (only && add.size) blocks = blocks.filter((b) => add.has(b.k) || BLOCK_KINDS[b.k].easy);
    [...drop].forEach((k) => { if (blocks.some((b) => b.k === k)) { blocks = blocks.filter((b) => b.k !== k); did.push(`took out ${blockName(k)}`); } });
    if (!blocks.length && !add.size) return { draft: current, say: 'That would leave nothing to do. Tell me what to put in instead.' };
    let resized = false;
    [...add].forEach((k) => {
      const i = blocks.findIndex((b) => b.k === k);
      const min = kindMin[k];
      if (i >= 0) {
        if (min && plusMin) { target += min; blocks[i].min += min; did.push(`${min} more minutes of ${blockName(k)}`); resized = true; }
        else if (min) { target += min - blocks[i].min; blocks[i].min = min; did.push(`${blockName(k)} is now ${min} minutes`); resized = true; }
        else if (more.has(k)) { blocks[i].min += 5; target += 0; did.push(`more ${blockName(k)}`); }
        else if (less.has(k)) { blocks[i].min = Math.max(BLOCK_KINDS[k].least, blocks[i].min - 5); did.push(`less ${blockName(k)}`); }
        return;
      }
      const nb = { k, min: min || Math.min(BLOCK_KINDS[k].min, 10) };
      const cool = blocks.findIndex((b) => b.k === 'cooldown');
      if (k === 'warmup') blocks.splice(blocks[0]?.k === 'mobility' ? 1 : 0, 0, nb); else if (k === 'mobility') blocks.unshift(nb);
      else if (cool >= 0) blocks.splice(cool, 0, nb); else blocks.push(nb);
      if (min) { target += min; resized = true; }
      did.push(`added ${blockName(k)}`);
    });
    if (first) { const i = blocks.findIndex((b) => b.k === first); if (i > 0) { const [b] = blocks.splice(i, 1); const at = blocks.findIndex((x) => !BLOCK_KINDS[x.k].easy); blocks.splice(at < 0 ? 0 : at, 0, b); did.push(`${blockName(first)} first`); } }
    if (goal && !add.size && !drop.size) { blocks = blocksForGoal(goal, target); did.push('rebuilt it for that goal'); }
    if (minutes) target = clampMin(minutes); else if (change) target = clampMin(before + change);
    else if (resized && !fixedSum()) target = before;
    if (target !== before || !resized) blocks = scaleBlocks(blocks, clampMin(target));
  }
  if (fresh) {
    blocks = blocks.filter((b) => !drop.has(b.k));
    if (drop.size) did.push(`no ${list([...drop].map(blockName))}`);
    if (!blocks.length) return { draft: current, say: 'That would leave nothing to do. Tell me what to put in instead.' };
    if (minutes && total(blocks) !== clampMin(minutes) && !Object.keys(kindMin).length) blocks = scaleBlocks(blocks, clampMin(minutes));
  }
  cfg.totalMin = total(blocks);
  out.draft = { ...base, name: out.saveAs || base.name || '', blocks, config: cfg };
  if (nRounds) did.push(`${nRounds} rounds`);
  const what = [...new Set(did.filter(Boolean))];
  const head = fresh ? 'Here’s your workout' : 'Done';
  out.say = `${head}${what.length ? `: ${what.join(', ')}` : ''}. ${describeDraft(out.draft)}.${notes.length ? ` ${[...new Set(notes)].join(' ')}` : ''}`;
  return out;
}

// Short examples for the chat, all of them things understand() handles.
export const ASK_EXAMPLES = ['30 minutes, no jumping, my legs are sore', '10 rounds of 2 minutes with 30 second rests', 'Boxing and core, 45 minutes', '20 minute full body for beginners'];
export const CHANGE_EXAMPLES = ['Make it shorter', 'Add 5 minutes of core', 'No burpees', 'Harder', 'My left arm hurts'];

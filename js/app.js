// Corner — boxing coach PWA. UI layer.
import { CATEGORIES, CATEGORY_BY_ID, PRESETS, INTENSITIES, LEVELS, ROUND_END_LINES, GEAR, EASY_AREAS, STRUCTURED_PRESETS } from './data.js';
import { buildStructured, daySeed, presetConfig, presetById, planBlocks } from './structure.js';
import { createWorkouts, syncMine } from './workouts.js';
import { generateWorkout, itemTokens, parseComboList, setCallStyle } from './generator.js';
import { clipKeys, clipsReady, saveClip, deleteClip, canChain, loadYT, setLinkLookup } from './clips.js';
import { VIDEOS, videoFor, keyFor, parseVideoLink, fromStored, mountClip, watchUrl, searchUrl, tiktokSearchUrl } from './videos.js';
import { COURSE, buildLesson, lessonSeconds, lessonText } from './course.js';
import { Engine } from './engine.js';
import { Sound, Voice, WakeLock } from './audio.js';
import { store, computeStats, DEFAULT_SETTINGS, startOfWeek, isNewHere } from './storage.js';
import { WEEK_PLAN, ROUTINES, buildRoutine, planMinutes, routineSeconds } from './plan.js';

// ---------- helpers ----------
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const mmss = (sec) => {
  const s = Math.max(0, Math.ceil(sec - 0.0001));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const fmtLen = (sec) => (sec % 60 === 0 ? `${sec / 60}:00` : sec < 60 ? `${sec}s` : mmss(sec));
const fmtMin = (sec) => {
  const m = Math.round(sec / 60);
  if (m < 60) return { v: m, u: 'min' };
  return { v: `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`, u: '' };
};
const catName = (id) => (id === 'warmup' ? 'Warm-up' : id === 'cooldown' ? 'Cool-down' : id === 'lesson' ? 'Lesson' : CATEGORY_BY_ID[id]?.short || id);
const relDay = (ts) => {
  const d = new Date(ts); const t = new Date();
  const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(t) - day(d)) / 86400000);
  const time = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  if (diff === 0) return `Today · ${time}`;
  if (diff === 1) return `Yesterday · ${time}`;
  if (diff < 7) return `${d.toLocaleDateString(undefined, { weekday: 'long' })} · ${time}`;
  return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
};
const icon = {
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="4" width="5" height="16" rx="1.5"/><rect x="14" y="4" width="5" height="16" rx="1.5"/></svg>',
  skip: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 5.5v13a1 1 0 0 0 1.6.8l8.4-6.5a1 1 0 0 0 0-1.6L5.6 4.7A1 1 0 0 0 4 5.5z"/><rect x="16" y="4" width="4" height="16" rx="1.5"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  vol: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
  mute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="m16 9 6 6M22 9l-6 6"/></svg>',
  swap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h14l-4-4M20 16H6l4 4"/></svg>',
  mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
};

// ---------- state ----------
const firstVisit = isNewHere();
syncMine();
const sound = new Sound();
const voice = new Voice();
const wake = new WakeLock();
const state = {
  settings: store.getSettings(),
  config: store.getConfig(),
  preview: null,
  live: null,
  editor: null, // the workout being built
};
// Sore areas used to be saved inside the Jordi preset. They are one app-wide setting now.
if (!store.hasSetting('easy') && store.getPreset('jordi').easy?.length) saveSettings({ easy: store.getPreset('jordi').easy });
function applySettings() {
  const s = state.settings;
  voice.enabled = s.voice;
  voice.volume = s.voiceVolume;
  voice.rate = s.voiceRate;
  voice.voiceURI = s.voiceURI;
  sound.setVolume(s.soundVolume);
  setCallStyle(s.callStyle);
}
applySettings();
function saveSettings(patch) {
  state.settings = { ...state.settings, ...patch };
  store.saveSettings(state.settings);
  applySettings();
}

function toast(msg, ms = 2200) {
  $('.toast')?.remove();
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg; t.setAttribute('role', 'status');
  document.body.appendChild(t);
  setTimeout(() => t.remove(), ms);
}

function sheet(html, onMount) {
  const bd = document.createElement('div');
  bd.className = 'sheet-backdrop';
  bd.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div>`;
  const close = () => bd.remove();
  bd.addEventListener('click', (e) => { if (e.target === bd) close(); });
  document.body.appendChild(bd);
  onMount?.(bd, close);
  return close;
}

function setRangeFill(input) {
  const p = ((input.value - input.min) / (input.max - input.min)) * 100;
  input.style.setProperty('--p', `${p}%`);
}

// ---------- routing ----------
const views = { home: renderHome, train: renderTrain, build: (v) => workouts.renderBuild(v), mix: renderMix, technique: renderTechnique, history: renderHistory, settings: renderSettings };
function route() {
  const name = (location.hash || '#home').slice(1).split('?')[0];
  if (name !== 'technique') { tq.stopClip?.(); tq.stopClip = null; }
  const fn = views[name] || renderHome;
  $$('.tabbar a').forEach((a) => a.classList.toggle('active', a.dataset.tab === (['build', 'mix'].includes(name) ? 'train' : views[name] ? name : 'home')));
  const v = $('#view');
  v.style.animation = 'none'; void v.offsetWidth; v.style.animation = '';
  fn(v);
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);
function go(name) { if (location.hash === `#${name}`) route(); else location.hash = name; }

function configSummary(c) {
  return `${c.totalMin} min · ${cap(c.intensity)} · ${c.categories.map(catName).join(', ')}`;
}

// ---------- HOME ----------
function statTiles(st) {
  const wk = fmtMin(st.weekSec);
  return `<div class="stats">
    <div class="stat"><b>${wk.v}<small>${wk.u}</small></b><span>This week</span></div>
    <div class="stat accent"><b>${st.daysThisWeek}<small>/${st.goal}</small></b><span>Days goal</span></div>
    <div class="stat"><b>${st.total}</b><span>Workouts</span></div>
  </div>`;
}
function goalLine(st) {
  const left = st.goal - st.daysThisWeek;
  const run = st.weekStreak > 1 ? ` ${st.weekStreak} weeks in a row.` : '';
  if (left <= 0) return `Weekly goal done: ${st.daysThisWeek} of ${st.goal} days.${run}`;
  return `${left} more day${left === 1 ? '' : 's'} to reach your goal of ${st.goal}. Any days count.${run}`;
}
const GOALS = [2, 3, 4, 5, 6, 7];
function openGoalSheet(done) {
  sheet(`<h2>Weekly goal</h2><p class="muted" style="margin:0 0 14px">How many days a week do you want to train? Any days count, so a rest day never sets you back.</p>
    <div class="chips">${GOALS.map((x) => `<button class="chip" data-v="${x}" aria-pressed="${state.settings.weekGoal === x}">${x} days</button>`).join('')}</div>`, (bd, close) => {
    $$('[data-v]', bd).forEach((b) => b.onclick = () => { saveSettings({ weekGoal: +b.dataset.v }); close(); done(); });
  });
}
function weekChart(st) {
  const max = Math.max(30, ...st.week.map((d) => d.min));
  return `<div class="weekchart" role="img" aria-label="Minutes trained each day this week">${st.week.map((d) => `
    <div class="col ${d.today ? 'today' : ''}"><div class="bar ${d.min ? 'on' : ''}" style="height:${Math.max(6, (d.min / max) * 92)}%">${d.min ? `<em>${d.min}</em>` : ''}</div><span class="lbl">${d.label}</span></div>`).join('')}
  </div>`;
}
function histItem(w) {
  const m = Math.round(w.durationSec / 60);
  return `<button class="hist-item" data-id="${esc(w.id)}">
    <div class="top"><span class="when">${esc(relDay(w.date))}</span><span class="dur">${m} min</span></div>
    <div class="meta">${w.title ? `${esc(w.title)} · ` : ''}${w.roundsCompleted}/${w.totalRounds} ${w.routine ? 'blocks' : 'rounds'}${w.score ? ` · ${w.score} circuits` : ''}${w.effort != null ? ` · Effort ${w.effort}/10` : ''} · ${cap(w.intensity)} · ${cap(w.level)}</div>
    <div class="tags">${w.categories.map((c) => `<span class="tag">${esc(catName(c))}</span>`).join('')}<span class="tag int-${esc(w.intensity)}">${cap(w.intensity)}</span>${w.completed ? '' : '<span class="tag partial">Ended early</span>'}</div>
    ${w.notes ? `<div class="note">${esc(w.notes)}</div>` : ''}
  </button>`;
}

function renderHome(v) {
  const hist = store.getHistory();
  const st = computeStats(hist, state.settings.weekGoal);
  const h = new Date().getHours();
  const greet = h < 5 ? 'Late session' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  const c = state.config;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  v.innerHTML = `
    <div class="page-head"><div class="brand"><i></i>CORNER</div><span class="eyebrow">${new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</span></div>
    ${presetHero(homeId(), greet)}
    <div class="section">${workouts.askBar()}</div>
    ${weekPlanSection(hist)}
    <div class="section">${statTiles(st)}</div>
    <div class="section card"><h2 style="display:flex;justify-content:space-between">This week <small class="muted" style="font-family:var(--font);text-transform:none;letter-spacing:0;font-size:13px">${st.weekCount} session${st.weekCount === 1 ? '' : 's'}</small></h2>${weekChart(st)}
      <div class="goal-row"><span>${goalLine(st)}</span><button class="btn btn-sm" id="goal">Change goal</button></div></div>
    ${courseSection()}
    <div class="section"><h2>Guided stretch <small>Timed, voice-led</small></h2>
      <div class="presets">${Object.values(ROUTINES).map((r) => `<button class="preset routine" data-routine="${r.id}"><b>${esc(r.name)}</b><span>${Math.round(routineSeconds(r) / 60)} min · ${esc(r.short)}</span></button>`).join('')}</div>
    </div>
    <div class="section"><a class="btn btn-block" href="#train">All workouts and the builder</a></div>
    ${hist[0] ? `<div class="section"><h2>Last workout <a class="link" href="#history">See all</a></h2>${histItem(hist[0])}</div>` : ''}
    ${isIOS && !standalone ? `<div class="section card"><h3>Install on your iPhone</h3><p class="muted" style="margin:6px 0 0">Tap the <b>Share</b> button in Safari, then <b>Add to Home Screen</b>. Corner opens full screen and works offline.</p></div>` : ''}
  `;
  bindPresetHero(homeId(), v);
  workouts.bindAsk(v);
  bindCourse(v);
  $('#goal').onclick = () => openGoalSheet(() => { const y = window.scrollY; renderHome(v); window.scrollTo(0, y); });
  $$('.hist-item', v).forEach((b) => b.onclick = () => openWorkoutSheet(b.dataset.id));
  $$('[data-routine]', v).forEach((b) => b.onclick = () => openRoutine(b.dataset.routine));
  $$('[data-plan]', v).forEach((b) => b.onclick = () => openPlanDay(b.dataset.plan));
}

// ---------- STRUCTURED PRESETS ----------
// The workout on Home: Jordi unless the person picked another one.
const homeId = () => (presetById(state.settings.homePreset) ? state.settings.homePreset : 'jordi');
// Stance is one setting for the whole app (older saves kept it inside the preset).
const stance = () => state.settings.stance || store.getPreset('jordi').stance || 'orthodox';
const getPresetCfg = (id) => {
  const c = presetConfig(id, store.getPreset(id));
  return { ...c, stance: stance(), easy: [...new Set([...state.settings.easy, ...(c.easyExtra || [])])] };
};
const easyNotes = (easy) => EASY_AREAS.filter((a) => easy.includes(a.id)).map((a) => a.note).join(' ');
// Time chips: the preset's own, or the usual ones plus whatever it is set to.
const minuteChips = (P, cur) => [...new Set([...(P.minutes || [20, 30, 45, 60]), cur])].sort((a, b) => a - b);
// What a workout is made of, in one line.
function heroSummary(P, c) {
  const plan = planBlocks(P, c);
  if (P.id === 'jordi') return `${c.totalMin} min · ${plan.rounds} shadowboxing rounds with active rests, plus mobility, warm-up and cooldown`;
  return `${c.totalMin} min · ${plan.blocks.map((b) => `${b.title} ${Math.round(plan.secs[b.id] / 60)}`).join(', ')}`;
}
const TUNE = { '-2': 'Easier', '-1': 'A bit easier', 0: 'Normal', 1: 'A bit harder', 2: 'Harder' };
const buildPreset = (id, seed = daySeed(store.getRecent())) => buildStructured(id, getPresetCfg(id), state.settings, store.getRecent(), seed);
// Only what was changed is kept, so later improvements to a preset still reach everyone.
const savePresetPatch = (id, patch) => store.savePreset(id, { ...store.getPreset(id), ...patch });
// Turn a sore area on or off. It counts for every workout, so it lives in settings.
function setSore(id, area) {
  const on = !getPresetCfg(id).easy.includes(area);
  const c = getPresetCfg(id);
  if (!on && c.easyExtra?.includes(area)) savePresetPatch(id, { easyExtra: c.easyExtra.filter((x) => x !== area) });
  saveSettings({ easy: on ? [...state.settings.easy, area] : state.settings.easy.filter((x) => x !== area) });
}
const flip = (list, x) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

function presetHero(id, greet) {
  const P = presetById(id); const c = getPresetCfg(id);
  const chip = (attr, on, label) => `<button class="chip" ${attr} aria-pressed="${on}">${esc(label)}</button>`;
  return `<div class="hero" id="hero">
      <div class="eyebrow">${esc(greet)}</div>
      <h1><span class="red">${esc(P.name)}</span></h1>
      <div class="summary">${esc(heroSummary(P, c))}</div>
      <div class="chips" id="h-min">${minuteChips(P, c.totalMin).map((m) => chip(`data-min="${m}"`, c.totalMin === m, `${m} min`)).join('')}</div>
      <div class="chips" id="h-tog">
        ${EASY_AREAS.filter((a) => P.toggles.includes(a.id) || c.easy.includes(a.id)).map((a) => chip(`data-easy="${a.id}"`, c.easy.includes(a.id), a.name)).join('')}
        <button class="chip" data-sore>Something sore?</button>
        ${chip('data-quiet', state.settings.quiet, 'Quiet, no jumping')}
        ${GEAR.map((g) => chip(`data-gear="${g.id}"`, c.gear.includes(g.id), g.name)).join('')}
      </div>
      ${c.easy.length ? `<div class="hint">${esc(easyNotes(c.easy))} Stop if anything hurts.</div>` : ''}
      ${state.settings.adjust ? `<div class="hint">${TUNE[state.settings.adjust]} than normal, from your last ratings.</div>` : ''}
      <button class="btn btn-primary btn-block btn-lg" id="h-start">${icon.play} Start workout</button>
      <div class="hero-links"><button class="btn btn-sm" id="h-see">See workout</button><button class="btn btn-sm" id="h-more">More options</button><button class="btn btn-sm" id="h-edit">Change blocks</button></div>
    </div>`;
}
function bindPresetHero(id, v) {
  const change = (patch) => {
    savePresetPatch(id, patch);
    $('#hero').outerHTML = presetHero(id, $('#hero .eyebrow').textContent);
    bindPresetHero(id, v);
  };
  const c = getPresetCfg(id);
  $$('[data-min]', v).forEach((b) => b.onclick = () => change({ totalMin: +b.dataset.min }));
  $$('[data-easy]', v).forEach((b) => b.onclick = () => { setSore(id, b.dataset.easy); change({}); });
  $('[data-sore]', v).onclick = () => workouts.openEasy(() => change({}));
  $('#h-edit').onclick = () => workouts.edit(id);
  $$('[data-gear]', v).forEach((b) => b.onclick = () => change({ gear: flip(c.gear, b.dataset.gear) }));
  $('[data-quiet]', v).onclick = () => { saveSettings({ quiet: !state.settings.quiet }); change({}); };
  $('#h-start').onclick = () => startWorkout(buildPreset(id));
  $('#h-see').onclick = () => { state.preview = buildPreset(id); go('train'); };
  $('#h-more').onclick = () => openPresetSheet(id, () => change({}));
}

function openPresetSheet(id, done) {
  const c = getPresetCfg(id);
  const opts = (key, list, fmt = (x) => x) => `<div class="chips" data-k="${key}">${list.map((x) => `<button class="chip" data-v="${x}" aria-pressed="${c[key] === x}">${esc(fmt(x))}</button>`).join('')}</div>`;
  sheet(`<h2>${esc(presetById(id).name)} options</h2>
    <p class="muted" style="margin:0">Saved as you change them. The workout always adds up to the time you picked.</p>
    <div class="field"><div class="label">Level</div>${opts('level', LEVELS, cap)}</div>
    <div class="field"><div class="label">Stance</div>${opts('stance', ['orthodox', 'southpaw'], (x) => (x === 'orthodox' ? 'Orthodox (left hand leads)' : 'Southpaw (right hand leads)'))}</div>
    ${planBlocks(presetById(id), c).boxing ? `<div class="field"><div class="label">Round length</div>${opts('roundSec', [60, 120, 180, 240, 300], fmtLen)}</div>
    <div class="field"><div class="label">Rest between rounds</div>${opts('restSec', [30, 45, 60, 90, 120], fmtLen)}</div>
    <div class="field"><div class="label">Type of rest</div>${opts('restType', ['active', 'full', 'mix'], (x) => ({ active: 'Active, keep moving', full: 'Full rest', mix: 'Take turns' }[x]))}</div>
    <div class="field"><div class="label">Combos</div>${opts('comboMode', ['one', 'mix', 'mine'], (x) => ({ one: 'Same combo all round', mix: 'Mixed', mine: 'Only my combos' }[x]))}</div>
    <div class="toggle-row" style="margin-top:14px"><div><div class="t">Water breaks</div><div class="d">1 minute, on top of the rests</div></div><label class="switch"><input type="checkbox" id="p-water" aria-label="Water breaks" ${c.water ? 'checked' : ''}><span></span></label></div>
    <div class="field" id="p-every" ${c.water ? '' : 'hidden'}><div class="label">Water break every</div>${opts('waterEvery', [2, 3, 4, 5], (x) => `${x} rounds`)}</div>
` : ''}
    <button class="btn btn-primary btn-block btn-lg" id="p-done" style="margin-top:20px">Done</button>
    <button class="btn btn-block btn-ghost" id="p-reset" style="margin-top:4px">Back to defaults</button>`, (bd, close) => {
    const save = (patch) => { if (patch.stance) saveSettings({ stance: patch.stance }); savePresetPatch(id, patch); done(); };
    $$('[data-k]', bd).forEach((g) => g.onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return;
      $$('button', g).forEach((x) => x.setAttribute('aria-pressed', x === b));
      save({ [g.dataset.k]: /^\d+$/.test(b.dataset.v) ? +b.dataset.v : b.dataset.v });
    });
    if ($('#p-water', bd)) $('#p-water', bd).onchange = (e) => { $('#p-every', bd).hidden = !e.target.checked; save({ water: e.target.checked }); };
    $('#p-done', bd).onclick = close;
    $('#p-reset', bd).onclick = () => { store.dropPreset(id); done(); close(); toast('Back to defaults'); };
  });
}

// EMOM, AMRAP and Tabata show one row per set, not one per interval.
function formatRow(w, i) {
  const r = w.rounds[i];
  if (w.rounds[i - 1]?.set === r.set) return ''; // one row per set
  const all = w.rounds.filter((x) => x.set === r.set);
  const names = r.moves ? r.moves.map((m) => m.name) : [...new Set(all.map((x) => x.exercises[0].name))];
  const how = { tabata: `${all.length} × ${fmtLen(r.dur)}, taking turns`, emom: 'One move each minute', amrap: 'Loop until time runs out', circuit: `${r.title} · ${all.length} × ${fmtLen(r.dur)}` }[r.fmt];
  const sec = all.reduce((t, x) => t + x.dur + x.restAfter, 0) - all[all.length - 1].restAfter;
  return `<div class="round-row combat"><div class="n">${r.fmt === 'circuit' ? '★' : r.n}</div><div style="min-width:0"><div class="t">${esc(names.join(', '))}</div><div class="s wrap">${how}</div></div><div class="d">${fmtLen(sec)}</div></div>
    ${all[all.length - 1].restAfter ? `<div class="rest-row">Rest ${fmtLen(all[all.length - 1].restAfter)}</div>` : ''}`;
}

function renderStructuredPreview(v) {
  const w = state.preview; const c = w.config;
  const P = presetById(w.preset);
  const badge = (r) => ({ mobility: 'M', warmup: 'W', cooldown: 'C' }[r.category] || '');
  const boxing = w.layout.boxing > 0; const unsaved = w.preset === 'draft';
  v.innerHTML = `
    <div class="page-head"><div><div class="eyebrow">Your workout</div><h1>${esc(w.title)}</h1></div><button class="btn btn-sm" id="edit">Back</button></div>
    <div class="plan-head">
      <div class="stat"><b>${Math.round(w.totalSec / 60)}<small>min</small></b><span>Total</span></div>
      <div class="stat accent"><b>${boxing ? w.layout.boxing : w.roundCount || w.rounds.length}</b><span>${P.formatLabel || (boxing ? 'Rounds' : w.roundCount ? 'Exercises' : 'Parts')}</span></div>
      ${P.formatLabel || boxing ? `<div class="stat"><b>${fmtLen(P.formatLabel ? w.layout.dur : c.roundSec)}</b><span>${!c.restSec ? 'Each' : `Rest ${fmtLen(c.restSec)}`}</span></div>` : `<div class="stat"><b>${w.layout.blocks.length}</b><span>Blocks</span></div>`}
    </div>
    ${`<div class="chips" style="margin-bottom:12px">${minuteChips(P, c.totalMin).map((m) => `<button class="chip" data-pmin="${m}" aria-pressed="${c.totalMin === m}">${m} min</button>`).join('')}
      ${EASY_AREAS.filter((a) => P.toggles.includes(a.id) || c.easy.includes(a.id)).map((a) => `<button class="chip" data-peasy="${a.id}" aria-pressed="${c.easy.includes(a.id)}">${esc(a.name)}</button>`).join('')}
      <button class="chip" data-pquiet aria-pressed="${!!(state.settings.quiet || c.quiet)}">Quiet, no jumping</button></div>
    <div class="hero-links" style="margin:0 0 14px"><button class="btn btn-sm" id="p-talk">Change by talking</button><button class="btn btn-sm" id="p-edit">Change blocks</button>${unsaved ? '<button class="btn btn-sm" id="p-save">Save it</button>' : ''}</div>`}
    <p class="muted" style="margin:0 0 14px;font-size:14px">${P.formatLabel ? esc(P.blurb) : boxing ? { build: 'Starts light and builds.', steady: 'Steady pace all the way.', intervals: 'Easy and hard rounds take turns.' }[c.ramp] : ''} ${c.easy.length ? `${esc(easyNotes(c.easy))} ` : ''}Stop if anything hurts.</p>
    <div class="rounds structured">${w.rounds.map((r, i) => (r.fmt ? formatRow(w, i) : `
      <div class="round-row${r.kind === 'combat' || r.active ? ' has-swap' : ''} ${r.kind}${r.active ? ' active-rest' : ''}"><div class="n">${r.number || badge(r)}</div>
        <div style="min-width:0"><div class="t">${esc(r.kind === 'combat' ? r.focus : r.active ? r.exercises[0].name : r.title)}</div><div class="s${r.kind === 'combat' || r.active ? '' : ' wrap'}">${esc(r.kind === 'combat' ? `${r.title} · ${r.intensity}` : r.active ? `Active rest · ${r.exercises[0].cue}` : r.exercises.map((e) => e.name).join(', '))}</div></div>
        <div class="d">${fmtLen(r.dur)}</div>
        ${r.kind === 'combat' || r.active ? `<button class="swap-btn" data-swap="${i}" aria-label="Swap ${esc(r.kind === 'combat' ? r.focus : r.exercises[0].name)}">${icon.swap}</button>` : ''}</div>
      ${r.restAfter ? `<div class="rest-row">${r.water ? 'Water break' : 'Rest'} ${fmtLen(r.restAfter)}</div>` : ''}`)).join('')}
    </div>
    <div class="sticky-cta actions"><button class="btn btn-lg" id="regen">Shuffle</button><button class="btn btn-primary btn-lg" id="start">${icon.play} Start</button></div>`;
  $('#edit').onclick = () => { state.preview = null; if (unsaved && state.editor) go('build'); else route(); };
  const redo = (patch) => { savePresetPatch(w.preset, patch); state.preview = buildPreset(w.preset); renderStructuredPreview(v); };
  $('#p-edit').onclick = () => { if (unsaved && state.editor) { state.preview = null; go('build'); } else workouts.edit(w.preset); };
  if ($('#p-save')) $('#p-save').onclick = () => { const d = workouts.asDraft(w.preset); const p = workouts.saveWorkout({ ...d, id: state.editor?.id, name: state.editor?.name || workouts.freeName(P.name === 'Your workout' ? 'My workout' : P.name) }); state.editor = null; state.preview = buildPreset(p.id); renderStructuredPreview(v); toast(`${p.name} saved`); };
  workouts.bindTalk($('#p-talk'), () => workouts.asDraft(w.preset), (d) => { state.preview = workouts.tryOut(d); renderStructuredPreview(v); });
  $$('[data-pmin]', v).forEach((b) => b.onclick = () => redo({ totalMin: +b.dataset.pmin }));
  $$('[data-peasy]', v).forEach((b) => b.onclick = () => { setSore(w.preset, b.dataset.peasy); redo({}); });
  $$('[data-pquiet]', v).forEach((b) => b.onclick = () => { const on = state.settings.quiet || c.quiet; if (!on || state.settings.quiet) saveSettings({ quiet: !on }); redo(on && c.quiet ? { quiet: false } : {}); });
  $('#regen').onclick = () => { state.preview = buildPreset(w.preset, (Math.random() * 2 ** 32) >>> 0); renderStructuredPreview(v); toast('New combos and exercises'); };
  $('#start').onclick = () => startWorkout(w);
  $$('[data-swap]', v).forEach((b) => b.onclick = () => { const n = w.swap(+b.dataset.swap); const y = window.scrollY; renderStructuredPreview(v); window.scrollTo(0, y); if (n) toast(`Swapped in ${n}`); });
}

// ---------- BEGINNER COURSE ----------
function courseSection() {
  const done = store.getCourse(); const next = COURSE.find((l) => !done.includes(l.id));
  const n = COURSE.filter((l) => done.includes(l.id)).length;
  return `<div class="section"><h2>Learn to box <small>${n} of ${COURSE.length} lessons done</small></h2>
    <div class="card"><b>${next ? `${n ? 'Next up' : 'Start here'}: ${esc(next.name)}` : 'Course finished'}</b>
      <p class="muted" style="margin:4px 0 12px;font-size:14px">${next ? esc(lessonText(next.blurb, stance())) : 'You can redo any lesson.'} ${next ? `${Math.round(lessonSeconds(next) / 60)} min.` : ''}</p>
      <div class="hero-links" style="margin:0">${next ? `<button class="btn btn-sm" data-lesson="${next.id}">Start lesson</button>` : ''}<button class="btn btn-sm" id="c-all">All lessons</button></div></div></div>`;
}
const startLesson = (id) => startWorkout(buildLesson(id, stance(), state.settings));
function bindCourse(v) {
  $$('[data-lesson]', v).forEach((b) => b.onclick = () => startLesson(b.dataset.lesson));
  $('#c-all').onclick = () => {
    const done = store.getCourse();
    sheet(`<h2>Learn to box</h2><p class="muted" style="margin:0 0 12px">Go in order if you’re new. Go slow, and stop if anything hurts.</p>
      <div class="chips" style="margin-bottom:14px">${[['orthodox', 'Left hand leads'], ['southpaw', 'Right hand leads']].map(([k, l]) => `<button class="chip" data-st="${k}" aria-pressed="${stance() === k}">${l}</button>`).join('')}</div>
      <div class="plan-week">${COURSE.map((l, i) => `<button class="plan-day${done.includes(l.id) ? ' done' : ''}" data-l="${l.id}"><span class="dn">${i + 1}</span><div style="min-width:0"><b>${esc(l.name)}</b><span>${Math.round(lessonSeconds(l) / 60)} min · ${esc(lessonText(l.blurb, stance()))}</span></div><span class="st">${done.includes(l.id) ? '✓' : ''}</span></button>`).join('')}</div>`, (bd, close) => {
      $$('[data-l]', bd).forEach((b) => b.onclick = () => { close(); startLesson(b.dataset.l); });
      $$('[data-st]', bd).forEach((b) => b.onclick = () => { saveSettings({ stance: b.dataset.st }); $$('[data-st]', bd).forEach((x) => x.setAttribute('aria-pressed', x === b)); });
    });
  };
}

// ---------- WEEKLY PLAN ----------
function weekPlanSection(hist) {
  const weekStart = startOfWeek(Date.now());
  const done = new Set(hist.filter((w) => w.date >= weekStart && w.plan).map((w) => w.plan));
  const dow = new Date().getDay();
  const todayPlan = WEEK_PLAN.find((d) => d.dow === dow);
  const head = todayPlan ? `Today: ${todayPlan.title}` : 'Weekend: rest, or make up a missed day';
  return `<div class="section"><h2>Weekly plan <small>Mon to Fri</small></h2>
    <div class="plan-today">${esc(head)}</div>
    <div class="plan-week">${WEEK_PLAN.map((d) => {
    const isToday = d.dow === dow;
    const isDone = done.has(d.id);
    const meta = d.routine ? `${planMinutes(d)} min · Guided stretch` : `${d.config.totalMin} min · ${cap(d.config.intensity)}`;
    return `<button class="plan-day${isToday ? ' today' : ''}${isDone ? ' done' : ''}" data-plan="${d.id}">
        <span class="dn">${d.day}</span>
        <div style="min-width:0"><b>${esc(d.title)}</b><span>${esc(meta)} · ${esc(d.why)}</span></div>
        <span class="st">${isDone ? '✓' : isToday ? 'Today' : ''}</span>
      </button>`;
  }).join('')}</div>
    <div class="hint">Sat &amp; Sun are off. Missed a day? Make it up on the weekend. Combos and exercises are new every time.</div>
  </div>`;
}

function openRoutine(id, plan = null) {
  const w = buildRoutine(id, state.config.level);
  if (plan) w.plan = plan;
  state.preview = w;
  go('train');
}

function openPlanDay(id) {
  const d = WEEK_PLAN.find((x) => x.id === id);
  if (d.routine) {
    const r = ROUTINES[d.routine]; const alt = ROUTINES[d.alt];
    sheet(`<h2>${esc(d.title)}</h2><p class="muted" style="margin:6px 0 14px">${esc(d.why)}</p>
      <button class="btn btn-primary btn-block btn-lg" data-r="${r.id}">${esc(r.name)} · ${Math.round(routineSeconds(r) / 60)} min</button>
      <button class="btn btn-block btn-lg" data-r="${alt.id}" style="margin-top:10px">${esc(alt.name)} · ${Math.round(routineSeconds(alt) / 60)} min</button>`, (bd, close) => {
      $$('[data-r]', bd).forEach((b) => b.onclick = () => { close(); openRoutine(b.dataset.r, d.id); });
    });
    return;
  }
  state.config = { ...state.config, ...d.config };
  store.saveConfig(state.config);
  const w = generateWorkout(state.config, state.settings);
  w.title = d.title; w.plan = d.id;
  state.preview = w;
  go('train');
}

setLinkLookup((k) => state.settings.customVideos?.[k]);

// Custom clips: your own recorded clips first, then pasted links. Built-in YouTube clips are used
// only when settings.ytClips is on.
function customMap() {
  const m = { ...(state.settings.customVideos || {}) };
  clipKeys.forEach((k) => { m[k] = `local:${k}`; });
  return m;
}
function resolveVideo(tokens) {
  if (!tokens?.length) return null;
  const custom = customMap();
  const k = keyFor(tokens);
  if (custom[k]?.startsWith('local:')) return fromStored(custom[k]);
  // AI move clips chained into the exact combo, ahead of links and YouTube
  if (canChain(tokens)) return { src: 'chain', tokens, id: `chain:${tokens.join('-')}`, title: tokens.length > 1 ? `Combo: ${tokens.map((t) => t.replace(/^p/, '').replace(/^d:/, '')).join('-')}` : 'Move', short: true, custom: true };
  // A combo clip for the start (e.g. the 1-2) followed by single-move clips for the rest (e.g. your hook)
  if (tokens.length > 2 && tokens.every((t) => /^p[1-6]b?$/.test(t))) {
    for (let n = tokens.length - 1; n >= 2; n--) {
      const pk = keyFor(tokens.slice(0, n)); const rest = tokens.slice(n);
      const head = clipKeys.has(pk) ? `own:${pk}` : VIDEOS[pk]?.src === 'file' ? `file:${VIDEOS[pk].id}` : null;
      if (head && canChain(rest)) return { src: 'chain', tokens: [head, ...rest], id: `chain:${head}-${rest.join('-')}`, title: `Combo: ${tokens.map((t) => t.replace(/^p/, '')).join('-')}${head.startsWith('file:') ? ' (part AI demo)' : ''}`, short: true, custom: true };
    }
  }
  const v = custom[k] ? fromStored(custom[k]) : videoFor(tokens, custom);
  if (v && !v.custom && v.src !== 'file' && !state.settings.ytClips) return null;
  return v;
}

// ---------- TRAIN ----------
const ROUND_OPTS = [60, 90, 120, 180, 240, 300];
const REST_OPTS = [15, 30, 45, 60, 90, 120];
const COMBO_MODES = [['mix', 'Mix it up'], ['one', 'Same combo'], ['mine', 'My combos']];
const COMBO_HINT = {
  mix: 'A new combo on every call.',
  one: 'One combo drilled for the whole round, a different one each round.',
  mine: 'Type your combos, separated by commas. Each round drills the next one. Use 1-6, add b for body (2b), and slip, roll, duck, block, parry, catch, pull.',
};

function renderTrain(v) {
  if (state.preview?.preset) return renderStructuredPreview(v);
  if (state.preview) return renderPreview(v);
  return workouts.render(v);
}

function renderMix(v) {
  const c = state.config;
  v.innerHTML = `
    <div class="page-head"><div><div class="eyebrow">Mix by category</div><h1>Quick mix</h1></div><button class="btn btn-sm" id="x-back">Back</button></div>
    <div class="section" style="margin-top:0"><h2>Programs <small>Tap to load</small></h2>
      <button class="preset wide" id="quick"><b>Last setup</b><span>${esc(configSummary(c))}</span></button>
      <div class="presets">${PRESETS.map((p) => `<button class="preset" data-preset="${p.id}"><b>${esc(p.name)}</b><span>${esc(p.blurb)}</span></button>`).join('')}</div>
    </div>

    <div class="card">
      <div class="field" style="margin-top:0"><label for="f-total">Total duration <output id="o-total">${c.totalMin} min</output></label>
        <input type="range" id="f-total" min="5" max="90" step="5" value="${c.totalMin}" aria-label="Total duration in minutes"></div>
      <div class="field"><div class="label">Intensity</div>
        <div class="seg intensity" data-key="intensity">${INTENSITIES.map((x) => `<button data-v="${x}" aria-pressed="${c.intensity === x}">${x}</button>`).join('')}</div></div>
      <div class="field"><div class="label">Experience</div>
        <div class="seg" data-key="level">${LEVELS.map((x) => `<button data-v="${x}" aria-pressed="${c.level === x}">${x}</button>`).join('')}</div></div>
      <div class="field"><div class="label">Round length <output>${fmtLen(c.roundSec)}</output></div>
        <div class="chips" data-key="roundSec">${ROUND_OPTS.map((x) => `<button class="chip" data-v="${x}" aria-pressed="${c.roundSec === x}">${fmtLen(x)}</button>`).join('')}</div></div>
      <div class="field"><div class="label">Rest <output>${fmtLen(c.restSec)}</output></div>
        <div class="chips" data-key="restSec">${REST_OPTS.map((x) => `<button class="chip" data-v="${x}" aria-pressed="${c.restSec === x}">${fmtLen(x)}</button>`).join('')}</div></div>
      <div class="field"><div class="label">Shadowboxing combos</div>
        <div class="seg" data-key="comboMode" id="f-cmode">${COMBO_MODES.map(([k, l]) => `<button data-v="${k}" aria-pressed="${(c.comboMode || 'mix') === k}">${l}</button>`).join('')}</div>
        <div class="hint" id="f-cmode-hint">${esc(COMBO_HINT[c.comboMode || 'mix'])}</div>
        <textarea id="f-mine" placeholder="1-2-3, 1-1-2, 1-2 slip 2" aria-label="Your combos" ${c.comboMode === 'mine' ? '' : 'hidden'} style="min-height:72px;margin-top:8px">${esc(c.myCombos || '')}</textarea></div>
    </div>
    <div class="section"><h2>Training focus <small><button class="link" id="all">All</button> · <button class="link" id="none">Clear</button></small></h2>
      <div class="cats">${CATEGORIES.map((x) => `<button class="cat" data-cat="${x.id}" aria-pressed="${c.categories.includes(x.id)}"><span class="ico">${x.icon}</span>${esc(x.name)}</button>`).join('')}</div>
      <div class="hint">Tap to mix categories. Press and hold one to train it exclusively.</div>
    </div>
    <div class="section card" style="padding:4px 18px">
      <div class="toggle-row"><div><div class="t">Warm-up &amp; cool-down</div><div class="d">Adds an easy first and last round</div></div>
        <label class="switch"><input type="checkbox" id="f-warm" ${c.warmup ? 'checked' : ''}><span></span></label></div>
      <div class="toggle-row"><div><div class="t">Quiet mode</div><div class="d">No jumping or running on the spot</div></div>
        <label class="switch"><input type="checkbox" id="f-quiet" aria-label="Quiet mode" ${state.settings.quiet ? 'checked' : ''}><span></span></label></div>
    </div>
    <div class="sticky-cta"><button class="btn btn-primary btn-block btn-lg" id="gen">Generate workout</button></div>
  `;
  $('#x-back').onclick = () => go('train');
  $('#quick').onclick = () => { state.preview = generateWorkout(state.config, state.settings); go('train'); };
  $$('[data-preset]', v).forEach((b) => b.onclick = () => {
    const p = PRESETS.find((x) => x.id === b.dataset.preset);
    state.config = { ...state.config, ...p.config };
    store.saveConfig(state.config);
    state.preview = generateWorkout(state.config, state.settings);
    go('train');
  });
  const update = (patch) => { state.config = { ...state.config, ...patch }; store.saveConfig(state.config); };
  const total = $('#f-total');
  setRangeFill(total);
  total.oninput = () => { $('#o-total').textContent = `${total.value} min`; setRangeFill(total); update({ totalMin: +total.value }); };
  $$('.seg, .chips', v).forEach((g) => g.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const key = g.dataset.key;
    const val = key.endsWith('Sec') ? +b.dataset.v : b.dataset.v;
    $$('button', g).forEach((x) => x.setAttribute('aria-pressed', x === b));
    const out = g.parentElement.querySelector('output');
    if (out) out.textContent = fmtLen(val);
    update({ [key]: val });
  }));
  const setCats = (cats) => {
    update({ categories: cats });
    $$('.cat', v).forEach((x) => x.setAttribute('aria-pressed', cats.includes(x.dataset.cat)));
  };
  $$('.cat', v).forEach((b) => {
    let timer = null; let long = false;
    const id = b.dataset.cat;
    b.addEventListener('pointerdown', () => { long = false; timer = setTimeout(() => { long = true; setCats([id]); navigator.vibrate?.(15); toast(`Only ${CATEGORY_BY_ID[id].name}`); }, 550); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => b.addEventListener(ev, () => clearTimeout(timer)));
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    b.addEventListener('click', () => {
      if (long) { long = false; return; }
      const cur = state.config.categories;
      setCats(cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]);
    });
  });
  $('#all').onclick = () => setCats(CATEGORIES.map((x) => x.id));
  $('#none').onclick = () => setCats([]);
  $('#f-quiet').onchange = (e) => saveSettings({ quiet: e.target.checked });
  $('#f-warm').onchange = (e) => update({ warmup: e.target.checked });
  $('#f-cmode').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    $('#f-cmode-hint').textContent = COMBO_HINT[b.dataset.v];
    $('#f-mine').hidden = b.dataset.v !== 'mine';
    if (b.dataset.v === 'mine') $('#f-mine').focus();
  });
  $('#f-mine').oninput = (e) => update({ myCombos: e.target.value });
  $('#gen').onclick = () => {
    if (!state.config.categories.length) { toast('Pick at least one training category'); return; }
    if (state.config.comboMode === 'mine' && !parseComboList(state.config.myCombos).length) { toast('Type at least one combo, like 1-2-3'); return; }
    state.preview = generateWorkout(state.config, state.settings);
    go('train');
  };
}

function roundSample(r) {
  if (r.drill) return `Same combo all round · ${r.cues.find((c) => c.kind === 'combo')?.text || ''}`;
  if (r.kind === 'combat') {
    const combos = r.cues.filter((c) => ['combo', 'defense', 'move'].includes(c.kind)).slice(0, 3).map((c) => c.text);
    return `${r.focus} · ${combos.join('  /  ')}`;
  }
  return r.exercises.map((e) => e.name).join(', ');
}

function renderPreview(v) {
  const w = state.preview;
  const c = w.config;
  const tm = fmtMin(w.totalSec + (state.settings.prepSec || 0));
  v.innerHTML = `
    <div class="page-head"><div><div class="eyebrow">${w.routine ? 'Guided stretch' : w.plan ? `${esc(WEEK_PLAN.find((d) => d.id === w.plan)?.day || '')} plan · ${esc(cap(c.intensity))} · ${esc(cap(c.level))}` : 'Your workout'}</div><h1>${esc(w.title || `${cap(c.intensity)} · ${cap(c.level)}`)}</h1></div>
      <button class="btn btn-sm" id="edit">${w.routine ? 'Back' : 'Edit'}</button></div>
    ${w.routine ? `<p class="muted" style="margin:-4px 0 14px">${esc(ROUTINES[w.routine].blurb)} Stop anything that causes sharp pain.</p>` : state.settings.easy.some((x) => x.startsWith('arm')) ? '<p class="muted" style="margin:-4px 0 14px">Exercises here go easy on your arm, but the punch calls don’t. For that, use Jordi or one of your own workouts.</p>' : ''}
    <div class="plan-head">
      <div class="stat"><b>${tm.v}<small>${tm.u}</small></b><span>Total</span></div>
      <div class="stat accent"><b>${w.rounds.length}</b><span>${w.routine ? 'Blocks' : 'Rounds'}</span></div>
      ${w.routine ? `<div class="stat"><b>${w.rounds.reduce((n, r) => n + r.exercises.length, 0)}</b><span>Stretches</span></div>` : `<div class="stat"><b>${fmtLen(c.roundSec)}</b><span>Rest ${fmtLen(c.restSec)}</span></div>`}
    </div>
    <div class="rounds">${w.rounds.map((r, i) => `
      <div class="round-row ${r.kind}" style="animation-delay:${Math.min(i, 12) * 35}ms"><div class="n">${r.number}</div>
        <div style="min-width:0"><div class="t">${esc(r.title)}</div><div class="s">${esc(roundSample(r))}</div></div>
        <div class="d">${fmtLen(r.dur)}</div></div>
      ${i < w.rounds.length - 1 && c.restSec ? `<div class="rest-row">Rest ${fmtLen(c.restSec)}</div>` : ''}`).join('')}
    </div>
    <div class="sticky-cta${w.routine ? '' : ' actions'}">${w.routine ? '' : '<button class="btn btn-lg" id="regen">Shuffle</button>'}<button class="btn btn-primary btn-lg${w.routine ? ' btn-block' : ''}" id="start">${icon.play} Start</button></div>
  `;
  $('#edit').onclick = () => { state.preview = null; go(w.routine ? 'home' : 'mix'); };
  if ($('#regen')) $('#regen').onclick = () => {
    state.preview = Object.assign(generateWorkout(state.config, state.settings), w.plan ? { title: w.title, plan: w.plan } : {});
    renderPreview(v); toast('New combinations generated');
  };
  $('#start').onclick = () => startWorkout(state.preview);
}

// ---------- LIVE WORKOUT ----------
function startWorkout(workout) {
  // Unlock audio + speech inside the tap gesture (required on iOS)
  sound.unlock();
  voice.unlock();
  const s = state.settings;
  if (workout.preset) store.addRecent(workout.used);
  voice.rate = s.voiceRate * (workout.speechMul || 1); // coach talks a little faster at higher intensity
  const live = $('#live');
  live.hidden = false;
  document.body.style.overflow = 'hidden';
  live.className = 'prep';
  live.innerHTML = `
    <div class="live-top">
      <button class="icon-btn hold-end" id="lv-end" aria-label="Hold to end workout"><span class="fill"></span>${icon.x}</button>
      <div class="rnd"><b id="lv-round"></b><span id="lv-cat"></span></div>
      <button class="icon-btn" id="lv-vol" aria-label="Volume">${icon.vol}</button>
    </div>
    <div class="progress-strip" id="lv-strip">${workout.rounds.map(() => '<i></i>').join('')}</div>
    <div class="live-main" id="lv-main" aria-label="Tap to pause or resume">
      <div class="stage vid-stage" id="lv-stage" hidden></div>
      <div class="phase" id="lv-phase">Get ready</div>
      <div class="clock" id="lv-clock" aria-live="off">0:00</div>
      <div class="bar"><i id="lv-bar"></i></div>
      <div class="cue"><div class="big" id="lv-cue"></div><div class="sub" id="lv-sub"></div><span class="pace" id="lv-pace"></span></div>
      <button class="btn btn-sm" id="lv-count" hidden>Tap when you finish a round</button>
      <div class="next" id="lv-next"></div>
      <div class="coach-line" id="lv-coach"></div>
    </div>
    <div class="live-controls${workout.swap ? ' four' : ''}">
      <button class="btn" id="lv-skip">${icon.skip}Skip</button>
      ${workout.swap ? `<button class="btn" id="lv-swap">${icon.swap}Swap</button>` : ''}
      <button class="btn btn-primary" id="lv-pause">${icon.pause}<span>Pause</span></button>
      <button class="btn" id="lv-mute">${s.voice ? icon.mic : icon.mute}<span>${s.voice ? 'Voice' : 'Muted'}</span></button>
    </div>`;

  const L = { startedAt: Date.now(), workout, lastCueKey: null, coachTimer: null, saved: null, vidId: null };
  state.live = L;
  // ----- pro video: in every combo mode. Drill rounds keep one video; mixed rounds follow the calls,
  // switching at most every 15 s so a clip is watchable. Exercise rounds hide it.
  const tokensVideo = resolveVideo;
  function roundVideo(r) {
    if (!r || r.kind !== 'combat') return null;
    if (r.drill) return tokensVideo(itemTokens(r.drill));
    for (const c of r.cues) { const v = c.act && tokensVideo(c.act); if (v) return v; }
    return null;
  }
  function showVideo(v) {
    const st = $('#lv-stage'); if (!st) return;
    if (!v) { if (!st.hidden) { L.stopClip?.(); L.stopClip = null; st.hidden = true; st.innerHTML = ''; L.vidId = null; live.classList.remove('has-coach'); } return; }
    if (L.vidId === v.id && !st.hidden) return;
    L.vidId = v.id; L.vidAt = Date.now();
    st.hidden = false; live.classList.add('has-coach');
    st.classList.toggle('tall', !!v.short);
    L.stopClip?.(); L.stopClip = null;
    if (navigator.onLine === false && v.src !== 'local' && v.src !== 'file') { st.innerHTML = '<span class="stage-msg">YouTube clips need an internet connection.</span>'; return; }
    const box = document.createElement('div'); box.className = 'clip';
    st.innerHTML = ''; st.appendChild(box);
    st.insertAdjacentHTML('beforeend', `<div class="vid-cap">${esc(v.title)}</div>`);
    L.stopClip = mountClip(box, v, { title: esc(v.title) });
  }
  function updateVideo() {
    if (engine.finished) return;
    showVideo(state.settings.videoCoach ? roundVideo(engine.round) : null);
  }
  function cueVideo(c) {
    const r = engine.round;
    if (!state.settings.videoCoach || engine.seg.kind !== 'work' || r.drill || r.kind !== 'combat' || !c.act) return;
    const v = tokensVideo(c.act);
    if (v && v.id !== L.vidId && Date.now() - (L.vidAt || 0) > 15000) showVideo(v);
  }
  L.updateVideo = updateVideo;
  const strip = $$('#lv-strip i');

  const engine = new Engine(workout, {
    prepSec: s.prepSec,
    on: {
      segment(seg) {
        updateVideo();
        const r = engine.round;
        if (workout.preset) $('#lv-coach').classList.remove('show');
        if (r.speechMul) voice.rate = state.settings.voiceRate * r.speechMul;
        else if (workout.preset) voice.rate = state.settings.voiceRate;
        if (seg.kind === 'work' && r.active) { sound.bellEnd(); vibrate([80, 60, 80]); }
        else if (seg.kind === 'work') { sound.bellStart(); vibrate([120]); }
        else if (seg.water || (seg.kind === 'rest' && (seg.dur < 20 || (r.fmt && seg.dur <= 30)))) { sound.beep(true); vibrate([80]); }
        else if (seg.kind === 'rest') { sound.bellEnd(); vibrate([80, 60, 80]); showCoach(ROUND_END_LINES[seg.roundIdx % ROUND_END_LINES.length]); }
        render(true);
      },
      cue(c) {
        if (c.kind === 'rest' && !engine.seg.water && engine.seg.dur >= 20 && !(engine.round.fmt && engine.seg.dur <= 30)) {
          // round end line first, then the rest guidance
          voice.speak(`${ROUND_END_LINES[(engine.seg.roundIdx - 1) % ROUND_END_LINES.length]} ${c.say}`);
        } else voice.speak(c.say);
        cueVideo(c);
        if (['motivation', 'time', 'next'].includes(c.kind)) showCoach(c.text);
        render(true);
      },
      warning(seg) { if (state.settings.clapper && workout.rounds[seg.roundIdx].counted !== false) sound.clapper(); },
      countdown(n) { sound.beep(n === 1); },
      pause() { render(true); },
      resume() { render(true); },
      complete({ completed }) { finish(completed); },
    },
  });
  L.engine = engine;

  function vibrate(p) { if (state.settings.vibrate) navigator.vibrate?.(p); }
  function showCoach(text) {
    const el = $('#lv-coach'); if (!el) return;
    el.textContent = text; el.classList.add('show');
    clearTimeout(L.coachTimer); L.coachTimer = setTimeout(() => el.classList.remove('show'), 3500);
  }

  function render(force = false) {
    if (engine.finished || !$('#lv-clock')) return;
    const seg = engine.seg;
    const r = engine.round;
    const el = engine.elapsed();
    const rem = Math.max(0, seg.dur - el);
    const final = seg.kind === 'work' && rem <= 10;
    live.className = `${seg.kind}${final ? ' final' : ''}${engine.paused ? ' paused' : ''}${$('#lv-stage') && !$('#lv-stage').hidden ? ' has-coach' : ''}`;
    $('#lv-clock').textContent = mmss(rem);
    $('#lv-bar').style.width = `${Math.min(100, (el / seg.dur) * 100)}%`;
    strip.forEach((x, i) => {
      const done = i < seg.roundIdx || (i === seg.roundIdx && seg.kind === 'work' && false);
      x.className = done ? 'done' : (i === seg.roundIdx && seg.kind === 'work') ? 'cur' : '';
      if (i === seg.roundIdx && seg.kind === 'work') x.style.setProperty('--w', `${(el / seg.dur) * 100}%`);
    });
    if (!force && L._lastSec === Math.ceil(rem) && L._lastSeg === engine.segIdx) return;
    L._lastSec = Math.ceil(rem); L._lastSeg = engine.segIdx;

    $('#lv-round').textContent = seg.kind === 'work' ? `Round ${seg.roundIdx + 1} / ${engine.totalRounds}` : seg.kind === 'rest' ? `Rest · ${seg.roundIdx} / ${engine.totalRounds} done` : `Round 1 / ${engine.totalRounds}`;
    $('#lv-cat').textContent = seg.kind === 'rest' ? `Up next: ${r.title}` : `${r.title}${r.focus ? ` · ${r.focus}` : ''}`;
    $('#lv-phase').textContent = engine.paused ? 'Paused' : seg.kind === 'work' ? (final ? 'Final 10' : 'Work') : seg.kind === 'rest' ? 'Rest' : 'Get ready';

    const counting = r.moves && seg.kind === 'work';
    $('#lv-count').hidden = !counting;
    if (counting) $('#lv-count').textContent = r.done ? `${r.done} round${r.done === 1 ? '' : 's'} done. Tap for +1` : 'Tap when you finish a round';
    if (workout.preset) {
      const left = engine.segs.slice(engine.segIdx + 1).reduce((t, x) => t + x.dur, 0) + (seg.kind === 'prep' ? 0 : rem);
      $('#lv-round').textContent = seg.water ? 'Water break' : r.label;
      $('#lv-cat').textContent = `${r.kind === 'combat' && seg.kind === 'work' ? `${cap(r.intensity)} · ` : ''}${Math.ceil(left / 60)} min left`;
      if (!engine.paused && !final) $('#lv-phase').textContent = seg.water ? 'Water' : seg.kind === 'prep' ? 'Get ready' : seg.kind === 'rest' ? 'Rest' : r.active ? 'Active rest' : r.kind === 'combat' || r.fmt ? 'Work' : 'Easy';
    }

    let big = ''; let sub = ''; let pace = ''; let next = '';
    if (seg.water) {
      big = 'Water'; sub = 'Sip and keep walking.'; next = `Next<b>${r.number ? `Round ${r.number} · ${esc(r.focus)}` : esc(r.title)}</b>`;
    } else if (seg.kind === 'prep') {
      big = 'Get ready'; sub = `${r.title}${r.focus ? ` · ${r.focus}` : ''}`;
      next = r.exercises ? `Next<b>${esc(r.exercises[0].name)}</b>` : '';
    } else if (seg.kind === 'rest') {
      big = 'Rest'; sub = 'Breathe. Shake it out. Hydrate.';
      next = r.fmt ? `Next<b>${esc(r.moves ? r.moves.map((m) => m.name).join(', ') : r.nextSay)}</b>` : workout.preset && !r.number ? `Next<b>${esc(r.title)}</b>` : `Next<b>Round ${r.number} · ${esc(r.title)}${r.kind === 'combat' ? ` · ${esc(r.focus)}` : r.exercises ? ` · ${esc(r.exercises[0].name)}` : ''}</b>`;
    } else if (r.exercises) {
      const cur = engine.currentExercise();
      big = cur.ex.name; sub = `${cur.ex.cue}`;
      pace = r.exercises.length > 1 || !workout.preset ? `${cur.ex.pace} · ${mmss(cur.remaining)} · ${cur.idx + 1}/${r.exercises.length}` : cur.ex.pace;
      next = cur.next ? `Next<b>${esc(cur.next.name)}</b>` : workout.preset ? `Next<b>${esc(r.upNext)}</b>` : (seg.roundIdx + 1 < engine.totalRounds ? 'Next<b>Rest</b>' : 'Next<b>Finish</b>');
    } else {
      const c = engine.currentCue;
      if (c && !(workout.preset && c.kind === 'intro')) { big = c.text; sub = c.sub; } else if (workout.preset) { big = r.focus; sub = r.cues.find((x) => x.kind === 'combo')?.sub || ''; } else { big = r.title; sub = r.focus; }
      const up = engine.upcomingCue();
      next = workout.preset ? `Next<b>${esc(r.upNext)}</b>` : up ? `Next<b>${esc(up.text)}</b>` : '';
    }
    const cueKey = `${engine.segIdx}|${big}|${engine.currentCue?.t ?? ''}`;
    const bigEl = $('#lv-cue');
    if (cueKey !== L.lastCueKey) {
      L.lastCueKey = cueKey;
      bigEl.textContent = big;
      bigEl.classList.toggle('long', big.length > 16);
      bigEl.classList.toggle('list', big.includes('\n'));
      bigEl.classList.remove('anim'); void bigEl.offsetWidth; bigEl.classList.add('anim');
      $('#lv-sub').textContent = sub;
    }
    $('#lv-pace').textContent = pace;
    $('#lv-next').innerHTML = next;
    const pb = $('#lv-pause');
    pb.innerHTML = engine.paused ? `${icon.play}<span>Resume</span>` : `${icon.pause}<span>Pause</span>`;
    let veil = $('.paused-veil', live);
    if (engine.paused && !veil) { veil = document.createElement('div'); veil.className = 'paused-veil'; veil.innerHTML = '<b>PAUSED</b>'; live.appendChild(veil); }
    if (!engine.paused && veil) veil.remove();
  }

  const togglePause = () => {
    sound.unlock();
    engine.toggle();
    if (engine.paused) { voice.cancel(); voice.speak('Paused.'); } else voice.speak('Resume.');
  };
  $('#lv-pause').onclick = togglePause;
  $('#lv-main').onclick = togglePause;
  $('#lv-skip').onclick = () => { voice.cancel(); engine.skip(); render(true); };
  // After a swap or an "easy on" change: load the new cues and say what to do now.
  function changed(idx, what) {
    engine.refreshRound(idx);
    L.lastCueKey = null; updateVideo(); render(true);
    const r = workout.rounds[idx];
    const now = engine.seg.kind === 'work';
    if (r.moves) { voice.speak(`${what} ${r.nextSay}`); return; }
    voice.speak(`${what} ${now ? '' : 'Next, '}${r.kind === 'combat' ? (now ? r.nextSay.replace(/^round \d+\. /, '') : r.nextSay) : r.exercises[engine.currentExercise()?.idx || 0].name}`);
  }
  $('#lv-count').onclick = (e) => { e.stopPropagation(); engine.round.done++; navigator.vibrate?.(20); render(true); };
  if (workout.swap) {
    $('#lv-swap').onclick = () => {
      const idx = engine.seg.roundIdx;
      if (workout.swap(idx, engine.currentExercise()?.idx || 0)) changed(idx, 'Swapped.');
      else toast('Nothing else to swap in here');
    };
    L.setEasy = (list) => {
      const idx = engine.seg.roundIdx;
      workout.setEasy(list, idx, engine.currentExercise()?.idx || 0);
      changed(idx, 'Okay, changed.');
    };
  }
  $('#lv-mute').onclick = () => {
    saveSettings({ voice: !state.settings.voice });
    if (!state.settings.voice) voice.cancel();
    $('#lv-mute').innerHTML = state.settings.voice ? `${icon.mic}<span>Voice</span>` : `${icon.mute}<span>Muted</span>`;
  };
  $('#lv-vol').onclick = () => openVolumeSheet();

  // Hold to end (prevents accidental taps with gloves)
  const endBtn = $('#lv-end');
  let holdT = null;
  const cancelHold = () => { clearTimeout(holdT); endBtn.classList.remove('holding'); };
  endBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    endBtn.classList.add('holding');
    holdT = setTimeout(() => { cancelHold(); engine.stop(); }, 900);
  });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => endBtn.addEventListener(ev, cancelHold));
  endBtn.addEventListener('click', () => { if (!engine.finished) toast('Press and hold to end the workout'); });

  L.keys = (e) => {
    if (engine.finished) return;
    if (e.code === 'Space') { e.preventDefault(); togglePause(); }
    if (e.code === 'ArrowRight') { voice.cancel(); engine.skip(); render(true); }
  };
  document.addEventListener('keydown', L.keys);

  if (state.settings.wakeLock) wake.acquire();
  engine.start();
  updateVideo();
  $('#lv-stage').addEventListener('click', (e) => e.stopPropagation());
  render(true);
  L.loop = setInterval(() => { engine.tick(); render(); }, 100);
  window.__engine = engine; // handy for debugging/tests
}

function openVolumeSheet() {
  const s = state.settings;
  const W = state.live?.workout;
  const areas = W?.preset ? EASY_AREAS : [];
  const easyNow = W?.preset ? getPresetCfg(W.preset).easy : [];
  sheet(`<h2>Sound &amp; coach</h2>
    ${areas.length ? `<details class="more"><summary>Something hurts?</summary><p class="hint">Changes the rest of this workout. Stop if it still hurts.</p>` : ''}${areas.map((a) => `<div class="toggle-row"><div><div class="t">${esc(a.name)}</div><div class="d">${esc(a.note)}</div></div><label class="switch"><input type="checkbox" data-area="${a.id}" aria-label="${esc(a.name)}" ${easyNow.includes(a.id) ? 'checked' : ''}><span></span></label></div>`).join('')}${areas.length ? '</details>' : ''}
    <div class="toggle-row"><div><div class="t">Pro videos</div><div class="d">Shows a pro breaking down the combos during shadow, defense and footwork rounds</div></div><label class="switch"><input type="checkbox" id="svis" ${s.videoCoach ? 'checked' : ''}><span></span></label></div>
    <div class="field"><label>Voice coach <output id="ov">${Math.round(s.voiceVolume * 100)}%</output></label><input type="range" id="sv" min="0" max="1" step="0.05" value="${s.voiceVolume}"></div>
    <div class="field"><label>Bells &amp; beeps <output id="os">${Math.round(s.soundVolume * 100)}%</output></label><input type="range" id="ss" min="0" max="1" step="0.05" value="${s.soundVolume}"></div>
    <p class="hint">On iPhone, the ringer switch and the side volume buttons also control the overall level.</p>
    <button class="btn btn-block btn-lg" id="sdone" style="margin-top:14px">Done</button>`, (bd, close) => {
    const sv = $('#sv', bd); const ss = $('#ss', bd);
    [sv, ss].forEach(setRangeFill);
    sv.oninput = () => { setRangeFill(sv); $('#ov', bd).textContent = `${Math.round(sv.value * 100)}%`; saveSettings({ voiceVolume: +sv.value }); };
    sv.onchange = () => voice.speak('One, two.');
    ss.oninput = () => { setRangeFill(ss); $('#os', bd).textContent = `${Math.round(ss.value * 100)}%`; saveSettings({ soundVolume: +ss.value }); };
    ss.onchange = () => sound.beep(true);
    $$('[data-area]', bd).forEach((i) => i.onchange = () => { setSore(W.preset, i.dataset.area); state.live?.setEasy?.(getPresetCfg(W.preset).easy); });
    $('#svis', bd).onchange = (e) => {
      saveSettings({ videoCoach: e.target.checked });
      state.live?.updateVideo?.();
    };
    $('#sdone', bd).onclick = close;
  });
}

function finish(completed) {
  const L = state.live; if (!L) return;
  const e = L.engine;
  clearInterval(L.loop);
  L.stopClip?.(); L.stopClip = null;
  document.removeEventListener('keydown', L.keys);
  wake.release();
  sound.bellEnd();
  voice.speak(completed ? 'Time! Workout complete. Great work today.' : 'Workout ended. Good work.');
  const w = L.workout;
  const cats = [...new Set(w.rounds.map((r) => r.category).filter((c) => c !== 'warmup' && c !== 'cooldown'))];
  const durationSec = Math.round(e.activeSec);
  let rec = null;
  if (completed || e.roundsCompleted >= 1 || durationSec >= 60) {
    rec = store.addWorkout({
      id: `w${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
      date: L.startedAt, durationSec, plannedSec: w.totalSec,
      roundsCompleted: e.roundsCompleted, totalRounds: e.totalRounds,
      categories: cats, intensity: w.config.intensity, level: w.config.level,
      roundSec: w.config.roundSec, restSec: w.config.restSec, completed, notes: '',
      lesson: w.lesson || null, score: w.rounds.some((r) => r.moves) ? w.rounds.reduce((n, r) => n + (r.done || 0), 0) : null,
      plan: w.plan || null, preset: w.preset || null, routine: w.routine || null, title: w.title || null,
    });
  }
  if (w.lesson && completed) store.finishLesson(w.lesson);
  L.saved = rec;
  const st = computeStats(store.getHistory(), state.settings.weekGoal);
  const live = $('#live');
  live.className = 'done';
  live.innerHTML = `
    <div class="done-wrap">
      <div class="eyebrow" style="text-align:center">${completed ? 'Workout complete' : 'Workout ended'}</div>
      <div class="trophy">${completed ? 'Great <span>work.</span>' : 'Good <span>effort.</span>'}</div>
      <div class="stats" style="margin-top:22px">
        <div class="stat"><b>${mmss(durationSec)}</b><span>Time</span></div>
        <div class="stat accent"><b>${e.roundsCompleted}<small>/${e.totalRounds}</small></b><span>Rounds</span></div>
        <div class="stat"><b>${st.daysThisWeek}<small>/${st.goal}</small></b><span>Days goal</span></div>
      </div>
      <div class="tags" style="justify-content:center;margin-top:14px">${cats.map((c) => `<span class="tag">${esc(catName(c))}</span>`).join('')}<span class="tag int-${w.config.intensity}">${cap(w.config.intensity)}</span></div>
      ${rec && !w.routine && !w.lesson ? `<div class="field"><div class="label">How hard was that?</div>
        <div class="rate" id="rate">${Array.from({ length: 11 }, (_, i) => `<button class="chip" data-v="${i}" aria-pressed="false" aria-label="${i} out of 10">${i}</button>`).join('')}</div>
        <div class="rate-ends"><span>Way too easy</span><span>Couldn’t do more</span></div>
        <div class="hint" id="rate-msg">Your rating sets how hard the next workout is.</div></div>` : ''}
      ${rec ? `<div class="field"><label for="notes">Notes <output style="font-size:13px;color:var(--muted);font-family:var(--font)" id="saved-ind">Saved</output></label>
        <textarea id="notes" placeholder="How did it feel? Anything to work on next time?"></textarea></div>`
    : '<p class="muted" style="text-align:center;margin-top:20px">Under a minute of work, so this session was not saved.</p>'}
      <div style="flex:1"></div>
      <button class="btn btn-primary btn-block btn-lg" id="done-btn" style="margin-top:18px">Done</button>
    </div>`;
  if ($('#rate')) {
    const start = state.settings.adjust; // so changing your mind doesn't add up
    $('#rate').onclick = (ev) => {
      const b = ev.target.closest('button'); if (!b) return;
      const n = +b.dataset.v;
      // 0-4 too easy, 5-7 about right, 8-10 too hard. A workout cut short never makes the next one harder.
      const step = n <= 4 ? (completed ? 1 : 0) : n >= 8 ? -1 : 0;
      const adjust = Math.max(-2, Math.min(2, start + step));
      saveSettings({ adjust });
      store.updateWorkout(rec.id, { effort: n });
      $$('#rate button').forEach((x) => x.setAttribute('aria-pressed', x === b));
      $('#rate-msg').textContent = adjust > start ? 'Got it. The next workout will be a bit harder.' : adjust < start ? 'Got it. The next workout will be a bit easier.' : step > 0 ? 'Got it. You’re already at the hardest setting. Try a higher level.' : step < 0 ? 'Got it. You’re already at the easiest setting. Try a lower level.' : 'Got it. The next workout stays at this level.';
    };
  }
  if (rec) {
    let t = null;
    $('#notes').oninput = (ev) => {
      $('#saved-ind').textContent = 'Saving…';
      clearTimeout(t);
      t = setTimeout(() => { store.updateWorkout(rec.id, { notes: ev.target.value.trim() }); $('#saved-ind').textContent = 'Saved'; }, 400);
    };
  }
  $('#done-btn').onclick = () => {
    const n = $('#notes'); if (rec && n) store.updateWorkout(rec.id, { notes: n.value.trim() });
    closeLive();
    state.preview = null;
    go(rec ? 'history' : 'home');
  };
}

function closeLive() {
  const live = $('#live');
  live.hidden = true; live.innerHTML = '';
  document.body.style.overflow = '';
  voice.cancel();
  applySettings();
  state.live = null;
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    wake.reacquire();
    if (state.live?.engine && !state.live.engine.finished) state.live.engine.tick();
  }
});

// ---------- TECHNIQUE LIBRARY (pro videos) ----------
const tq = { tab: 'punches', id: 'p1', lib: null };
function techVideo(item) {
  const custom = customMap();
  const key = item.exercise ? `e:${item.exercise}` : keyFor(item.tokens);
  if (custom[key]) return { key, v: fromStored(custom[key]) };
  const v = item.exercise ? null : resolveVideo(item.tokens);
  return { key, v };
}
function techSearch(item) {
  if (item.exercise) return `${item.name} exercise how to`;
  if (item.id.startsWith('c-')) return `${item.label} boxing combo`;
  return `${item.name} boxing technique`;
}
// Paste a YouTube / TikTok link. For YouTube you pick the exact part (start/end) while it plays,
// so only that part loops, and it can chain after other clips in a combo.
function openLinkSheet(key, name, done) {
  sheet(`<h2>Add from YouTube or TikTok</h2>
    <p class="muted" style="margin:6px 0 12px">Paste a link for <b>${esc(name)}</b>.</p>
    <input id="own-url" type="url" inputmode="url" placeholder="https://youtube.com/…  or  https://www.tiktok.com/…" style="width:100%;min-height:48px;border-radius:14px;background:var(--bg-2);border:1px solid var(--line);padding:0 14px">
    <button class="btn btn-block btn-lg" id="own-load" style="margin-top:10px">Load video</button>
    <div id="own-cut" hidden>
      <p class="muted" style="margin:12px 0 8px">Play it. Tap <b>Start here</b> right before the move and <b>End here</b> right after. Only that part loops.</p>
      <div class="trim-yt"><div id="own-player"></div></div>
      <div class="actions" style="grid-template-columns:1fr 1fr;margin-top:10px"><button class="btn" id="own-s">Start here <output id="own-so">0.0s</output></button><button class="btn" id="own-e">End here <output id="own-eo">—</output></button></div>
      <div class="actions" style="grid-template-columns:1fr 1fr;margin-top:8px"><button class="btn btn-sm" id="own-back">Back 1s</button><button class="btn btn-sm" id="own-prev">Preview part</button></div>
    </div>
    <button class="btn btn-primary btn-block btn-lg" id="own-save" style="margin-top:14px" disabled>Save</button>`, (bd, close) => {
    let link = null; let player = null; let s0 = 0; let e0 = 0; let prevT = null;
    const save = $('#own-save', bd);
    $('#own-url', bd).focus();
    $('#own-load', bd).onclick = async () => {
      const btn = $('#own-load', bd); btn.disabled = true; btn.textContent = 'Checking link…';
      link = await parseVideoLink($('#own-url', bd).value);
      btn.disabled = false; btn.textContent = 'Load video';
      if (!link) { toast('Couldn’t read that link. Use the full YouTube or TikTok address.', 3200); return; }
      save.disabled = false;
      if (!link.startsWith('yt:')) { toast('TikTok link ready. Tap Save.'); return; }
      $('#own-cut', bd).hidden = false;
      try {
        const YT = await loadYT();
        player?.destroy?.();
        player = new YT.Player($('#own-player', bd), { videoId: link.slice(3), width: '100%', height: '100%', host: 'https://www.youtube-nocookie.com', playerVars: { playsinline: 1, rel: 0, modestbranding: 1, controls: 1 } });
      } catch { toast('YouTube didn’t load. Check your connection.'); }
    };
    const now = () => +(player?.getCurrentTime?.() || 0).toFixed(1);
    $('#own-s', bd).onclick = () => { s0 = now(); if (e0 && e0 <= s0) e0 = 0; $('#own-so', bd).textContent = `${s0.toFixed(1)}s`; $('#own-eo', bd).textContent = e0 ? `${e0.toFixed(1)}s` : '—'; };
    $('#own-e', bd).onclick = () => { const t = now(); if (t <= s0) { toast('End has to be after the start'); return; } e0 = t; $('#own-eo', bd).textContent = `${e0.toFixed(1)}s`; };
    $('#own-back', bd).onclick = () => player?.seekTo?.(Math.max(0, now() - 1), true);
    $('#own-prev', bd).onclick = () => {
      if (!e0) { toast('Set an end first'); return; }
      clearInterval(prevT); player.seekTo(s0, true); player.playVideo();
      prevT = setInterval(() => { if (now() >= e0) { clearInterval(prevT); player.pauseVideo(); } }, 100);
    };
    save.onclick = () => {
      const val = link.startsWith('yt:') && e0 > s0 ? `${link}@${s0}-${e0}` : link;
      clearInterval(prevT); player?.destroy?.();
      saveSettings({ customVideos: { ...(state.settings.customVideos || {}), [key]: val } });
      close(); done(); toast(e0 ? 'Saved. Only that part loops.' : 'Link saved');
    };
  });
}

// Pick start/end of a recorded or camera-roll video, then save it on this device.
function openTrimSheet(file, key, name, done) {
  const url = URL.createObjectURL(file);
  sheet(`<h2>Trim your clip</h2>
    <p class="muted" style="margin:6px 0 12px">Keep just <b>${esc(name)}</b>. It loops between the two points.</p>
    <div class="trim-vid"><video id="tr-v" src="${url}" muted playsinline autoplay loop></video></div>
    <div class="field"><label>Start <output id="tr-so">0.0s</output></label><input type="range" id="tr-s" min="0" max="1" step="0.1" value="0"></div>
    <div class="field"><label>End <output id="tr-eo">0.0s</output></label><input type="range" id="tr-e" min="0" max="1" step="0.1" value="1"></div>
    <button class="btn btn-primary btn-block btn-lg" id="tr-save" style="margin-top:14px">Save clip</button>`, (bd, close) => {
    const v = $('#tr-v', bd); const si = $('#tr-s', bd); const ei = $('#tr-e', bd);
    const upd = () => { $('#tr-so', bd).textContent = `${(+si.value).toFixed(1)}s`; $('#tr-eo', bd).textContent = `${(+ei.value).toFixed(1)}s`; [si, ei].forEach(setRangeFill); };
    v.addEventListener('loadedmetadata', () => {
      const d = Math.max(0.5, v.duration || 1);
      si.max = ei.max = d.toFixed(1); ei.value = Math.min(d, 8).toFixed(1); upd();
    });
    v.addEventListener('timeupdate', () => { if (v.currentTime >= +ei.value || v.currentTime < +si.value - 0.2) v.currentTime = +si.value; });
    si.oninput = () => { if (+si.value > +ei.value - 0.3) si.value = Math.max(0, +ei.value - 0.3); v.currentTime = +si.value; upd(); };
    ei.oninput = () => { if (+ei.value < +si.value + 0.3) ei.value = +si.value + 0.3; v.currentTime = Math.max(+si.value, +ei.value - 1); upd(); };
    $('#tr-save', bd).onclick = async () => {
      const btn = $('#tr-save', bd); btn.disabled = true; btn.textContent = 'Saving…';
      try {
        await saveClip(key, { blob: file, type: file.type, start: +si.value, end: +ei.value >= +ei.max ? 0 : +ei.value, savedAt: Date.now() });
        close(); URL.revokeObjectURL(url); done(); toast('Clip saved. It plays here and during training.');
      } catch { btn.disabled = false; btn.textContent = 'Save clip'; toast('Couldn’t save the clip. Your phone may be low on storage.', 3200); }
    };
  });
}

async function renderTechnique(v) {
  await clipsReady;
  if (!tq.lib) tq.lib = (await import('./technique.js')).techniqueLibrary();
  const lib = tq.lib;
  const tab = lib.find((t) => t.id === tq.tab) || lib[0];
  let item = tab.items.find((i) => i.id === tq.id) || tab.items[0];
  tq.id = item.id;
  v.innerHTML = `
    <div class="page-head"><div><div class="eyebrow">Pro videos</div><h1>Technique</h1></div></div>
    <div class="tq-player" id="tq-player"></div>
    <div class="tq-meta"><b id="tq-name"></b><span id="tq-sub"></span></div>
    <div class="tq-links" id="tq-links"></div>
    <ul class="tq-tips" id="tq-tips"></ul>
    <div class="tq-tabs" id="tq-tabs">${lib.map((t) => `<button data-v="${t.id}" aria-pressed="${t.id === tab.id}">${esc(t.name)}</button>`).join('')}</div>
    <div class="tq-list" id="tq-list">${tab.items.map((i) => `<button class="tq-item" data-id="${esc(i.id)}" aria-pressed="${i.id === item.id}"><span class="num${i.small ? ' sm' : ''}">${esc(i.label)}</span><div style="min-width:0"><b>${esc(i.name)}</b><span>${esc(i.sub)}${techVideo(i).v ? ' · ▶ video' : ''}</span></div></button>`).join('')}</div>
  `;
  const show = (autoplay = false) => {
    const { key, v: vid } = techVideo(item);
    $('#tq-name').textContent = item.name; $('#tq-sub').textContent = item.sub;
    $('#tq-tips').innerHTML = item.tips.map((t) => `<li>${esc(t)}</li>`).join('');
    const closest = vid && !vid.custom && vid.key && vid.key !== key && !item.exercise;
    $('#tq-player').classList.toggle('tall', !!vid?.short);
    tq.stopClip?.(); tq.stopClip = null;
    if (vid) { const box = document.createElement('div'); box.className = 'clip'; $('#tq-player').innerHTML = ''; $('#tq-player').appendChild(box); tq.stopClip = mountClip(box, vid, { title: esc(vid.title) }); }
    else $('#tq-player').innerHTML = `<div class="stage-msg">No clip for this one yet.<br>Tap "Add my clip" to record it. Tip: add clips for the single punches and defence moves, and every combo plays them back to back.</div>`;
    const hasClip = clipKeys.has(key);
    const hasLink = !!(state.settings.customVideos || {})[key];
    $('#tq-links').innerHTML = `
      ${vid ? `<div class="tq-vt">${closest ? 'Closest match: ' : ''}${esc(vid.title)}${vid.src === 'local' ? ' · on this phone' : vid.src === 'file' ? ' · built in, no ads' : vid.src === 'yt' ? ' · YouTube (may show ads)' : ''}</div>` : ''}
      <div class="tq-btns">
        <label class="btn btn-sm btn-primary">${hasClip ? 'Replace my clip' : 'Add my clip'}<input type="file" id="tq-file" accept="video/*" hidden></label>
        ${hasClip ? '<button class="btn btn-sm btn-ghost" id="tq-delclip">Remove my clip</button>' : ''}
        <button class="btn btn-sm" id="tq-own">${hasLink ? 'Change link' : 'Add from YouTube'}</button>
        ${hasLink ? '<button class="btn btn-sm btn-ghost" id="tq-reset">Remove link</button>' : ''}
        <a class="btn btn-sm" href="${tiktokSearchUrl(techSearch(item))}" target="_blank" rel="noopener">Find on TikTok</a>
        <a class="btn btn-sm" href="${searchUrl(techSearch(item))}" target="_blank" rel="noopener">Find on YouTube</a>
      </div>`;
    $('#tq-file').onchange = (e) => { const f = e.target.files?.[0]; if (f) openTrimSheet(f, key, item.name, () => show()); };
    const dc = $('#tq-delclip');
    if (dc) dc.onclick = async () => { await deleteClip(key); show(); toast('Clip removed'); };
    $('#tq-own').onclick = () => openLinkSheet(key, item.name, () => show());
    const rs = $('#tq-reset');
    if (rs) rs.onclick = () => { const cv = { ...(state.settings.customVideos || {}) }; delete cv[key]; saveSettings({ customVideos: cv }); show(); toast('Link removed'); };
  };
  const select = (id) => {
    item = tab.items.find((i) => i.id === id) || item; tq.id = item.id;
    $$('.tq-item', v).forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === item.id));
    show(true);
  };
  $('#tq-list').onclick = (e) => { const b = e.target.closest('.tq-item'); if (!b) return; select(b.dataset.id); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  $('#tq-tabs').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; tq.tab = b.dataset.v; tq.id = null; renderTechnique(v); };
  show(false);
}

// ---------- HISTORY ----------
function renderHistory(v) {
  const hist = store.getHistory();
  const st = computeStats(hist, state.settings.weekGoal);
  const tot = fmtMin(st.totalSec);
  v.innerHTML = `
    <div class="page-head"><div><div class="eyebrow">Your progress</div><h1>History</h1></div></div>
    ${statTiles(st)}
    <div class="stats" style="margin-top:10px">
      <div class="stat"><b>${st.weekStreak}<small> best ${st.bestWeeks}</small></b><span>Weeks in a row</span></div>
      <div class="stat"><b>${tot.v}<small>${tot.u}</small></b><span>All time</span></div>
      <div class="stat"><b>${st.totalRounds}</b><span>Rounds</span></div>
    </div>
    <div class="section card"><h2>This week</h2>${weekChart(st)}</div>
    <div class="section"><h2>Workouts <small>${hist.length} saved</small></h2>
      ${hist.length ? hist.map(histItem).join('') : '<div class="empty card"><b>No workouts yet</b>Finish a session and it will be saved here automatically.<br><br><a class="btn btn-primary" href="#train">Start training</a></div>'}
    </div>`;
  $$('.hist-item', v).forEach((b) => b.onclick = () => openWorkoutSheet(b.dataset.id));
}

function openWorkoutSheet(id) {
  const w = store.getHistory().find((x) => x.id === id);
  if (!w) return;
  const d = new Date(w.date);
  sheet(`<h2>${esc(d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }))}</h2>
    <p class="muted" style="margin:0">${esc(d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }))} · ${w.completed ? 'Completed' : 'Ended early'}</p>
    <div class="stats" style="margin-top:16px">
      <div class="stat"><b>${mmss(w.durationSec)}</b><span>Time</span></div>
      <div class="stat accent"><b>${w.roundsCompleted}<small>/${w.totalRounds}</small></b><span>Rounds</span></div>
      <div class="stat"><b>${fmtLen(w.roundSec)}</b><span>Rest ${fmtLen(w.restSec)}</span></div>
    </div>
    <div class="tags">${w.categories.map((c) => `<span class="tag">${esc(catName(c))}</span>`).join('')}<span class="tag int-${esc(w.intensity)}">${cap(w.intensity)}</span><span class="tag">${cap(w.level)}</span></div>
    <div class="field"><label for="wn">Notes</label><textarea id="wn" placeholder="Add a note">${esc(w.notes)}</textarea></div>
    <div class="actions" style="margin-top:16px"><button class="btn btn-danger" id="wdel">Delete</button><button class="btn btn-primary" id="wsave">Save</button></div>`,
  (bd, close) => {
    $('#wsave', bd).onclick = () => { store.updateWorkout(id, { notes: $('#wn', bd).value.trim() }); close(); route(); toast('Notes saved'); };
    let armed = false;
    $('#wdel', bd).onclick = (e) => {
      if (!armed) { armed = true; e.currentTarget.textContent = 'Tap to confirm'; return; }
      store.deleteWorkout(id); close(); route(); toast('Workout deleted');
    };
  });
}

// ---------- SETTINGS ----------
function renderSettings(v) {
  const s = state.settings;
  const wlSupported = 'wakeLock' in navigator;
  v.innerHTML = `
    <div class="page-head"><div><div class="eyebrow">Preferences</div><h1>Settings</h1></div></div>
    <div class="card" style="padding:4px 18px">
      <div class="toggle-row"><div><div class="t">Voice coach</div><div class="d">Calls out combinations and cues</div></div><label class="switch"><input type="checkbox" data-s="voice" ${s.voice ? 'checked' : ''}><span></span></label></div>
    </div>
    <div class="section card">
      <h2>Voice</h2>
      <div class="field"><label for="s-voice">Coach voice</label><select id="s-voice"><option value="">Automatic (best available)</option></select></div>
      <div class="field"><label>Voice volume <output id="o-vv">${Math.round(s.voiceVolume * 100)}%</output></label><input type="range" id="s-vv" min="0" max="1" step="0.05" value="${s.voiceVolume}"></div>
      <div class="field"><label>Speaking speed <output id="o-vr">${s.voiceRate.toFixed(2)}×</output></label><input type="range" id="s-vr" min="0.8" max="1.4" step="0.05" value="${s.voiceRate}"></div>
      <div class="field"><div class="label">Call punches by</div><div class="seg" id="s-call">${[['number', 'Number (one, two)'], ['name', 'Name (jab, cross)']].map(([x, l]) => `<button data-v="${x}" aria-pressed="${s.callStyle === x}">${l}</button>`).join('')}</div></div>
      <div class="field"><div class="label">Time between calls</div><div class="seg" id="s-gap">${[[1.5, 'More'], [1, 'Normal'], [0.7, 'Less']].map(([x, l]) => `<button data-v="${x}" aria-pressed="${s.callGap === x}">${l}</button>`).join('')}</div></div>
      <div class="field"><div class="label">Motivation</div><div class="seg" id="s-mot">${['off', 'low', 'normal', 'high'].map((x) => `<button data-v="${x}" aria-pressed="${s.motivation === x}">${x}</button>`).join('')}</div></div>
      <button class="btn btn-block" id="t-voice" style="margin-top:18px">${icon.mic} Test voice</button>
      ${voice.supported ? '' : '<p class="hint">Speech is not supported in this browser.</p>'}
    </div>
    <div class="section card">
      <h2>Sound</h2>
      <div class="field"><label>Bell &amp; beep volume <output id="o-sv">${Math.round(s.soundVolume * 100)}%</output></label><input type="range" id="s-sv" min="0" max="1" step="0.05" value="${s.soundVolume}"></div>
      <div class="toggle-row"><div><div class="t">10-second clapper</div><div class="d">Wood knock before the end of each round</div></div><label class="switch"><input type="checkbox" data-s="clapper" ${s.clapper ? 'checked' : ''}><span></span></label></div>
      <div class="actions" style="grid-template-columns:1fr 1fr;margin-top:12px"><button class="btn" id="t-start">Start bell</button><button class="btn" id="t-end">End bell</button></div>
    </div>
    <div class="section card">
      <h2>Pro videos</h2>
      <div class="toggle-row"><div><div class="t">Show pro videos during workouts</div><div class="d">Plays a looping clip of the combo you're throwing</div></div><label class="switch"><input type="checkbox" data-s="videoCoach" ${s.videoCoach ? 'checked' : ''}><span></span></label></div>
      <div class="toggle-row"><div><div class="t">Use YouTube clips as backup</div><div class="d">When you haven't added your own clip. Needs internet and YouTube may show ads.</div></div><label class="switch"><input type="checkbox" data-s="ytClips" ${s.ytClips ? 'checked' : ''}><span></span></label></div>
      <a class="btn btn-block" href="#technique" style="margin-top:14px">Open video library</a>
    </div>
    <div class="section card">
      <h2>Workout</h2>
      <div class="field"><div class="label">Difficulty <output>${TUNE[s.adjust]}</output></div><div class="chips" id="s-adj">${[-2, -1, 0, 1, 2].map((x) => `<button class="chip" data-v="${x}" aria-pressed="${s.adjust === x}">${TUNE[x]}</button>`).join('')}</div><div class="hint">Moves by itself when you rate a workout.</div></div>
      <div class="toggle-row"><div><div class="t">Quiet mode</div><div class="d">No jumping or running on the spot</div></div><label class="switch"><input type="checkbox" data-s="quiet" aria-label="Quiet mode" ${s.quiet ? 'checked' : ''}><span></span></label></div>
      <div class="toggle-row"><div><div class="t">Small space</div><div class="d">Nothing that travels across the room</div></div><label class="switch"><input type="checkbox" data-s="small" aria-label="Small space" ${s.small ? 'checked' : ''}><span></span></label></div>
      <button class="btn btn-block" id="s-easy" style="margin-top:12px">Go easy on: ${esc(EASY_AREAS.filter((a) => s.easy.includes(a.id)).map((a) => a.short.toLowerCase()).join(', ') || 'nothing')}</button>
      <button class="btn btn-block" id="s-mine" style="margin-top:8px">My exercises and combos</button>
      <button class="btn btn-block btn-ghost" id="s-setup" style="margin-top:4px">Run quick setup again</button>
      <div class="field"><div class="label">Get-ready countdown</div><div class="chips" id="s-prep">${[5, 10, 15, 20].map((x) => `<button class="chip" data-v="${x}" aria-pressed="${s.prepSec === x}">${x}s</button>`).join('')}</div></div>
      <div class="toggle-row" style="margin-top:10px"><div><div class="t">Keep screen awake</div><div class="d">${wlSupported ? 'Supported on this device' : 'Not supported here. Set Auto-Lock to Never during workouts.'}</div></div><label class="switch"><input type="checkbox" data-s="wakeLock" ${s.wakeLock ? 'checked' : ''}><span></span></label></div>
      <div class="toggle-row"><div><div class="t">Vibration</div><div class="d">Buzz on round start and end (Android)</div></div><label class="switch"><input type="checkbox" data-s="vibrate" ${s.vibrate ? 'checked' : ''}><span></span></label></div>
    </div>
    <div class="section card">
      <h2>Your data</h2>
      <p class="muted" style="margin:0 0 14px;font-size:14px">Everything stays on this device. Export a backup to move it to another device.</p>
      <div class="actions" style="grid-template-columns:1fr 1fr"><button class="btn" id="d-export">Export</button><label class="btn" for="d-import">Import<input type="file" id="d-import" accept="application/json,.json" hidden></label></div>
      <button class="btn btn-block btn-ghost btn-danger" id="d-clear" style="margin-top:10px">Clear history</button>
      <button class="btn btn-block btn-ghost" id="d-reset" style="margin-top:4px">Reset settings</button>
    </div>
    <p class="hint" style="text-align:center;margin-top:24px">Corner · Boxing coach · v2.3<br>Works offline once installed.</p>
  `;
  // voices
  const sel = $('#s-voice');
  const fillVoices = () => {
    const cur = state.settings.voiceURI;
    sel.innerHTML = '<option value="">Automatic (best available)</option>' + voice.voices.map((x) => `<option value="${esc(x.voiceURI)}" ${x.voiceURI === cur ? 'selected' : ''}>${esc(x.name)} (${esc(x.lang)})</option>`).join('');
  };
  fillVoices(); voice.onvoices = fillVoices;
  sel.onchange = () => { saveSettings({ voiceURI: sel.value }); voice.speak('One, two, three. Slip. Two.'); };

  $$('#s-adj button', v).forEach((b) => b.onclick = () => { saveSettings({ adjust: +b.dataset.v }); $('#s-adj').parentElement.querySelector('output').textContent = TUNE[b.dataset.v]; $$('#s-adj button').forEach((x) => x.setAttribute('aria-pressed', x === b)); });
  $$('[data-s]', v).forEach((i) => i.onchange = () => saveSettings({ [i.dataset.s]: i.checked }));
  const slider = (id, out, key, fmt, after) => {
    const el = $(id); setRangeFill(el);
    el.oninput = () => { setRangeFill(el); $(out).textContent = fmt(+el.value); saveSettings({ [key]: +el.value }); };
    if (after) el.onchange = after;
  };
  slider('#s-vv', '#o-vv', 'voiceVolume', (x) => `${Math.round(x * 100)}%`, () => voice.speak('Hands up.'));
  slider('#s-vr', '#o-vr', 'voiceRate', (x) => `${x.toFixed(2)}×`, () => voice.speak('One, two, roll, two.'));
  slider('#s-sv', '#o-sv', 'soundVolume', (x) => `${Math.round(x * 100)}%`, () => { sound.unlock(); sound.beep(true); });
  const segPick = (id, key, num) => $(id).addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    $$('button', $(id)).forEach((x) => x.setAttribute('aria-pressed', x === b));
    saveSettings({ [key]: num ? +b.dataset.v : b.dataset.v });
  });
  segPick('#s-mot', 'motivation'); segPick('#s-prep', 'prepSec', true); segPick('#s-call', 'callStyle'); segPick('#s-gap', 'callGap', true);
  $('#s-easy').onclick = () => workouts.openEasy(() => { $('#s-easy').textContent = `Go easy on: ${EASY_AREAS.filter((a) => state.settings.easy.includes(a.id)).map((a) => a.short.toLowerCase()).join(', ') || 'nothing'}`; });
  $('#s-mine').onclick = () => workouts.openMine();
  $('#s-setup').onclick = () => workouts.openSetup((ok) => { if (ok) go('home'); });
  $('#t-voice').onclick = () => { voice.unlock(); voice.speak('Round one. Jab, cross, hook. One, two, three. Slip. Two. Good work.'); };
  $('#t-start').onclick = () => { sound.unlock(); sound.bellStart(); };
  $('#t-end').onclick = () => { sound.unlock(); sound.bellEnd(); };
  $('#d-export').onclick = () => {
    const blob = new Blob([store.exportAll()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `corner-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  $('#d-import').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { const n = store.importAll(await f.text()); state.settings = store.getSettings(); applySettings(); syncMine(); toast(`Imported ${n} workout${n === 1 ? '' : 's'}`); route(); } catch (err) { toast(err.message || 'Import failed'); }
  };
  let armed = false;
  $('#d-clear').onclick = (e) => {
    if (!armed) { armed = true; e.currentTarget.textContent = 'Tap again to delete all workouts'; return; }
    store.clearHistory(); toast('History cleared'); route();
  };
  $('#d-reset').onclick = () => { state.settings = { ...DEFAULT_SETTINGS }; store.saveSettings(state.settings); applySettings(); toast('Settings reset'); route(); };
}

// ---------- boot ----------
const workouts = createWorkouts({ $, $$, esc, cap, fmtLen, icon, state, sheet, toast, go, saveSettings, sound, voice, getPresetCfg, buildPreset, startWorkout, setRangeFill });
if (firstVisit) saveSettings({ homePreset: 'beginner20', weekGoal: 3 }); // good to go even if the setup is skipped
route();
if (firstVisit) workouts.openSetup(() => route());
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  window.addEventListener('load', () => {
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
      reg.update().catch(() => {});
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
    }).catch(() => {});
    // A new version took over: reload once so the new files run (never mid-workout).
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloaded || state.live) return;
      reloaded = true; location.reload();
    });
  });
}
navigator.storage?.persist?.().catch(() => {});

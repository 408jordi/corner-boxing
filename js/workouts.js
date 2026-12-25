// Workouts tab: the person's own workouts, the builder, quick setup, "tell Corner what you want", and own exercises and combos.
// app.js passes in its helpers, so this file holds only screens.
import { BLOCK_KINDS, BASE_CONFIG, EASY_AREAS, EXERCISES, GOALS, LEVELS, READY_MADE, REST_FOCUS, STRUCTURED_PRESETS, useMine } from './data.js';
import { presetById, planBlocks, scaleBlocks, blocksForGoal, registerWorkouts, registerDraft } from './structure.js';
import { parseCombo } from './generator.js';
import { understand, describeDraft, ASK_EXAMPLES, CHANGE_EXAMPLES } from './ask.js';
import { store } from './storage.js';

const total = (blocks) => blocks.reduce((t, b) => t + b.min, 0);
const newId = () => `my-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

export function syncMine() {
  const m = store.getMine();
  registerWorkouts(m.workouts); useMine(m);
}

export function createWorkouts(app) {
  const { $, $$, esc, cap, fmtLen, icon, state, sheet, toast, go, saveSettings, sound, voice, getPresetCfg, buildPreset, startWorkout } = app;
  const chips = (key, list, cur) => `<div class="chips" data-k="${key}">${list.map(([v, l]) => `<button class="chip" data-v="${esc(v)}" aria-pressed="${String(cur) === String(v)}">${esc(l)}</button>`).join('')}</div>`;
  const sw = (id, on, t, d) => `<div class="toggle-row"><div><div class="t">${esc(t)}</div><div class="d">${esc(d)}</div></div><label class="switch"><input type="checkbox" id="${id}" aria-label="${esc(t)}" ${on ? 'checked' : ''}><span></span></label></div>`;
  const press = (g, b) => $$('button', g).forEach((x) => x.setAttribute('aria-pressed', x === b));

  // ---------- saving ----------
  function saveWorkout(def) {
    const list = store.getMine().workouts;
    const clean = { id: def.id || newId(), name: def.name.trim().slice(0, 40), blocks: def.blocks.map(({ k, min }) => ({ k, min })), toggles: [], config: { ...def.config, totalMin: total(def.blocks) }, updatedAt: Date.now() };
    const i = list.findIndex((x) => x.id === clean.id);
    if (i >= 0) list[i] = clean; else list.unshift(clean);
    if (!store.saveMine({ workouts: list })) toast('Couldn’t save. This device is out of storage.', 3200);
    store.dropPreset(clean.id); syncMine();
    return clean;
  }
  function freeName(name) {
    const taken = store.getMine().workouts.map((x) => x.name);
    if (!taken.includes(name)) return name;
    let n = 2; while (taken.includes(`${name} ${n}`)) n++;
    return `${name} ${n}`;
  }
  // Any workout as a set of blocks the builder can open. Built-in ones are turned into the nearest blocks.
  const BUILT_IN = { jordi: { mobility: 'mobility', warmup: 'warmup', main: 'boxing', cooldown: 'cooldown' } };
  function asDraft(id) {
    const def = presetById(id); const cfg = getPresetCfg(id);
    const p = planBlocks(def, cfg);
    const blocks = def.blocks[0].k ? scaleBlocks(def.blocks, cfg.totalMin)
      : def.blocks.map((b) => ({ k: b.type === 'format' ? b.format : (BUILT_IN[id] || { warmup: 'warmup', cooldown: 'cooldown' })[b.id], min: Math.round((b.type === 'moves' ? b.sec : p.secs[b.id]) / 60) }));
    const { easy, stance, gear, ...config } = cfg;
    return { name: def.name, blocks, config: { ...config, gear: [], easy: [], totalMin: total(blocks) } };
  }
  const isMine = (id) => store.getMine().workouts.some((x) => x.id === id);
  function edit(id) {
    const d = asDraft(id);
    state.editor = isMine(id) ? { ...d, id } : { ...d, name: freeName(`My ${d.name}`), toHome: state.settings.homePreset === id };
    state.preview = null; go('build');
  }
  function openPreview(id) { state.preview = buildPreset(id); go('train'); }
  const line = (id) => { const c = getPresetCfg(id); return `${c.totalMin} min · ${scaleBlocks(presetById(id).blocks, c.totalMin).filter((b) => !BLOCK_KINDS[b.k].easy).map((b) => BLOCK_KINDS[b.k].name).join(', ') || 'Stretching'}`; };

  // ---------- WORKOUTS TAB ----------
  const askBar = (label = 'Tell me what you want to do') => `<button class="ask-bar" data-ask>${icon.mic}<span><b>${esc(label)}</b><small>Talk or type, like “30 minutes, no jumping”</small></span></button>`;
  function render(v) {
    const mine = store.getMine();
    v.innerHTML = `
      <div class="page-head"><div><div class="eyebrow">Pick one or build your own</div><h1>Workouts</h1></div></div>
      ${askBar()}
      <button class="btn btn-primary btn-block btn-lg" id="w-new" style="margin-top:12px">Build a workout</button>
      <div class="section"><h2>My workouts <small>${mine.workouts.length ? 'Tap to see it' : ''}</small></h2>
        <div class="plan-week">${mine.workouts.map((p) => `<div class="mine-row"><button class="mine-open" data-open="${p.id}"><b>${esc(p.name)}</b><span>${esc(line(p.id))}</span></button><button class="icon-btn" data-menu="${p.id}" aria-label="Options for ${esc(p.name)}">•••</button></div>`).join('')
          || '<p class="muted" style="margin:0">Nothing here yet. Build one, or copy a ready-made one and change it.</p>'}</div></div>
      <div class="section"><h2>Ready-made <small>No equipment</small></h2>
        <div class="presets">${[STRUCTURED_PRESETS.jordi, ...READY_MADE].map((p) => `<button class="preset" data-open="${p.id}"><b>${esc(p.name)}</b><span>${getPresetCfg(p.id).totalMin} min · ${esc(p.id === 'jordi' ? 'Shadowboxing rounds with active rests.' : p.blurb)}</span></button>`).join('')}</div></div>
      <div class="section"><h2>Quick formats</h2>
        <div class="presets three">${Object.values(STRUCTURED_PRESETS).filter((p) => p.formatLabel).map((p) => `<button class="preset" data-open="${p.id}"><b>${esc(p.name)}</b><span>${esc(p.blurb)}</span></button>`).join('')}</div></div>
      <div class="section card"><h2>Make it yours</h2>
        <p class="muted" style="margin:0 0 12px;font-size:14px">Add exercises and combos, and pick what always or never shows up.</p>
        <button class="btn btn-block" id="w-mine">My exercises and combos</button>
        <button class="btn btn-block btn-ghost" id="w-mix" style="margin-top:6px">Mix by category (the old builder)</button></div>`;
    bindAsk(v);
    $('#w-new').onclick = () => { newWorkout(); };
    $('#w-mine').onclick = () => openMine();
    $('#w-mix').onclick = () => go('mix');
    $$('[data-open]', v).forEach((b) => b.onclick = () => openPreview(b.dataset.open));
    $$('[data-menu]', v).forEach((b) => b.onclick = () => openMenu(b.dataset.menu, () => render(v)));
  }
  function newWorkout() {
    if (!state.editor || state.editor.id) {
      const t = 30;
      state.editor = { name: freeName('My workout'), blocks: blocksForGoal(state.settings.goal || 'general', t), config: { ...BASE_CONFIG, level: state.settings.level || BASE_CONFIG.level, totalMin: t } };
    }
    go('build');
  }
  function openMenu(id, done) {
    const p = presetById(id); const home = state.settings.homePreset === id;
    sheet(`<h2>${esc(p.name)}</h2><p class="muted" style="margin:0 0 14px">${esc(line(id))}</p>
      <div class="menu-list"><button class="btn btn-block" data-a="edit">Edit</button><button class="btn btn-block" data-a="copy">Copy</button>
      <button class="btn btn-block" data-a="home" ${home ? 'disabled' : ''}>${home ? 'Already on Home' : 'Put on Home'}</button><button class="btn btn-block btn-ghost btn-danger" data-a="del">Delete</button></div>`, (bd, close) => {
      const on = (a, fn) => { $(`[data-a="${a}"]`, bd).onclick = fn; };
      on('edit', () => { close(); edit(id); });
      on('copy', () => { const d = asDraft(id); saveWorkout({ ...d, name: freeName(`${p.name} copy`) }); close(); done(); toast('Copied'); });
      on('home', () => { saveSettings({ homePreset: id }); close(); toast('It’s now the first thing on Home'); });
      let armed = false;
      on('del', (e) => {
        if (!armed) { armed = true; e.currentTarget.textContent = 'Tap again to delete'; return; }
        store.saveMine({ workouts: store.getMine().workouts.filter((x) => x.id !== id) }); store.dropPreset(id); syncMine();
        if (home) saveSettings({ homePreset: 'jordi' });
        if (state.editor?.id === id) state.editor = null;
        close(); done(); toast('Deleted');
      });
    });
  }

  // ---------- BUILDER ----------
  const planOf = (E) => planBlocks({ blocks: E.blocks }, { ...E.config, totalMin: total(E.blocks) });
  function blockNote(E, plan, i) {
    const b = E.blocks[i]; const kind = BLOCK_KINDS[b.k]; const part = plan.parts[`${b.k}-${i}`];
    if (kind.type === 'rounds') return `${part.rounds} round${part.rounds > 1 ? 's' : ''} of ${fmtLen(part.dur)}`;
    if (kind.type === 'circuit') return `${part.rounds} exercises, ${E.config.work}s each`;
    if (kind.format === 'tabata') return `${part.sets} set${part.sets > 1 ? 's' : ''} of ${part.reps}`;
    return kind.about;
  }
  function renderBuild(v) {
    const E = state.editor;
    if (!E) { newWorkout(); return; }
    const c = E.config;
    const hasRounds = () => E.blocks.some((b) => BLOCK_KINDS[b.k].type === 'rounds');
    const hasCircuit = () => E.blocks.some((b) => BLOCK_KINDS[b.k].type === 'circuit');
    v.innerHTML = `
      <div class="page-head"><div><div class="eyebrow">${E.id ? 'Edit workout' : 'New workout'}</div><h1>Build it</h1></div><button class="btn btn-sm" id="b-back">Back</button></div>
      ${askBar('Change it by talking')}
      <div class="field"><label for="b-name">Name</label><input class="text" id="b-name" maxlength="40" value="${esc(E.name)}" autocomplete="off"></div>
      <div class="field"><label for="b-total">Total time <output id="b-out"></output></label><input type="range" id="b-total" min="10" max="120" step="5" aria-label="Total time in minutes"></div>
      <div class="field"><div class="label">Level</div>${chips('level', LEVELS.map((x) => [x, cap(x)]), c.level)}</div>
      <div class="field"><div class="label">Blocks</div><div class="hint" style="margin:-4px 0 10px">Done top to bottom. The app fills in the combos and exercises.</div>
        <div id="b-list"></div>
        <div class="add-blocks" id="b-add">${Object.entries(BLOCK_KINDS).map(([k, x]) => `<button class="chip" data-add="${k}" aria-label="Add ${esc(x.name)}">+ ${esc(x.name)}</button>`).join('')}</div></div>
      <details class="section card more" id="b-more" ${E.open ? 'open' : ''}><summary>More options</summary>
        <div data-if="rounds">
          <div class="field"><div class="label">Round length</div>${chips('roundSec', [60, 90, 120, 180, 240, 300].map((x) => [x, fmtLen(x)]), c.roundSec)}</div>
          <div class="field"><div class="label">Rest between rounds</div>${chips('restSec', [0, 30, 45, 60, 90, 120].map((x) => [x, x ? fmtLen(x) : 'None']), c.restSec)}</div>
          <div class="field"><div class="label">Type of rest</div>${chips('restType', [['active', 'Active, keep moving'], ['full', 'Full rest'], ['mix', 'Take turns']], c.restType)}</div>
          <div class="field"><div class="label">Active rests work on</div>${chips('restFocus', Object.entries(REST_FOCUS).map(([k, x]) => [k, x.name]), c.restFocus)}</div>
          <div class="field"><div class="label">Water breaks</div>${chips('water', [['0', 'Off'], ...[2, 3, 4, 5].map((x) => [x, `Every ${x} rounds`])], c.water ? c.waterEvery : 0)}</div>
          <div class="field"><div class="label">Intensity</div>${chips('ramp', [['build', 'Starts light, builds'], ['steady', 'Stays steady'], ['intervals', 'Easy, hard, easy']], c.ramp)}</div>
          <div class="field"><div class="label">Combos</div>${chips('comboMode', [['one', 'Same combo all round'], ['mix', 'Mixed'], ['mine', 'Only my combos']], c.comboMode)}</div>
          <div class="field"><div class="label">Combo length</div>${chips('comboLen', [['short', 'Short'], ['normal', 'Normal'], ['long', 'Long']], c.comboLen)}</div>
        </div>
        <div data-if="circuit">
          <div class="field"><div class="label">Time per exercise</div>${chips('work', [20, 30, 40, 45, 60].map((x) => [x, fmtLen(x)]), c.work)}</div>
          <div class="field"><div class="label">Rest between exercises</div>${chips('workRest', [10, 15, 20, 30, 60].map((x) => [x, fmtLen(x)]), c.workRest)}</div>
        </div>
        <div style="margin-top:14px">${sw('b-quiet', c.quiet, 'Quiet', 'No jumping in this workout')}${sw('b-small', c.small, 'Small space', 'Nothing that travels across the room')}</div>
      </details>
      <div class="sticky-cta actions"><button class="btn btn-lg" id="b-see">See it</button><button class="btn btn-primary btn-lg" id="b-save">Save</button></div>`;
    const slider = $('#b-total');
    function drawList() {
      const plan = planOf(E); const t = total(E.blocks); c.totalMin = t;
      $('#b-out').textContent = `${t} min`;
      slider.max = Math.max(120, t); slider.min = Math.min(10, t); slider.value = t; app.setRangeFill(slider);
      $('[data-if="rounds"]').hidden = !hasRounds(); $('[data-if="circuit"]').hidden = !hasCircuit();
      $('#b-list').innerHTML = E.blocks.map((b, i) => { const n = esc(BLOCK_KINDS[b.k].name); return `<div class="block-row${BLOCK_KINDS[b.k].easy ? ' easy' : ''}" data-i="${i}">
        <div class="mv"><button data-act="up" aria-label="Move ${n} up" ${i ? '' : 'disabled'}>▲</button><button data-act="down" aria-label="Move ${n} down" ${i < E.blocks.length - 1 ? '' : 'disabled'}>▼</button></div>
        <div class="nm"><b>${n}</b><span>${esc(blockNote(E, plan, i))}</span></div>
        <div class="st"><button data-act="minus" aria-label="${n}, one minute less" ${b.min > BLOCK_KINDS[b.k].least ? '' : 'disabled'}>−</button><b>${b.min}<small>min</small></b><button data-act="plus" aria-label="${n}, one minute more">+</button></div>
        <button class="rm" data-act="rm" aria-label="Remove ${n}">${icon.x}</button></div>`; }).join('') || '<p class="muted">Add a block to start.</p>';
    }
    drawList();
    bindAsk(v, () => ({ name: E.name, blocks: E.blocks, config: c }), (d) => { Object.assign(E, { blocks: d.blocks, config: d.config, name: d.name || E.name }); renderBuild(v); });
    $('#b-list').onclick = (e) => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      const i = +b.closest('[data-i]').dataset.i; const L = E.blocks; const act = b.dataset.act;
      if (act === 'up') [L[i - 1], L[i]] = [L[i], L[i - 1]];
      if (act === 'down') [L[i + 1], L[i]] = [L[i], L[i + 1]];
      if (act === 'plus') L[i].min++;
      if (act === 'minus') L[i].min--;
      if (act === 'rm') L.splice(i, 1);
      drawList();
      const at = act === 'up' ? i - 1 : act === 'down' ? i + 1 : i; // keep the keyboard where it was
      $(`[data-i="${at}"] [data-act="${act}"]:not(:disabled)`)?.focus({ preventScroll: true });
    };
    $('#b-add').onclick = (e) => {
      const k = e.target.closest('[data-add]')?.dataset.add; if (!k) return;
      const nb = { k, min: BLOCK_KINDS[k].min }; const cool = E.blocks.findIndex((b) => b.k === 'cooldown');
      if (k === 'warmup' || k === 'mobility') E.blocks.unshift(nb); else if (cool >= 0 && k !== 'cooldown') E.blocks.splice(cool, 0, nb); else E.blocks.push(nb);
      drawList(); toast(`${BLOCK_KINDS[k].name} added`);
    };
    slider.oninput = () => { if (E.blocks.length) { E.blocks = scaleBlocks(E.blocks, +slider.value); drawList(); } };
    $('#b-name').oninput = (e) => { E.name = e.target.value; };
    $('#b-more').ontoggle = (e) => { E.open = e.target.open; };
    $$('[data-k]', v).forEach((g) => g.onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return;
      press(g, b); const k = g.dataset.k; const val = b.dataset.v;
      if (k === 'water') { c.water = val !== '0'; if (c.water) c.waterEvery = +val; } else c[k] = /^\d+$/.test(val) ? +val : val;
      if (k === 'comboMode' && val === 'mine' && !store.getMine().combos.length) toast('Add combos under My exercises and combos first', 3000);
      drawList();
    });
    $('#b-quiet').onchange = (e) => { c.quiet = e.target.checked; };
    $('#b-small').onchange = (e) => { c.small = e.target.checked; };
    const ok = () => { if (!E.blocks.length) { toast('Add at least one block'); return false; } return true; };
    $('#b-back').onclick = () => { state.editor = null; go('train'); };
    $('#b-see').onclick = () => { if (!ok()) return; state.preview = tryOut(E); go('train'); };
    $('#b-save').onclick = () => {
      if (!ok()) return;
      const p = saveWorkout({ ...E, name: E.name.trim() || freeName('My workout') });
      const home = E.toHome; // changing the workout on Home puts the new version there
      if (home) saveSettings({ homePreset: p.id });
      state.editor = null; state.preview = null; toast(home ? `${p.name} saved. It’s on Home now.` : `${p.name} saved`); openPreview(p.id);
    };
  }
  // A workout that isn't saved yet, ready to look at or start.
  function tryOut(d) {
    registerDraft({ id: 'draft', name: d.name || 'Your workout', blocks: d.blocks, toggles: [], config: { ...BASE_CONFIG, ...d.config, totalMin: total(d.blocks) } });
    return buildPreset('draft');
  }

  // ---------- TELL CORNER ----------
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  function bindAsk(root, getDraft = () => null, onChange = null) { $$('[data-ask]', root).forEach((b) => b.onclick = () => openAsk(getDraft(), onChange)); }
  const bindTalk = (el, getDraft, onChange) => { el.onclick = () => openAsk(getDraft(), onChange); };
  function openAsk(start = null, onChange = null) {
    let draft = start; let rec = null; let spoken = false;
    const examples = draft ? CHANGE_EXAMPLES : ASK_EXAMPLES;
    sheet(`<h2>${draft ? 'What should I change?' : 'What do you want to do?'}</h2>
      <div class="ask-log" id="a-log" role="log" aria-live="polite"></div>
      <div class="chips ask-ex" id="a-ex">${examples.map((x) => `<button class="chip" data-x="${esc(x)}">${esc(x)}</button>`).join('')}</div>
      <div id="a-draft"></div>
      <form class="ask-form" id="a-form"><input class="text" id="a-text" placeholder="Type it here" aria-label="What you want" autocomplete="off" enterkeyhint="send">
        ${SR ? `<button type="button" class="icon-btn" id="a-mic" aria-label="Talk" aria-pressed="false">${icon.mic}</button>` : ''}<button class="btn btn-primary" id="a-send">Send</button></form>
      <p class="hint" id="a-hint">${SR ? 'Tap the microphone to talk. Your browser turns your voice into text, and may use the internet for that.' : 'To talk, use the microphone on your phone’s keyboard.'} Free, and it only does workouts.</p>`, (bd, close) => {
      const log = (who, text) => { const p = document.createElement('p'); p.className = who; p.textContent = text; $('#a-log', bd).appendChild(p); p.scrollIntoView({ block: 'nearest' }); };
      const stopMic = () => { rec?.abort(); rec = null; $('#a-mic', bd)?.setAttribute('aria-pressed', 'false'); };
      const done = () => { stopMic(); close(); };
      bd.addEventListener('click', (e) => { if (e.target === bd) stopMic(); });
      const save = (name) => { const p = saveWorkout({ ...draft, id: null, name: name || draft.name || freeName('My workout') }); done(); state.preview = null; toast(`${p.name} saved`); openPreview(p.id); };
      const begin = () => { const w = tryOut(draft); done(); state.preview = null; startWorkout(w); };
      const show = () => {
        if (!draft) return;
        $('#a-draft', bd).innerHTML = `<div class="ask-draft"><b>${total(draft.blocks)} min</b><span>${esc(describeDraft(draft).replace(/^\d+ minutes: /, ''))}</span>
          <div class="actions" style="grid-template-columns:${onChange ? '1fr' : '1fr 1fr 1fr'};margin-top:10px">${onChange ? '<button class="btn btn-primary" id="a-use">Use this</button>' : '<button class="btn" id="a-see">See it</button><button class="btn" id="a-save">Save</button><button class="btn btn-primary" id="a-go">Start</button>'}</div></div>`;
        if (onChange) $('#a-use', bd).onclick = () => { onChange(draft); done(); };
        else { $('#a-see', bd).onclick = () => { state.preview = tryOut(draft); done(); go('train'); }; $('#a-save', bd).onclick = () => save(); $('#a-go', bd).onclick = begin; }
      };
      function send(text) {
        if (!text.trim()) return;
        log('me', text); $('#a-ex', bd).hidden = true;
        const r = understand(text, draft, { level: state.settings.level || BASE_CONFIG.level, goal: state.settings.goal || 'general' });
        if (r.stop) { log('app', r.say); voice.speak(r.say); return; }
        if (r.settings) saveSettings(r.settings);
        if (r.combos?.length) { const m = store.getMine(); store.saveMine({ combos: [...new Set([...m.combos, ...r.combos])] }); syncMine(); }
        const changed = r.draft && r.draft !== draft;
        draft = r.draft || draft;
        if (r.say) { log('app', r.say); if (spoken) voice.speak(r.say); }
        if (changed) show();
        if (!r.action) return;
        if (!draft) { log('app', 'Tell me what kind of workout first.'); return; }
        if (r.saveAs) draft = { ...draft, name: r.saveAs };
        if (onChange) { onChange(draft); done(); return; }
        if (r.action === 'save') save(r.saveAs); else begin();
      }
      $('#a-form', bd).onsubmit = (e) => { e.preventDefault(); voice.unlock(); spoken = false; const i = $('#a-text', bd); const t = i.value; i.value = ''; send(t); };
      $('#a-ex', bd).onclick = (e) => { const x = e.target.closest('[data-x]'); if (x) { spoken = false; send(x.dataset.x); } };
      if (SR) $('#a-mic', bd).onclick = () => {
        if (rec) { rec.stop(); return; }
        sound.unlock(); voice.unlock(); voice.cancel();
        const box = $('#a-text', bd); const mic = $('#a-mic', bd); let heard = '';
        rec = new SR(); rec.lang = 'en-US'; rec.interimResults = true; rec.maxAlternatives = 1;
        rec.onresult = (e) => { heard = [...e.results].map((x) => x[0].transcript).join(' '); box.value = heard; };
        rec.onerror = (e) => {
          const why = { 'not-allowed': 'The microphone is blocked. Allow it in your browser settings, or type instead.', 'service-not-allowed': 'Voice isn’t available here. Type instead, or use the microphone on your keyboard.', 'no-speech': 'I didn’t hear anything. Tap the microphone and try again.', 'audio-capture': 'I can’t find a microphone. Type instead.', network: 'Voice needs internet here. Type instead.' }[e.error];
          if (why) log('app', why);
        };
        rec.onend = () => { rec = null; mic.setAttribute('aria-pressed', 'false'); box.placeholder = 'Type it here'; if (heard && bd.isConnected) { box.value = ''; spoken = true; send(heard); } };
        mic.setAttribute('aria-pressed', 'true'); box.value = ''; box.placeholder = 'Listening…';
        try { rec.start(); } catch { rec = null; mic.setAttribute('aria-pressed', 'false'); }
      };
      if (draft) show();
    });
  }

  // ---------- QUICK SETUP ----------
  function openSetup(done) {
    const s = state.settings;
    const a = { goal: s.goal || 'general', time: 30, level: s.level || 'beginner', stance: s.stance || 'orthodox', easy: [...s.easy] };
    const steps = [
      ['What’s your main goal?', () => `<div class="big-choice" data-pick="goal">${GOALS.map((g) => `<button data-v="${g.id}" aria-pressed="${a.goal === g.id && !!s.goal}">${esc(g.name)}</button>`).join('')}</div>`],
      ['How long, and what level?', () => `<div class="field"><div class="label">Time</div>${chips('time', [10, 20, 30, 45, 60].map((x) => [x, `${x} min`]), a.time)}</div><div class="field"><div class="label">Level</div>${chips('level', LEVELS.map((x) => [x, cap(x)]), a.level)}</div>`],
      ['Which hand do you write with?', () => '<p class="muted" style="margin:0 0 12px">So combos match your stance. You can switch it later.</p><div class="big-choice" data-pick="stance"><button data-v="orthodox">Right hand<small>Left hand leads (orthodox)</small></button><button data-v="southpaw">Left hand<small>Right hand leads (southpaw)</small></button></div>'],
      ['Anything to go easy on?', () => `<p class="muted" style="margin:0 0 12px">I’ll swap in gentler exercises. Leave it empty if you’re good.</p><div class="chips" id="q-easy">${EASY_AREAS.map((x) => `<button class="chip" data-v="${x.id}" aria-pressed="${a.easy.includes(x.id)}">${esc(x.short)}</button>`).join('')}</div><p class="hint">Stop if anything hurts. This app doesn’t give medical advice.</p>`],
    ];
    let n = 0;
    sheet('<div id="q"></div>', (bd, close) => {
      bd.classList.add('setup');
      const leave = () => { close(); done(false); };
      bd.addEventListener('click', (e) => { if (e.target === bd) done(false); });
      const finishUp = () => {
        saveSettings({ goal: a.goal, level: a.level, stance: a.stance, easy: a.easy });
        const blocks = blocksForGoal(a.goal, a.time); const g = GOALS.find((x) => x.id === a.goal);
        const p = saveWorkout({ name: freeName('My workout'), blocks, config: { ...BASE_CONFIG, ...(a.level === 'beginner' ? { roundSec: 120, restType: 'full', work: 30, workRest: 30 } : {}), ...g.config, level: a.level } });
        saveSettings({ homePreset: p.id });
        close(); done(true); toast('Your workout is ready');
      };
      const draw = () => {
        const last = n === steps.length - 1;
        $('#q', bd).innerHTML = `<div class="q-top"><span class="eyebrow">Quick setup · ${n + 1} of ${steps.length}</span><button class="link" id="q-skip">Skip</button></div><h2>${esc(steps[n][0])}</h2>${steps[n][1]()}
          <div class="actions" style="margin-top:22px;grid-template-columns:${n ? '1fr 2fr' : '1fr'}">${n ? '<button class="btn" id="q-back">Back</button>' : ''}${steps[n][1]().includes('big-choice') ? '' : `<button class="btn btn-primary" id="q-next">${last ? 'Done' : 'Next'}</button>`}</div>`;
        $('#q-skip', bd).onclick = leave;
        const next = () => { if (last) finishUp(); else { n++; draw(); } };
        if ($('#q-back', bd)) $('#q-back', bd).onclick = () => { n--; draw(); };
        if ($('#q-next', bd)) $('#q-next', bd).onclick = next;
        $$('[data-pick] button', bd).forEach((b) => b.onclick = () => { a[b.parentElement.dataset.pick] = b.dataset.v; next(); });
        $$('[data-k]', bd).forEach((g) => g.onclick = (e) => { const b = e.target.closest('button'); if (b) { press(g, b); a[g.dataset.k] = g.dataset.k === 'time' ? +b.dataset.v : b.dataset.v; } });
        $$('#q-easy button', bd).forEach((b) => b.onclick = () => { const on = !a.easy.includes(b.dataset.v); a.easy = on ? [...a.easy, b.dataset.v] : a.easy.filter((x) => x !== b.dataset.v); b.setAttribute('aria-pressed', on); });
      };
      draw();
    });
  }

  // ---------- SORE AREAS ----------
  function openEasy(done) {
    const cur = () => state.settings.easy;
    sheet(`<h2>Go easy on…</h2><p class="muted" style="margin:0 0 14px">Gentler exercises get swapped in, in every workout, until you turn it off.</p>
      <div id="e-list">${EASY_AREAS.map((a) => sw(`e-${a.id}`, cur().includes(a.id), a.short, a.note)).join('')}</div>
      <p class="hint">Stop if anything hurts. This app doesn’t give medical advice.</p><button class="btn btn-primary btn-block btn-lg" id="e-ok" style="margin-top:12px">Done</button>`, (bd, close) => {
      EASY_AREAS.forEach((a) => { $(`#e-${a.id}`, bd).onchange = (e) => { saveSettings({ easy: e.target.checked ? [...cur(), a.id] : cur().filter((x) => x !== a.id) }); done?.(); }; });
      $('#e-ok', bd).onclick = close;
    });
  }

  // ---------- MY EXERCISES, COMBOS, ALWAYS / NEVER ----------
  const GROUPS = [['cardio', 'Cardio'], ['core', 'Core'], ['legs', 'Legs'], ['upper', 'Upper body'], ['full', 'Full body']];
  const names = () => [...new Set(['calisthenics', 'strength', 'conditioning', 'mobility', 'cooldown'].flatMap((c) => EXERCISES[c].map((e) => e.name)))].sort();
  const safeLink = (u) => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };
  function openMine() {
    sheet('<div id="m"></div>', (bd, close) => {
      const draw = () => {
        const m = store.getMine(); const s = state.settings;
        const pills = (key) => s[key].map((n) => `<button class="chip pill" data-un="${key}" data-n="${esc(n)}" aria-label="Remove ${esc(n)}">${esc(n)} ✕</button>`).join('') || '<span class="muted" style="font-size:14px">None</span>';
        $('#m', bd).innerHTML = `<h2>My exercises</h2>
          ${m.exercises.map((e, i) => `<div class="mine-row"><div class="mine-open"><b>${esc(e.name)}</b><span>${esc(GROUPS.find(([k]) => k === e.group)?.[1])} · ${e.where === 'warmup' ? 'Warm-up' : e.where === 'rest' ? 'Active rests and circuits' : 'Everywhere'}${e.link ? ` · <a href="${esc(e.link)}" target="_blank" rel="noopener">Watch</a>` : ''}</span></div><button class="icon-btn" data-ed="${i}" aria-label="Edit ${esc(e.name)}">•••</button></div>`).join('') || '<p class="muted" style="margin:0 0 10px;font-size:14px">Add any move you like and the app mixes it in.</p>'}
          <button class="btn btn-block" id="m-add" style="margin-top:8px">Add an exercise</button>
          <h2 style="margin-top:26px">My combos</h2>
          <div class="chips">${m.combos.map((x, i) => `<button class="chip pill" data-cx="${i}" aria-label="Remove ${esc(x)}">${esc(x)} ✕</button>`).join('')}</div>
          <form class="ask-form" id="m-cf" style="margin-top:10px"><input class="text" id="m-combo" placeholder="1-2-3 or 1-2-slip-2" aria-label="New combo" autocomplete="off" autocapitalize="off"><button class="btn">Add</button></form>
          <p class="hint">Use 1 to 6, add b for body (2b), and slip, roll, duck, block, parry, catch or pull.</p>
          <h2 style="margin-top:26px">Always include</h2><div class="chips">${pills('always')}</div>
          <h2 style="margin-top:20px">Never show</h2><div class="chips">${pills('never')}</div>
          <form class="ask-form" id="m-lf" style="margin-top:12px"><select id="m-ex" aria-label="Exercise">${names().map((n) => `<option>${esc(n)}</option>`).join('')}</select><button class="btn" data-to="always">Always</button><button class="btn" data-to="never">Never</button></form>
          <button class="btn btn-primary btn-block btn-lg" id="m-ok" style="margin-top:20px">Done</button>`;
        $('#m-add', bd).onclick = () => openExercise(null, draw);
        $$('[data-ed]', bd).forEach((b) => b.onclick = () => openExercise(+b.dataset.ed, draw));
        $$('[data-cx]', bd).forEach((b) => b.onclick = () => { store.saveMine({ combos: m.combos.filter((_, i) => i !== +b.dataset.cx) }); syncMine(); draw(); });
        $('#m-cf', bd).onsubmit = (e) => {
          e.preventDefault();
          const raw = $('#m-combo', bd).value.trim().toLowerCase(); const items = parseCombo(raw);
          // every part has to be understood, so a typo doesn't become a different combo
          if (!items || !raw.split(/[\s\-,/]+/).filter(Boolean).every((t) => parseCombo(t) || t === 'body')) { toast('I can’t read that. Try 1-2-3 or 1-2-slip-2.', 3000); return; }
          const text = items.map((x) => (x.type === 'p' ? `${x.n}${x.body ? 'b' : ''}` : x.key)).join('-');
          store.saveMine({ combos: [...new Set([...m.combos, text])] }); syncMine(); draw(); $('#m-combo', bd).focus();
        };
        $('#m-lf', bd).onsubmit = (e) => {
          e.preventDefault(); const to = e.submitter?.dataset.to || 'always'; const other = to === 'always' ? 'never' : 'always'; const n = $('#m-ex', bd).value;
          saveSettings({ [to]: [...new Set([...s[to], n])], [other]: s[other].filter((x) => x !== n) }); draw();
        };
        $$('[data-un]', bd).forEach((b) => b.onclick = () => { const k = b.dataset.un; saveSettings({ [k]: s[k].filter((x) => x !== b.dataset.n) }); draw(); });
        $('#m-ok', bd).onclick = close;
      };
      draw();
    });
  }
  function openExercise(i, done) {
    const m = store.getMine(); const old = i == null ? null : m.exercises[i];
    const e = { name: '', note: '', link: '', group: 'cardio', heat: 2, where: '', loud: false, arms: false, ...old };
    sheet(`<h2>${old ? 'Edit exercise' : 'Add an exercise'}</h2>
      <div class="field"><label for="x-name">Name</label><input class="text" id="x-name" maxlength="40" value="${esc(e.name)}" autocomplete="off"></div>
      <div class="field"><label for="x-note">Note the coach says</label><input class="text" id="x-note" maxlength="90" placeholder="Keep your hips low" value="${esc(e.note)}" autocomplete="off"></div>
      <div class="field"><div class="label">Works on</div>${chips('group', GROUPS, e.group)}</div>
      <div class="field"><div class="label">Where it goes</div>${chips('where', [['', 'Everywhere'], ['warmup', 'Warm-up'], ['rest', 'Active rests and circuits']], e.where || '')}</div>
      <div class="field"><div class="label">How hard</div>${chips('heat', [[1, 'Easy'], [2, 'Medium'], [3, 'Hard']], e.heat)}</div>
      <div style="margin-top:10px">${sw('x-loud', e.loud, 'It has jumping', 'Left out in quiet mode')}${sw('x-arms', e.arms, 'It puts weight on the arms', 'Left out when an arm or wrist is sore')}</div>
      <div class="field"><label for="x-link">Instagram or video link (optional)</label><input class="text" id="x-link" type="url" placeholder="https://instagram.com/…" value="${esc(e.link)}" autocomplete="off"></div>
      <button class="btn btn-primary btn-block btn-lg" id="x-save" style="margin-top:20px">Save</button>${old ? '<button class="btn btn-block btn-ghost btn-danger" id="x-del" style="margin-top:6px">Delete</button>' : ''}`, (bd, close) => {
      $$('[data-k]', bd).forEach((g) => g.onclick = (ev) => { const b = ev.target.closest('button'); if (b) { press(g, b); e[g.dataset.k] = g.dataset.k === 'heat' ? +b.dataset.v : b.dataset.v; } });
      const put = (list) => { store.saveMine({ exercises: list }); syncMine(); close(); done(); };
      $('#x-save', bd).onclick = () => {
        const name = $('#x-name', bd).value.trim(); const link = $('#x-link', bd).value.trim();
        if (!name) { toast('Give it a name'); return; }
        if (name.toLowerCase() !== old?.name.toLowerCase() && names().some((n) => n.toLowerCase() === name.toLowerCase())) { toast('There’s already an exercise with that name'); return; }
        if (link && !safeLink(link)) { toast('That link doesn’t look right. Use the full address.'); return; }
        const next = { ...e, name, note: $('#x-note', bd).value.trim(), link: link ? safeLink(link) : '', where: e.where || undefined, loud: $('#x-loud', bd).checked, arms: $('#x-arms', bd).checked };
        put(old ? m.exercises.map((x, k) => (k === i ? next : x)) : [...m.exercises, next]);
      };
      if (old) $('#x-del', bd).onclick = () => put(m.exercises.filter((_, k) => k !== i));
    });
  }

  return { render, renderBuild, askBar, bindAsk, bindTalk, openSetup, openEasy, openMine, edit, asDraft, saveWorkout, freeName, tryOut, isMine };
}

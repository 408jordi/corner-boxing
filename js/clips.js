// Your own clips: videos you record or pick from your camera roll, trimmed to just the move,
// stored on this device (IndexedDB) and played with a plain <video> tag. No ads, works offline.
const DB = 'corner-clips';
const STORE = 'clips';
let dbp = null;
function db() {
  if (!dbp) {
    dbp = new Promise((res, rej) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => res(r.result);
      r.onerror = () => { dbp = null; rej(r.error); };
    });
  }
  return dbp;
}
async function tx(mode, fn) {
  const d = await db();
  return new Promise((res, rej) => {
    const t = d.transaction(STORE, mode);
    const out = fn(t.objectStore(STORE));
    t.oncomplete = () => res(out?.result);
    t.onerror = () => rej(t.error);
  });
}

// Keys of saved clips, kept in memory so the app can pick videos without waiting.
export const clipKeys = new Set();
export const clipsReady = tx('readonly', (s) => s.getAllKeys())
  .then((keys) => { (keys || []).forEach((k) => clipKeys.add(k)); })
  .catch(() => {});

export const getClip = (key) => tx('readonly', (s) => s.get(key));
export async function saveClip(key, rec) { await tx('readwrite', (s) => s.put(rec, key)); clipKeys.add(key); }
export async function deleteClip(key) { await tx('readwrite', (s) => s.delete(key)); clipKeys.delete(key); }

// Play a saved clip in `el`, looping only between start and end. Returns a stop function.
export function playClip(el, key) {
  let url = null; let dead = false;
  const v = document.createElement('video');
  v.muted = true; v.loop = true; v.playsInline = true; v.autoplay = true;
  v.setAttribute('playsinline', ''); v.setAttribute('muted', '');
  el.appendChild(v);
  getClip(key).then((rec) => {
    if (dead || !rec) return;
    url = URL.createObjectURL(rec.blob);
    const start = rec.start || 0; const end = rec.end || 0;
    v.addEventListener('loadedmetadata', () => { v.currentTime = start; v.play().catch(() => {}); });
    v.addEventListener('timeupdate', () => { if (end && v.currentTime >= end) { v.currentTime = start; v.play().catch(() => {}); } });
    v.addEventListener('ended', () => { v.currentTime = start; v.play().catch(() => {}); });
    v.src = url;
  });
  return () => { dead = true; v.pause(); v.removeAttribute('src'); v.load(); if (url) URL.revokeObjectURL(url); };
}

// ---------- AI move clips, chained into any combo ----------
// One short clip per single move (same boxer, same angle), shipped with the app in /clips.
// A combo like 1-2-3 plays jab -> cross -> hook back to back, then loops.
export const MOVE_CLIPS = {
  // filled in when the clips are generated, e.g. p1: 'clips/p1.mp4'
};
const base = (t) => t.replace(/b$/, '');
// A move has a clip if you recorded one for it, or the app ships one.
const hasMove = (t) => clipKeys.has(t) || clipKeys.has(base(t)) || !!MOVE_CLIPS[t] || !!MOVE_CLIPS[base(t)];
export function canChain(tokens) {
  return !!tokens?.length && tokens.every(hasMove);
}
async function moveSource(t) {
  if (t.startsWith('file:')) return { url: t.slice(5), start: 0, end: 0 };
  if (t.startsWith('own:')) {
    const rec = await getClip(t.slice(4));
    if (rec) return { url: URL.createObjectURL(rec.blob), start: rec.start || 0, end: rec.end || 0, own: true };
  }
  for (const k of [t, base(t)]) {
    if (clipKeys.has(k)) {
      const rec = await getClip(k);
      if (rec) return { url: URL.createObjectURL(rec.blob), start: rec.start || 0, end: rec.end || 0, own: true };
    }
  }
  const f = MOVE_CLIPS[t] || MOVE_CLIPS[base(t)];
  return { url: f, start: 0, end: 0 };
}
// Plays each move's clip back to back (only its trimmed part), then loops the whole combo.
export function playChain(el, tokens) {
  let dead = false; let i = 0; let cur = null; let timer = null;
  const parts = [];
  Promise.all(tokens.map(moveSource)).then((srcs) => {
    if (dead) return;
    const byUrl = new Map();
    srcs.forEach((src) => {
      let v = byUrl.get(src.url);
      if (!v) {
        v = document.createElement('video');
        v.muted = true; v.playsInline = true; v.preload = 'auto';
        v.setAttribute('playsinline', ''); v.setAttribute('muted', '');
        v.src = src.url; v.className = 'chain'; v.hidden = true;
        el.appendChild(v); byUrl.set(src.url, v);
      }
      parts.push({ v, ...src });
    });
    const next = () => {
      if (dead) return;
      const p = parts[i % parts.length]; i++;
      if (cur && cur !== p.v) { cur.pause(); cur.hidden = true; }
      cur = p.v; p.v.hidden = false;
      p.v.currentTime = p.start;
      p.v.play().catch(() => {});
      clearInterval(timer);
      const stopAt = p.end || 0;
      timer = setInterval(() => {
        if (dead) return;
        if ((stopAt && p.v.currentTime >= stopAt) || p.v.ended) { clearInterval(timer); next(); }
      }, 60);
    };
    next();
  });
  return () => {
    dead = true; clearInterval(timer);
    parts.forEach((p) => { p.v.pause(); if (p.own) URL.revokeObjectURL(p.url); p.v.removeAttribute('src'); p.v.load(); });
  };
}

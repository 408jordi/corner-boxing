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

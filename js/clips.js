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

// YouTube IFrame API, shared with videos.js
let ytReady = null;
export function loadYT() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!ytReady) {
    ytReady = new Promise((res, rej) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { prev?.(); res(window.YT); };
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.onerror = () => { ytReady = null; rej(new Error('yt')); };
      document.head.appendChild(s);
    });
  }
  return ytReady;
}

// Pasted YouTube links with a start and end (e.g. "yt:ID@12.5-14") can stand in for a single move.
let linkLookup = () => null;
export function setLinkLookup(fn) { linkLookup = fn; }
export function parseTimedLink(v) {
  const m = /^yt:([\w-]{11})@([\d.]+)-([\d.]+)$/.exec(v || '');
  return m ? { id: m[1], start: +m[2], end: +m[3] } : null;
}
const timedLink = (t) => parseTimedLink(linkLookup(t)) || parseTimedLink(linkLookup(base(t)));

// A move has a clip if you recorded one, saved a timed YouTube link, or the app ships one.
const hasMove = (t) => clipKeys.has(t) || clipKeys.has(base(t)) || !!timedLink(t) || !!MOVE_CLIPS[t] || !!MOVE_CLIPS[base(t)];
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
  const yt = timedLink(t);
  if (yt) return { yt: yt.id, url: `yt:${yt.id}`, start: yt.start, end: yt.end };
  const f = MOVE_CLIPS[t] || MOVE_CLIPS[base(t)];
  return { url: f, start: 0, end: 0 };
}

// Wraps a <video> or a YouTube player behind one small interface.
function videoPart(el, url) {
  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.preload = 'auto';
  v.setAttribute('playsinline', ''); v.setAttribute('muted', '');
  v.src = url; v.className = 'chain'; v.hidden = true;
  el.appendChild(v);
  return {
    show(on) { v.hidden = !on; }, play(t) { v.currentTime = t; v.play().catch(() => {}); }, pause() { v.pause(); },
    time() { return v.currentTime; }, ended() { return v.ended; },
    destroy() { v.pause(); v.removeAttribute('src'); v.load(); },
  };
}
function ytPart(el, id) {
  const box = document.createElement('div'); box.className = 'chain'; box.hidden = true;
  const holder = document.createElement('div'); box.appendChild(holder); el.appendChild(box);
  let player = null; let want = null; let ready = false;
  loadYT().then((YT) => {
    player = new YT.Player(holder, {
      videoId: id, width: '100%', height: '100%', host: 'https://www.youtube-nocookie.com',
      playerVars: { autoplay: 0, mute: 1, controls: 0, disablekb: 1, fs: 0, iv_load_policy: 3, modestbranding: 1, playsinline: 1, rel: 0 },
      events: { onReady: (e) => { ready = true; e.target.mute(); if (want != null) { e.target.seekTo(want, true); e.target.playVideo(); } } },
    });
  }).catch(() => {});
  return {
    show(on) { box.hidden = !on; },
    play(t) { want = t; if (ready) { player.seekTo(t, true); player.playVideo(); } },
    pause() { if (ready) player.pauseVideo(); },
    time() { return ready ? player.getCurrentTime() : -1; },
    ended() { return ready && player.getPlayerState() === 0; },
    destroy() { try { player?.destroy(); } catch { /* gone */ } },
  };
}

// Plays each move's clip back to back (only its trimmed part), then loops the whole combo.
export function playChain(el, tokens) {
  let dead = false; let i = 0; let cur = null; let timer = null;
  const parts = []; const made = new Map();
  Promise.all(tokens.map(moveSource)).then((srcs) => {
    if (dead) return;
    srcs.forEach((src) => {
      let pl = made.get(src.url);
      if (!pl) { pl = src.yt ? ytPart(el, src.yt) : videoPart(el, src.url); made.set(src.url, pl); }
      parts.push({ pl, ...src });
    });
    const next = () => {
      if (dead) return;
      const p = parts[i % parts.length]; i++;
      if (cur && cur !== p.pl) { cur.pause(); cur.show(false); }
      cur = p.pl; p.pl.show(true);
      p.pl.play(p.start);
      clearInterval(timer);
      const started = Date.now();
      timer = setInterval(() => {
        if (dead) return;
        const t = p.pl.time();
        // a YouTube part that never starts (blocked, offline) is skipped after 8 s
        if ((p.end && t >= p.end) || p.pl.ended() || (t < 0 && Date.now() - started > 8000)) { clearInterval(timer); next(); }
      }, 60);
    };
    next();
  });
  return () => {
    dead = true; clearInterval(timer);
    made.forEach((pl) => pl.destroy());
    parts.forEach((p) => { if (p.own) URL.revokeObjectURL(p.url); });
  };
}

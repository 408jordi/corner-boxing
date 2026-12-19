import { playClip, playChain } from './clips.js';

// Pro clip library: short vertical clips (YouTube Shorts) of each punch, defence move and combo,
// played muted, looping, with the player controls hidden. They need internet.
// Anyone can swap a clip for their own YouTube, Shorts or TikTok link in the Technique tab;
// custom links are saved in settings.customVideos by key as "yt:<id>" or "tt:<id>".

// Key format: 'p1'..'p6', 'p3b' (body), 'd:slip', 'm:Pivot', 'c:1-2-3'.
const S = (id, title) => ({ id, title, src: 'yt', short: true });
const W = (id, title) => ({ id, title, src: 'yt', short: false });
export const VIDEOS = {
  p1: S('G6ByRclVrmc', 'The jab'),
  p2: S('kQhk8kOYAoQ', 'The right cross'),
  p3: S('-R383f95Lpc', 'The lead hook'),
  p4: S('QyeMMHhpW1s', 'The rear hook'),
  p5: S('T6ge-COod2k', 'The uppercut'),
  p6: S('T6ge-COod2k', 'The uppercut'),
  p3b: S('B5xw_5Ff6C4', 'Lead hook to the body'),
  p4b: W('KAF-9TQBg-U', 'Rear hook to the body'),
  'd:slip': S('7e6_8Nom3d8', 'Slip and counter'),
  'd:slipslip': S('7e6_8Nom3d8', 'Slip and counter'),
  'd:roll': S('HkCw5Pft1Nk', 'Bob and weave'),
  'd:rollroll': S('HkCw5Pft1Nk', 'Bob and weave'),
  'd:duck': S('3jH3ZaJbwWQ', 'Slip and roll'),
  'm:Pivot': S('Z6VI4KDRmng', 'Pivot'),
  'm:Pivot left': S('Z6VI4KDRmng', 'Pivot'),
  'm:Pivot right': S('Z6VI4KDRmng', 'Pivot'),
  'c:1-2': S('tZLdysZEhq8', '1-2 · Jab, cross'),
  'c:1-1-2': S('UsL8kN06KrA', '1-1-2 · Jab, jab, cross'),
  'c:1-2-3': { id: 'clips/1-2-3.mp4', src: 'file', short: true, title: '1-2-3 · Jab, cross, hook (AI demo)' },
  'c:1-3-2': S('aZ58CspEU9w', '1-3-2 · Jab, hook, cross'),
  'c:1-1-2-3': S('gNX3IA4Ag1Y', '1-1-2-3 · Jab, jab, cross, hook'),
  'c:1-2-3-5': S('s3uVw1-Y6NA', '1-2-3-5 · Jab, cross, hook, uppercut'),
  'c:1-5-3-2': S('FaRfAnPLrw4', '1-5-3-2 · Jab, uppercut, hook, cross'),
  'c:1-1-2-3-5': S('bIpQUla2Xck', '1-1-2-3-5 · Five-punch combo'),
  'c:1-6-3': S('Tq0BYu9TSRQ', '1-6-3 · Jab, uppercut, hook'),
  'c:2-3-2': S('ECgDCE7mwCE', '2-3-2 · Cross, hook, cross'),
  'c:3-2-3': S('i2GlhlfHE98', '3-2-3 · Hook, cross, hook'),
  'c:1-2-3-2': W('LKxMYyHIpH8', '1-2-3-2 · Jab, cross, hook, cross'),
};

// Punch-only combos that have their own clip (used to pick same-combo rounds).
export const CLIP_COMBOS = Object.keys(VIDEOS).filter((k) => k.startsWith('c:')).map((k) => k.slice(2).split('-').map(Number));

// Pasted link -> "yt:<id>" / "tt:<id>", or null. TikTok short links (tiktok.com/t/…, vm.tiktok.com)
// are resolved with TikTok's public oEmbed endpoint.
export async function parseVideoLink(url) {
  const s = String(url || '').trim();
  if (/^[\w-]{11}$/.test(s)) return `yt:${s}`;
  const yt = s.match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})/);
  if (yt) return `yt:${yt[1]}`;
  const tt = s.match(/tiktok\.com\/.*?(?:video|v|embed(?:\/v2)?|player\/v1)\/(\d{8,})/);
  if (tt) return `tt:${tt[1]}`;
  if (/tiktok\.com\//.test(s)) {
    try {
      const r = await fetch(`https://www.tiktok.com/oembed?url=${encodeURIComponent(s)}`);
      const j = await r.json();
      const id = String(j.html || '').match(/data-video-id="(\d+)"/)?.[1] || String(j.embed_product_id || '');
      if (/^\d{8,}$/.test(id)) return `tt:${id}`;
    } catch { /* fall through */ }
  }
  return null;
}

// Stored custom value -> video object. Old saves are a bare YouTube id.
export function fromStored(v) {
  if (!v) return null;
  const i = v.indexOf(':');
  const [src, id] = i > 0 ? [v.slice(0, i), v.slice(i + 1)] : ['yt', v];
  return { id, src, short: true, title: src === 'local' ? 'Your clip' : 'Your video', custom: true };
}

const comboKey = (tokens) => `c:${tokens.map((t) => t.replace(/^p/, '')).join('-')}`;

// Best clip for a list of action tokens (e.g. ['p1','p2','p3']).
// Exact combo first, then the longest combo the sequence starts with, then a single move in it.
export function videoFor(tokens, custom = {}) {
  const get = (k) => (custom[k] ? { ...fromStored(custom[k]), key: k } : VIDEOS[k] ? { ...VIDEOS[k], key: k } : null);
  if (!tokens?.length) return null;
  const punches = tokens.every((t) => /^p[1-6]$/.test(t));
  if (tokens.length > 1 && punches) {
    for (let n = tokens.length; n >= 2; n--) {
      const v = get(comboKey(tokens.slice(0, n)));
      if (v) return v;
    }
  }
  if (tokens.length === 1) return get(tokens[0]) || get(tokens[0].replace(/b$/, ''));
  for (const t of tokens) {
    const v = get(t) || get(t.replace(/b$/, ''));
    if (v && !(t === 'p1' && tokens.length > 1)) return v; // skip the jab when there is something more specific
  }
  return get(tokens[0]);
}

export function keyFor(tokens) {
  if (tokens.length === 1) return tokens[0];
  return tokens.every((t) => /^p[1-6]b?$/.test(t)) ? comboKey(tokens) : `c:${tokens.join('-')}`;
}

// Embed URL: muted autoplay loop with the player chrome hidden as far as each site allows.
export function embedUrl(v, { autoplay = true, mute = true } = {}) {
  if (v.src === 'tt') {
    const q = new URLSearchParams({ loop: '1', autoplay: autoplay ? '1' : '0', muted: mute ? '1' : '0', controls: '0', progress_bar: '0', play_button: '0', volume_control: '0', fullscreen_button: '0', timestamp: '0', music_info: '0', description: '0', rel: '0', native_context_menu: '0', closed_caption: '0' });
    return `https://www.tiktok.com/player/v1/${v.id}?${q}`;
  }
  const q = new URLSearchParams({ playsinline: '1', rel: '0', controls: '0', disablekb: '1', fs: '0', iv_load_policy: '3', modestbranding: '1', loop: '1', playlist: v.id });
  if (autoplay) q.set('autoplay', '1');
  if (mute) q.set('mute', '1');
  return `https://www.youtube-nocookie.com/embed/${v.id}?${q}`;
}
export const watchUrl = (v) => (v.src === 'file' ? v.id : v.src === 'tt' ? `https://www.tiktok.com/embed/v2/${v.id}` : v.short ? `https://www.youtube.com/shorts/${v.id}` : `https://www.youtube.com/watch?v=${v.id}`);
export const searchUrl = (q) => `https://www.youtube.com/results?search_query=${encodeURIComponent(`${q} shorts`)}`;
export const tiktokSearchUrl = (q) => `https://www.tiktok.com/search?q=${encodeURIComponent(q)}`;

// ---------- Player ----------
// Puts a clip into `el` and keeps it looping. YouTube clips use the IFrame API so a clip can loop
// just one segment (start/end seconds) and is restarted if it stops. Returns a stop function.
let ytReady = null;
function loadYT() {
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
export function mountClip(el, v, { title = '' } = {}) {
  el.innerHTML = '';
  if (v.src === 'local') return playClip(el, v.id);
  if (v.src === 'file') {
    const vid = document.createElement('video');
    vid.muted = true; vid.loop = true; vid.playsInline = true; vid.autoplay = true;
    vid.setAttribute('playsinline', ''); vid.setAttribute('muted', '');
    vid.src = v.id; el.appendChild(vid); vid.play().catch(() => {});
    return () => { vid.pause(); vid.removeAttribute('src'); vid.load(); };
  }
  if (v.src === 'chain') return playChain(el, v.tokens);
  if (v.src === 'tt') {
    el.innerHTML = `<iframe src="${embedUrl(v)}" title="${title}" allow="autoplay; encrypted-media; fullscreen"></iframe>`;
    return () => {};
  }
  const start = v.start || 0;
  const end = v.end || 0;
  const holder = document.createElement('div');
  el.appendChild(holder);
  let player = null; let timer = null; let dead = false;
  loadYT().then((YT) => {
    if (dead) return;
    player = new YT.Player(holder, {
      videoId: v.id, width: '100%', height: '100%',
      host: 'https://www.youtube-nocookie.com',
      playerVars: { autoplay: 1, mute: 1, controls: 0, disablekb: 1, fs: 0, iv_load_policy: 3, modestbranding: 1, playsinline: 1, rel: 0, start, ...(end ? { end } : {}) },
      events: {
        onReady: (e) => { e.target.mute(); e.target.playVideo(); },
        onStateChange: (e) => { if (e.data === YT.PlayerState.ENDED) { e.target.seekTo(start, true); e.target.playVideo(); } },
      },
    });
    timer = setInterval(() => {
      if (!player?.getCurrentTime) return;
      if (end && player.getCurrentTime() >= end) player.seekTo(start, true);
    }, 250);
  }).catch(() => {
    if (dead) return;
    // API blocked: fall back to a plain looping embed
    el.innerHTML = `<iframe src="${embedUrl(v)}" title="${title}" allow="autoplay; encrypted-media; fullscreen"></iframe>`;
  });
  return () => { dead = true; clearInterval(timer); try { player?.destroy(); } catch { /* gone */ } };
}

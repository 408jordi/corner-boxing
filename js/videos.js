// Pro video library: real coaches and fighters breaking down each punch, defence move and combo.
// Videos are YouTube embeds (they need internet). Anyone can swap a video for their own link
// in the Technique tab; custom links are saved in settings.customVideos by key.

// Key format: 'p1'..'p6', 'p3b' (body), 'd:slip', 'm:Pivot', 'c:1-2-3'.
export const VIDEOS = {
  p1: { id: '71nmi6nGcrY', title: 'How to throw the perfect jab' },
  p2: { id: 'sK-6Ujp3KYY', title: 'How to throw the perfect cross (2)' },
  p3: { id: 'b5fRvKsv2jY', title: 'How to throw the lead hook' },
  p4: { id: 'GgDyIBjMY-I', title: 'How to throw the proper rear hook' },
  p5: { id: 'zl2bZwxM_ws', title: 'How to throw the lead uppercut' },
  p6: { id: 'eBxn21FtqPg', title: 'The correct way to throw an uppercut' },
  p3b: { id: 'B5xw_5Ff6C4', title: 'Lead hook to the body' },
  p4b: { id: 'KAF-9TQBg-U', title: 'Rear hook to the body' },
  'd:slip': { id: 'wvlANPsnLv8', title: 'How to slip punches like a pro' },
  'd:slipslip': { id: 'wvlANPsnLv8', title: 'How to slip punches like a pro' },
  'd:roll': { id: 'UZLsijxeaqQ', title: 'How to bob and weave' },
  'd:rollroll': { id: 'UZLsijxeaqQ', title: 'How to bob and weave' },
  'd:duck': { id: 'UZLsijxeaqQ', title: 'How to bob and weave' },
  'm:Pivot': { id: '1VpL5btw_HI', title: 'How to pivot' },
  'm:Pivot left': { id: '1VpL5btw_HI', title: 'How to pivot' },
  'm:Pivot right': { id: '1VpL5btw_HI', title: 'How to pivot' },
  'm:Angle out': { id: 'TSyV2i56BFA', title: 'How to pivot and get angles' },
  'm:Step in': { id: 'Q3siDY1a6PI', title: 'Boxing stance and footwork' },
  'm:Step back': { id: 'Q3siDY1a6PI', title: 'Boxing stance and footwork' },
  'm:Move around': { id: 'Q3siDY1a6PI', title: 'Boxing stance and footwork' },
  'c:1-2': { id: 'vyTaKpylOcU', title: 'How to throw a 1-2' },
  'c:1-1-2': { id: 'dJ-12vESC6I', title: 'Jab, jab, cross' },
  'c:1-2-3': { id: 'i-UfIwFKYQ4', title: 'How to throw the 1-2-3' },
  'c:1-2-3-2': { id: 'LKxMYyHIpH8', title: 'Basic punch combo 1-2-3-2' },
  'c:1-1-2-3': { id: 'k64_uD6u4ag', title: 'Jab, jab, cross, hook breakdown' },
  'c:2-3-2': { id: 'ECgDCE7mwCE', title: 'The 2-3-2 with footwork' },
};

// Turn a pasted YouTube link (watch, youtu.be, shorts, embed) into a video id.
export function youtubeId(url) {
  const s = String(url || '').trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  const m = s.match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})/);
  return m ? m[1] : null;
}

const comboKey = (tokens) => `c:${tokens.map((t) => t.replace(/^p/, '')).join('-')}`;

// Best video for a list of action tokens (e.g. ['p1','p2','p3']).
// Exact combo first, then the longest combo the sequence starts with, then the first move in it.
export function videoFor(tokens, custom = {}) {
  const get = (k) => (custom[k] ? { id: custom[k], title: 'Your video', key: k, custom: true } : VIDEOS[k] ? { ...VIDEOS[k], key: k } : null);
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

export function embedUrl(id, { autoplay = false, mute = false, loop = false } = {}) {
  const q = new URLSearchParams({ playsinline: '1', rel: '0', modestbranding: '1' });
  if (autoplay) q.set('autoplay', '1');
  if (mute) q.set('mute', '1');
  if (loop) { q.set('loop', '1'); q.set('playlist', id); }
  return `https://www.youtube-nocookie.com/embed/${id}?${q}`;
}
export const watchUrl = (id) => `https://www.youtube.com/watch?v=${id}`;
export const searchUrl = (q) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;

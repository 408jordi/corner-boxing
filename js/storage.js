// Local persistence (localStorage) for settings, last config and workout history, plus stats.
import { DEFAULT_CONFIG, CATEGORIES } from './data.js';

const KEYS = { settings: 'corner.settings.v1', history: 'corner.history.v1', config: 'corner.config.v1', presets: 'corner.presets.v1', recent: 'corner.recent.v1' };

export const DEFAULT_SETTINGS = {
  voice: true, voiceVolume: 1, voiceRate: 1.05, voiceURI: '',
  soundVolume: 0.8, clapper: true, motivation: 'normal', prepSec: 10,
  wakeLock: true, vibrate: true,
  videoCoach: true, customVideos: {}, ytClips: true,
};

function read(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch { return fallback; }
}
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}

export const store = {
  getSettings: () => ({ ...DEFAULT_SETTINGS, ...read(KEYS.settings, {}) }),
  saveSettings: (s) => write(KEYS.settings, s),
  getConfig() {
    const c = { ...DEFAULT_CONFIG, ...read(KEYS.config, {}) };
    // a saved setup can hold a category that is no longer offered (heavy bag)
    const cats = c.categories.filter((id) => CATEGORIES.some((x) => x.id === id));
    return { ...c, categories: cats.length || !c.categories.length ? cats : ['shadow'] };
  },
  saveConfig: (c) => write(KEYS.config, c),
  // Changes made to a structured preset, by preset id (only what differs from its defaults needs to exist).
  getPreset: (id) => read(KEYS.presets, {})[id] || {},
  savePreset(id, cfg) { return write(KEYS.presets, { ...read(KEYS.presets, {}), [id]: cfg }); },
  // What the last two workouts used, so the next one is different.
  getRecent: () => read(KEYS.recent, []),
  addRecent(used) { write(KEYS.recent, [used, ...read(KEYS.recent, [])].slice(0, 2)); },
  getHistory: () => read(KEYS.history, []),
  saveHistory: (h) => write(KEYS.history, h),
  addWorkout(rec) {
    const h = this.getHistory();
    h.unshift(rec);
    this.saveHistory(h);
    return rec;
  },
  updateWorkout(id, patch) {
    const h = this.getHistory();
    const i = h.findIndex((x) => x.id === id);
    if (i >= 0) { h[i] = { ...h[i], ...patch }; this.saveHistory(h); }
  },
  deleteWorkout(id) { this.saveHistory(this.getHistory().filter((x) => x.id !== id)); },
  exportAll() {
    return JSON.stringify({ app: 'corner', version: 1, exportedAt: new Date().toISOString(), settings: this.getSettings(), config: this.getConfig(), presets: read(KEYS.presets, {}), history: this.getHistory() }, null, 2);
  },
  importAll(json) {
    const d = JSON.parse(json);
    if (!d || d.app !== 'corner' || !Array.isArray(d.history)) throw new Error('Not a Corner backup file');
    const existing = this.getHistory();
    const ids = new Set(existing.map((x) => x.id));
    const merged = [...existing, ...d.history.filter((x) => !ids.has(x.id))].sort((a, b) => b.date - a.date);
    this.saveHistory(merged);
    if (d.settings) this.saveSettings({ ...DEFAULT_SETTINGS, ...d.settings });
    if (d.presets) write(KEYS.presets, { ...read(KEYS.presets, {}), ...d.presets });
    return merged.length - existing.length;
  },
  clearHistory() { this.saveHistory([]); },
};

// ---------- Stats ----------
export function dayKey(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function startOfWeek(ts) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  const dow = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - dow);
  return d.getTime();
}

export function computeStats(history, now = Date.now()) {
  const weekStart = startOfWeek(now);
  const thisWeek = history.filter((w) => w.date >= weekStart);
  const weekSec = thisWeek.reduce((s, w) => s + (w.durationSec || 0), 0);
  const days = new Set(history.map((w) => dayKey(w.date)));

  // current streak: consecutive days ending today (or yesterday if not trained yet today)
  const oneDay = 86400000;
  let cursor = new Date(now); cursor.setHours(12, 0, 0, 0);
  if (!days.has(dayKey(cursor.getTime()))) cursor = new Date(cursor.getTime() - oneDay);
  let streak = 0;
  while (days.has(dayKey(cursor.getTime()))) { streak++; cursor = new Date(cursor.getTime() - oneDay); }

  // longest streak
  const sorted = [...days].sort();
  let best = 0; let run = 0; let prev = null;
  for (const k of sorted) {
    const t = new Date(`${k}T12:00:00`).getTime();
    run = prev != null && Math.round((t - prev) / oneDay) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = t;
  }

  // last 7 days (Mon..Sun of this week) minutes per day
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart); d.setDate(d.getDate() + i);
    const k = dayKey(d.getTime());
    const sec = history.filter((w) => dayKey(w.date) === k).reduce((s, w) => s + (w.durationSec || 0), 0);
    return { key: k, label: d.toLocaleDateString(undefined, { weekday: 'narrow' }), min: Math.round(sec / 60), today: k === dayKey(now) };
  });

  const totalSec = history.reduce((s, w) => s + (w.durationSec || 0), 0);
  const totalRounds = history.reduce((s, w) => s + (w.roundsCompleted || 0), 0);
  return { weekSec, weekCount: thisWeek.length, streak, bestStreak: best, total: history.length, totalSec, totalRounds, week };
}

// Local persistence (localStorage) for settings, last config and workout history, plus stats.
import { DEFAULT_CONFIG, CATEGORIES } from './data.js';

const KEYS = { settings: 'corner.settings.v1', history: 'corner.history.v1', config: 'corner.config.v1', presets: 'corner.presets.v1', recent: 'corner.recent.v1', course: 'corner.course.v1', mine: 'corner.mine.v1' };

export const DEFAULT_SETTINGS = {
  voice: true, voiceVolume: 1, voiceRate: 1.05, voiceURI: '',
  soundVolume: 0.8, clapper: true, motivation: 'normal', prepSec: 10,
  wakeLock: true, vibrate: true,
  videoCoach: true, customVideos: {}, ytClips: true,
  weekGoal: 5, // days a week; matches the Monday to Friday plan
  adjust: 0, // -2 easier to +2 harder, moved by workout ratings
  homePreset: 'jordi', easy: [], small: false, always: [], never: [], goal: '', level: '',
  callStyle: 'number', callGap: 1,
  quiet: false, stance: '', // '' = not chosen yet, treated as orthodox
};

// True on a device that has never used the app, so it can offer the quick setup.
export const isNewHere = () => { try { return !Object.values(KEYS).some((k) => localStorage.getItem(k)); } catch { return false; } };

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
  hasSetting: (k) => k in read(KEYS.settings, {}),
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
  dropPreset(id) { const p = read(KEYS.presets, {}); delete p[id]; write(KEYS.presets, p); },
  // The person's own workouts ({ id, name, blocks, config }), exercises and combos.
  getMine: () => ({ workouts: [], exercises: [], combos: [], ...read(KEYS.mine, {}) }),
  saveMine(patch) { return write(KEYS.mine, { ...this.getMine(), ...patch }); },
  // Finished lessons of the beginner course, by id.
  getCourse: () => read(KEYS.course, []),
  finishLesson(id) { write(KEYS.course, [...new Set([...this.getCourse(), id])]); },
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
    return JSON.stringify({ app: 'corner', version: 1, exportedAt: new Date().toISOString(), settings: this.getSettings(), config: this.getConfig(), presets: read(KEYS.presets, {}), course: this.getCourse(), mine: this.getMine(), history: this.getHistory() }, null, 2);
  },
  importAll(json) {
    const d = JSON.parse(json);
    if (!d || d.app !== 'corner' || !Array.isArray(d.history)) throw new Error('Not a Corner backup file');
    const existing = this.getHistory();
    const ids = new Set(existing.map((x) => x.id));
    const merged = [...existing, ...d.history.filter((x) => !ids.has(x.id))].sort((a, b) => b.date - a.date);
    this.saveHistory(merged);
    if (d.settings) this.saveSettings({ ...DEFAULT_SETTINGS, ...d.settings });
    if (Array.isArray(d.course)) d.course.forEach((id) => this.finishLesson(id));
    if (d.presets) write(KEYS.presets, { ...read(KEYS.presets, {}), ...d.presets });
    if (d.mine) {
      const mine = this.getMine();
      const join = (key, id) => { const old = mine[key]; return [...old, ...(d.mine[key] || []).filter((x) => !old.some((o) => id(o) === id(x)))]; };
      this.saveMine({ workouts: join('workouts', (x) => x.id), exercises: join('exercises', (x) => x.name), combos: join('combos', (x) => x) });
    }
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

export function computeStats(history, goal = DEFAULT_SETTINGS.weekGoal, now = Date.now()) {
  const weekStart = startOfWeek(now);
  const thisWeek = history.filter((w) => w.date >= weekStart);
  const weekSec = thisWeek.reduce((s, w) => s + (w.durationSec || 0), 0);
  const days = new Set(history.map((w) => dayKey(w.date)));

  // Weekly goal: different days trained this week, and how many weeks in a row reached the goal.
  // A week that is still going never breaks the run.
  const perWeek = new Map();
  days.forEach((k) => { const w = startOfWeek(new Date(`${k}T12:00:00`).getTime()); perWeek.set(w, (perWeek.get(w) || 0) + 1); });
  const daysThisWeek = perWeek.get(weekStart) || 0;
  const before = (w) => startOfWeek(w - 3 * 86400000);
  const hit = (w) => (perWeek.get(w) || 0) >= goal;
  let weekStreak = hit(weekStart) ? 1 : 0;
  for (let w = before(weekStart); hit(w); w = before(w)) weekStreak++;
  let bestWeeks = 0;
  [...perWeek.keys()].filter(hit).forEach((w) => { let n = 1; for (let x = before(w); hit(x); x = before(x)) n++; bestWeeks = Math.max(bestWeeks, n); });

  // last 7 days (Mon..Sun of this week) minutes per day
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart); d.setDate(d.getDate() + i);
    const k = dayKey(d.getTime());
    const sec = history.filter((w) => dayKey(w.date) === k).reduce((s, w) => s + (w.durationSec || 0), 0);
    return { key: k, label: d.toLocaleDateString(undefined, { weekday: 'narrow' }), min: Math.round(sec / 60), today: k === dayKey(now) };
  });

  const totalSec = history.reduce((s, w) => s + (w.durationSec || 0), 0);
  const totalRounds = history.reduce((s, w) => s + (w.roundsCompleted || 0), 0);
  return { weekSec, weekCount: thisWeek.length, goal, daysThisWeek, weekStreak, bestWeeks, total: history.length, totalSec, totalRounds, week };
}

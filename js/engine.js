// Live workout engine: a wall-clock driven state machine over segments.
// UI-agnostic: emits events through callbacks so it can be unit tested with a fake clock.

export function buildSegments(workout, prepSec = 10) {
  const segs = [];
  if (prepSec > 0) segs.push({ kind: 'prep', dur: prepSec, roundIdx: 0 });
  workout.rounds.forEach((r, i) => {
    segs.push({ kind: 'work', dur: r.dur, roundIdx: i });
    // A round can set its own rest (0 = go straight on); otherwise the workout's rest applies.
    const rest = r.restAfter ?? workout.config.restSec;
    if (i < workout.rounds.length - 1 && rest > 0) {
      segs.push({ kind: 'rest', dur: rest, roundIdx: i + 1, water: !!r.water });
    }
  });
  return segs;
}

export function restCues(workout, seg) {
  const next = workout.rounds[seg.roundIdx];
  const cues = [];
  const nextLine = next.nextSay ? next.nextSay : next.kind === 'combat' ? `${next.title}, ${next.focus}` : next.exercises?.length ? `${next.title}. First up, ${next.exercises[0].name}` : next.title;
  if (seg.dur < 20 || (next.fmt && seg.dur <= 30)) return [{ t: 0.2, kind: 'rest', text: 'Rest', sub: '', say: `Rest. Next, ${nextLine}.` }];
  if (seg.water) cues.push({ t: 1.2, kind: 'rest', text: 'Water break', sub: '', say: `Water break. Next, ${nextLine}` });
  else cues.push({ t: 1.2, kind: 'rest', text: 'Rest', sub: '', say: `Rest. ${next.nextSay ? 'Next' : 'Next round'}, ${nextLine}` });
  if (seg.dur >= 25) cues.push({ t: seg.dur - 10, kind: 'time', text: '10 seconds', sub: '', say: 'Ten seconds. Get ready.' });
  return cues;
}

export class Engine {
  constructor(workout, opts = {}) {
    this.workout = workout;
    this.segs = buildSegments(workout, opts.prepSec ?? 10);
    this.now = opts.now || (() => performance.now());
    this.on = opts.on || {};
    this.segIdx = 0;
    this.segStart = null; // clock time segment started (adjusted for pauses)
    this.lastElapsed = -1;
    this.paused = false;
    this.pausedAt = 0;
    this.finished = false;
    this.started = false;
    this.activeSec = 0; // excludes pauses and prep
    this.roundsCompleted = 0;
    this.currentCue = null;
    this._cueIdx = 0;
    this._warned = false;
    this._beeps = new Set();
  }

  get seg() { return this.segs[this.segIdx]; }
  get round() { return this.workout.rounds[this.seg?.roundIdx ?? 0]; }
  get totalRounds() { return this.workout.roundCount ?? this.workout.rounds.length; }

  cuesFor(seg) {
    if (!seg) return [];
    if (seg.kind === 'work') return this.workout.rounds[seg.roundIdx].cues;
    if (seg.kind === 'rest') return (seg._cues ||= restCues(this.workout, seg));
    return (seg._cues ||= [{ t: 0.3, kind: 'prep', text: 'Get ready', sub: '', say: 'Get ready.' }]);
  }

  start() {
    this.started = true;
    this._enterSeg(0, this.now());
  }

  elapsed() {
    if (this.segStart == null) return 0;
    const ref = this.paused ? this.pausedAt : this.now();
    return (ref - this.segStart) / 1000;
  }

  remaining() { return Math.max(0, this.seg.dur - this.elapsed()); }

  pause() {
    if (this.paused || this.finished) return;
    this.paused = true;
    this.pausedAt = this.now();
    this.on.pause?.();
  }

  resume() {
    if (!this.paused || this.finished) return;
    const d = this.now() - this.pausedAt;
    this.segStart += d;
    this.paused = false;
    this.on.resume?.();
  }

  toggle() { this.paused ? this.resume() : this.pause(); }

  skip() {
    if (this.finished) return;
    const seg = this.seg;
    const el = this.elapsed();
    if (seg.kind === 'work') {
      this.activeSec += Math.min(el, seg.dur);
      if (el >= seg.dur * 0.5) this._countRound(seg);
    }
    const wasPaused = this.paused;
    this._advance(this.now(), true);
    if (wasPaused && !this.finished) { this.pausedAt = this.now(); }
  }

  stop() {
    if (this.finished) return;
    const seg = this.seg;
    if (seg.kind === 'work') {
      const el = this.elapsed();
      this.activeSec += Math.min(el, seg.dur);
      if (el >= seg.dur * 0.75) this._countRound(seg);
    }
    this.finished = true;
    this.on.complete?.({ completed: false });
  }

  // Structured workouts only count the boxing rounds (warm-up, active rests and stretches have counted: false).
  _countRound(seg) {
    if (this.workout.rounds[seg.roundIdx].counted !== false) this.roundsCompleted++;
  }

  // A round was changed while the workout runs (swap). Pick up its new cues from this moment.
  refreshRound(idx) {
    this.segs.forEach((x) => { if (x.kind === 'rest') x._cues = null; });
    const el = this.elapsed();
    const cues = this.cuesFor(this.seg);
    if (this.seg.kind === 'work' && this.seg.roundIdx === idx) {
      this._cueIdx = cues.findIndex((c) => c.t > el + 4);
      if (this._cueIdx < 0) this._cueIdx = cues.length;
      this.currentCue = cues.find((c) => c.kind === 'combo') || null;
    } else {
      this._cueIdx = cues.findIndex((c) => c.t > el);
      if (this._cueIdx < 0) this._cueIdx = cues.length;
    }
  }

  _enterSeg(idx, at) {
    this.segIdx = idx;
    this.segStart = at;
    this.lastElapsed = -0.001;
    this._cueIdx = 0;
    this._beeps = new Set();
    this._warned = false;
    this.currentCue = null;
    this.on.segment?.(this.seg, this);
  }

  _advance(at, skipped = false) {
    const seg = this.seg;
    if (seg.kind === 'work' && !skipped) {
      this._countRound(seg);
      this.activeSec += seg.dur;
    } else if (this.workout.preset && seg.kind === 'rest' && !skipped) this.activeSec += seg.dur;
    this.on.segmentEnd?.(seg, this, skipped);
    if (this.segIdx + 1 >= this.segs.length) {
      this.finished = true;
      this.on.complete?.({ completed: true });
      return;
    }
    this._enterSeg(this.segIdx + 1, at);
  }

  tick() {
    if (!this.started || this.finished || this.paused) return;
    let el = this.elapsed();
    // Handle long gaps (app backgrounded) by fast-forwarding through whole segments silently.
    while (el >= this.seg.dur && !this.finished) {
      const overflow = el - this.seg.dur;
      const endAt = this.now() - overflow * 1000;
      this._fireCues(this.seg.dur, true);
      this._advance(endAt);
      if (this.finished) return;
      el = this.elapsed();
    }
    this._fireCues(el, false);
    this.lastElapsed = el;
    this.on.tick?.(this);
  }

  _fireCues(el, ending) {
    const seg = this.seg;
    const cues = this.cuesFor(seg);
    while (this._cueIdx < cues.length && cues[this._cueIdx].t <= el) {
      const c = cues[this._cueIdx++];
      const stale = el - c.t > 2; // don't speak cues that are long past (after backgrounding)
      if (c.kind !== 'motivation' && c.kind !== 'next' && c.kind !== 'time' && c.kind !== 'rest' && c.kind !== 'prep') this.currentCue = c;
      if (!stale && !ending) this.on.cue?.(c, this);
    }
    const rem = seg.dur - el;
    if (!ending) {
      if (seg.kind === 'work' && seg.dur >= 30 && rem <= 10 && !this._warned) {
        this._warned = true;
        if (rem > 8) this.on.warning?.(seg, this);
      }
      if (seg.kind !== 'work' || this.workout.rounds[seg.roundIdx].countdown) {
        for (const s of [3, 2, 1]) {
          if (rem <= s && !this._beeps.has(s) && rem > s - 1) {
            this._beeps.add(s);
            this.on.countdown?.(s, this);
          }
        }
      }
    }
  }

  // Next display cue in this segment (for "upcoming").
  upcomingCue() {
    const cues = this.cuesFor(this.seg);
    for (let i = this._cueIdx; i < cues.length; i++) {
      if (['combo', 'defense', 'move', 'burst', 'exercise'].includes(cues[i].kind)) return cues[i];
    }
    return null;
  }

  currentExercise() {
    const r = this.round;
    if (this.seg.kind !== 'work' || !r.exercises) return null;
    const el = this.elapsed();
    let idx = 0;
    r.exercises.forEach((e, i) => { if (el >= e.start) idx = i; });
    return { idx, ex: r.exercises[idx], next: r.exercises[idx + 1] || null, remaining: r.exercises[idx].start + r.exercises[idx].dur - el };
  }
}

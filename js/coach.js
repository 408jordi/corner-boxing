// Visual coach controller: owns the 3D stage and decides what the boxer is doing.
import { Stage } from './boxer.js';
import { evalClip, lerpPose, idleClip, restClip, comboClip, exerciseClip, tokenClip, chain, punch } from './moves.js';

export const VIEWS = {
  '3/4': { az: 38, el: 9, dist: 4.4, ty: 0.95 },
  front: { az: 8, el: 8, dist: 4.4, ty: 0.95 },
  side: { az: 88, el: 8, dist: 4.4, ty: 0.95 },
  back: { az: 200, el: 12, dist: 4.4, ty: 0.95 },
};

export class VisualCoach {
  constructor() {
    this.stage = new Stage();
    this.ready = null;
    this.intensity = 'moderate';
    this.mode = 'idle';
    this.clip = null; this.clipT = 0; this.speed = 1; this.loop = false;
    this.paused = false;
    this.fromPose = null; this.blend = 1; this.blendDur = 0.18;
    this.onClipEnd = null;
    this.autoView = true;
    this.stage.onFrame = (dt) => this._frame(dt);
    this._vis = () => { if (document.hidden) this.stage.stop(); else if (this.el) this.stage.start(); };
    document.addEventListener('visibilitychange', this._vis);
  }

  init() {
    if (!this.ready) this.ready = this.stage.init('./models/boxer').then(() => { this.idle(); return this; });
    return this.ready;
  }

  mount(el) { this.el = el; this.stage.mount(el); this._installDrag(el); }
  unmount() { this.stage.unmount(); this.el = null; }

  setStance(southpaw) { this.stage.boxer?.setStance(!!southpaw); }
  setView(name) { this.stage.setView(VIEWS[name] || VIEWS['3/4']); }
  setIntensity(i) { this.intensity = i || 'moderate'; }

  _currentPose() { return this.stage.boxer ? { ...this.stage.boxer.pose } : null; }

  _start(clip, { speed = 1, loop = false, mode = 'clip', view = true } = {}) {
    this.fromPose = this._currentPose();
    this.blend = 0;
    this.clip = clip; this.clipT = 0; this.speed = speed; this.loop = loop; this.mode = mode;
    if (view && this.autoView && clip.view) this.stage.setView(clip.view);
  }

  idle() { this._start(idleClip(this.intensity), { loop: true, mode: 'idle', view: false }); if (this.autoView) this.stage.setView(VIEWS['3/4']); }
  rest() { this._start(restClip(), { loop: true, mode: 'rest', view: false }); if (this.autoView) this.stage.setView(VIEWS.front); }
  playTokens(tokens, speed = 1) {
    const clip = comboClip(tokens, speed);
    // footwork clips are slower by nature; keep them readable
    this._start(clip, { speed: 1 });
    if (this.autoView) this.stage.setView(tokens.some((t) => t.startsWith('m:')) ? { az: 30, el: 22, dist: 4.8, ty: 0.9 } : VIEWS['3/4']);
  }
  playBurst(seconds, speed = 1.6) {
    const pair = chain([punch(1), punch(2)]);
    const reps = Math.max(1, Math.round((seconds * speed) / pair.dur));
    this._start(chain(Array(reps).fill(pair), speed), {});
  }
  playExercise(name) {
    const clip = exerciseClip(name, this.intensity);
    this._start(clip, { loop: true, mode: 'exercise', speed: clip.tempo || 1 });
  }
  playClip(clip, { speed = 1, loop = false } = {}) { this._start(clip, { speed, loop, mode: loop ? 'loop' : 'clip' }); }
  playToken(tok, speed = 1) { const c = tokenClip(tok); if (c) this._start(c, { speed }); }

  pause() { this.paused = true; }
  resume() { this.paused = false; }

  _frame(dt) {
    const b = this.stage.boxer; if (!b || !this.clip) return;
    if (!this.paused) this.clipT += dt * this.speed;
    let done = false;
    let t = this.clipT;
    if (!this.loop && t >= this.clip.dur) { t = this.clip.dur; done = true; }
    let pose = evalClip(this.clip, t);
    if (this.blend < 1) {
      if (!this.paused) this.blend = Math.min(1, this.blend + dt / this.blendDur);
      if (this.fromPose) pose = lerpPose(this.fromPose, pose, this.blend);
    }
    b.apply(pose);
    if (done && this.mode === 'clip') {
      const cb = this.onClipEnd; this.onClipEnd = null;
      if (cb) cb(); else this.idle();
    }
  }

  _installDrag(el) {
    if (el._dragInstalled) return; el._dragInstalled = true;
    let x0 = null; let o0 = 0; let moved = false;
    el.addEventListener('pointerdown', (e) => { x0 = e.clientX; o0 = this.stage.orbit; moved = false; });
    el.addEventListener('pointermove', (e) => {
      if (x0 == null) return;
      const dx = e.clientX - x0;
      if (Math.abs(dx) > 6) moved = true;
      if (moved && el.dataset.orbit === 'on') this.stage.orbit = o0 + dx * 0.5;
    });
    const end = () => { x0 = null; };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('pointerleave', end);
    el.addEventListener('click', (e) => { if (moved && el.dataset.orbit === 'on') { e.stopPropagation(); e.preventDefault(); } }, true);
  }
}

let shared = null;
export function getCoach() { if (!shared) shared = new VisualCoach(); return shared; }
export function webglSupported() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

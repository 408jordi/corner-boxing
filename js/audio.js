// Synthesized boxing bell / clapper / beeps (Web Audio) and the voice coach (Web Speech).

export class Sound {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.volume = 0.8;
  }

  unlock() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!this.ctx) {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    // play a silent buffer (iOS unlock)
    const b = this.ctx.createBuffer(1, 1, 22050);
    const s = this.ctx.createBufferSource();
    s.buffer = b; s.connect(this.ctx.destination); s.start(0);
  }

  setVolume(v) {
    this.volume = v;
    if (this.master) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02);
  }

  _ready() {
    if (!this.ctx) return false;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.volume > 0;
  }

  // One metallic bell strike built from inharmonic partials.
  _strike(at, f0 = 740, gain = 0.5, decay = 2.2) {
    const c = this.ctx;
    const partials = [[1, 1], [2.32, 0.55], [3.98, 0.4], [5.41, 0.25], [6.79, 0.18], [8.93, 0.1]];
    const out = c.createGain();
    out.gain.setValueAtTime(0, at);
    out.gain.linearRampToValueAtTime(gain, at + 0.004);
    out.gain.exponentialRampToValueAtTime(0.0008, at + decay);
    out.connect(this.master);
    partials.forEach(([ratio, amp], i) => {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = 'sine';
      o.frequency.value = f0 * ratio;
      g.gain.setValueAtTime(amp, at);
      g.gain.exponentialRampToValueAtTime(0.0008, at + decay / (1 + i * 0.6));
      o.connect(g); g.connect(out);
      o.start(at); o.stop(at + decay + 0.05);
    });
    // short noisy "clank" transient
    const n = this._noise(0.03);
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3200; bp.Q.value = 2;
    const ng = c.createGain(); ng.gain.setValueAtTime(gain * 0.5, at); ng.gain.exponentialRampToValueAtTime(0.001, at + 0.05);
    n.connect(bp); bp.connect(ng); ng.connect(this.master); n.start(at);
  }

  _noise(len) {
    const c = this.ctx;
    const buf = c.createBuffer(1, Math.ceil(c.sampleRate * len), c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(); s.buffer = buf; return s;
  }

  bellStart() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime + 0.02;
    this._strike(t, 740, 0.55, 2.6);
  }

  bellEnd() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime + 0.02;
    [0, 0.32, 0.64].forEach((d) => this._strike(t + d, 740, 0.5, 1.8));
  }

  // Wooden clapper: the classic 10-second warning.
  clapper() {
    if (!this._ready()) return;
    const c = this.ctx;
    const t = c.currentTime + 0.02;
    [0, 0.14].forEach((d) => {
      const n = this._noise(0.06);
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 4;
      const g = c.createGain();
      g.gain.setValueAtTime(1.2, t + d); g.gain.exponentialRampToValueAtTime(0.001, t + d + 0.06);
      n.connect(bp); bp.connect(g); g.connect(this.master); n.start(t + d);
    });
  }

  beep(high = false) {
    if (!this._ready()) return;
    const c = this.ctx;
    const t = c.currentTime + 0.01;
    const o = c.createOscillator(); const g = c.createGain();
    o.type = 'square'; o.frequency.value = high ? 1320 : 880;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.18, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.18);
  }
}

export class Voice {
  constructor() {
    this.supported = 'speechSynthesis' in window;
    this.enabled = true;
    this.volume = 1;
    this.rate = 1;
    this.voiceURI = '';
    this.voices = [];
    this.onvoices = null;
    if (this.supported) {
      const load = () => {
        this.voices = speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang));
        this.onvoices?.(this.voices);
      };
      load();
      speechSynthesis.addEventListener?.('voiceschanged', load);
    }
  }

  pickVoice() {
    if (!this.voices.length) return null;
    if (this.voiceURI) {
      const v = this.voices.find((x) => x.voiceURI === this.voiceURI);
      if (v) return v;
    }
    const prefs = [/Daniel/i, /Google UK English Male/i, /Aaron/i, /Arthur/i, /Alex/i, /Samantha/i, /Google US English/i, /Microsoft (Guy|Ryan|Christopher)/i];
    for (const p of prefs) {
      const v = this.voices.find((x) => p.test(x.name));
      if (v) return v;
    }
    return this.voices.find((v) => v.default) || this.voices[0];
  }

  // Must be called from a user gesture on iOS to enable later speech.
  unlock() {
    if (!this.supported) return;
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    speechSynthesis.speak(u);
  }

  speak(text, { interrupt = true } = {}) {
    if (!this.supported || !this.enabled || !text || this.volume <= 0) return;
    if (interrupt) speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const v = this.pickVoice();
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-US';
    u.volume = this.volume;
    u.rate = this.rate;
    u.pitch = 1;
    speechSynthesis.speak(u);
    // Chrome bug: long-running synth can stall; resume nudges it.
    if (speechSynthesis.paused) speechSynthesis.resume();
  }

  cancel() { if (this.supported) speechSynthesis.cancel(); }
}

export class WakeLock {
  constructor() { this.lock = null; this.want = false; this.supported = 'wakeLock' in navigator; }
  async acquire() {
    this.want = true;
    if (!this.supported) return false;
    try {
      this.lock = await navigator.wakeLock.request('screen');
      this.lock.addEventListener?.('release', () => { this.lock = null; });
      return true;
    } catch { return false; }
  }
  async release() {
    this.want = false;
    try { await this.lock?.release(); } catch { /* ignore */ }
    this.lock = null;
  }
  async reacquire() { if (this.want && !this.lock && document.visibilityState === 'visible') await this.acquire(); }
}

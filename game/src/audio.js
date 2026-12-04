// Procedural WebAudio: every sound is synthesized, no audio files, no network.
// The context starts on the first user gesture; N toggles mute.
export function createAudio() {
  const audio = {
    ctx: null,
    muted: false,
    thrustNodes: null,
    ensure() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    },
    tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null) {
      if (this.muted || !this.ctx) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    },
    scanPing() { this.tone(880, 0.18, 'sine', 0.1); this.tone(1320, 0.22, 'sine', 0.06); },
    charted() { this.tone(523, 0.15, 'triangle', 0.12); setTimeout(() => this.tone(784, 0.25, 'triangle', 0.12), 110); },
    harvest() { this.tone(392, 0.12, 'triangle', 0.1); setTimeout(() => this.tone(587, 0.2, 'triangle', 0.1), 90); },
    coin() { this.tone(1046, 0.1, 'square', 0.05); setTimeout(() => this.tone(1568, 0.16, 'square', 0.05), 80); },
    hit() { this.tone(120, 0.25, 'sawtooth', 0.16, 60); },
    flareAlarm() { this.tone(660, 0.3, 'square', 0.07, 440); setTimeout(() => this.tone(660, 0.3, 'square', 0.07, 440), 350); },
    victory() {
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.4, 'triangle', 0.12), i * 160));
    },
    lose() { this.tone(330, 0.5, 'sawtooth', 0.1, 110); },
    setThrust(on) {
      if (this.muted || !this.ctx) { this.stopThrust(); return; }
      if (on && !this.thrustNodes) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.value = 55;
        g.gain.value = 0.035;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 220;
        osc.connect(filter).connect(g).connect(this.ctx.destination);
        osc.start();
        this.thrustNodes = { osc, g };
      } else if (!on && this.thrustNodes) {
        this.stopThrust();
      }
    },
    stopThrust() {
      if (!this.thrustNodes) return;
      try { this.thrustNodes.osc.stop(); } catch { /* already stopped */ }
      this.thrustNodes = null;
    },
  };
  return audio;
}

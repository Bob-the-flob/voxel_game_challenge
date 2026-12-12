// All effects are synthesized locally with oscillators and generated noise.
// No recordings, samples, or music from another game are loaded.
export class SurvivalAudio {
  constructor(enabled = true) {
    this.enabled = enabled;
    this.context = null;
  }

  unlock() {
    if (!this.enabled) return;
    try {
      if (!this.context) {
        const Audio = window.AudioContext ?? window.webkitAudioContext;
        if (!Audio) return;
        this.context = new Audio();
        const ctx = this.context;
        this.master = ctx.createGain();
        this.master.gain.value = 0.39;
        this.master.connect(ctx.destination);
        this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const data = this.noise.getChannelData(0);
        let seed = 0xa67131a;
        for (let i = 0; i < data.length; i++) {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          data[i] = seed / 2147483648 - 1;
        }
      }
      if (this.context.state !== 'running') this.context.resume().catch(() => {});
    } catch { /* Play remains available on devices with audio disabled. */ }
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    if (enabled) this.unlock();
    if (this.master) this.master.gain.value = enabled ? 0.39 : 0;
  }

  burst(time, duration, frequency, gain, mode = 'bandpass', q = 0.55) {
    const ctx = this.context;
    const source = ctx.createBufferSource();
    source.buffer = this.noise;
    source.playbackRate.value = 0.85 + Math.random() * 0.32;
    const filter = ctx.createBiquadFilter();
    filter.type = mode;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const shape = ctx.createGain();
    shape.gain.setValueAtTime(0.0001, time);
    shape.gain.linearRampToValueAtTime(gain, time + 0.007);
    shape.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    source.connect(filter).connect(shape).connect(this.master);
    source.start(time, Math.random() * 0.64);
    source.stop(time + duration + 0.01);
  }

  tone(time, duration, start, end, gain, type = 'sine') {
    const ctx = this.context;
    const oscillator = ctx.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(start, time);
    oscillator.frequency.exponentialRampToValueAtTime(end, time + duration);
    const shape = ctx.createGain();
    shape.gain.setValueAtTime(0.0001, time);
    shape.gain.linearRampToValueAtTime(gain, time + 0.006);
    shape.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    oscillator.connect(shape).connect(this.master);
    oscillator.start(time);
    oscillator.stop(time + duration + 0.01);
  }

  play(kind, surface = 'dirt') {
    if (!this.enabled || this.context?.state !== 'running') return;
    const t = this.context.currentTime;
    const grit = { stone: 1050, wood: 430, foliage: 2250, dirt: 560, sand: 1490, liquid: 750, ice: 1810, cloth: 320, glass: 2730, gravel: 1250 }[surface] ?? 700;
    const pitch = 0.9 + Math.random() * 0.2;
    if (kind === 'step' || kind === 'land') {
      this.burst(t, kind === 'land' ? 0.17 : 0.105, grit * pitch, kind === 'land' ? 0.32 : 0.2);
      if (surface === 'wood' || surface === 'liquid') this.tone(t, 0.075, (surface === 'wood' ? 185 : 360) * pitch, 95, 0.07, 'triangle');
    } else if (kind === 'chip') {
      this.burst(t, 0.085, grit * 1.35 * pitch, 0.2);
      if (surface === 'stone' || surface === 'wood') this.tone(t, 0.045, grit * 0.55, grit * 0.26, 0.05, 'triangle');
    } else if (kind === 'break') {
      this.burst(t, 0.19, grit * 1.4 * pitch, 0.42);
      this.burst(t + 0.038, 0.11, grit * 0.71, 0.19);
    } else if (kind === 'place') {
      this.burst(t, 0.09, grit * 0.77, 0.29);
      this.tone(t, 0.075, grit * 0.46, grit * 0.24, 0.08, 'triangle');
    } else if (kind === 'swing') {
      this.burst(t, 0.085, 1340, 0.08, 'lowpass');
    } else if (kind === 'hit' || kind === 'hurt') {
      this.burst(t, 0.13, kind === 'hit' ? 665 : 335, 0.35);
      this.tone(t, 0.125, kind === 'hit' ? 146 : 112, 51, 0.14, 'triangle');
    } else if (kind === 'pickup') {
      this.tone(t, 0.092, 610 * pitch, 854 * pitch, 0.105, 'triangle');
    } else if (kind === 'craft') {
      this.tone(t, 0.11, 385, 325, 0.1, 'triangle');
      this.tone(t + 0.052, 0.16, 574, 610, 0.09, 'sine');
    } else if (kind === 'eat') {
      this.burst(t, 0.14, 1120 * pitch, 0.36, 'lowpass');
      this.burst(t + 0.042, 0.08, 2070 * pitch, 0.13);
    } else if (kind === 'bow') {
      this.burst(t, 0.10, 1150 * pitch, 0.17);
      this.tone(t, 0.15, 300 * pitch, 128, 0.07, 'triangle');
    } else if (kind === 'shield') {
      this.burst(t, 0.13, 2130, 0.31);
      this.tone(t, 0.15, 361, 208, 0.15, 'triangle');
    } else if (kind === 'door' || kind === 'chest') {
      this.burst(t, 0.075, 510, 0.25);
      this.burst(t + 0.09, 0.055, kind === 'chest' ? 850 : 1140, 0.18);
    } else if (kind === 'splash') {
      this.burst(t, 0.21, 1410 * pitch, 0.29, 'lowpass');
      this.tone(t + 0.05, 0.13, 160, 260, 0.06);
    } else if (kind === 'sleep') {
      this.tone(t, 0.38, 523, 523, 0.075);
      this.tone(t + 0.15, 0.44, 349, 349, 0.07);
    } else if (kind === 'cast') {
      this.tone(t, 0.22, 240 * pitch, 490 * pitch, 0.11, 'triangle');
      this.burst(t, 0.24, 1060, 0.25);
    } else if (kind === 'select') {
      this.burst(t, 0.04, 1700, 0.09);
    }
  }
}

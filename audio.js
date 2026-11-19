// Retro 16-bit SNES-style Web Audio Synthesizer (Zero external audio files)
class RetroAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.bgmPlaying = false;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) {
      this.stopBGM();
    } else if (this.bgmPlaying) {
      this.startBGM();
    }
    return this.muted;
  }

  playTone(freq, duration, type = 'square', volume = 0.12, delay = 0, slideTo = null) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  jump(big = false) {
    this.init();
    this.playTone(big ? 190 : 260, 0.18, 'square', 0.1, 0, big ? 560 : 680);
  }

  coin() {
    this.init();
    this.playTone(987.77, 0.07, 'square', 0.11, 0);       // B5
    this.playTone(1318.51, 0.24, 'square', 0.11, 0.07);   // E6
  }

  bump() {
    this.init();
    this.playTone(150, 0.09, 'triangle', 0.18, 0, 70);
  }

  brickBreak() {
    this.init();
    this.playTone(220, 0.06, 'sawtooth', 0.14, 0, 90);
    this.playTone(160, 0.08, 'square', 0.12, 0.04, 65);
    this.playTone(120, 0.1, 'triangle', 0.14, 0.08, 45);
  }

  stomp(combo = 0) {
    this.init();
    const base = 300 + Math.min(combo, 6) * 70;
    this.playTone(base, 0.08, 'square', 0.13, 0, base * 1.5);
    this.playTone(base * 1.6, 0.09, 'triangle', 0.12, 0.06, base * 2.0);
  }

  kick() {
    this.init();
    this.playTone(220, 0.07, 'sawtooth', 0.14, 0, 520);
  }

  powerupAppear() {
    this.init();
    const notes = [330, 392, 523, 659, 784];
    notes.forEach((n, i) => this.playTone(n, 0.07, 'triangle', 0.12, i * 0.055));
  }

  powerupCollect() {
    this.init();
    const notes = [392, 494, 587, 784, 659, 784, 988, 1046];
    notes.forEach((n, i) => this.playTone(n, 0.08, 'square', 0.1, i * 0.055));
  }

  shrink() {
    this.init();
    const notes = [660, 550, 440, 330, 220];
    notes.forEach((n, i) => this.playTone(n, 0.07, 'sawtooth', 0.11, i * 0.05));
  }

  die() {
    this.init();
    this.stopBGM();
    const notes = [494, 659, 0, 659, 659, 587, 523, 494, 392];
    notes.forEach((n, i) => {
      if (n > 0) this.playTone(n, 0.12, 'square', 0.11, i * 0.11);
    });
  }

  victory() {
    this.init();
    this.stopBGM();
    // Joyful SNES Course Clear fanfare
    const melody = [
      [523.25, 0.11], [659.25, 0.11], [783.99, 0.11], [1046.5, 0.22],
      [783.99, 0.11], [1046.5, 0.36],
      [880.0, 0.11], [987.77, 0.11], [1046.5, 0.45]
    ];
    let t = 0;
    for (const [freq, dur] of melody) {
      this.playTone(freq, dur, 'square', 0.11, t);
      this.playTone(freq * 0.5, dur, 'triangle', 0.12, t);
      t += dur + 0.02;
    }
  }

  startBGM() {
    this.bgmPlaying = true;
    if (this.muted) return;
    this.init();
    if (this.bgmTimer) return;

    // Sunny SNES-style upbeat ragtime/overworld loop (original cheerful melody)
    const lead = [
      659, 0, 784, 0, 880, 784, 659, 523,
      587, 0, 659, 0, 587, 0, 0, 0,
      659, 0, 784, 0, 1046, 988, 880, 784,
      659, 587, 523, 587, 659, 0, 0, 0,
      880, 0, 880, 988, 1046, 0, 784, 0,
      698, 0, 659, 587, 523, 0, 0, 0,
      587, 659, 698, 784, 880, 784, 659, 587,
      523, 0, 784, 0, 523, 0, 0, 0
    ];
    const bass = [
      262, 0, 196, 0, 262, 0, 196, 0,
      294, 0, 220, 0, 294, 0, 196, 0,
      262, 0, 196, 0, 262, 0, 220, 0,
      294, 0, 196, 0, 262, 0, 196, 0,
      349, 0, 262, 0, 349, 0, 262, 0,
      294, 0, 196, 0, 262, 0, 196, 0,
      294, 0, 196, 0, 220, 0, 196, 0,
      262, 0, 196, 0, 262, 0, 0, 0
    ];

    this.bgmTimer = setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const i = this.bgmStep % lead.length;
      if (lead[i]) this.playTone(lead[i], 0.13, 'square', 0.045, 0);
      if (bass[i]) this.playTone(bass[i], 0.16, 'triangle', 0.075, 0);
      this.bgmStep++;
    }, 165);
  }

  stopBGM() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}

window.retroAudio = new RetroAudio();

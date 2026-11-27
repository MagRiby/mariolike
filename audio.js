// Retro 16-bit SNES SPC700-style Web Audio Synthesizer & Multi-Channel Music Engine
// Features: Lookahead scheduler, swing groove, Marimba/Steel-Drum lead, Brass/Flute stabs,
// Bouncy Ragtime Bass, Tropical Percussion (Kick, Snare, Hi-Hat, Bongo), and full A-A'-B form!
class RetroAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.bgmGain = null;
    this.sfxGain = null;
    this.noiseBuffer = null;

    this.muted = false;
    this.bgmPlaying = false;
    this.schedulerId = null;
    this.nextNoteTime = 0;
    this.bgmStep = 0;

    // 132 BPM with 8th-note steps + light SNES swing
    this.bpm = 132;
    this.stepDuration = 60 / this.bpm / 2; // 8th note (~0.227s)
    this.swingAmount = 0.14;               // playful Super Mario World bounce!

    // Note frequency lookup (Hz)
    this.N = {
      _: 0,
      C2: 65.41, D2: 73.42, E2: 82.41, F2: 87.31, Fs2: 92.50, G2: 98.00, A2: 110.00, B2: 123.47,
      C3: 130.81, D3: 146.83, Eb3: 155.56, E3: 164.81, F3: 174.61, Fs3: 185.00, G3: 196.00, Ab3: 207.65, A3: 220.00, Bb3: 233.08, B3: 246.94,
      C4: 261.63, Cs4: 277.18, D4: 293.66, Eb4: 311.13, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.00, Ab4: 415.30, A4: 440.00, Bb4: 466.16, B4: 493.88,
      C5: 523.25, Cs5: 554.37, D5: 587.33, Eb5: 622.25, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, Ab5: 830.61, A5: 880.00, Bb5: 932.33, B5: 987.77,
      C6: 1046.50, D6: 1174.66, E6: 1318.51
    };

    this.buildSong();
  }

  buildSong() {
    // 192 steps total = 24 bars of 8th notes (Section A: 8 bars, A': 8 bars, Bridge B: 8 bars)
    // Section A: Sunny bouncy ragtime-tropical C-major theme
    const leadA = [
      // Bar 1 (C)                 // Bar 2 (C -> G7)
      'E5','_','G5','E5','C5','D5','E5','_',   'D5','_','G4','_','B4','D5','G5','_',
      // Bar 3 (C)                 // Bar 4 (F -> G7)
      'E5','_','G5','A5','G5','E5','C5','D5',  'F5','_','A5','G5','_','E5','D5','_',
      // Bar 5 (C)                 // Bar 6 (Am -> D7)
      'E5','_','G5','E5','C5','D5','E5','G5',  'A5','_','G5','Fs5','A5','_','G5','_',
      // Bar 7 (F -> G7)           // Bar 8 (C turnaround)
      'F5','E5','D5','C5','D5','_','B4','_',   'C5','_','G4','A4','C5','_','_','_'
    ];

    // Section A': Playful higher variation with chromatic SNES bounce
    const leadA2 = [
      // Bar 9 (C)                 // Bar 10 (G7)
      'E5','G5','C6','_','B5','A5','G5','_',   'F5','_','D5','B4','G4','B4','D5','F5',
      // Bar 11 (C -> C7)          // Bar 12 (F)
      'E5','_','G5','E5','G5','A5','Bb5','_',  'A5','_','F5','C5','F5','A5','C6','_',
      // Bar 13 (Dm -> G7)         // Bar 14 (Em -> A7)
      'B5','A5','G5','F5','E5','D5','B4','D5', 'G5','_','E5','C5','E5','G5','A5','_',
      // Bar 15 (Dm -> G7)         // Bar 16 (C -> C7 into Bridge!)
      'F5','_','D5','B4','G4','B4','D5','B4',  'C5','_','E5','G5','C6','_','_','_'
    ];

    // Section B: Bright lifting island Bridge (F -> C -> D7 -> G7 -> C)
    const leadB = [
      // Bar 17 (F)                // Bar 18 (F -> Fm)
      'A5','_','C6','A5','F5','G5','A5','_',   'Ab5','_','C6','Ab5','F5','_','D5','_',
      // Bar 19 (C)                // Bar 20 (A7)
      'G5','_','E5','C5','E5','G5','C6','_',   'A5','_','G5','E5','Cs5','E5','A5','_',
      // Bar 21 (D7)               // Bar 22 (G7)
      'Fs5','_','A5','Fs5','D5','E5','Fs5','A5','G5','_','B5','A5','G5','F5','D5','B4',
      // Bar 23 (F -> G7)          // Bar 24 (C upbeat fill back to A!)
      'A5','_','G5','F5','E5','D5','B4','G4',  'C5','D5','E5','G5','C6','_','G5','_'
    ];

    // Offbeat SNES calypso chord stabs (played softly by warm brass/flute)
    const chordsA = [
      '_',['C4','E4','G4'],'_','_', '_',['C4','E4','G4'],'_','_',
      '_',['B3','D4','G4'],'_','_', '_',['B3','D4','F4'],'_','_',
      '_',['C4','E4','G4'],'_','_', '_',['C4','E4','G4'],'_','_',
      '_',['C4','F4','A4'],'_','_', '_',['B3','D4','G4'],'_','_',
      '_',['C4','E4','G4'],'_','_', '_',['C4','E4','G4'],'_','_',
      '_',['C4','E4','A4'],'_','_', '_',['C4','Fs4','A4'],'_','_',
      '_',['C4','F4','A4'],'_','_', '_',['B3','D4','G4'],'_','_',
      '_',['C4','E4','G4'],'_','_', ['C4','E4','G4'],'_','_','_'
    ];

    const chordsA2 = [
      '_',['C4','E4','G4'],'_','_', '_',['C4','E4','G4'],'_','_',
      '_',['B3','D4','G4'],'_','_', '_',['B3','D4','F4'],'_','_',
      '_',['C4','E4','G4'],'_','_', '_',['C4','E4','Bb4'],'_','_',
      '_',['C4','F4','A4'],'_','_', '_',['C4','F4','A4'],'_','_',
      '_',['D4','F4','A4'],'_','_', '_',['B3','D4','G4'],'_','_',
      '_',['E4','G4','B4'],'_','_', '_',['Cs4','E4','A4'],'_','_',
      '_',['D4','F4','A4'],'_','_', '_',['B3','D4','G4'],'_','_',
      '_',['C4','E4','G4'],'_','_', ['C4','E4','G4'],'_','_','_'
    ];

    const chordsB = [
      '_',['C4','F4','A4'],'_','_', '_',['C4','F4','A4'],'_','_',
      '_',['C4','F4','Ab4'],'_','_','_',['C4','F4','Ab4'],'_','_',
      '_',['C4','E4','G4'],'_','_', '_',['C4','E4','G4'],'_','_',
      '_',['Cs4','E4','A4'],'_','_','_',['Cs4','E4','A4'],'_','_',
      '_',['C4','Fs4','A4'],'_','_','_',['C4','Fs4','A4'],'_','_',
      '_',['B3','D4','G4'],'_','_', '_',['B3','D4','F4'],'_','_',
      '_',['C4','F4','A4'],'_','_', '_',['B3','D4','G4'],'_','_',
      '_',['C4','E4','G4'],'_','_', ['B3','D4','G4'],'_','_','_'
    ];

    // Walking / Bouncy SNES Bassline
    const bassA = [
      'C3','_','G2','_','C3','_','E3','_',   'G2','_','D3','_','G2','_','B2','_',
      'C3','_','G2','_','C3','_','E3','_',   'F2','_','A2','_','G2','_','B2','_',
      'C3','_','G2','_','C3','_','B2','_',   'A2','_','E2','_','D3','_','Fs2','_',
      'F2','_','A2','_','G2','_','B2','_',   'C3','_','G2','_','C3','_','G2','_'
    ];

    const bassA2 = [
      'C3','_','G2','_','C3','_','E3','_',   'G2','_','D3','_','G2','_','B2','_',
      'C3','_','G2','_','C3','_','Bb2','_',  'A2','_','F2','_','C3','_','A2','_',
      'D3','_','A2','_','G2','_','B2','_',   'E2','_','B2','_','A2','_','E2','_',
      'D3','_','A2','_','G2','_','B2','_',   'C3','_','G2','_','C3','_','G2','_'
    ];

    const bassB = [
      'F2','_','C3','_','F2','_','A2','_',   'F2','_','C3','_','Ab2','_','F2','_',
      'C3','_','G2','_','C3','_','E3','_',   'A2','_','E2','_','A2','_','G2','_',
      'D3','_','A2','_','D3','_','Fs2','_',  'G2','_','D3','_','G2','_','B2','_',
      'F2','_','A2','_','G2','_','B2','_',   'C3','_','G2','_','C3','_','G2','_'
    ];

    this.song = {
      lead: [...leadA, ...leadA2, ...leadB],
      chords: [...chordsA, ...chordsA2, ...chordsB],
      bass: [...bassA, ...bassA2, ...bassB]
    };
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.85;
      this.masterGain.connect(this.ctx.destination);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = 0.72;
      this.bgmGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 1.0;
      this.sfxGain.connect(this.masterGain);

      // Create reusable 0.25s white noise buffer for SNES percussion
      const sampleRate = this.ctx.sampleRate;
      const len = Math.floor(sampleRate * 0.25);
      this.noiseBuffer = this.ctx.createBuffer(1, len, sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) {
      this.stopBGM(false);
    } else if (this.bgmPlaying) {
      this.startBGM();
    }
    return this.muted;
  }

  // --- SNES SPC700-INSPIRED INSTRUMENTS ---

  // 1. Bright Marimba / Steel-Drum Lead
  playMarimbaLead(freq, time, dur = 0.2, vol = 0.14) {
    if (!freq || this.muted || !this.ctx) return;

    // Warm fundamental (triangle) + bright bell-like overtone (sine at 2x + 3x)
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, time);

    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3400, time);
    filter.frequency.exponentialRampToValueAtTime(1100, time + dur);

    // Crisp woody percussive attack
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(vol * 0.42, time + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.32, time);
    g2.gain.exponentialRampToValueAtTime(0.01, time + 0.07);

    osc1.connect(filter);
    osc2.connect(g2);
    g2.connect(filter);
    filter.connect(gain);
    gain.connect(this.bgmGain);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + dur + 0.02);
    osc2.stop(time + dur + 0.02);
  }

  // 2. Warm SNES Brass / Organ Offbeat Chord Stab
  playChordStab(notes, time, dur = 0.14, vol = 0.036) {
    if (!notes || this.muted || !this.ctx) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1500, time);
    filter.frequency.exponentialRampToValueAtTime(650, time + dur);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    filter.connect(gain);
    gain.connect(this.bgmGain);

    for (const n of notes) {
      const freq = this.N[n];
      if (!freq) continue;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, time);
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + dur + 0.02);
    }
  }

  // 3. Bouncy Ragtime / Slap SNES Bass
  playBass(freq, time, dur = 0.21, vol = 0.16) {
    if (!freq || this.muted || !this.ctx) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq * 1.01, time);
    osc.frequency.exponentialRampToValueAtTime(freq, time + 0.025);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, time);
    filter.frequency.exponentialRampToValueAtTime(240, time + dur);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(vol * 0.55, time + 0.07);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.bgmGain);

    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  // 4. Retro SNES Percussion (Kick, Snare, Shaker Hi-Hat, Tropical Bongo)
  playKick(time, vol = 0.16) {
    if (this.muted || !this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, time);
    osc.frequency.exponentialRampToValueAtTime(46, time + 0.09);

    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.11);

    osc.connect(gain);
    gain.connect(this.bgmGain);
    osc.start(time);
    osc.stop(time + 0.12);
  }

  playSnare(time, vol = 0.075) {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1900, time);
    filter.Q.value = 1.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.085);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.bgmGain);
    src.start(time);
    src.stop(time + 0.09);
  }

  playHiHat(time, vol = 0.032) {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(6500, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.032);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.bgmGain);
    src.start(time);
    src.stop(time + 0.04);
  }

  playBongo(time, high = true, vol = 0.065) {
    if (this.muted || !this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    const f = high ? 340 : 230;
    osc.frequency.setValueAtTime(f * 1.18, time);
    osc.frequency.exponentialRampToValueAtTime(f, time + 0.055);

    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.075);

    osc.connect(gain);
    gain.connect(this.bgmGain);
    osc.start(time);
    osc.stop(time + 0.08);
  }

  // --- LOOKAHEAD SCHEDULER (Zero-Jitter SNES Groove!) ---
  scheduleStep(stepIndex, time) {
    const len = this.song.lead.length;
    const idx = stepIndex % len;
    const beatInBar = idx % 8; // 8 eighth-notes per bar

    // Apply subtle swing to odd 8th notes
    const swingOffset = (idx % 2 === 1) ? this.stepDuration * this.swingAmount : 0;
    const t = time + swingOffset;

    // 1. Lead Marimba / Steel Drum
    const leadNote = this.song.lead[idx];
    if (leadNote && leadNote !== '_') {
      // Sustain slightly longer if the next step is a rest
      const nextNote = this.song.lead[(idx + 1) % len];
      const dur = nextNote === '_' ? this.stepDuration * 1.65 : this.stepDuration * 0.92;
      this.playMarimbaLead(this.N[leadNote], t, dur, 0.14);
    }

    // 2. Warm Offbeat Chord Stabs
    const chord = this.song.chords[idx];
    if (Array.isArray(chord)) {
      this.playChordStab(chord, t, this.stepDuration * 0.85, 0.036);
    }

    // 3. Walking / Bouncy Bass
    const bassNote = this.song.bass[idx];
    if (bassNote && bassNote !== '_') {
      this.playBass(this.N[bassNote], t, this.stepDuration * 1.4, 0.17);
    }

    // 4. Tropical SNES Rhythm Section
    if (beatInBar === 0 || beatInBar === 4) {
      this.playKick(t, 0.15);
    }
    if (beatInBar === 2 || beatInBar === 6) {
      this.playSnare(t, 0.065);
    }
    // Crisp shaker hi-hat on every step, accented on offbeats
    this.playHiHat(t, beatInBar % 2 === 1 ? 0.036 : 0.02);

    // Playful Yoshi's-Island-style bongo accents!
    if (beatInBar === 3) this.playBongo(t, true, 0.055);
    if (beatInBar === 7) this.playBongo(t, false, 0.05);
  }

  startBGM() {
    this.bgmPlaying = true;
    if (this.muted) return;
    this.init();
    if (this.schedulerId) return;

    this.nextNoteTime = this.ctx.currentTime + 0.06;
    const lookaheadMs = 25;
    const scheduleAheadSec = 0.12;

    this.schedulerId = setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      while (this.nextNoteTime < this.ctx.currentTime + scheduleAheadSec) {
        this.scheduleStep(this.bgmStep, this.nextNoteTime);
        this.nextNoteTime += this.stepDuration;
        this.bgmStep++;
      }
    }, lookaheadMs);
  }

  stopBGM(resetFlag = true) {
    if (resetFlag) this.bgmPlaying = false;
    if (this.schedulerId) {
      clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
  }

  // --- CRISP RETRO SOUND EFFECTS ---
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
    gain.connect(this.sfxGain || this.ctx.destination);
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
}

window.retroAudio = new RetroAudio();

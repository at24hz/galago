// Web Audio API Arcade Sound Synthesizer inspired by Namco's 1981 Galaga WSG

interface NoteEvent {
  freq: number;
  start: number; // seconds offset
  dur: number;
  vol?: number;
  wave?: OscillatorType;
}

const NOTE_FREQ: Record<string, number> = {
  C3: 130.81,
  D3: 146.83,
  Eb3: 155.56,
  E3: 164.81,
  F3: 174.61,
  Fs3: 185.0,
  G3: 196.0,
  Ab3: 207.65,
  A3: 220.0,
  Bb3: 233.08,
  B3: 246.94,
  C4: 261.63,
  Cs4: 277.18,
  D4: 293.66,
  Eb4: 311.13,
  E4: 329.63,
  F4: 349.23,
  Fs4: 369.99,
  G4: 392.0,
  Ab4: 415.3,
  A4: 440.0,
  Bb4: 466.16,
  B4: 493.88,
  C5: 523.25,
  Cs5: 554.37,
  D5: 587.33,
  Eb5: 622.25,
  E5: 659.25,
  F5: 698.46,
  Fs5: 739.99,
  G5: 783.99,
  Ab5: 830.61,
  A5: 880.0,
  Bb5: 932.33,
  B5: 987.77,
  C6: 1046.5,
  D6: 1174.66,
  E6: 1318.51,
  G6: 1567.98,
};

export class GalagaSound {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private wsgWave: PeriodicWave | null = null;
  private muted = false;

  // Active continuous tractor beam nodes
  private beamNodes: {
    osc1: OscillatorNode;
    osc2: OscillatorNode;
    lfo: OscillatorNode;
    gain: GainNode;
  } | null = null;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.32, this.ctx.currentTime, 0.015);
    }
    if (muted) {
      this.stopTractorBeam();
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.32;
      this.masterGain.connect(this.ctx.destination);
      this.createNoiseBuffer();
      this.createNamcoWave();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 1.2;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    // Crisp LFSR-like arcade stepped noise
    let lfsr = 0x7fff;
    for (let i = 0; i < length; i++) {
      if (i % 3 === 0) {
        const bit = ((lfsr >> 0) ^ (lfsr >> 1)) & 1;
        lfsr = (lfsr >> 1) | (bit << 14);
      }
      data[i] = (lfsr & 1 ? 1 : -1) * 0.7 + (Math.random() * 2 - 1) * 0.3;
    }
    this.noiseBuffer = buffer;
  }

  private createNamcoWave(): void {
    if (!this.ctx) return;
    // Namco WSG-inspired rich brassy pulse/saw harmonic profile
    const real = new Float32Array([0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const imag = new Float32Array([0, 1.0, 0.42, 0.58, 0.18, 0.34, 0.1, 0.2, 0.08]);
    this.wsgWave = this.ctx.createPeriodicWave(real, imag, { disableNormalization: false });
  }

  private ensureReady(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) this.unlock();
    if (!this.ctx || !this.masterGain) return null;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playSequence(notes: NoteEvent[], useWsg = true): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime + 0.015;

    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      if (useWsg && !n.wave && this.wsgWave) {
        osc.setPeriodicWave(this.wsgWave);
      } else {
        osc.type = n.wave ?? 'square';
      }
      osc.frequency.setValueAtTime(n.freq, now + n.start);

      const peak = n.vol ?? 0.28;
      const t0 = now + n.start;
      const t1 = t0 + n.dur;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(peak, t0 + 0.008);
      gain.gain.setValueAtTime(peak * 0.85, Math.max(t0 + 0.012, t1 - 0.025));
      gain.gain.exponentialRampToValueAtTime(0.0001, t1);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t1 + 0.01);
    }
  }

  /** Classic Galaga Opening Stage Start Theme */
  public playStartTheme(): void {
    const step = 0.115;
    // Lead melody inspired by Galaga's iconic upbeat opening fanfare
    const lead: [string, number, number][] = [
      ['G4', 0, 1],
      ['C5', 1, 1],
      ['D5', 2, 1],
      ['E5', 3, 2],
      ['D5', 5, 1],
      ['C5', 6, 1],
      ['E5', 7, 1],
      ['G5', 8, 2.2],
      ['F5', 10.5, 1],
      ['E5', 11.5, 1],
      ['D5', 12.5, 2],
      ['G4', 15, 1],
      ['B4', 16, 1],
      ['D5', 17, 1],
      ['F5', 18, 2],
      ['E5', 20, 1],
      ['D5', 21, 1],
      ['C5', 22, 1.5],
      ['G5', 24, 1.5],
      ['C6', 25.8, 4.0],
    ];

    const bass: [string, number, number][] = [
      ['C3', 0, 2],
      ['G3', 2, 2],
      ['C3', 4, 2],
      ['E3', 6, 2],
      ['G3', 8, 2.5],
      ['F3', 10.5, 2],
      ['G3', 12.5, 2.5],
      ['G3', 15, 2],
      ['B3', 17, 2],
      ['G3', 19, 2],
      ['C4', 22, 1.8],
      ['G3', 24, 1.8],
      ['C3', 25.8, 4.0],
    ];

    const notes: NoteEvent[] = [];
    for (const [k, s, d] of lead) {
      notes.push({ freq: NOTE_FREQ[k], start: s * step, dur: d * step * 0.92, vol: 0.28 });
    }
    for (const [k, s, d] of bass) {
      notes.push({
        freq: NOTE_FREQ[k],
        start: s * step,
        dur: d * step * 0.88,
        vol: 0.2,
        wave: 'triangle',
      });
    }
    this.playSequence(notes, true);
  }

  /** Player laser shot */
  public playShot(isDual = false): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(isDual ? 1680 : 1480, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.085);

    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.095);

    if (isDual) {
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(1240, now + 0.01);
      osc2.frequency.exponentialRampToValueAtTime(280, now + 0.095);
      gain2.gain.setValueAtTime(0.16, now + 0.01);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc2.connect(gain2);
      gain2.connect(this.masterGain);
      osc2.start(now + 0.01);
      osc2.stop(now + 0.105);
    }
  }

  /** Enemy destroyed (Bee / Butterfly / Morph) */
  public playEnemyDestroy(kind: 'bee' | 'butterfly' | 'boss' | 'special'): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // Pitch sweep pop
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = kind === 'boss' ? 'sawtooth' : 'square';

    const startF = kind === 'boss' ? 520 : kind === 'special' ? 980 : kind === 'butterfly' ? 760 : 620;
    const endF = kind === 'boss' ? 72 : 130;
    const dur = kind === 'boss' ? 0.34 : 0.16;

    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(endF, now + dur);

    gain.gain.setValueAtTime(kind === 'boss' ? 0.32 : 0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.01);

    // Crisp noise crunch
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(kind === 'boss' ? 620 : 1200, now);
      filter.Q.value = 1.4;

      const ng = ctx.createGain();
      ng.gain.setValueAtTime(kind === 'boss' ? 0.36 : 0.18, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + (kind === 'boss' ? 0.36 : 0.13));

      noise.connect(filter);
      filter.connect(ng);
      ng.connect(this.masterGain);
      noise.start(now);
      noise.stop(now + (kind === 'boss' ? 0.38 : 0.14));
    }
  }

  /** Metallic clang when Boss Galaga takes its first hit (green -> blue) */
  public playBossArmorHit(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const freqs = [1180, 1740];
    for (const f of freqs) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.setValueAtTime(f * 1.12, now + 0.035);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, now + 0.16);

      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.18);
    }
  }

  /** Enemy swooping dive whistle */
  public playDive(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.42);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(22, now);
    lfoGain.gain.setValueAtTime(55, now);

    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.45);
    lfo.stop(now + 0.45);
  }

  /** Iconic Galaga oscillating Tractor Beam loop */
  public startTractorBeam(): void {
    if (this.beamNodes) return;
    const ctx = this.ensureReady();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain1 = ctx.createGain();
    const lfoGain2 = ctx.createGain();
    const gain = ctx.createGain();

    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(420, now);
    osc2.frequency.setValueAtTime(630, now);

    lfo.type = 'triangle';
    lfo.frequency.setValueAtTime(10.5, now);
    lfoGain1.gain.setValueAtTime(175, now);
    lfoGain2.gain.setValueAtTime(220, now);

    lfo.connect(lfoGain1);
    lfo.connect(lfoGain2);
    lfoGain1.connect(osc1.frequency);
    lfoGain2.connect(osc2.frequency);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.08);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(this.masterGain);

    osc1.start(now);
    osc2.start(now);
    lfo.start(now);

    this.beamNodes = { osc1, osc2, lfo, gain };
  }

  public stopTractorBeam(): void {
    if (!this.beamNodes || !this.ctx) return;
    const now = this.ctx.currentTime;
    const { osc1, osc2, lfo, gain } = this.beamNodes;
    this.beamNodes = null;
    try {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0.0001, now, 0.03);
      osc1.stop(now + 0.12);
      osc2.stop(now + 0.12);
      lfo.stop(now + 0.12);
    } catch {
      // Ignore already-stopped nodes
    }
  }

  /** Dramatic jingle when fighter is captured by tractor beam */
  public playCaptured(): void {
    this.stopTractorBeam();
    const step = 0.095;
    const notes: NoteEvent[] = [
      { freq: NOTE_FREQ.E5, start: 0, dur: step * 0.9, vol: 0.26 },
      { freq: NOTE_FREQ.Eb5, start: step * 1, dur: step * 0.9, vol: 0.26 },
      { freq: NOTE_FREQ.D5, start: step * 2, dur: step * 0.9, vol: 0.26 },
      { freq: NOTE_FREQ.Cs5, start: step * 3, dur: step * 0.9, vol: 0.26 },
      { freq: NOTE_FREQ.C5, start: step * 4, dur: step * 1.5, vol: 0.26 },
      { freq: NOTE_FREQ.B4, start: step * 5.6, dur: step * 1.5, vol: 0.26 },
      { freq: NOTE_FREQ.Bb4, start: step * 7.2, dur: step * 2.4, vol: 0.28 },
    ];
    this.playSequence(notes, true);
  }

  /** Iconic Fighter Rescued / Dual Fighter Docking Fanfare */
  public playRescueFanfare(): void {
    const step = 0.105;
    const lead: [string, number, number][] = [
      ['C5', 0, 1],
      ['E5', 1, 1],
      ['G5', 2, 1],
      ['C6', 3, 2],
      ['G5', 5, 1],
      ['A5', 6, 1],
      ['B5', 7, 1],
      ['C6', 8, 2],
      ['G5', 10, 1],
      ['E5', 11, 1],
      ['C5', 12, 1],
      ['G5', 13, 1.5],
      ['C6', 14.8, 3.6],
    ];
    const harmony: [string, number, number][] = [
      ['C4', 0, 3],
      ['E4', 3, 2],
      ['G4', 5, 3],
      ['E4', 8, 2],
      ['C4', 10, 3],
      ['G4', 13, 1.8],
      ['E4', 14.8, 3.6],
    ];
    const notes: NoteEvent[] = [
      ...lead.map(([k, s, d]) => ({ freq: NOTE_FREQ[k], start: s * step, dur: d * step * 0.9, vol: 0.28 })),
      ...harmony.map(([k, s, d]) => ({
        freq: NOTE_FREQ[k],
        start: s * step,
        dur: d * step * 0.85,
        vol: 0.18,
        wave: 'triangle' as OscillatorType,
      })),
    ];
    this.playSequence(notes, true);
  }

  /** Heavy arcade explosion when player fighter is destroyed */
  public playPlayerExplosion(): void {
    this.stopTractorBeam();
    const ctx = this.ensureReady();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // Low sub boom
    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.65);
    og.gain.setValueAtTime(0.38, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
    osc.connect(og);
    og.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.7);

    // Filtered noise roar
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1600, now);
      filter.frequency.exponentialRampToValueAtTime(180, now + 0.72);

      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.5, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.75);

      noise.connect(filter);
      filter.connect(ng);
      ng.connect(this.masterGain);
      noise.start(now);
      noise.stop(now + 0.78);
    }
  }

  /** Challenging Stage Intro Fanfare */
  public playChallengingStart(): void {
    const step = 0.095;
    const notes: NoteEvent[] = [
      { freq: NOTE_FREQ.G4, start: 0, dur: step * 0.9, vol: 0.26 },
      { freq: NOTE_FREQ.C5, start: step * 1, dur: step * 0.9, vol: 0.26 },
      { freq: NOTE_FREQ.E5, start: step * 2, dur: step * 0.9, vol: 0.26 },
      { freq: NOTE_FREQ.G5, start: step * 3, dur: step * 1.4, vol: 0.28 },
      { freq: NOTE_FREQ.E5, start: step * 4.6, dur: step * 0.9, vol: 0.26 },
      { freq: NOTE_FREQ.G5, start: step * 5.6, dur: step * 2.8, vol: 0.3 },
    ];
    this.playSequence(notes, true);
  }

  /** Challenging Stage Perfect 40/40 Fanfare */
  public playPerfectFanfare(): void {
    const step = 0.09;
    const seq: [string, number, number][] = [
      ['C5', 0, 1],
      ['D5', 1, 1],
      ['E5', 2, 1],
      ['G5', 3, 1],
      ['A5', 4, 1],
      ['G5', 5, 1],
      ['C6', 6, 2],
      ['G5', 8, 1],
      ['C6', 9, 1],
      ['E6', 10, 1.5],
      ['G6', 11.6, 4.0],
    ];
    this.playSequence(
      seq.map(([k, s, d]) => ({ freq: NOTE_FREQ[k], start: s * step, dur: d * step * 0.92, vol: 0.28 })),
      true,
    );
  }

  /** 1UP Extra Life Chime */
  public playExtraLife(): void {
    const step = 0.075;
    const seq = ['E5', 'G5', 'E6', 'C6', 'D6', 'G6'];
    this.playSequence(
      seq.map((k, i) => ({
        freq: NOTE_FREQ[k],
        start: i * step,
        dur: step * 0.95,
        vol: 0.28,
        wave: 'square',
      })),
      false,
    );
  }

  /** Stage flag blip / tally tick */
  public playTick(high = false): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(high ? 1120 : 780, now);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  /** Subtle authentic Galaga formation heartbeat pulse */
  public playFormationBeat(phase: number): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.masterGain || this.beamNodes) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(phase % 2 === 0 ? 118 : 142, now);
    osc.frequency.exponentialRampToValueAtTime(76, now + 0.09);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }
}

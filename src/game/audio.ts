export type MusicGenre = 'title' | 'meadow' | 'canyon' | 'frost' | 'volcano' | 'boss';

interface GenreTrack {
  bpm: number;
  bassWave: OscillatorType;
  leadWave: OscillatorType;
  arpWave: OscillatorType;
  leadGain: number;
  bassGain: number;
  arpGain: number;
  bassMidi: number[]; // 16 steps (0 = rest)
  leadMidi: number[]; // 16 steps
  arpMidi: number[]; // 16 steps
  kickSteps: number[];
  snareSteps: number[];
  hatSteps: number[];
}

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

const GENRE_TRACKS: Record<MusicGenre, GenreTrack> = {
  // Playful comic sketchbook groove for Title & Shop
  title: {
    bpm: 108,
    bassWave: 'triangle',
    leadWave: 'triangle',
    arpWave: 'sine',
    leadGain: 0.065,
    bassGain: 0.11,
    arpGain: 0.04,
    bassMidi: [48, 0, 55, 0, 52, 0, 55, 0, 53, 0, 57, 0, 55, 0, 50, 0],
    leadMidi: [72, 0, 76, 79, 0, 76, 74, 0, 72, 74, 76, 0, 79, 0, 74, 0],
    arpMidi: [60, 64, 67, 64, 60, 64, 67, 64, 65, 69, 72, 69, 67, 71, 74, 71],
    kickSteps: [0, 8, 10],
    snareSteps: [4, 12],
    hatSteps: [0, 2, 4, 6, 8, 10, 12, 14],
  },
  // Stages 1-5: Sketchbook Meadows — Upbeat Adventure Folk-Chiptune
  meadow: {
    bpm: 126,
    bassWave: 'triangle',
    leadWave: 'square',
    arpWave: 'triangle',
    leadGain: 0.055,
    bassGain: 0.12,
    arpGain: 0.042,
    bassMidi: [48, 0, 48, 55, 45, 0, 45, 52, 41, 0, 41, 48, 43, 0, 47, 50],
    leadMidi: [72, 74, 76, 0, 79, 76, 74, 72, 69, 0, 72, 76, 74, 0, 71, 74],
    arpMidi: [60, 64, 67, 72, 57, 60, 64, 69, 53, 57, 60, 65, 55, 59, 62, 67],
    kickSteps: [0, 4, 8, 12],
    snareSteps: [4, 12, 15],
    hatSteps: [2, 6, 10, 14],
  },
  // Stages 6-10: Canyon Outlands — Spaghetti Western Twang & Gallop
  canyon: {
    bpm: 118,
    bassWave: 'sawtooth',
    leadWave: 'sine',
    arpWave: 'triangle',
    leadGain: 0.075,
    bassGain: 0.085,
    arpGain: 0.048,
    bassMidi: [38, 0, 38, 45, 38, 0, 41, 43, 38, 0, 38, 45, 43, 0, 41, 40],
    leadMidi: [74, 0, 77, 79, 81, 0, 79, 77, 74, 0, 72, 74, 69, 0, 0, 72],
    arpMidi: [50, 57, 62, 57, 53, 57, 60, 57, 50, 57, 62, 57, 48, 55, 60, 55],
    kickSteps: [0, 3, 6, 8, 11, 14],
    snareSteps: [4, 12],
    hatSteps: [0, 2, 4, 6, 8, 10, 12, 14],
  },
  // Stages 11-15: Frostpeak & Ruins — Orchestral Medieval Synth
  frost: {
    bpm: 112,
    bassWave: 'sawtooth',
    leadWave: 'triangle',
    arpWave: 'sine',
    leadGain: 0.08,
    bassGain: 0.09,
    arpGain: 0.052,
    bassMidi: [40, 40, 0, 47, 43, 43, 0, 47, 48, 48, 0, 43, 47, 0, 42, 47],
    leadMidi: [76, 0, 79, 78, 76, 74, 71, 0, 72, 74, 76, 79, 78, 0, 74, 71],
    arpMidi: [64, 67, 71, 76, 62, 67, 71, 74, 60, 64, 67, 72, 59, 66, 71, 74],
    kickSteps: [0, 6, 8, 14],
    snareSteps: [4, 12],
    hatSteps: [0, 4, 8, 12],
  },
  // Stages 16-20: Volcanic Doom & Sky Fortress — High-Energy Synth-Rock
  volcano: {
    bpm: 140,
    bassWave: 'sawtooth',
    leadWave: 'sawtooth',
    arpWave: 'square',
    leadGain: 0.058,
    bassGain: 0.1,
    arpGain: 0.036,
    bassMidi: [42, 42, 45, 42, 47, 42, 49, 47, 42, 42, 45, 42, 40, 40, 44, 47],
    leadMidi: [78, 0, 81, 83, 85, 83, 81, 78, 76, 78, 81, 0, 83, 81, 78, 76],
    arpMidi: [54, 61, 66, 61, 54, 61, 66, 61, 52, 59, 64, 59, 56, 61, 64, 68],
    kickSteps: [0, 2, 6, 8, 10, 14],
    snareSteps: [4, 12],
    hatSteps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
  },
  // Boss Battle Override — Intense Double-Time Showdown
  boss: {
    bpm: 148,
    bassWave: 'sawtooth',
    leadWave: 'square',
    arpWave: 'sawtooth',
    leadGain: 0.064,
    bassGain: 0.115,
    arpGain: 0.038,
    bassMidi: [38, 38, 41, 38, 44, 43, 41, 38, 38, 38, 45, 44, 43, 41, 40, 38],
    leadMidi: [74, 74, 77, 0, 80, 79, 77, 74, 81, 0, 80, 79, 77, 76, 74, 0],
    arpMidi: [50, 57, 62, 65, 50, 56, 62, 68, 50, 57, 62, 69, 49, 55, 61, 67],
    kickSteps: [0, 2, 4, 6, 8, 10, 12, 14],
    snareSteps: [4, 12, 15],
    hatSteps: [0, 2, 4, 6, 8, 10, 12, 14],
  },
};

export function getGenreForStage(stage: number): MusicGenre {
  const s = ((Math.max(1, stage) - 1) % 20) + 1;
  if (s <= 5) return 'meadow';
  if (s <= 10) return 'canyon';
  if (s <= 15) return 'frost';
  return 'volcano';
}

class SoundSynthesizer {
  private ctx: AudioContext | null = null;
  private sfxBus: GainNode | null = null;
  private bgmBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private sfxEnabled = true;
  private musicEnabled = true;
  private currentGenre: MusicGenre = 'title';
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private bgmNextNoteTime = 0;

  public setEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
    if (this.sfxBus && this.ctx) {
      this.sfxBus.gain.setTargetAtTime(enabled ? 0.9 : 0, this.ctx.currentTime, 0.02);
    }
  }

  public isEnabled(): boolean {
    return this.sfxEnabled;
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (this.bgmBus && this.ctx) {
      this.bgmBus.gain.setTargetAtTime(enabled ? 0.42 : 0, this.ctx.currentTime, 0.06);
    }
    if (enabled) {
      this.startMusicLoop();
    } else {
      this.stopMusicLoop();
    }
  }

  public isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  public setMusicGenre(genre: MusicGenre): void {
    if (this.currentGenre === genre) return;
    this.currentGenre = genre;
    this.bgmStep = 0;
    if (this.musicEnabled && this.ctx && this.ctx.state === 'running' && this.bgmTimer === null) {
      this.startMusicLoop();
    }
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      try {
        const ctx = new AudioCtx();
        this.ctx = ctx;

        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.knee.value = 18;
        comp.ratio.value = 6;
        comp.attack.value = 0.004;
        comp.release.value = 0.14;

        const master = ctx.createGain();
        master.gain.value = 0.85;

        const sfxBus = ctx.createGain();
        sfxBus.gain.value = this.sfxEnabled ? 0.9 : 0;

        const bgmBus = ctx.createGain();
        bgmBus.gain.value = this.musicEnabled ? 0.42 : 0;

        sfxBus.connect(comp);
        bgmBus.connect(comp);
        comp.connect(master);
        master.connect(ctx.destination);

        this.sfxBus = sfxBus;
        this.bgmBus = bgmBus;

        // Pre-build reusable 1s white noise buffer
        const len = Math.floor(ctx.sampleRate * 1.0);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i += 1) {
          data[i] = Math.random() * 2 - 1;
        }
        this.noiseBuffer = buf;
      } catch {
        this.ctx = null;
        return;
      }
    }

    if (this.ctx.state === 'suspended') {
      this.ctx
        .resume()
        .then(() => {
          if (this.musicEnabled) this.startMusicLoop();
        })
        .catch(() => {});
    } else if (this.musicEnabled) {
      this.startMusicLoop();
    }
  }

  private getSfxContext(): { ctx: AudioContext; bus: GainNode } | null {
    if (!this.sfxEnabled) return null;
    if (!this.ctx) this.unlock();
    if (!this.ctx || !this.sfxBus || this.ctx.state === 'closed') return null;
    return { ctx: this.ctx, bus: this.sfxBus };
  }

  // ---- Background Music Sequencer ----
  private startMusicLoop(): void {
    if (!this.musicEnabled || !this.ctx || !this.bgmBus) return;
    if (this.bgmTimer !== null) return;
    this.bgmNextNoteTime = this.ctx.currentTime + 0.05;
    this.bgmTimer = window.setInterval(() => this.scheduleMusicSteps(), 45);
  }

  private stopMusicLoop(): void {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private scheduleMusicSteps(): void {
    if (!this.musicEnabled || !this.ctx || !this.bgmBus || this.ctx.state !== 'running') return;
    const track = GENRE_TRACKS[this.currentGenre] ?? GENRE_TRACKS.meadow;
    const stepDur = 60 / track.bpm / 4; // 16th note
    const lookahead = 0.14;

    if (this.bgmNextNoteTime < this.ctx.currentTime - 0.2) {
      this.bgmNextNoteTime = this.ctx.currentTime + 0.04;
    }

    while (this.bgmNextNoteTime < this.ctx.currentTime + lookahead) {
      this.triggerBgmStep(this.bgmStep, this.bgmNextNoteTime, stepDur, track);
      this.bgmNextNoteTime += stepDur;
      this.bgmStep = (this.bgmStep + 1) % 16;
    }
  }

  private triggerBgmStep(step: number, time: number, stepDur: number, track: GenreTrack): void {
    if (!this.ctx || !this.bgmBus) return;
    const ctx = this.ctx;
    const bus = this.bgmBus;

    const bass = track.bassMidi[step];
    if (bass > 0) {
      this.playBgmVoice(ctx, bus, midiToHz(bass), time, stepDur * 1.65, track.bassWave, track.bassGain, 520);
    }

    const arp = track.arpMidi[step];
    if (arp > 0) {
      this.playBgmVoice(ctx, bus, midiToHz(arp), time, stepDur * 0.9, track.arpWave, track.arpGain, 1600);
    }

    const lead = track.leadMidi[step];
    if (lead > 0) {
      this.playBgmVoice(ctx, bus, midiToHz(lead), time, stepDur * 1.4, track.leadWave, track.leadGain, 2400);
    }

    if (track.kickSteps.includes(step)) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(125, time);
      osc.frequency.exponentialRampToValueAtTime(42, time + 0.11);
      g.gain.setValueAtTime(0.18, time);
      g.gain.exponentialRampToValueAtTime(0.0008, time + 0.12);
      osc.connect(g);
      g.connect(bus);
      osc.start(time);
      osc.stop(time + 0.13);
    }

    if (track.snareSteps.includes(step) && this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filt = ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.value = 1850;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.085, time);
      g.gain.exponentialRampToValueAtTime(0.0008, time + 0.09);
      src.connect(filt);
      filt.connect(g);
      g.connect(bus);
      src.start(time);
      src.stop(time + 0.1);
    }

    if (track.hatSteps.includes(step) && this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filt = ctx.createBiquadFilter();
      filt.type = 'highpass';
      filt.frequency.value = 6200;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.032, time);
      g.gain.exponentialRampToValueAtTime(0.0008, time + 0.04);
      src.connect(filt);
      filt.connect(g);
      g.connect(bus);
      src.start(time);
      src.stop(time + 0.045);
    }
  }

  private playBgmVoice(
    ctx: AudioContext,
    bus: GainNode,
    hz: number,
    time: number,
    dur: number,
    wave: OscillatorType,
    vol: number,
    cutoffHz: number,
  ): void {
    const osc = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = wave;
    osc.frequency.setValueAtTime(hz, time);

    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(cutoffHz, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + dur);

    osc.connect(filt);
    filt.connect(gain);
    gain.connect(bus);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  // ---- Low-Level Layered SFX Primitives ----
  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
    filterHz?: number,
  ): void {
    const env = this.getSfxContext();
    if (!env) return;
    const { ctx, bus } = env;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(28, freqStart), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(28, freqEnd), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + duration);

    if (filterHz) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(filterHz, now);
      osc.connect(f);
      f.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(bus);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private noise(
    duration: number,
    volume: number,
    filterType: BiquadFilterType,
    freqHz: number,
    delay = 0,
    q = 1,
  ): void {
    const env = this.getSfxContext();
    if (!env || !this.noiseBuffer) return;
    const { ctx, bus } = env;
    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freqHz, now);
    filter.Q.value = q;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(bus);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  // ---- Custom Sound Effects for Every Event & Unit ----
  public playBowTwang(kind: 'standard' | 'piercing' | 'explosive' | boolean = 'standard'): void {
    const mode = kind === true ? 'piercing' : kind === false ? 'standard' : kind;
    if (mode === 'piercing') {
      // Heavy steel crossbow snap + whistling bolt
      this.tone(175, 520, 0.13, 'sawtooth', 0.14, 0, 1400);
      this.tone(920, 1680, 0.12, 'sine', 0.06, 0.02);
      this.noise(0.09, 0.11, 'bandpass', 2400, 0, 2.2);
    } else if (mode === 'explosive') {
      // Deep bow thump + fiery flare whoosh
      this.tone(190, 410, 0.12, 'triangle', 0.15);
      this.noise(0.18, 0.14, 'bandpass', 950, 0.01, 1.1);
      this.tone(520, 290, 0.16, 'sawtooth', 0.06, 0.02, 1200);
    } else {
      // Crisp wooden bowstring twang + harmonic
      this.tone(245, 540, 0.1, 'triangle', 0.15);
      this.tone(490, 290, 0.08, 'sine', 0.07, 0.015);
      this.noise(0.06, 0.075, 'highpass', 2800, 0.005);
    }
  }

  public playArrowHit(kind: 'standard' | 'piercing' | 'explosive' = 'standard'): void {
    if (kind === 'piercing') {
      this.tone(1100, 480, 0.07, 'sawtooth', 0.09, 0, 2200);
      this.noise(0.05, 0.09, 'highpass', 3200);
    } else {
      this.tone(240, 88, 0.065, 'triangle', 0.12);
      this.noise(0.045, 0.07, 'bandpass', 1400);
    }
  }

  public playArrowRicochet(): void {
    // Harmless stone/iron ricochet when an arrow hits the enemy castle wall
    this.tone(1320, 2150, 0.09, 'sine', 0.08);
    this.tone(860, 420, 0.08, 'triangle', 0.07, 0.01);
    this.noise(0.05, 0.07, 'highpass', 3500);
  }

  public playSwordClash(): void {
    const jitter = 0.92 + Math.random() * 0.18;
    this.tone(1180 * jitter, 540 * jitter, 0.09, 'sawtooth', 0.065, 0, 2800);
    this.tone(2150 * jitter, 1420 * jitter, 0.07, 'sine', 0.045, 0.006);
    this.noise(0.055, 0.07, 'bandpass', 3600, 0, 2.5);
  }

  public playSpearThrust(): void {
    this.noise(0.08, 0.09, 'bandpass', 2100, 0, 1.8);
    this.tone(460, 180, 0.075, 'triangle', 0.1, 0.01);
  }

  public playShieldBash(): void {
    this.tone(160, 62, 0.12, 'triangle', 0.16);
    this.tone(420, 220, 0.08, 'square', 0.05, 0, 900);
    this.noise(0.07, 0.09, 'lowpass', 950);
  }

  public playNinjaSlash(isCrit = false): void {
    this.noise(0.055, 0.085, 'highpass', 4200, 0);
    this.noise(0.055, 0.085, 'highpass', 4800, 0.045);
    this.tone(1650, 920, 0.06, 'sine', 0.06, 0);
    if (isCrit) {
      this.tone(1046, 1568, 0.11, 'triangle', 0.11, 0.02);
    }
  }

  public playGolemSlam(): void {
    this.tone(115, 34, 0.28, 'sine', 0.24);
    this.tone(190, 52, 0.19, 'sawtooth', 0.11, 0, 550);
    this.noise(0.24, 0.18, 'lowpass', 720, 0.01);
  }

  public playExplosion(big = false): void {
    this.noise(big ? 0.52 : 0.26, big ? 0.26 : 0.16, 'lowpass', big ? 680 : 1050);
    this.tone(big ? 118 : 165, 32, big ? 0.44 : 0.22, 'sine', big ? 0.26 : 0.16);
    this.tone(big ? 240 : 320, 65, big ? 0.26 : 0.14, 'sawtooth', big ? 0.1 : 0.07, 0.01, 800);
  }

  public playMeteorUltimate(): void {
    // Whistling sky descent + staggered seismic explosions
    this.tone(1120, 240, 0.48, 'sawtooth', 0.12, 0, 1500);
    this.noise(0.45, 0.12, 'bandpass', 1100, 0.02, 1.4);
    this.tone(110, 32, 0.48, 'sine', 0.28, 0.22);
    this.noise(0.5, 0.25, 'lowpass', 650, 0.22);
    this.tone(95, 30, 0.42, 'sine', 0.24, 0.45);
    this.noise(0.42, 0.2, 'lowpass', 720, 0.45);
  }

  public playMagicCast(enemy = false): void {
    if (enemy) {
      this.tone(360, 210, 0.16, 'sawtooth', 0.08, 0, 1200);
      this.tone(540, 310, 0.14, 'sine', 0.06, 0.02);
    } else {
      this.tone(420, 960, 0.16, 'sine', 0.09);
      this.tone(630, 1280, 0.14, 'triangle', 0.07, 0.025);
    }
  }

  public playHeal(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((hz, i) => {
      this.tone(hz, hz * 1.01, 0.16, 'sine', 0.075, i * 0.045);
    });
  }

  public playSummon(tier = 1): void {
    const base = 340 + tier * 24;
    this.tone(base, base * 1.33, 0.08, 'triangle', 0.11, 0);
    this.tone(base * 1.33, base * 1.66, 0.11, 'sine', 0.085, 0.04);
  }

  public playManaUpgrade(): void {
    [392, 493.88, 587.33, 783.99].forEach((hz, i) => {
      this.tone(hz, hz * 1.02, 0.14, 'triangle', 0.1, i * 0.055);
    });
  }

  public playFreeze(): void {
    [1568, 1318, 1760, 1174, 2093].forEach((hz, i) => {
      this.tone(hz, hz * 0.94, 0.22, 'sine', 0.075, i * 0.035);
    });
    this.noise(0.32, 0.11, 'highpass', 4500, 0.01);
  }

  public playBattleCry(): void {
    // Heroic dual brass fifth
    this.tone(293.66, 440, 0.16, 'sawtooth', 0.1, 0, 1400);
    this.tone(440, 587.33, 0.28, 'sawtooth', 0.11, 0.12, 1600);
    this.tone(220, 293.66, 0.28, 'triangle', 0.11, 0.12);
  }

  public playBossRoar(): void {
    this.tone(130, 56, 0.55, 'sawtooth', 0.18, 0, 620);
    this.tone(195, 78, 0.48, 'square', 0.09, 0.04, 520);
    this.noise(0.48, 0.16, 'bandpass', 420, 0.02, 1.5);
  }

  public playCastleHit(): void {
    this.noise(0.16, 0.15, 'lowpass', 580);
    this.tone(118, 46, 0.18, 'square', 0.12, 0, 480);
  }

  public playShopBuy(): void {
    this.tone(987.77, 1318.5, 0.08, 'sine', 0.11, 0);
    this.tone(1318.5, 1975.5, 0.15, 'triangle', 0.1, 0.055);
  }

  public playVictory(): void {
    const lead = [523.25, 659.25, 783.99, 1046.5];
    const harmony = [329.63, 392.0, 523.25, 659.25];
    lead.forEach((n, idx) => {
      const dur = idx === 3 ? 0.52 : 0.15;
      this.tone(n, n * 1.006, dur, 'triangle', 0.13, idx * 0.11);
      this.tone(harmony[idx], harmony[idx] * 1.004, dur, 'sine', 0.09, idx * 0.11);
    });
  }

  public playDefeat(): void {
    const notes = [392.0, 369.99, 349.23, 293.66];
    notes.forEach((n, idx) => {
      this.tone(n, n * 0.94, idx === 3 ? 0.55 : 0.18, 'sawtooth', 0.095, idx * 0.15, 950);
    });
  }

  public playLightningStorm(): void {
    this.noise(0.42, 0.22, 'bandpass', 1800, 0, 1.2);
    this.noise(0.55, 0.18, 'lowpass', 360, 0.05);
    [1480, 990, 1760, 740, 2220].forEach((hz, i) => {
      this.tone(hz, hz * 0.42, 0.11, 'sawtooth', 0.1, i * 0.045, 2400);
    });
  }

  public playTimeWarp(): void {
    [330, 440, 554.37, 659.25, 880, 1108.73].forEach((hz, i) => {
      this.tone(hz, hz * 1.18, 0.18, 'triangle', 0.095, i * 0.045);
    });
    this.tone(220, 660, 0.42, 'sine', 0.09, 0.02);
  }

  public playDivineAegis(): void {
    const chord = [392.0, 493.88, 587.33, 783.99, 987.77];
    chord.forEach((hz, i) => {
      this.tone(hz, hz * 1.01, 0.36, 'sine', 0.085, i * 0.05);
      this.tone(hz * 0.5, hz * 0.5, 0.34, 'triangle', 0.06, i * 0.05);
    });
  }

  public playSecretUnlock(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
    notes.forEach((hz, i) => {
      const dur = i === notes.length - 1 ? 0.65 : 0.16;
      this.tone(hz, hz * 1.008, dur, 'triangle', 0.12, i * 0.09);
      this.tone(hz * 0.5, hz * 0.502, dur, 'sine', 0.08, i * 0.09);
    });
  }
}

export const soundFx = new SoundSynthesizer();

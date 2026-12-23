class SoundSynthesizer {
  private ctx: AudioContext | null = null;
  private enabled = true;

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public unlock(): void {
    if (!this.enabled) return;
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        this.ctx = null;
        return;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private getContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx) this.unlock();
    if (!this.ctx || this.ctx.state === 'closed') return null;
    return this.ctx;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freqStart), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(duration: number, volume: number, lowpassHz = 1200, delay = 0): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpassHz;

    const gain = ctx.createGain();
    const now = ctx.currentTime + delay;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(now);
    source.stop(now + duration + 0.02);
  }

  public playBowTwang(heavy = false): void {
    this.playTone(heavy ? 180 : 260, heavy ? 460 : 620, 0.11, 'triangle', 0.14);
    this.playNoise(0.06, 0.06, 2600, 0.01);
  }

  public playSwordClash(): void {
    this.playTone(980 + Math.random() * 260, 420, 0.075, 'sawtooth', 0.065);
    this.playNoise(0.055, 0.055, 3400);
  }

  public playArrowHit(): void {
    this.playTone(220, 95, 0.06, 'triangle', 0.08);
  }

  public playExplosion(big = false): void {
    this.playNoise(big ? 0.42 : 0.24, big ? 0.22 : 0.14, big ? 750 : 1100);
    this.playTone(big ? 120 : 165, 38, big ? 0.36 : 0.2, 'sine', big ? 0.22 : 0.14);
  }

  public playMagicCast(): void {
    this.playTone(440, 880, 0.14, 'sine', 0.09);
    this.playTone(660, 1120, 0.14, 'triangle', 0.06, 0.03);
  }

  public playHeal(): void {
    this.playTone(523, 659, 0.12, 'sine', 0.08, 0);
    this.playTone(659, 880, 0.15, 'sine', 0.08, 0.07);
  }

  public playSummon(): void {
    this.playTone(392, 523, 0.08, 'triangle', 0.1, 0);
    this.playTone(523, 784, 0.12, 'triangle', 0.09, 0.05);
  }

  public playManaUpgrade(): void {
    this.playTone(330, 440, 0.09, 'sine', 0.1, 0);
    this.playTone(440, 660, 0.1, 'sine', 0.1, 0.06);
    this.playTone(660, 990, 0.15, 'triangle', 0.1, 0.12);
  }

  public playFreeze(): void {
    this.playTone(1240, 620, 0.32, 'sine', 0.11, 0);
    this.playTone(1660, 920, 0.28, 'triangle', 0.08, 0.05);
    this.playNoise(0.22, 0.07, 4200, 0.02);
  }

  public playBattleCry(): void {
    this.playTone(294, 440, 0.15, 'sawtooth', 0.1, 0);
    this.playTone(440, 587, 0.24, 'sawtooth', 0.11, 0.1);
  }

  public playCastleHit(): void {
    this.playNoise(0.12, 0.12, 600);
    this.playTone(110, 52, 0.14, 'square', 0.11);
  }

  public playShopBuy(): void {
    this.playTone(587, 784, 0.08, 'triangle', 0.11, 0);
    this.playTone(784, 1046, 0.14, 'triangle', 0.11, 0.06);
  }

  public playVictory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.01, idx === 3 ? 0.42 : 0.14, 'triangle', 0.13, idx * 0.11);
    });
  }

  public playDefeat(): void {
    const notes = [392.0, 349.23, 311.13, 261.63];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 0.96, idx === 3 ? 0.45 : 0.16, 'sawtooth', 0.09, idx * 0.14);
    });
  }
}

export const soundFx = new SoundSynthesizer();

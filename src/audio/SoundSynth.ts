import type { SfxId } from '@/game/types';

/**
 * Lightweight zero-asset Web Audio API procedural SFX synthesizer
 * tuned for a crisp Japanese tactical RPG feel.
 */
export class SoundSynth {
  private ctx: AudioContext | null = null;
  muted = false;
  volume = 0.55;

  private ensureCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      this.ctx = new AudioCtor();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    gainPeak: number,
    delay = 0,
  ): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak * this.volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  play(sfx: SfxId): void {
    if (this.muted) return;
    switch (sfx) {
      case 'step':
        this.tone(240, 175, 0.055, 'triangle', 0.16);
        break;
      case 'bike':
        this.tone(360, 520, 0.08, 'triangle', 0.18);
        this.tone(680, 740, 0.07, 'sine', 0.14, 0.045);
        break;
      case 'portal':
        this.tone(420, 760, 0.18, 'sine', 0.22);
        this.tone(630, 990, 0.18, 'triangle', 0.16, 0.06);
        break;
      case 'warp':
        this.tone(580, 1240, 0.14, 'sine', 0.22);
        this.tone(920, 1680, 0.16, 'triangle', 0.18, 0.04);
        break;
      case 'math':
        this.tone(540, 880, 0.12, 'sine', 0.22);
        this.tone(880, 1180, 0.1, 'triangle', 0.15, 0.05);
        break;
      case 'swap':
        this.tone(380, 760, 0.1, 'sine', 0.2);
        this.tone(760, 440, 0.12, 'sine', 0.2, 0.08);
        break;
      case 'push':
        this.tone(180, 90, 0.12, 'square', 0.18);
        break;
      case 'wall_slam':
        this.tone(140, 48, 0.19, 'sawtooth', 0.3);
        this.tone(260, 80, 0.14, 'square', 0.18, 0.02);
        break;
      case 'drown':
        this.tone(420, 130, 0.22, 'sine', 0.28);
        this.tone(680, 260, 0.16, 'triangle', 0.18, 0.07);
        break;
      case 'zap':
        this.tone(920, 320, 0.11, 'sawtooth', 0.2);
        this.tone(1280, 480, 0.12, 'square', 0.15, 0.05);
        break;
      case 'cryo':
        this.tone(1100, 1520, 0.14, 'sine', 0.2);
        this.tone(1480, 1960, 0.16, 'triangle', 0.14, 0.06);
        break;
      case 'pyro':
        this.tone(240, 110, 0.18, 'sawtooth', 0.24);
        this.tone(390, 160, 0.14, 'triangle', 0.16, 0.04);
        break;
      case 'shield':
        this.tone(440, 660, 0.16, 'triangle', 0.22);
        this.tone(660, 880, 0.18, 'sine', 0.18, 0.06);
        break;
      case 'bio':
        this.tone(260, 360, 0.13, 'sine', 0.2);
        this.tone(320, 210, 0.15, 'triangle', 0.16, 0.06);
        break;
      case 'novel':
        this.tone(520, 640, 0.09, 'sine', 0.15);
        this.tone(660, 784, 0.14, 'sine', 0.16, 0.07);
        break;
      case 'hit':
        this.tone(160, 70, 0.16, 'sawtooth', 0.28);
        break;
      case 'gpa_up':
        this.tone(523.25, 523.25, 0.12, 'triangle', 0.22, 0);
        this.tone(659.25, 659.25, 0.12, 'triangle', 0.22, 0.09);
        this.tone(783.99, 783.99, 0.14, 'triangle', 0.24, 0.18);
        this.tone(1046.5, 1046.5, 0.24, 'sine', 0.24, 0.27);
        break;
      case 'gpa_down':
        this.tone(392, 311, 0.14, 'sawtooth', 0.2);
        this.tone(311, 220, 0.22, 'sawtooth', 0.2, 0.11);
        break;
      case 'cat':
        this.tone(740, 1040, 0.1, 'sine', 0.18);
        this.tone(980, 760, 0.12, 'sine', 0.16, 0.09);
        break;
      case 'coffee':
        this.tone(480, 620, 0.1, 'triangle', 0.18);
        this.tone(620, 880, 0.16, 'sine', 0.2, 0.08);
        break;
      case 'switch':
        this.tone(440, 880, 0.12, 'square', 0.16);
        this.tone(880, 1175, 0.16, 'triangle', 0.2, 0.09);
        break;
      case 'boss_down':
        this.tone(392, 392, 0.14, 'triangle', 0.24, 0);
        this.tone(523.25, 523.25, 0.14, 'triangle', 0.24, 0.11);
        this.tone(659.25, 659.25, 0.14, 'triangle', 0.24, 0.22);
        this.tone(783.99, 1046.5, 0.32, 'sine', 0.26, 0.33);
        break;
      case 'class_clear':
        this.tone(523.25, 523.25, 0.12, 'triangle', 0.24, 0);
        this.tone(659.25, 659.25, 0.12, 'triangle', 0.24, 0.1);
        this.tone(783.99, 783.99, 0.12, 'triangle', 0.24, 0.2);
        this.tone(1046.5, 1046.5, 0.28, 'triangle', 0.28, 0.3);
        break;
      case 'ui':
        this.tone(620, 740, 0.05, 'sine', 0.14);
        break;
    }
  }
}

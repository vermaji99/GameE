import { Howl, Howler } from 'howler';

export type SoundEffectId =
  | 'launch'
  | 'paddle'
  | 'brick_hit'
  | 'brick_destroy'
  | 'explosion'
  | 'electric'
  | 'ice'
  | 'powerup'
  | 'ultimate'
  | 'boss_appear'
  | 'boss_attack'
  | 'victory'
  | 'defeat'
  | 'laser'
  | 'teleport'
  | 'ui_click';

function encodeWavDataUri(samples: Float32Array, sampleRate = 22050): string {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return `data:audio/wav;base64,${btoa(binary)}`;
}

function synthTone(
  duration: number,
  fn: (t: number, progress: number) => number,
  sampleRate = 22050
): string {
  const len = Math.floor(duration * sampleRate);
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / sampleRate;
    out[i] = fn(t, i / len);
  }
  return encodeWavDataUri(out, sampleRate);
}

export class AudioManager {
  private sfx: Partial<Record<SoundEffectId, Howl>> = {};
  private musicHowl: Howl | null = null;
  private soundVolume = 0.7;
  private musicVolume = 0.4;
  private muted = false;
  private initialized = false;
  private lastPlayed: Record<string, number> = {};

  init(): void {
    if (this.initialized || typeof window === 'undefined') return;
    this.initialized = true;

    try {
      const register = (id: SoundEffectId, src: string, baseVol = 0.7) => {
        this.sfx[id] = new Howl({
          src: [src],
          volume: baseVol * this.soundVolume,
          preload: true,
        });
      };

      register(
        'launch',
        synthTone(0.22, (t, p) => {
          const freq = 220 + p * 540;
          return Math.sin(2 * Math.PI * freq * t) * Math.exp(-p * 4) * 0.6;
        })
      );

      register(
        'paddle',
        synthTone(0.12, (t, p) => {
          const freq = 310 + Math.sin(p * Math.PI) * 140;
          return (Math.sin(2 * Math.PI * freq * t) * 0.7 + Math.sin(4 * Math.PI * freq * t) * 0.25) * Math.exp(-p * 6);
        })
      );

      register(
        'brick_hit',
        synthTone(0.09, (t, p) => {
          const freq = 520 - p * 140;
          return Math.sin(2 * Math.PI * freq * t) * Math.exp(-p * 7) * 0.55;
        })
      );

      register(
        'brick_destroy',
        synthTone(0.18, (t, p) => {
          const freq = 760 - p * 420;
          const noise = (Math.random() * 2 - 1) * 0.25 * (1 - p);
          return (Math.sin(2 * Math.PI * freq * t) * 0.65 + noise) * Math.exp(-p * 5);
        })
      );

      register(
        'explosion',
        synthTone(0.42, (t, p) => {
          const rumble = Math.sin(2 * Math.PI * (90 - p * 60) * t) * 0.7;
          const noise = (Math.random() * 2 - 1) * 0.7;
          return (rumble + noise) * Math.exp(-p * 3.8) * 0.8;
        })
      );

      register(
        'electric',
        synthTone(0.22, (t, p) => {
          const mod = Math.sin(2 * Math.PI * 55 * t);
          const carrier = Math.sign(Math.sin(2 * Math.PI * (880 + mod * 320) * t));
          return carrier * Math.exp(-p * 5) * 0.35;
        })
      );

      register(
        'ice',
        synthTone(0.24, (t, p) => {
          const chime =
            Math.sin(2 * Math.PI * 1320 * t) +
            0.5 * Math.sin(2 * Math.PI * 1980 * t);
          return chime * Math.exp(-p * 4.5) * 0.4;
        })
      );

      register(
        'powerup',
        synthTone(0.3, (t, p) => {
          const notes = [523.25, 659.25, 783.99, 1046.5];
          const idx = Math.min(notes.length - 1, Math.floor(p * notes.length));
          return Math.sin(2 * Math.PI * notes[idx] * t) * Math.exp(-p * 2.5) * 0.5;
        })
      );

      register(
        'ultimate',
        synthTone(0.65, (t, p) => {
          const sweep = Math.sin(2 * Math.PI * (140 + p * 680) * t);
          const sub = Math.sin(2 * Math.PI * 70 * t);
          return (sweep * 0.55 + sub * 0.45) * Math.sin(Math.PI * p) * 0.8;
        })
      );

      register(
        'boss_appear',
        synthTone(0.75, (t, p) => {
          const horn = Math.sin(2 * Math.PI * (110 - p * 35) * t) + 0.5 * Math.sin(2 * Math.PI * 165 * t);
          return Math.tanh(horn * 1.6) * Math.sin(Math.PI * p) * 0.65;
        })
      );

      register(
        'boss_attack',
        synthTone(0.26, (t, p) => {
          const freq = 420 - p * 280;
          return Math.tanh(Math.sin(2 * Math.PI * freq * t) * 2) * Math.exp(-p * 4) * 0.5;
        })
      );

      register(
        'victory',
        synthTone(0.65, (t, p) => {
          const chord = [523.25, 659.25, 783.99, 1046.5];
          const idx = Math.min(chord.length - 1, Math.floor(p * chord.length));
          return (
            (Math.sin(2 * Math.PI * chord[idx] * t) + 0.4 * Math.sin(2 * Math.PI * chord[idx] * 1.5 * t)) *
            Math.exp(-p * 2.0) *
            0.5
          );
        })
      );

      register(
        'defeat',
        synthTone(0.6, (t, p) => {
          const notes = [392, 349.23, 311.13, 261.63];
          const idx = Math.min(notes.length - 1, Math.floor(p * notes.length));
          return Math.sin(2 * Math.PI * notes[idx] * t) * Math.exp(-p * 2.2) * 0.55;
        })
      );

      register(
        'laser',
        synthTone(0.11, (t, p) => {
          const freq = 1200 - p * 900;
          return Math.sin(2 * Math.PI * freq * t) * Math.exp(-p * 6) * 0.35;
        })
      );

      register(
        'teleport',
        synthTone(0.25, (t, p) => {
          const freq = 350 + Math.sin(p * Math.PI * 6) * 280;
          return Math.sin(2 * Math.PI * freq * t) * Math.exp(-p * 3.5) * 0.45;
        })
      );

      register(
        'ui_click',
        synthTone(0.06, (t, p) => {
          return Math.sin(2 * Math.PI * 860 * t) * Math.exp(-p * 9) * 0.35;
        })
      );

      // Ambient synth loop (4-second seamless dark synth arpeggio)
      const musicUri = synthTone(4.0, (t, p) => {
        const arp = [110, 130.81, 164.81, 196, 164.81, 130.81, 146.83, 196];
        const step = Math.floor(p * 16) % arp.length;
        const stepProgress = (p * 16) % 1;
        const bass = Math.sin(2 * Math.PI * 55 * t) * 0.35;
        const lead = Math.sin(2 * Math.PI * arp[step] * 2 * t) * Math.exp(-stepProgress * 3.5) * 0.22;
        const pad = Math.sin(2 * Math.PI * 110 * t) * 0.14;
        return (bass + lead + pad) * 0.55;
      });

      this.musicHowl = new Howl({
        src: [musicUri],
        loop: true,
        volume: this.musicVolume * 0.65,
      });
    } catch {
      // Headless / test environment without Web Audio or btoa issues
    }
  }

  play(id: SoundEffectId, rate = 1): void {
    if (this.muted || this.soundVolume <= 0.01) return;
    if (!this.initialized) this.init();
    const now = performance.now();
    const minInterval = id === 'brick_hit' || id === 'paddle' ? 35 : 20;
    if (this.lastPlayed[id] && now - this.lastPlayed[id] < minInterval) return;
    this.lastPlayed[id] = now;

    const howl = this.sfx[id];
    if (!howl) return;
    try {
      howl.volume(this.soundVolume * (id === 'laser' ? 0.45 : 0.75));
      const soundId = howl.play();
      if (rate !== 1) {
        howl.rate(rate, soundId);
      }
    } catch {
      // Ignore audio unlock errors prior to first gesture
    }
  }

  startMusic(): void {
    if (!this.initialized) this.init();
    if (!this.musicHowl || this.muted || this.musicVolume <= 0.01) return;
    try {
      if (!this.musicHowl.playing()) {
        this.musicHowl.volume(this.musicVolume * 0.65);
        this.musicHowl.play();
      }
    } catch {
      // Ignore
    }
  }

  stopMusic(): void {
    if (this.musicHowl && this.musicHowl.playing()) {
      this.musicHowl.stop();
    }
  }

  setVolumes(soundVolume: number, musicVolume: number, muted: boolean): void {
    this.soundVolume = Math.max(0, Math.min(1, soundVolume));
    this.musicVolume = Math.max(0, Math.min(1, musicVolume));
    this.muted = muted;
    Howler.mute(muted);

    if (this.musicHowl) {
      this.musicHowl.volume(this.musicVolume * 0.65);
      if (muted || this.musicVolume <= 0.01) {
        if (this.musicHowl.playing()) this.musicHowl.pause();
      } else if (!this.musicHowl.playing() && this.initialized) {
        this.musicHowl.play();
      }
    }
  }
}

export const audioManager = new AudioManager();

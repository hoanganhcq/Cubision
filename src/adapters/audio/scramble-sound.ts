import type { ScrambleCue } from '../../core/cube/scramble-feedback';

export interface ScrambleSoundOptions {
  readonly progressRatio?: number;
  readonly volume?: number;
  /** Optional stereo balance (-1 left .. +1 right), used in 1v1 Battle. */
  readonly pan?: number;
}

export interface ScrambleSoundPlayer {
  unlock(): void;
  play(cue: ScrambleCue, options?: ScrambleSoundOptions): void;
  destroy(): void;
}

/**
 * Lightweight Web Audio synthesizer for smart-cube scramble guidance cues.
 * Zero external assets (works fully offline), strictly non-blocking and
 * completely isolated from timer timing/clock logic.
 */
export function createScrambleSound(): ScrambleSoundPlayer {
  let ctx: AudioContext | undefined;
  const controller = new AbortController();

  function ensureContext(): AudioContext | undefined {
    if (typeof AudioContext === 'undefined') return undefined;
    try {
      ctx ??= new AudioContext();
      return ctx;
    } catch {
      return undefined;
    }
  }

  function unlock(): void {
    const audio = ensureContext();
    if (!audio) return;
    if (audio.state === 'suspended') {
      void audio.resume().catch(() => {});
    }
  }

  if (typeof window !== 'undefined') {
    const opts = { passive: true, capture: true, signal: controller.signal };
    window.addEventListener('pointerdown', unlock, opts);
    window.addEventListener('keydown', unlock, opts);
  }

  function route(audio: AudioContext, pan?: number): AudioNode {
    if (
      typeof pan === 'number' &&
      pan !== 0 &&
      typeof audio.createStereoPanner === 'function'
    ) {
      const panner = audio.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      panner.connect(audio.destination);
      return panner;
    }
    return audio.destination;
  }

  function tone(
    audio: AudioContext,
    dest: AudioNode,
    type: OscillatorType,
    startHz: number,
    endHz: number,
    startTime: number,
    durationSec: number,
    peakGain: number,
  ): void {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startHz, startTime);
    if (endHz !== startHz) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, endHz),
        startTime + durationSec,
      );
    }
    const peak = Math.max(0.0001, peakGain);
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peak, startTime + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);
    osc.connect(gain).connect(dest);
    osc.start(startTime);
    osc.stop(startTime + durationSec + 0.01);
  }

  function play(cue: ScrambleCue, options: ScrambleSoundOptions = {}): void {
    if (!cue) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    const volume = options.volume ?? 70;
    if (volume <= 0) return;

    const audio = ensureContext();
    if (!audio) return;
    if (audio.state === 'suspended') {
      void audio.resume().catch(() => {});
      return;
    }

    const scale = Math.max(0, Math.min(1, volume / 100));
    const ratio = Math.max(0, Math.min(1, options.progressRatio ?? 0));
    try {
      const dest = route(audio, options.pan);
      const now = audio.currentTime;
      switch (cue) {
        case 'step': {
          const base = 600 + ratio * 260;
          tone(
            audio,
            dest,
            'sine',
            base,
            base * 1.12,
            now,
            0.055,
            0.13 * scale,
          );
          return;
        }
        case 'half': {
          tone(audio, dest, 'sine', 490, 520, now, 0.045, 0.085 * scale);
          return;
        }
        case 'undo': {
          tone(audio, dest, 'sine', 440, 520, now, 0.055, 0.095 * scale);
          return;
        }
        case 'wrong': {
          tone(audio, dest, 'triangle', 220, 155, now, 0.11, 0.16 * scale);
          return;
        }
        case 'ready': {
          // Crisp ascending C6 -> E6 completion chime.
          tone(audio, dest, 'sine', 1046.5, 1046.5, now, 0.16, 0.14 * scale);
          tone(
            audio,
            dest,
            'sine',
            1318.5,
            1318.5,
            now + 0.06,
            0.22,
            0.15 * scale,
          );
          return;
        }
      }
    } catch {
      /* Audio playback errors never affect scrambling or timing. */
    }
  }

  function destroy(): void {
    controller.abort();
    void ctx?.close().catch(() => {});
    ctx = undefined;
  }

  return { unlock, play, destroy };
}

/**
 * Short original sound effects, synthesised with the Web Audio API (no audio files),
 * plus a vibration on phones that support it. Muting is remembered on this device.
 */

export type Sfx = "tap" | "correct" | "wrong" | "complete" | "levelup" | "streak" | "reward";

export const SOUND_STORAGE_KEY = "kaki-sound";

interface Note {
  freq: number;
  at: number;
  dur: number;
  type?: OscillatorType;
  gain?: number;
}

const C5 = 523.25;
const E5 = 659.25;
const G5 = 783.99;
const A5 = 880;
const C6 = 1046.5;
const E6 = 1318.51;

const SOUNDS: Record<Sfx, { notes: readonly Note[]; vibrate?: number | number[] }> = {
  tap: { notes: [{ freq: 660, at: 0, dur: 0.04, type: "triangle", gain: 0.08 }] },
  correct: {
    notes: [
      { freq: E5, at: 0, dur: 0.11, type: "triangle" },
      { freq: A5, at: 0.09, dur: 0.2, type: "triangle" },
    ],
    vibrate: 20,
  },
  wrong: {
    notes: [
      { freq: 311, at: 0, dur: 0.12, type: "sine", gain: 0.16 },
      { freq: 233, at: 0.1, dur: 0.2, type: "sine", gain: 0.16 },
    ],
    vibrate: [30, 40, 30],
  },
  complete: {
    notes: [
      { freq: C5, at: 0, dur: 0.12, type: "triangle" },
      { freq: E5, at: 0.1, dur: 0.12, type: "triangle" },
      { freq: G5, at: 0.2, dur: 0.12, type: "triangle" },
      { freq: C6, at: 0.3, dur: 0.32, type: "triangle" },
    ],
    vibrate: [20, 60, 40],
  },
  levelup: {
    notes: [
      { freq: G5, at: 0, dur: 0.1, type: "square", gain: 0.05 },
      { freq: C6, at: 0.1, dur: 0.1, type: "square", gain: 0.05 },
      { freq: E6, at: 0.2, dur: 0.36, type: "square", gain: 0.05 },
    ],
    vibrate: [30, 50, 30, 50, 60],
  },
  streak: {
    notes: [
      { freq: 440, at: 0, dur: 0.08, type: "sawtooth", gain: 0.04 },
      { freq: 660, at: 0.06, dur: 0.1, type: "sawtooth", gain: 0.04 },
      { freq: 990, at: 0.14, dur: 0.24, type: "triangle", gain: 0.1 },
    ],
    vibrate: 40,
  },
  reward: {
    notes: [
      { freq: 1568, at: 0, dur: 0.06, type: "sine", gain: 0.08 },
      { freq: 2093, at: 0.05, dur: 0.12, type: "sine", gain: 0.08 },
    ],
  },
};

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  ctx ??= new Ctor();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export function isMuted(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(SOUND_STORAGE_KEY) === "off";
  } catch {
    return false;
  }
}

const listeners = new Set<() => void>();

export function setMuted(muted: boolean): void {
  try {
    window.localStorage.setItem(SOUND_STORAGE_KEY, muted ? "off" : "on");
  } catch {
    // Private mode: the choice lasts for this visit only.
  }
  listeners.forEach((fn) => fn());
}

export function subscribeMuted(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Play a sound effect. Safe to call anywhere; does nothing when muted or unsupported. */
export function play(name: Sfx): void {
  if (isMuted()) return;
  const sound = SOUNDS[name];
  try {
    const ac = audio();
    if (ac) {
      const now = ac.currentTime + 0.01;
      for (const n of sound.notes) {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = n.type ?? "sine";
        osc.frequency.setValueAtTime(n.freq, now + n.at);
        const peak = n.gain ?? 0.12;
        gain.gain.setValueAtTime(0.0001, now + n.at);
        gain.gain.exponentialRampToValueAtTime(peak, now + n.at + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + n.at + n.dur);
        osc.connect(gain).connect(ac.destination);
        osc.start(now + n.at);
        osc.stop(now + n.at + n.dur + 0.02);
      }
    }
  } catch {
    // Audio is a nice-to-have; never let it break the lesson.
  }
  if (sound.vibrate !== undefined && typeof navigator !== "undefined" && "vibrate" in navigator) {
    try {
      navigator.vibrate(sound.vibrate);
    } catch {
      // Some browsers throw when vibration is blocked.
    }
  }
}

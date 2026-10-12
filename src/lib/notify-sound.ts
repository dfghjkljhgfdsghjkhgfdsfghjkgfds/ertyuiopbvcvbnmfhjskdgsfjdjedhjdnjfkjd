/**
 * NOTIFICATION SOUNDS — synthesised with the Web Audio API (no audio files).
 *   "admin"      — two-tone "ding-dong" for the admin panel
 *   "storefront" — bright three-note chime for shoppers
 *
 * Browsers only allow audio after the visitor has interacted with the page, so
 * the AudioContext is unlocked on the first click / tap / key press.
 */

export type NotifySound = "admin" | "storefront";

let ctx: AudioContext | null = null;
let unlockBound = false;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AC =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx ??= new AC();
  return ctx;
}

/** Call once on mount; resumes audio on the first user gesture. */
export function primeNotifySound(): void {
  if (typeof window === "undefined" || unlockBound) return;
  unlockBound = true;
  const unlock = () => {
    void getCtx()?.resume();
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
  };
  window.addEventListener("pointerdown", unlock);
  window.addEventListener("keydown", unlock);
}

function tone(
  c: AudioContext,
  freq: number,
  start: number,
  dur: number,
  type: OscillatorType,
  vol: number,
) {
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(vol, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(gain).connect(c.destination);
  osc.start(start);
  osc.stop(start + dur + 0.05);
}

export function playNotifySound(kind: NotifySound): void {
  const c = getCtx();
  if (!c) return;
  if (c.state === "suspended") void c.resume();
  const t = c.currentTime + 0.02;
  if (kind === "admin") {
    // Ding-dong: E6 then C6, slightly longer and fuller
    tone(c, 1318.5, t, 0.45, "triangle", 0.35);
    tone(c, 659.25, t, 0.45, "sine", 0.12);
    tone(c, 1046.5, t + 0.28, 0.6, "triangle", 0.35);
    tone(c, 523.25, t + 0.28, 0.6, "sine", 0.12);
  } else {
    // Soft rising chime: C6 – E6 – G6
    tone(c, 1046.5, t, 0.22, "sine", 0.25);
    tone(c, 1318.5, t + 0.11, 0.22, "sine", 0.25);
    tone(c, 1568, t + 0.22, 0.4, "sine", 0.28);
  }
}

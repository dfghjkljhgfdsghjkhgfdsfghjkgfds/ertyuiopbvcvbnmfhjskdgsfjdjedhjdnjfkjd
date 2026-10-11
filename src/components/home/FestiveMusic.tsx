/**
 * FESTIVE BACKGROUND MUSIC — Battery Mandu
 * ─────────────────────────────────────────────────────────────────────────────
 * Soft Tihar / Dipawali / Chhath background music at low volume.
 *
 * - If `public/audio/festive.mp3` exists it is looped; otherwise a gentle
 *   festive tune (bells + tanpura drone + light dholak) is synthesised with
 *   the Web Audio API, so no audio file is required.
 * - Browsers block autoplay with sound, so playback starts on the visitor's
 *   first click / tap / key press.
 * - A small floating button lets visitors mute; the choice is remembered.
 */

import React from "react";
import { Music, VolumeX } from "lucide-react";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "lightmart_festive_music_muted";
const AUDIO_FILE = "/audio/festive.mp3";
const FILE_VOLUME = 0.12;
const SYNTH_VOLUME = 0.05;

// Sa Re Ga Ma Pa Dha Ni (Bilawal) around C4, plus upper Sa
const SA = 261.63;
const NOTE: Record<string, number> = {
  S: SA,
  R: (SA * 9) / 8,
  G: (SA * 5) / 4,
  M: (SA * 4) / 3,
  P: (SA * 3) / 2,
  D: (SA * 5) / 3,
  N: (SA * 15) / 8,
  "S'": SA * 2,
  "R'": (SA * 9) / 4,
  p: (SA * 3) / 4,
  d: (SA * 5) / 6,
};
// One beat per entry ("-" = rest), 32-beat loop
const MELODY = [
  "S",
  "R",
  "G",
  "-",
  "P",
  "-",
  "G",
  "R",
  "G",
  "P",
  "D",
  "-",
  "P",
  "-",
  "-",
  "-",
  "D",
  "S'",
  "D",
  "P",
  "G",
  "-",
  "R",
  "G",
  "R",
  "S",
  "d",
  "-",
  "S",
  "-",
  "-",
  "-",
];
// Dholak pattern per beat: "D" = dha (low), "n" = na (high), "-" = none
const DRUM = ["D", "-", "n", "n", "D", "n", "-", "n"];
const BPM = 92;

type Engine = { start: () => void; stop: () => void };

function createSynth(): Engine {
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new Ctx();
  const master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);

  const beat = 60 / BPM;
  let step = 0;
  let nextTime = 0;
  let timer: number | undefined;
  let drones: OscillatorNode[] = [];

  const bell = (freq: number, t: number) => {
    [1, 2, 3.01].forEach((mult, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq * mult;
      const peak = [0.5, 0.18, 0.08][i] ?? 0.1;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + beat * 2.2);
      osc.connect(g).connect(master);
      osc.start(t);
      osc.stop(t + beat * 2.3);
    });
  };

  const drum = (kind: string, t: number) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const low = kind === "D";
    osc.type = "sine";
    osc.frequency.setValueAtTime(low ? 140 : 420, t);
    osc.frequency.exponentialRampToValueAtTime(low ? 70 : 300, t + 0.15);
    g.gain.setValueAtTime(low ? 0.5 : 0.18, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (low ? 0.3 : 0.12));
    osc.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + 0.35);
  };

  const schedule = () => {
    while (nextTime < ctx.currentTime + 0.2) {
      const note = MELODY[step % MELODY.length] ?? "-";
      const freq = NOTE[note];
      if (freq) bell(freq, nextTime);
      const hit = DRUM[step % DRUM.length] ?? "-";
      if (hit !== "-") drum(hit, nextTime);
      step++;
      nextTime += beat;
    }
  };

  return {
    start() {
      void ctx.resume();
      // Tanpura-like drone on low Sa and Pa
      drones = [SA / 2, (SA * 3) / 4].map((f) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.value = f;
        g.gain.value = 0.06;
        osc.connect(g).connect(master);
        osc.start();
        return osc;
      });
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setValueAtTime(0, ctx.currentTime);
      master.gain.linearRampToValueAtTime(SYNTH_VOLUME, ctx.currentTime + 2);
      nextTime = ctx.currentTime + 0.1;
      timer = window.setInterval(schedule, 50);
    },
    stop() {
      window.clearInterval(timer);
      drones.forEach((d) => d.stop());
      drones = [];
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setValueAtTime(0, ctx.currentTime);
      void ctx.suspend();
    },
  };
}

function createFilePlayer(): Engine {
  const audio = new Audio(AUDIO_FILE);
  audio.loop = true;
  audio.volume = FILE_VOLUME;
  return {
    start: () => void audio.play().catch(() => {}),
    stop: () => audio.pause(),
  };
}

export function FestiveMusic({ className }: { className?: string }) {
  const [muted, setMuted] = React.useState(true);
  const [playing, setPlaying] = React.useState(false);
  const engineRef = React.useRef<Engine | null>(null);
  const hasFileRef = React.useRef<boolean | null>(null);

  const getEngine = React.useCallback(() => {
    if (!engineRef.current) {
      engineRef.current = hasFileRef.current ? createFilePlayer() : createSynth();
    }
    return engineRef.current;
  }, []);

  // Restore preference and detect an optional audio file
  React.useEffect(() => {
    setMuted(localStorage.getItem(STORAGE_KEY) === "true");
    fetch(AUDIO_FILE, { method: "HEAD" })
      .then((r) => {
        hasFileRef.current = r.ok && (r.headers.get("content-type") ?? "").startsWith("audio");
      })
      .catch(() => {
        hasFileRef.current = false;
      });
    return () => engineRef.current?.stop();
  }, []);

  // Start on the first user interaction (autoplay policy)
  React.useEffect(() => {
    if (muted || playing) return;
    const begin = (e: Event) => {
      // Let the toggle button handle its own clicks
      if ((e.target as HTMLElement | null)?.closest?.("[data-festive-music]")) return;
      getEngine().start();
      setPlaying(true);
    };
    const events = ["pointerdown", "keydown", "touchstart"] as const;
    events.forEach((ev) => window.addEventListener(ev, begin, { once: true }));
    return () => events.forEach((ev) => window.removeEventListener(ev, begin));
  }, [muted, playing, getEngine]);

  const toggle = () => {
    if (playing) {
      engineRef.current?.stop();
      setPlaying(false);
      setMuted(true);
      localStorage.setItem(STORAGE_KEY, "true");
    } else {
      getEngine().start();
      setPlaying(true);
      setMuted(false);
      localStorage.setItem(STORAGE_KEY, "false");
    }
  };

  return (
    <button
      type="button"
      data-festive-music
      onClick={toggle}
      aria-label={playing ? "Mute festive music" : "Play festive music"}
      title={playing ? "Mute festive music" : "Play festive music"}
      className={cn(
        "fixed bottom-20 left-3 z-40 flex h-10 w-10 items-center justify-center rounded-full border border-amber-300 bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-lg transition hover:scale-105 md:bottom-4 md:left-4",
        playing && "animate-pulse",
        className,
      )}
    >
      {playing ? <Music className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
    </button>
  );
}

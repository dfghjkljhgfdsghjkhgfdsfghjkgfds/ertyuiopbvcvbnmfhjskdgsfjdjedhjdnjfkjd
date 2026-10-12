/**
 * 404 PAGE — Battery Mandu
 * A light-store themed "lights out" page: a swinging pendant bulb, a flickering
 * bulb for the "0" in 404, drifting sparkles and diyas. Pure CSS animations
 * (no extra packages); everything calms down for prefers-reduced-motion.
 */

import { Link, useRouter } from "@tanstack/react-router";
import { ArrowLeft, Home, ShoppingBag } from "lucide-react";

const SPARKS = [
  { left: "8%", delay: "0s", dur: "9s", size: 6 },
  { left: "18%", delay: "2.5s", dur: "11s", size: 4 },
  { left: "29%", delay: "5s", dur: "8s", size: 5 },
  { left: "41%", delay: "1s", dur: "12s", size: 3 },
  { left: "56%", delay: "3.5s", dur: "10s", size: 6 },
  { left: "67%", delay: "6s", dur: "9s", size: 4 },
  { left: "78%", delay: "0.8s", dur: "11s", size: 5 },
  { left: "90%", delay: "4.2s", dur: "8.5s", size: 3 },
];

export function NotFoundPage() {
  const router = useRouter();

  return (
    <div className="nf-root relative flex min-h-[calc(100vh-10rem)] items-start justify-center overflow-hidden px-4 pb-24 pt-4 text-white">
      <style>{CSS}</style>

      {/* Drifting sparkles */}
      {SPARKS.map((s, i) => (
        <span
          key={i}
          aria-hidden
          className="nf-spark"
          style={{
            left: s.left,
            width: s.size,
            height: s.size,
            animationDelay: s.delay,
            animationDuration: s.dur,
          }}
        />
      ))}

      {/* Hanging pendant bulb */}
      <div aria-hidden className="nf-pendant">
        <span className="nf-wire" />
        <span className="nf-cap" />
        <span className="nf-bulb">
          <span className="nf-filament" />
        </span>
        <span className="nf-cone" />
      </div>

      <div className="relative z-10 mx-auto mt-36 max-w-xl text-center sm:mt-40">
        {/* 404 with a bulb as the zero */}
        <h1 className="flex items-center justify-center gap-2 text-[88px] font-black leading-none tracking-tight sm:gap-3 sm:text-[128px]">
          <span className="nf-digit" style={{ animationDelay: "0s" }}>
            4
          </span>
          <span className="nf-zero" aria-label="0">
            <svg viewBox="0 0 64 88" className="h-[0.82em] w-auto" aria-hidden>
              <defs>
                <radialGradient id="nfGlass" cx="50%" cy="38%" r="60%">
                  <stop offset="0%" stopColor="#fff7cc" />
                  <stop offset="55%" stopColor="#ffd34d" />
                  <stop offset="100%" stopColor="#f59e0b" />
                </radialGradient>
              </defs>
              <path
                d="M32 4C16 4 6 16 6 30c0 10 5 16 10 22 3 4 5 7 5 12h22c0-5 2-8 5-12 5-6 10-12 10-22C58 16 48 4 32 4z"
                fill="url(#nfGlass)"
              />
              <path
                d="M24 40c2-6 6-6 8 0s6 6 8 0"
                fill="none"
                stroke="#b45309"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <rect x="21" y="66" width="22" height="6" rx="2" fill="#94a3b8" />
              <rect x="22" y="73" width="20" height="5" rx="2" fill="#64748b" />
              <rect x="25" y="79" width="14" height="5" rx="2.5" fill="#475569" />
            </svg>
          </span>
          <span className="nf-digit" style={{ animationDelay: "0.25s" }}>
            4
          </span>
        </h1>

        <h2 className="nf-rise mt-6 text-2xl font-extrabold sm:text-3xl" style={{ animationDelay: "0.2s" }}>
          Oops! The lights went out here.
        </h2>
        <p
          className="nf-rise mx-auto mt-3 max-w-md text-sm text-white/75 sm:text-base"
          style={{ animationDelay: "0.35s" }}
        >
          We couldn&apos;t find the page you&apos;re looking for. It may have moved, or the link
          is broken — but there&apos;s plenty more to brighten your home.
        </p>

        <div
          className="nf-rise mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row"
          style={{ animationDelay: "0.5s" }}
        >
          <Link
            to="/"
            className="nf-glow inline-flex items-center gap-2 rounded-full bg-[#ffc94d] px-6 py-3 text-sm font-bold text-[#3b1d00] shadow-lg transition-transform hover:scale-105 active:scale-95"
          >
            <Home className="size-4" /> Go home
          </Link>
          <Link
            to="/shop"
            search={{}}
            className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-6 py-3 text-sm font-semibold backdrop-blur transition-colors hover:bg-white/20"
          >
            <ShoppingBag className="size-4" /> Shop all products
          </Link>
          <button
            type="button"
            onClick={() => router.history.back()}
            className="inline-flex items-center gap-2 rounded-full px-4 py-3 text-sm font-medium text-white/80 transition-colors hover:text-white"
          >
            <ArrowLeft className="size-4" /> Go back
          </button>
        </div>
      </div>

      {/* Diyas along the bottom */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-6 flex justify-center gap-10 sm:gap-16">
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className="nf-diya" style={{ animationDelay: `${i * 0.35}s` }}>
            <span className="nf-flame" style={{ animationDelay: `${i * 0.2}s` }} />
          </span>
        ))}
      </div>
    </div>
  );
}

const CSS = `
.nf-root {
  background:
    radial-gradient(ellipse at 50% 22%, rgba(255, 201, 77, 0.22), transparent 55%),
    radial-gradient(ellipse at 50% 120%, rgba(232, 89, 12, 0.35), transparent 60%),
    linear-gradient(180deg, #0f172a 0%, #1e1b4b 55%, #2a1206 100%);
}

/* Pendant */
.nf-pendant {
  position: absolute; top: 0; left: 50%;
  display: flex; flex-direction: column; align-items: center;
  transform-origin: top center;
  animation: nf-swing 3.6s ease-in-out infinite;
}
.nf-wire { width: 2px; height: 70px; background: linear-gradient(#475569, #94a3b8); }
.nf-cap { width: 26px; height: 18px; border-radius: 6px 6px 3px 3px; background: #334155; }
.nf-bulb {
  position: relative; width: 46px; height: 54px; margin-top: -2px;
  border-radius: 50% 50% 46% 46%;
  background: radial-gradient(circle at 50% 40%, #fffbe6, #ffd34d 60%, #f59e0b);
  box-shadow: 0 0 30px 10px rgba(255, 201, 77, 0.55), 0 0 90px 30px rgba(255, 201, 77, 0.25);
  animation: nf-flicker 5s infinite;
}
.nf-filament {
  position: absolute; left: 50%; top: 18px; width: 16px; height: 10px; margin-left: -8px;
  border: 2px solid #b45309; border-top: none; border-radius: 0 0 10px 10px;
}
.nf-cone {
  width: 340px; height: 260px; margin-top: -10px;
  background: radial-gradient(ellipse at 50% 0%, rgba(255, 214, 102, 0.28), transparent 70%);
  clip-path: polygon(44% 0, 56% 0, 100% 100%, 0 100%);
  animation: nf-flicker 5s infinite;
  pointer-events: none;
}

/* 404 */
.nf-digit {
  display: inline-block;
  background: linear-gradient(180deg, #ffffff, #fde68a);
  -webkit-background-clip: text; background-clip: text; color: transparent;
  text-shadow: 0 6px 30px rgba(255, 201, 77, 0.25);
  animation: nf-float 4s ease-in-out infinite;
}
.nf-zero {
  display: inline-flex;
  filter: drop-shadow(0 0 18px rgba(255, 201, 77, 0.8));
  animation: nf-flicker 5s infinite, nf-float 4s ease-in-out infinite 0.12s;
}

/* Entrance */
.nf-rise { opacity: 0; animation: nf-rise 0.7s ease-out forwards; }
.nf-glow { animation: nf-pulse 2.4s ease-in-out infinite; }

/* Sparkles */
.nf-spark {
  position: absolute; bottom: -10px; border-radius: 9999px;
  background: #ffd34d; box-shadow: 0 0 10px 3px rgba(255, 211, 77, 0.7);
  opacity: 0; animation-name: nf-drift; animation-iteration-count: infinite;
  animation-timing-function: linear;
}

/* Diyas */
.nf-diya {
  position: relative; width: 34px; height: 14px;
  background: linear-gradient(#c2410c, #7c2d12);
  border-radius: 0 0 20px 20px;
  animation: nf-float 3s ease-in-out infinite;
}
.nf-flame {
  position: absolute; left: 50%; bottom: 12px; width: 10px; height: 16px; margin-left: -5px;
  border-radius: 50% 50% 50% 50% / 60% 60% 40% 40%;
  background: radial-gradient(circle at 50% 70%, #fff7cc, #ffb703 55%, #e8590c);
  box-shadow: 0 0 14px 4px rgba(255, 183, 3, 0.6);
  transform-origin: bottom center;
  animation: nf-flame 1.2s ease-in-out infinite alternate;
}

@keyframes nf-swing { 0%, 100% { transform: translateX(-50%) rotate(6deg); } 50% { transform: translateX(-50%) rotate(-6deg); } }
@keyframes nf-flicker {
  0%, 18%, 22%, 25%, 53%, 57%, 100% { opacity: 1; }
  20%, 24%, 55% { opacity: 0.35; }
}
@keyframes nf-float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }
@keyframes nf-rise { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
@keyframes nf-pulse {
  0%, 100% { box-shadow: 0 0 0 0 rgba(255, 201, 77, 0.55); }
  50% { box-shadow: 0 0 0 10px rgba(255, 201, 77, 0); }
}
@keyframes nf-drift {
  0% { transform: translateY(0) scale(0.6); opacity: 0; }
  10% { opacity: 0.9; }
  90% { opacity: 0.6; }
  100% { transform: translateY(-105vh) scale(1.1); opacity: 0; }
}
@keyframes nf-flame { from { transform: scaleY(1) rotate(-4deg); } to { transform: scaleY(1.18) rotate(4deg); } }

@media (prefers-reduced-motion: reduce) {
  .nf-root *, .nf-root { animation: none !important; }
  .nf-rise { opacity: 1; }
  .nf-pendant { transform: translateX(-50%); }
}
`;

/**
 * FESTIVE ART — Battery Mandu
 * ─────────────────────────────────────────────────────────────────────────────
 * Lightweight inline-SVG artwork for the Dashain / Tihar theme:
 * kites (changa), diyas, marigold garlands (sayapatri mala), pagoda-temple
 * skyline, Himalayan silhouette and string lights. No image assets needed.
 */

import { cn } from "@/lib/utils";
import { useSiteTheme } from "@/lib/theme";

// ─── Kite (changa) ──────────────────────────────────────────────────────────

export function Kite({
  className,
  colors = ["#ff4d6d", "#ffd166"],
  delay = 0,
}: {
  className?: string;
  colors?: [string, string];
  delay?: number;
}) {
  if (useSiteTheme() !== "tihar") return null;
  return (
    <svg
      viewBox="0 0 40 70"
      className={cn("animate-kite", className)}
      style={{ animationDelay: `${delay}s` }}
      aria-hidden
    >
      <path d="M20 2 L38 22 L20 46 L2 22 Z" fill={colors[0]} />
      <path d="M20 2 L38 22 L20 22 Z" fill={colors[1]} />
      <path d="M2 22 L20 46 L20 22 Z" fill={colors[1]} opacity="0.85" />
      <path d="M20 2 V46 M2 22 H38" stroke="#5a0b0b" strokeWidth="0.8" opacity="0.6" />
      <path
        d="M20 46 C 24 52, 16 56, 20 62 S 18 68, 22 70"
        stroke="#fff3c4"
        strokeWidth="0.9"
        fill="none"
        opacity="0.8"
      />
      <path d="M17 52 l3 2 l3 -2 l-3 -2z M17 61 l3 2 l3 -2 l-3 -2z" fill={colors[1]} />
    </svg>
  );
}

// ─── Diya (oil lamp) ─────────────────────────────────────────────────────────

export function Diya({ className, delay = 0 }: { className?: string; delay?: number }) {
  if (useSiteTheme() !== "tihar") return null;
  return (
    <svg viewBox="0 0 60 50" className={className} aria-hidden>
      <defs>
        <radialGradient id="diya-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffe9a3" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#ff9f1c" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="diya-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#e2673b" />
          <stop offset="100%" stopColor="#8f2a12" />
        </linearGradient>
      </defs>
      <circle cx="30" cy="18" r="16" fill="url(#diya-glow)" />
      <g className="animate-diya-flame" style={{ animationDelay: `${delay}s` }}>
        <path d="M30 4 C 36 14, 35 22, 30 26 C 25 22, 24 14, 30 4 Z" fill="#ffb703" />
        <path d="M30 11 C 33 17, 32 22, 30 24 C 28 22, 27 17, 30 11 Z" fill="#fff4c2" />
      </g>
      <path d="M4 28 Q 30 30 56 28 Q 52 46 30 46 Q 8 46 4 28 Z" fill="url(#diya-body)" />
      <path d="M4 28 Q 30 33 56 28" stroke="#ffcf7a" strokeWidth="1.6" fill="none" />
      <path d="M14 36 h4 M22 38 h4 M34 38 h4 M42 36 h4" stroke="#ffcf7a" strokeWidth="1.4" />
    </svg>
  );
}

// ─── Marigold flower + garland ─────────────────────────────────────────────

function Marigold({ cx, cy, r, color }: { cx: number; cy: number; r: number; color: string }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill={color} />
      <circle
        cx={cx}
        cy={cy}
        r={r * 0.72}
        fill={color}
        stroke="#00000022"
        strokeWidth={r * 0.25}
        strokeDasharray="1.5 1.5"
      />
      <circle cx={cx} cy={cy} r={r * 0.32} fill="#b45309" opacity="0.6" />
    </g>
  );
}

/** Vertical marigold strand — hang it from the top edge of a container. */
export function MarigoldStrand({ className, count = 9 }: { className?: string; count?: number }) {
  if (useSiteTheme() !== "tihar") return null;
  const r = 7;
  const gap = 13;
  const h = count * gap + 12;
  return (
    <svg
      viewBox={`0 0 20 ${h}`}
      className={className}
      preserveAspectRatio="xMidYMin meet"
      aria-hidden
    >
      <line x1="10" y1="0" x2="10" y2={h - 6} stroke="#7c2d12" strokeWidth="1" />
      {Array.from({ length: count }, (_, i) => (
        <Marigold
          key={i}
          cx={10}
          cy={8 + i * gap}
          r={r}
          color={i % 3 === 1 ? "#ffd60a" : "#ff8c00"}
        />
      ))}
      <path d={`M7 ${h - 8} L10 ${h} L13 ${h - 8} Z`} fill="#16a34a" />
    </svg>
  );
}

/** Horizontal swag garland (toran) across the top of a container. */
export function MarigoldToran({ className }: { className?: string }) {
  if (useSiteTheme() !== "tihar") return null;
  const swags = 6;
  const w = 600;
  const seg = w / swags;
  const flowers: { x: number; y: number; c: string }[] = [];
  for (let s = 0; s < swags; s++) {
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      const x = s * seg + t * seg;
      const y = 6 + Math.sin(t * Math.PI) * 18;
      flowers.push({ x, y, c: (s + k) % 3 === 0 ? "#ffd60a" : "#ff8c00" });
    }
  }
  return (
    <svg viewBox={`0 0 ${w} 40`} preserveAspectRatio="none" className={className} aria-hidden>
      {flowers.map((f, i) => (
        <Marigold key={i} cx={f.x} cy={f.y} r={5.5} color={f.c} />
      ))}
      {Array.from({ length: swags + 1 }, (_, s) => (
        <g key={s}>
          <path d={`M${s * seg - 3} 10 l3 12 l3 -12z`} fill="#15803d" />
          <circle cx={s * seg} cy={6} r={4} fill="#dc2626" />
        </g>
      ))}
    </svg>
  );
}

// ─── Himalaya + pagoda-temple skyline ───────────────────────────────────────

export function TempleSkyline({ className }: { className?: string }) {
  if (useSiteTheme() !== "tihar") return null;
  return (
    <svg
      viewBox="0 0 600 200"
      preserveAspectRatio="xMidYMax slice"
      className={className}
      aria-hidden
    >
      {/* Himalayas */}
      <path
        d="M0 120 L60 70 L95 95 L150 40 L200 90 L250 55 L310 105 L370 35 L430 95 L480 60 L540 100 L600 70 V200 H0 Z"
        fill="#ffffff"
        opacity="0.08"
      />
      <path
        d="M150 40 L132 58 L150 52 L166 62 Z M370 35 L350 55 L370 48 L388 58 Z"
        fill="#fff"
        opacity="0.18"
      />
      {/* Pagoda temple */}
      <g fill="#3b0606" opacity="0.55">
        <path d="M420 200 V150 H520 V200 Z" />
        <path d="M400 152 L470 130 L540 152 Z" />
        <path d="M430 132 V112 H510 V132 Z" />
        <path d="M412 114 L470 92 L528 114 Z" />
        <path d="M442 94 V78 H498 V94 Z" />
        <path d="M428 80 L470 60 L512 80 Z" />
        <path d="M466 60 V44 H474 V60 Z" />
        <circle cx="470" cy="42" r="5" />
        {/* stupa */}
        <path d="M90 200 Q 90 160 130 160 Q 170 160 170 200 Z" />
        <path d="M122 160 V140 H138 V160 Z" />
        <path d="M126 140 L130 115 L134 140 Z" />
      </g>
    </svg>
  );
}

// ─── String lights ─────────────────────────────────────────────────────────

export function StringLights({ className, bulbs = 18 }: { className?: string; bulbs?: number }) {
  if (useSiteTheme() !== "tihar") return null;
  const w = 600;
  const step = w / (bulbs - 1);
  return (
    <svg viewBox={`0 0 ${w} 40`} preserveAspectRatio="none" className={className} aria-hidden>
      <path
        d={`M0 6 ${Array.from({ length: 4 }, (_, i) => `Q ${i * 150 + 75} 26 ${(i + 1) * 150} 6`).join(" ")}`}
        stroke="#3f1d0b"
        strokeWidth="1.2"
        fill="none"
      />
      {Array.from({ length: bulbs }, (_, i) => {
        const x = i * step;
        const local = (x % 150) / 150;
        const y = 6 + Math.sin(local * Math.PI) * 10 + 4;
        const color = ["#ffd166", "#ff7b54", "#fff3b0", "#ffb703"][i % 4];
        return (
          <g key={i} className="animate-twinkle" style={{ animationDelay: `${(i % 5) * 0.3}s` }}>
            <circle cx={x} cy={y + 4} r="6" fill={color} opacity="0.35" />
            <circle cx={x} cy={y + 4} r="2.6" fill={color} />
          </g>
        );
      })}
    </svg>
  );
}

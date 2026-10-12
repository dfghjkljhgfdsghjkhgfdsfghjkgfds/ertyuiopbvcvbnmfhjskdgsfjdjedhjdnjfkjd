/**
 * NEPALI TEMPLES — Battery Mandu festive art
 * ─────────────────────────────────────────────────────────────────────────────
 * Detailed inline-SVG temples for the Dashain / Tihar theme:
 *  • NepaliPagoda — Newari multi-tier pagoda (Kathmandu Durbar Square style):
 *    stepped brick plinth, guardian lions, carved wooden storeys, tiered roofs
 *    with upturned eaves, struts and bells, golden gajur + hanging pataka.
 *  • NepaliStupa  — Swayambhu / Boudha style stupa with Buddha eyes, spire and
 *    prayer flags.
 * Each has its own viewBox so it never gets stretched by its container.
 */

import type { ReactNode, SVGProps } from "react";

const C = {
  brick: "#a2412a",
  brickDark: "#7c2d1c",
  brickLight: "#c9694a",
  wood: "#4a2210",
  woodDark: "#2a1206",
  roof: "#8a1616",
  roofDark: "#5c0d0d",
  gold: "#eab43a",
  goldDark: "#b9851c",
};

/** One tiered roof with upturned eaves, gold trim, struts and corner bells. */
function PagodaRoof({
  cx,
  y,
  w,
  top,
  h,
}: {
  cx: number;
  y: number;
  w: number;
  top: number;
  h: number;
}) {
  const l = cx - w / 2;
  const r = cx + w / 2;
  const tl = cx - top / 2;
  const tr = cx + top / 2;
  return (
    <g>
      {/* carved struts (tundal) under the eave */}
      <g stroke={C.wood} strokeWidth="1.5">
        {[0.12, 0.3, 0.5, 0.7, 0.88].map((t) => {
          const x = l + w * t;
          return <line key={t} x1={x} y1={y + 1} x2={cx + (x - cx) * 0.5} y2={y + 9} />;
        })}
      </g>
      {/* roof body */}
      <path
        d={`M${l - 4} ${y - 3} Q ${l + 1} ${y + 1} ${l + 7} ${y} L ${tl} ${y - h} H ${tr} L ${r - 7} ${y} Q ${r - 1} ${y + 1} ${r + 4} ${y - 3} L ${r - 1} ${y + 3} H ${l + 1} Z`}
        fill={C.roof}
      />
      {/* tile ridges */}
      <g stroke={C.roofDark} strokeWidth="0.8">
        {[0.15, 0.3, 0.45, 0.6, 0.75, 0.9].map((t) => (
          <line key={t} x1={l + 7 + (w - 14) * t} y1={y} x2={tl + top * t} y2={y - h + 0.5} />
        ))}
      </g>
      {/* ridge cap */}
      <rect x={tl - 1} y={y - h - 1} width={top + 2} height={2} fill={C.goldDark} />
      {/* gold eave trim */}
      <path
        d={`M${l - 4} ${y - 3} Q ${l + 1} ${y + 1} ${l + 7} ${y} H ${r - 7} Q ${r - 1} ${y + 1} ${r + 4} ${y - 3}`}
        stroke={C.gold}
        strokeWidth="1.8"
        fill="none"
      />
      {/* hanging bells along the eave */}
      <g fill={C.gold}>
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const x = l - 3 + (w + 6) * t;
          const yy = t === 0 || t === 1 ? y - 2 : y + 0.5;
          return (
            <g key={t}>
              <line x1={x} y1={yy} x2={x} y2={yy + 3} stroke={C.goldDark} strokeWidth="0.6" />
              <path d={`M${x - 1.6} ${yy + 5.5} Q ${x} ${yy + 1.5} ${x + 1.6} ${yy + 5.5} Z`} />
            </g>
          );
        })}
      </g>
    </g>
  );
}

/** Brick storey with carved wooden lattice windows (and a doorway on the ground floor). */
function PagodaStorey({
  cx,
  y,
  w,
  h,
  door = false,
}: {
  cx: number;
  y: number;
  w: number;
  h: number;
  door?: boolean;
}) {
  const l = cx - w / 2;
  const n = door ? 3 : Math.max(2, Math.round(w / 14));
  const gap = w / n;
  return (
    <g>
      <rect x={l} y={y} width={w} height={h} fill={C.brickDark} />
      <rect x={l} y={y} width={w} height={2} fill={C.wood} />
      <rect x={l} y={y + h - 2} width={w} height={2} fill={C.wood} />
      {Array.from({ length: n }, (_, i) => {
        const x = l + gap * i + gap * 0.18;
        const ww = gap * 0.64;
        if (door && i === 1) {
          return (
            <g key={i}>
              <rect x={x - 1.5} y={y + 3} width={ww + 3} height={h - 5} fill={C.wood} />
              <rect x={x + 1} y={y + 8} width={ww - 2} height={h - 10} fill={C.woodDark} />
              {/* torana (gilded arch above the door) */}
              <path
                d={`M${x - 2} ${y + 9} Q ${x + ww / 2} ${y - 1} ${x + ww + 2} ${y + 9} Z`}
                fill={C.gold}
              />
              <circle cx={x + ww / 2} cy={y + 5.5} r="1.6" fill={C.roof} />
            </g>
          );
        }
        return (
          <g key={i}>
            <rect x={x} y={y + 3} width={ww} height={h - 6} fill={C.wood} />
            <rect x={x + 1} y={y + 4} width={ww - 2} height={h - 8} fill={C.woodDark} />
            <path
              d={`M${x + 1} ${y + 4} L${x + ww - 1} ${y + h - 4} M${x + ww - 1} ${y + 4} L${x + 1} ${y + h - 4} M${x + ww / 2} ${y + 4} V${y + h - 4}`}
              stroke={C.goldDark}
              strokeWidth="0.6"
            />
          </g>
        );
      })}
    </g>
  );
}

export function NepaliPagoda({
  className,
  tiers = 3,
  plinth = 5,
  ...svgProps
}: {
  className?: string;
  tiers?: 2 | 3 | 5;
  plinth?: number;
} & Pick<SVGProps<SVGSVGElement>, "x" | "y" | "width" | "height" | "opacity">) {
  const W = 150;
  const cx = W / 2;
  const stepH = 7;
  const base = 240;
  const plinthTop = base - plinth * stepH;

  // Geometry for each storey + roof, bottom → top
  const levels = Array.from({ length: tiers }, (_, i) => {
    const k = 1 - i / (tiers + 0.8);
    return {
      storeyW: 56 * k,
      storeyH: i === 0 ? 30 : 15 - i,
      roofW: 124 * k,
      roofTop: 30 * k,
      roofH: 24 * k + 6,
    };
  });

  let y = plinthTop;
  const parts: ReactNode[] = [];
  levels.forEach((lv, i) => {
    y -= lv.storeyH;
    parts.push(
      <PagodaStorey key={`s${i}`} cx={cx} y={y} w={lv.storeyW} h={lv.storeyH} door={i === 0} />,
    );
    parts.push(
      <PagodaRoof key={`r${i}`} cx={cx} y={y + 2} w={lv.roofW} top={lv.roofTop} h={lv.roofH} />,
    );
    y -= lv.roofH - 2;
  });
  const g = y; // gajur base
  const viewTop = g - 38;
  const groundStoreyTop = plinthTop - levels[0]!.storeyH;

  return (
    <svg
      viewBox={`0 ${viewTop} ${W} ${base - viewTop}`}
      className={className}
      aria-hidden
      {...svgProps}
    >
      {/* stepped plinth */}
      {Array.from({ length: plinth }, (_, i) => {
        const w = 146 - i * 14;
        const yy = base - (i + 1) * stepH;
        return (
          <g key={i}>
            <rect
              x={cx - w / 2}
              y={yy}
              width={w}
              height={stepH}
              fill={i % 2 ? C.brick : C.brickDark}
            />
            <rect x={cx - w / 2} y={yy} width={w} height={1.3} fill={C.brickLight} />
          </g>
        );
      })}
      {/* central stairway */}
      <rect x={cx - 10} y={plinthTop} width={20} height={plinth * stepH} fill="#d9b48f" />
      {Array.from({ length: plinth * 2 }, (_, i) => (
        <rect
          key={i}
          x={cx - 10}
          y={plinthTop + i * (stepH / 2)}
          width={20}
          height={0.8}
          fill="#a8805c"
        />
      ))}
      {/* guardian lions */}
      <g fill="#d8c4a3">
        <path d={`M${cx - 30} ${plinthTop} v-7 q0 -4 4 -4 h1 q2 0 2 2 v9 z`} />
        <path d={`M${cx + 30} ${plinthTop} v-7 q0 -4 -4 -4 h-1 q-2 0 -2 2 v9 z`} />
      </g>

      {parts}

      {/* pataka — gilded banner hanging from the pinnacle */}
      <path
        d={`M${cx - 1.4} ${g - 2} V ${groundStoreyTop - 8} l1.4 3 l1.4 -3 V ${g - 2} Z`}
        fill={C.gold}
      />
      {/* gajur — golden pinnacle */}
      <g fill={C.gold}>
        <ellipse cx={cx} cy={g - 1} rx="9" ry="3" />
        <path d={`M${cx - 7} ${g - 2} Q ${cx} ${g - 18} ${cx + 7} ${g - 2} Z`} />
        <rect x={cx - 5} y={g - 20} width="10" height="3" rx="1" />
        <path d={`M${cx - 3.5} ${g - 20} Q ${cx} ${g - 34} ${cx + 3.5} ${g - 20} Z`} />
        <circle cx={cx} cy={g - 35} r="2" />
      </g>
      <path
        d={`M${cx - 4} ${g - 10} Q ${cx} ${g - 15} ${cx + 4} ${g - 10}`}
        stroke={C.goldDark}
        strokeWidth="0.8"
        fill="none"
      />
    </svg>
  );
}

export function NepaliStupa({ className }: { className?: string }) {
  const flags = ["#2563eb", "#f8fafc", "#dc2626", "#16a34a", "#facc15"];
  return (
    <svg viewBox="0 0 140 130" className={className} aria-hidden>
      {/* prayer flags */}
      <path d="M70 12 Q 40 60 4 112" stroke="#9ca3af" strokeWidth="0.6" fill="none" />
      <path d="M70 12 Q 100 60 136 112" stroke="#9ca3af" strokeWidth="0.6" fill="none" />
      {[0.15, 0.3, 0.45, 0.6, 0.75, 0.9].map((t, i) => (
        <g key={t}>
          <rect x={70 - 66 * t - 2} y={12 + 100 * t} width="5" height="6" fill={flags[i % 5]} />
          <rect
            x={70 + 66 * t - 3}
            y={12 + 100 * t}
            width="5"
            height="6"
            fill={flags[(i + 2) % 5]}
          />
        </g>
      ))}
      {/* terraces */}
      <rect x="10" y="120" width="120" height="10" fill={C.brickDark} />
      <rect x="18" y="112" width="104" height="8" fill="#e7e1d6" />
      {/* dome (anda) */}
      <path d="M24 112 Q 24 74 70 72 Q 116 74 116 112 Z" fill="#fbf8f2" />
      <path
        d="M24 112 Q 24 74 70 72 Q 116 74 116 112"
        stroke="#d6cbb8"
        strokeWidth="1.2"
        fill="none"
      />
      <path d="M40 96 q30 -14 60 0" stroke="#e8b33a" strokeWidth="1.5" fill="none" opacity="0.7" />
      {/* harmika with Buddha eyes */}
      <rect x="52" y="58" width="36" height="15" fill={C.gold} />
      <g fill="#1e3a8a">
        <path d="M56 64 q5 -4 10 0 q-5 3 -10 0z M74 64 q5 -4 10 0 q-5 3 -10 0z" />
      </g>
      <path d="M70 66 q2 2 -1 4 q3 0 4 -1" stroke="#1e3a8a" strokeWidth="0.9" fill="none" />
      <path d="M58 61 q3 -2 7 0 M75 61 q3 -2 7 0" stroke="#1e3a8a" strokeWidth="0.7" fill="none" />
      {/* 13-ring spire */}
      {Array.from({ length: 10 }, (_, i) => (
        <rect
          key={i}
          x={54 + i * 1.5}
          y={54 - i * 3.6}
          width={32 - i * 3}
          height="3"
          rx="0.8"
          fill={i % 2 ? C.gold : C.goldDark}
        />
      ))}
      <path d="M60 18 Q 70 9 80 18 Z" fill={C.gold} />
      <path d="M70 3 V 11" stroke={C.gold} strokeWidth="2.2" />
      <circle cx="70" cy="3" r="2" fill={C.gold} />
    </svg>
  );
}

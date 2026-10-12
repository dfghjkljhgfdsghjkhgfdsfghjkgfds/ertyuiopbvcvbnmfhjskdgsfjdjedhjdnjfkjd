/**
 * HOLI ART — colour splashes and drifting powder for the Holi theme.
 * Pure SVG / CSS, no images.
 */

import { cn } from "@/lib/utils";

export const HOLI_COLORS = ["#ec4899", "#a855f7", "#22c55e", "#facc15", "#3b82f6", "#f97316"];

/** Soft paint splash made of overlapping blobs. */
export function ColorSplash({
  className,
  colors = HOLI_COLORS,
}: {
  className?: string;
  colors?: readonly string[];
}) {
  const blobs = [
    { x: 30, y: 40, r: 22 },
    { x: 62, y: 28, r: 16 },
    { x: 80, y: 56, r: 20 },
    { x: 46, y: 66, r: 14 },
    { x: 14, y: 70, r: 9 },
    { x: 96, y: 24, r: 7 },
  ];
  return (
    <svg viewBox="0 0 110 90" className={className} aria-hidden>
      {blobs.map((b, i) => (
        <circle key={i} cx={b.x} cy={b.y} r={b.r} fill={colors[i % colors.length]} opacity={0.75} />
      ))}
      {/* specks */}
      {[
        [8, 20],
        [104, 70],
        [70, 84],
        [22, 8],
        [92, 8],
      ].map(([x, y], i) => (
        <circle key={`s${i}`} cx={x} cy={y} r={2.5} fill={colors[(i + 2) % colors.length]} />
      ))}
    </svg>
  );
}

/** Blurred powder puffs that drift slowly (fixed, behind content). */
export function HoliPowder() {
  const puffs = [
    { c: "#ec4899", cls: "left-3 top-28 size-24 md:block", d: 0 },
    { c: "#a855f7", cls: "right-6 top-36 size-28 lg:block", d: 1.2 },
    { c: "#facc15", cls: "left-1/3 top-20 size-16 lg:block", d: 2.1 },
    { c: "#22c55e", cls: "right-1/4 top-[60vh] size-20 lg:block", d: 0.6 },
  ];
  return (
    <>
      {puffs.map((p, i) => (
        <div
          key={i}
          aria-hidden
          className={cn(
            "animate-holi-drift pointer-events-none fixed z-0 hidden rounded-full blur-2xl",
            p.cls,
          )}
          style={{ backgroundColor: p.c, animationDelay: `${p.d}s`, opacity: 0.35 }}
        />
      ))}
    </>
  );
}

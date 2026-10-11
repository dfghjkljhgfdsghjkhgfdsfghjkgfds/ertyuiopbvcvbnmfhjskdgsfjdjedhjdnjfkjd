/**
 * CATEGORY ICONS — Battery Mandu
 * ─────────────────────────────────────────────────────────────────────────────
 * Flipkart-style illustrated category icons (dark outline, yellow / grey
 * fills) drawn as inline SVG so they stay crisp at any size and need no
 * network requests.
 *
 * resolveCategoryIcon() picks the icon for a category:
 *   1. keywords in the category's slug / label (most reliable),
 *   2. the icon key saved in admin (also accepts old Lucide names),
 *   3. a generic product box.
 */

import * as React from "react";
import { cn } from "@/lib/utils";

const INK = "#2B2B2B";
const YELLOW = "#FFD43B";
const PALE = "#FFF3C4";
const GREY = "#D9D9D9";
const LIGHT = "#F2F2F2";
const BLUE = "#4C7BE8";
const RAY = "#FFB000";

const s = { stroke: INK, strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const thin = { ...s, strokeWidth: 1.6 } as const;

type IconDef = { label: string; draw: () => React.ReactNode };

export const CATEGORY_ICONS = {
  "for-you": {
    label: "For You",
    draw: () => (
      <>
        <path
          d="M10 17h28l-2.2 22.6A3 3 0 0 1 32.8 42H15.2a3 3 0 0 1-3-2.4L10 17z"
          fill={YELLOW}
          {...s}
        />
        <path d="M17.5 17v-3.5a6.5 6.5 0 0 1 13 0V17" fill="none" {...s} />
        <path d="M18.5 26.5c1.4 2.6 3.4 3.9 5.5 3.9s4.1-1.3 5.5-3.9" fill="none" {...s} />
      </>
    ),
  },
  bulb: {
    label: "LED Bulb",
    draw: () => (
      <>
        <path
          d="M24 5a12 12 0 0 0-7.1 21.7c1.3 1 2.1 2.5 2.1 4.1V33h10v-2.2c0-1.6.8-3.1 2.1-4.1A12 12 0 0 0 24 5z"
          fill={YELLOW}
          {...s}
        />
        <path
          d="M21 27.5 24 23l3 4.5"
          fill="none"
          stroke={RAY}
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M17.5 14.5a7.5 7.5 0 0 1 5-5"
          fill="none"
          stroke="#fff"
          strokeWidth={2.2}
          strokeLinecap="round"
        />
        <path
          d="M19 33h10v3.4a1.6 1.6 0 0 1-1.6 1.6h-6.8a1.6 1.6 0 0 1-1.6-1.6V33z"
          fill={GREY}
          {...s}
        />
        <path d="M19.5 35.6h9" {...thin} />
        <path d="M21.5 38h5v1a2.5 2.5 0 0 1-5 0v-1z" fill={INK} />
      </>
    ),
  },
  "ceiling-light": {
    label: "Ceiling Light",
    draw: () => (
      <>
        <rect x="18" y="4" width="12" height="3.5" rx="1.75" fill={GREY} {...s} />
        <path d="M24 7.5v7" {...s} />
        <path d="M9 29a15 15 0 0 1 30 0z" fill={YELLOW} {...s} />
        <path
          d="M14 21.5a10 10 0 0 1 6-5"
          fill="none"
          stroke="#fff"
          strokeWidth={2}
          strokeLinecap="round"
        />
        <path d="M19 29a5 5 0 0 0 10 0" fill={PALE} {...s} />
        <path
          d="M13.5 37.5 11.5 42M24 39v5M34.5 37.5l2 4.5"
          fill="none"
          stroke={RAY}
          strokeWidth={2}
          strokeLinecap="round"
        />
      </>
    ),
  },
  pendant: {
    label: "Pendant Light",
    draw: () => (
      <>
        <path d="M24 3v12" {...s} />
        <rect x="21" y="13" width="6" height="4" rx="1" fill={GREY} {...s} />
        <path d="M20.5 17h7l9.5 15h-26z" fill={YELLOW} {...s} />
        <path
          d="M17.5 27.5 21 21"
          fill="none"
          stroke="#fff"
          strokeWidth={2}
          strokeLinecap="round"
        />
        <path d="M20 32a4 4 0 0 0 8 0" fill={PALE} {...s} />
        <path
          d="M15 39.5 13.5 43M24 40.5V45M33 39.5l1.5 3.5"
          fill="none"
          stroke={RAY}
          strokeWidth={2}
          strokeLinecap="round"
        />
      </>
    ),
  },
  "wall-light": {
    label: "Wall Light",
    draw: () => (
      <>
        <rect x="5" y="13" width="8" height="22" rx="2.5" fill={GREY} {...s} />
        <path d="M13 28h6.5a4 4 0 0 0 4-4v-1" fill="none" {...s} />
        <path d="M17 9h17l-3.4 14H20.4z" fill={YELLOW} {...s} />
        <path d="M21 13.5 22 19" fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round" />
        <path
          d="M37.5 6.5 41 4M39 13.5h4.5M37.5 20.5 41 23"
          fill="none"
          stroke={RAY}
          strokeWidth={2}
          strokeLinecap="round"
        />
      </>
    ),
  },
  "table-lamp": {
    label: "Table Lamp",
    draw: () => (
      <>
        <path d="M15.5 6h17l5.5 16h-28z" fill={YELLOW} {...s} />
        <path
          d="M15 17.5 17.5 10"
          fill="none"
          stroke="#fff"
          strokeWidth={2}
          strokeLinecap="round"
        />
        <path d="M24 22v13" {...s} />
        <path d="M30 22v4" {...thin} />
        <circle cx="30" cy="27.3" r="1.3" fill={INK} />
        <path d="M14 42a10 5 0 0 1 20 0z" fill={GREY} {...s} />
      </>
    ),
  },
  "floor-lamp": {
    label: "Floor Lamp",
    draw: () => (
      <>
        <path d="M17 4h14l4 11H13z" fill={YELLOW} {...s} />
        <path d="M17 11.5 18.8 7" fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round" />
        <path d="M24 15v24" {...s} />
        <path d="M24 30c3 0 4.5-1 5.5-3" fill="none" {...thin} />
        <rect x="16" y="39" width="16" height="5" rx="2.5" fill={GREY} {...s} />
      </>
    ),
  },
  chandelier: {
    label: "Chandelier",
    draw: () => (
      <>
        <path d="M24 3v9" {...s} />
        <circle cx="24" cy="15.5" r="3.5" fill={GREY} {...s} />
        <path d="M8 24c0 5.5 7 7.5 16 7.5s16-2 16-7.5" fill="none" {...s} />
        <path d="M24 19v12.5" {...s} />
        {[8, 24, 40].map((x) => (
          <g key={x}>
            <rect x={x - 2.5} y="19" width="5" height="5" rx="1" fill="#fff" {...thin} />
            <path d={`M${x} ${12}c-1.8 2.2-1.8 4 0 5.7 1.8-1.7 1.8-3.5 0-5.7z`} fill={RAY} />
          </g>
        ))}
        {[14, 24, 34].map((x) => (
          <path key={x} d={`M${x} 32.5v3.5l-2.5 3 2.5 3.5 2.5-3.5-2.5-3`} fill={PALE} {...thin} />
        ))}
      </>
    ),
  },
  fan: {
    label: "Fan",
    draw: () => (
      <>
        <circle cx="24" cy="19" r="15" fill="#E8F0FF" {...s} />
        {[0, 120, 240].map((deg) => (
          <ellipse
            key={deg}
            cx="24"
            cy="11.5"
            rx="3.6"
            ry="7"
            fill={YELLOW}
            {...thin}
            transform={`rotate(${deg} 24 19)`}
          />
        ))}
        <circle cx="24" cy="19" r="3.2" fill={INK} />
        <path d="M24 34v6" {...s} />
        <rect x="14" y="40" width="20" height="4.5" rx="2.25" fill={GREY} {...s} />
      </>
    ),
  },
  cable: {
    label: "Cables & Wires",
    draw: () => (
      <>
        <circle cx="19" cy="21" r="13" fill={YELLOW} {...s} />
        <path
          d="M10 21a9 9 0 0 1 9-9"
          fill="none"
          stroke="#fff"
          strokeWidth={1.6}
          strokeLinecap="round"
        />
        <circle cx="19" cy="21" r="7" fill="#fff" {...s} />
        <circle cx="19" cy="21" r="2.6" fill={GREY} {...thin} />
        <path d="M30 28c3.5 2.5 5.5 5.5 7.5 7.5" fill="none" {...s} />
        <rect
          x="35"
          y="33"
          width="7.5"
          height="7"
          rx="1.6"
          fill={INK}
          transform="rotate(35 38.75 36.5)"
        />
        <path d="M42 33.5l2.5-1.6M43.8 36.6l2.5-1.6" {...thin} />
      </>
    ),
  },
  switch: {
    label: "Switches",
    draw: () => (
      <>
        <rect x="8" y="8" width="32" height="32" rx="6" fill="#fff" {...s} />
        <rect x="16.5" y="13" width="15" height="22" rx="3" fill={GREY} {...s} />
        <path d="M17 24.5h14" {...thin} />
        <path d="M16.5 16a3 3 0 0 1 3-3h9a3 3 0 0 1 3 3v8.5h-15z" fill={YELLOW} {...s} />
        <circle cx="24" cy="30" r="1.6" fill={INK} />
        <circle cx="12" cy="36" r="1.2" fill="#3CB371" />
      </>
    ),
  },
  socket: {
    label: "Sockets & Plugs",
    draw: () => (
      <>
        <rect x="7" y="7" width="34" height="34" rx="7" fill="#fff" {...s} />
        <circle cx="24" cy="24" r="11" fill={YELLOW} {...s} />
        <circle cx="24" cy="18.5" r="2.2" fill={INK} />
        <circle cx="19.5" cy="27" r="1.8" fill={INK} />
        <circle cx="28.5" cy="27" r="1.8" fill={INK} />
        <path
          d="M14 15a11 11 0 0 1 5-4"
          fill="none"
          stroke="#fff"
          strokeWidth={1.8}
          strokeLinecap="round"
        />
      </>
    ),
  },
  mcb: {
    label: "MCB & DB",
    draw: () => (
      <>
        <rect x="17" y="4" width="14" height="9" rx="2" fill={GREY} {...s} />
        <rect x="17" y="35" width="14" height="9" rx="2" fill={GREY} {...s} />
        <circle cx="24" cy="8.2" r="1.7" fill={INK} />
        <circle cx="24" cy="39.8" r="1.7" fill={INK} />
        <rect x="9" y="12" width="30" height="24" rx="3" fill="#fff" {...s} />
        <rect x="19" y="15.5" width="10" height="13" rx="2" fill={INK} />
        <rect x="20.6" y="17" width="6.8" height="5.8" rx="1.2" fill={YELLOW} />
        <path d="M13 32h7M28 32h7" {...thin} />
        <circle cx="13.5" cy="17" r="1.3" fill="#3CB371" />
      </>
    ),
  },
  solar: {
    label: "Solar",
    draw: () => (
      <>
        <circle cx="37" cy="10" r="4.5" fill={YELLOW} {...s} />
        <path
          d="M37 2.5v1.5M43.5 10H45M41.6 5.4l1.1-1.1M41.6 14.6l1.1 1.1"
          fill="none"
          stroke={RAY}
          strokeWidth={2}
          strokeLinecap="round"
        />
        <path d="M5 22h28l6 15H11z" fill={BLUE} {...s} />
        <path
          d="M14.3 22l3 15M23.6 22l5 15M8 29.5h29"
          fill="none"
          stroke="#fff"
          strokeWidth={1.4}
        />
        <path d="M24 37v5M17 43h14" {...s} />
      </>
    ),
  },
  battery: {
    label: "Batteries",
    draw: () => (
      <>
        <rect x="5" y="13" width="34" height="22" rx="4" fill="#fff" {...s} />
        <path d="M39 20h3a1.5 1.5 0 0 1 1.5 1.5v5A1.5 1.5 0 0 1 42 28h-3" fill={GREY} {...s} />
        <rect x="9" y="17" width="7" height="14" rx="1.5" fill="#3CB371" />
        <rect x="18.5" y="17" width="7" height="14" rx="1.5" fill="#3CB371" />
        <rect x="28" y="17" width="7" height="14" rx="1.5" fill={GREY} />
        <path
          d="M23 9l-3 3.5h4l-3 3.5"
          fill="none"
          stroke={RAY}
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </>
    ),
  },
  inverter: {
    label: "Inverters & UPS",
    draw: () => (
      <>
        <rect x="7" y="8" width="34" height="32" rx="4" fill={LIGHT} {...s} />
        <rect x="12" y="13" width="15" height="9" rx="1.5" fill="#1F3A60" {...thin} />
        <path d="M15 17.5h4M21 17.5h3" stroke="#7CFC9A" strokeWidth={1.6} strokeLinecap="round" />
        <circle cx="34" cy="17.5" r="3" fill={YELLOW} {...thin} />
        <path
          d="M27 26l-4 6h5l-4 6"
          fill="none"
          stroke={RAY}
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M12 35h6" {...thin} />
        <path d="M12 44v-4M36 44v-4" {...s} />
      </>
    ),
  },
  "smart-home": {
    label: "Smart Home",
    draw: () => (
      <>
        <path d="M7 22 24 8l17 14" fill="none" {...s} />
        <path d="M11 19v20a2 2 0 0 0 2 2h22a2 2 0 0 0 2-2V19" fill={YELLOW} {...s} />
        <path d="M17.5 29.5a9 9 0 0 1 13 0" fill="none" {...s} />
        <path d="M20.5 33a4.6 4.6 0 0 1 7 0" fill="none" {...s} />
        <circle cx="24" cy="36.5" r="1.7" fill={INK} />
      </>
    ),
  },
  outdoor: {
    label: "Outdoor & Flood",
    draw: () => (
      <>
        <rect x="6" y="11" width="25" height="19" rx="3" fill={GREY} {...s} />
        <rect x="9.5" y="14.5" width="18" height="12" rx="1.5" fill={YELLOW} {...thin} />
        <path
          d="M12 23.5 15 17"
          fill="none"
          stroke="#fff"
          strokeWidth={1.8}
          strokeLinecap="round"
        />
        <path d="M18.5 30v5M12 41h13M18.5 35l-4 6M18.5 35l4 6" fill="none" {...s} />
        <path
          d="M35 12l6-3M36 20.5h7M35 29l6 3"
          fill="none"
          stroke={RAY}
          strokeWidth={2}
          strokeLinecap="round"
        />
      </>
    ),
  },
  decor: {
    label: "Decor Lights",
    draw: () => (
      <>
        <path d="M4 12c8 9 13 11 20 11s12-2 20-11" fill="none" {...s} />
        {[
          [10, 18, "#FF6B6B"],
          [18, 22, YELLOW],
          [27, 22.6, "#4CC38A"],
          [36, 19, "#5B9BFF"],
        ].map(([x, y, c]) => (
          <g key={String(x)}>
            <rect
              x={(x as number) - 1.8}
              y={y as number}
              width="3.6"
              height="3"
              rx="0.8"
              fill={INK}
            />
            <path
              d={`M${x} ${(y as number) + 3}c-3.2 3-3.6 6.8 0 9.5 3.6-2.7 3.2-6.5 0-9.5z`}
              fill={c as string}
              {...thin}
            />
          </g>
        ))}
        <path
          d="M14 38.5l1 2 2 .5-2 .5-1 2-1-2-2-.5 2-.5zM33 37l.8 1.6 1.7.4-1.7.4-.8 1.6-.8-1.6-1.7-.4 1.7-.4z"
          fill={RAY}
        />
      </>
    ),
  },
  tools: {
    label: "Tools & Testers",
    draw: () => (
      <>
        <path
          d="M30 6.5a8 8 0 0 0-9.6 10.3L7.6 29.6a3.5 3.5 0 0 0 5 5l12.8-12.8A8 8 0 0 0 35.7 12l-4.8 4.8-3.6-.9-.9-3.6z"
          fill={GREY}
          {...s}
        />
        <path d="M27 30l9 9" {...s} />
        <rect
          x="32.5"
          y="33.5"
          width="7"
          height="12"
          rx="2.5"
          fill={YELLOW}
          transform="rotate(-45 36 39.5)"
          {...s}
        />
        <path d="M22 25l5 5" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
      </>
    ),
  },
  sale: {
    label: "Offers",
    draw: () => (
      <>
        <path
          d="M6 8v14.2L25.8 42a3 3 0 0 0 4.2 0L42 30a3 3 0 0 0 0-4.2L22.2 6H8a2 2 0 0 0-2 2z"
          fill={YELLOW}
          {...s}
        />
        <circle cx="14" cy="14" r="3" fill="#fff" {...s} />
        <path d="M21 31l9-9M22.5 24.5h.01M29 30.5h.01" fill="none" {...s} strokeWidth={2.4} />
      </>
    ),
  },
  box: {
    label: "General",
    draw: () => (
      <>
        <path d="M24 5 41 13v20L24 42 7 33V13z" fill={YELLOW} {...s} />
        <path d="M7 13l17 8 17-8M24 21v21" fill="none" {...s} />
        <path d="M15.5 9l17 8v6" fill="none" {...thin} />
      </>
    ),
  },
} satisfies Record<string, IconDef>;

export type CategoryIconKey = keyof typeof CATEGORY_ICONS;

/** Old Lucide-style keys and common words → icon. */
const ALIASES: Record<string, CategoryIconKey> = {
  lightbulb: "bulb",
  bulb: "bulb",
  lamp: "floor-lamp",
  "lamp-ceiling": "ceiling-light",
  lampceiling: "ceiling-light",
  "lamp-desk": "table-lamp",
  "lamp-wall-up": "wall-light",
  "lamp-floor": "floor-lamp",
  sparkles: "chandelier",
  fan: "fan",
  wind: "fan",
  cable: "cable",
  plug: "socket",
  toggleleft: "switch",
  "toggle-left": "switch",
  shield: "mcb",
  sun: "solar",
  battery: "battery",
  zap: "inverter",
  home: "smart-home",
  wifi: "smart-home",
  flashlight: "outdoor",
  "party-popper": "decor",
  wrench: "tools",
  tag: "sale",
};

/** Ordered keyword rules matched against "<slug> <label>". First match wins. */
const KEYWORDS: [RegExp, CategoryIconKey][] = [
  [/chandelier|jhumar|jhoomar/, "chandelier"],
  [/pendant|hanging/, "pendant"],
  [/ceiling|panel|down ?light|surface/, "ceiling-light"],
  [/wall/, "wall-light"],
  [/table|desk|study/, "table-lamp"],
  [/floor/, "floor-lamp"],
  [/fan|exhaust|cooler/, "fan"],
  [/solar|panel/, "solar"],
  [/inverter|ups|stabili[sz]er/, "inverter"],
  [/batter/, "battery"],
  [/mcb|breaker|distribution|\bdb\b|rccb|protect/, "mcb"],
  [/switch/, "switch"],
  [/socket|plug|extension|adaptor|adapter/, "socket"],
  [/cable|wire|wiring|cord/, "cable"],
  [/smart|automation|wifi|iot/, "smart-home"],
  [/outdoor|flood|street|garden|gate|security|torch|flash/, "outdoor"],
  [/decor|festive|string|fairy|party|rgb|strip/, "decor"],
  [/tool|tester|meter/, "tools"],
  [/sale|offer|deal|clearance/, "sale"],
  [/bulb|led|light|lamp|tube|batten/, "bulb"],
];

export function resolveCategoryIcon(category: {
  icon?: string | null;
  slug?: string | null;
  label?: string | null;
}): CategoryIconKey {
  const explicit = (category.icon ?? "").trim().toLowerCase();
  // An admin-chosen key from this icon set always wins.
  if (explicit in CATEGORY_ICONS) return explicit as CategoryIconKey;
  const text = `${category.slug ?? ""} ${category.label ?? ""}`.toLowerCase().replace(/[-_]/g, " ");
  for (const [re, key] of KEYWORDS) if (re.test(text)) return key;
  if (ALIASES[explicit]) return ALIASES[explicit]!;
  return "box";
}

export function CategoryIcon({
  icon,
  className,
  title,
}: {
  icon: CategoryIconKey;
  className?: string;
  title?: string;
}) {
  const def = CATEGORY_ICONS[icon] ?? CATEGORY_ICONS.box;
  return (
    <svg
      viewBox="0 0 48 48"
      className={cn("size-8", className)}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      xmlns="http://www.w3.org/2000/svg"
    >
      {def.draw()}
    </svg>
  );
}

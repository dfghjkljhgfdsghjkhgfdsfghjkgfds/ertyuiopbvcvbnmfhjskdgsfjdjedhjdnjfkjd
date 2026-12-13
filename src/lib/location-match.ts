/**
 * LOCATION MATCHING — ADS Wholesaler (client-safe)
 * Turns free text ("Baneshwor, Kathmandu", a GPS address, an old saved
 * location) into a province / district / area from Admin → Address Data, so
 * the delivery zone — and with it the charge and days — can be worked out.
 */

import type { LocationTree } from "@/lib/db/repositories/shipping.repo";

export type LocationIds = {
  provinceId: string;
  districtId: string;
  areaId: string | null;
};

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/\b(district|metropolitan|sub-metropolitan|municipality|rural|city|nagarpalika|province)\b/g, " ")
    .replace(/[^a-z0-9ऀ-ॿ]+/g, " ")
    .trim();

/** Best match for some address text, or null when nothing in it is recognised. */
export function matchLocation(
  tree: Pick<LocationTree, "provinces" | "districts" | "areas">,
  text: string,
  hint?: { district?: string | null; province?: string | null },
): LocationIds | null {
  const hay = ` ${norm([text, hint?.district, hint?.province].filter(Boolean).join(" "))} `;
  if (!hay.trim()) return null;
  const has = (name: string) => {
    const n = norm(name);
    return n.length > 1 && hay.includes(` ${n} `);
  };

  // An area pins down the district too
  const area = tree.areas.find((a) => has(a.name));
  if (area) {
    const d = tree.districts.find((x) => x.id === area.districtId);
    if (d) return { provinceId: d.provinceId, districtId: d.id, areaId: area.id };
  }
  // Prefer the explicit district hint (GPS), then any district name in the text
  const hinted = hint?.district ? tree.districts.find((d) => norm(d.name) === norm(hint.district!)) : undefined;
  const district = hinted ?? tree.districts.find((d) => has(d.name));
  if (district) return { provinceId: district.provinceId, districtId: district.id, areaId: null };
  return null;
}

/** "Baneshwor, Kathmandu" / "Kathmandu" — short label for the header. */
export function locationText(
  tree: Pick<LocationTree, "districts" | "areas">,
  ids: Pick<LocationIds, "districtId" | "areaId">,
  street?: string | null,
): string {
  const d = tree.districts.find((x) => x.id === ids.districtId)?.name ?? "";
  const a = ids.areaId ? tree.areas.find((x) => x.id === ids.areaId)?.name : null;
  return [street?.trim() || a, d].filter((v, i, arr) => !!v && arr.indexOf(v) === i).join(", ");
}

/**
 * SEED NEPAL LOCATIONS — ADS Wholesaler
 * Fills location_provinces / location_districts / location_areas from
 * shared/constants/nepal-locations.ts. Safe to re-run: existing rows are kept
 * (only sort order is refreshed so Bagmati / Kathmandu stay on top).
 *
 *   npm run db:seed-locations
 *
 * The full official dataset (753 local levels with codes, wards, toles) is
 * loaded by `npm run db:import-locations` instead — see database/seeds/nepal/SOURCES.md.
 */

import { sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { locationAreas, locationDistricts, locationProvinces } from "@/lib/db/schema/index";
import { NEPAL_LOCATIONS } from "@shared/constants/nepal-locations";

async function main() {
  const now = new Date().toISOString();

  await db
    .insert(locationProvinces)
    .values(NEPAL_LOCATIONS.provinces)
    .onConflictDoUpdate({
      target: locationProvinces.id,
      set: { sortOrder: sql`excluded.sort_order` },
    });

  await db
    .insert(locationDistricts)
    .values(NEPAL_LOCATIONS.districts)
    .onConflictDoUpdate({
      target: locationDistricts.id,
      set: { sortOrder: sql`excluded.sort_order` },
    });

  await db
    .insert(locationAreas)
    .values(NEPAL_LOCATIONS.areas.map((a) => ({ ...a, createdAt: now })))
    .onConflictDoNothing();

  console.log(
    `Seeded ${NEPAL_LOCATIONS.provinces.length} provinces, ` +
      `${NEPAL_LOCATIONS.districts.length} districts, ${NEPAL_LOCATIONS.areas.length} areas.`,
  );
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

# Nepal address datasets — sources, licences and how to load them

Files in this folder are what `npm run db:import-locations` loads into the
database, and what checkout falls back to (read-only) until that import has run.
Quality checks: [DATA-QUALITY.md](DATA-QUALITY.md).

| File | Records | What it is |
|---|---|---|
| `admin-levels.json` | 7 provinces, 77 districts, 753 local levels (6,743 wards) | Official hierarchy with codes, English + Nepali names, ward counts |
| `localities-osm.json` | 19,114 places | Toles / villages / neighbourhoods / hamlets from OpenStreetMap, placed in their district and local level |
| `localities-osm.report.json` | — | Build log for the localities file (boundary matching, dropped points, coverage) |

## Sources (all accessed 2026-10-12)

### 1. Local levels and official codes — Election Commission Nepal
- **URL:** https://ec.nsonepal.gov.np/html/admin_code.html ("नेपाल स्थानीय तह कोड / Nepal Local Level Code")
- **What was used:** the page embeds the full table (753 rows: province / district / local level, Nepali + English names, codes such as `30608`). The table was extracted from the page; no other file was downloadable.
- **Coverage:** all 7 provinces, 77 districts and 753 local levels. Per-province totals and the 6 / 11 / 276 / 460 split by type match the official structure.
- **Licence:** Government of Nepal public information. No explicit licence is stated on the page, so attribute it to the Election Commission Nepal.
- **Notes:** English names are used as published, e.g. "Bensishahar", "Khandabari". Common spellings from source 2 are stored as aliases. District English names were mapped to LightMart's existing district ids, and all 77 were checked by hand against the Nepali names.

### 2. Ward counts — sagautam5/local-states-nepal
- **URL:** https://github.com/sagautam5/local-states-nepal (`dataset/municipalities/{en,np}.json`)
- **Licence:** MIT (attribution kept here).
- **Matching:** matched to the EC codes by Nepali and English name within each district. All 753 matched one-to-one. Two are known renames, kept as aliases:
  - "Bheri" → Bheri Malika (Jajarkot)
  - "Mahakali" → Dodhara Chandani (Kanchanpur)
- **Check:** the ward total is 6,743, the official national figure. Ward rows are still imported as `unverified`, because this is a secondary source.

### 3. Toles / villages / neighbourhoods — OpenStreetMap
- **Source:** OpenStreetMap via the Overpass API (overpass-api.de; boundary queries also tried kumi.systems and private.coffee).
- **Query:** every node, way or relation in Nepal tagged `place=city|town|village|hamlet|suburb|quarter|neighbourhood|locality|isolated_dwelling|city_block|square` with a `name`.
- **Licence:** **ODbL 1.0 — © OpenStreetMap contributors.**
  - Show the attribution wherever this data is published.
  - A derived database that is shared publicly must also be offered under ODbL.
- **Fields kept:**
  - Names: `name`, `name:en`, `name:ne`, and `alt_name` / `old_name` / `official_name` / `short_name` / `loc_name` as aliases.
  - Type, coordinates, and the OSM id (`source_ref`, e.g. `node/1772200593`).
- **Excluded:** places without a usable name; 1 record named "?" was rejected by the importer.

### 4. Local-level boundaries (used only to place OSM points) — geoBoundaries
- **URL:** https://github.com/wmgeolab/geoBoundaries (`releaseData/gbOpen/NPL/ADM3`, 774 shapes).
- **Original source:** Open Data Nepal / Ministry of Federal Affairs and General Administration.
- **Licence:** CC BY-SA 4.0.
- **How it was used:** each OSM point was assigned to the local level whose boundary contains it (point-in-polygon).
  - Shapes were matched to EC codes by name, checked against district geometry. Same-name places in different districts were resolved by location.
  - Spelling variants were accepted only inside the same district.
  - 8 renamed local levels were matched by elimination (listed in DATA-QUALITY.md).
- **Boundaries themselves are not stored.** 20 local levels had no usable shape; places there are linked to their district only.

### 5. Investigated but not used
- **MoFAGA local contacts** (https://www.mofaga.gov.np/local-contact): its TLS certificate failed verification from this environment, so nothing was downloaded.
- **NSO Census 2021** (https://censusresults.nsonepal.gov.np/): the site loads its data through an API. The ward and "Number of Tole Reported by Ward" figures are **counts, not names**. No tole names were generated from counts.
- **National Geoportal** (https://nationalgeoportal.gov.np/): not used; no openly downloadable ward / tole dataset was confirmed.
- **OSM ward boundaries (admin_level=9, 6,741 shapes):** they exist in OSM, but the Overpass servers timed out on every geometry download. Toles therefore have **no ward number yet**. See "Adding wards later" below.
- **Daraz:** its address dropdown is not a published dataset. Nothing was scraped or copied.

## Loading the data

```bash
npm run db:migrate-address        # once: applies src/lib/db/migrations/0013_nepal_address_system.sql
npm run db:import-locations       # preview — shows new / updated / unchanged / invalid counts
npm run db:import-locations -- --apply
```

- **Idempotent:** local levels are matched by official code. Rows created before codes existed are matched by name in their district and keep their ids. Toles are matched by `source` + `source_ref`. Re-running only updates changed rows, and **nothing is ever deleted**.
- **Rollback:** `src/lib/db/migrations/0013_nepal_address_system.down.sql`. Export first: Admin → Address Data → Import / export.

## Adding more data (Admin → Address Data → Import / export)

Upload CSV or JSON. The steps are:
1. Preview: new / updated / unchanged / duplicate counts, plus invalid rows with row numbers and a downloadable error report.
2. Enter the source name, URL, licence and version.
3. Confirm.

The import then runs in one transaction and is recorded in Import history. Column lists are shown on the page and in `src/lib/location-import.ts`. Only add data you are allowed to reuse; record its licence.

## Rebuilding the bundled files

The build scripts are in `scripts/data/nepal-locations/` (Python 3 + shapely). See the README there.

# Rebuilding the Nepal address datasets

These scripts produced `database/seeds/nepal/*.json`. They need Python 3.11+ and `shapely`. Downloads go to a scratch folder **outside** the repo; that folder is called `$WORK` below.

1. **Election Commission local-level codes** (753 rows, embedded in the page):
   - `curl -o $WORK/ec/ec.html https://ec.nsonepal.gov.np/html/admin_code.html`
   - `python -I -X utf8 extract_ec.py $WORK/ec/ec.html $WORK/ec.json`
2. **Ward counts.** Download the following from `https://raw.githubusercontent.com/sagautam5/local-states-nepal/master/dataset/` into `$WORK/wards/`:
   - `municipalities/en.json`, saved as `municipalities_en.json`
   - `municipalities/np.json`, saved as `municipalities_np.json`
   - `districts/en.json`, saved as `districts_en.json`
   - `districts/np.json`, saved as `districts_np.json`

   Then run:
   - `python -I -X utf8 match2.py $WORK/wards $WORK/ec.json $WORK/wardmatch.json`

   It prints any doubtful matches for review.
3. **Generate `admin-levels.json`:**
   - `python -I -X utf8 gen_admin.py $WORK/ec.json $WORK/wardmatch.json $WORK/wards database/seeds/nepal/admin-levels.json`
4. **OSM places.**
   - Run the Overpass queries listed in `../../../database/seeds/nepal/SOURCES.md`.
   - Save `places.json` (nodes, `out body`) and `placeareas.json` (ways / relations, `out tags center`).
   - Respect the Overpass usage policy: one-off queries with a descriptive User-Agent.
5. **Local-level boundaries.** Download `geoBoundaries-NPL-ADM3.geojson` and `geoBoundaries-NPL-ADM2.geojson` from `https://media.githubusercontent.com/media/wmgeolab/geoBoundaries/main/releaseData/gbOpen/NPL/` into `$WORK/gb/`, saved as `ADM3.geojson` and `ADM2.geojson`.
6. **Place the localities.** Run:
   - `python -I -X utf8 assign_places.py database/seeds/nepal/admin-levels.json $WORK/gb/ADM3.geojson $WORK/osm/places.json $WORK/osm/placeareas.json database/seeds/nepal/localities-osm.json database/seeds/nepal/localities-osm.report.json [WARDS_DIR]`

   If you also pass `WARDS_DIR`, a folder of OSM `admin_level=9` geometry files (`prov_*.json`, from `fetch_geom.py`), every place also gets its **ward number**. That download was not possible when this dataset was built, because Overpass timed out.
7. **Check and load:**
   - `npx tsx scripts/data/nepal-locations/quality-report.ts`
   - `npx tsx --test tests/address-system.test.ts`
   - `npm run db:import-locations -- --apply`

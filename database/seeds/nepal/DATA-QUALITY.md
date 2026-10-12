# Nepal address data — quality report

Generated from `nepal-admin-2026-10` and `osm-nepal-places-2026-10-12`. Re-run:
`npx tsx scripts/data/nepal-locations/quality-report.ts`.

## Administrative levels (official)

| | Check | Result |
|---|---|---|
| ✅ | 7 provinces | 7 |
| ✅ | 77 districts, unique official codes | 77 |
| ✅ | 753 local levels, unique official codes | 753 |
| ✅ | Types: 6 metropolitan / 11 sub-metropolitan / 276 municipality / 460 rural | {"rural_municipality":460,"municipality":276,"metropolitan":6,"sub_metropolitan":11} |
| ✅ | Local levels per province match official totals | Koshi 137, Madhesh 136, Bagmati 119, Gandaki 85, Lumbini 109, Karnali 79, Sudurpashchim 88 |
| ✅ | Every local level's code starts with its district code | 0 problems |
| ✅ | Every district's code starts with its province code | 0 problems |
| ✅ | No duplicate local-level name inside a district | 0 |
| ℹ️ | Same name in different districts (kept as separate records) | 22 names, e.g. Madi ×4, Likhu ×2, Sunkoshi ×3, Mahalaxmi ×2, Miklajung ×2, Budhiganga ×2 |
| ✅ | Ward total equals the official national total (6,743) | 6743 |
| ✅ | Every local level has at least one ward |  |

Ward counts come from a secondary source (see SOURCES.md); the total matches the official figure, but individual wards are stored as `unverified` until checked against an official ward list.

## Toles / villages / neighbourhoods (OpenStreetMap)

- Records: **19,114** (ODbL 1.0 — © OpenStreetMap contributors)
- With a local level: **18,523**; district only (point outside a matched municipality boundary): **591**
- With a ward: **0** (no ward boundaries were available at build time)
- With a Nepali name: **6,561**; with alternate names: **448**
- By type: hamlet 12,352, village 3,321, locality 1,125, neighbourhood 1,121, settlement 466, suburb 441, town 260, city 28
- Parent problems (unknown district, or local level in another district): **0**
- Duplicate ids: **0**
- Build notes: 136 points on a boundary snapped to the nearest local level (≤300 m); 592 placed by district only; dropped — 87 outside every district shape, 148 duplicates (same name, same local level, <300 m apart)
- Local levels with no OSM place at all: **54** of 753

### Coverage by province

| Province | Local levels | Local levels with ≥1 place | Places |
|---|---|---|---|
| Koshi | 137 | 134 | 2,161 |
| Madhesh | 136 | 135 | 1,086 |
| Bagmati | 119 | 115 | 2,965 |
| Gandaki | 85 | 72 | 1,730 |
| Lumbini | 109 | 85 | 4,170 |
| Karnali | 79 | 72 | 3,195 |
| Sudurpashchim | 88 | 86 | 3,807 |

### Coverage by district

| District | Places | Local levels covered |
|---|---|---|
| Taplejung | 531 | 9 / 9 |
| Sankhuwasabha | 309 | 10 / 10 |
| Solukhumbu | 234 | 6 / 8 |
| Okhaldhunga | 32 | 8 / 8 |
| Khotang | 68 | 10 / 10 |
| Bhojpur | 30 | 9 / 9 |
| Dhankuta | 149 | 7 / 7 |
| Terhathum | 118 | 6 / 6 |
| Panchthar | 115 | 8 / 8 |
| Ilam | 82 | 10 / 10 |
| Jhapa | 123 | 15 / 15 |
| Morang | 118 | 16 / 17 |
| Sunsari | 209 | 12 / 12 |
| Udayapur | 43 | 8 / 8 |
| Saptari | 135 | 18 / 18 |
| Siraha | 36 | 17 / 17 |
| Dhanusha | 194 | 17 / 18 |
| Mahottari | 324 | 15 / 15 |
| Sarlahi | 269 | 20 / 20 |
| Rautahat | 39 | 18 / 18 |
| Bara | 57 | 16 / 16 |
| Parsa | 32 | 14 / 14 |
| Dolakha | 110 | 9 / 9 |
| Sindhupalchok | 245 | 12 / 12 |
| Rasuwa | 113 | 5 / 5 |
| Dhading | 292 | 12 / 13 |
| Nuwakot | 214 | 11 / 12 |
| Kathmandu | 397 | 11 / 11 |
| Bhaktapur | 272 | 4 / 4 |
| Lalitpur | 300 | 4 / 6 |
| Kavrepalanchok | 321 | 13 / 13 |
| Ramechhap | 39 | 8 / 8 |
| Sindhuli | 286 | 9 / 9 |
| Makwanpur | 189 | 10 / 10 |
| Chitwan | 187 | 7 / 7 |
| Gorkha | 193 | 11 / 11 |
| Manang | 63 | 2 / 4 |
| Mustang | 94 | 5 / 5 |
| Myagdi | 66 | 6 / 6 |
| Kaski | 805 | 5 / 5 |
| Lamjung | 92 | 7 / 8 |
| Tanahun | 82 | 9 / 10 |
| Nawalpur (Nawalparasi East) | 69 | 7 / 8 |
| Syangja | 130 | 10 / 11 |
| Parbat | 120 | 5 / 7 |
| Baglung | 16 | 5 / 10 |
| Rukum East | 12 | 3 / 3 |
| Rolpa | 1785 | 7 / 10 |
| Pyuthan | 112 | 5 / 9 |
| Gulmi | 129 | 8 / 12 |
| Arghakhanchi | 15 | 4 / 6 |
| Palpa | 54 | 8 / 10 |
| Parasi (Nawalparasi West) | 33 | 6 / 7 |
| Rupandehi | 158 | 10 / 16 |
| Kapilvastu | 163 | 9 / 10 |
| Dang | 1367 | 10 / 10 |
| Banke | 270 | 8 / 8 |
| Bardiya | 72 | 7 / 8 |
| Dolpa | 185 | 8 / 8 |
| Mugu | 179 | 4 / 4 |
| Humla | 273 | 7 / 7 |
| Jumla | 110 | 8 / 8 |
| Kalikot | 162 | 9 / 9 |
| Dailekh | 661 | 10 / 11 |
| Jajarkot | 196 | 5 / 7 |
| Rukum West | 162 | 4 / 6 |
| Salyan | 262 | 9 / 10 |
| Surkhet | 1005 | 8 / 9 |
| Bajura | 384 | 9 / 9 |
| Bajhang | 626 | 12 / 12 |
| Darchula | 569 | 9 / 9 |
| Baitadi | 238 | 10 / 10 |
| Dadeldhura | 168 | 6 / 7 |
| Doti | 416 | 9 / 9 |
| Achham | 727 | 10 / 10 |
| Kailali | 529 | 12 / 13 |
| Kanchanpur | 150 | 9 / 9 |

### Local-level boundary matching (geoBoundaries ADM3 → official codes)

- Boundary shapes: 774 (includes national parks / reserves, which are not local levels)
- Matched to an official code: 733
- Matched by spelling variant inside the same district: 57
- Matched by elimination (renamed local level — the only unmatched code in that district): Lamidanda → Rawa Besi Rural Municipality; Sunkoshi → Limchunbung Rural Municipality; Belhi Chapena → Rajgadh Rural Municipality; Dalome → Lo Ghekar Damodarkunda Rural Municipality; Dhorchaur → Siddha Kumakh Rural Municipality; Pandav Gupha → Jagannath Rural Municipality; Kanda → Saipal Rural Municipality; Bogtan → Bogatan Phudsil Rural Municipality
- Rejected because geometry disagreed with the name: 2
- Official local levels without a usable boundary (their places are assigned to the district only): Mapya Dudhkoshi Rural Municipality (solukhumbu), Thulung Dudhkoshi Rural Municipality (solukhumbu), Budhiganga Rural Municipality (morang), Mukhiyapatti Musaharmiya Rural Municipality (dhanusha), Netrawati Dabjong Rural Municipality (dhading), Myagang Rural Municipality (nuwakot), Mahalaxmi Municipality (lalitpur), Bagmati Rural Municipality (lalitpur), Narpa Bhumi Rural Municipality (manang), Manang Ngisyang Rural Municipality (manang), Baudikali Rural Municipality (nawalpur-(nawalparasi-east)), Kaligandaki Rural Municipality (syangja), Paiyu Rural Municipality (parbat), Pariwartan Rural Municipality (rolpa), Gangadev Rural Municipality (rolpa), Sunil Smriti Rural Municipality (rolpa), Ruruchhetra Rural Municipality (gulmi), Nalgad Municipality (jajarkot), Aathabisakot Municipality (rukum-west), Tribeni Rural Municipality (rukum-west)

## Spot checks

- **Maitidevi** (मैतीदेवी) — neighbourhood, Kathmandu Metropolitan City, Kathmandu; OSM node/1772200593 (27.70512, 85.333557)
- **Damhi** (डाम्ही) — hamlet, Mahottari Rural Municipality, Mahottari; OSM node/3770854517 (26.708854, 85.814687)
- **Marai** (मरई) — hamlet, Mahottari Rural Municipality, Mahottari; OSM node/8501779847 (26.700793, 85.805458)
- **"Damhi Madai"** — no place with that exact spelling exists in the sources used. OSM has the neighbouring hamlets **Damhi** (डाम्ही) and **Marai** (मरई), about 1.3 km apart in Mahottari Rural Municipality, which matches the former *Damhi Marai* area; no combined record was invented. Search matches the word "Damhi", so typing "Damhi Madai" finds it.
- **Lakeside (Pokhara)** — not present as a place in the OSM data used; customers can type it.

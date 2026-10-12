"""
Assign OSM named places (Nepal) to official local levels (EC codes) using
geoBoundaries NPL ADM3 polygons (MoFAGA / Open Data Nepal, CC BY-SA 4.0).

usage: python -I -X utf8 assign_places.py <admin-levels.json> <ADM3.geojson> <places.json> <placeareas.json> <out-localities.json> <out-report.json> [wards-dir]
"""
import json, re, sys, unicodedata
from collections import Counter, defaultdict
from shapely.geometry import shape, Point
from shapely.strtree import STRtree
from shapely.ops import unary_union

admin_p, adm3_p, places_p, areas_p, out_p, report_p = sys.argv[1:7]
wards_dir = sys.argv[7] if len(sys.argv) > 7 else None
admin = json.load(open(admin_p, encoding="utf-8"))
lls = admin["localLevels"]
by_code = {l["code"]: l for l in lls}

LEVEL = re.compile(r"\b(sub[- ]?metropolitan|metropolitan|municipality|rural|city|gaunpalika|gaupalika|nagarpalika|mun|rm|np)\b")
def loose(s):
    t = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    t = LEVEL.sub(" ", t)
    t = re.sub(r"[^a-z]", "", t)
    for a, b in [("chh", "ch"), ("kh", "k"), ("gh", "g"), ("ch", "c"), ("jh", "j"), ("th", "t"), ("dh", "d"), ("ph", "f"), ("bh", "b"), ("sh", "s"),
                 ("w", "b"), ("v", "b"), ("ee", "i"), ("ii", "i"), ("oo", "u"), ("aa", "a"), ("y", "i"), ("z", "j"), ("ou", "o"), ("au", "o")]:
        t = t.replace(a, b)
    t = re.sub(r"(.)\1+", r"\1", t)
    return t

names_of = {}
for l in lls:
    ns = {l["baseName"], l["name"]} | {a for a in l["aliases"] if re.search("[A-Za-z]", a)}
    names_of[l["code"]] = {loose(n) for n in ns}
by_loose = defaultdict(set)
for code, ns in names_of.items():
    for n in ns: by_loose[n].add(code)

# 1. ADM3 polygons -> EC code (geometry-checked, see match_polys.py)
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from match_polys import match_polygons
g = json.load(open(adm3_p, encoding="utf-8"))
feats = [(f["properties"]["shapeName"], shape(f["geometry"]).buffer(0)) for f in g["features"]]
dg = json.load(open(os.path.join(os.path.dirname(adm3_p), "ADM2.geojson"), encoding="utf-8"))
assigned, mlog = match_polygons(feats, lls, by_code, names_of, by_loose, loose, [shape(f["geometry"]).buffer(0) for f in dg["features"]])
print("district shapes labelled", mlog["district_shapes_labelled"])
for k in ("ambiguous_by_geography", "released_duplicate", "spelling", "elimination", "unassigned"):
    print(k, len(mlog[k]), mlog[k])
print("codes without polygon", [by_code[c]["name"] + " (" + by_code[c]["districtId"] + ")" for c in mlog["codes_without_polygon"]])
still = mlog["unassigned"]; missing_codes = mlog["codes_without_polygon"]
print("ADM3 features", len(feats), "assigned", len(assigned))
# Polygons per code (a code may have several pieces)
poly_code = [(geom, assigned[i]) for i, (nm, geom) in enumerate(feats) if i in assigned]
tree = STRtree([p for p, _ in poly_code])

dshapes = mlog["_district_shapes"]
dshape_tree = STRtree([g for g, _ in dshapes]) if dshapes else None
# optional OSM wards: {"Mahankal-06" relation} geometry files
ward_polys = []
if wards_dir:
    import glob, os
    for fp in glob.glob(os.path.join(wards_dir, "prov_*.json")):
        d = json.load(open(fp, encoding="utf-8"))
        for el in d["elements"]:
            t = el.get("tags", {})
            if t.get("admin_level") != "9": continue
            num = t.get("ward") or (re.search(r"(\d+)\s*$", t.get("name", "")) or [None, None])[1]
            if not num: continue
            rings = [[(p["lon"], p["lat"]) for p in m["geometry"]] for m in el.get("members", []) if m.get("type") == "way" and m.get("role") in ("outer", "") and m.get("geometry")]
            try:
                from shapely.ops import polygonize
                poly = unary_union(list(polygonize([__import__("shapely.geometry", fromlist=["LineString"]).LineString(r) for r in rings if len(r) > 1])))
            except Exception:
                continue
            if poly.is_empty: continue
            ward_polys.append((poly, int(num), t.get("name", "")))
    print("OSM ward polygons", len(ward_polys))
wtree = STRtree([p for p, _, _ in ward_polys]) if ward_polys else None

# 2. places
TYPE = {"city": "city", "town": "town", "village": "village", "hamlet": "hamlet", "suburb": "suburb", "quarter": "neighbourhood",
        "neighbourhood": "neighbourhood", "locality": "locality", "isolated_dwelling": "settlement", "city_block": "neighbourhood", "square": "locality"}
DEV = re.compile("[ऀ-ॿ]")
LAT = re.compile("[A-Za-z]")
def place_records():
    for el in json.load(open(places_p, encoding="utf-8"))["elements"]:
        yield el["type"], el["id"], el["lat"], el["lon"], el["tags"]
    for el in json.load(open(areas_p, encoding="utf-8"))["elements"]:
        c = el.get("center")
        if c: yield el["type"], el["id"], c["lat"], c["lon"], el["tags"]

out = []; stats = Counter(); by_type = Counter()
for typ, oid, lat, lon, t in place_records():
    raw = t.get("name", "").strip()
    en = t.get("name:en", "").strip()
    ne = t.get("name:ne", "").strip() or (raw if DEV.search(raw) else "")
    name = en or (raw if LAT.search(raw) else "") or raw
    if not name or len(name) > 120: stats["no_name"] += 1; continue
    aliases = set()
    for k in ("alt_name", "old_name", "official_name", "short_name", "loc_name", "alt_name:en", "name:en", "int_name"):
        for a in t.get(k, "").split(";"):
            a = a.strip()
            if a and a != name and a != ne: aliases.add(a)
    if raw and raw not in (name, ne): aliases.add(raw)
    pt = Point(lon, lat)
    code = None
    for idx in tree.query(pt):
        p, c = poly_code[idx]
        if p.contains(pt): code = c; break
    if code is None:
        # on a boundary / inside a national park polygon: accept the nearest local level within 300 m
        near = tree.nearest(pt)
        if near is not None and poly_code[near][0].distance(pt) < 0.003: code = poly_code[near][1]; stats["snapped"] += 1
    district_only = None
    if code is None:
        for k in dshape_tree.query(pt) if dshape_tree is not None else []:
            if dshapes[k][0].contains(pt): district_only = dshapes[k][1]; break
        if district_only is None: stats["outside_any_district_shape"] += 1; continue
        stats["district_only"] += 1
    ll = by_code[code] if code else {"districtId": district_only, "wardCount": 0}
    ward = None
    if wtree is not None and code:
        for idx in wtree.query(pt):
            wp, num, wname = ward_polys[idx]
            if wp.contains(pt) and num <= ll["wardCount"]:
                ward = num; break
    ptype = TYPE.get(t.get("place", ""), "locality")
    by_type[ptype] += 1
    out.append({"id": f"osm-{typ[0]}{oid}", "name": name, "nameNe": ne or None, "aliases": sorted(aliases)[:10], "type": ptype,
                "districtId": ll["districtId"], "localLevelCode": code, "wardNumber": ward, "lat": round(lat, 6), "lng": round(lon, 6),
                "sourceRef": f"{typ}/{oid}"})
# dedupe same name in same local level within ~300 m (keep the first: nodes come before areas)
seen = {}; final = []
for r in out:
    k = (r["localLevelCode"], loose(r["name"]) or r["name"])
    prev = seen.get(k)
    if prev and abs(prev["lat"] - r["lat"]) < 0.003 and abs(prev["lng"] - r["lng"]) < 0.003:
        stats["duplicate_dropped"] += 1; continue
    seen[k] = r; final.append(r)
final.sort(key=lambda r: (r["districtId"], r["localLevelCode"] or "", r["name"]))
cov_ll = Counter(r["localLevelCode"] for r in final if r["localLevelCode"])
cov_d = Counter(r["districtId"] for r in final)
meta = {"dataset": "osm-nepal-places-2026-10-12", "source": "OpenStreetMap contributors (Overpass API)", "license": "ODbL 1.0 — © OpenStreetMap contributors",
        "generatedAt": "2026-10-12", "count": len(final),
        "localLevelAssignment": "geoBoundaries NPL ADM3 (MoFAGA / Open Data Nepal, CC BY-SA 4.0) point-in-polygon",
        "wardAssignment": "OpenStreetMap admin_level=9 ward boundaries" if ward_polys else "none (ward boundaries unavailable at build time)"}
json.dump({"meta": meta, "localities": final}, open(out_p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
report = {"meta": meta, "adm3": {"features": len(feats), "assigned": len(assigned), "unassignedNames": still, "officialCodesWithoutPolygon": missing_codes, "matchLog": {k: v for k, v in mlog.items() if not k.startswith("_")}},
          "places": dict(stats), "types": dict(by_type), "withWard": sum(1 for r in final if r["wardNumber"]),
          "localLevelsWithLocalities": len(cov_ll), "localLevelsWithout": sorted(set(by_code) - set(cov_ll)),
          "districtsWithLocalities": len(cov_d), "perDistrict": dict(sorted(cov_d.items()))}
json.dump(report, open(report_p, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("localities", len(final), dict(stats), "types", dict(by_type), "LL covered", len(cov_ll), "districts", len(cov_d), "with ward", report["withWard"])
print("unassigned ADM3 names", still[:40])

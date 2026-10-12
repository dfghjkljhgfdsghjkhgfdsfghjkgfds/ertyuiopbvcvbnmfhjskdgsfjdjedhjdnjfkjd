# Polygon → official code matching (imported by assign_places.py)
import difflib, re
from collections import Counter, defaultdict
from shapely.ops import unary_union

PARK = re.compile(r"(national park|wildlife reserve|hunting reserve|watershed|conservation area|development area)", re.I)


def match_polygons(feats, lls, by_code, names_of, by_loose, loose, districts_geo=None):
    """feats: [(name, geom)] → ({feature index: code}, log)"""
    log = defaultdict(list)
    assigned = {}
    exact = set()
    ambig = []
    for i, (nm, _) in enumerate(feats):
        if PARK.search(nm):
            log["park"].append(nm)
            continue
        cands = by_loose.get(loose(nm), set())
        if len(cands) == 1:
            assigned[i] = next(iter(cands))
            exact.add(i)
        elif len(cands) > 1:
            ambig.append((i, sorted(cands)))

    def unions(exclude=()):
        per = defaultdict(list)
        for i, c in assigned.items():
            if i not in exclude:
                per[by_code[c]["districtId"]].append(feats[i][1])
        return {d: unary_union(gs) for d, gs in per.items()}

    def contact(i, du, district):
        """Shared-border proxy: area of the polygon's 500 m ring that falls in the district."""
        u = du.get(district)
        if u is None:
            return 0.0
        g = feats[i][1]
        return g.buffer(0.005).difference(g).intersection(u).area

    # District shapes labelled by majority vote of the exact-name matches inside them
    from shapely.strtree import STRtree
    dgeo = []
    if districts_geo:
        votes = [Counter() for _ in districts_geo]
        dtree = STRtree(districts_geo)
        for i, c in assigned.items():
            pt = feats[i][1].representative_point()
            for k in dtree.query(pt):
                if districts_geo[k].contains(pt):
                    votes[k][by_code[c]["districtId"]] += 1
        for k, v in enumerate(votes):
            if v:
                d, n = v.most_common(1)[0]
                if n >= 0.8 * sum(v.values()):
                    dgeo.append((districts_geo[k], d))
        log["district_shapes_labelled"] = len(dgeo)
    dgt = STRtree([g for g, _ in dgeo]) if dgeo else None

    def geo_district(i):
        if dgt is None:
            return None
        pt = feats[i][1].representative_point()
        for k in dgt.query(pt):
            if dgeo[k][0].contains(pt):
                return dgeo[k][1]
        return None

    def home_district(i, du):
        d = geo_district(i)
        if d:
            return d, None
        scores = {d: contact(i, du, d) for d in du}
        best = max(scores, key=scores.get)
        return best, scores

    # Same name in several districts → the district the polygon borders most
    du = unions()
    for i, cands in ambig:
        gd = geo_district(i)
        inside = [c for c in cands if by_code[c]["districtId"] == gd]
        best = inside[0] if len(inside) == 1 else max(cands, key=lambda c: contact(i, du, by_code[c]["districtId"]))
        assigned[i] = best
        log["ambiguous_by_geography"].append((feats[i][0], by_code[best]["name"], by_code[best]["districtId"]))

    # One code, several polygons → keep the one that fits its district, release the rest
    for _ in range(3):
        groups = defaultdict(list)
        for i, c in assigned.items():
            groups[c].append(i)
        dups = {c: ix for c, ix in groups.items() if len(ix) > 1}
        if not dups:
            break
        for c, ix in dups.items():
            du = unions(exclude=set(ix))
            d = by_code[c]["districtId"]
            inside = [i for i in ix if geo_district(i) == d]
            keep = inside[0] if len(inside) == 1 else max(ix, key=lambda i: contact(i, du, d))
            for i in ix:
                if i != keep:
                    del assigned[i]
                    log["released_duplicate"].append((feats[i][0], by_code[c]["name"]))

    def sim(a, b):
        if not a or not b:
            return 0
        if a.startswith(b) or b.startswith(a):
            return 0.9
        if len(a) >= 5 and len(b) >= 5 and (a in b or b in a):
            return 0.88
        return difflib.SequenceMatcher(None, a, b).ratio()

    # Spelling variants: only inside the polygon's own district
    for _ in range(2):
        du = unions()
        taken = set(assigned.values())
        for i, (nm, _) in enumerate(feats):
            if i in assigned or PARK.search(nm):
                continue
            d, _s = home_district(i, du)
            pool = [l for l in lls if l["districtId"] == d and l["code"] not in taken]
            scored = sorted(((max(sim(loose(nm), n) for n in names_of[l["code"]]), l) for l in pool), key=lambda x: -x[0])
            if geo_district(i) is None:
                continue
            if scored and scored[0][0] >= 0.8 and (len(scored) < 2 or scored[0][0] - scored[1][0] >= 0.08):
                assigned[i] = scored[0][1]["code"]
                taken.add(scored[0][1]["code"])
                log["spelling"].append((nm, scored[0][1]["name"], d, round(scored[0][0], 2)))

    # Renamed local levels: the only official code still without a polygon in that district
    changed = True
    while changed:
        changed = False
        du = unions()
        taken = set(assigned.values())
        free_by_d = defaultdict(list)
        for l in lls:
            if l["code"] not in taken:
                free_by_d[l["districtId"]].append(l)
        open_polys = defaultdict(list)
        for i, (nm, _) in enumerate(feats):
            if i in assigned or PARK.search(nm):
                continue
            d, _s = home_district(i, du)
            open_polys[d].append(i)
        for d, ix in open_polys.items():
            free = free_by_d.get(d, [])
            i = ix[0]
            # only when the district is known from geometry and the polygon's name
            # does not look like some other local level (renames, not mix-ups)
            if len(ix) == 1 and len(free) == 1 and geo_district(i) == d:
                lookalike = any(
                    max(sim(loose(feats[i][0]), n) for n in names_of[l["code"]]) >= 0.75
                    for l in lls
                    if l["code"] != free[0]["code"] and l["districtId"] in {d}
                )
                # another unmatched polygon elsewhere looks like this code (spelling) → not a rename
                rival = any(
                    j != i and j not in assigned and not PARK.search(feats[j][0])
                    and max(sim(loose(feats[j][0]), n) for n in names_of[free[0]["code"]]) >= 0.75
                    for j in range(len(feats))
                )
                if lookalike or rival:
                    log["elimination_skipped"].append((feats[i][0], free[0]["name"], d))
                    continue
                assigned[i] = free[0]["code"]
                log["elimination"].append((feats[i][0], free[0]["name"], d))
                changed = True

    # Final check: keep an assignment only when geometry agrees with the code's district
    for i in list(assigned):
        if i in exact:
            continue
        gd = geo_district(i)
        if gd is not None and gd != by_code[assigned[i]]["districtId"]:
            log["rejected_district_mismatch"].append((feats[i][0], by_code[assigned[i]]["name"], gd))
            del assigned[i]
    log["unassigned"] = [feats[i][0] for i in range(len(feats)) if i not in assigned and not PARK.search(feats[i][0])]
    log["codes_without_polygon"] = sorted(set(by_code) - set(assigned.values()))
    log["_geo_district"] = geo_district
    log["_district_shapes"] = dgeo
    return assigned, log

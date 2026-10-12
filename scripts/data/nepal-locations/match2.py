import json, re, sys, unicodedata, difflib
from collections import defaultdict
W = sys.argv[1]; ec = json.load(open(sys.argv[2], encoding="utf-8"))
L = lambda f: json.load(open(f"{W}/{f}.json", encoding="utf-8"))
men, mnp, den, dnp = L("municipalities_en"), L("municipalities_np"), L("districts_en"), L("districts_np")
SUF = ["उपमहानगरपालिका", "महानगरपालिका", "गाउँपालिका", "गाउपालिका", "नगरपालिका"]
REP = [("ं","न"),("ँ",""),("ः",""),("़",""),("्",""),("ी","ि"),("ू","ु"),("व","ब"),("श","स"),("ष","स"),("ण","न"),("ङ","न"),("ञ","न"),("ऋ","रि"),("ई","इ"),("ऊ","उ"),("ॅ",""),("ै","े"),("ौ","ो")]
def sk(s):
    s = unicodedata.normalize("NFC", s)
    for x in SUF: s = s.replace(x, "")
    for a, b in REP: s = s.replace(a, b)
    return re.sub(r"[^ऀ-ॿ]", "", s)
def ske(s):
    s = s.lower()
    for x in ["gaunpalika","nagarpalika","upamahanagarpalika","mahanagarpalika","rural municipality","municipality","sub-metropolitan","metropolitan","city"]: s = s.replace(x, "")
    s = re.sub(r"[^a-z]", "", s)
    for a, b in [("aa","a"),("ee","i"),("oo","u"),("w","b"),("v","b"),("sh","s"),("ng","n"),("ph","f"),("chh","ch"),("kh","k"),("gh","g"),("th","t"),("dh","d"),("bh","b"),("y","i"),("z","j")]: s = s.replace(a, b)
    return s
ecd = defaultdict(list)
for r in ec["rows"]: ecd[r["dCode"]].append(r)
ecdn = {c: rs[0]["dNp"] for c, rs in ecd.items()}
# district: by skeleton, then best ratio within province
dmap = {}
for d in dnp:
    best = max(ecdn, key=lambda c: (difflib.SequenceMatcher(None, sk(d["name"]), sk(ecdn[c])).ratio(), ))
    dmap[d["id"]] = (best, round(difflib.SequenceMatcher(None, sk(d["name"]), sk(ecdn[best])).ratio(), 2))
den_by = {d["id"]: d["name"] for d in den}
FORCE = {"Nawalpur": 408, "Parasi": 507, "Eastern Rukum": 501, "Western Rukum": 608}
for k, n in den_by.items():
    if n in FORCE: dmap[k] = (FORCE[n], 1.0)
low = [(den_by[k], dnp_n, ecdn[v[0]], v[1]) for k, v, dnp_n in [(d["id"], dmap[d["id"]], d["name"]) for d in dnp] if v[1] < 0.99]
print("district low-confidence:"); [print("  ", x) for x in low]
dup = defaultdict(list)
for k, v in dmap.items(): dup[v[0]].append(k)
print("dup district targets", {k: v for k, v in dup.items() if len(v) > 1})
npn = {m["id"]: m["name"] for m in mnp}
TYPE = {1: "महानगरपालिका", 2: "उपमहानगरपालिका", 3: "नगरपालिका", 4: "गाउँपालिका"}
def ectype(n):
    n = n.replace(" ", "").replace("नगरापालिका", "नगरपालिका").replace("गाउंपालिका", "गाउँपालिका")
    for t in ["उपमहानगरपालिका", "महानगरपालिका", "गाउँपालिका", "नगरपालिका"]:
        if n.endswith(t): return t
res = {}; review = []
bydist = defaultdict(list)
for m in men: bydist[dmap[m["district_id"]][0]].append(m)
def sc(m, r):
    a = difflib.SequenceMatcher(None, sk(npn[m["id"]]), sk(r["llNp"])).ratio()
    b = difflib.SequenceMatcher(None, ske(m["name"]), ske(r["llEn"])).ratio()
    return max(a, b)
for dc, ms in bydist.items():
    pairs = sorted(((sc(m, r), m["id"], r["llCode"]) for m in ms for r in ecd[dc]), reverse=True)
    um, ur = set(), set()
    for v, mid, code in pairs:
        if mid in um or code in ur: continue
        um.add(mid); ur.add(code)
        m = next(x for x in ms if x["id"] == mid); r = next(x for x in ecd[dc] if x["llCode"] == code)
        tok = ectype(r["llNp"]) == TYPE[m["category_id"]]
        res[mid] = (code, v, 0, tok)
        if v < 0.8 or not tok:
            review.append((mid, m["name"], npn[mid], TYPE[m["category_id"]], r["llEn"], r["llNp"], round(v, 2), tok))
    if len(ms) != len(ecd[dc]): print("COUNT MISMATCH district", dc, len(ms), len(ecd[dc]))
for m in []:
    dc = dmap[m["district_id"]][0]
    def score(r):
        a = difflib.SequenceMatcher(None, sk(npn[m["id"]]), sk(r["llNp"])).ratio()
        b = difflib.SequenceMatcher(None, ske(m["name"]), ske(r["llEn"])).ratio()
        return max(a, b), a, b
    cands = sorted(ecd[dc], key=lambda r: -score(r)[0])
    s1 = score(cands[0])[0]; s2 = score(cands[1])[0] if len(cands) > 1 else 0
    typ_ok = ectype(cands[0]["llNp"]) == TYPE[m["category_id"]]
    res[m["id"]] = (cands[0]["llCode"], s1, s2, typ_ok)
    if s1 < 0.85 or s1 - s2 < 0.1 or not typ_ok:
        review.append((m["id"], m["name"], npn[m["id"]], TYPE[m["category_id"]], cands[0]["llEn"], cands[0]["llNp"], round(s1,2), round(s2,2), typ_ok))
tgt = defaultdict(list)
for k, v in res.items(): tgt[v[0]].append(k)
print("dup ll targets", [(k, v) for k, v in tgt.items() if len(v) > 1])
print("ec codes not hit", len([r for r in ec["rows"] if r["llCode"] not in tgt]))
print("review", len(review)); [print("  ", x) for x in review]
json.dump({"dmap": {k: v[0] for k, v in dmap.items()}, "den": den_by, "ll": {str(v[0]): {"src_id": k, "wards": int(next(m for m in men if m["id"]==k)["wards"]), "en": next(m for m in men if m["id"]==k)["name"], "cat": next(m for m in men if m["id"]==k)["category_id"], "score": round(v[1],3)} for k, v in res.items()}},
          open(sys.argv[3], "w", encoding="utf-8"), ensure_ascii=False)

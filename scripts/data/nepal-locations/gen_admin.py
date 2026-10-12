import json, re, sys, difflib
ec = json.load(open(sys.argv[1], encoding="utf-8")); wm = json.load(open(sys.argv[2], encoding="utf-8"))
W = sys.argv[3]; out = sys.argv[4]
mnp = {m["id"]: m["name"] for m in json.load(open(f"{W}/municipalities_np.json", encoding="utf-8"))}
men = {m["id"]: m for m in json.load(open(f"{W}/municipalities_en.json", encoding="utf-8"))}
# Our existing district ids (scripts/db/seed-locations → shared/constants/nepal-locations.ts)
OURS = {
 "koshi": ["Bhojpur","Dhankuta","Ilam","Jhapa","Khotang","Morang","Okhaldhunga","Panchthar","Sankhuwasabha","Solukhumbu","Sunsari","Taplejung","Terhathum","Udayapur"],
 "madhesh": ["Bara","Dhanusha","Mahottari","Parsa","Rautahat","Saptari","Sarlahi","Siraha"],
 "bagmati": ["Bhaktapur","Chitwan","Dhading","Dolakha","Kathmandu","Kavrepalanchok","Lalitpur","Makwanpur","Nuwakot","Ramechhap","Rasuwa","Sindhuli","Sindhupalchok"],
 "gandaki": ["Baglung","Gorkha","Kaski","Lamjung","Manang","Mustang","Myagdi","Nawalpur (Nawalparasi East)","Parbat","Syangja","Tanahun"],
 "lumbini": ["Arghakhanchi","Banke","Bardiya","Dang","Gulmi","Kapilvastu","Palpa","Parasi (Nawalparasi West)","Pyuthan","Rolpa","Rukum East","Rupandehi"],
 "karnali": ["Dailekh","Dolpa","Humla","Jajarkot","Jumla","Kalikot","Mugu","Rukum West","Salyan","Surkhet"],
 "sudurpashchim": ["Achham","Baitadi","Bajhang","Bajura","Dadeldhura","Darchula","Doti","Kailali","Kanchanpur"],
}
PROV_ID = {1:"koshi",2:"madhesh",3:"bagmati",4:"gandaki",5:"lumbini",6:"karnali",7:"sudurpashchim"}
PROV_EN = {1:"Koshi",2:"Madhesh",3:"Bagmati",4:"Gandaki",5:"Lumbini",6:"Karnali",7:"Sudurpashchim"}
toid = lambda n: n.lower().replace(" ", "-")
# MIT district English name (matched to EC code by Nepali name in match2.py) → our district
den = wm["den"]; dmap = wm["dmap"]   # MIT district id → EC code
FIX = {"Pachthar": "Panchthar", "Tehrathum": "Terhathum", "Nawalpur": "Nawalpur (Nawalparasi East)", "Parasi": "Parasi (Nawalparasi West)",
       "Eastern Rukum": "Rukum East", "Western Rukum": "Rukum West", "Sindhupalchowk": "Sindhupalchok", "Kavrepalanchowk": "Kavrepalanchok",
       "Kapilbastu": "Kapilvastu", "Makawanpur": "Makwanpur", "Dhanusa": "Dhanusha", "Tanahu": "Tanahun"}
code2en = {}
for mid, code in dmap.items():
    n = den[str(mid)] if str(mid) in den else den[mid]
    code2en[code] = FIX.get(n, n)
districts = []
for code in sorted({r["dCode"] for r in ec["rows"]}):
    p = code // 100; en = code2en[code]
    names = OURS[PROV_ID[p]]
    if en not in names:
        best = difflib.get_close_matches(en, names, 1, 0.75)
        assert best, (code, en, names); print("district fuzzy", en, "->", best[0]); en = best[0]
    np_ = ec["dists"][str(code)]["name"]
    districts.append({"id": toid(en), "code": str(code), "provinceId": PROV_ID[p], "name": en, "nameNe": np_})
assert len({d["id"] for d in districts}) == 77
TYPE = {"Metropolitan City": "metropolitan", "Sub-Metropolitan City": "sub_metropolitan", "Municipality": "municipality", "Gaunpalika": "rural_municipality"}
LABEL = {"metropolitan": "Metropolitan City", "sub_metropolitan": "Sub-Metropolitan City", "municipality": "Municipality", "rural_municipality": "Rural Municipality"}
RENAMED = {"60706": ["Bheri"], "70905": ["Mahakali"]}  # older names of the same local level (see SOURCES.md)
dist_by_code = {int(d["code"]): d for d in districts}
lls = []
for r in ec["rows"]:
    m = re.match(r"^(.*?)\s+(Sub-Metropolitan City|Metropolitan City|Municipality|Gaunpalika)$", r["llEn"].strip())
    base, t = m.group(1).strip(), TYPE[m.group(2)]
    w = wm["ll"][str(r["llCode"])]
    mit = men[w["src_id"]]["name"]
    aliases = sorted({a for a in [mit, mnp[w["src_id"]]] + RENAMED.get(str(r["llCode"]), []) if a and a != base})
    lls.append({"code": str(r["llCode"]), "districtCode": str(r["dCode"]), "districtId": dist_by_code[r["dCode"]]["id"],
                "name": f"{base} {LABEL[t]}", "baseName": base, "nameNe": r["llNp"].strip(), "type": t,
                "aliases": aliases, "wardCount": w["wards"]})
provinces = [{"id": PROV_ID[i], "code": str(i), "name": PROV_EN[i], "nameNe": ec["provs"][str(i)]} for i in range(1, 8)]
res = {"meta": {"dataset": "nepal-admin-2026-10", "generatedAt": "2026-10-12",
        "sources": {
          "localLevels": {"name": "Election Commission Nepal — Nepal Local Level Code", "url": "https://ec.nsonepal.gov.np/html/admin_code.html", "accessed": "2026-10-12", "records": 753},
          "wardCounts": {"name": "sagautam5/local-states-nepal (MIT)", "url": "https://github.com/sagautam5/local-states-nepal", "accessed": "2026-10-12", "records": 753, "totalWards": sum(l["wardCount"] for l in lls)}}},
       "provinces": provinces, "districts": districts, "localLevels": lls}
json.dump(res, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(provinces), len(districts), len(lls), sum(l["wardCount"] for l in lls))

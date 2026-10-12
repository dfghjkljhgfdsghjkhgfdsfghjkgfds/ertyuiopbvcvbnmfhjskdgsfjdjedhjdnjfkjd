import json, os, sys, time, urllib.request, urllib.parse
base = sys.argv[1]
e = json.load(open(f"{base}/admin_tags.json", encoding="utf-8"))["elements"]
provs = [x["id"] for x in e if x["tags"].get("admin_level") == "4"]
dists = [x["id"] for x in e if x["tags"].get("admin_level") == "6"]
EPS = ["https://overpass.kumi.systems/api/interpreter", "https://overpass-api.de/api/interpreter"]
UA = "LightMart-address-import/1.0 (set your contact URL or email here)"
def get(name, q):
    out = f"{base}/geom/{name}.json"
    if os.path.exists(out): return True
    for attempt in range(6):
        ep = EPS[attempt % 2]
        try:
            req = urllib.request.Request(ep, data=urllib.parse.urlencode({"data": q}).encode(), headers={"User-Agent": UA})
            body = urllib.request.urlopen(req, timeout=1900).read()
            j = json.loads(body)
            if "remark" in j and ("error" in j["remark"].lower() or "timeout" in j["remark"].lower()): raise RuntimeError(j["remark"][:200])
            open(out, "wb").write(body); print("ok", name, len(body), len(j["elements"]), flush=True); return True
        except Exception as ex:
            print("retry", name, attempt, ep, str(ex)[:150], flush=True); time.sleep(20)
    print("FAILED", name, flush=True); return False
# districts (77 polygons) first — small
get("districts", '[out:json][timeout:1800][maxsize:2000000000];area["ISO3166-1"="NP"][admin_level=2]->.np;rel(area.np)[boundary=administrative][admin_level=6];out geom;')
for p in provs:
    get(f"prov_{p}", f'[out:json][timeout:1800][maxsize:2000000000];area({3600000000+p})->.p;rel(area.p)[boundary=administrative][admin_level~"^(7|9)$"];out geom;')
print("done")

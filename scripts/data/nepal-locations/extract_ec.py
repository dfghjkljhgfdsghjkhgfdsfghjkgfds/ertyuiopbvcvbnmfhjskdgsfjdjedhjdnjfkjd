import json, re, sys
src = open(sys.argv[1], encoding="utf-8").read()
def grab(name):
    m = re.search(r"const %s=(\{.*?\}|\[.*?\]);\n" % name, src, re.S)
    return json.loads(m.group(1))
rows = grab("ROWS"); dists = grab("DISTS"); provs = grab("PROVS")
print(len(rows), len(dists), len(provs))
print(rows[0]); print(rows[-1])
from collections import Counter
print(Counter(r["pCode"] for r in rows))
print("keys", Counter(tuple(sorted(r)) for r in rows))
json.dump({"rows": rows, "dists": dists, "provs": provs}, open(sys.argv[2], "w", encoding="utf-8"), ensure_ascii=False)

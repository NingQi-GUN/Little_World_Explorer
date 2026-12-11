import time
import csv
from pathlib import Path
import requests

API = "http://127.0.0.1:5000/api/recognize"
CAT = "\u5c0f\u732b"      # "小猫"
files = sorted(Path("eval/images").glob("*.jpg"))
labels = {r["filename"]: r["type"] for r in csv.DictReader(open("eval/labels.csv", encoding="utf-8"))}

res = []
t0 = time.time()
for f in files:
    with open(f, "rb") as fp:
        r = requests.post(API, files={"image": (f.name, fp, "image/jpeg")})
    d = r.json()
    kind = labels.get(f.name, "?")
    if kind == "图像类":
        print(f.name, "-> ART(跳过)")
        continue
    # 判据改成"画面里有没有小猫"，而不是"最高分的那个是谁"
    seen = {o.get("label") for o in (d.get("objects") or [])}
    hit = CAT in seen
    top = d.get("detectedLabel", "?")
    res.append((kind, hit))
    print(f.name, "->", top, "有猫" if hit else "无猫", kind)

pos = [h for k, h in res if k == "正样本"]
neg = [h for k, h in res if k == "负样本"]
print("正样本", sum(pos), "/", len(pos), "负样本误认", sum(neg), "/", len(neg))
print("avg", round((time.time() - t0) / max(len(res), 1), 2), "s/img")

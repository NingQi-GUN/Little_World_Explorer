import time
import csv
from pathlib import Path
import requests

API = "http://127.0.0.1:5000/api/recognize"
CAT = "\u5c0f\u732b"      # "小猫"，用 unicode 写法避免中文编码问题
files = sorted(Path("eval/images").glob("*.jpg"))
labels = {r["filename"]: r["type"] for r in csv.DictReader(open("eval/labels.csv", encoding="utf-8"))}

res = []
t0 = time.time()
for f in files:
    with open(f, "rb") as fp:
        r = requests.post(API, files={"image": (f.name, fp, "image/jpeg")})
    d = r.json()
    kind = labels.get(f.name, "?")
    label = d.get("detectedLabel", "?")
    if kind == "图像类":
        print(f.name, "->", label, "ART(跳过)")
        continue
    res.append((kind, label))
    print(f.name, "->", label, kind)

pos = [l for k, l in res if k == "正样本"]
neg = [l for k, l in res if k == "负样本"]
print("正样本", pos.count(CAT), "/", len(pos), "负样本误认", neg.count(CAT), "/", len(neg))
print("avg", round((time.time() - t0) / max(len(res), 1), 2), "s/img")

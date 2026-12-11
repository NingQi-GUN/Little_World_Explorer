# -*- coding: utf-8 -*-
"""扫描"认怂阈值"：用 73 张带标签样本，看不同阈值下
   - 正样本通过率（越大越好：别把真猫挡掉）
   - 负样本误认率（越小越好：别把玩偶当猫）
产物：eval/conf_scan.csv（每张图的 cat 最高置信度）

跑法（必须在 D:\\chuanzhibei 下）：
    python eval\\conf_scan.py
"""
import csv
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

import app_v2

IMG = ROOT / "eval" / "images"
LAB = ROOT / "eval" / "labels.csv"
OUT = Path(__file__).with_name("conf_scan.csv")

types = {}
with open(LAB, encoding="utf-8") as fp:
    for r in csv.DictReader(fp):
        types[r["filename"]] = r["type"]

rows = []
for f in sorted(IMG.glob("*.jpg")):
    kind = types.get(f.name, "?")
    if kind == "图像类":
        continue
    res = app_v2.model(str(f), conf=0.15)
    conf = 0.0
    for box in res[0].boxes:
        if app_v2.model.names[int(box.cls)] == "cat":
            conf = max(conf, float(box.conf))
    rows.append({"filename": f.name, "type": kind, "cat_conf": round(conf, 3)})

with open(OUT, "w", newline="", encoding="utf-8") as fp:
    w = csv.DictWriter(fp, fieldnames=["filename", "type", "cat_conf"])
    w.writeheader()
    w.writerows(rows)

pos = [r["cat_conf"] for r in rows if r["type"] == "正样本"]
neg = [r["cat_conf"] for r in rows if r["type"] == "负样本"]
print("样本：正 %d 张，负 %d 张" % (len(pos), len(neg)))
print("正样本 conf 最高/中位/最低：%.3f / %.3f / %.3f" % (max(pos), sorted(pos)[len(pos) // 2], min(pos)))
print("负样本 conf 最高/中位：%.3f / %.3f" % (max(neg), sorted(neg)[len(neg) // 2]))
print()
print("阈值 | 正样本通过(别漏) | 负样本误认(别错)")
print("-" * 46)
for t in (0.3, 0.4, 0.5, 0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9):
    pp = sum(1 for c in pos if c >= t) / max(len(pos), 1)
    nn = sum(1 for c in neg if c >= t) / max(len(neg), 1)
    print("%.2f | %5.1f%% (%d/%d) | %5.1f%% (%d/%d)" % (t, pp * 100, sum(1 for c in pos if c >= t), len(pos), nn * 100, sum(1 for c in neg if c >= t), len(neg)))
print()
print("负样本里最像猫的 5 张（阈值再低就会误报）：")
for r in sorted((r for r in rows if r["type"] == "负样本"), key=lambda x: -x["cat_conf"])[:5]:
    print("   %-12s %.3f" % (r["filename"], r["cat_conf"]))
print("已写入", OUT)

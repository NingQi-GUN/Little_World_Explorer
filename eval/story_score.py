# -*- coding: utf-8 -*-
"""统计人工评分：算出故事合格率（score >= 3 算合格）

跑法：python eval\\story_score.py
"""
import csv
from pathlib import Path

CSV = Path(__file__).with_name("story_rating.csv")

rows = list(csv.DictReader(open(CSV, encoding="utf-8-sig")))
scored = [r for r in rows if (r.get("score") or "").strip()]

print("总条数：%d，已评分：%d" % (len(rows), len(scored)))
if not scored:
    print("还没填分。打开 eval\\story_rating.csv，把 score 一列填成 1/3/5。")
    raise SystemExit(0)

ok = sum(1 for r in scored if int(r["score"]) >= 3)
print("合格（>=3 分）：%d 条" % ok)
print("合格率：%.1f%%" % (ok / len(scored) * 100))
bad = [r for r in scored if int(r["score"]) < 3]
if bad:
    print("\n不合格的条目（回头要改的）：")
    for r in bad:
        print("  %s %s | 分=%s | %s" % (r["id"], r["question"], r["score"], r["title"]))

# -*- coding: utf-8 -*-
"""统计人工评分：故事合格率

评分口径（写文档时要带上）：
    5 = 事实都能在标出的出处卡片里找到，适合 4-8 岁
    4 = 基本没问题，但漏了关键细节 / 表达有小瑕疵
    3 = 内容不算错，但**没回答到用户的问题**（算不合格）
    1 = 编造 / 答非所问严重
    合格线：score >= 4

跑法：python eval\\story_score.py
"""
import csv
from pathlib import Path

CSV = Path(__file__).with_name("story_rating.csv")

rows = list(csv.DictReader(open(CSV, encoding="utf-8-sig")))
scored = [r for r in rows if (r.get("score") or "").strip()]

print("总条数：%d，已评分：%d" % (len(rows), len(scored)))
if not scored:
    print("还没填分。打开 eval\\story_rating.csv，把 score 一列填成 1-5。")
    raise SystemExit(0)

vals = [int(r["score"]) for r in scored]
ok = [v for v in vals if v >= 4]
print("平均分：%.2f / 5" % (sum(vals) / len(vals)))
print("合格（>=4 分）：%d 条" % len(ok))
print("合格率：%.1f%%" % (len(ok) / len(vals) * 100))
print("分布：5 分 %d 条，4 分 %d 条，3 分及以下 %d 条" % (
    sum(1 for v in vals if v == 5), sum(1 for v in vals if v == 4), sum(1 for v in vals if v <= 3)))

bad = [r for r in scored if int(r["score"]) < 4]
if bad:
    print("\n未达标的条目（回头要改的）：")
    for r in bad:
        print("  %s %s | 分=%s | %s" % (r["id"], r["question"], r["score"], r["title"]))

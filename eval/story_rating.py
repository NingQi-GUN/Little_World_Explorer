# -*- coding: utf-8 -*-
"""T14：生成 30 条故事，产出人工评分表（合格率要用）

跑法（必须在 D:\\chuanzhibei 下）：
    python eval\\story_rating.py
产物：eval/story_rating.csv（最后一列 score 空着，等你填 1-5）

评分标准（简单点，别给自己加活）：
    5 = 完全依据资料、适合 4-8 岁、读着舒服
    3 = 基本可以，但有点空话/有点啰嗦
    1 = 明显编造、答非所问、或资料没提到的内容
合格线：score >= 3 算合格
"""
import csv
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

import app_v2

KB = json.loads((ROOT / "kb" / "facts.json").read_text(encoding="utf-8"))
OUT = Path(__file__).with_name("story_rating.csv")

rows = []
for c in KB:
    q = "猫的" + c["topic"] + "是怎么回事"
    story = app_v2.get_glm_story("小猫", "动物", question=q)
    rows.append({
        "id": c["id"],
        "question": q,
        "title": story.get("title", ""),
        "story": "".join(story.get("paragraphs", []))[:120],
        "sources": ",".join(s["id"] for s in (story.get("sources") or [])),
        "score": "",
    })
    print("%s %-10s %s | 出处=%s" % (c["id"], c["topic"], story.get("title", "")[:14], rows[-1]["sources"]))

with open(OUT, "w", newline="", encoding="utf-8-sig") as fp:
    w = csv.DictWriter(fp, fieldnames=["id", "question", "title", "story", "sources", "score"])
    w.writeheader()
    w.writerows(rows)

print()
print("已写入", OUT, "共", len(rows), "条")
print("用记事本或 Excel 打开，把 score 一列填成 1/3/5（>=3 算合格），然后跑：")
print("    python eval\\story_score.py")

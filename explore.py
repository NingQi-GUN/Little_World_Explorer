# -*- coding: utf-8 -*-
"""T09：探索流程五步骨架（先只打印结果，不接前端）

跑法（必须在 D:\\chuanzhibei 下）：
    python explore.py eval\\images\\cat_001.jpg
    python explore.py eval\\images\\neg_001.jpg
    python explore.py eval\\images\\cat_001.jpg 猫几岁了

五步 + 两个决策点（见手册 4.4）：
  ① 拍照  ② 识别 ├─ conf≥0.6 继续 └─ <0.6 【决策A】请孩子再拍
  ③ 检索  ├─ ≥1 条 继续   └─ 0 条 【决策B】承认不知道
  ④ 讲故事（带出处）  ⑤ 调用工具
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import app_v2
from rag import search

CONF_FLOOR = 0.15   # 低阈值，只为把"真实置信度"取出来
CONF_GATE = 0.6     # T11 的认怂线


def explore(image_path, question=None):
    print("=" * 62)
    print("① 拍照：", image_path)
    print("   问题：", question or "（没问问题，只想听听它是什么）")

    if not Path(image_path).exists():
        print("   文件不存在，结束")
        return

    results = app_v2.model(image_path, conf=CONF_FLOOR)
    cat_conf = 0.0
    for box in results[0].boxes:
        if app_v2.model.names[int(box.cls)] == "cat":
            cat_conf = max(cat_conf, float(box.conf))

    print("② 识别：cat 最高置信度 %.3f" % cat_conf)
    if cat_conf < CONF_GATE:
        print("   【决策A】看不清 → 请孩子再拍一张（不猜、不编）")
        print("   本路径结束，不生成故事")
        return

    cards = search(question or "小猫 猫 特点")
    print("③ 检索：命中 %d 条 %s" % (len(cards), [c["id"] for c in cards] or "-"))
    if not cards:
        print("   【决策B】查不到 → 承认不知道，并记入待查清单")
        print("   本路径结束，不生成故事")
        return

    story = app_v2.get_glm_story("小猫", "动物", question=question)
    print("④ 讲故事：", story.get("title"))
    print("   正文：", "".join(story.get("paragraphs", []))[:60], "...")
    print("   出处：", [s["id"] for s in (story.get("sources") or [])] or "-")
    print("⑤ 工具：该调 add_to_dex(小猫) 点亮图鉴；该调 make_report(本次探索)")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("用法：python explore.py <图片路径> [问题]")
        sys.exit(0)
    explore(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)

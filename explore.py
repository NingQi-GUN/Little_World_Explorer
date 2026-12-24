# -*- coding: utf-8 -*-
"""探索流程五步（T09 骨架 + T10 接口共用）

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
SURE = 0.80         # 与 app_v2 一致：≥0.80 肯定语气并点亮
GUESS = 0.40        # 0.40–0.80 用"我猜"，不点亮；<0.40 认怂


def max_cat_conf(image_path):
    """640 + 1280 双尺度各跑一遍，取 cat 置信度最大值（12.24：修复猫被认成狗）。"""
    conf = 0.0
    for kw in ({}, {"imgsz": 1280}):
        results = app_v2.model(str(image_path), conf=CONF_FLOOR, **kw)
        for box in results[0].boxes:
            if app_v2.model.names[int(box.cls)] == "cat":
                conf = max(conf, float(box.conf))
    return round(conf, 3)


def explore_steps(image_path, question=None):
    """返回结构化结果，供 CLI 打印或 /api/explore 返回 JSON。"""
    steps = []
    steps.append("① 拍照：" + str(image_path))
    steps.append("   问题：" + (question or "（没问问题，只想听听它是什么）"))

    if not Path(image_path).exists():
        steps.append("   文件不存在，结束")
        return {"steps": steps, "decision": "ERROR", "conf": 0.0, "cards": [], "story": None}

    conf = max_cat_conf(image_path)
    tier = "sure" if conf >= SURE else ("guess" if conf >= GUESS else "unsure")
    steps.append("② 识别：cat 最高置信度 %.3f（%s）" % (conf, tier))
    if tier == "unsure":
        steps.append("   【决策A】看不清 → 请孩子再拍一张（不猜、不编）")
        return {"steps": steps, "decision": "A", "conf": conf, "tier": tier, "cards": [], "story": None}

    cards = search(question or "小猫 动物")  # 与 get_glm_story 的检索词一致：命中里必然含实际出处
    steps.append("③ 检索：命中 %d 条 %s" % (len(cards), [c["id"] for c in cards] or "-"))
    if not cards:
        steps.append("   【决策B】查不到 → 承认不知道，并记入待查清单")
        return {"steps": steps, "decision": "B", "conf": conf, "cards": [], "story": None}

    story = app_v2.get_glm_story("小猫", "动物", question=question)
    guess_prefix = "（我猜）" if tier == "guess" else ""
    steps.append("④ 讲故事：" + guess_prefix + str(story.get("title")))
    steps.append("   正文：" + "".join(story.get("paragraphs", []))[:60] + "...")
    steps.append("   出处：" + str([s["id"] for s in (story.get("sources") or [])] or "-"))
    import json as _json

    import tools
    calls = tools.decide("小猫", story, story.get("sources"), question, allow_dex=(tier == "sure"))
    for c in calls:
        brief = c.get("result", c.get("error"))
        steps.append("⑤ 工具：" + str(c.get("name")) + " -> " + _json.dumps(brief, ensure_ascii=False)[:90])
    return {"steps": steps, "decision": "NONE", "conf": conf, "tier": tier,
            "cards": [c["id"] for c in cards], "story": story, "toolCalls": calls}


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("用法：python explore.py <图片路径> [问题]")
        sys.exit(0)
    out = explore_steps(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
    print("=" * 62)
    for line in out["steps"]:
        print(line)
    print("=" * 62)
    print("决策：", out["decision"], " 置信度：", out["conf"])

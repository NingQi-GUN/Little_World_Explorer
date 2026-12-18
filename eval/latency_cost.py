# -*- coding: utf-8 -*-
"""T15：测端到端延迟 + 算单次成本（四个数字里的"延迟""成本"）

跑法（必须在 D:\\chuanzhibei 下）：
    python eval\\latency_cost.py
"""
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

import app_v2
from rag import search

IMAGES = ["cat_001.jpg", "cat_010.jpg", "cat_020.jpg", "cat_030.jpg", "cat_045.jpg"]
QUESTION = "猫 怕水"

yolo_ms, rag_ms, llm_ms, total_ms = [], [], [], []
usages = []

for name in IMAGES:
    p = ROOT / "eval" / "images" / name
    t0 = time.perf_counter()
    app_v2.model(str(p), conf=0.15)
    t1 = time.perf_counter()
    search(QUESTION)
    t2 = time.perf_counter()
    app_v2.LAST_USAGE.clear()
    app_v2.get_glm_story("小猫", "动物", question=QUESTION)
    t3 = time.perf_counter()
    yolo_ms.append((t1 - t0) * 1000)
    rag_ms.append((t2 - t1) * 1000)
    llm_ms.append((t3 - t2) * 1000)
    total_ms.append((t3 - t0) * 1000)
    usages.append(dict(app_v2.LAST_USAGE))
    print("%-12s 识别 %5.0f ms | 检索 %5.1f ms | 故事 %6.0f ms | 合计 %6.0f ms"
          % (name, yolo_ms[-1], rag_ms[-1], llm_ms[-1], total_ms[-1]))

avg = lambda xs: sum(xs) / len(xs)
print()
print("平均：识别 %.0f ms | 检索 %.1f ms | 故事 %.0f ms | 端到端 %.0f ms"
      % (avg(yolo_ms), avg(rag_ms), avg(llm_ms), avg(total_ms)))
print("端到端最慢一次：%.0f ms，最快一次：%.0f ms" % (max(total_ms), min(total_ms)))

pt = [u.get("prompt_tokens", 0) for u in usages]
ct = [u.get("completion_tokens", 0) for u in usages]
tt = [u.get("total_tokens", 0) for u in usages]
print()
print("GLM token 用量（%d 次）：prompt 平均 %.0f，completion 平均 %.0f，total 平均 %.0f"
      % (len(usages), avg(pt), avg(ct), avg(tt)))
print("单次成本：glm-4-flash 免费额度内 = 0 元/次（按 token 计：约 %.0f tokens/次）" % avg(tt))
print("若换付费模型（按 0.5 元/百万 tokens 粗估）：约 %.4f 元/次" % (avg(tt) / 1_000_000 * 0.5))

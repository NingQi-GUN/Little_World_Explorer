# -*- coding: utf-8 -*-
"""T07：测 10 条，数"说不知道"的次数，并检查故事有没有用上卡片内容。

跑法（必须在 D:\\chuanzhibei 下）：
    python eval\\test_story.py
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import app_v2
from rag import search

# (问句, 是否在知识库覆盖范围内)
CASES = [
    ("猫 怕水", True),
    ("猫 为什么呼噜", True),
    ("猫 不能吃什么", True),
    ("猫 一天睡多久", True),
    ("英短 是什么猫", True),
    ("猫 的胡须能剪吗", True),
    ("狗 为什么叫", False),
    ("恐龙 为什么灭绝", False),
    ("火箭 怎么飞", False),
    ("猫 会不会开冰箱", False),
]

unknown = 0
grounded = 0
rows = []

for q, in_scope in CASES:
    cards = search(q)
    story = app_v2.get_glm_story("小猫", "动物", question=q)
    title = story.get("title", "")
    text = title + " " + "".join(story.get("paragraphs", [])) + " " + "".join(story.get("funFacts", []))
    said_unknown = (title.strip() == "我还不知道") or not story.get("sources")
    if said_unknown:
        unknown += 1
    # 有没有用上卡片关键词（粗略地看"是否照资料讲"）
    kws = []
    for c in cards[:2]:
        kws += c["keywords"]
    used = any(k in text for k in kws) if cards else False
    if cards and used:
        grounded += 1
    rows.append((q, in_scope, [c["id"] for c in cards], title, said_unknown, used))

print("=" * 78)
for q, in_scope, ids, title, said_unknown, used in rows:
    flag = "不知道" if said_unknown else ("有出处/用到资料" if used else "有出处但没用到资料")
    print("%-14s 库内=%-5s 检索=%-14s 标题=%-10s %s" % (q, in_scope, ",".join(ids) or "-", title[:10], flag))
print("=" * 78)
print("说不知道：%d / %d" % (unknown, len(CASES)))
print("有检索且有出处：%d / %d" % (grounded, len(CASES)))
print("T07 验收线：说不知道 >= 3 且 库外问题不硬编")

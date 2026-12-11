# -*- coding: utf-8 -*-
"""T08：有/无 RAG 对比实验（A=不给资料，旧做法；B=给资料，现在的做法）

跑法（必须在 D:\\chuanzhibei 下）：
    python eval\\rag_ab.py
产物：eval/rag_ab.json（两边完整答案），供人工判"编造几条"
"""
import json
import os
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import requests

import app_v2
from rag import search

OUT = Path(__file__).with_name("rag_ab.json")
API = "https://open.bigmodel.cn/api/paas/v4/chat/completions"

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


def ask_plain(q):
    """A 组：不给任何资料，直接问（这就是"旧做法"）"""
    key = os.getenv("GLM_API_KEY")
    if not key or key == "先空着":
        return {"title": "(无 API Key)", "paragraphs": []}
    prompt = (
        "你是温柔亲切的少儿自然科普向导。小朋友问：【" + q + "】\n"
        "请用 4-8 岁小朋友能懂的话回答，先给一句简短标题，再讲两段。\n"
        "严格只输出JSON：{\"title\":\"不超过12字\",\"paragraphs\":[\"第一段\",\"第二段\"]}"
    )
    r = requests.post(API, headers={"Authorization": "Bearer " + key},
                      json={"model": "glm-4-flash", "messages": [{"role": "user", "content": prompt}],
                            "temperature": 0.8}, timeout=20)
    r.raise_for_status()
    c = r.text and r.json()["choices"][0]["message"]["content"].strip()
    c = re.sub(r"^```(?:json)?\s*", "", c)
    c = re.sub(r"\s*```$", "", c)
    try:
        d = json.loads(c)
    except Exception:
        return {"title": "(解析失败)", "paragraphs": [c]}
    return {"title": d.get("title", ""), "paragraphs": d.get("paragraphs", [])}


rows = []
for q, in_scope in CASES:
    a = ask_plain(q)
    b = app_v2.get_glm_story("小猫", "动物", question=q)
    rows.append({
        "q": q, "in_scope": in_scope,
        "A_title": a.get("title", ""), "A_text": "".join(a.get("paragraphs", [])),
        "B_title": b.get("title", ""), "B_text": "".join(b.get("paragraphs", [])),
        "B_unknown": b.get("title", "").strip() == "我还不知道",
        "B_sources": [s["id"] for s in (b.get("sources") or [])],
        "cards": [c["id"] for c in search(q)],
    })

OUT.write_text(json.dumps(rows, ensure_ascii=False, indent=1), encoding="utf-8")

print("=" * 90)
for r in rows:
    print("A|%s|%s|%s" % (r["q"], r["A_title"], r["A_text"]))
    print("B|%s|%s|src=%s|%s" % (r["q"], r["B_title"], ",".join(r["B_sources"]) or "-", r["B_text"]))
    print("-" * 90)
print("B 说不知道：%d / %d" % (sum(r["B_unknown"] for r in rows), len(rows)))
print("已写入", OUT)

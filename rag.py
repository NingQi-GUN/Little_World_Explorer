# -*- coding: utf-8 -*-
"""极简检索（RAG 的 R）：关键词 + 二字组合重合打分，返回最相关的 1~3 张知识卡。

设计取舍：宁少勿滥。检索不到就返回空，让上层老实说"不知道"，
这比硬塞 3 张不相关的卡片更符合产品主张（答案有出处，不知道就说不知道）。
"""
import json
from pathlib import Path

KB = Path(__file__).parent / "kb" / "facts.json"
CARDS = json.loads(KB.read_text(encoding="utf-8"))


def _bigrams(s):
    return {s[i:i + 2] for i in range(len(s) - 1)}


def search(query, k=3):
    q = (query or "").lower()
    qb = _bigrams(q)
    scored = []
    for c in CARDS:
        hay = " ".join([c["topic"], c["fact"], c["kid"], " ".join(c["keywords"])]).lower()
        score = 0.0
        for kw in c["keywords"]:
            kw = kw.lower()
            if kw in q:
                score += 3 if len(kw) >= 2 else 0.3
        score += 1.5 * len(qb & _bigrams(hay))
        if score >= 1.5:
            scored.append((round(score, 1), c))
    scored.sort(key=lambda x: -x[0])
    return [c for _, c in scored[:k]]


if __name__ == "__main__":
    for q in ["猫 怕水", "猫为什么呼噜", "猫不能吃什么", "猫一天睡多久", "英短是什么猫", "狗为什么叫"]:
        hits = search(q)
        print("Q:", q, "->", len(hits), "条")
        for c in hits:
            print("   ", c["id"], c["topic"], "|", c["fact"][:32], "|", c["source"])
        print()

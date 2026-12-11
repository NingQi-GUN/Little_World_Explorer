# -*- coding: utf-8 -*-
"""三个工具 + 调度器（这是"工具调用"那 4 分的落地点）

关键区别（手册 4.4）：
  不是"代码里写死调哪个函数"，而是**模型输出结构化调用意图**（JSON），
  再由这里的 dispatch() 去执行。
"""
import datetime
import json
import os
import re
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent
DEX = ROOT / "dex.json"
REPORTS = ROOT / "reports"
API = "https://open.bigmodel.cn/api/paas/v4/chat/completions"

TOOL_SPECS = [
    {"name": "search_kb", "desc": "查知识库。参数 query（关键词）", "args": {"query": "猫 怕水"}},
    {"name": "add_to_dex", "desc": "点亮图鉴。参数 label（如 小猫）", "args": {"label": "小猫"}},
    {"name": "make_report", "desc": "生成本次探索报告。参数 label", "args": {"label": "小猫"}},
]


def search_kb(query="猫"):
    from rag import search
    cards = search(query)
    return {"count": len(cards), "ids": [c["id"] for c in cards],
            "facts": [c["fact"] for c in cards]}


def add_to_dex(label="小猫"):
    data = json.loads(DEX.read_text(encoding="utf-8")) if DEX.exists() else {}
    rec = data.get(label, {"count": 0})
    rec["count"] = rec.get("count", 0) + 1
    rec["last"] = datetime.datetime.now().strftime("%Y-%m-%d %H:%M")
    data[label] = rec
    DEX.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    return {"label": label, "count": rec["count"], "last": rec["last"]}


def make_report(label="小猫", story=None, sources=None):
    REPORTS.mkdir(exist_ok=True)
    ts = datetime.datetime.now().strftime("%Y%m%d-%H%M%S")
    p = REPORTS / ("explore-" + ts + ".md")
    lines = ["# 探索报告：" + label, "", "时间：" + datetime.datetime.now().strftime("%Y-%m-%d %H:%M"), ""]
    if story:
        lines += ["## 故事", "", str(story.get("title", "")), "", "".join(story.get("paragraphs", [])), ""]
    if sources:
        lines += ["## 出处", ""] + ["- " + str(s.get("id")) + " " + str(s.get("topic")) for s in sources] + [""]
    p.write_text("\n".join(lines), encoding="utf-8")
    return {"path": str(p), "bytes": p.stat().st_size}


def dispatch(name, args=None):
    args = args or {}
    if name == "search_kb":
        return search_kb(args.get("query", "猫"))
    if name == "add_to_dex":
        return add_to_dex(args.get("label", "小猫"))
    if name == "make_report":
        return make_report(args.get("label", "小猫"), args.get("story"), args.get("sources"))
    return {"error": "未知工具：" + str(name)}


def decide(label="小猫", story=None, sources=None, question=None, allow_dex=True):
    """让模型自己决定调哪个工具；失败就退回默认（点亮 + 报告）。"""
    key = os.getenv("GLM_API_KEY")
    plan = None
    if key and key != "先空着":
        spec = "\n".join("- " + t["name"] + "：" + t["desc"] for t in TOOL_SPECS)
        prompt = (
            "你是探索助手，刚刚完成一次探索：目标【" + label + "】，问题【" + (question or "无") + "】。\n"
            "可用工具：\n" + spec + "\n"
            '只能输出 JSON：{"tools":[{"name":"工具名","args":{...}}]}，可以调 1-3 个。'
        )
        try:
            r = None
            last = None
            for _ in range(2):
                try:
                    r = requests.post(API, headers={"Authorization": "Bearer " + key},
                                      json={"model": "glm-4-flash",
                                            "messages": [{"role": "user", "content": prompt}],
                                            "temperature": 0.3}, timeout=15)
                    r.raise_for_status()
                    break
                except Exception as e:
                    last = e
                    r = None
            if r is None:
                raise last
            c = r.text and r.json()["choices"][0]["message"]["content"].strip()
            c = re.sub(r"^```(?:json)?\s*", "", c)
            c = re.sub(r"\s*```$", "", c)
            plan = json.loads(c).get("tools", [])
        except Exception:
            plan = None
    if not plan:
        plan = [{"name": "add_to_dex", "args": {"label": label}},
                {"name": "make_report", "args": {"label": label, "story": story, "sources": sources}}]
    if not allow_dex:
        plan = [c for c in plan if (c or {}).get("name") != "add_to_dex"]
        if not plan:
            plan = [{"name": "make_report", "args": {"label": label}}]

    results = []
    for call in plan[:3]:
        name = (call or {}).get("name")
        args = (call or {}).get("args") or {}
        if name == "make_report":
            args.setdefault("label", label)
            args.setdefault("story", story)
            args.setdefault("sources", sources)
        try:
            results.append({"name": name, "args": args, "result": dispatch(name, args)})
        except Exception as e:
            results.append({"name": name, "args": args, "error": str(e)})
    return results

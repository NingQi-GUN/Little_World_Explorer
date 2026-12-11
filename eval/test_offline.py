# -*- coding: utf-8 -*-
"""T12：断网测试——把网络全掐掉，看系统会不会崩、会不会给出友好兜底。

跑法（必须在 D:\\chuanzhibei 下）：
    python eval\\test_offline.py
预期：两段输出都是"兜底"，进程不抛异常、退出码 0。
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import requests

import app_v2
import tools


def boom(*a, **k):
    raise requests.exceptions.ConnectionError("simulated offline")


# 断网：把 requests.post 换成"必定失败"
app_v2.requests.post = boom
tools.requests.post = boom

# 工具不落盘（避免测试产生垃圾文件），只验证"决策链没崩"
tools.dispatch = lambda name, args=None: {"stub": name}

print("=" * 60)
print("[1] 断网时讲故事：")
story = app_v2.get_glm_story("小猫", "动物")
print("    title:", story.get("title"))
print("    first:", (story.get("paragraphs") or [""])[0][:50])
print("    sources:", len(story.get("sources") or []))
assert story.get("title"), "断网后必须仍有兜底标题"
assert story.get("paragraphs"), "断网后必须仍有兜底正文"

print("[2] 断网时工具决策：")
calls = tools.decide("小猫", story, story.get("sources"), None, allow_dex=False)
print("    tools:", [c.get("name") for c in calls])
print("    errors:", [c.get("error") for c in calls])
assert calls, "断网后必须仍返回默认工具组合"

print("=" * 60)
print("PASS：断网不崩，两条路径都退到兜底")

# -*- coding: utf-8 -*-
"""把一张图发给本地服务，打印成"人话"（标题 / 正文 / 出处）

跑法（先启动 Flask，再跑）：
    python eval\\smoke_recognize.py
"""
import requests

IMG = "eval/images/cat_001.jpg"
URL = "http://127.0.0.1:5000/api/recognize"

with open(IMG, "rb") as fp:
    r = requests.post(URL, files={"image": ("cat_001.jpg", fp, "image/jpeg")}, data={"targetName": "小猫"})

d = r.json()
print("=" * 60)
print("识别结果：", d.get("detectedLabel"), "| 置信度", d.get("confidence"),
      "| 等级", d.get("tier"), "| matched", d.get("matched"))
story = d.get("story") or {}
print("标题：", story.get("title"))
for p in story.get("paragraphs", []):
    print("  " + p)
for f in story.get("funFacts", []):
    print("  ★ " + f)
print("出处：")
for s in d.get("sources", []):
    print("  -", s.get("id"), s.get("topic"), "|", s.get("source"))
print("=" * 60)

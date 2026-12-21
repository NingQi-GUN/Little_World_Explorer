# -*- coding: utf-8 -*-
"""把「只做猫」新前端 cat.html 同步进安卓 assets（注入 native-bridge.js）。
用法：python tools/sync_web_assets.py [源 cat.html 路径]
说明：2026-12-22 起安卓壳加载新前端；旧的 index.html 保留在仓库根目录作历史，不再同步。
"""
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = sys.argv[1] if len(sys.argv) > 1 else r"D:\chuanzhibei\cat.html"
DST = os.path.join(ROOT, "app", "src", "main", "assets", "index.html")
BRIDGE = '<script src="native-bridge.js"></script>'


def main():
    if not os.path.isfile(SRC):
        print("[error] 找不到源文件:", SRC)
        return 1
    html = open(SRC, encoding="utf-8").read()
    if BRIDGE not in html:
        i = html.find("<head>")
        if i < 0:
            print("[error] 没有找到 <head>")
            return 3
        html = html[:i + 6] + "\n    " + BRIDGE + html[i + 6:]
    os.makedirs(os.path.dirname(DST), exist_ok=True)
    open(DST, "w", encoding="utf-8", newline="").write(html)
    print("[ok] 写入", DST, round(len(html) / 1048576, 2), "MiB")
    print("[ok] 已注入 native-bridge.js（服务器地址由 App 里的设置提供）")
    return 0


if __name__ == "__main__":
    sys.exit(main())

"""把 Web 版 index.html 同步到 assets，并注入安卓壳需要的两处改动：

1. 服务器地址：原来写死 `http://127.0.0.1:5000`，改成读 `window.__SERVER_BASE__`
   （由 native-bridge.js 从 App 设置里读出来；空串即进入前端自带的演示模式）。
2. 在 <head> 最前面插入 native-bridge.js，保证它在业务脚本之前执行。

用法：python tools/sync_web_assets.py [源 index.html 路径]
"""
import os
import shutil
import sys

SRC_DEFAULT = r"D:\chuanzhibei\index.html"
PROJECT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(PROJECT, "app", "src", "main", "assets")
DST = os.path.join(ASSETS, "index.html")

OLD_PV = '"http://127.0.0.1:5000".replace(/\\/$/,"")'
NEW_PV = '((window.__SERVER_BASE__||"").replace(/\\/$/,""))'
BRIDGE_TAG = '<script src="native-bridge.js"></script>'


def main() -> int:
    src = sys.argv[1] if len(sys.argv) > 1 else SRC_DEFAULT
    if not os.path.isfile(src):
        print(f"[error] 找不到源文件: {src}")
        return 1

    with open(src, encoding="utf-8") as f:
        html = f.read()

    count = html.count(OLD_PV)
    if count != 1:
        print(f"[error] 期望服务器地址片段出现 1 次，实际 {count} 次，前端可能改版了")
        return 2
    html = html.replace(OLD_PV, NEW_PV)

    head = html.find("<head>")
    if head < 0:
        print("[error] 没有找到 <head>")
        return 3
    insert_at = head + len("<head>")
    html = html[:insert_at] + "\n    " + BRIDGE_TAG + html[insert_at:]

    os.makedirs(ASSETS, exist_ok=True)
    with open(DST, "w", encoding="utf-8", newline="") as f:
        f.write(html)

    # 顺手把图标/说明素材也带上（如果源目录里存在）
    for extra in ("yolov8n.pt",):
        p = os.path.join(os.path.dirname(src), extra)
        if os.path.isfile(p):
            print(f"[info] 注意到 {extra}（模型权重仍由 Flask 端加载，App 不需要）")

    size_mb = os.path.getsize(DST) / 1048576
    print(f"[ok] 写入 {DST} ({size_mb:.2f} MiB)")
    print(f"[ok] 服务器地址改为 window.__SERVER_BASE__，已注入 {BRIDGE_TAG}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

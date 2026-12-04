"""生成 App 启动图标（Pillow）。

自适应图标（API 26+）用 XML + 矢量爪印；这里生成 API 24/25 需要的各密度 PNG。
用法：python tools/make_icons.py
"""
import os

from PIL import Image, ImageDraw

PROJECT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RES = os.path.join(PROJECT, "app", "src", "main", "res")

DENSITIES = {
    "mdpi": 48,
    "hdpi": 72,
    "xhdpi": 96,
    "xxhdpi": 144,
    "xxxhdpi": 192,
}

BASE = 512


def lerp(a, b, t):
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))


def build(size, round_icon=False):
    scale = 4
    n = BASE * scale
    img = Image.new("RGBA", (n, n), (0, 0, 0, 0))

    # 斜向渐变背景
    top = (27, 74, 54)
    bottom = (9, 26, 18)
    grad = Image.new("RGB", (1, n))
    for y in range(n):
        grad.putpixel((0, y), lerp(top, bottom, y / (n - 1)))
    grad = grad.resize((n, n))
    img.paste(grad, (0, 0))

    draw = ImageDraw.Draw(img)
    s = n / BASE

    def ellipse(cx, cy, rx, ry, fill):
        draw.ellipse(
            [int((cx - rx) * s), int((cy - ry) * s), int((cx + rx) * s), int((cy + ry) * s)],
            fill=fill,
        )

    white = (255, 253, 242, 255)
    # 掌垫
    ellipse(256, 330, 118, 100, white)
    # 四个脚趾
    ellipse(152, 214, 46, 58, white)
    ellipse(222, 162, 46, 58, white)
    ellipse(292, 162, 46, 58, white)
    ellipse(362, 216, 46, 58, white)
    # 小星星点缀
    ellipse(392, 108, 26, 26, (255, 213, 110, 255))
    ellipse(430, 140, 13, 13, (255, 159, 184, 255))

    if round_icon:
        mask = Image.new("L", (n, n), 0)
        ImageDraw.Draw(mask).ellipse([0, 0, n - 1, n - 1], fill=255)
        img.putalpha(mask)
    else:
        mask = Image.new("L", (n, n), 0)
        ImageDraw.Draw(mask).rounded_rectangle(
            [0, 0, n - 1, n - 1], radius=int(n * 0.225), fill=255
        )
        img.putalpha(mask)

    return img.resize((size, size), Image.LANCZOS)


def main():
    for density, size in DENSITIES.items():
        folder = os.path.join(RES, f"mipmap-{density}")
        os.makedirs(folder, exist_ok=True)
        build(size).save(os.path.join(folder, "ic_launcher.png"))
        build(size, round_icon=True).save(os.path.join(folder, "ic_launcher_round.png"))
        print(f"[ok] mipmap-{density}/ic_launcher(.png/_round.png) {size}x{size}")


if __name__ == "__main__":
    main()

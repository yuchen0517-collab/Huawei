"""把竖构图舞台图扩成可铺满宽屏的横幅。

原图 760x1000，两个人 + 两张谈判桌在下半部。
直接 cover 到 16:9 会把人裁掉，所以这里：
  1. 按高度铺满，把主体水平居中到画布正中；
  2. 左右空出来的部分用同一张图的「放大 + 重度模糊」铺底，
     色调天然一致，不会出现另一个小人影，也没有接缝；
  3. 中央原图用 smoothstep 羽化蒙版盖回去，从虚焦过渡到实焦；
  4. 全图再加一层水平渐暗，把视线收在中间。
产物：public/stage-bg-wide.jpg (2560x1440)

用法：python scripts/build-stage-bg.py
"""

from pathlib import Path

from PIL import Image, ImageFilter, ImageEnhance, ImageStat

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "public" / "stage-bg.jpg"
OUT = ROOT / "public" / "stage-bg-wide.jpg"

W, H = 2560, 1440
FEATHER = 460  # 中央原图左右羽化宽度（px）


def subject_center(img: Image.Image) -> float:
    """用下半部的暗像素估主体水平中心（西装/椅子都是深色，地面与墙偏亮）。
    左侧护墙板也是深色，所以横向只统计 18%~99% 的区间，避开墙面。"""
    w, h = img.size
    # 两张谈判桌的桌面是画面里最亮的大块木色，用它们的质心定主体中心最稳；
    # 靠「暗像素」会被左侧护墙板带偏（墙也是深色）。
    x_from, x_to = int(w * 0.2), int(w * 0.95)
    y0, y1 = int(h * 0.66), int(h * 0.74)
    gray = img.convert("L").load()
    total = 0
    weight = 0
    for x in range(x_from, x_to):
        for y in range(y0, y1):
            if gray[x, y] > 140:
                total += 1
                weight += x
    if total < 200:  # 找不到桌面就退回几何中心
        return w / 2
    return weight / total


def smoothstep(t: float) -> float:
    t = min(1.0, max(0.0, t))
    return t * t * (3 - 2 * t)


def main() -> None:
    src = Image.open(SRC).convert("RGB")
    scale = H / src.height
    scaled = src.resize((round(src.width * scale), H), Image.LANCZOS)
    sw = scaled.width

    cx = subject_center(src) * scale
    x0 = round(W / 2 - cx)

    # 1) 底：整图横向拉伸到画布尺寸再重模糊，色调与主体一致，
    #    且不会有第二个「小人」——中间那张实焦图会盖回去。
    base = scaled.resize((W, H), Image.LANCZOS).filter(ImageFilter.GaussianBlur(30))
    base = ImageEnhance.Brightness(base).enhance(0.72)
    base = ImageEnhance.Color(base).enhance(0.9)
    canvas = base.copy()

    # 2) 中央原图 + smoothstep 羽化蒙版（0 → 255 平滑过渡，不留直边）
    mask = Image.new("L", (sw, H), 255)
    ramp = Image.new("L", (FEATHER, 1))
    rpx = ramp.load()
    for i in range(FEATHER):
        rpx[i, 0] = int(255 * smoothstep(i / FEATHER))
    left_ramp = ramp.resize((FEATHER, H))
    mask.paste(left_ramp, (0, 0))
    mask.paste(left_ramp.transpose(Image.FLIP_LEFT_RIGHT), (sw - FEATHER, 0))

    canvas.paste(scaled, (x0, 0), mask)

    # 3) 水平渐暗：中间保留主体，向两侧收光
    shade = Image.new("L", (W, 1))
    spx = shade.load()
    for x in range(W):
        d = abs(x - W / 2) / (W / 2)  # 0 中心 → 1 边缘
        spx[x, 0] = int(255 * (1 - 0.26 * smoothstep(max(0.0, d - 0.26) / 0.74)))
    shade = shade.resize((W, H))
    dark = Image.new("RGB", (W, H), (8, 6, 4))
    canvas = Image.composite(canvas, dark, shade)

    canvas.save(OUT, "JPEG", quality=88, optimize=True, progressive=True)

    mean = ImageStat.Stat(canvas.convert("L")).mean[0]
    print(f"source {src.size} -> {OUT.name} {canvas.size}, subject center {cx:.0f}px -> x0={x0}, mean luma {mean:.1f}")
    print(f"size {OUT.stat().st_size / 1024:.0f} KB")


if __name__ == "__main__":
    main()

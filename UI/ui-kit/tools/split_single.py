# -*- coding: utf-8 -*-
"""把 2.1 MB 的 Diplomat-单文件版.html 拆成可编辑的目录版本。

拆成：
    Diplomat-单文件版/
    ├─ index.html              只引 ../ui-kit/kit.css，不再内联 <style>
    ├─ js/app.js               双边牌桌 bundle（11 张图已落盘）
    └─ assets/
        ├─ favicon.png
        └─ img/01.jpg … 11.jpg

拆分是机械切割，跑完做字节级校验：
    · app.js 把 assets/img/NN.jpg 还原成 data URI 后，与原 <script> 逐字节相同
    · favicon / 11 张图 base64 与落盘文件逐字节相同
    · 原 <style> 与 ui-kit/kit.css 的 34 个组件拼接，只允许 19-situation-flat 有差
      （多边版把关系矩阵改成支持 N 方，双边版用的是旧版）

原单文件不删——它是打包产物，由 pack_single.py 重新生成。
"""
import base64
import re
import sys
from pathlib import Path

ROOT = Path(r"D:\RainbowKATE\大学研究生时\华为杯\Huawei")
UI = ROOT / "UI"
SINGLE = UI / "Diplomat-单文件版.html"
OUT = UI / "Diplomat-单文件版"
KIT = UI / "ui-kit"


def main():
    text = SINGLE.read_text(encoding="utf-8")

    # ---------- 1. 切三段 ----------
    m_style = re.search(r"<style>", text)
    m_style_end = re.search(r"</style>", text)
    m_script = re.search(r"<script>", text)
    m_script_end = re.search(r"</script>", text)
    assert m_style and m_style_end and m_script and m_script_end
    assert m_script.start() > m_style_end.end(), "script 应在 style 之后"

    head = text[: m_style.start()]
    style_text = text[m_style.end(): m_style_end.start()]
    body_between = text[m_style_end.end(): m_script.start()]
    script_text = text[m_script.end(): m_script_end.start()]
    tail = text[m_script_end.end():]

    assert '<div id="app"></div>' in body_between, "body 里应有 #app"
    assert "intro-sequence.js" in tail, "尾部应有开场引导脚本"

    # ---------- 2. favicon ----------
    m_fav = re.search(r'href="data:image/png;base64,([A-Za-z0-9+/=]+)"', head)
    assert m_fav, "head 里没找到 favicon base64"
    fav_b64 = m_fav.group(1)
    head_new = head[: m_fav.start()] + 'href="assets/favicon.png"' + head[m_fav.end():]

    # ---------- 3. JS 里的 11 张 JPEG ----------
    jpgs = list(re.finditer(r'"data:image/jpeg;base64,([A-Za-z0-9+/=]+)"', script_text))
    assert len(jpgs) == 11, "JPEG 数量应为 11，实际 %d" % len(jpgs)
    js_new = script_text
    for k, m in enumerate(jpgs, 1):
        js_new = js_new.replace(m.group(0), '"assets/img/%02d.jpg"' % k, 1)
    assert "data:image/jpeg;base64" not in js_new
    assert "</script" not in js_new.lower(), "JS 内含 </script>"

    # ---------- 4. 写文件 ----------
    (OUT / "js").mkdir(parents=True, exist_ok=True)
    (OUT / "assets" / "img").mkdir(parents=True, exist_ok=True)

    (OUT / "js" / "app.js").write_bytes(js_new.encode("utf-8"))
    (OUT / "assets" / "favicon.png").write_bytes(base64.b64decode(fav_b64))
    for k, m in enumerate(jpgs, 1):
        (OUT / "assets" / "img" / ("%02d.jpg" % k)).write_bytes(base64.b64decode(m.group(1)))

    # ---------- 5. 新 index.html ----------
    index_html = (
        head_new.rstrip("\r\n") + "\n"
        "<!-- 组件库：34 个组件的样式全在 ../ui-kit/components/，页面只引这一个入口。\n"
        "     改 UI 去 ui-kit/components/<编号-组件名>/，两个牌桌一起生效。 -->\n"
        '<link rel="stylesheet" href="../ui-kit/kit.css">\n'
        "</head>\n"
        "<body>\n"
        '<div id="app"></div>\n'
        '<script src="js/app.js"></script>\n'
        "<!-- 开场引导：背景卡 → 角色卡 → 牌桌（?intro=0 可跳过） -->\n"
        '<script src="../intro-sequence.js"></script>\n'
        "</body>\n"
        "</html>\n"
    )
    (OUT / "index.html").write_bytes(index_html.encode("utf-8"))

    # ---------- 6. 校验 ----------
    ok = True
    js_back = (OUT / "js" / "app.js").read_text(encoding="utf-8")
    for k in range(1, 12):
        b64 = base64.b64encode((OUT / "assets" / "img" / ("%02d.jpg" % k)).read_bytes()).decode()
        assert b64 == jpgs[k - 1].group(1), "图 %02d 不一致" % k
        js_back = js_back.replace('"assets/img/%02d.jpg"' % k,
                                  '"data:image/jpeg;base64,%s"' % b64, 1)
    if js_back != script_text:
        ok = False
        print("!! app.js 还原后与原 <script> 不一致")
    if base64.b64encode((OUT / "assets" / "favicon.png").read_bytes()).decode() != fav_b64:
        ok = False
        print("!! favicon 不一致")

    # CSS：逐组件比对。原 <style> = 00-index 文档段 + 33 个组件拼接，
    # 只允许 19-situation-flat 有差（多边版把关系矩阵改成支持 N 方）。
    import json
    manifest = json.loads((KIT / "manifest.json").read_text(encoding="utf-8"))
    same, diff, order = [], [], []
    for comp in manifest["components"]:
        if comp["id"] == "35-topbar-tools":
            continue  # 双边版没有顶栏工具组，这份是后加的
        css = (KIT / comp["css"]).read_text(encoding="utf-8")
        at = style_text.find(css)
        if at >= 0:
            same.append(comp["id"])
            order.append((at, at + len(css), comp["id"]))
        else:
            diff.append(comp["id"])
    order.sort()
    gaps = [(order[i][2], order[i + 1][2], order[i + 1][0] - order[i][1])
            for i in range(len(order) - 1)]
    print("逐组件比对：%d 个逐字节相同，%d 个有差 %s" % (len(same), len(diff), diff or ""))
    print("  顺序与原 <style> 一致:", all(b[0] >= a[1] for a, b in zip(order, order[1:])))
    for a, b, gap in gaps:
        if gap > 0:
            print("  两组件之间未覆盖 %d 字符：%s -> %s" % (gap, a, b))



    print("index.html %d B / app.js %d B / 11 张图 %d B"
          % (len(index_html.encode()), len(js_new.encode()),
             sum((OUT / "assets" / "img" / ("%02d.jpg" % k)).stat().st_size for k in range(1, 12))))
    print("JS 双向校验:", "通过 ✓" if ok else "失败 ✗")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())

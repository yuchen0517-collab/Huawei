# -*- coding: utf-8 -*-
"""把 Diplomat-多边谈判/ 文件夹版本回包成单文件 Diplomat-多边谈判.html。
CSS 按 index.html 的 link 顺序内联；app.js 内联并把 assets/img/*.jpg 还原为
base64 data URI；favicon 同样还原。输出覆盖工作区根目录的单文件。
"""
import base64
import re
from pathlib import Path

ROOT = Path(r"D:\RainbowKATE\大学研究生时\华为杯\Huawei")
DIR = ROOT / "Diplomat-多边谈判"
OUT = ROOT / "Diplomat-多边谈判.html"

index = (DIR / "index.html").read_bytes().decode("utf-8")

# ---------- 1. CSS 按 link 顺序内联 ----------
links = re.findall(r'<link rel="stylesheet" href="(css/[^"]+)">', index)
assert len(links) == 34, f"应为 34 个 CSS，实际 {len(links)}"
css_all = "".join((DIR / p).read_bytes().decode("utf-8") for p in links)

# ---------- 2. app.js 内联，图片还原 data URI ----------
js = (DIR / "js" / "app.js").read_bytes().decode("utf-8")
imgs = re.findall(r'"(assets/img/(\d+)\.jpg)"', js)
assert len(imgs) == 11, f"应为 11 张图，实际 {len(imgs)}"
for path, num in imgs:
    b64 = base64.b64encode((DIR / path).read_bytes()).decode("ascii")
    js = js.replace(f'"{path}"', f'"data:image/jpeg;base64,{b64}"', 1)
assert "assets/img/" not in js, "还有图片路径未还原"
assert "</script" not in js.lower(), "JS 内含 </script>，不能内联"

# ---------- 3. favicon 还原 ----------
fav_b64 = base64.b64encode((DIR / "assets" / "favicon.png").read_bytes()).decode("ascii")
assert 'href="assets/favicon.png"' in index
head = index.replace('href="assets/favicon.png"',
                     f'href="data:image/png;base64,{fav_b64}"', 1)

# ---------- 4. 取 head（到 <link 样式表之前），拼装单文件 ----------
m = re.search(r'<link rel="stylesheet"', head)
assert m
head_part = head[: m.start()].rstrip("\r\n")

single = (
    head_part + "\n"
    "<style>" + css_all + "</style>\n"
    "</head>\n"
    "<body>\n"
    '<div id="app"></div>\n'
    "<script>" + js + "</script>\n"
    "</body>\n"
    "</html>\n"
)
OUT.write_bytes(single.encode("utf-8"))
print(f"已覆盖 {OUT.name}: {len(single.encode('utf-8')):,} B")

# ---------- 5. 校验：与拆分版逐块一致 ----------
check = OUT.read_bytes().decode("utf-8")
style_back = check[re.search(r"<style>", check).end(): re.search(r"</style>", check).start()]
script_back = check[re.search(r"<script>", check).end(): re.search(r"</script>", check).start()]
print("CSS 一致:", style_back == css_all)
print("JS 一致:", script_back == js)
print("含多边改动:", all(k in script_back for k in ("renderTargetBar", "select-target", "MULTI_REPLIES")))
print("标题:", re.search(r"<title>([^<]+)</title>", check).group(1))

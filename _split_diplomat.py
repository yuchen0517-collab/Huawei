# -*- coding: utf-8 -*-
"""把 Diplomat-多边谈判.html 单文件拆成 index.html + css/ + js/ + assets/。
拆分是机械切割：CSS 按原项目分节注释切，JS 整块抽出，base64 图落盘。
跑完做字节级校验：CSS 拼接 == 原 style；JS 反向替换 == 原 script。
"""
import base64
import re
import sys
from pathlib import Path

SRC = Path(r"D:\RainbowKATE\大学研究生时\华为杯\Huawei\Diplomat-多边谈判.html")
OUT = Path(r"D:\RainbowKATE\大学研究生时\华为杯\Huawei\Diplomat-多边谈判")

raw = SRC.read_bytes()
# 检测主流行尾
crlf = raw.count(b"\r\n")
lf = raw.count(b"\n") - crlf
NL = "\r\n" if crlf > lf else "\n"
text = raw.decode("utf-8")

# ---------- 1. 提取 style / script ----------
m_style = re.search(r"<style>", text)
m_style_end = re.search(r"</style>", text)
m_script = re.search(r"<script>", text)
m_script_end = re.search(r"</script>", text.rstrip())  # 末尾的 </script>
assert m_style and m_style_end and m_script and m_script_end, "未找到 style/script 边界"
assert m_script.start() > m_style_end.end(), "script 应在 style 之后"

head = text[: m_style.start()]           # <!doctype> ... <title>... favicon link
style_text = text[m_style.end(): m_style_end.start()]
script_text = text[m_script.end(): m_script_end.start()]

# ---------- 2. favicon 落盘 ----------
m_fav = re.search(r'href="data:image/png;base64,([A-Za-z0-9+/=]+)"', head)
assert m_fav, "未找到 favicon"
fav_b64 = m_fav.group(1)
head_new = head[: m_fav.start()] + 'href="assets/favicon.png"' + head[m_fav.end():]

# ---------- 3. JS 里 11 张 JPEG 落盘并替换 ----------
jpgs = list(re.finditer(r'"data:image/jpeg;base64,([A-Za-z0-9+/=]+)"', script_text))
assert len(jpgs) == 11, f"JPEG 数量应为 11，实际 {len(jpgs)}"
js_new = script_text
img_map = []  # (序号, var 名, b64)
for idx, m in enumerate(jpgs, 1):
    # 找这个字符串前面的变量名 var xx=
    prefix = script_text[max(0, m.start() - 40): m.start()]
    vm = re.search(r"var (\w+)=$", prefix)
    img_map.append((idx, vm.group(1) if vm else "?", m.group(1)))
for idx, var, b64 in img_map:
    js_new = js_new.replace(f'"data:image/jpeg;base64,{b64}"', f'"assets/img/{idx:02d}.jpg"', 1)

# ---------- 4. CSS 按分节注释切 ----------
# 分节头形如：行首 /* =====...
sec_iter = list(re.finditer(r"(?m)^/\* ={5,}[^\n]*", style_text))
assert len(sec_iter) == 32, f"分节数应为 32，实际 {len(sec_iter)}"

# 标题 -> slug（按出现顺序校验）
NAMES = [
    ("样式入口", "index"),
    ("设计令牌", "tokens"),
    ("基础重置与排版", "base"),
    ("基础控件", "controls"),
    ("页面骨架", "layout"),
    ("Path B 对接层", "path-b-adapter"),
    ("侧栏收起", "sidebar-collapse"),
    ("可滚动但不出现滚动条", "scrollbars"),
    ("顶栏 · 品牌", "topbar"),
    ("顶栏中段", "topicbar"),
    ("策略卡区 · 卡牌", "strategy"),
    ("策略卡区 · 去外框", "strategy-flat"),
    ("策略卡 · 双列叠牌", "strategy-cards"),
    ("悬停浮层", "card-detail"),
    ("提交中的四点脉冲 loader", "submit-loader"),
    ("基础行动条", "actionbar"),
    ("顾问建议面板", "coach"),
    ("中栏对话流", "dialogue"),
    ("右侧态势面板", "situation"),
    ("右侧态势栏 · 去抽屉", "situation-flat"),
    ("错误横幅", "error-banner"),
    ("弹窗", "modal"),
    ("报价板主按钮", "quote-submit"),
    ("战报弹窗内容", "report"),
    ("谈判树抽屉", "tree-drawer"),
    ("协议签署板", "clause-board"),
    ("报价板弹窗", "quote-board"),
    ("报价悬浮球", "fab"),
    ("轻提示", "toast"),
    ("辅助弹窗内容", "aux-content"),
    ("Glide Select", "glide-select"),
    ("自动演示 · 右下角角标", "demo-badge"),
]

def section_title(pos):
    """从分节头注释里取第二行作为标题"""
    after = style_text[pos: pos + 400]
    lines = after.splitlines()
    return lines[1].strip() if len(lines) > 1 else ""

bounds = [m.start() for m in sec_iter] + [len(style_text)]
chunks = []  # (filename, content)
for i in range(32):
    title = section_title(bounds[i])
    prefix, slug = NAMES[i]
    assert title.startswith(prefix), f"第{i}节标题不匹配: 期望 {prefix}，实际 {title[:30]}"
    content = style_text[bounds[i]: bounds[i + 1]]
    chunks.append([f"{i:02d}-{slug}.css", content])
# 最后一节尾部还跟着无分节注释的 .ec-overlay 突发事件卡样式，单独切出
last_name, last_content = chunks[-1]
ec_pos = last_content.find("\n.ec-overlay")
assert ec_pos > 0, "未在末节找到 .ec-overlay 事件卡样式"
chunks[-1][1] = last_content[:ec_pos + 1]
chunks.append(["32-event-card.css", last_content[ec_pos + 1:]])

# ---------- 5. 写文件 ----------
(OUT / "css").mkdir(parents=True, exist_ok=True)
(OUT / "js").mkdir(parents=True, exist_ok=True)
(OUT / "assets" / "img").mkdir(parents=True, exist_ok=True)

nl = NL.encode()
for name, content in chunks:
    (OUT / "css" / name).write_bytes(content.encode("utf-8"))
(OUT / "js" / "app.js").write_bytes(js_new.encode("utf-8"))
(OUT / "assets" / "favicon.png").write_bytes(base64.b64decode(fav_b64))
for idx, var, b64 in img_map:
    (OUT / "assets" / "img" / f"{idx:02d}.jpg").write_bytes(base64.b64decode(b64))

# ---------- 6. 新 index.html ----------
links = NL.join(f'<link rel="stylesheet" href="css/{name}">' for name, _ in chunks)
html_new = (
    head_new.rstrip("\r\n") + NL
    + links + NL
    + "</head>" + NL
    + "<body>" + NL
    + '<div id="app"></div>' + NL
    + '<script src="js/app.js"></script>' + NL
    + "</body>" + NL
    + "</html>" + NL
)
(OUT / "index.html").write_bytes(html_new.encode("utf-8"))

# ---------- 7. 校验 ----------
ok = True
joined = b"".join((OUT / "css" / n).read_bytes() for n, _ in chunks).decode("utf-8")
if joined != style_text:
    ok = False
    print("!! CSS 拼接与原 style 不一致")
js_back = (OUT / "js" / "app.js").read_bytes().decode("utf-8")
for idx, var, b64 in img_map:
    js_back = js_back.replace(f'"assets/img/{idx:02d}.jpg"', f'"data:image/jpeg;base64,{b64}"', 1)
if js_back != script_text:
    ok = False
    print("!! JS 反向替换与原 script 不一致")
if base64.b64encode((OUT / "assets" / "favicon.png").read_bytes()).decode() != fav_b64:
    ok = False
    print("!! favicon 不一致")
for idx, var, b64 in img_map:
    if base64.b64encode((OUT / "assets" / "img" / f"{idx:02d}.jpg").read_bytes()).decode() != b64:
        ok = False
        print(f"!! 图片 {idx:02d} 不一致")

print(f"行尾: {'CRLF' if NL == chr(13) + chr(10) else 'LF'}")
print(f"CSS 文件: {len(chunks)} 个")
for n, c in chunks:
    print(f"  css/{n}  {len(c.encode('utf-8')):,} B")
print(f"js/app.js  {len(js_new.encode('utf-8')):,} B（原 {len(script_text.encode('utf-8')):,} B）")
print("图片变量顺序:", ", ".join(f"{i:02d}={v}" for i, v, _ in img_map))
print("校验:", "全部通过 ✓" if ok else "失败 ✗")
sys.exit(0 if ok else 1)

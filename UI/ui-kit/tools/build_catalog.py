# -*- coding: utf-8 -*-
"""把 catalog.shell.html + manifest.json + components/*/demo.html 拼成 catalog.html。

产物是静态页：组件标记直接内联进 HTML，所以 file:// 打开也能看，
不用起服务、不用 fetch。改完 demo.html 重跑本脚本即可。

用法：
    python ui-kit/tools/build_catalog.py
"""
import html
import json
import re
import sys
from pathlib import Path

KIT = Path(__file__).resolve().parents[1]

HEAD = """<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Diplomat · 组件库（自动生成）</title>
"""

# 预览方式 -> 角标
BADGE = {
    "captured": ("真实抓取", ""),
    "manual": ("手写示例", "manual"),
    "none": ("无预览", "none"),
    "tokens": ("令牌表", ""),
}

# 小而居中的组件：预览框里居中摆，不贴左上角
CENTER = {
    "03-controls", "13-card-detail", "14-submit-loader", "15-actionbar",
    "22-quote-submit", "27-fab", "28-toast", "30-glide-select",
    "31-demo-badge", "35-topbar-tools", "16-coach", "20-error-banner",
    "40-invite-badge",
}


def esc(s):
    return html.escape(str(s), quote=True)


def read_demo(comp):
    p = KIT / comp["dir"] / "demo.html"
    if not p.exists():
        return None
    return p.read_text(encoding="utf-8").strip()


def token_rows(css_path):
    """从 01-tokens.css 里抓 :root 的变量。返回 [(name, value)]。"""
    text = css_path.read_text(encoding="utf-8")
    text = re.sub(r"/\*.*?\*/", "", text, flags=re.S)
    rows, seen = [], set()
    for m in re.finditer(r"--([\w-]+)\s*:\s*([^;]+);", text):
        name, val = m.group(1), " ".join(m.group(2).split())
        if name in seen:
            continue
        seen.add(name)
        rows.append((name, val))
    return rows


def classify(name, value):
    if name.startswith("fam-"):
        return "策略卡六族 · --fam-*"
    if name.startswith("fab-"):
        return "报价悬浮球 · --fab-*"
    if name in ("gold-l", "gold-p", "night", "night-panel", "cream"):
        return "OKLCH 色阶"
    if value.startswith(("#", "rgb", "oklch", "hsl")):
        return "颜色"
    if "shadow" in name or "blur" in name:
        return "阴影 / 模糊"
    return "其他"


def render_tokens(comp):
    rows = token_rows(KIT / comp["css"])
    buckets, order = {}, []
    for name, value in rows:
        g = classify(name, value)
        if g not in buckets:
            buckets[g] = []
            order.append(g)
        buckets[g].append((name, value))

    preferred = ["颜色", "OKLCH 色阶", "策略卡六族 · --fam-*", "报价悬浮球 · --fab-*",
                 "阴影 / 模糊", "其他"]
    order = [g for g in preferred if g in buckets]

    out = ['<div class="kat-preview"><div class="kat-token-groups">']
    for g in order:
        out.append('<div class="kat-token-group"><h4>%s</h4><div class="kat-swatches">'
                   % esc(g))
        for name, value in buckets[g]:
            out.append(
                '<div class="kat-swatch"><i style="background:var(--%s)"></i>'
                '<div><b>--%s</b><small>%s</small></div></div>'
                % (esc(name), esc(name), esc(value)))
        out.append("</div></div>")
    out.append("</div></div>")
    return "".join(out)


def render_preview(comp):
    kind = comp["demo"]
    if kind == "tokens":
        return render_tokens(comp)
    if kind == "none":
        note = comp.get("note") or "这个组件没有独立标记。"
        return ('<div class="kat-preview"><div class="kat-none">%s'
                "<br>样式文件：<code>%s</code></div></div>"
                % (esc(note), esc(comp["css"])))
    demo = read_demo(comp)
    if demo is None:
        return ('<div class="kat-preview"><div class="kat-none">'
                "demo.html 还没生成，跑 <code>python ui-kit/tools/capture.py</code>。"
                "</div></div>")

    w, h, s = comp["frame"], comp["height"], comp["scale"] or 1
    ow, oh = round(w * s), round(h * s)
    extra = ""
    if comp["id"] in CENTER:
        extra = "display:flex;align-items:center;justify-content:center;"
    return (
        '<div class="kat-preview"><div class="kat-frame" '
        'style="width:%dpx;height:%dpx">'
        '<div class="kat-stage" style="width:%dpx;height:%dpx;--kat-scale:%s;%s">'
        "%s</div></div></div>"
        % (ow, oh, w, h, s, extra, demo)
    )


def render_component(comp, num):
    kind = comp["demo"]
    label, cls = BADGE.get(kind, ("", ""))
    search = " ".join([
        comp["id"], comp["name"], comp["group"], comp["owner"],
        comp["selector"], " ".join(comp["states"]), comp.get("note") or "",
    ]).lower()

    demo = read_demo(comp)
    has_code = demo is not None

    parts = ['<article class="kat-comp" id="comp-%s" data-group="%s" data-search="%s">'
             % (esc(comp["id"]), esc(comp["group"]), esc(search))]
    parts.append('<div class="kat-comp-head">'
                 '<span class="kat-num">%s</span>'
                 '<span class="kat-name">%s</span>'
                 '<span class="kat-badge %s">%s</span>'
                 '<span class="kat-badge">%s</span>'
                 "</div>"
                 % (num, esc(comp["name"]), cls, esc(label), esc(comp["group"])))

    facts = ['<div class="kat-facts">',
             "<span>来源 <b>%s</b></span>" % esc(comp["owner"]),
             "<span>选择器 <b>%s</b></span>" % esc(comp["selector"]),
             "<span>规则 <b>%d</b> 条</span>" % comp["rules"],
             "<span>状态 <b>%s</b></span>" % esc(" · ".join(comp["states"])),
             "</div>"]
    parts.append("".join(facts))

    parts.append(render_preview(comp))

    actions = ['<div class="kat-actions">']
    if has_code:
        actions.append('<button class="kat-btn" type="button" data-toggle-code>看标记</button>')
        actions.append('<button class="kat-btn" type="button" data-copy>复制标记</button>')
    actions.append('<a class="kat-btn" href="%s" target="_blank">打开 CSS →</a>'
                   % esc(comp["css"]))
    actions.append("</div>")
    parts.append("".join(actions))

    if has_code:
        parts.append('<pre class="kat-code" hidden><code>%s</code></pre>' % esc(demo))

    parts.append("</article>")
    return "".join(parts)


def render_icons():
    svg_path = KIT / "icons" / "icons.svg"
    if not svg_path.exists():
        return ""
    sprite = svg_path.read_text(encoding="utf-8").strip()
    ids = re.findall(r'<symbol id="([^"]+)"', sprite)
    cells = "".join(
        '<div class="kat-icon"><svg aria-hidden="true"><use href="#%s"></use></svg>'
        "<span>%s</span></div>" % (esc(i), esc(i)) for i in ids)
    return sprite, (
        '<section class="kat-group" id="group-%s">'
        '<h2 class="kat-group-title">图标 sprite <small>%d 个 symbol</small></h2>'
        '<article class="kat-comp" data-group="图标" data-search="图标 icon sprite %s">'
        '<div class="kat-comp-head"><span class="kat-num">ICO</span>'
        '<span class="kat-name">图标 · icons.svg</span>'
        '<span class="kat-badge">真实抓取</span>'
        '<span class="kat-badge">图标</span></div>'
        '<div class="kat-facts"><span>来源 <b>app.js 的 svg.svg-defs</b></span>'
        "<span>用法 <b>&lt;use href=\"#i-xxx\"&gt;</b></span></div>"
        '<div class="kat-icons">%s</div>'
        '<div class="kat-actions"><a class="kat-btn" href="icons/icons.svg" '
        'target="_blank">打开 icons.svg →</a></div>'
        "</article></section>" % (esc("图标"), len(ids), esc(" ".join(ids)), cells)
    )


def main():
    manifest = json.loads((KIT / "manifest.json").read_text(encoding="utf-8"))
    comps = manifest["components"]
    groups = manifest["groups"]

    # ---- 左栏 + 分组 ----
    rail, main, chips = [], [], []
    total = len(comps)
    chips.append('<button class="kat-chip is-on" type="button" data-group-chip="全部">'
                 "全部 <b>%d</b></button>" % total)
    for g in groups:
        n = sum(1 for c in comps if c["group"] == g)
        if not n:
            continue
        chips.append('<button class="kat-chip" type="button" data-group-chip="%s">'
                     "%s <b>%d</b></button>" % (esc(g), esc(g), n))

    for g in groups:
        gc = [c for c in comps if c["group"] == g]
        if not gc:
            continue
        rail.append('<div class="kat-rail-group"><span>%s</span>' % esc(g))
        for c in gc:
            num = c["id"].split("-")[0]
            short = c["name"].split(" · ")[0]
            rail.append('<a href="#comp-%s" data-id="%s"><b>%s</b>%s</a>'
                        % (esc(c["id"]), esc(c["id"]), num, esc(short)))
        rail.append("</div>")

        main.append('<section class="kat-group" id="group-%s">' % esc(g))
        main.append('<h2 class="kat-group-title">%s <small>%d</small></h2>' % (esc(g), len(gc)))
        for c in gc:
            main.append(render_component(c, c["id"].split("-")[0]))
        main.append("</section>")

    # ---- 图标 ----
    icons = render_icons()
    if icons:
        sprite, html_icons = icons
        main.append(html_icons)
        rail.append('<div class="kat-rail-group"><span>图标</span>'
                    '<a href="#group-图标" data-id="图标"><b>ICO</b>图标 sprite</a></div>')
        chips.append('<button class="kat-chip" type="button" data-group-chip="图标">'
                     "图标 <b>1</b></button>")
    else:
        sprite = ""

    shell = (KIT / "catalog.shell.html").read_text(encoding="utf-8")
    out = (shell
           .replace("<!--KAT_SPRITE-->", sprite)
           .replace("<!--KAT_COUNT-->", "%d 个组件" % total)
           .replace("<!--KAT_CHIPS-->", "".join(chips))
           .replace("<!--KAT_RAIL-->", "".join(rail))
           .replace("<!--KAT_COMPONENTS-->", "".join(main)))

    dst = KIT / "catalog.html"
    dst.write_text(out, encoding="utf-8")
    print("已生成 catalog.html  %d KB" % (len(out.encode("utf-8")) // 1024))
    print("组件:", total, " 分组:", len([g for g in groups if any(c['group'] == g for c in comps)]))
    for kind in ("captured", "manual", "tokens", "none"):
        n = sum(1 for c in comps if c["demo"] == kind)
        print("  %-9s %d" % (kind, n))
    missing = [c["id"] for c in comps if c["demo"] in ("captured", "manual")
               and not (KIT / c["dir"] / "demo.html").exists()]
    if missing:
        print("!! 缺 demo.html:", missing)
    return 0


if __name__ == "__main__":
    sys.exit(main())

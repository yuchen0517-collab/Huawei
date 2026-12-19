# -*- coding: utf-8 -*-
"""把 Diplomat-单文件版/ 目录版本回包成一个自包含的 .html。

产出：UI/Diplomat-单文件版.html（2 MB 左右，双击/单独拷走都能跑的那份）

回包内容：
    · kit.css 里全部组件的样式         → 内联 <style>（数量以 ui-kit/manifest.json 为准）
    · js/app.js（11 张图还原 base64）  → 内联 <script>
    · js/engine-bridge.js / engine-controls.js → 内联 <script>（只在 ?session= 时启用）
    · js/exchange-mode.js              → 内联 <script>（条件交换 · asks）
    · js/topbar-tools.js（角色卡/手册）→ 内联 <script>（路径基址靠运行时判断，
                                        产物里不用改写，见那个文件的 demoBase）
    · assets/favicon.png              → 内联 data URI
    · 开场引导 ../intro-sequence.js    → 保持外链（它在 UI/ 根目录，两版共用）

**这个 .html 是产物，不要手改**：改样式去 ui-kit/components/，
改脚本去 Diplomat-单文件版/js/，改完重跑本脚本。
"""
import base64
import json
import re
import sys
from pathlib import Path

ROOT = Path(r"D:\RainbowKATE\大学研究生时\华为杯\Huawei")
UI = ROOT / "UI"
SRC = UI / "Diplomat-单文件版"
KIT = UI / "ui-kit"
OUT = UI / "Diplomat-单文件版.html"

BANNER = (
    "<!-- ============================================================\n"
    "     自动生成的打包产物 —— 不要直接改这个文件。\n"
    "     改样式：ui-kit/components/<编号-组件名>/<同名>.css\n"
    "     改脚本：Diplomat-单文件版/js/\n"
    "     改完重跑：python ui-kit/tools/pack_single.py\n"
    "     ============================================================ -->\n"
)


def main():
    index = (SRC / "index.html").read_text(encoding="utf-8")

    # ---------- 1. kit.css 里的组件按 @import 顺序内联 ----------
    # 数量不写死：以 manifest.json 的 count 为准，两边对不上就停——
    # 加了新组件只重跑 build_kit.py，这里不用跟着改。
    kit_css = (KIT / "kit.css").read_text(encoding="utf-8")
    links = re.findall(r'@import url\("([^"]+)"\);', kit_css)
    manifest = json.loads((KIT / "manifest.json").read_text(encoding="utf-8"))
    want = int(manifest.get("count") or 0)
    assert want, "manifest.json 里没有 count"
    assert len(links) == want, "kit.css 应有 %d 条 @import（manifest.count），实际 %d" % (
        want, len(links))
    # @import 带 ?v=<mtime> 是为了浏览器缓存；内联时按文件路径取，丢掉查询串
    css_all = "".join((KIT / p.split("?", 1)[0]).read_text(encoding="utf-8") for p in links)

    # ---------- 2. app.js 内联，图片还原 data URI ----------
    js = (SRC / "js" / "app.js").read_text(encoding="utf-8")
    imgs = re.findall(r'"(assets/img/(\d+)\.jpg)"', js)
    assert len(imgs) == 11, "应为 11 张图，实际 %d" % len(imgs)
    for path, num in imgs:
        b64 = base64.b64encode((SRC / path).read_bytes()).decode("ascii")
        js = js.replace('"%s"' % path, '"data:image/jpeg;base64,%s"' % b64, 1)
    assert "assets/img/" not in js, "还有图片路径没还原"
    assert "</script" not in js.lower(), "JS 内含 </script>"

    # ---------- 2b. 顶栏工具组（角色卡 / 手册）同样内联 ----------
    # 目录版页面在 Diplomat-单文件版/ 里、演示页在上级 UI/；产物直接躺在 UI/。
    # 两种形态的相对位置不同，脚本里用 demoBase() 按页面目录名当场判断，
    # 所以这里原样内联，不做路径替换。
    tools = (SRC / "js" / "topbar-tools.js").read_text(encoding="utf-8")
    assert "</script" not in tools.lower(), "topbar-tools.js 内含 </script>"
    assert "demoBase" in tools, "topbar-tools.js 应自带 demoBase() 基址判断"
    assert "brand-tool" in tools, "topbar-tools.js 里应有 .brand-tool 按钮"

    # ---------- 2c. 朗读开关（顶栏第三枚）同样内联 ----------
    # 与多边那份逐字同源：这里没有基址、没有席位兜底，也没有暗线邀请，
    # 一个字都不用改。两份不一致就停——改一份必须同步另一份。
    voice = (SRC / "js" / "voice-control.js").read_text(encoding="utf-8")
    twin = (UI / "Diplomat-多边谈判" / "js" / "voice-control.js").read_text(encoding="utf-8")
    assert voice == twin, "Diplomat-单文件版/js/voice-control.js 与多边那份不一致（应逐字同源）"
    assert "</script" not in voice.lower(), "voice-control.js 内含 </script>"
    assert "voice-toggle-wrap" in voice, "voice-control.js 里应有 .voice-toggle-wrap 胶囊"

    # ---------- 2d. 引擎桥接 / 控制层 / 条件交换（与多边那份逐字同源） ----------
    # 单文件产物和目录版双边牌桌也要能接 ?session= 的引擎会话：
    # bridge 适配行动并推进 AI 席位，controls 补表决 / 签署，exchange-mode 补 asks。
    shared = {}
    for name in ("engine-bridge.js", "engine-controls.js", "exchange-mode.js"):
        local = (SRC / "js" / name).read_text(encoding="utf-8")
        remote = (UI / "Diplomat-多边谈判" / "js" / name).read_text(encoding="utf-8")
        assert local == remote, (
            "Diplomat-单文件版/js/%s 与多边那份不一致（应逐字同源）" % name
        )
        assert "</script" not in local.lower(), "%s 内含 </script>" % name
        shared[name] = local

    # ---------- 3. favicon ----------
    fav_b64 = base64.b64encode((SRC / "assets" / "favicon.png").read_bytes()).decode("ascii")
    assert 'href="assets/favicon.png"' in index
    head_html = index.replace('href="assets/favicon.png"',
                              'href="data:image/png;base64,%s"' % fav_b64, 1)

    # ---------- 4. 组装 ----------
    m_link = re.search(
        r'<link rel="stylesheet" href="\.\./ui-kit/kit\.css(?:\?[^"]*)?">\n', head_html)
    assert m_link, "index.html 里应引 ../ui-kit/kit.css"
    head_part = head_html[: m_link.start()]
    # 头部的「组件库」注释也去掉，单文件里没意义
    head_part = re.sub(r'<!-- 组件库：.*?-->\n', "", head_part, flags=re.S).rstrip("\r\n")
    # 生成说明放在 <head> 里（不能放在 <!doctype> 前面）
    assert "<head>" in head_part
    head_part = head_part.replace("<head>\n", "<head>\n" + BANNER, 1)

    single = (
        head_part + "\n"
        + "<style>" + css_all + "</style>\n"
        "</head>\n"
        "<body>\n"
        '<div id="app"></div>\n'
        "<script>" + js + "</script>\n"
        "<!-- 引擎桥接：只在 ?session= 的会话里启用 -->\n"
        "<script>" + shared["engine-bridge.js"] + "</script>\n"
        "<script>" + shared["engine-controls.js"] + "</script>\n"
        "<!-- 顶栏工具组：标题右侧「角色卡 / 手册」，直接 iframe 开场那两屏 -->\n"
        "<script>" + tools + "</script>\n"
        "<!-- 顶栏朗读：分体胶囊（左开关 / 右语速），只读不写 -->\n"
        "<script>" + voice + "</script>\n"
        "<!-- 开场引导：背景卡 → 角色卡 → 牌桌（?intro=0 可跳过） -->\n"
        '<script src="intro-sequence.js"></script>\n'
        "<!-- 条件交换 · 交换模式报价板：提交时把 asks 合并进 /action 请求体 -->\n"
        "<script>" + shared["exchange-mode.js"] + "</script>\n"
        "</body>\n"
        "</html>\n"
    )
    OUT.write_bytes(single.encode("utf-8"))
    print("已生成 %s  %.2f MB" % (OUT.name, len(single.encode("utf-8")) / 1048576))

    # ---------- 5. 校验 ----------
    check = OUT.read_text(encoding="utf-8")
    style_back = check[check.index("<style>") + 7: check.index("</style>")]
    script_back = check[check.index("<script>") + 8: check.index("</script>")]
    tools_mark = check.index("<!-- 顶栏工具组")
    tools_back = check[check.index("<script>", tools_mark) + 8:
                       check.index("</script>", tools_mark)]
    voice_mark = check.index("<!-- 顶栏朗读")
    voice_back = check[check.index("<script>", voice_mark) + 8:
                       check.index("</script>", voice_mark)]
    print("CSS 一致:", style_back == css_all)
    print("JS  一致:", script_back == js)
    print("工具组一致:", tools_back == tools)
    print("朗读一致:", voice_back == voice)
    print("引擎脚本已内联:", all(v in check for v in shared.values()))
    print("含 11 张图:", script_back.count("data:image/jpeg;base64,") == 11)
    print("含 favicon:", "data:image/png;base64," in check)
    print("标题:", re.search(r"<title>([^<]+)</title>", check).group(1))
    return 0


if __name__ == "__main__":
    sys.exit(main())

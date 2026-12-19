# -*- coding: utf-8 -*-
"""改完 UI 后跑这个，确认没把牌桌或组件库改坏。

检查四件事：
  1. 两个牌桌 + 单文件打包版都能正常渲染，样式只从 ui-kit/kit.css 来
  2. 开场引导（背景卡 → 角色卡）还在
  3. catalog.html 的搜索 / 分组筛选 / 看标记都能用，没有空预览框
  4. 该在的文件都在

用法（先起静态服务）：
    cd UI && python -m http.server 8010
    python ui-kit/tools/verify_kit.py
"""
import json
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from cdp import Browser, encode_url  # noqa: E402

UI = HERE.parents[1]
SHOTS = UI / "_verify" / "kit"
BASE = "http://127.0.0.1:8010/"

fails = []


def ok(label, extra=""):
    print("  \u2713 %s %s" % (label, extra))


def bad(label, extra=""):
    print("  \u2717 %s %s" % (label, extra))
    fails.append(label)


def sheets_only_kit(b):
    return b.ws.eval(
        "JSON.stringify(Array.from(document.styleSheets)"
        ".filter(function(s){return s.href;})"
        ".map(function(s){return s.href.split('/').slice(-2).join('/')}))")


def table(label, page, port, want_cards=14, want_kit=True):
    b = None
    try:
        b = Browser(BASE + encode_url(page), port=port, size="1500,1000")
        b.ws.call("Runtime.enable")
        time.sleep(3.6)
        n = b.ws.eval("document.querySelectorAll('.strategy-card').length")
        sh = sheets_only_kit(b)
        if n < want_cards:
            bad(label, "策略卡只有 %d 张" % n)
        elif want_kit and "ui-kit/kit.css" not in (sh or ""):
            bad(label, "样式表不是 kit.css: %s" % sh)
        else:
            ok(label, "策略卡 %d 张 · 样式 %s" % (n, sh))
        SHOTS.mkdir(parents=True, exist_ok=True)
        b.ws.shot(str(SHOTS / (label.replace(" ", "-") + ".png")))
        return True
    except Exception as exc:
        bad(label, str(exc))
        return False
    finally:
        if b:
            b.close()


def check_intro():
    b = None
    try:
        b = Browser(BASE + encode_url("Diplomat-多边谈判/index.html?player=cn&topic=compute"),
                    port=9514, size="1500,1000")
        b.ws.call("Runtime.enable")
        time.sleep(5.0)
        got = b.ws.eval("JSON.stringify({layer:!!document.getElementById('diplomat-intro'),"
                        "frame:!!document.querySelector('#diplomat-intro iframe')})")
        if '"layer":true' in (got or ""):
            ok("开场引导仍然生效", got)
        else:
            bad("开场引导", got)
    except Exception as exc:
        bad("开场引导", str(exc))
    finally:
        if b:
            b.close()


def check_catalog():
    b = None
    try:
        b = Browser(BASE + encode_url("ui-kit/catalog.html"), port=9515, size="1680,1050")
        b.ws.call("Runtime.enable")
        time.sleep(2.8)
        b.ws.eval("window.__errs=[];"
                  "window.addEventListener('error',function(e){window.__errs.push(String(e.message))})")
        cards = b.ws.eval("document.querySelectorAll('.kat-comp').length")
        empty = b.ws.eval(r"""(function(){
            var bad=[];
            document.querySelectorAll('.kat-comp').forEach(function(card){
              var st=card.querySelector('.kat-stage');
              if (!st) return;
              var kid=st.firstElementChild;
              if (!kid || kid.getBoundingClientRect().height < 4) bad.push(card.id);
            });
            return JSON.stringify(bad);
        })()""")
        ok("组件库组件卡 %d 张" % cards)
        if empty in ("[]", None):
            ok("没有空预览框")
        else:
            bad("空预览框", empty)

        b.ws.eval("(function(){var s=document.getElementById('katSearch');"
                  "s.value='策略卡';s.dispatchEvent(new Event('input',{bubbles:true}))})()")
        time.sleep(0.35)
        n = b.ws.eval("document.querySelectorAll('.kat-comp:not([hidden])').length")
        (ok if 0 < n < cards else bad)("搜索「策略卡」", "命中 %d 张" % n)

        b.ws.eval("(function(){var s=document.getElementById('katSearch');"
                  "s.value='';s.dispatchEvent(new Event('input',{bubbles:true}));"
                  "document.querySelector('[data-group-chip=\"顶栏\"]').click()})()")
        time.sleep(0.35)
        n2 = b.ws.eval("document.querySelectorAll('.kat-comp:not([hidden])').length")
        (ok if n2 == 4 else bad)("筛选「顶栏」", "命中 %d 张（应为 4）" % n2)

        b.ws.eval("document.querySelector('[data-group-chip=\"全部\"]').click()")
        time.sleep(0.25)
        errs = b.ws.eval("JSON.stringify(window.__errs||[])")
        if errs in ("[]", None):
            ok("没有 JS 报错")
        else:
            bad("catalog JS 报错", errs)
        SHOTS.mkdir(parents=True, exist_ok=True)
        b.ws.eval("window.scrollTo(0,0)")
        time.sleep(0.3)
        b.ws.shot(str(SHOTS / "catalog.png"))
    except Exception as exc:
        bad("组件库", str(exc))
    finally:
        if b:
            b.close()


def check_files():
    need = [
        "ui-kit/kit.css", "ui-kit/manifest.json", "ui-kit/catalog.html",
        "ui-kit/README.md", "ui-kit/icons/icons.svg",
        "Diplomat-单文件版/index.html", "Diplomat-单文件版/js/app.js",
        "Diplomat-单文件版.html", "Diplomat-多边谈判/index.html",
    ]
    for rel in need:
        (ok if (UI / rel).exists() else bad)("存在 %s" % rel)
    n_css = len(list((UI / "ui-kit" / "components").rglob("*.css")))
    n_demo = len(list((UI / "ui-kit" / "components").rglob("demo.html")))
    n_img = len(list((UI / "Diplomat-单文件版" / "assets" / "img").glob("*.jpg")))
    # 期望值从 manifest 现算：加组件时只需要重跑 build_kit.py，不用回来改这个数。
    want_css = len(json.loads(
        (UI / "ui-kit" / "manifest.json").read_text(encoding="utf-8"))["components"])
    (ok if n_css == want_css else bad)("组件 css %d 份（应 %d）" % (n_css, want_css))
    (ok if n_demo >= 29 else bad)("组件 demo %d 份（应 ≥29）" % n_demo)
    (ok if n_img == 11 else bad)("双边牌桌图片 %d 张（应 11）" % n_img)


def main():
    print("\n[1/4] 两个牌桌")
    table("多边牌桌", "Diplomat-多边谈判/index.html?intro=0", 9511)
    table("双边牌桌", "Diplomat-单文件版/index.html?intro=0", 9512)
    table("双边牌桌打包版", "Diplomat-单文件版.html?intro=0", 9513, want_kit=False)

    print("\n[2/4] 开场引导")
    check_intro()

    print("\n[3/4] 组件库")
    check_catalog()

    print("\n[4/4] 文件")
    check_files()

    print("\n截图：%s" % SHOTS)
    if fails:
        print("\n失败 %d 项：%s" % (len(fails), fails))
        return 1
    print("\n全部通过 ✓")
    return 0


if __name__ == "__main__":
    sys.exit(main())

# -*- coding: utf-8 -*-
"""从跑着的牌桌上抓每个组件的真实 DOM，写进 components/<编号-组件名>/demo.html。

为什么用抓取而不是照着 CSS 手写标记：
    demo 就是应用此刻吐出来的那棵 DOM，class 名、嵌套、内联 style 全是真的；
    kit.css 一改，预览立刻跟着变，不会出现「示例和线上两张皮」。

抓不到 / 需要运行时状态的组件（提交 loader、战报、错误横幅、事件卡…）
不在这里生成，手写在各自的 demo.html 里，见 build_catalog.py 的 MANUAL 列表。

用法（先起静态服务：cd UI && python -m http.server 8010）：
    python ui-kit/tools/capture.py
"""
import json
import re
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(Path(__file__).resolve().parent))
from cdp import Browser, encode_url  # noqa: E402

UI = ROOT / "UI"
KIT = UI / "ui-kit"
BASE = "http://127.0.0.1:8010/"

# 每个组：一次页面加载里把 setup 跑完，然后依次抓 ids 里的组件。
#   sel    —— 组件根节点选择器
#   frame  —— 预览框尺寸 [宽, 高]
#   scale  —— 预览缩放（页面级组件才用）
#   hover  —— 先真实悬停到这个选择器上
#   prep   —— 抓之前执行的 JS
GROUPS = [
    {
        "page": "Diplomat-多边谈判/index.html?intro=0",
        "setup": [],
        "items": [
            {"id": "04-layout", "sel": ".app-shell", "frame": [1400, 880], "scale": 0.56},
            {"id": "06-sidebar-collapse", "sel": ".app-shell", "frame": [1400, 880], "scale": 0.56,
             "prep": "document.querySelector('.workspace').classList.add('strategy-collapsed')",
             "after": "document.querySelector('.workspace').classList.remove('strategy-collapsed')"},
            {"id": "08-topbar", "sel": ".topbar", "frame": [1400, 100]},
            {"id": "09-topicbar", "sel": ".topicbar", "frame": [700, 100]},
            {"id": "10-strategy", "sel": "#strategyPanel", "frame": [270, 780]},
            {"id": "11-strategy-flat", "sel": "#strategyPanel", "frame": [270, 780]},
            {"id": "12-strategy-cards", "sel": "#strategyCards", "frame": [270, 780]},
            {"id": "13-card-detail", "sel": "#cardDetail", "frame": [380, 520],
             "hover": ".strategy-card", "strip": ["left", "top"]},
            {"id": "16-coach", "sel": "#coachPanel", "frame": [340, 460],
             "click": ".coach-head"},
            {"id": "17-dialogue", "sel": "#dialogueScroll", "frame": [860, 660]},
            {"id": "19-situation-flat", "sel": "#situationPanel", "frame": [340, 780]},
            {"id": "27-fab", "sel": ".report-fab", "frame": [180, 180]},
            {"id": "28-toast", "sel": "#toast", "frame": [380, 110],
             "prep": "var t=document.querySelector('#toast');"
                     "t.textContent='本轮行动点不足，请等下一轮';"
                     "t.classList.add('show')"},
            {"id": "33-target-bar", "sel": "#targetBar", "frame": [800, 130]},
            {"id": "35-topbar-tools", "sel": ".brand-tools", "frame": [280, 56]},
        ],
    },
    {
        "page": "Diplomat-多边谈判/index.html?intro=0",
        "setup": [("click", ".report-fab")],
        "items": [
            {"id": "26-quote-board", "sel": ".quote-board", "frame": [920, 700]},
            {"id": "25-clause-board", "sel": ".clause-board", "frame": [860, 470]},
            {"id": "30-glide-select", "sel": ".glide-select", "frame": [340, 70]},
            {"id": "22-quote-submit", "sel": ".fx-submit", "frame": [240, 70]},
            {"id": "21-modal", "sel": "#modalOverlay", "frame": [1020, 800], "scale": 0.72},
        ],
    },
    {
        "page": "Diplomat-多边谈判/index.html?intro=0",
        "setup": [("click", "[data-action=show-tree]")],
        "items": [
            {"id": "24-tree-drawer", "sel": "#treeDrawer", "frame": [560, 840], "scale": 0.8},
        ],
    },
    {
        "page": "Diplomat-多边谈判/index.html?intro=0",
        "setup": [("click", ".event-button")],
        "items": [
            {"id": "29-aux-content", "sel": "#modalContent", "frame": [680, 480]},
        ],
    },
    {
        "page": "Diplomat-多边谈判/index.html?intro=0&demo=1",
        "setup": [],
        "wait_for": ".demo-badge",
        "settle": 3.5,
        "items": [
            {"id": "31-demo-badge", "sel": ".demo-badge", "frame": [260, 70]},
        ],
    },
]

GRAB = r"""
(function(sel, strip){
  var e = document.querySelector(sel);
  if (!e) return JSON.stringify({ok:false, why:'not found'});
  var c = e.cloneNode(true);
  if (strip && strip.length) {
    var nodes = [c].concat(Array.prototype.slice.call(c.querySelectorAll('[style]')));
    nodes.forEach(function(n){
      strip.forEach(function(p){ try { n.style.removeProperty(p); } catch(err){} });
    });
  }
  return JSON.stringify({ok:true, len:c.outerHTML.length, html:c.outerHTML});
})(%s, %s)
"""


def capture_page(browser, group):
    url = BASE + encode_url(group["page"])
    browser.ws.eval("location.href = %s" % json.dumps(url))
    wait_for = group.get("wait_for", ".strategy-card")
    # 等页面就绪
    end = time.time() + 25
    while time.time() < end:
        try:
            if browser.ws.eval("document.querySelectorAll(%s).length || 0"
                               % json.dumps(wait_for)) > 0:
                break
        except Exception:
            pass
        time.sleep(0.4)
    time.sleep(group.get("settle", 1.2))

    for action in group["setup"]:
        kind, target = action
        if kind == "click":
            browser.ws.click_sel(target)
        elif kind == "hover":
            browser.ws.hover_sel(target)
        time.sleep(1.0)

    written = []
    for item in group["items"]:
        cid = item["id"]
        if item.get("prep"):
            browser.ws.eval("(function(){%s})()" % item["prep"])
            time.sleep(0.25)
        if item.get("click"):
            browser.ws.click_sel(item["click"])
            time.sleep(0.9)
        if item.get("hover"):
            browser.ws.hover_sel(item["hover"])
            time.sleep(0.7)

        res = json.loads(browser.ws.eval(GRAB % (json.dumps(item["sel"]),
                                                 json.dumps(item.get("strip") or []))))
        if not res.get("ok"):
            print("  ✗ %-24s %s 没找到" % (cid, item["sel"]))
        else:
            folder = KIT / "components" / cid
            folder.mkdir(parents=True, exist_ok=True)
            (folder / "demo.html").write_text(res["html"] + "\n", encoding="utf-8")
            written.append((cid, res["len"]))
            print("  ✓ %-24s %7d 字符  %s" % (cid, res["len"], item["sel"]))

        if item.get("after"):
            browser.ws.eval("(function(){%s})()" % item["after"])
        if item.get("click") and cid in ("21-modal",):
            pass

    return written


def main():
    browser = Browser(BASE + encode_url("Diplomat-多边谈判/index.html?intro=0"),
                      port=9491, size="1600,1000")
    browser.ws.call("Runtime.enable")
    total = 0
    try:
        for gi, group in enumerate(GROUPS, 1):
            print("== 组 %d/%d  %s" % (gi, len(GROUPS), group["page"]))
            total += len(capture_page(browser, group))

        # 图标 sprite
        svg = browser.ws.eval(
            "(function(){var e=document.querySelector('.svg-defs');"
            "return e? e.outerHTML : ''})()")
        if svg:
            d = KIT / "icons"
            d.mkdir(parents=True, exist_ok=True)
            (d / "icons.svg").write_text(svg + "\n", encoding="utf-8")
            print("== 图标 sprite: %d 个 symbol，%d 字符" %
                  (svg.count("<symbol"), len(svg)))
    finally:
        browser.close()

    print("\n共写入 %d 个 demo.html" % total)
    return 0


if __name__ == "__main__":
    sys.exit(main())

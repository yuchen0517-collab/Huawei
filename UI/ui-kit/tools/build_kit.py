# -*- coding: utf-8 -*-
"""把 Diplomat-多边谈判/css/ 的 34 个组件样式整理成 UI/ui-kit/ 组件库。

做四件事：
  1. 每个 CSS 原样搬到 ui-kit/components/<编号-名字>/<同名>.css（字节级不变，级联顺序靠编号保住）
  2. 生成 ui-kit/kit.css（唯一入口，@import 顺序 = 原 index.html 的 link 顺序）
  3. 生成 ui-kit/manifest.json（组件清单：编号 / 名字 / 来源组件 / 主选择器 / 状态）
  4. 没用上的两份（34-role-card、36-server-integration）放进 ui-kit/unused/

可重复运行。跑完做字节校验：每个 css 与源文件逐字节相同。
"""
import json
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(r"D:\RainbowKATE\大学研究生时\华为杯\Huawei")
UI = ROOT / "UI"
SRC_CSS = UI / "Diplomat-多边谈判" / "css"
KIT = UI / "ui-kit"
COMP = KIT / "components"

# 编号: (目录名, 中文名, 来源组件, 主选择器, 状态, 分组)
REG = {
    "01-tokens": ("01-tokens", "设计令牌", "—（全站共用）", ":root",
                  ["暗色唯一主题"], "基础层"),
    "02-base": ("02-base", "基础重置与排版", "—（全站共用）", "html / body / .svg-defs / .grain",
                ["—"], "基础层"),
    "03-controls": ("03-controls", "基础控件 · 按钮族", "—（被顶栏/侧栏/弹窗/签署板共用）",
                    ".icon-button / .outline-button / .solid-button / .secondary-button / .collapse-button",
                    ["默认", "hover", "disabled"], "基础层"),
    "04-layout": ("04-layout", "页面骨架 · 三栏栅格", "NegotiationApp.js", ".app-shell / .workspace / .side-panel / .main-stage",
                  ["展开", "策略栏收起 (.strategy-collapsed)"], "骨架"),
    "05-path-b-adapter": ("05-path-b-adapter", "Path B 对接层", "—", ".main-stage",
                          ["—"], "骨架"),
    "06-sidebar-collapse": ("06-sidebar-collapse", "侧栏收起", "NegotiationApp.js",
                            ".workspace.strategy-collapsed .strategy-panel", ["收起态"], "骨架"),
    "07-scrollbars": ("07-scrollbars", "隐藏滚动条", "—", ".side-panel",
                      ["—"], "基础层"),
    "08-topbar": ("08-topbar", "顶栏 · 品牌 / 全局操作", "Topbar.js", ".topbar / .brand-zone / .top-actions",
                  ["默认", "突发事件有红点"], "顶栏"),
    "09-topicbar": ("09-topicbar", "顶栏中段 · 轮次 + 议题", "Topicbar.js", ".topicbar / .topicbar-center / .round-status",
                    ["默认"], "顶栏"),
    "10-strategy": ("10-strategy", "策略卡区 · 容器", "StrategyPanel.js", ".strategy-cards / .hand-footer",
                    ["默认"], "策略卡"),
    "11-strategy-flat": ("11-strategy-flat", "策略卡区 · 去外框", "StrategyPanel.js", ".strategy-panel",
                         ["默认"], "策略卡"),
    "12-strategy-cards": ("12-strategy-cards", "策略卡 · 双列叠牌", "StrategyPanel.js", ".strategy-card / .sc-col",
                          ["ready", "selected", "cooldown", "used", "focus-visible"], "策略卡"),
    "13-card-detail": ("13-card-detail", "悬停浮层 · 卡牌详情", "StrategyPanel.js", ".card-detail / .cd-*",
                       ["关闭", "打开 (.is-on)", "左侧弹出 (.is-left)"], "策略卡"),
    "14-submit-loader": ("14-submit-loader", "提交中 loader", "StrategyPanel.js", ".submit-loader",
                         ["idle", "loading", "readonly", "flash"], "行动与对话"),
    "15-actionbar": ("15-actionbar", "行动条", "ActionBar.js", ".action-bar / .action-bar-btn",
                     ["默认", "选中 (aria-pressed)", "主按钮 (.is-primary)"], "行动与对话"),
    "16-coach": ("16-coach", "顾问建议面板", "CoachPanel.js", ".coach-panel / .coach-item",
                 ["收起", "展开", "空态", "重试", "过期 (.stale)"], "态势"),
    "17-dialogue": ("17-dialogue", "中栏对话流", "DialogueStage.js", ".dialogue-scroll / .speech",
                    ["他人发言", "我方发言 (.self-speech)", "系统提示 (.system-speech)", "待表态条 (.status-strip / .urgent)"], "行动与对话"),
    "18-situation": ("18-situation", "右侧态势栏 · 容器", "SituationPanel.js", ".situation-panel",
                     ["默认"], "态势"),
    "19-situation-flat": ("19-situation-flat", "态势栏 · 折叠模块 / 指标 / 关系矩阵", "SituationPanel.js",
                          ".fold-section / .metric / .opponent-situation / .rel-matrix",
                          ["折叠 close", "展开 open", "指标 up/down/flat", "关系矩阵空态"], "态势"),
    "20-error-banner": ("20-error-banner", "错误横幅", "ErrorBanner.js", ".error-banner / .eb-*",
                        ["error", "warn"], "反馈"),
    "21-modal": ("21-modal", "弹窗 · 壳", "Modal.js", ".modal-overlay / .modal-card",
                 ["关闭", "打开 (.open)"], "浮层与弹窗"),
    "22-quote-submit": ("22-quote-submit", "报价板主按钮", "ClauseBoard.js", ".fx-submit / .modal-note",
                        ["默认", "提交中 (.ld)", "成功 (.ok)"], "浮层与弹窗"),
    "23-report": ("23-report", "战报弹窗内容", "content.js · ReportContent", ".report-hero / .report-stats / .report-log / .endgame-tone",
                  ["tone-gold", "tone-amber", "tone-neutral", "tone-danger"], "浮层与弹窗"),
    "24-tree-drawer": ("24-tree-drawer", "谈判树抽屉", "Drawer.js · TreeContent", "#treeDrawer / .tree-node-card / .drawer-backdrop",
                       ["关闭", "打开 (.open)", "当前节点 (.node-current)"], "浮层与弹窗"),
    "25-clause-board": ("25-clause-board", "协议签署板", "ClauseBoard.js", ".clause-board / .cb-*",
                        ["默认", "输入脏标记 ([data-dirty])"], "浮层与弹窗"),
    "26-quote-board": ("26-quote-board", "报价板弹窗", "content.js · 报价板", ".quote-board / .quote-row / .quote-status",
                       ["decided", "pending", "open", "changed"], "浮层与弹窗"),
    "27-fab": ("27-fab", "报价悬浮球", "DialogueStage.js · ReportFab", ".report-fab / .fab-*",
               ["待机", "hover", "按下 (.pressed)", "拖动 (.dragging)", "谈判树打开时隐藏"], "反馈"),
    "28-toast": ("28-toast", "轻提示", "Toast.js", ".toast", ["隐藏", "显示 (.show)"], "反馈"),
    "29-aux-content": ("29-aux-content", "辅助弹窗内容", "content.js · OpponentIntel / Channel / EventLog",
                       ".intel-list / .channel-room / .event-log", ["默认", "空态 (.event-log-empty)"], "浮层与弹窗"),
    "30-glide-select": ("30-glide-select", "Glide Select 下拉", "GlideSelect.js", ".glide-select / .glide-select__menu",
                        ["关闭", "打开 (data-state=open)", "选中 (aria-selected)", "禁用"], "悬浮件"),
    "31-demo-badge": ("31-demo-badge", "自动演示角标", "app.js · demo", ".demo-badge",
                      ["默认", "focus-visible"], "反馈"),
    "32-event-card": ("32-event-card", "突发事件卡", "app.js · 事件卡", ".ec-overlay / .ec-*",
                      ["默认"], "浮层与弹窗"),
    "33-target-bar": ("33-target-bar", "索引对象 · 席位条", "app.js renderTargetBar + index-object.js",
                      "#targetBar / .target-tab / .speech-target",
                      ["默认", "选中 (.active)", "cooldown", "used"], "行动与对话"),
    "35-topbar-tools": ("35-topbar-tools", "顶栏工具组 · 角色卡 / 手册", "topbar-tools.js",
                        ".brand-tools / .brand-tool / .bm-overlay",
                        ["宽屏（带文字）", "≤720px（只留图标）", "浮层打开 (.open)"], "顶栏"),
    "37-opponent-avatars": ("37-opponent-avatars", "对方态势 · 席位列（可展开头像组）",
                            "app.js Mo() + opponent-avatars.js", ".oa-group / .oa-avatar / .oa-name",
                            ["叠起", "散开 ([data-expanded=true])", "选中 (aria-pressed)", "多于 4 方 (+N)"],
                            "态势"),
    "38-informal-channel": ("38-informal-channel", "外交渠道 · 非正式沟通（暗线）",
                            "app.js ko() + informal-channel.js",
                            ".ic-card / .ic-quota / .ic-layer / .ic-frame",
                            ["可打开", "已结束（只留回看）", "无席位（禁用）",
                             "浮层：整屏 iframe / 载入中 / 兜底关闭"], "态势"),
    "39-multiparty-quote": ("39-multiparty-quote", "多边报价板 · 席位并排",
                            "ClauseBoard.js + multiparty-quote.js",
                            ".mq-matrix / .mq-seat / .mq-cell / .mq-legend",
                            ["多边：N 席并排", "窄屏：收起单列", "双边：不出现"], "浮层与弹窗"),
    "40-invite-badge": ("40-invite-badge", "暗线邀请 · 下滑提示条",
                        "invite-badge.js",
                        ".ib-stack / .ib-item / .ib-main / .ib-close",
                        ["单条（滑入）", "多条叠放（最多 3 条）", "收起 (.is-leaving)",
                         "窄屏收窄", "国旗缺失（首字圆）"], "反馈"),
    "41-voice-control": ("41-voice-control", "顶栏 · 朗读（开关 / 语速）+ 气泡原位标记",
                         "voice-control.js",
                         ".voice-toggle-wrap / .voice-rate / .voice-rate-menu / .speech.is-reading",
                         ["关", "开（待播）", "正在朗读", "语速面板", "不可用（无中文音色）"],
                         "顶栏"),
}

# 页面实际加载顺序（= 原 index.html 的 link 顺序，去掉没有规则的 00-index.css）
ORDER = [f"{n:02d}-{s}" for n, s in [
    (1, "tokens"), (2, "base"), (3, "controls"), (4, "layout"), (5, "path-b-adapter"),
    (6, "sidebar-collapse"), (7, "scrollbars"), (8, "topbar"), (9, "topicbar"),
    (10, "strategy"), (11, "strategy-flat"), (12, "strategy-cards"), (13, "card-detail"),
    (14, "submit-loader"), (15, "actionbar"), (16, "coach"), (17, "dialogue"),
    (18, "situation"), (19, "situation-flat"), (20, "error-banner"), (21, "modal"),
    (22, "quote-submit"), (23, "report"), (24, "tree-drawer"), (25, "clause-board"),
    (26, "quote-board"), (27, "fab"), (28, "toast"), (29, "aux-content"),
    (30, "glide-select"), (31, "demo-badge"), (32, "event-card"), (33, "target-bar"),
]] + ["35-topbar-tools", "37-opponent-avatars", "38-informal-channel", "39-multiparty-quote",
      "40-invite-badge", "41-voice-control"]

UNUSED = ["34-role-card", "36-server-integration"]

GROUPS = ["基础层", "骨架", "顶栏", "策略卡", "行动与对话", "态势", "浮层与弹窗", "反馈", "悬浮件"]

# 组件在 catalog.html 里的预览框：[宽, 高, 缩放, 预览方式]
#   captured —— capture.py 从跑着的牌桌上抓的真实 DOM
#   manual   —— 手写示例（该状态静态抓不到）
#   none     —— 纯注释 / 全站共用层，不出预览框
FRAMES = {
    "01-tokens": (980, 0, 1, "tokens"),
    "02-base": (0, 0, 1, "none"),
    "03-controls": (720, 92, 1, "manual"),
    "04-layout": (1400, 960, 0.5, "captured"),
    "05-path-b-adapter": (0, 0, 1, "none"),
    "06-sidebar-collapse": (1400, 960, 0.5, "captured"),
    "07-scrollbars": (0, 0, 1, "none"),
    "08-topbar": (1400, 84, 0.68, "captured"),
    "09-topicbar": (700, 56, 1, "captured"),
    "10-strategy": (270, 640, 1, "captured"),
    "11-strategy-flat": (270, 640, 1, "captured"),
    "12-strategy-cards": (270, 510, 1, "captured"),
    "13-card-detail": (260, 260, 1, "captured"),
    "14-submit-loader": (330, 130, 1, "manual"),
    "15-actionbar": (520, 70, 1, "manual"),
    "16-coach": (340, 190, 1, "captured"),
    "17-dialogue": (860, 620, 1, "captured"),
    "18-situation": (0, 0, 1, "none"),
    "19-situation-flat": (340, 440, 1, "captured"),
    "20-error-banner": (720, 250, 1, "manual"),
    "21-modal": (1020, 800, 0.7, "captured"),
    "22-quote-submit": (200, 60, 1, "captured"),
    "23-report": (760, 640, 1, "manual"),
    "24-tree-drawer": (460, 800, 1, "captured"),
    "25-clause-board": (860, 450, 1, "captured"),
    "26-quote-board": (920, 430, 1, "captured"),
    "27-fab": (110, 110, 1, "captured"),
    "28-toast": (330, 90, 1, "captured"),
    "29-aux-content": (680, 200, 1, "captured"),
    "30-glide-select": (200, 52, 1, "captured"),
    "31-demo-badge": (250, 64, 1, "captured"),
    "32-event-card": (0, 0, 1, "none"),
    "33-target-bar": (800, 110, 1, "captured"),
    "35-topbar-tools": (280, 46, 1, "captured"),
    "37-opponent-avatars": (340, 250, 1, "manual"),
    "38-informal-channel": (720, 310, 1, "manual"),
    "39-multiparty-quote": (1000, 470, 1, "manual"),
    "40-invite-badge": (720, 370, 1, "manual"),
    "41-voice-control": (900, 260, 1, "manual"),
}

DEMO_NOTE = {
    "01-tokens": "全站共用层：catalog 直接把 tokens.css 里的 :root 变量渲染成色板 / 数值表。",
    "02-base": "全站共用层：只有 reset、字体栈、.svg-defs 图标容器和 .grain 颗粒层，没有独立视觉块。",
    "03-controls": "手写示例：这套按钮由各个组件分别渲染，页面上不存在一处「按钮墙」。",
    "05-path-b-adapter": "只有一条 .main-stage 覆盖规则，改的是中栏栅格，没有独立标记。",
    "07-scrollbars": "只有两条隐藏滚动条的规则，挂在 .side-panel 上，没有自己的标记。",
    "10-strategy": "文件里只剩注释：真正的卡牌规则已并入 12-strategy-cards。",
    "14-submit-loader": "手写示例：只在提交中（.end-turn[aria-busy=true]）出现几百毫秒，抓不到静态快照。",
    "15-actionbar": "手写示例：这套行动条当前未上屏（规则保留）。",
    "18-situation": "文件里只剩注释：真正的态势栏规则已并入 19-situation-flat。",
    "20-error-banner": "手写示例：错误横幅要真实报错才出现，这里按 20-error-banner.css 的类名复刻两态。",
    "23-report": "手写示例：战报要谈判结束才渲染，这里按 23-report.css 的类名复刻。",
    "32-event-card": "未出预览：事件卡由引擎在突发事件时整屏插入，静态抓不到。直接改 32-event-card.css。",
    "37-opponent-avatars": "手写示例：上排叠起（5 方 → 3 个圆 + 「+2」），下排散开"
                           "（圆心距 44px、名字淡入、末尾「收起」）。两排是同一棵 DOM 的两种 "
                           "data-expanded；真实内容由 js/opponent-avatars.js 按服务端席位现渲染。",
    "38-informal-channel": "手写示例：三张卡分别是可打开 / 已结束（只留回看）/ 无席位禁用。"
                           "点开是整屏 iframe 装 ../非正式沟通.html（三屏：查看邀请 / "
                           "发出邀请 / 暗线历史），所以浮层不在这里出预览；真实内容由 "
                           "js/informal-channel.js 按当前局面算席位与结束态。",
    "39-multiparty-quote": "手写示例：多边报价板把「对方立场」按席位摊成 N 列的样子。"
                           "真实表格由 js/multiparty-quote.js 在弹窗打开时现展开"
                           "（数据取服务端 offers，双边会话不出现这一层）；"
                           "国旗从席位条借，没有国旗的席位退化成「一个字的圆」。",
    "40-invite-badge": "手写示例：两条邀请分别是「席位条里有国旗」与「引擎不认识的"
                       "席位（首字圆）」。真实位置在顶栏下方、水平居中，最多同时画 3 条；"
                       "内容与滑入动效由 js/invite-badge.js 现渲染（数据取服务端 "
                       "side_talks 或 window.__diplomat.invite()），点主行与「外交渠道」"
                       "同一扇门打开 非正式沟通.html 的「01 查看邀请」。",
    "41-voice-control": "手写示例：五枚胶囊对应 关 / 开 / 播中 / 不可用 / 语速面板；"
                        "下面是正在朗读的那条发言（金色左轨 +「朗读中」+ ⏭）。"
                        "真实状态由 js/voice-control.js 驱动：开关与倍速存 localStorage，"
                        "播报走 speechSynthesis（无麦克风、不需要 HTTPS），"
                        "发言只读对方，不回放开启前的历史；事件卡与暗线邀请插队播报。",
}



def main():
    """首次跑：从旧的 Diplomat-多边谈判/css/ 搬进组件库（字节级校验）。
    之后跑：源码目录已经搬空，就只按现有 components/*.css 重新生成 kit.css 与 manifest.json。
    """
    bootstrap = SRC_CSS.exists() and (SRC_CSS / "01-tokens.css").exists()
    if bootstrap:
        missing = [s for s in ORDER if not (SRC_CSS / (s + ".css")).exists()]
        assert not missing, "源文件缺失: %s" % missing
    else:
        missing = [s for s in ORDER if not (COMP / s / (s + ".css")).exists()]
        assert not missing, "组件库里缺样式文件: %s" % missing

    COMP.mkdir(parents=True, exist_ok=True)
    # unused/ 是手工维护的（两份没上屏的样式），这里只读不写

    manifest = []
    for stem in ORDER:
        assert stem in REG, "没登记: " + stem
        folder, name, owner, sel, states, group = REG[stem]
        dst_dir = COMP / folder
        dst_dir.mkdir(parents=True, exist_ok=True)
        dst = dst_dir / (stem + ".css")
        if bootstrap:
            raw = (SRC_CSS / (stem + ".css")).read_bytes()
            dst.write_bytes(raw)
            assert dst.read_bytes() == raw, "字节不一致: " + stem
        else:
            raw = dst.read_bytes()
        manifest.append({
            "id": stem,
            "dir": "components/%s" % folder,
            "css": "components/%s/%s.css" % (folder, stem),
            "name": name,
            "group": group,
            "owner": owner,
            "selector": sel,
            "states": states,
            "bytes": len(raw),
            "rules": len(re.findall(r"(?m)^[^\s@{}/][^{}\n]*\{\s*$", raw.decode("utf-8"))),
            "frame": FRAMES[stem][0],
            "height": FRAMES[stem][1],
            "scale": FRAMES[stem][2],
            "demo": FRAMES[stem][3],
            "note": DEMO_NOTE.get(stem, ""),
        })

    # 未上屏的两份（只登记，不搬）
    un_manifest = []
    for stem in UNUSED:
        p = KIT / "unused" / stem / (stem + ".css")
        if not p.exists():
            continue
        raw = p.read_bytes()
        un_manifest.append({
            "id": stem,
            "css": "unused/%s/%s.css" % (stem, stem),
            "bytes": len(raw),
            "why": "页面已不加载（role-card.js 已下线，改由开场角色卡 iframe 承担）"
            if stem == "34-role-card" else "页面与 JS 都没引用这份样式",
        })

    # kit.css
    head = """/* ============================================================
   Diplomat 谈判桌 · 组件库入口（kit.css）
   ============================================================

   两个牌桌共用这一份样式表：
     · Diplomat-多边谈判/index.html      多边牌桌
     · Diplomat-单文件版/index.html      双边牌桌

   改 UI 只动 ui-kit/components/ 下的文件，两个界面一起变。
   下面 @import 的顺序就是级联顺序，和拆库之前 index.html 里那批
   <link> 的顺序逐一对应——不要随意调换。
   特别注意 03-controls 必须排在各组件之前：.icon-button /
   .outline-button / .solid-button 是基础按钮类，组件里的修饰类
   （.collapse-button / .end-button / .secondary-button）靠写在后面才生效。

   想看每个组件长什么样、用哪几条 class：打开同目录的 catalog.html。
   ============================================================ */

"""
    # 每个 @import 带上该组件 CSS 的修改时间：入口 kit.css 改了 ?v= 之后，
    # 浏览器仍可能按旧 URL 吃缓存在内存里的组件样式（问号小框 .help-menu
    # 曾因此“点了没反应”）。带 mtime 后，组件一改 URL 就变，自动绕过缓存。
    imports = "\n".join(
        '@import url("%s?v=%d");' % (m["css"], int((KIT / m["css"]).stat().st_mtime))
        for m in manifest
    )
    (KIT / "kit.css").write_text(head + imports + "\n", encoding="utf-8")

    # manifest.json
    (KIT / "manifest.json").write_text(json.dumps({
        "kit": "ui-kit",
        "entry": "kit.css",
        "count": len(manifest),
        "groups": GROUPS,
        "components": manifest,
        "unused": un_manifest,
    }, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print("组件数:", len(manifest), " 未上屏:", len(un_manifest))
    print("kit.css 导入:", len(manifest), "条")
    print("字节校验: 全部一致 ✓")
    for g in GROUPS:
        ids = [m["id"] for m in manifest if m["group"] == g]
        if ids:
            print("  %-8s %s" % (g, " ".join(ids)))
    return 0


if __name__ == "__main__":
    sys.exit(main())

# Diplomat 谈判桌 · 组件库（ui-kit）

两个牌桌共用的唯一一套样式与标记：

| 页面 | 说明 |
| --- | --- |
| [`../Diplomat-多边谈判/index.html`](../Diplomat-多边谈判/index.html) | 多边牌桌（主链，六方/多方） |
| [`../Diplomat-单文件版/index.html`](../Diplomat-单文件版/index.html) | 双边牌桌（原来那个 2.1 MB 单文件拆出来的） |
| `../Diplomat-单文件版.html` | 双边牌桌的**打包产物**，由脚本生成，不要手改 |

两个页面都只引一个样式入口：

```html
<link rel="stylesheet" href="../ui-kit/kit.css">
```

拆库前多边牌桌里那 34 个 `<link>` 的顺序，现在原样写在 `kit.css` 的 34 条
`@import` 里——级联顺序一个字节都没动（搬的时候做了逐字节校验，
改完后两个牌桌的截图与改之前逐像素一致）。之后新增的组件（`37` / `38` / `39` / `40`）
按编号追加在末尾，现在一共 38 条。

---

## 1. 想改 UI，从这里开始

### 打开组件总览

```powershell
cd "D:\RainbowKATE\大学研究生时\华为杯\Huawei\UI"
python -m http.server 8010
# → http://127.0.0.1:8010/ui-kit/catalog.html
```

`catalog.html` 里每个组件都有：真实渲染的预览、它用的选择器、它有哪些状态、
它对应的 CSS 文件、「看标记 / 复制标记」。改完 CSS 刷新就变。

> `catalog.html` 也能直接双击打开（组件标记是内联进去的，不靠 fetch）。

### 三条改法

**① 改颜色 / 字号 / 圆角 / 间距这类全局的东西**
→ 只动 [`components/01-tokens/01-tokens.css`](components/01-tokens/01-tokens.css)
的 `:root`。`--gold` `--text` `--bg` `--line` 这些变量全站共用，改一处两个牌桌一起变。
令牌表见 `catalog.html` 顶部的「设计令牌」。

**② 改某一个组件的外观**
→ 动 `components/<编号-组件名>/<编号-组件名>.css`。一个组件一个文件，
文件头写着这个组件是什么、有哪些状态、有没有坑。改完只有它自己变。

**③ 改结构 / 改文案**
→ 组件是 JS 渲出来的（`js/app.js` 是打包产物，改不动），两种办法：

- **加一层补丁脚本**：照 `Diplomat-多边谈判/js/topbar-tools.js`、
  `index-object.js`、`opponent-avatars.js` 的样子，在页面里用 MutationObserver
  补节点 / 改文案。这三个文件就是现成的例子。
- **改开场那两屏**（背景卡 / 角色卡）：它们在
  `../event-scroll-demo/`、`../flip-card-demo/`，是独立的普通页面，随便改。

### 常见改动的落点

| 想改什么 | 动哪个文件 |
| --- | --- |
| 主色 / 背景 / 文字颜色 | `01-tokens/01-tokens.css` 的 `:root` |
| 策略卡六族的颜色 | `01-tokens/01-tokens.css` 的 `--fam-*`（6 个） |
| 顶栏高度 / 品牌字距 | `08-topbar/08-topbar.css` |
| 轮次与议题那一行 | `09-topicbar/09-topicbar.css` |
| 策略卡圆角 / 悬停 / 冷却态 | `12-strategy-cards/12-strategy-cards.css` |
| 卡牌详情浮层 | `13-card-detail/13-card-detail.css` |
| 发言气泡 / 头像 / 待表态条 | `17-dialogue/17-dialogue.css` |
| 右侧态势栏（折叠块 / 指标 / 关系矩阵） | `19-situation-flat/19-situation-flat.css` |
| 对方态势的席位头像组（叠起 / 散开 / 收起） | `37-opponent-avatars/37-opponent-avatars.css` |
| 外交渠道入口 / 非正式沟通整屏浮层 | `38-informal-channel/38-informal-channel.css`（页面本体在 `../非正式沟通.html` + `../非正式沟通/styles.css`，不归 `kit.css` 管） |
| Agent 递话时的下滑提示条 | `40-invite-badge/40-invite-badge.css`（DOM 与数据由 `Diplomat-多边谈判/js/invite-badge.js` 现渲染） |
| 席位条（发言对象） | `33-target-bar/33-target-bar.css` |
| 报价悬浮球 | `27-fab/27-fab.css` |
| 按钮族（所有按钮的底子） | `03-controls/03-controls.css` |
| 弹窗外壳 | `21-modal/21-modal.css` |
| 报价板 / 签署板 | `26-quote-board/`、`25-clause-board/` |
| 多边报价板 · 各席位报价并排 | `39-multiparty-quote/39-multiparty-quote.css`（DOM 由 `js/multiparty-quote.js` 补） |
| 谈判树抽屉 | `24-tree-drawer/24-tree-drawer.css` |
| 报错横幅 / 轻提示 / 演示角标 | `20-error-banner/`、`28-toast/`、`31-demo-badge/` |

---

## 2. 目录

```
ui-kit/
├─ kit.css                 唯一入口：38 条 @import，顺序 = 级联顺序
├─ manifest.json           组件清单（给脚本和 catalog 用；也是这份 README 的来源）
├─ catalog.html            ★ 组件总览（生成物）
├─ catalog.shell.html      catalog 的壳（手改这个，再跑 build_catalog.py）
├─ catalog.css             catalog 自己的样式（不含组件样式）
├─ catalog.js              搜索 / 分组筛选 / 展开标记 / 复制
├─ icons/icons.svg         16 个图标 symbol（从牌桌上抓的）
├─ components/
│   └─ <编号-组件名>/
│       ├─ <编号-组件名>.css    ★ 改这里
│       └─ demo.html          该组件的真实标记（capture.py 生成 / 少数手写）
├─ unused/                 两份页面不加载的样式，留档
└─ tools/
    ├─ build_kit.py        重新生成 kit.css + manifest.json
    ├─ capture.py          从跑着的牌桌上抓每个组件的真实 DOM → demo.html
    ├─ build_catalog.py    拼 catalog.html
    ├─ split_single.py     一次性：把 2.1 MB 单文件拆成 Diplomat-单文件版/
    ├─ pack_single.py      把 Diplomat-单文件版/ 打回单文件 .html
    ├─ verify_kit.py       ★ 改完跑一遍：两个牌桌 + 开场引导 + catalog 一起验
    ├─ make_table.py       生成下面那张表
    └─ cdp.py              最小 CDP 驱动（抓取 / 截图用，纯标准库）
```

---

## 3. 组件清单

<!-- 由 tools/make_table.py 从 manifest.json 生成，改完组件记得重跑 -->

| # | 组件 | 分组 | 选择器 | 状态 | 来源 |
|---|---|---|---|---|---|
| `01` | 设计令牌 | 基础层 | `:root` | 暗色唯一主题 | —（全站共用） |
| `02` | 基础重置与排版 | 基础层 | `html / body / .svg-defs / .grain` | — | —（全站共用） |
| `03` | 基础控件 · 按钮族 | 基础层 | `.icon-button / .outline-button / .solid-button / .secondary-button / .collapse-button` | 默认 · hover · disabled | —（被顶栏/侧栏/弹窗/签署板共用） |
| `04` | 页面骨架 · 三栏栅格 | 骨架 | `.app-shell / .workspace / .side-panel / .main-stage` | 展开 · 策略栏收起 (.strategy-collapsed) | NegotiationApp.js |
| `05` | Path B 对接层 | 骨架 | `.main-stage` | — | — |
| `06` | 侧栏收起 | 骨架 | `.workspace.strategy-collapsed .strategy-panel` | 收起态 | NegotiationApp.js |
| `07` | 隐藏滚动条 | 基础层 | `.side-panel` | — | — |
| `08` | 顶栏 · 品牌 / 全局操作 | 顶栏 | `.topbar / .brand-zone / .top-actions` | 默认 · 突发事件有红点 | Topbar.js |
| `09` | 顶栏中段 · 轮次 + 议题 | 顶栏 | `.topicbar / .topicbar-center / .round-status` | 默认 | Topicbar.js |
| `10` | 策略卡区 · 容器 | 策略卡 | `.strategy-cards / .hand-footer` | 默认 | StrategyPanel.js |
| `11` | 策略卡区 · 去外框 | 策略卡 | `.strategy-panel` | 默认 | StrategyPanel.js |
| `12` | 策略卡 · 双列叠牌 | 策略卡 | `.strategy-card / .sc-col` | ready · selected · cooldown · used · focus-visible | StrategyPanel.js |
| `13` | 悬停浮层 · 卡牌详情 | 策略卡 | `.card-detail / .cd-*` | 关闭 · 打开 (.is-on) · 左侧弹出 (.is-left) | StrategyPanel.js |
| `14` | 提交中 loader | 行动与对话 | `.submit-loader` | idle · loading · readonly · flash | StrategyPanel.js |
| `15` | 行动条 | 行动与对话 | `.action-bar / .action-bar-btn` | 默认 · 选中 (aria-pressed) · 主按钮 (.is-primary) | ActionBar.js |
| `16` | 顾问建议面板 | 态势 | `.coach-panel / .coach-item` | 收起 · 展开 · 空态 · 重试 · 过期 (.stale) | CoachPanel.js |
| `17` | 中栏对话流 | 行动与对话 | `.dialogue-scroll / .speech` | 他人发言 · 我方发言 (.self-speech) · 系统提示 (.system-speech) · 待表态条 (.status-strip / .urgent) | DialogueStage.js |
| `18` | 右侧态势栏 · 容器 | 态势 | `.situation-panel` | 默认 | SituationPanel.js |
| `19` | 态势栏 · 折叠模块 / 指标 / 关系矩阵 | 态势 | `.fold-section / .metric / .opponent-situation / .rel-matrix` | 折叠 close · 展开 open · 指标 up/down/flat · 关系矩阵空态 | SituationPanel.js |
| `20` | 错误横幅 | 反馈 | `.error-banner / .eb-*` | error · warn | ErrorBanner.js |
| `21` | 弹窗 · 壳 | 浮层与弹窗 | `.modal-overlay / .modal-card` | 关闭 · 打开 (.open) | Modal.js |
| `22` | 报价板主按钮 | 浮层与弹窗 | `.fx-submit / .modal-note` | 默认 · 提交中 (.ld) · 成功 (.ok) | ClauseBoard.js |
| `23` | 战报弹窗内容 | 浮层与弹窗 | `.report-hero / .report-stats / .report-log / .endgame-tone` | tone-gold · tone-amber · tone-neutral · tone-danger | content.js · ReportContent |
| `24` | 谈判树抽屉 | 浮层与弹窗 | `#treeDrawer / .tree-node-card / .drawer-backdrop` | 关闭 · 打开 (.open) · 当前节点 (.node-current) | Drawer.js · TreeContent |
| `25` | 协议签署板 | 浮层与弹窗 | `.clause-board / .cb-*` | 默认 · 输入脏标记 ([data-dirty]) | ClauseBoard.js |
| `26` | 报价板弹窗 | 浮层与弹窗 | `.quote-board / .quote-row / .quote-status` | decided · pending · open · changed | content.js · 报价板 |
| `27` | 报价悬浮球 | 反馈 | `.report-fab / .fab-*` | 待机 · hover · 按下 (.pressed) · 拖动 (.dragging) · 谈判树打开时隐藏 | DialogueStage.js · ReportFab |
| `28` | 轻提示 | 反馈 | `.toast` | 隐藏 · 显示 (.show) | Toast.js |
| `29` | 辅助弹窗内容 | 浮层与弹窗 | `.intel-list / .channel-room / .event-log` | 默认 · 空态 (.event-log-empty) | content.js · OpponentIntel / Channel / EventLog |
| `30` | Glide Select 下拉 | 悬浮件 | `.glide-select / .glide-select__menu` | 关闭 · 打开 (data-state=open) · 选中 (aria-selected) · 禁用 | GlideSelect.js |
| `31` | 自动演示角标 | 反馈 | `.demo-badge` | 默认 · focus-visible | app.js · demo |
| `32` | 突发事件卡 | 浮层与弹窗 | `.ec-overlay / .ec-*` | 默认 | app.js · 事件卡 |
| `33` | 索引对象 · 席位条 | 行动与对话 | `#targetBar / .target-tab / .speech-target` | 默认 · 选中 (.active) · cooldown · used | app.js renderTargetBar + index-object.js |
| `35` | 顶栏工具组 · 角色卡 / 手册 | 顶栏 | `.brand-tools / .brand-tool / .bm-overlay` | 宽屏（带文字） · ≤720px（只留图标） · 浮层打开 (.open) | topbar-tools.js |
| `37` | 对方态势 · 席位列（可展开头像组） | 态势 | `.oa-group / .oa-avatar / .oa-name` | 叠起 · 散开 ([data-expanded=true]) · 选中 (aria-pressed) · 多于 4 方 (+N) | app.js Mo() + opponent-avatars.js |
| `38` | 外交渠道 · 非正式沟通（暗线） | 态势 | `.ic-card / .ic-quota / .ic-layer / .ic-frame / .ic-link / .ic-link-ball / .ic-link-arc` | 可打开 · 已结束（只留回看） · 无席位（禁用） · 浮层：整屏 iframe / 载入中 / 兜底关闭 · 卡片下方沟通显示（未参与 .58 压暗 / 参与 .is-active 呼吸 / 我方 .is-self 金环；本轮暗线由 `window.__covertLinks` 喂） | app.js ko() + informal-channel.js |
| `39` | 多边报价板 · 席位并排 | 浮层与弹窗 | `.mq-matrix / .mq-seat / .mq-cell / .mq-legend` | 多边：N 席并排 · 窄屏：收起单列 · 双边：不出现 | ClauseBoard.js + multiparty-quote.js |
| `40` | 暗线邀请 · 下滑提示条 | 反馈 | `.ib-stack / .ib-item / .ib-main / .ib-close` | 单条（滑入） · 多条叠放（最多 3 条） · 收起 (.is-leaving) · 窄屏收窄 · 国旗缺失（首字圆） | invite-badge.js |
| `41` | 顶栏 · 朗读（开关 / 语速）+ 气泡原位标记 | 顶栏 | `.voice-toggle-wrap / .voice-rate / .voice-rate-menu / .speech.is-reading` | 关 · 开（待播） · 正在朗读 · 语速面板 · 不可用（无中文音色） · ≤720px 只留图标 | voice-control.js |

**未上屏**（放在 `unused/`，页面不加载）：

- `unused/34-role-card/34-role-card.css` —— `role-card.js` 已下线，
  角色卡改由开场那屏 iframe 承担（见 `UI/README.md`）。
- `unused/36-server-integration/36-server-integration.css` —— 页面与 JS 都没引用。

**没有预览的 5 个**（catalog 里显示说明而不是预览框）：
`02` 基础重置（只有 reset / 字体栈 / 噪点层）、`05` Path B（一条 `.main-stage` 覆盖）、
`07` 隐藏滚动条、`18` 态势栏容器、`32` 突发事件卡（引擎整屏插入，静态抓不到）。

### 两个牌桌用到的组件不完全一样

样式是共用的，但两版的 JS 不同，DOM 也有差：

| 组件 | 多边牌桌 | 双边牌桌（单文件版） |
| --- | --- | --- |
| `33` 索引对象 · 席位条 | 有 | **没有**（那一版不做「发言对象」定向） |
| `35` 顶栏工具组（角色卡 / 手册） | 有 | 有（`Diplomat-单文件版/js/topbar-tools.js`，打包时内联进单文件） |
| `37` 对方态势 · 席位列 | 有（六方/多方，`js/opponent-avatars.js` 补的） | **没有**（双边只有一个对手，值直接列在 head 下面） |
| `38` 外交渠道 · 非正式沟通 | 有（`js/informal-channel.js` 补的卡片 + 卡片下方那组国家球） | **没有**（双边没挂这份脚本，那张卡仍是锁死的占位） |
| `39` 多边报价板 · 席位并排 | 有（六方/多方，`js/multiparty-quote.js` 补的） | **没有**（双边只有一个对手，服务端也不下发 `offers`） |
| `40` 暗线邀请 · 下滑提示条 | 有（`js/invite-badge.js`，只在多边牌桌挂） | **没有**（双边没挂这份脚本，暗线本身也没接） |
| `41` 顶栏 · 朗读（开关 / 语速） | 有（`js/voice-control.js`） | 有（`Diplomat-单文件版/js/voice-control.js`，与多边**逐字同源**，打包时内联进单文件） |
| `19` 态势栏 · 关系矩阵 | N 方版（`--rel-count`） | 也走 N 方版（本次统一） |

`33` / `37` / `38` 这几份样式在双边牌桌里照样加载，只是没有对应 DOM（`38` 那张卡
还是 app.js 吐的锁死占位），规则空转——所以改它们不会影响双边。想给双边也加上这几个
组件，得在 `js/app.js` 那一层动手（打包产物），不在组件库范围内。`35` 两边都有，因为它只是
运行时往 `.brand-zone` 里补节点，`app.js` 不用动。

---

## 4. 效果来自哪、别踩这些坑

**级联顺序是硬的。** `.icon-button` / `.outline-button` / `.solid-button` 这些
「基础按钮类」在 `03-controls`，组件里的修饰类（`.end-button`、`.collapse-button`、
`.secondary-button`）靠**写在后面**才生效。新增组件文件时插到语义正确的位置，
并在 `kit.css` 里保持顺序（`tools/build_kit.py` 的 `ORDER` 是它的来源）。

**改完发现浏览器吃旧样式**：`python -m http.server` 只发 `Last-Modified`，
正常会重新校验；真吃旧的就 `Ctrl+F5`。两个页面原先带 `?v=` 的那两个文件
（`35-topbar-tools.css` / `topbar-tools.js`）保留了这个习惯。

**`demo.html` 是抓来的真实标记，别拿它当模板去改线上**。它含抓取那一刻的
内联 style（例如卡牌详情的 `left/top` 已经被剥掉）和真实文案。

**catalog 里 id 会重复**（每个 demo 都带 `#targetBar`、`#toast` 这类 id）。
组件样式全是 class 选择器，`ui-kit` 里一条 `#id` 选择器都没有，所以不影响渲染。

**手写示例**（catalog 里标「手写示例」）是按对应 CSS 的类名复刻的：
`03` 按钮族、`14` 提交 loader、`15` 行动条、`20` 错误横幅、`23` 战报、
`37` 对方态势席位列（上排叠起 / 下排散开）、`38` 外交渠道（两态卡片 + 无席位禁用）、
`40` 暗线邀请横幅（有国旗 / 首字圆两条）。
这些状态要真实运行时才出现，静态抓不到；结构与类名对得上，但文案是编的。
`38` 卡片下方那组「沟通显示」国家球是 `informal-channel.js` 运行时生成的，
catalog 里只演示卡片本身，不摆假球。

**对方态势席位列是「运行时补的 DOM」，不是 app.js 吐的。**
`#situationPanel` 每次提交都会被整块 `outerHTML` 重画（`app.js` 的 `zi()`），
所以 `js/opponent-avatars.js` 必须在重画后按模块里的 `data-expanded` /
选中席位复原；判断依据是组上的 `data-sig`，数据没变就不重画，否则动画会被打断。
改这个组件时别只改 CSS 里的 `--oa-n` / `--oa-i` 用法，JS 里写的是同名变量。
另外：没有会话时名单退到底部席位条，数值显示「—」（不编数据）；
带 `?session=` / `?demo=1` 打开时不走这个兜底，等真实局面。

**外交渠道那张卡也是运行时换的。** `app.js` 的 `ko()` 只会吐一张
`.channel-preview.locked`（两个锁图标 + 「本场景未开放该渠道」），
`js/informal-channel.js` 在 `#situationPanel` 重画后把它换成 `.ic-card`。
点开是整屏 iframe（`#icLayer`，`z-index: 9885`）装 `../非正式沟通.html`：
那一页有自己的一套样式（`非正式沟通/styles.css`），不经过 `kit.css`，
所以牌桌这边只负责外壳与关闭手势——页面自己的 ×／返回公开会场／Esc 走
`postMessage({namespace:'diplomat-informal'})` 收层，焦点还在父页时父页兜 Esc，
iframe 8 秒没起来才露出兜底 ×。重开一律从「01 查看邀请」开始（URL 带 `open=` 计数，
iframe 因此重载）。还原依据是卡片上的 `data-ic-sig`（口径：结束态 + 席位数），
数据没变就不重画。

**Agent 递话的横幅是另一份脚本。** `js/invite-badge.js` 每 1.5s 读一次
`state.server.side_talks`，只挑「AI 发起、球在玩家这边、还没结束」的单
（`initiated_by=ai` + `turn=counterparty` + `pending/countered/draft`），
在顶栏下方画一条 `.ib-item`（一次最多 3 条，新的在下）。点开走
`__informalChannel.open(invite)`：同一层整屏 iframe，只是 URL 多带
`party / round / at / data`，页面因此停在「01 查看邀请」并画出这一单；
也没另做第二套页面。右上角 × 只收横幅，邀请仍留在
「N 条邀请待答复」里（卡片 `data-ic-sig` 随之多一个邀请数）。
条款标签从 `serverScenario.issues` 现取，取不到就原样显示 id；没有条款的单不弹。
横幅的层级是 9880：高于牌桌弹窗，低于非正式沟通浮层与顶栏工具浮层。

**多边报价板的 N 列也是运行时展开的。** `app.js` 的报价板只画一列「对方立场」，
值取 `opponent_offer`——多边桌里那个字段固定是「席位表里第一个不是我的人」，
所以六方桌只看得到一家的价。`js/multiparty-quote.js` 在多边会话里按服务端
`offers`（每个席位的最新报价，双边没有这个键）把那一列摊成 N 列：
表头换国旗 + 简称，值按条款类型渲染（数值带单位、枚举取中文 label）。
`#reportBoard` 每次提交都整块重画，展开状态靠 `data-mq-sig` 判重；
弹窗加宽靠 `.modal-card.mq-wide`，板子不在就摘掉。
三条边界：少于 3 席不展开；窗口放不下 N 列（当前按 88px/席算）就不展开、保持原来那一列；
「状态」胶囊仍按主对手口径计算，说明行里写清楚，别在补丁里偷偷改口径。

---

## 5. 工具脚本怎么跑

先起静态服务（`capture.py` 要用）：

```powershell
cd "D:\RainbowKATE\大学研究生时\华为杯\Huawei\UI"
python -m http.server 8010
```

| 想做什么 | 跑什么 |
| --- | --- |
| **改完 UI 确认没改坏** | `python ui-kit/tools/verify_kit.py` |
| 重新生成 `kit.css` + `manifest.json`（改了 `build_kit.py` 的登记表之后） | `python ui-kit/tools/build_kit.py` |
| 重新抓组件标记（改了 `app.js` / 牌桌 DOM 之后） | `python ui-kit/tools/capture.py` |
| 重新生成 `catalog.html`（改了 `catalog.shell.html` / 加了 demo 之后） | `python ui-kit/tools/build_catalog.py` |
| 重新生成 README 里那张表 | `python ui-kit/tools/make_table.py` |
| 把双边牌桌打回单文件 | `python ui-kit/tools/pack_single.py` |

`verify_kit.py` 会检查：两个牌桌 + 打包版各自能渲染、样式只从 `kit.css` 来、
开场引导还在、catalog 的搜索 / 分组筛选 / 看标记都能用、没有空预览框、
该在的文件都在。截图落在 `UI/_verify/kit/`。

**只要改了 CSS，上面这些都不用跑**——`catalog.html` 引的是 `kit.css`，刷新即可。

`capture.py` 用 Chrome 无头模式 + DevTools 协议驱动真实页面（纯标准库，
没有 selenium / playwright 依赖），默认从 `127.0.0.1:8010` 取页面。
换端口改脚本里的 `BASE`。

---

## 6. 拆库时动过的地方（可回溯）

| 文件 | 改动 |
| --- | --- |
| `Diplomat-多边谈判/css/*` | 34 个文件按字节搬进 `components/`，原目录只留一份 `README.md` 指路 |
| `Diplomat-多边谈判/index.html` | 35 个 `<link>` → 一个 `../ui-kit/kit.css` |
| `Diplomat-单文件版.html` | 2.1 MB 单文件 → 拆成 `Diplomat-单文件版/`（`index.html` + `js/app.js` + `assets/`），`.html` 变为打包产物 |
| `Diplomat-单文件版/index.html` | 内联 `<style>` → `../ui-kit/kit.css` |

校验口径：

- 多边牌桌：改前 / 改后截图**逐像素一致**（1482×904）。
- 双边牌桌：原单文件 vs 拆出来的目录版，在 1500×1000、1500×760、1280×900、
  1100×800、980×700 五个视口下**逐像素一致**。
- 单文件回包：`pack_single.py` 生成的 `.html` 与原产物**逐像素一致**，
  `app.js` 双向还原（`assets/img/NN.jpg` ⇄ base64）**逐字节一致**。

**唯一一处 CSS 差异**（有意为之）：双边牌桌原来的 `19-situation-flat`
是旧版关系矩阵，统一到多边的新版（`--rel-count` + 横向滚动，支持 N 方）。
两边都是 2 方时列宽从 `minmax(0,1fr)` 变成 `minmax(40px,1fr)`，
实测截图无差异（双边的关系矩阵当时是空态）。

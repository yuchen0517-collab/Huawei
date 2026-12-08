# Diplomat 前端领域文档

## 1. 文档目的与领域边界

本项目是“全球 AI 治理框架公约”双边谈判的单页交互原型。前端负责策略选择、行动点校验、轮次推进、对话展示、态势指标、谈判战报和辅助信息弹窗。

当前领域边界：

- **前端负责**：演示数据、交互状态、既定规则下的指标变化、界面渲染与本地偏好。
- **前端不负责**：真实外交推演、AI 对手生成、账号与多人会话、服务端持久化、正式协议约束。
- **展示与规则分离**：组件只生成界面；业务状态只能由 `NegotiationStore` 修改；`main.js` 负责协调二者。
- **技术栈**：原生 JavaScript ES Modules、HTML、CSS、Vite。组件返回 HTML 字符串，不依赖 React 或虚拟 DOM。

## 2. 目录结构

```text
./
├── index.html                       # 轻量 HTML 入口，仅保留 #app
├── public/
│   └── report-logo.png              # 战报圆形图标
├── src/
│   ├── main.js                      # 应用协调器：渲染、事件分发、异步回应
│   ├── styles.css                   # 样式入口：只有 @import，不要再往里写规则
│   ├── styles/                      # 按组件拆分的样式，一个组件一个文件（见第 8 节）
│   │   ├── 01-tokens.css            # 设计令牌：颜色变量
│   │   ├── 03-controls.css          # 共享按钮基础类（.icon-button / .outline-button / .solid-button）
│   │   └── …                        # 02-base … 20-content
│   ├── background/
│   │   └── gradientWaves.js         # 全页背景：GradientWaves（WebGL2 光线步进），无 React 依赖
│   ├── domain/
│   │   ├── negotiation.js           # 议题、策略目录、代表团、初始发言与状态
│   │   └── events.js                # 初始已发生事件记录（突发事件清单的数据源）
│   ├── stores/
│   │   └── NegotiationStore.js      # UI 无关的业务状态与规则
│   ├── components/
│   │   ├── index.js                 # 组件统一出口
│   │   ├── ui.js                    # 通用渲染工具与基础 UI
│   │   ├── IconSprite.js            # SVG 图标定义
│   │   ├── Topbar.js                # 顶栏（唯一一行）：品牌 + 轮次 + 议题 + 全局操作 + 右侧两个入口按钮
│   │   ├── Topicbar.js              # 顶栏中段：轮次 + 议题同一行（只放文字，不放按钮）
│   │   ├── StrategyPanel.js         # 策略卡、手牌区与行动点
│   │   ├── ActionBar.js             # 基础行动条（接受/拒绝/…，当前未上屏）
│   │   ├── ClauseBoard.js           # 协议签署板（嵌入报价板弹窗）
│   │   ├── StatusStrip.js           # 待表态窗口条
│   │   ├── Drawer.js                # 谈判树抽屉（只放谈判树）
│   │   ├── DialogueStage.js         # 中栏会场发言流与报价悬浮球
│   │   ├── SituationPanel.js        # 态势指标与折叠信息模块
│   │   ├── Modal.js                 # 弹窗结构、控制器与焦点管理
│   │   ├── Toast.js                 # 轻提示结构及控制器
│   │   ├── content.js               # 战报、谈判树与突发事件清单等弹窗内容
│   │   ├── cards/                   # 卡片组件库（自包含 UI 资产）
│   │   │   ├── index.js             # 卡片库统一出口
│   │   │   ├── EventCardView.js     # 事件卡纯渲染（HTML 字符串）
│   │   │   ├── EventCardController.js # 事件卡浮层控制器
│   │   │   ├── art/                 # 事件写真图（ESM 引入，2:1 / 1200×600）
│   │   │   │   └── G01.jpg          # 科技巨头联合游说
│   │   │   └── event-card.css       # 事件卡样式（.ec-* 自包含令牌）
│   │   └── NegotiationApp.js        # 页面级组件组合
└── domain.md                        # 本文档
```

依赖方向保持单向：

```text
main.js → components → domain（仅读取展示所需的常量）
main.js → stores → domain
components 之间可复用基础 UI，但不得反向依赖 main.js 或 store 实例
```

## 3. 领域数据模型

### 3.1 议题 `topic`

| 字段 | 类型 | 含义 |
| --- | --- | --- |
| `id` | `string` | 议题稳定标识 |
| `eyebrow` | `string` | 英文眉题 |
| `title` | `string` | 议题名称 |
| `mode` | `string` | 谈判模式 |
| `maxRounds` | `number` | 最大轮次，当前为 15 |

### 3.2 策略 `strategy`

| 字段 | 类型 | 含义 |
| --- | --- | --- |
| `id` | `string` | 卡牌与规则共用的稳定标识（= `card_registry.json` 里的 `id`） |
| `cost` | `number` | 行动点消耗（registry 没写时按 1） |
| `family` | `string` | 六族之一：`shaping` / `clause_control`（别名 `clause`）/ `closing` / `info` / `procedure` / `stance`，决定卡面配色与图标 |
| `name` | `string` | 卡牌名称 |
| `tags` | `string[]` | 卡面胶囊：由 registry 的 `quote_board` / `cooldown` / `uses_per_game` 生成 |
| `hint` | `string` | 悬停提示：族名 + 冷却 / 每局次数 + 可执行动作 + note |
| `cooldown` / `usesPerGame` | `number` | 可用性判定用（`cardState.js`），来自 registry |
| `desc` / `effect` | `string` | 悬停浮层里的正文与效果；registry 暂无这两个字段，先由 `cardCopy.js` 提供占位 |

`strategyCatalog` 由 `src/domain/cardRegistry.js` 从 **`Huawei/card_registry.json`** 映射而来（卡池唯一事实来源），不再内联在 `negotiation.js` 里。卡牌 DOM 使用 `data-strategy-id` 关联目录，不再从 DOM 读取成本或名称作为业务依据。

### 3.3 代表团 `parties`

以 `us`、`cn` 为键，包含 `id`、`code`、`name`；我方另有 `self: true`，用于决定发言布局和视觉样式。

### 3.4 谈判状态 `NegotiationState`

```js
{
  round: 1,
  maxRounds: 15,
  actionPoints: 5,
  selectedIds: [],
  metrics: { interest: 62, image: 74, trust: 58 },
  metricDeltas: {},
  opponentDeltas: {},
  log: [{ round: 1, text: '双方完成开场陈述，美方释放有限合作窗口。' }],
  ended: false,
  eventRead: false,
  events: [{ id: 'G01', kind: 'diplomacy', round: 1, title: '科技巨头联合游说', … }]
}
```

- `round`：下一轮待提交的轮次；第 15 轮结算后内部值可变为 16，显示时封顶为 15。
- `selectedIds`：当前已选卡牌，不保存重复项。
- `metrics`：三项指标范围为 0～100；当前规则只增加且封顶 100。
- `metricDeltas` / `opponentDeltas`：三项指数与对方态势的**本轮增减**。不是写死的演示数字，而是仓库在真结算时对「上一份快照 → 这一份快照」做差得到的（`applyTurn` 离线模式、`applyServerState` http 模式）；首屏还没有可比快照时是空对象，界面不显示增减。
- `log`：战报和谈判树共享的按发生顺序排列的记录。
- `ended`：结束后禁止继续出牌和结算。
- `eventRead`：控制突发事件未读数量；重置时恢复未读。
- `events`：已发生的事件卡，按发生顺序排列，初值由 `createInitialEvents()` 给出；顶栏「突发事件」打开的就是这份清单，新事件由 `recordEvent()` 追加。

## 4. 状态仓库与业务规则

### 4.1 `NegotiationStore` API

| 成员 | 返回 | 职责 |
| --- | --- | --- |
| `state` | `NegotiationState` | 当前状态，供协调器读取和渲染 |
| `strategyMap` | `Map` | 按 id 获取策略定义 |
| `selectedStrategies` | `Strategy[]` | 当前已选策略完整对象 |
| `usedActionPoints` | `number` | 已选策略成本之和 |
| `canEndTurn` | `boolean` | 是否满足本轮结算条件 |
| `toggleStrategy(id)` | `{ ok, selected? , reason? }` | 选择或取消策略，并校验行动点 |
| `endTurn()` | `TurnResult \| null` | 结算指标、记录日志、清空选择并推进轮次 |
| `recordOpponentReply(round)` | `void` | 将对方回应写入战报 |
| `recordPrivateIntent()` | `void` | 将非正式意向写入战报 |
| `markEventRead()` | `void` | 标记突发事件已读 |
| `recordEvent(event)` | `Event \| null` | 记录一起新发生的事件卡；同 `id + round + title` 只记一次 |
| `adjustMetric(id, delta)` | `number` | 单项指数微调（待表态窗口超时信任 -3），同时累计本轮增减 |
| `end()` | `void` | 中止本场谈判 |
| `reset()` | `void` | 替换为全新初始状态 |

`toggleStrategy` 的失败原因包括：`ended`、`points`、`unknown`。界面负责把原因翻译为提示文案。

### 4.2 行动点和轮次规则

1. 每轮共有 5 点行动点；同一卡牌最多选择一次。
2. 新卡牌成本与已用点数之和超过 5 时，选择失败，原选择不变。
3. 至少选择一张卡牌且谈判未结束、轮次未超限时，才能结束本轮。
4. 结算后立即清空选择并推进轮次，再异步追加对方回应。
5. 当前演示指标规则：`bundle` 或 `package` 使主体利益 +3（同时选择也只加一次）；`initiative` 使国际形象 +2；`concession` 或 `clarify` 使盟友信任 +1（同时选择也只加一次）。
6. 中止谈判会取消待执行的对方回应；重新谈判会恢复所有初始业务数据。

**约定**：事件处理函数不得直接改写 `store.state` 来绕过仓库。新增规则优先封装为仓库方法；纯展示偏好（例如侧栏折叠）可以留在协调器或 DOM 中。

## 5. 组件契约

除控制器外，下列组件均为“输入参数 → HTML 字符串”的纯渲染函数，不自行绑定事件。

### 5.1 基础组件 `ui.js`

| 导出 | 参数 | 用途 |
| --- | --- | --- |
| `escapeHTML(value)` | 任意可字符串化值 | 转义动态文本，防止 HTML 注入 |
| `icon(name, className?)` | 图标名、附加类名 | 引用 `IconSprite` 中的 SVG symbol |
| `Avatar({ party, mini? })` | 代表团、是否小尺寸 | 代表团头像 |
| `PanelHeading({ kicker, title, collapseAction, direction?, collapseLabel })` | 标题及折叠行为 | 侧栏统一标题栏 |
| `FoldSection({ title, badge?, open?, content })` | 标题、徽标、初始开合、可信内容 | 原生 `details` 折叠模块 |
| `Metric({ id, label, value, delta, tone?, previous })` | 单项指标定义 | 数值、本轮增减和进度轨道；`delta` 为 0 时照常显示 `±0`，没有可比快照时不占位 |
| `formatDelta(delta)` / `deltaClass(delta)` | 增减量 | 统一的 `+3 / -2 / ±0` 文案与 `up / down / flat` 类名 |
| `formatRound(round)` | 数字 | 格式化为两位轮次 |

### 5.2 页面与内容组件

| 组件 | 主要参数 | 职责 |
| --- | --- | --- |
| `NegotiationApp` | `{ state, usedActionPoints, canEndTurn }` | 组合完整应用；只在入口挂载时调用 |
| `Topbar` | `{ topic, round, maxRounds, unreadEvents }` | 全站唯一一行顶栏：左侧品牌，正中「轮次 ｜ 议题名」（由 `Topicbar` 渲染），右端先是重新谈判、中止谈判，再往后是独立成组的突发事件（含 `#eventCount` 徽标）与谈判树——只有两个按钮，没有横条或底色框住它们 |
| `Topicbar` | `{ topic, round, maxRounds }` | 顶栏中段（不自带底条）：`ROUND 02 / 15` 与 `topic.title` 同一行，用竖线分隔；不带任何按钮或图案 |
| `StrategyCard` | `{ strategy, selected? }` | 单张可选策略卡 |
| `StrategyCards` | `{ strategies, selectedIds? }` | 策略卡列表，用于局部刷新 |
| `HandFooterContent` | `{ used, total, canEndTurn, phase?, draftCount? }` | 恒定单行的行动点 + 本轮结算按钮；`draftCount` 只进 `title`，不额外占一行，避免选卡时把行动点顶上去 |
| `StrategyPanel` | `{ strategies, selectedIds, used, total, canEndTurn, phase?, round?, uses? }` | 完整策略侧栏及恢复按钮；教练建议已移出侧栏，改由 `CoachDock` 渲染在页面底部。基础行动条（`ActionBar`）暂时不上屏，组件保留 |
| `CoachDock` | `{ coach, status, collapsed, version }` | 页面底部居中的教练建议悬浮条（`#coachSlot`）；折叠时只有标题条，展开时正文向上生长、标题条不动 |
| `ClauseBoard` | `{ clauses, drafts, draftCount, pendingCount, submitting? }` | 协议签署板表格：逐条选我方立场 + 对方立场数值 + 状态；数值按 `theirValue.kind` 渲染（`percent` 出百分比条，其余出准确数字 + 单位） |
| `Speech` | `{ party, round, text?, html?, badge?, system?, label? }` | 单条公开发言。气泡头显示代表团名 + `ROUND XX` + 可选徽标，不再带 `开场陈述 / 立场回应 / 策略出牌 / 对方回应` 这类描述词；`round` 缺省时不显示轮次，`label` 仅 `system: true` 的系统提示使用 |
| `DialogueMessages` | `{ speeches }` | 消息列表，用于重置对话（原「谈判开始 · 请陈述我方立场」开场提示已移除） |
| `DialogueStage` | `{ speeches }` | 中栏会场发言流与报价悬浮球 |
| `MetricList` | `{ metrics, deltas? }` | 三项态势指标（数值 + 本轮增减），用于局部刷新 |
| `SituationPanel` | `{ metrics, deltas?, opponent?, opponentDeltas?, dim?, openIssues?, redlines?, parties? }` | 五个折叠模块；三项指数与对方态势都带本轮增减 |
| `ReportContent` | `{ clauses, drafts, draftCount, pendingCount, submitting? }` | 报价板：只渲染协议签署板（`ClauseBoard`）；模式行 / 三段摘要 / 签署板标题行已移除，弹窗标题栏保留 |
| `TreeContent` | `{ state, topic }` | 按日志生成谈判路径；抽屉里只有它 |
| `EventLogContent` | `{ events }` | 突发事件清单：顶栏「突发事件」打开的弹窗内容，按发生顺序列出事件名 / 类型 / 轮次，点条目回看原事件卡 |
| 事件卡（见 5.4） | `{ id, kind, round, … }` | 事件卡本体的渲染与浮层控制；顶栏按钮不再直接弹卡，只从清单里回看 |
| `OpponentIntelContent` | 无 | 对方态势的研判依据 |
| `ChannelContent` | 无 | 非正式沟通内容与规则 |

### 5.3 控制器

- `ModalController(root)`：`open(config)` 设置标题、内容、主/次操作并打开；`close()` 关闭并恢复此前焦点；`handleKeyboard(event)` 处理 Esc 和 Tab 焦点圈定。
- `ToastController(root, duration?)`：`show(message)` 展示文本并自动隐藏，连续调用会替换上一条提示。

弹窗内容已经由专用内容组件生成；`ModalController` 不拥有谈判业务状态。

### 5.4 卡片组件库 `components/cards/`

从独立的「事件卡 1.2」UI 资产拆分而来的自包含 ES Module 组件库。目录内文件只允许依赖 `../ui.js` 的 `escapeHTML` 与自身样式，不得引用 store、main.js 或其他业务组件；业务侧向 `show(event)` 传入的数据是唯一耦合点。

**事件对象契约**（`EventCardController.show(event)` / `EventCardHTML(event)` 的入参）：

| 字段 | 类型 | 含义 |
| --- | --- | --- |
| `id` | `string` | 事件编号，大写后展示在卡头（如 `G01`） |
| `kind` | `'technology'\|'scandal'\|'conflict'\|'diplomacy'\|'economy'\|'disaster'\|'interlude'` | 决定类型标签与**图片缺失时的 SVG 兜底插画**，未知值回退 `disaster` |
| `art` | `string?` | 显式指定插画地址；优先级高于内置 `ART_SRC` 映射 |
| `round` | `number\|string` | 展示用轮次 |
| `title` / `text` / `flavor` | `string` | 标题、正文、氛围句，缺省有兜底文案 |
| `impacts` | `Impact[]?` | 按受影响方结算；每项 `{ keys?, label, role?, count?, deltas: { interest?, image?, trust? } }`，`deltas` 用指标原键名 |
| `effects` + `playerLabel`/`agentLabel` | 旧版 | 不传 `impacts` 时走双边旧路径，`deltas` 键为 `*_delta` |
| `noEffect` | `boolean?` | 会场花絮：显示「NO INDEX CHANGE」，不渲染影响行 |

**导出与用法**：

```js
import { EventCardController } from './components/cards/index.js';
import './components/cards/event-card.css';   // main.js 已由 Vite 打包引入

const eventCard = new EventCardController();
eventCard.show({ id: 'G01', kind: 'diplomacy', round: 1, title: '…', impacts: [...] });
eventCard.close();  // isOpen() 查询；连续 show 自动排队
```

应用里，`show()` 只由清单条目的 `open-event`（回看历史事件）和未来的事件触发点调用；顶栏「突发事件」按钮本身调用 `EventLogContent({ events: state.events })` 打开清单，不再直接弹卡。

- `EventCardHTML(event)`：纯渲染，输入事件 → 输出整卡 HTML 字符串，可在弹窗/抽屉等任意容器内复用（当前应用走的是浮层控制器路径）。
- `artSource(event)`：解析该事件该用哪张插画，可用于预加载或做断言。

**插画：写真图优先，SVG 兜底**

插画区是两层叠加——底层永远渲染 SVG，上层叠 `<img class="ec-art-img">`；图片 404 时 `onerror` 移除 `<img>`，自然露出 SVG，不留空框。

| 优先级 | 来源 |
| --- | --- |
| 1 | `event.art` —— 调用方显式传入的地址 |
| 2 | `ART_SRC[event.id]` —— `EventCardView.js` 内的映射表 |
| 3 | `null` —— 只出 SVG 兜底图 |

图片放在 `src/components/cards/art/`，**以 ESM `import` 引入**而不是写字符串路径：

```js
import artG01 from './art/G01.jpg';
const ART_SRC = { G01: artG01 };
```

这样 Vite 构建会输出带 hash 的资源文件并按 `base: './'` 拼相对路径，而 `build-single.mjs` 走 esbuild 的 `loader: { '.jpg': 'dataurl' }` 会把图片内联成 data URI——单文件版因此不会丢图。**改成字符串路径会让单文件版静默退回 SVG。**

图片规格：2:1、1200×600、JPEG q88、画面内不得有可读文字（类型角标由 `.ec-art-label` 叠加）。生成提示词与后处理步骤见 `事件卡1.2(1)/事件卡1.2/assets/events/prompts.md`。

- `EVENT_KINDS`：kind → 中文标签的唯一映射；`impactRow(imp)`：单行受影响方渲染，供指数板等其他 UI 复用同一结算口径。
- 视觉令牌：样式全部收在 `.ec-*` 命名空间内，自带 `--ec-gold/--ec-bright/--ec-ink/--ec-paper` 局部变量，纸张色不随全局配色变化（卡片本身是实体卡质感）；`z-index:10000` 保证浮层压过弹窗与抽屉。
- 与旧 IIFE 的差异：不再挂 `window.NegotiationEventCard` 全局；同一页面多个实例互相独立，各自维护队列。旧 `event-card-integration.js` 的 MutationObserver 接入层属于外部谈判页逻辑，未随组件迁移。

## 6. 事件与 `data-action` 合约

`main.js` 使用文档级事件委托，通过 `closest('[data-action]')` 分发行为。局部重新渲染后无需重新绑定按钮事件。

| `data-action` | 行为 |
| --- | --- |
| `toggle-strategy` | 根据 `data-strategy-id` 选择或取消策略 |
| `end-turn` | 结算当前策略组合 |
| `show-report` | 打开最新战报 |
| `restart` | 打开重新谈判确认框 |
| `end-negotiation` | 打开中止谈判确认框 |
| `back` | 打开返回大厅说明 |
| `show-event` | 标记事件已读并打开「突发事件」清单（已发生事件列表，不直接弹卡） |
| `open-event` | 按 `data-event-index` 从清单里回看对应事件卡 |
| `show-tree` | 打开谈判树抽屉（整页虚化由 `.drawer-backdrop` 的 `backdrop-filter` 承担，不给各区块单独加 `filter`，否则会在工具栏底边切出硬边） |
| `show-opponent` | 展示对方态势研判 |
| `show-channel` | 展示非正式沟通 |
| `collapse-strategy` / `reopen-strategy` | 收起 / 恢复策略侧栏 |
| `collapse-situation` / `reopen-situation` | 收起 / 恢复态势侧栏 |
| `close-modal` | 关闭弹窗 |

新增交互按钮时，应同时提供稳定的 action 名称、可访问名称和协调器处理器；不要在组件内写内联 `onclick`。

## 7. 渲染与更新策略

- 首次加载：`NegotiationApp` 一次性渲染整个应用到 `#app`。
- 选牌：仅替换 `#strategyCards` 和 `#handFooter`，避免重置右侧 `details` 的开合状态；手牌行高度恒定（`.hand-footer{flex-wrap:nowrap;min-height:58px}`），选卡不改变它的结构，所以行动点不会跳动。
- 策略卡是两列叠牌：14 张平分成左右两摞（各 7 张），每张折叠 100、露出 70、被下一张压住 30；悬停 / 键盘聚焦时展开到 136，同摞下面的卡顺势滑下去。选中是族色描边 + 顶栏对勾，不改变高度，避免整摞跳动。
- 悬停 / 聚焦任意一张卡，卡区右侧（放不下时翻到左侧）出现 224 宽的详情浮层：族名、卡名、规则胶囊、不可用原因、正文、效果、可执行动作；浮层竖直对齐到那张卡，`pointer-events:none`，叠牌本身不动。
- 冷却 / 每局次数：`cardState.js` 用 action 账本（`state.actions` 里的 `round + strategyIds`）反推，规则对齐 `card_registry.json` 的 `cooldown_semantics` 与服务端 `available_cards()`；冷却中菱形显示 ◷ 并带斜纹、悬停仍可展开看规则，已用尽显示 ✕ 且不抬起、点不动。
- 策略卡超出可用高度时，`.strategy-cards` 内部上下滚动，滚动条用 `scrollbar-width:none` + `::-webkit-scrollbar{display:none}` 隐去；两侧面板同理。
- 报价板：`refreshReportBoard()` 在弹窗打开且含 `#reportBoard` 时重画签署板；改立场只调用 `updateDraftFoot()` 更新计数，不重画表格，焦点留在原选择器上。
- 轮次 / 指标：分别更新 `#roundNumber` 和 `#metricList`。
- 新发言：使用 `Speech` 生成节点并追加到 `#dialogueScroll`，随后滚动到底部。
- 重置：恢复初始发言、策略、指标、轮次、事件记录与事件徽标，但保留侧栏开合偏好。

## 8. 样式与设计令牌

样式已按组件拆到 `src/styles/`，`src/styles.css` 只剩一串 `@import`，是唯一的样式入口（`index.html` 仍只引用它）。**改某个组件的外观，正常只动它自己那个文件**；不要往 `styles.css` 里写规则。

| 文件 | 内容 | 对应组件 |
| --- | --- | --- |
| `01-tokens.css` | 全站 CSS 变量（暗色一套） | 无 |
| `02-base.css` | 重置、排版、噪点层、隐藏滚动条 | 无 |
| `03-controls.css` | 共享按钮基础类 | 无（被多处复用） |
| `04-layout.css` | 三栏栅格、侧栏收展、背景与压暗层 | `NegotiationApp.js` |
| `05-topbar.css` | 顶栏栅格、品牌、全局操作与两个入口按钮 | `Topbar.js` |
| `06-topicbar.css` | 顶栏中段：轮次 + 议题 | `Topicbar.js` |
| `07-strategy.css` | 策略卡、行动点、结束本轮 | `StrategyPanel.js` |
| `08-actionbar.css` | 基础行动条（当前未上屏） | `ActionBar.js` |
| `09-coach.css` | 教练建议面板 | `CoachPanel.js` |
| `10-dialogue.css` | 发言流、头像、待表态条 | `DialogueStage.js`、`StatusStrip.js` |
| `11-situation.css` | 指标、折叠模块、关系矩阵 | `SituationPanel.js` |
| `12-error.css` | 错误横幅 | `ErrorBanner.js` |
| `13-modal.css` | 弹窗外壳与主 / 次按钮 | `Modal.js` |
| `14-report.css` | 战报弹窗内容、结局色调条 | `content.js` |
| `15-drawer.css` | 谈判树抽屉与节点卡 | `Drawer.js` |
| `16-clauseboard.css` | 协议签署板 | `ClauseBoard.js` |
| `17-quoteboard.css` | 报价板 | `content.js` |
| `18-fab.css` | 右下角战报悬浮球 | `DialogueStage.js` |
| `19-toast.css` | 轻提示 | `Toast.js` |
| `20-content.css` | 对方态势 / 非正式沟通 / 突发事件清单 | `content.js` |

**级联顺序有约束，不要随意调换 `@import` 的顺序。** 尤其是 `03-controls.css` 必须排在各组件之前：`.collapse-button`、`.end-button`、`.secondary-button` 和 `.icon-button`、`.outline-button`、`.solid-button` 会落在同一个元素上、特异性相同，靠「后写的赢」生效。新增同类修饰类时，放到对应组件的文件里，不要放回 `03-controls.css` 末尾。

同一个选择器只在一个文件里出现；`@media` / `@supports` 里跨组件的规则已按组件拆开，条件原样保留。拆分前后的级联等价性可用 `node scripts/verify-styles.mjs` 校验（对照 `scripts/styles.before-split.css` 快照）；需要逐元素确认时用 `node scripts/diff-computed-styles.mjs`（需 dev server 在 5199 端口）。

核心令牌：

- 背景与表面：`--stage-bg`（**全页唯一底色，三栏共用**）、`--bg`、`--bg-soft`、`--panel`、`--panel-solid`、`--card`、`--card-hover`。
- 文本：`--text`、`--text-soft`、`--muted`。
- 香槟金：`--gold`、`--gold-bright`、`--gold-dim`、`--gold-soft`。
- 边界：`--line`、`--line-strong`。
- 语义色：`--green`、`--red`、`--amber`、`--blue`、`--purple`。
- 策略卡六族：`--fam-shaping`、`--fam-clause`、`--fam-info`、`--fam-procedure`、`--fam-stance`、`--fam-closing`。
- 阴影与发言表面：`--shadow`、`--speech-other`。
- 报价悬浮球：`--fab-hi`、`--fab-mid`、`--fab-lo`、`--fab-deep`、`--fab-rim`、`--fab-glow`、`--fab-glyph` 等，只服务 `.fab-*`。

新增组件优先使用上述令牌，不新增近似色硬编码。业务状态类约定包括 `.selected`、`.recommended`、`.filled`、`.negative`、`.open`、`.show`、`.strategy-collapsed` 和 `.situation-collapsed`。

响应式约定：桌面为三栏；`≤ 900 px` 转为纵向布局并禁用侧栏折叠，策略卡仍是左右两摞（卡区宽 520 居中，卡略放大：78/176），悬停浮层在这个断点下隐藏（两侧没有空间）；`≤ 560 px` 态势模块改为单列。`prefers-reduced-motion` 下关闭动画与平滑滚动。

### 8.1 舞台布局、背景与报价悬浮球

- **纵向结构**：`.app-shell` 是 `auto | 1fr` 两行——顶栏 → 三栏工作区，顶栏高度由自身内容决定（`min-height: 76px`，短屏 68px，窄屏退回两行时约 105px）。原先独立的通栏议题条已并入顶栏，页面上只有一条横条。
- **顶栏一行放齐**：`.topbar` 是 `minmax(0,1fr) | auto | minmax(0,1fr)` 三列——左列品牌、中列「`ROUND 02 / 15` ｜ `topic.title`」、右列 `.header-right`。两侧列等宽，所以中段（`.topicbar`）永远落在视口正中；轮次与议题在 `.topicbar-center` 里同一行，用 `.topicbar-divider` 竖线分隔。
- **两个入口独立成组**：`.header-right` 里先放 `.top-actions`（重新谈判 / 中止谈判），再放 `.topicbar-actions`（突发事件 / 谈判树），组间 `gap: 22px` 明显大于组内间距。这两个入口只有按钮本身——没有横条、底色或外框，位置仍是顶栏最右端（与并入顶栏前的通栏条右端一致）。
- **顶栏断点**：`≤1400px` 先收掉两个入口的文字（只留图标 + 事件数），`≤1100px` 去掉品牌副标题，`≤1080px` 一行塞不下时退回两行（品牌 / 全局操作一行，轮次 + 议题 / 两个入口一行），`≤900px` 再缩间距与字号。
- **中栏固定**：三栏列宽（`minmax(250px,23%) | 1fr | minmax(290px,27%)`）在侧栏收起前后一致。`.strategy-collapsed` / `.situation-collapsed` 只对 `.side-panel` 做淡出与位移，不回收栅格列，因此 `.main-stage` 的 `left` 与 `width` 完全不变，对话不会重排、不会跳动；空出的列露出背景，由边缘的 `.reopen-rail` 负责展开。
- **背景**：`--stage-bg` 纯色打底 + 一层 **GradientWaves** 画布（React Bits 的 Background Studio 方案，`preset=dune`，WebGL2 光线步进）。实现在 `src/background/gradientWaves.js`，着色器沿用上游源码，参数集中在文件顶部的 `DUNE` / `DUNE_LIGHT`。侧栏 `--panel-glass` 为 `transparent`、`--panel-blur` 为 `0px`，所以三栏看到的是同一张背景；卡片、气泡、弹窗仍是实底，保证文字可读。原径向暖光（`.stage-bg-blur`）、`body::after`、`.main-stage::after` 已删除，只保留 `.grain` 极淡噪点。**换参数只改 `DUNE`**；想让侧栏压暗一点，把 `--panel-glass` 改成 `rgba(11,8,5,.55)` 这类半透明值即可。拿不到 WebGL2 时自动退回 `--stage-bg` 纯色。
- **报价悬浮球**：`.report-fab` 是纯 CSS 球体（径向渐变体积 + 内阴影边缘反光 + `.fab-ring` 内环 + `.fab-gloss` 底部压暗 + 待机 `.fab-float` 浮动 + `.fab-cast` 地面投影 + hover 旋转光环），配色全部走 `--fab-*` 令牌，暗色为暖金球。球心图案（`.fab-glyph`）是 Lucide 的 `clipboard-pen` 图标（24×24 描边 2），颜色由 `--fab-glyph` 控制（当前 `#533204`）；按钮名称为「报价」，点击打开本轮报价板弹窗。

## 9. 安全与可访问性

- 所有动态文本必须通过 `escapeHTML`；数值也应来自受控状态。
- `Speech({ html })`、`FoldSection({ content })` 和 `ModalController.open({ content })` 接收 HTML，只传入项目内可信模板或已完成转义的内容，禁止直接传入用户输入或远端未净化 HTML。
- 图标按钮必须具有 `aria-label`；选择卡通过 `aria-pressed` 暴露状态。
- 对话区域使用 `aria-live="polite"`；Toast 使用 `role="status"`。
- 弹窗使用 `role="dialog"`、`aria-modal="true"`，支持 Esc、背景关闭、焦点恢复与 Tab 圈定。
- 折叠模块使用原生 `details/summary`；键盘焦点具有明显轮廓。

## 10. 复用示例

### 在其他页面复用一张策略卡

```js
import { StrategyCard } from './components/index.js';
import { strategyCatalog } from './domain/negotiation.js';

container.innerHTML = StrategyCard({
  strategy: strategyCatalog[0],
  selected: false
});
```

父应用需要处理 `toggle-strategy`，并自行决定状态存储方式；卡片本身不会修改数据。

### 复用一条发言

```js
import { Speech } from './components/index.js';

messageList.insertAdjacentHTML('beforeend', Speech({
  party: 'cn',
  round: 2,
  text: '我方建议同步讨论配额与核查边界。'
}));
```

## 11. 扩展指南

### 新增一张策略卡

1. 在 `Huawei/card_registry.json` 的 `cards` 里加一条：`id`、`name`、`family`（六族之一）、`quote_board`、`cooldown`、`uses_per_game`、`action_types`、`payload`。卡面会自动出现，不用动 UI 代码。
2. 若影响指标，在 `NegotiationStore.endTurn()` 添加明确、可测试的结算规则；避免把业务规则写进按钮事件。
3. 复用 `StrategyCard`，确认行动点不足、取消选择、重置和战报文案均正确。
4. 改完 registry 后：dev 端刷新页面即可；单文件版要重跑 `node build-single.mjs`。

### 新增一个态势模块

1. 准备纯文本数据或可信内容模板。
2. 使用 `FoldSection` 包装，并放入 `SituationPanel`。
3. 若有按钮，补充 `data-action` 和协调器处理器。
4. 验证局部更新不会重置模块开合状态，并检查窄屏布局。

### 新增一种弹窗

1. 在 `content.js` 新建纯内容组件，动态文本先转义。
2. 在协调器调用 `modal.open`，配置标题、内容和操作回调。
3. 业务状态变更通过仓库方法完成，并验证 Esc 与焦点恢复。

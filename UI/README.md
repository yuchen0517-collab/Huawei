# UI · 页面的统一落地目录

这里放的是原 `Diplomat-components(1)` 里跑得通的那条主链，**目录结构原样保留**——页面之间靠相对路径互相跳，一旦打平放就会全断。

来源：`D:\RainbowKATE\大学研究生时\华为杯\Diplomat 外交谈判模拟器_外交人会飞_3.0_15012550516\project\Diplomat-components(1)\Diplomat-components(1)\`
以及 `Huawei\Diplomat-多边谈判\`（整体搬入子目录）。原始文件未改动。

```
UI/
├─ index.html                     ← 总入口（新建，把下面所有页面收在一处）
├─ intro-sequence.js              开场引导：背景卡 → 角色卡 → 牌桌（新建）
├─ ui-kit/                        ★ 组件库：两个牌桌共用的样式与标记
│   ├─ catalog.html               组件总览（预览 / 选择器 / 状态 / 标记）
│   ├─ kit.css                    唯一样式入口（38 条 @import）
│   ├─ components/<编号-组件名>/   一个组件一个目录：css + demo.html
│   ├─ icons/icons.svg            16 个图标 symbol
│   └─ README.md                  组件清单 + 改 UI 指南（先看这个）
├─ first page/
│   ├─ first page 3.0.html        首页（当前）：圆桌聚光开场 + 开始谈判 / 使用手册
│   ├─ first page 2.0.html        旧版首页：三张模式卡 + 学习模式
│   ├─ first page.html            旧版首页
│   ├─ components.html            首页组件库
│   └─ origin.html
├─ select/
│   ├─ select 3.0.html            起手式 3.0（主链：双边 / 多边同页）
│   ├─ start.html                 旧版起手式 · 双边
│   ├─ start-1vn.html             旧版起手式 · 多方
│   └─ start-watch.html           旧版起手式 · 观战
├─ loading page/
│   ├─ scenario loading.html      场景搭建过渡（真建会话）
│   ├─ loading.html               复盘生成过渡（只做动画）
│   └─ index.html                 复盘报告
├─ learn/                         学习地图 + 三课 + 笔记（首页「学习模式」的落点）
├─ assets/fonts.css               被 loading page/index.html 以 ../assets/ 引用
├─ Diplomat-单文件版.html          双边牌桌的打包产物（由 ui-kit/tools/pack_single.py 生成，勿手改）
├─ Diplomat-单文件版/              ★ 双边牌桌源码：index.html + js/ + assets/
├─ Diplomat-多边谈判/              多边牌桌 = 主链谈判桌（js/ assets/ 索引对象.html）
├─ event-scroll-demo/             背景卡：卷轴式谈判前简报（?case=&seat=）
├─ flip-card-demo/                角色卡：公开页 / 机密页翻转（?case= 选数据）
├─ 非正式沟通.html                外交渠道设计稿：左栏三屏（查看邀请 / 发出邀请 / 暗线历史）——牌桌「非正式沟通」卡点开就是这一页
├─ 非正式沟通/                    该页的 styles.css / app.js / preview.png
└─ _verify/                       验证截图与手势测试页，可整目录删
```

两个牌桌的样式都来自 `ui-kit/kit.css`，页面里只有一行 `<link>`：

```html
<link rel="stylesheet" href="../ui-kit/kit.css">
```

改 UI **不要**在页面目录里加样式表，去 `ui-kit/components/<编号-组件名>/` 改——
两个牌桌一起生效。组件清单、改法、踩坑见 [`ui-kit/README.md`](ui-kit/README.md)，
可视化预览开 `ui-kit/catalog.html`。

## 主链顺序

```
first page 3.0.html
  └─ 开始谈判（学习模式 → 使用手册进 learn/，学完再进起手式）→ select/select 3.0.html
                          → ?scene=duel|1vn&…&next=../Diplomat-多边谈判/index.html
                                          ↓
                        loading page/scenario loading.html
                                          ↓ session=…&mode=…
                        Diplomat-多边谈判/index.html
                          ├─ 开场：背景卡 → 角色卡 → 让出牌桌
                          ↓ 退出时写 neg-report
                              loading page/loading.html
                                          ↓ next 缺省 index.html
                                loading page/index.html
                                   ↳ 返回首页 / 再战回到对应起手式
```

## 开场引导（背景卡 → 角色卡）

**两张牌桌都会自动走这一段**：`Diplomat-多边谈判/index.html`（多边）和 `Diplomat-单文件版/index.html`（双边）都在 `</body>` 前挂了同一个 `intro-sequence.js`。

| 顺序 | 内容 | 关闭手势 |
| --- | --- | --- |
| 1 | `event-scroll-demo/背景卡ing.html`（卷轴简报） | 右上角 × ／ `Esc` ／ 点纸张以外 |
| 2 | `flip-card-demo/index.html`（角色卡，入场轻微旋转） | `Esc` ／ 点卡片以外 |
| 3 | 牌桌 | — |

- **主体来源**：`?player=` → `neg-scene.you` → `neg-pick.you`。起手式选的席位会一路传到牌桌。
- **案例映射**（简报/角色卡已有旧 4 案 + D 组 6 案数据）：议题 id 直接命中 `chip-2025` / `us-france-dst-2021` / `sixparty-2005` / `un-natural-resources-1962` / D 组 6 案就用它；`compute`、`chipcase` → `chip-2025`；`cnyeur` → `us-france-dst-2021`；其余按牌桌兜底（多边 → `sixparty-2005`，双边 → `chip-2025`）。
- **只放本人那一张**：角色卡带 `?seat=` 时会在 `app.js` 之前把 `CASE_DATA.parties` 裁到只剩本人，其它主体的机密页**根本不下发到这一页**，「席位」切换与整条控制栏（翻转卡片／拖拽／水印）一并收起。`?lock=0` 可解除锁定（只用于单独演示整副牌）。
- **卡片屏保持干净**：顶部品牌行（`DIPLOMAT · 谈判前简报 · FR-02` / 角色卡 / 决策点那行）、底部整条控制栏都不出现，也没有关闭按钮——只靠 `Esc` 或点卡片外进桌；页面级滚动条一并收掉。单独打开（不带 `?seat=`）时这些照常显示。
  > 顶部那行是隐藏不是删除：`app.js` 会往其中的 `#caseLine` 写「决策点 / 轮数」，删节点会报错。
- **入场动效**：卡片出现时约 -6° 轻微旋转 + 起幅，0.72s 落定；`prefers-reduced-motion` 下不播。锁定标记写在 `<head>`，控制栏不会先闪一下再消失。
- **席位对不上就不弹**：`?player=eu` 配 `chip-2025`（该案例只有 cn/us）时直接跳过两屏、进牌桌。宁可少一屏，也不把别人那一方的底牌摆出来。
- **屏幕上只有一个 ×**：简报那屏用它自己的 ×，角色卡那屏用引导层的 ×（那张卡原本没有关闭入口）。
- 简报自带的 × 原本执行 `history.back()`，在容器里会顺着会话历史把整页退回起手式——现在被两道路径接管。
- 调试开关：`?intro=0` 跳过整段 ／ `?intro=brief` 只看简报 ／ `?intro=flip` 直接从角色卡开始。

### `file://` 与 `http://` 的差别

`file://` 下每个文件是独立源，父页拿不到 iframe 的 document（`contentDocument` 抛错）。所以关闭手势不能靠父页监听，改成**子页自己上报**：

| 协议 | 关闭手势怎么走 | 屏幕上几个 × |
| --- | --- | --- |
| `http://` | 父页在子文档捕获阶段拦下 ×／Esc／空白 | 简报屏 1 个（自带的）；角色卡屏 1 个（引导层的） |
| `file://` | 子页 `postMessage({namespace:'diplomat-intro'})` 给父页 | 同上，始终只有一个 |
同一步可能同时触发两条路径（拦截 + 消息），父页按 320ms 时间窗去重，不会一步跨两屏。
角色卡的席位移位也走 `?seat=` 参数（`file://` 下点不到里面的按钮）。

## 交接契约

| 通道 | 键 / 参数 | 方向 |
| --- | --- | --- |
| URL | `scene` `mode` `topic` `topicTitle` `player` `rivals` `next` | 起手式 → 场景过渡 |
| URL | `session` `mode` `demo` `topicTitle` | 场景过渡 → 谈判桌 |
| URL | `freeze` `progress` `theme` `api` | 过渡页自身 / 嵌入方 |
| localStorage | `neg-pick` `neg-scene` `neg-request` | 起手式 → 过渡页 / 谈判桌 |
| localStorage | `neg-report` `neg-report-at` | 谈判桌 → 复盘页 |
| sessionStorage | `diplomat-debrief` | 谈判桌 → 复盘页 |
| postMessage | `namespace: 'diplomacy-loader'` | 父页 ↔ 被 iframe 嵌入的过渡页 |
| postMessage | `namespace: 'diplomat-informal'` | 非正式沟通页（嵌入态）→ 牌桌整屏浮层 |
| postMessage | `namespace: 'diplomat-invitation'` | 牌桌（邀请横幅 / 浮层）→ 非正式沟通页（嵌入态） |

过渡页的透传白名单：`next / freeze / progress / mode / auto / theme` 会被吃掉，其余参数原样往后带。

## 本次对副本做的修改

### 1. 谈判桌落点：单文件版 → 多边谈判

过渡页逻辑不动（仍是进度条 100% 才跳），只把「跳去哪」换成拆包版牌桌。四个文件：

| 文件 | 改的位置 |
| --- | --- |
| `select/start.html` | `next=` 参数 |
| `select/start-1vn.html` | `next=` 参数 |
| `select/start-watch.html` | `next=` 参数 |
| `loading page/scenario loading.html` | `NEXT_PAGE` 缺省值（不带 `next` 时的兜底） |

```js
'../Diplomat-单文件版.html'        // 原
'../Diplomat-多边谈判/index.html'  // 改
```

`Diplomat-单文件版.html` 保留，可从总入口「独立界面」单独打开对照。

### 2. 修 `多边谈判` 的两个出口

`Diplomat-多边谈判/js/app.js` 里的两个出口按「自己所在目录」解析，少了一级，搬到 `UI/` 后必然 404：

| 位置 | 原值 | 改为 |
| --- | --- | --- |
| 返回大厅 | `location.href="first%20page/first%20page%202.0.html"` | `location.href="../first%20page/first%20page%202.0.html"` |
| 退出/看复盘 | `new URL("loading page/loading.html", location.href)` | `new URL("../loading page/loading.html", location.href)` |

改完 `node --check` 通过。

### 3. 开场引导接入

| 文件 | 改动 |
| --- | --- |
| `Diplomat-多边谈判/index.html` | `</body>` 前加 `<script src="../intro-sequence.js"></script>` |
| `Diplomat-单文件版/index.html` | `</body>` 前加 `<script src="../intro-sequence.js"></script>` |
| `flip-card-demo/index.html` | 数据脚本改为按 `?case=` 选 `data.<id>.js`，缺省仍是 `data.js`；支持 `?seat=` 定位席位 |
| `event-scroll-demo/背景卡ing.html` | 末尾加嵌入态桥接：×／Esc／空白改为 postMessage 上报，不再 `history.back()` |
| `flip-card-demo/index.html` | 末尾加嵌入态桥接：Esc／点卡片外 postMessage 上报 |
| `flip-card-demo/data.chip-2025.js`<br>`flip-card-demo/data.us-france-dst-2021.js` | 由 `build_data.py` 从 `event-scroll-demo/cases/*/case.json` 生成 |

`data.js` 仍是六方会谈原件（未改），另存了一份同内容的 `data.sixparty-2005.js` 备查。

### 4. 顶栏「角色卡 / 手册」入口

角色卡原来挂在左下角悬浮球上（`.rc-fab`），现在挪到顶栏品牌名右边，并在旁边补了一个「手册」（书本简笔画）入口：

| 文件 | 改动 |
| --- | --- |
| `Diplomat-多边谈判/js/topbar-tools.js` | 新建：往 `.topbar .brand-zone` 注入 `.brand-tools`（两枚胶囊按钮）+ 两枚入口共用的 iframe 浮层 |
| `ui-kit/components/35-topbar-tools/35-topbar-tools.css` | 新建：胶囊按钮 + `.bm-overlay` 浮层（手册 / 角色卡共用） |
| `Diplomat-多边谈判/index.html` | 只挂 `js/topbar-tools.js` 与那份 CSS |
| `flip-card-demo/index.html` | 锁定态（`?seat=`）把本人那一方的 `role_label` 定为「我方」 |

- `app.js` 仍是打包产物不动：顶栏每次重渲染都会把按钮冲掉，`topbar-tools.js` 用 MutationObserver 补回（与 `index-object.js` 补「全场」席位同一套做法）。
- **两枚入口 = 开场那两屏，直接 iframe，不再另做一版**：
  - 角色卡：`flip-card-demo/index.html?case=&seat=`（开场引导第二屏那张）
  - 手册：`event-scroll-demo/背景卡ing.html?case=&seat=`（开场第一屏那本简报）
  - `?case=` / `?seat=` 走 `topbar-tools.js` 的 `currentCaseId()` / `currentSeatId()`：`?player=` → `neg-scene.you` → `neg-pick.you`，`topic` 按同一张表映射到三个案例，与 `intro-sequence.js` 完全一致。
  - 因为装的是同一个页面、同一份 `data.<case>.js`，卡面文字、排版、翻转、锁定与开场**逐字一致**；案例内容更新后重跑 `flip-card-demo/build_data.py`，开场卡与顶栏卡会一起换。
- 锁定态（带了 `?seat=`）：子页把 `CASE_DATA.parties` 裁到只剩本人、隐藏自己的页头与控制栏，**别人的机密页根本不下发到这一屏**——对齐 PRD「对手私牌不出现」。没有席位（观战 / `?intro=0` 直开 / 席位对不上案例）时退回整副牌，子页自带席位切换。
- 每次点开都会 `reload()` 回公开页（跟开场一样从头看）；上次翻到机密页不会留在下一轮。
- 关闭手势：Esc ／ 点卡片以外（子页 postMessage 上报）／ 右上 ✕（浮层常驻，因为锁定态子页没有自己的 ×）。浮层是全屏模态，开着角色卡时点不到顶栏——先关再点另一枚。
- 窄屏（≤720px）只留图标，34px 胶囊收成 30px 方胶囊，顶栏不换行。
- `js/role-card.js` + `ui-kit/unused/34-role-card/34-role-card.css`（牌桌里那一版复刻卡）**已下线**，文件留在原处备查，页面不再加载——之前卡上文字偏旧，就是因为它读的是本页那份 `js/data.js` 快照，而不是开场卡用的 `data.sixparty-2005.js`。
- 验证脚本：`_verify/topbar-card.py`（两枚入口弹出的就是开场两屏，含 Esc/×/重开）、`_verify/topbar-switch.py`（关闭手势与顶栏重渲染）、`_verify/topbar-intro-flow.py`（走完开场两屏再点角色卡并对照）；截图见 `_verify/topbar-card-*.png`、`_verify/topbar-intro-flow-*.png` 与 `_verify/size-*.png`。

**双边牌桌（单文件版）也补上了这一组**，两版观感、文案、关闭手势一致：

| 文件 | 改动 |
| --- | --- |
| `Diplomat-单文件版/js/topbar-tools.js` | 新建：与多边那份同源，只改基址与席位兜底两处 |
| `Diplomat-单文件版/index.html` | 挂 `js/topbar-tools.js` |
| `ui-kit/tools/pack_single.py` | 打包时把 `topbar-tools.js` 跟 `app.js` 一起内联（多一条 `工具组一致` 校验） |

- **基址**：`flip-card-demo/` 与 `event-scroll-demo/` 都在 `UI/` 下，但两版页面深浅不同——目录版 `Diplomat-单文件版/index.html` 要 `../flip-card-demo/`，产物 `Diplomat-单文件版.html` 就在 `UI/` 根上、要 `flip-card-demo/`。脚本按页面所在目录名判断（`demoBase()`），一份文件两种形态通用，打包时不用改写路径。
- **席位**：双边牌桌不把席位写进 URL，`currentSeatId()` 在 `?player=` → `neg-scene.you` → `neg-pick.you` 之后多一层「从对话流的我方气泡认 `avatar-<席位>`」（`.self-speech` 只有本人那一方有）；仍认不出就不带 `?seat=`，退回整副演示牌——和多边一致，不猜。
- `Diplomat-单文件版.html` 是产物：改完 `js/app.js` 或 `js/topbar-tools.js` 都要重跑 `python ui-kit/tools/pack_single.py`。

### 5. 样式收进 `ui-kit/`（本次）

两份牌桌原来各带一套 CSS（多边 34 个文件、双边内联在 2.1 MB 单文件里），
内容其实逐字节相同（只有关系矩阵那一条有新旧之别）。现在全部收进 `ui-kit/`：

| 文件 | 改动 |
| --- | --- |
| `Diplomat-多边谈判/css/*` | 34 个文件按字节搬进 `ui-kit/components/`，原目录只留 `README.md` 指路 |
| `Diplomat-多边谈判/index.html` | 35 个 `<link>` → 一个 `../ui-kit/kit.css` |
| `Diplomat-单文件版.html` | 拆成 `Diplomat-单文件版/`（`index.html` + `js/app.js` + `assets/`），原 `.html` 转为打包产物 |
| `Diplomat-单文件版/index.html` | 内联 `<style>` → `../ui-kit/kit.css` |

校验：多边牌桌改前 / 改后逐像素一致；双边牌桌原单文件 vs 目录版在五个视口下
逐像素一致；回包出的单文件与原产物逐像素一致。

### 6. 对方态势 · 席位列（六方 / 多方）

「对方态势」原来只服务一个对手：一格抬头（国旗 + 名字 + 立场）+ 四格数值。
多方局里对方有 5 席，看不出「现在这四格是谁的」。现在把它改成「先选人、再看值」：

| 文件 | 改动 |
| --- | --- |
| `Diplomat-多边谈判/js/opponent-avatars.js` | 新建：按 `serverScenario.parties` 取出全部对方席位，在 `.opponent-situation` 顶部补一条头像组；负责叠起 / 散开 / 点选 / 收回与四格数值 |
| `ui-kit/components/37-opponent-avatars/37-opponent-avatars.css` | 新建：`.oa-group / .oa-avatar / .oa-name`，40ms 间隔与反序延迟全在 CSS 变量里 |
| `Diplomat-多边谈判/index.html` | 只多挂一行 `js/opponent-avatars.js` |

- **抬头那行去掉了**：国旗与名字已经在席位列里，选中的一枚用金环标出、名字在散开时淡入；
  四格数值直接跟在席位列下面，不再重复一遍「[国旗] 美国代表团 / 立场」。
- **叠起**：头像横向叠压，每个圆压住前一个的三分之一；最多 4 个圆，>4 方时
  前 3 个 + 「+N」。只有一方对手时不加这一行（保留 app.js 原来的抬头，别让同一个国旗出现两次）。
- **散开**：点任一头像或「+N」→ 整排向右散开，相邻 40ms，名字在圆下方淡入，
  末尾出现「收起」胶囊；点的是头像时顺带切到这一席（散开 + 换数值一步到位），
  点「+N」只散开不换人。
- **点选**：点哪个头像就换四格数值（公开形象 / 对我信任 / 核心利益 / 合作窗口），
  **不改发言对象**——发言对象仍归 `33` 席位条，两件事分开。
- **收回**：点「收起」→ 反序收回（最右先走）。
- **折叠「对方态势」这一段**：直接收起整段，不先播收回动画；下次展开时头像已经是
  叠起态（不会保留上次散开的样子）。
- 数值读 `server.indices[席位]`（与左侧「三项指数」同一份口径）；本轮增减
  用上一轮快照现算，合作窗口跨档时带 ↑ / ↓。
- 只有 `role !== 我方` 的席位会进来；引擎不认识的 actor（没有国旗）退化成
  「一个字的圆」。
- **没有会话时也能看到**（`?intro=0` 直接开 / 静态设计稿）：名单退到底部席位条
  已经渲染出来的那几席（美国/欧盟/日本/俄罗斯），数值显示「—」——不编数据；
  带 `?session=` / `?demo=1` 打开时一律等真实局面，不先用演示席位顶。
- `app.js` 仍是打包产物不动：`#situationPanel` 每次提交都会整块重画，
  `opponent-avatars.js` 用 MutationObserver 在重画后按 `data-expanded` / 选中席位复原
  （与 `index-object.js` 补「全场」席位同一套做法）。
- 无后端预览：`_verify/opponent-avatars.py` 把一份六方 state 打进 `__diplomat.store`，
  再走真实点击验证叠起 / 散开 / 点选 / 收回，截图落在 `_verify/opponent-avatars/`。

### 7. 外交渠道 · 非正式沟通（暗线）

右侧「外交渠道」里那张卡原来是死的：`app.js` 的 `ko()` 只渲染一张
`.channel-preview.locked`，两个锁图标加一句「本场景未开放该渠道」，连点击都不接。
引擎侧其实有场下接触的契约（PRD FR-08 暗线），牌桌上一直没有入口。这次把它打开：

| 文件 | 改动 |
| --- | --- |
| `Diplomat-多边谈判/js/informal-channel.js` | 新建：换掉 `ko()` 的灰卡、场下接触浮层、回话规则、落账 |
| `ui-kit/components/38-informal-channel/38-informal-channel.css` | 新建：`.ic-card` 三态 + `.ic-sheet` 浮层（复用 21-modal 的壳） |
| `Diplomat-多边谈判/index.html` | 多挂一行 `js/informal-channel.js`（`?v=` 已加） |
| `ui-kit/tools/build_kit.py` | 登记 `38`，重跑后 `kit.css` 是 36 条 `@import`、`manifest.json` 同步 |

- **卡片**：图标换成两枚对话泡、右侧是 Chevron，主行右侧一枚额度胶囊（`1/1`）。
  三态：可递话 / 本轮已递话（`0/1`，压到 84% 不透明度，可点开回看）/
  已关闭（谈判结束，压到 50%，仍可回看）。一个席位都没有时才真正 `disabled`。
- **浮层**：席位条（主要对手带「主要」小签）→ 试探 / 私下交换 → 议题 → 「递话」→ 回话。
  试探任何时候都能用；私下交换只对**主要谈判对手**开放（对齐 FR-08「六方朝美 MVP」），
  页签在其它席位上是禁用的，不是点了没反应。
- **回话只吃公开信号**：条款的对方立场（`theirStance` / `theirValue.label`）、状态，
  加上「对我信任」指数（`server.indices[席位].trust`，没有就用 `state.metrics.trust`）。
  信任三档与合作窗口同阈值（≥65 开放 / ≥35 有限 / <35 收紧），所以态势栏写着
  「有限开放」时，场下也只能换到一句口风。**不编对方私牌**：没有数字就说没有数字，
  非主要对手只复述它的公开表态。
- **落账三处**（都不动 bundle）：
  1. `state.log` 写一条「通过非正式渠道（席位）：…」→ 谈判树按这句话认**非公开**节点
     （`app.js` 的 `mi()` 本来就有这条分支，这次才第一次被用上）；
  2. `state.speeches` 补一条系统提示「双方进行了场下磋商，公开记录不载内容」→
     公开会场只留这一句，内容不进公开通道（PRD：「公开日志只记双方进行了场下磋商」）；
  3. 成交（落单）时 `setStanceDraft(条款, "modify")` → 报价板里那条直接显示「提出修改」，
     提交本轮时 `prepareTurn()` 会把它当协议修订带上桌；同时把「结束本轮」的 `disabled`
     拿掉（`canEndTurn` 此时已经是 true，`app.js` 只是没重画那一块）。
- **额度**：每轮 1 次（PRD：「每轮结束后 1 次场下接触」），按 `state.round` 现算，
  下一轮自动恢复；**不扣行动点**——`actionPoints` 由 `usedActionPoints` 现算，
  补丁改不动那块 footer，扣了会出现两份真值。
- **没有会话也能用**（`?intro=0` / 静态设计稿）：席位退到底部席位条那几席、议题用
  `state.clauses`，不另造数据；`?session=` / `?demo=1` 时等真实局面。
- **与后端的关系**：这一版是前端 MVP，回话走本地规则（`probeReply` / `exchangeReply`），
  没有调 `POST /session/{id}/side_talk`。引擎那边的暗线是结构化交易单
  （`darkline_contract.py` + `api.py` 的 `side_talk_action`，propose / counter / accept /
  reject + 四条额度），接的时候把 `send()` 换成 `fetch`、把投影里的 `side_talks`
  渲染成回话就行，卡片与落账这三处不用改。
- **两个只在本地局面成立的落账**（接后端前要一起改）：
  1. 谈判树的「非公开」节点读的是 `state.log`，而 `state.history` 非空时树只渲染
     history（服务端局面提交过一手之后就会这样）。所以接后端时这条要写成引擎认的
     history / side_talk 记录，**不要**补一条假的 history——那会被渲染成「公开」节点。
  2. 系统提示「双方进行了场下磋商」写在 `state.speeches` 里，`applyServerState()`
     会用服务端投影整份替换 speeches，下一次刷新就没了；服务端的公开日志本身也不会
     有这一句。
  渠道自己的记录（`state.informalChannel.entries`）不在服务端投影里，不会被冲掉。
- 验证：`_verify/informal-channel.py`（真实点击走完试探 / 落单 / 额度 / 谈判树 /
  报价板 / 回合重置 / 结束态 / Esc），截图落在 `_verify/informal-channel/`。
- 双边牌桌（`Diplomat-单文件版`）**没接**：那边 `ko()` 的卡还在，样式已经加载，
  想接就在它的 `index.html` 里挂同一份脚本，再把 `pack_single.py` 的清单加一项。
- **后续**：这张卡后来改成直接打开设计稿那一页，牌桌内的这套浮层已下线，见第 16 节。

### 8. 多边报价板 · 各席位报价并排（本次）

六方桌里，报价板只有一列「对方立场」。那一格的值来自服务端 `opponent_offer`，
而它在后端固定取「席位表里第一个不是我的人」（`api.py` 的
`opponent_actor = next(actor != viewer)`）——坐中方席永远看到美方，坐别的席永远
看到中方；另外四家的价在这张表里根本不存在，也不跟「发言对象」联动，
点「对方态势」里的头像只换那四格数值，不动这一列。

多边会话的 state 里其实已经有每个席位的最新报价：
`offers[actor] = {version, offers: {条款名: {option}}}`（多边追加键，双边没有这个键）。
这次只把那一列摊开：

| 文件 | 改动 |
| --- | --- |
| `Diplomat-多边谈判/js/multiparty-quote.js` | 新建：多边桌把「对方立场」按席位展开成 N 列 |
| `ui-kit/components/39-multiparty-quote/39-multiparty-quote.css` | 新建：`.mq-matrix / .mq-seat / .mq-cell / .mq-legend` + `.modal-card.mq-wide` |
| `Diplomat-多边谈判/index.html` | 多挂一行 `js/multiparty-quote.js`（`?v=` 已加） |
| `ui-kit/tools/build_kit.py` | 登记 `39`，重跑后 `kit.css` 是 37 条 `@import`、`manifest.json` 同步 |

- **只在多边生效**：服务端席位 ≥ 3 且 `server.offers` 存在才展开；双边没有 `offers`
  这个键，脚本直接返回，报价板一个字节不动（对照 `_verify/multiparty-quote/bilateral.png`）。
- **列**：编号 / 条款（含「我方报价」）/ 我方立场 / 每个对方席位一列（国旗 + 简称）/
  状态。值按条款类型渲染：数值带单位（`20万吨/年`）、枚举取中文 label、
  这一轮没报价的写灰字「未表态」。国旗从席位条借，借不到退化成「一个字的圆」。
- **弹窗加宽**：只在板子出现时给 `.modal-card` 加 `.mq-wide`（680 → `min(1080px,94vw)`），
  关掉或换成别的弹窗就摘掉；别的弹窗宽度不受影响。
- **放不下就收回**：按 84px/席 + 固定列宽现算可用宽度，窗口放不下 N 列就不展开，
  保持原来那一列（`_verify/multiparty-quote/narrow.png` 是 820px 宽的效果）。
- **状态口径没改**：胶囊仍按主对手（席位表第一个非我方）算，表下说明行写清楚；
  要改成「全员一致才算已决」得回引擎 / 投影层改，不在补丁里偷换口径。
- **重画**：`#reportBoard` 每次提交都整块重画，展开按 `data-mq-sig` 判重——
  报价没变就不重建（不打断滑层与焦点），变了才按席位重画。
- 三条边界都在脚本头部写着：少于 3 席不展开；窗口放不下不展开；双边直接返回。
- 验证：`_verify/multiparty-quote.py`（把一份六方 server 投影塞进
  `window.__diplomat.store.state`，真实点击开 / 关报价板，核对列数、取值、
  加宽与三条边界），截图落在 `_verify/multiparty-quote/`：`six-party.png`（五席并排）、
  `bilateral.png`（双边原样）、`narrow.png`（窄屏收回单列）。
  另在真实六方会话（`?session=` + `api.py`）上跑过一遍：首轮五席全「未表态」，
  提交一手后各席按自己的报价出现，双边会话仍是原来四列。
  `ui-kit/tools/verify_kit.py` 全绿。

### 9. 非正式沟通 · 设计稿三屏（本次）

参考稿里那张「暗线谈判」单页改名成「非正式沟通」，左侧加一列编号分组——
01 查看邀请 / 02 发出邀请 / 03 暗线历史——点哪一项，右侧换一屏。

| 文件 | 改动 |
| --- | --- |
| `非正式沟通.html` | 原 `暗线谈判.html` 改名；抬头标题改为「非正式沟通」，右侧挂本轮额度；主体改成「左分组栏 + 右分屏」 |
| `非正式沟通/styles.css` | 原 `暗线谈判/styles.css` 改名并重写：分组栏的编号 / 中英双行 / 米纸选中态，三屏各自的版式，以及响应式 |
| `非正式沟通/app.js` | 原 `暗线谈判/app.js` 改名并重写：分屏切换、发出邀请、记录筛选与展开，保留关闭 / 焦点圈定 / Esc / 拒绝态 |
| `index.html` | 「独立界面」D 卡改名并指向新文件 |
| `_verify/informal-invitation.py` | 按新结构重写；截图落在 `_verify/informal-invitation/` |

- **01 查看邀请**：仍沿用参考稿的两栏——左「往来」右「草案」，底部是「拒绝 / 公开确认（需正式卡牌）」，
  正式卡牌拦截与拒绝态都没动。（后来按手稿改成一张邀请单，见第 11 节）
- **02 发出邀请**：接洽对象 / 递话方式 / 磋商议题 + 两段正文。`私下交换`只对主要对手（韩国）开放，
  选别的席位就禁用并回落到 `试探`；`回绝`不用填正文。每轮 1 次：发完额度清零、按钮变「本轮已递话」，
  记录写进第 03 屏，本轮信息条留在表单上方。（后来按手稿改成三段式，见第 10 节）
- **03 暗线历史**：按状态筛选、逐条展开明细（我方提供 / 对方提供 / 落账）；公开日志仍只记
  「双方进行了场下磋商」，本页内容只给参与者与授权团队看。（后来按手稿改成按「哪发出」分档，见第 12 节）
- **键盘**：分组栏是 `tablist`，上下键 / Home / End 切换并同步高亮；Esc 关闭、Tab 圈定在弹窗内。
- 尺寸没动：弹窗仍是 1046×656，1094×686 下三屏都不撑破内容区；≤1000px 聊天与草案叠成一栏，
  ≤820px 分组栏收成顶部标签条，≤620px 占满全屏。
- 验证：`python _verify/informal-invitation.py`（几何、三屏切换、方向键、焦点圈定、Esc、正式卡牌拦截、
  拒绝态、额度、记录筛选 / 展开、1440 与 480 / 375）。

### 10. 发出邀请 · 按手稿改三段式（本次）

手稿把 02 屏从「对象 / 方式 / 议题 + 两段正文」改成三段：**先点头像选聊天对象，再写「我方提供」，
最后写「期望对方提供」**；后两段都拆成 `态度 / 议题 / 立场` 三个下拉，中间的 `↑↓` 标出议题联动。

| 文件 | 改动 |
| --- | --- |
| `非正式沟通.html` | 02 屏重写：一排圆形国旗头像（韩国 / 美国 / 朝鲜 / 日本 / 俄罗斯，名字写全「X代表团」）、两段三列下拉；页脚动作组改成「恢复默认 / 保存 / 发出邀请」 |
| `非正式沟通/styles.css` | 新增 `.target*`（头像选择）、`.deals / .deal-row / .select`（两段三列）、`.deal-link`（↑↓）、`.result`（发出回执）；补 `sel-flash` 动效与 ≤620 的单列版式 |
| `非正式沟通/app.js` | 态度 / 议题 / 立场的词表（立场跟着态度收窄）、下拉重绘、议题双向联动、草案存取（`localStorage`）、按立场定落账口径 |
| `非正式沟通/preview.png` | 按当前版式重出（原来那张是旧单页面版） |
| `_verify/informal-invitation.py` | 补：切对象换抬头、议题联动、态度收窄立场、表态 / 私下交换两种口径、保存 / 恢复默认、发出回执；截图 `1094-send-usa / -linked / -probe`、`375-send` |
| `index.html` | 「独立界面」D 卡描述跟着改 |

- **三列口径**：态度就两项「支持 / 反对」；立场用报价球（条款板）那一套——「维持现立场 / 接受对方版本 /
  提出修改 / 拒绝该条」，并且跟着态度收窄：支持才给「接受对方版本」，反对比才给「拒绝该条」。
  两排共用一条议题（`↑↓` 双向联动），换聊天对象只换抬头与记录里的路由。
- **头像**：圆形国旗，直接复用 `role-card.js` 里那套 60×60 旗面 SVG（`kr / us / kp / jp / ru`），
  没选中的压暗、选中的提亮加一圈浅色描边；名字统一写全「X代表团」，去掉了韩国旁边的「主要」标签。
- **没有「递话方式」**（按最新一版意见去掉，手稿里也没有）：落账口径改由立场决定——我方的立场是
  「维持现立场 / 拒绝该条」时只算表态，落「仅记录」；「接受对方版本 / 提出修改」按私下交换递话，落「待公开确认」。
  回绝只在 01 屏的「拒绝」里做。
- **保存**：只写 `localStorage`（`diplomat.informal.draft.v2`，结构换成 态度 / 议题 / 立场，老键不再读），
  不写暗线记录、不扣额度；「恢复默认」清掉存档，回到韩国 / 无核化目标 / 支持 / 提出修改。刷新页面会接着上次的草案。
- **额度没动**：每轮 1 次，发完按钮锁成「本轮已递话」；回执条挂在表单下方，02 屏在 1046×656 里仍然不滚动。
- 验证：`python _verify/informal-invitation.py` 全绿（旧的三屏 / 键盘 / 额度断言都保留）。

### 11. 查看邀请 · 按手稿改邀请单（本次）

手稿把 01 屏改成一封「邀请单」：抬头是 **`XX代表团发出邀请` + 第 2 轮 09:40**，单内先写对方提供什么，
再写「期待我方代表团提供」什么；每条都是 **`态度 / 议题 / 立场`** 三个只读值，`拒绝 / 接受` 落在单内右下角
（不再占页脚）。左侧分组、额度、正式卡牌拦截与拒绝态都沿用。

按随后那张批注截图又收了一轮：**删掉右上「待公开确认」状态签、两段英文 `THEY / WE PROVIDE`、支持/反对的
✓✕ 图标、卡底那句规则说明；`倾向` 改称 `态度`**。拒绝后不再改写说明，而是在卡底左侧亮一行「已拒绝 · 未产生
任何收益或约束」，拒绝/接受仍在右下。最后又按两句口头意见收了间距：**`态度 / 议题 / 立场` 小标 9px → 11px**，
邀请单不再撑固定高度，两段之间收紧到交换标上下各 19px，`期待中国代表团提供` 上方的空隙跟着变小。

| 文件 | 改动 |
| --- | --- |
| `非正式沟通.html` | 01 屏重写：抬头把轮次并进标题，正文换成一张 `.sheet`（两段 `<dl>` 共六个值 + 中间交换标 + 卡内右下拒绝 / 接受 + 拒绝后才出现的结果行）；页脚只留「返回公开会场」和右侧「场下接触 · 不进公开直播」；状态签与英文 kicker 已删 |
| `非正式沟通/styles.css` | 删掉旧的 `.draft / .offers / .offer / .exchange-mark / .policy / .draft-meta` 与 `.status`；新增 `.sheet*`（邀请单、两段三值、交换标、卡内页脚、结果行）、`.view-title-meta`、`.foot-note`；小标 11px，邀请单按内容自然高度、两段之间由交换标上下各 19px 收紧，≤620px 三值改成「标签左 / 值右」单列 |
| `非正式沟通/app.js` | 拒绝后给邀请单压暗（`is-rejected`）并亮出结果行；接受仍走正式卡牌拦截，文案改成「接受意向需使用正式卡牌」 |
| `非正式沟通/preview.png` | 按新的 01 屏重出 |
| `_verify/informal-invitation.py` | 新增：两段六值（`态度 / 议题 / 立场`）、小标 11px、两段空隙阈值、桌面三值同排 / 窄屏单列、拒绝 / 接受确实落在邀请单内、页脚不再重复按钮、状态签已删、拒绝后压暗并出现结果行；焦点圈定断言跟着最后一个可聚焦控件（返回公开会场）改 |
| `index.html` | 「独立界面」D 卡描述跟着改 |

- **数据是只读的**：01 展示的是对方递来的条款，值写死在 HTML 里（韩国提供「反对 · 核查与重返机制 · 单边强制核查」，
  期待中国提供「支持 · 无核化目标 · 分阶段、同步走」）；只有 `拒绝 / 接受` 两枚按钮接交互。
- **对齐口径**：两段的 `态度 / 议题 / 立场` 与 02 的 `态度 / 议题 / 立场` 是同一套排版语言（小标 + 值），
  但 01 不改表、不带下拉；桌面三列，窄屏一行一值。
- **没动的**：弹窗尺寸 1046×656、左侧 252px 分组栏、本轮额度 1/1、Esc 收起、正式卡牌 toast。
- 验证：`python _verify/informal-invitation.py` 全绿；截图 `_verify/informal-invitation/1094-invite.png`、
  `480-invite.png`、`rejected.png` 等。

### 12. 暗线记录 · 按手稿改成「哪发出」四档（本次）

手稿把 03 屏的筛选从「状态」换成「哪发出」，并在每条前面补一行 **谁 → 谁**，旁边再标这条走的是哪条通道：
**全部 = Agent 之间 + Agent 与用户**，**接收 = Agent 发给用户**，**其他 = Agent 之间**。

| 文件 | 改动 |
| --- | --- |
| `非正式沟通.html` | 03 屏重写：抬头加 `.view-sub` 说明两条通道；筛选换成 `全部 / 发出 / 接收 / 其他`（带「哪发出」小标）；五条记录各加 `data-dir` 与 `.log-route`（谁 → 谁）、`.log-chan`（Agent 与用户 / Agent 之间）；明细首行补「通道」；示例改成 2 接收 / 2 发出 / 1 其他 |
| `非正式沟通/styles.css` | 新增 `.filters-label`、`.log-route / .route-arrow / .log-chan`（`.is-agents` 用金棕、默认淡紫）；`.log-row` 上下内距 10 → 8、`.log-list` 间距 8 → 7、`#view-log` 抬头与筛选各收 2px——五条记录刚好放进 494px 内容区 |
| `非正式沟通/app.js` | 计数与筛选改读 `data-dir`（`all / out / in / other`）；02 发出邀请写入的记录带 `dir: out`、`我方 → 对方` 路由与「Agent 与用户」通道，明细首行补「通道」 |
| `_verify/informal-invitation.py` | 记录断言换成四档：初始 5 条（2 接收 / 2 发出 / 1 其他）、发出后 6 条（3 / 2 / 1）；逐档点选核对条数；核对最新一条是「我方 → 韩国代表团」；展开后必须有「通道」一行 |

- **四档口径**（对应手稿上四处蓝字）：`全部` 收 Agent 之间与 Agent 与用户两条通道；`发出` 是我方递出去的（用户 → Agent）；
  `接收` 是对方 Agent 发给用户的（Agent → 我方）；`其他` 只收不涉及我方的 Agent 对话，明细里注明「我方未参与，由授权团队转述」。
- **状态没丢**：`待公开确认 / 已公开确认 / 已拒绝 / 仅记录` 仍挂在每行右侧当徽标，只是不再当筛选项——
  手稿只画了四档方向，没有再画状态。
- **每条先写方向**：`.log-route` 里用 `我方`（不用「中国代表团」），与 02 的预览、01 的说明同一口径；双方都是 Agent 时用 `⇄`（`i-exchange`）。
- **通道标在行里**：`Agent 与用户` 淡紫、`Agent 之间` 金棕；展开明细的第一行再写一次「通道」，附「仅参与者可见 / 授权团队转述」。
- **条数**：示例从 4 条加到 5 条（多一条 Agent 之间的「其他」），02 发完变 6 条；03 屏在 1046×656 里默认仍不滚动，
  发出后多出来的那条靠列表自身滚动。
- 验证：`python _verify/informal-invitation.py` 全绿；截图 `1094-log.png`、`log-filtered.png`（接收档）、`log-open.png`、`375-log.png`。
  （第二版手稿把通道签、动作签和抬头说明都去掉了，Agent 之间的记录只留双方，见第 13 节）

### 13. 暗线记录 · 第二版手稿：Agent 之间只留双方（本次）

第二版手稿把 03 屏再收一层：抬头那行说明、每条右侧的「私下交换 / 试探 / 回绝」动作签、
「Agent 与用户 / Agent 之间」通道签全部删掉；Agent 之间的记录只显示**谁和谁在谈**，
摘要与明细都不下发。

| 文件 | 改动 |
| --- | --- |
| `非正式沟通.html` | 03 屏：删 `.view-sub`、每条的动作签与通道签；「其他」那条改成静态行（`div.log-row`，无 `aria-expanded`、无明细、无摘要），右侧换成 `i-eye-off` 小标（`title="内容不公开"`，另配一句 `sr-only`）；明细首行由「通道」改成「可见性 · 仅参与者与授权团队可见」；`styles.css` / `app.js` 的引用加 `?v=20261213b` |
| `非正式沟通/styles.css` | 删 `.log-chan`、`.log-name i`；新增 `.log-entry.is-sealed`（不可点、hover 不高亮）与 `.log-sealed`（15px 眼罩图标）；行内距恢复 10px；≤620 给静态行保留第 4 列，图标不会掉到下一行 |
| `非正式沟通/app.js` | `addLogEntry` 不再输出动作签 / 通道签；点击委托只认 `button.log-row`（静态行不展开）；初始 `logSeq` 跳过没有 `aria-controls` 的行 |
| `_verify/informal-invitation.py` | 断言：行里不得再有通道签；「其他」那条没有摘要、没有明细、带 `is-sealed`；展开首行是「可见性」；补 `log-filtered-other.png` |

- **谁能看到什么**：参与过的那几条（接收 / 发出）仍可展开明细；「其他」这条只留 `美国代表团 ⇄ 朝鲜代表团` + 状态，
  摘要和明细都没有——内容根本不进这一屏。
- **动作签去掉后**：靠路由（谁 → 谁）和摘要认内容，与 01 / 02「先写谁」同一套语言；`KIND_NAMES` 已不在记录里用。
- **状态没动**：四档状态仍挂在右侧当徽标。（第三版手稿又把它收成三档，见第 14 节）
- **「其他」按不动**：是 02 改版刚落到一半时 HTML 换了 `select` 的 id、`app.js` 还是旧的那一版，
  脚本在绑事件时取不到旧 id 抛错，后面的 `logFilters` 没绑上；两版对齐后正常，这次又给两个引用加了 `?v=`，旧缓存也不会再装回来。
- 验证：`python _verify/informal-invitation.py` 全绿；截图 `1094-log.png`（5 条）、`log-filtered-other.png`（只剩 1 条静态行）、`375-log.png`。

### 14. 暗线记录 · 去掉「哪发出」，状态收成三档（本次）

第三版手稿去掉了筛选行前的小标「哪发出」；右侧状态只留 **仅记录 / 已拒绝 / 已接受**。
原来的「待公开确认 / 已公开确认」两档不再单列：还没答复的邀请先记「仅记录」，公开确认过的那条并入「已接受」。

| 文件 | 改动 |
| --- | --- |
| `非正式沟通.html` | 删 `.filters-label` 那枚「哪发出」小标；五条状态改成 仅记录 / 已接受 / 已拒绝（`data-status` 同步为 `logged / accepted / rejected`） |
| `非正式沟通/styles.css` | 删 `.filters-label`；`.log-status.is-pending` / `.is-confirmed` 换成 `.log-status.is-accepted`（沿用薄荷色） |
| `非正式沟通/app.js` | `STATUS_NAMES` 收成三档；02 发出私下交换写 `accepted`、只表态写 `logged` |
| `_verify/informal-invitation.py` | 断言状态只落在三档内、刚发出的私下交换是「已接受」、历史里「已接受 / 已拒绝」各有一条 |

- **映射**：`待公开确认` → `仅记录`（对方递来、我方还没答复，先记在案）；`已公开确认` → `已接受`；`已拒绝 / 仅记录` 原样。
- **02 的落账**：立场落在「接受对方版本 / 提出修改」按私下交换递话 → 新记录记 `已接受`；
  「维持现立场 / 拒绝该条」只算表态 → 记 `仅记录`。
- **01 那边**：邀请单已不再挂抬头状态徽标，拒绝结果改在单内 `#sheetResult` 报；暗线记录的三档状态与它各自独立。
- **引用版本**：`styles.css` / `app.js` 的 `?v=` 跟着提到 `20261213c`，旧缓存不会再把四档状态装回来。
- 验证：`python _verify/informal-invitation.py` 全绿；截图 `1094-log.png`。

### 15. 暗线记录 · 字号整体 +1px（本次）

手稿要求 03 屏的字号整体放大 1px：从抬头条数到筛选胶囊、行内时间 / 路由 / 摘要 / 状态、展开明细与页脚说明一起放。
标题「暗线记录」（`.view-title` 20px）和左侧分组栏没动——那是三个分屏共用的字号。

| 文件 | 改动 |
| --- | --- |
| `非正式沟通/styles.css` | 03 屏字号 +1：`.filter` 10.5→11.5；`.log-when` 9.5→10.5、`b` 10.5→11.5、`em` 9.5→10.5；`.log-name` / `.log-route` 12→13；`.log-summary` 10.5→11.5；`.log-status` 9.5→10.5；`.log-detail p` 10.5→11.5；`.log-note` 10→11；另加 `#view-log .head-note` 11.5。行内距 10→9、列表间距 7→6，把多出来的高度抵掉 |
| `非正式沟通.html` | 资源引用 `?v=` 提到 `20261213d` |

- **为什么收行内距**：字号 +1 后五条记录每行 62px，494px 内容区溢出 2px；行内距收 1px、列表间距收 1px 后共收回 14px，默认五条仍一屏放下，展开明细时列表自身滚动。
- 验证：`python _verify/informal-invitation.py` 全绿；截图 `1094-log.png`、`375-log.png`。

### 16. 外交渠道入口 · 接到非正式沟通设计页（本次）

截图里那张「非正式沟通 1/1 · 本轮 1 次 · 4 方可达」的卡，点开原来是牌桌内的
一张「场下接触」浮层（席位 → 试探 / 私下交换 → 递话 → 回话）。现在点开直接是
设计稿那一页 `非正式沟通.html`：整屏 iframe 装进来，关掉就回到牌桌——正好对上
页脚那句「返回公开会场」。和顶栏「角色卡 / 手册」是同一套做法：不另做一版，
版式、字号、三屏切换天然与设计稿一致。

| 文件 | 改动 |
| --- | --- |
| `Diplomat-多边谈判/js/informal-channel.js` | 重写：卡片保留（`.ic-card` 两态 + 额度胶囊 + 席位数），点击改成打开整屏浮层 `#icLayer`（iframe 装 `../非正式沟通.html`）；旧的浮层 / 回话规则 / 落账三处整段下线 |
| `ui-kit/components/38-informal-channel/38-informal-channel.css` | 重写：`.ic-card` 两态 + `.ic-layer / .ic-frame / .ic-layer-loading / .ic-layer-close`（`z-index: 9885`，高于牌桌弹窗、低于顶栏工具浮层与事件卡）；删掉 `.ic-sheet / .ic-seat / .ic-tabs / .ic-form / .ic-result` 这一套 |
| `ui-kit/components/38-informal-channel/demo.html` | 改成「可打开 / 已结束 / 无席位（禁用）」三张卡 + 一句说明，预览框 720×310 |
| `ui-kit/tools/build_kit.py` | 登记新选择器与状态、改预览尺寸与说明；重跑后 `manifest.json` / `kit.css` / `_table.md` 同步 |
| `非正式沟通/app.js` | 加嵌入态桥接：页面自己的 ×／返回公开会场／Esc 关闭时 `postMessage({namespace:'diplomat-informal'})` 给父页；嵌入时不再把焦点抢回 iframe（否则「焦点回到入口卡」落空） |
| `非正式沟通.html` | 只升 `?v=`（`20261213f`），正文一个字节没动 |
| `Diplomat-多边谈判/index.html` | `js/informal-channel.js` 的 `?v=` 提到 `20261213-2`，注释改成「入口」 |
| `_verify/informal-channel.py` | 按新行为重写；截图落在 `_verify/informal-channel/` |

- **卡片只报数**：`1/1` 是每轮额度（PRD：每轮 1 次场下接触），席位数取自
  `serverScenario.parties`（没有就退到底部席位条）。谈判结束写「谈判已结束 · 只留回看」
  并压到 50%（仍可点开回看）；一个席位都没有才 `disabled`。
- **关闭手势三条路**：页面自己的 ×／「返回公开会场」／Esc 走
  `postMessage({namespace:'diplomat-informal', action:'close'})`；焦点在父页时
  父页自己兜 Esc；iframe 8 秒没起来（或载入的不是那一页）才露出兜底 ×，
  不把人困在整屏浮层里。
- **重开从 01 查看邀请 开始**：每次点开给 URL 加一个 `open=` 计数，iframe 因此重载；
  不靠读子页 `contentWindow`（`file://` 下是跨源，读不到也能重载）。
- **牌桌不再写局面**：旧浮层的三处落账（`state.log` 的「通过非正式渠道…」、
  `state.speeches` 的系统提示、成交时的 `setStanceDraft`）随它一起下线——
  谈判树的「非公开」节点不再由这里产生；额度也只显示，页面自己算。
  要恢复那套落账，得把旧版 `informal-channel.js` 与组件里对应的 `.ic-sheet` /
  `.ic-seat` / `.ic-tabs` / `.ic-result` 样式一起换回来（`UI/` 没进版本库，
  这一版之前的手稿只在本目录的 `_verify` 截图里留了痕迹）。
- **页面本体没改样式**：`非正式沟通/styles.css` 一个字节没动，`_verify/informal-invitation.py`
  仍全绿；页面在嵌入态的差异只有「关闭时喊一声父页」和「不抢焦点」。
- 验证：`python _verify/informal-channel.py` 全绿（卡片 → 浮层 → 页面载入 →
  三屏切换 → 页面自己的三种关闭手势 → 重开重载 → 结束态回看 → 五席 / 无席位 →
  窄屏 760），截图 `01-card-ready` … `10-narrow-760`；`python ui-kit/tools/verify_kit.py`
  全绿（两个牌桌、开场引导、catalog、文件清单）。

### 17. 暗线邀请 · 下滑提示条（本次）

截图那一版里，Agent 主动递来的暗线邀请没有落点：右侧「外交渠道」的卡只报
`1/1 · 4 方可达`，玩家不看右栏就不知道对面递了话。这次补一条从顶栏下方滑下来的
提示条：**XX代表团 向您发出邀请**。点开与「外交渠道」那张卡走同一扇门
（`#icLayer` 装 `非正式沟通.html`），只是停在「01 查看邀请」并画出这一单的
名单与条款。

| 文件 | 改动 |
| --- | --- |
| `ui-kit/components/40-invite-badge/40-invite-badge.css` | 新建：`.ib-stack`（固定在顶栏下方、水平居中，顶距由 `.topbar` 实际底边量出写进 `--ib-top`）、`.ib-item`（斜切角 + 渐变描边 + 滑入 `ib-drop`）、`.ib-face`（借席位条的国旗，缺旗退首字圆）、`.ib-main / .ib-close`、窄屏与 catalog 手写示例；层级 9880 |
| `Diplomat-多边谈判/js/invite-badge.js` | 新建：邀请登记表（去重 / 待答复 / 已收起）+ 四种来源 + 画提示条 + 点开浮层；对外 `window.__diplomat.invite()` 与 `window.__diplomatInvites` |
| `Diplomat-多边谈判/js/informal-channel.js` | `open(invite)`：URL 带 `party / round / at / inviteId / data`，iframe load 后 `postMessage`；卡片签名加邀请数，状态行改「N 条邀请待答复」并亮淡紫小点 |
| `Diplomat-多边谈判/index.html` | 多挂 `js/invite-badge.js`（`?v=` 已加），`informal-channel.js` 的 `?v=` 提到 `20261213-4` |
| `非正式沟通.html` | 01 屏的抬头 / 两侧席位名 / 两段值 / 留言节加 id；`?v=` 提到 `20261213g` |
| `非正式沟通/app.js` | `applyInvite()`：按 `data=` 或 postMessage 现画两段值（态度/议题/立场 或 议题/立场/方式），拒绝态复位；02 的默认接洽对象跟着邀请人走 |
| `非正式沟通/styles.css` | 新增 `.sheet-values.is-two`（两值两列）与 `.sheet-message`（对方随单递来的一句话，没有就不占位） |
| `ui-kit/tools/build_kit.py` | 登记 `40`；重跑后 `kit.css` 38 条 `@import`、`manifest.json` / `catalog.html` 同步 |
| `_verify/invite-badge.py` | 新建：横幅 → 点开 → 条款 / 关门 → 卡片计数 → 收起 → 去重 → 服务端单出现与结束 → 窄屏，截图落在 `_verify/invite-badge/` |

- **四种来源**：① 服务端投影 `state.server.side_talks`（主路径：`initiated_by=ai`、
  `turn=counterparty`、状态还在 `draft / pending / countered` 才弹）；②
  `window.__diplomat.invite(invite)`；③ `CustomEvent('diplomat:invitation')` 或
  `postMessage({namespace:'diplomat-invitation'})`；④ `?invite=us` 演示
  （按当前桌面第一条条款造一单，只用于看交互，不是真实对局数据）。
- **手动喊一单**（引擎 / Agent 运行时 / 联调都走这个口，条款认三值写法或
  `[{label,value,tone}]` 行数组）：

  ```js
  window.__diplomat.invite({
    id: "st-0001", actor: "us", round: 2,
    offer: { attitude: "oppose", issue: "核查与履约", position: "可核查、分阶段" },
    ask:   { attitude: "support", issue: "弃核范围与时限", position: "冻结+分阶段" }
  });
  ```

  只有身份没有 `offer / ask` 的单不弹（点进去会是一张空邀请单）；
  服务端来的单自动把 `{kind, clause, option}` 翻成「议题 / 立场 / 方式」。
- **条款从引擎现取**：`proposer_owes / counterparty_owes` 的 `{kind, clause, option}`
  翻成「议题 / 立场 / 方式」三行；`clause` / `option` 的中文名去
  `serverScenario.issues[].{issue_id,name,options[].{option_id,label}}` 里找，
  找不到就原样显示 id——不编数据。态度这一格引擎没给，邀请单就收成两列（`.is-two`）。
- **收起不等于关掉**：右上角 × 只把横幅收掉，邀请仍在 → 外交渠道卡的状态行变成
  「1 条邀请待答复 · 4 方可达」并亮一枚淡紫小点；再点卡片，打开的仍是这一单
  （`openPage()` 不带参时取最新一条待答复的）。
- **最多 3 条**：再多的直接收进卡片计数（标成已看），不会在别条处理完时从底下冒出来。
- **不写局面**：横幅只负责「让人看见并打开」，不碰 `state.log` / `state.speeches` /
  `stanceDrafts`；页面里的拒绝 / 接受仍只在本页生效（与第 11 / 16 节一致）。
- **没有后端的预览**：`Diplomat-多边谈判/index.html?intro=0&invite=us`
  （或 `?invite=1` 取第一个对方席位）。
- 验证：`python _verify/invite-badge.py` 全绿（横幅出现 → 真实点击 → 页面画出
  这一单 → 关门 → 卡片计数 → 收起 → 去重 → 服务端单出现 / 结束 → 窄屏 760）；
  `python _verify/informal-channel.py` 与 `python ui-kit/tools/verify_kit.py` 也全绿。

### 18. 外交渠道 · 卡片下方的「沟通显示」（本次）

截图里那张「非正式沟通 1/1 · 本轮 1 次 · 4 方可达」的紫框下面，现在常驻一组
**国家球**：席位按场景顺序排成多边形（六方 = 六边形，演示局五方 = 五边形），
**这一轮谁和谁在暗线外交，就在这两方之间拉一条金色双箭头**（三层笔触 +
沿线流动的一小段高光）；同时有好几组就同时画几条，没暗线的轮次只剩一圈暗球。
球面不是图标——把国旗按 60×60 的旗面裁进圆里，再叠一层球体明暗、左上高光和金边，
就是一颗「国家球」；我方那枚多一圈虚线金环，名字用金色。名字挂在球外
（上 / 下 / 左 / 右），链路只在圈里跑，不会从字上穿过去。

**图里没有文字标注**（2026-12-14 去掉）：底下那行「谁 ⟷ 谁 / 点击换一组」
已删，看球外的名字 + 中间的箭头就够了；点图也不再换一组（换组是上一版随机演示的行为）。

尺寸按「侧栏里别抢戏」定：球直径 34、名字 11.5px、六方整块约 250（SVG 高，真机 ≈ px）；
**框高不写死**，按这一局的顶点与名字现算——五方 214、六方 250，席位少就不白留一段。

「外交渠道」这一段**第一次注入时默认展开**（固定显示）；之后用户自己折起来就尊重他，
app.js 重画时按索引保留 `details.open`，不会自己弹回来。

#### 接口：这一轮谁在跟谁暗线

四种喂法，都是幂等的，喂完立刻重画（不等下一次提交）：

```js
// ① 直接定这一轮的几组（席位写 id / 简称 / 全名都认）
window.__covertLinks.set([["cn", "us"], ["jp", "ru"]]);
window.__covertLinks.set({ round: 3, pairs: [{ a: "cn", b: "kp" }] });

// ② 往这一轮里再补一条 / 清掉接口这一层 / 读当前画的
window.__covertLinks.add(["cn", "us"], 3);
window.__covertLinks.clear();
window.__covertLinks.get();          // { round, pairs, source: "api" | "state" }

// ③ 事件（黑线那边跑在别的上下文时）
window.dispatchEvent(new CustomEvent("diplomat:covert", {
  detail: { round: 3, pairs: [["cn", "kp"]] }
}));

// ④ postMessage（iframe / 另一扇窗）
window.postMessage({ namespace: "diplomat-covert", action: "set",
                     round: 3, pairs: [["cn", "kp"]] }, "*");
```

- **只认本轮**：`round` 与 `state.round` 不一致就不画，换轮自动清空；
  不传 `round` 就按当前轮算。
- **优先级**：接口这一层有本轮数据时只画它；没有才退到引擎投影
  `state.server.side_talk_links[]`（`{a,b,state}`，六席相同的公开投影，只含本轮，
  **Agent 之间的暗线只能从这里拿到**）、`state.server.side_talks[]`
  （`proposer / counterparty / global_round_created`，只投影给参与者本人；跳过
  `rejected / declined / expired` 这些状态）与本地记录
  `state.informalChannel.entries[]`。
- **认席位的三种写法**：`"us"` / `"美国"` / `"美国代表团"` 都能对上，认不出就忽略；
  同一对去重，最多同时画 8 条（再多就互相压线）。
- **只读不写**：画的是别人给的事实，不写 `state.*`；`window.__diplomat.covert`
  是同一个对象，agent 运行时从那边拿也行。
- **没有后端时的演示**：控制台跑
  `__covertLinks.set([["cn","us"],["jp","ru"]])` 就能看到两条线；
  也可以在地址后面加 `?covert=cn-us,jp-ru`（逗号分条、`-` 或 `:` 分两方），
  和 `?invite=` 一样只用于预览，不是真实对局数据。

| 文件 | 改动 |
| --- | --- |
| `Diplomat-多边谈判/js/informal-channel.js` | 新增第 ④ 段：`syncLink()` 在卡片正下方补一张 `.ic-link`（`<figure>` + 一段 SVG），席位优先取 `serverScenario.parties`，没有会话时退到底部席位条 / 发言头像 / 开场陈述（我方从 `.self-speech` 的国旗认）；七面国旗（`cn us eu jp ru kp kr`）内置，认不出的席位退化成写首字的球；`covertPairs()` 汇总接口 / `side_talks` / `entries` 三处来源，按本轮过滤后交给 `paintLinks()` 一条条画；`sceneBounds()` 按顶点与名字现算 viewBox 高度；对外 `window.__covertLinks`（`set / add / clear / get`）+ `diplomat:covert` 事件 + `diplomat-covert` postMessage；`window.__informalChannel.link()` 暴露给验证脚本 |
| `ui-kit/components/38-informal-channel/38-informal-channel.css` | 新增 `.ic-link*`：球体（`.ic-link-ball / .ball-halo / .ball-rim / .ball-self / .ic-link-name / .ic-link-initial`）、链路（`.ic-link-arc / .arc-glow-a / .arc-glow-b / .arc-core / .arc-comet`）；删掉上一版的 `.ic-link-hud / .ic-link-pair / .ic-link-hint` 与「点图换一组」的指针样式；`prefers-reduced-motion` 下全部停动画。名字 11.5px 与 JS 的 `LINK_FONT` 是同一个数，改一处要同时改另一处 |
| `Diplomat-多边谈判/index.html` | `js/informal-channel.js` 的 `?v=` 提到 `20261213-7`（第 17 节先升过一版），注释补一句「卡片下面常驻一组沟通显示」 |
| `_verify/informal-channel.py` | 新增 [12] 段：五方站位 / 球与名字 / 没有底部字样 / 没数据时不画线 / 接口 set（两条线四颗亮球）/ 名字写法 / 只认本轮 / clear / CustomEvent / postMessage / `side_talks` 的本轮与状态过滤 / 重画后画同一组 / 用户折起来不强行展开 / 六方六颗球（朝鲜、韩国各自的旗）/ 五方框高低于六方 / 名字字号 11.5；窄屏补「也有沟通显示」「没撑出横向滚动」两条；截图 `11-link-demo` / `12-link-six` / `13-link-narrow-760` |

几个踩过的坑，改这块之前先看：

- **全局 `svg` 规则会把球描成空心圆**：`02-base.css` 有一条
  `svg { fill:none; stroke:currentColor; stroke-width:1.65 }`，`stroke` 是继承属性，
  不清掉的话每颗球都多一圈 1.65px 金边（光晕球直接变成圆环）。`.ic-link-scene`
  里显式写了 `fill:none; stroke:none; stroke-width:0`，笔触一律交给各元素自己的属性。
- **`NS` 已被 postMessage 占用**：这份脚本顶上的 `NS` 是 `diplomat-informal`，
  创建 SVG 节点得用另起的 `SVG_NS`，否则 `createElementNS` 会造出没有
  `getTotalLength` 的怪节点（箭头当场报错）。
- **不挂 SVG filter**：球底下那道接触阴影是一条径向渐变的椭圆，六颗球不跑滤镜。
- **字号是一处写两遍**：`LINK_FONT = 11.5`（JS，用来算 viewBox 高度）与
  `.ic-link-name { font-size: 11.5px }`（CSS）必须同时改，否则算出来的框会被字顶出去。
  想再调大 / 调小球，先改这两个数，再顺手看一眼 `_verify/informal-channel.py` 里
  「名字 11.5px」那条断言。
- **只读不写**：席位、名字、「谁跟谁」都只读 `store.state` 或接口，不写 `state.*`；
  双边牌桌不挂这份脚本，`.ic-link*` 只加载样式、没有 DOM，双边牌桌不受影响。
- **带 `session=` / `demo=1` 打开时先不画**：真实席位还没进来时留白，别先亮一桌
  演示席位再换（判断与 `opponent-avatars.js` 的 `inSessionMode()` 一致）；
  一个席位都没有时整张图不摆，免得留一块空框。
- **重排顶点后要用带坐标的那份**：`syncLink()` 里 `fig._icSeats` 是重排后
  （每个 seat 带 `node`）的那一份，画线必须拿它，别拿 `linkSeats()` 新生成的
  无坐标数组——否则 `paintLinks()` 找不到 `node`，线会一条都画不出来。
- 验证：`python _verify/informal-channel.py` 全绿（含 [12] 段），
  `python ui-kit/tools/verify_kit.py` 全绿。

### 19. 顶栏「朗读」· 开关 + 语速 + 气泡原位标记（本次）

顶栏品牌区多了第三枚：**朗读**。它是一枚分体胶囊——左半开关、右半语速
（`1.0×` 常驻可见，点开是四档面板）。念三种东西：**对方发言、突发事件、
暗线邀请**。

- **只有「读」，没有「听」**：走 `speechSynthesis`，不碰麦克风、不要权限，
  也就不受安全上下文限制——`file://` 直接打开单文件版照样能响。
  这是这一版最关键的一条：如果哪天要加"对麦克风说话"，`getUserMedia`
  在 `file://` 下直接不可用，得另做降级，别指望同一套开关。
- **17 日补的兜底**：浏览器没有语音引擎 / 取不到中文音色时，自动改走
  `voice/server.py`（`127.0.0.1:8770`，即 `feat/tts-broadcast` 的本地语音包，
  预录包 → `/tts` SAPI）；`启动试玩.bat` 会一并把它拉起来。两者都没有时
  胶囊才是 `unsupported`，不再因为音色列表晚到就永久静默失效。这里的
  「朗读」和 `frontend/select/multiparty.html` 的语音总开关是两套实现：
  前者读当前页 DOM 的 `.speech`，后者读多边会话的 action/event 行。
- **正在读的那条发言就地标记**，不另起状态条：金色 3px 左轨 +
  `朗读中` + `⏭`，全在 `.speech-meta` 那一行里，气泡不重排。
  顶栏那枚胶囊自己带一枚 `--red` 呼吸点，"要不要静音"始终在同一个视野内。
  早先的设计是顶栏下面压一条 26px 状态条，被否掉了：要么盖住三栏顶部
  （教练建议的卡头就没了），要么让三栏在开播瞬间整体下移 26px。
- **播报规则**（比样式重要）：只读对方，不读我方与系统提示；**开场就在屏上的
  历史不回放**（否则一开就把六条旧话从头念一遍）；但**中途关掉再打开**会补念
  关闭期间新到的对方发言 / 事件卡 / 邀请，以及被中断的当前/排队条目，不再只能
  等"下一条新消息"；优先级 `突发事件 > 暗线邀请 > 对方发言`，高优先级来了
  当场 `cancel()` 截断，不排到 40 秒后；长句按中文句末标点切分入队
  （Chrome 单条 utterance 有 ~15 秒静默截断的老毛病，顺带天然支持"跳过这句"）；
  打开手册 / 角色卡（`.bm-overlay`）时暂停，别在别人的屏上一直念。
- **语速四档**：`0.8 / 1.0 / 1.2 / 1.5`，不塞 slider——`0.1×` 的差别在这页的
  听感里分不出来，滑了也白滑；Chrome 的中文语音超过 `1.5` 就开始发紧。
  改倍速**对下一句生效**，不打断当前这句。开关与倍速一起存
  `localStorage["diplomat.voice"]`。

| 文件 | 改动 |
| --- | --- |
| `ui-kit/components/41-voice-control/41-voice-control.css` | 新建：分体胶囊（`.voice-toggle-wrap / .voice-toggle / .voice-rate`）、四态（`[data-state]` = off / on / speaking / unsupported）、语速面板（`.voice-rate-menu / .vrm-*`）、对话流标记（`.speech.is-reading` + `.reading-tag` + `.reading-skip`）；三条断点跟着 `.brand-tool` 逐条对齐（≤1400 压到 32px / ≤720 只留 28px 图标、语速段整段收掉） |
| `ui-kit/components/41-voice-control/demo.html` | 新建：五枚胶囊（关 / 开 / 播中 / 不可用 / 面板展开）+ 一条正在朗读的发言 |
| `ui-kit/tools/build_kit.py` | 登记 `41`；重跑后 `kit.css` 39 条 `@import`、`manifest.json` / `_table.md` / `catalog.html` 同步 |
| `ui-kit/tools/verify_kit.py` | 「筛选顶栏」的期望值 3 → 4（新组件落在顶栏组） |
| `Diplomat-多边谈判/js/voice-control.js` | 新建：MutationObserver 把胶囊补进 `.brand-tools`；TTS 队列（分句 / 插队 / 截断 / 跳过）；`.speech` 采集与标记；事件卡、邀请条、`diplomat-voice` postMessage；`window.__voice`（`on/off/toggle/skip/rate/state/read/feed`）；`?voice=demo` 只标不发声，用来截静态图 |
| `Diplomat-多边谈判/index.html` | `</body>` 前挂 `js/voice-control.js?v=20261214-1` |
| `Diplomat-单文件版/js/voice-control.js` | 新建：与多边那份**逐字同源**（这边没有暗线邀请、没有外交渠道 iframe，那几个选择器自然匹配不到，一个字不用改） |
| `Diplomat-单文件版/index.html` | 同样挂一行 `js/voice-control.js?v=20261214-1`，注释里写明"与多边逐字同源、改一份必须同步另一份" |
| `ui-kit/tools/pack_single.py` | 内联这份脚本（`<!-- 顶栏朗读 -->` 标记 + 回包后逐字比对）；新增两条断言：与多边那份**字节相同**、脚本里含 `.voice-toggle-wrap`——不同步就当场停下 |
| `_verify/check_voice.py` | 新建：27 条断言（落点 / 不挤压中段 / 面板门户与 z / 倍速落库 / 标记 / 左轨 3px / 「朗读中」是金色 / 气泡不重排 / ⏭ 只掐当前这条 / 开着刷新不回放历史 / 关闭期间新发言在重新打开后补念），截图 `check-menu` / `check-reading` |
| `_verify/check_voice_single.py` | 新建：双边牌桌的同一个胶囊，目录版与**打包产物各验一遍**（11 条 / 11 条）+ 产物内联检查，截图 `voice-single` |

几个踩过的坑，改这块之前先看：

- **面板必须挂在 `body` 上**：顶栏是 `z-index: 20`，两侧栏是 `30`，
  面板留在胶囊里就永远压不过策略卡区——第一次上屏时右侧三个档位直接被
  「最后报价」那张卡盖住。现在由 JS 按倍速按钮的 `getBoundingClientRect()`
  定 `left/top`，`z-index: 60`（30 < 60 < 9890 < 10000）。
- **别给顶栏提 `z-index`**：那样会盖住两侧栏的滚动与 hover 层，一个下拉
  不值得动整页的层级表。
- **面板是单例**：选项用事件委托绑在面板自己身上，`innerHTML` 重画不会
  掉监听；胶囊被 `#app` 重渲染换掉时先 `closeMenu()`，否则面板会锚在
  一个已经不存在的按钮上。
- **历史只挡开场那屏，不挡中途静音**：`baseline` 只在首次扫描时定一次，
  `i < baseline` 的初始历史写 `seen`；`pref.on === false` 期间新到的条目保持
  未登记，重新打开时由 `reconcileSpeech()` 按顺序补念。`disable()` 前先
  `requeuePending()`：对话流条目删 `seen` 让重扫捡回来，事件/邀请/feed 存进
  `missed`，所以关掉再打开不会丢内容。
- **`.speech` 会被整块重建**：标记可能在下一帧丢掉，`mark()` 里按
  `sigOf()` 找回同一条；`⏭` 只 `stopCurrent()` 再 `pump()`，**不改开关**。
- **`.speech-meta` 里加按钮不会重排**：`朗读中` 与 `⏭` 都塞进那一行
  （那里本来就有空位），气泡正文宽度不变——`_verify/check_voice.py` 里
  「气泡没有重排」那条断言就是在守这件事。
- **`.speech-meta em` 会把「朗读中」染成绿色**：那是 17-dialogue 给「态度松动」
  这类状态徽章定的样式，特异性是（0,1,1）；只写 `.reading-tag`（0,1,0）压不过它，
  第一版上屏后这枚徽章一直是绿的。现在写成
  `.speech.is-reading .speech-meta .reading-tag`（0,3,0），
  `_verify/check_voice.py` 里那条「是金色」的断言就是在守这件事。
- **两份脚本必须逐字相同**：`Diplomat-单文件版/js/voice-control.js` 是
  `Diplomat-多边谈判/js/voice-control.js` 的拷贝。多边多出来的暗线邀请 / iframe
  那几段在双边匹配不到任何节点，本来就是空转，所以不需要分叉；真要分叉，
  先把 `pack_single.py` 里那条「逐字同源」断言删掉，别让它一直红着。
- 验证：`python _verify/check_voice.py` 27 条全绿，
  `python _verify/check_voice_single.py` 双桌各 11 条全绿（含打包产物），
  `python ui-kit/tools/verify_kit.py` 全绿。

### 20. 非正式沟通 · 补上中国国旗（本次）

页面上只有五个对方席位的圆形国旗，`中国代表团` 出现时没有旗面。01 邀请单和 02
的「我方提供 / 期望对方提供」四段抬头前都补了 18px 的圆形小国旗；真实会话里
中国也可能是对方席位，引擎重画头像时同样认 `cn`（顺带补了 `eu`），不再退成首字。

| 文件 | 改动 |
| --- | --- |
| `非正式沟通.html` | 01 / 02 的四个席位名（`inviteOfferName` / `inviteAskName` / `giveName` / `askName`）前加 `.party-mark` 小国旗；`?v=` 提到 `20261217a` |
| `非正式沟通/styles.css` | 新增 `.party-mark`（18px 圆形旗面，隐去无旗席位）；资源引用 `?v=` 提到 `20261217a` |
| `非正式沟通/app.js` | 内置 `cn` / `eu` 旗面，和设计稿抓到的五面合成 `FLAG_SVGS`；`paintPartyFlag()` 在邀请、切换对象与引擎会话时同步抬头旗面；`installEngineParties()` 按 `viewer` / `party.self` 认我方席位，`partyFaceHtml()` 改读 `FLAG_SVGS` |
| `非正式沟通/preview.png` | 按带国旗的 01 屏重出 |

## 组件库（ui-kit）

两个牌桌的样式全部收进 `ui-kit/`，页面里只剩一行 `<link>`：

| 页面 | 引的是 |
| --- | --- |
| `Diplomat-多边谈判/index.html` | `../ui-kit/kit.css` |
| `Diplomat-单文件版/index.html` | `../ui-kit/kit.css` |

- **样式也要防缓存**：两个入口 `kit.css` 带 `?v=`，`build_kit.py` 生成的每条
  `@import` 又自动带该组件 CSS 的 mtime（`?v=<mtime>`）。改完组件样式后重跑
  `build_kit.py`（入口 HTML 的 `kit.css?v=` 顺手提一版）；否则浏览器可能继续用
  内存里的旧组件 CSS——顶栏问号小框的 `.help-menu` 曾因此“点了没反应”。
- **39 个组件，一个组件一个目录**：`ui-kit/components/<编号-组件名>/`，
  目录名里的编号就是级联顺序（前 34 个和拆库前 `index.html` 里那批 `<link>` 一一对应，
  `37` 是后来补上的对方态势席位列，`38` 是外交渠道的非正式沟通，
  `39` 是多边报价板的席位并排，`40` 是 Agent 递话时的下滑提示条，
  `41` 是顶栏的朗读开关与语速）。
- **`ui-kit/catalog.html` 是组件总览**：每个组件都带真实渲染的预览、它用的选择器、
  有哪些状态、对应哪个 CSS 文件，还能一键看 / 复制标记。改完 CSS 刷新即变。
- **怎么改**、**改哪一行**、**有哪些坑**（级联顺序、手写示例、id 重复）
  全写在 [`ui-kit/README.md`](ui-kit/README.md)。
- 拆库时做了逐像素校验：多边牌桌改前改后一致；双边牌桌原单文件 vs 拆出来的
  目录版在五个视口下一致。细节见 `ui-kit/README.md` 最后一节。

`Diplomat-单文件版.html` 现在是**打包产物**，由 `ui-kit/tools/pack_single.py`
从 `Diplomat-单文件版/` 目录打出来，别手改那个 2 MB 的文件：

```powershell
python ui-kit/tools/pack_single.py    # → UI/Diplomat-单文件版.html
```

## 怎么打开

不要双击，用静态服务打开（localStorage 在部分浏览器的 `file://` 下会被限制，而整条链的状态全压在 `neg-*` 上）：

```powershell
cd "D:\RainbowKATE\大学研究生时\华为杯\Huawei\UI"
python -m http.server 8000
# → http://127.0.0.1:8000/
# → http://127.0.0.1:8000/ui-kit/catalog.html   组件库总览
```

谈判桌要真建局时，场景过渡页默认请求「当前访问主机 + 8765」（`location.hostname`：本机打开是 `127.0.0.1`，局域网打开就是本机局域网 IP），可用 `?api=` 覆盖；没有后端时会自动降级为本地演示（`mode=local`）。同版语音包同理走「当前主机 + 8770」。

局域网联机：双击仓库根目录的 `启动试玩_局域网.bat`。有 `Diplomat LAN` 防火墙规则时，它让 `api.py`（`NEG_HOST=0.0.0.0`）、静态服务（`--bind 0.0.0.0`）与语音包（`--host 0.0.0.0`）直接监听；没有规则时自动改用「已被防火墙放行」的 Python 对外监听（`scripts/find_front_python.ps1` 找、`scripts/lan_proxy.py` 把 8765 转给 `127.0.0.1:18765` 的真实后端），不需要管理员权限。`scripts/lan_ip.py` 取本机 IP 并打印分享地址；其他设备连同一个 Wi-Fi 后打开 `http://<本机IP>:8000/play.html` 即可，也可以用电脑名 `http://<计算机名>:8000/play.html` 或 `http://<计算机名>.local:8000/play.html`（mDNS）。旧的本机服务若只监听 127.0.0.1，脚本会逐个询问是否关闭并改用局域网监听。

外网联机：双击仓库根目录的 `启动试玩_外网.bat`。它先确保局域网服务启动，再起 `scripts/public_gateway.py`（`127.0.0.1:8088`，静态页面 + `/api/*` 转 8765 + `/voice/*` 转 8770，并往 HTML 注入 `__DIPLOMAT_API_BASE` / `__DIPLOMAT_VOICE_BASE` 指向同源路径），最后用 `scripts/public_tunnel.py` 经系统 OpenSSH 的 `ssh` 连 `srv.us`（`-R 1:127.0.0.1:8088`，密钥在 `runtime/srvus_key`，当前地址在 `runtime/public_url.txt`）。页面里的 API / 语音地址仍可用 `?api=` 覆盖；公网模式不要求改动防火墙出站规则。

## 没搬的东西

`src/`（源码）、`dist/`（Vite 构建产物）、`public/`、`scripts/`（CDP 脚本）、`package.json`、`vite.config.js`、`build-single.mjs`、`domain.md`。
这些是构建工具链，不参与页面跳转。`Diplomat-多边谈判/` 是成品目录，
`Diplomat-单文件版.html` 由 `ui-kit/tools/pack_single.py` 从目录版打出来。

## 已知遗留

- **`chip-2025` 的角色卡偏空**：该案例 `parties[].public` 里没有 `public_constraints` 和 `key_quotes` 两个字段（六方会谈有 3 条 + 1~2 条、美法有 3 条 + 1 条），所以那张卡只剩「公开立场 + 风格」，下半张是空的。补齐字段后重跑 `python build_data.py <case.json>` 即可，不用动 `app.js`。
- `Diplomat-多边谈判/索引对象.html` 里写着读 `../cases/index.json`，源目录里本来就没有 `cases/`，`file://` 下也会被浏览器拦 fetch——它自带 3 个内置议题兜底。
- 1vN / 观战的语义没有传到谈判桌：两份牌桌都只读 `session` / `mode` / `demo` / `topicTitle`，不读 `neg-pick` / `neg-scene` / `rivals`。席位多寡取决于建局接口返回什么。

## 接入引擎（3.1 后端，12/15）

最新谈判桌 `Diplomat-多边谈判/index.html` 新增两份脚本，接线时不需要改页面结构：

| 文件 | 作用 |
| --- | --- |
| `js/engine-bridge.js` | 只在 URL 带 `session=` 且不是 `demo=1` 时启用。包装 `fetch`：把 app.js 的 `/action` 适配成 3.1 契约（`target_party_id`、只发改动的 `offer_patch`、按服务端 `available_cards` 选 `action_type`/`card_payload`）；玩家一手后连续 `/auto_step` 推进 AI 席位，停在“轮到玩家 / 表决 / 签署 / 终局”；把 `offers` 汇总成 app.js 认的 `opponent_offer`；暴露 `window.__engineBridge` |
| `js/engine-controls.js` | 补 3.1 逐条款流程里 app.js 没有的界面：条款表决（`/vote`）、最终协议签署（`/sign`）、结束本条款动议（`/clause/motion`）、调用 `/debrief` 写 `neg-report`；左下角状态胶囊显示当前轮到谁/表决/签署进度；结局图鉴读 `/cases/{id}/gallery`，解锁记录用 `diplomat-gallery:<case_id>`（与稳定版同一键） |

同时做了几处对小压缩产物 `js/app.js` 的最小补丁（无源码，改前已在 `_backup/UI_engine_integration_20261215/` 留副本）：

- `Eo()` 不再只认“我方/第一个对方”，按 `state.scenario.parties` 注入全部席位（否则 `kp/kr/fr` 发言会在渲染时找不到席位）；`fe` 同步清掉默认的 EU/JP/RU 演示席位。
- 补 `kp / kr / fr` 三面旗；`de()` 在每次应用局面后刷新发言对象条，避免初始渲染停在默认席位。
- `Vn()` 在其它席位还没有报价时，把 `counter_offer` 回退成 `offer`，不再误报 NEED_COUNTER。
- `window.__diplomat` 暴露 `applyState / refresh / finalize`，供控制层刷新局面和终局复盘。

建局入口 `loading page/scenario loading.html` 也改为按 `neg-request.caseId / playerSeat` 发 `POST /session {case_id, player_seat, mode, ai_mode}`；案例请求失败时不再回退芯片场景（`buildForAuto` 对案例也走真实离线会话，不再播芯片录制局）。`ai_mode` 默认 `auto`（自动检测），也可在 URL 上显式带 `ai_mode=online|offline`。

自动推演（`mode=auto`）对写了 `meta.historical` 的案例改由服务端逐条回放 `timeline + events`，事件卡就是史实本身，不再产生 AI 自由行动账本；轮次 = 时间线条数 + 事件卡条数（六方 16、美法 DST 16、联大 1803 17），最后锁定 `meta.historical.clause_values` 并落到历史真结局。`chip-2025` 是「史料局·推演」，没有历史真结局，保留 AI 对 AI 与录制回放。前端不用改：仍按原节奏调用 `/auto_step`，状态里 `round / scenario.max_rounds / events / ending_id` 都是服务端现算的。

### 推进闸门（12/17）

- 开局简报 / 角色卡两屏（`#diplomat-intro`）还在时，`mode=join` 的 `engine-bridge` 不调用 `/auto_step`，`mode=auto` 的 app.js 自动循环也原地等待；两屏关掉后自动接上。
- 谈判中每张新事件卡（`.ec-overlay`）出现时 AI 席位先停在当前局面，等玩家点「继续谈判」/关掉卡后再续推；事件卡排队时不会在两张卡之间抢跑。
- 事件卡由 app.js 的 `da()` 弹出；bridge 后台 `settle → applyState` 已补上 `da()`，所以续推途中产生的事件卡不会只进清单不弹卡。`engine-controls.js` 的 `maybePump` 也先看闸门，避免 `applyState → 通知 → 再 settle` 形成空转。

暗线：`非正式沟通.html` 里对服务端交易单（id `st-*`）点「接受 / 拒绝」会通过 `postMessage` 交回牌桌，由 `engine-bridge` POST `/side_talk`；设计稿样张仍只在本页生效。尚未接的是“发起场下接触 / 还价”的引擎表单、`/fork`+`/compare` 分支对比，以及首页的在线/离线模式选择。

### 双边牌桌接通（12/17）

`Diplomat-单文件版/` 目录版和 `Diplomat-单文件版.html` 产物也接上了同一套 3.1 引擎：

- `Diplomat-单文件版/index.html` 加载 `js/engine-bridge.js`、`engine-controls.js`、`exchange-mode.js` 三份脚本，与多边那边逐字同源；`pack_single.py` 打单文件时内联这三份，并在构建时校验一致。
- 单文件版 `app.js` 补出 `window.__diplomat.applyState / refresh / finalize`、`?api=` 基址覆盖，并把席位表按 actor 注入（`us-france-dst-2021` 这类非 `cn/us` 双边局也能正常渲染和出牌）。
- 单文件产物躺在 `UI/` 根目录，`engine-controls.js` 的投票页 iframe 路径按页面位置判断：目录版用 `../投票页.html`，根目录产物用 `投票页.html`。
- 改写后重跑 `python ui-kit/tools/pack_single.py` 生成 `Diplomat-单文件版.html`。

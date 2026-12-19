# 卷轴展开 · 谈判前简报

DIPLOMAT 事件卡 / 谈判前简报的卷轴式 UI 动效 Demo。

## 预览

| 事件 | 议题 | 来源 |
| --- | --- | --- |
| ![事件](preview/desktop-event.png) | ![议题](preview/desktop-issues.png) | ![来源](preview/desktop-sources.png) |

动效关键帧：[unroll.gif](preview/unroll.gif) ／ [unroll.webp](preview/unroll.webp)  
移动端：[mobile-event.png](preview/mobile-event.png)

## 运行

服务器模式通过 `fetch()` 读取 `cases/<case_id>/case.json`：

```bash
npm install
npm run dev
```

打开终端输出的本地地址即可；根入口会自动跳转到 `背景卡ing.html`，并保留 URL 查询参数。

也可以直接双击 `背景卡ing.html`。`file://` 模式会读取同目录下由原始 JSON 生成的 `case.data.js`，不依赖服务器。B 组更新 `case.json` 后，同步文件并执行 `npm run build:cases` 重新生成回退文件；`case.data.js` 不要手改。

## 交互

- 首次进入自动展开卷轴，露出第一页。
- 左侧三枚索引页签 **1 / 2 / 3**，分别对应「事件 / 议题 / 来源」，点击切换。
- 键盘：`↑` `↓` 切换，`Home` / `End` 跳转，`1` `2` `3` 直达。
- 右上角「重播」：卷起后重新展开，便于演示。
- 支持 `prefers-reduced-motion`：直接呈现最终状态，不做位移与模糊。
- 移动端保留左侧索引，缩窄卷轴并压缩版式；内容超出一页时，纸张底部出现「向下滑动」提示，滚到末尾自动消失。

## 动效构成

1. **展开**：顶部木轴先落位；羊皮纸用 `clip-path: inset()` 自上而下展开，底部木轴同步下移，边缘带卷起阴影。
2. **落墨**：纸张展开约 60% 时，标题、段落、议题条、来源卡依次淡入并轻微上浮，形成“墨迹落定”的节奏。
3. **索引**：三枚页签随后滑入；当前页签向外抽出，黄铜高亮，未选中保留深色木牌质感。
4. **翻页**：旧页淡出，新页淡入；纸张表面扫过一道高光，木轴纹理轻微转动，形成“换卷”的触感。
5. **环境**：尘埃粒子、暗部光晕、极轻的指针视差，不抢正文。

## 文件

- `背景卡ing.html`：三页结构与无障碍标记，正文由案例数据填充
- `scroll.css`：羊皮纸、木轴、页签、响应式、动画与 reduced-motion
- `scroll.js`：展开时序、页签状态、键盘、重播、视差、案例加载与对外 API
- `case-adapter.js`：读取、校验 `case.json`，转换为仅含当前席位机密内容的视图模型；支持 `file://` 回退
- `briefing-view.js`：将背景、议题、时间线、来源与席位目标渲染到三页
- `scripts/build-case-fallbacks.mjs`：从原始 JSON 生成 `case.data.js`
- `scripts/test-case-loading.mjs`：直接打开场景的读取回归测试，运行 `npm run test:cases`
- `cases/`：B 组案例资料的本地连接副本，原始数据仍由 B 组案例库维护

## 嵌入游戏壳

把整个目录复制到现有前端，按顺序引入静态文件：

```html
<link rel="stylesheet" href="event-scroll-demo/scroll.css" />
<script src="event-scroll-demo/case-adapter.js"></script>
<script src="event-scroll-demo/briefing-view.js"></script>
<script src="event-scroll-demo/scroll.js"></script>
```

`scroll.js` 在 `window` 上暴露了一个很小的控制面：

```js
ScrollBriefing.open();      // 重新展开
ScrollBriefing.replay();    // 卷起 -> 展开
ScrollBriefing.goTo(1);     // 切到第二页（0-based）
ScrollBriefing.getPage();   // 当前页
ScrollBriefing.isReady();   // 是否完成展开

await ScrollBriefing.loadCase({
  caseId: 'chip-2025',
  viewerId: 'cn'
});                        // 读取并切换案例 / 席位
await ScrollBriefing.listCases();
ScrollBriefing.getCase();  // 当前已裁剪的视图模型
```

也可用 URL 直接指定：

```text
?case=sixparty-2005&seat=cn
?case=chip-2025&seat=us
?case=us-france-dst-2021&seat=fr
```

数据接口默认读取 `./cases`，游戏壳若放在其他目录，可在加载 `scroll.js` 前调用 `CaseLibrary.configure({ baseUrl: '...' })`。视图模型只保留当前席位的目标、任务、胜负条件和 BATNA；其他角色仅映射公开字段。静态演示仍会下载原始 JSON，正式多人前端应由服务端按 viewer 裁剪后再下发。

加载完成后自动播放；游戏壳也可在事件卡弹出时调用 `ScrollBriefing.open()` 或 `replay()`。

## 内容

- 默认案例：`cases/sixparty-2005`；同时支持 `chip-2025` 与 `us-france-dst-2021`。
- 事件页：案例背景 / 各方公开立场 / 完整时间线。
- 议题页：3–5 个核心议题 / 真实初始值 / 当前席位目标、权重、胜负条件与 BATNA。
- 来源页：完整来源清单 / 核实状态 / 原始 URL / 原文摘录，摘录保留原文语言。

## 说明

- 字体使用系统宋体 / Noto Serif SC 回退，不请求外部字体，断网也能保持版式。
- 没有使用 GSAP 或第三方动画库，全部由 CSS keyframes + JS 时序驱动。

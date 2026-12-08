# C · 12/08 语音接口 spec（只设计，不实现）

- 角色：成员 C（语音接口）
- 边界：**今天只给 A 路径与接口，不接实现**；不改前端构建产物 `Diplomat-单文件版.html`，不改 `_backup*`
- 目标：`speak / stop / queue` 三个方法 + 资源约定 + 静默降级 + A 的接入点

---

## 0. 现状核查（与任务书口径的差异，必须先说清）

任务书写「语音是纯前端 `src/services/tts.js`、后端 `/tts` 返回 501、仓库 0 个音频文件」。**实测不完全成立**：

| 事实 | 位置 | 状态 |
|---|---|---|
| 语音服务（HTTP） | `voice/server.py` | 已实现：`GET /health`、`GET /manifest`、`GET /audio/<file>`、`POST /tts`（SAPI5 → `audio/wav`，SHA1 缓存），独立监听 8770 |
| 预录音频 | `voice/pack/` | **已有 18 条**：`event-C01..C10.wav`（10 条事件卡）+ `line-open / line-your-turn / line-event / line-deal / line-deadlock / line-timeout / line-vote / line-sign.wav`（8 条流程线） |
| 音频清单 | `voice/pack/manifest.json` | 已生成（`version / engine / items[]`，含 `id / kind / party / seconds / bytes / file`） |
| 播放器门面 | `voice/player.js` | 已实现 `speak / stop / status`；内部 FIFO 队列、`priority` 插队、`interrupt` 先停、浏览器 `speechSynthesis` 兜底 |
| 前端语音服务 | `src/services/tts.js` | 已导出 `speak / stop`；**没有 `queue` 导出**；走浏览器 `speechSynthesis`，并有 `probe('/tts')` 探测后端 |
| 后端 8765 `/tts` | `Huawei/api.py` | `GET` 探针正常；`POST` 未配置 → `503 TTS_NOT_CONFIGURED`；已配置也 → `501 TTS_NOT_IMPLEMENTED`（骨架） |
| 控件 | `src/components/DialogueStage.js::SpeechControls` | 已存在，当前只渲染控制区（音量 / 语速 / 音色 / 字号），未直接调播放器 |

因此本 spec 分两层：
- **现状层**：`voice/pack/*.wav` + `voice/player.js` + 前端 `tts.js`；
- **目标层**：任务书要求的 `speak / stop / queue` 与 `public/voice/event-<CARD_ID>.mp3`。

两者不冲突，但要由 A 决策「资源表以哪一层为准」，见第 3 节。

---

## 1. 接口

### 1.1 `speak(text, { party, priority, interrupt, id })`

| 参数 | 类型 | 默认 | 语义 |
|---|---|---|---|
| `text` | `string` | — | 待播报文本；空串直接返回 `false` |
| `party` | `string` | `"us"` | 音色归属（`cn` / `us` / 多边 `P*`），只影响音色，不影响队列顺序 |
| `priority` | `bool` | `false` | `true` 时插到队首（事件卡 / 终局提示可插队） |
| `interrupt` | `bool` | `false` | `true` 时先 `stop()` 再入队（抢占式播报） |
| `id` | `string` | `null` | 幂等键；同 `id` 已播过则跳过（防止重绘重复朗读） |

返回 `Promise<boolean>`：入队成功 `true`；`supported=false` 或文本为空 `false`。**任何异常都不得 reject 到主流程**。

### 1.2 `stop()`

- 清空待播队列；
- 停止当前播放；浏览器兜底时调用 `speechSynthesis.cancel()`；
- 幂等、无返回值、不抛错。

### 1.3 queue 语义

| 规则 | 说明 |
|---|---|
| 先进先出 | 默认 `push` 到队尾；同一回合多条发言按产生顺序播 |
| 同优先级不打断 | 正在播的一条播完，再取下一条；后来的普通发言不得打断当前 |
| 事件卡可插队 | 事件卡 / 终局提示用 `priority=true`，`unshift` 到队首，播完当前即插播 |
| 抢占式播报 | 用户点「重播」或切场景用 `interrupt=true`，先 `stop()` 再入队 |
| 队列上限 | 上限 24（沿用 `voice/player.js` 的 `maxQueue`）；溢出丢最旧，避免语音堆积打架 |
| 回放模式 | 自动播报关闭，只保留手动重播（`replay`），防止 1 分钟 6 手回放时语音叠音 |

---

## 2. 资源约定

### 2.1 目标约定（任务书）

- 事件卡预录音频：`public/voice/event-<CARD_ID>.mp3`，10–20 条；
- 命名与事件卡 id 一一对应（如 `event-C01.mp3`）；
- 动态文本（模型发言 / 自由文本）不预录，走浏览器 TTS 兜底；
- 音频资源缺失是**正常状态**，不得报错、不得阻断。

### 2.2 现有资源与映射（给 A 的选项）

| 方案 | 做法 | 代价 |
|---|---|---|
| A1（推荐，改动最小） | 资源表直接读 `voice/pack/manifest.json`，播放 `.wav`；`public/voice/` 只作为后续新资源的追加目录 | 与任务书 `.mp3` 命名不一致，需在 spec 里注明 |
| A2 | `build_pack.py` 增加 mp3 输出 + 复制到 `public/voice/`；前端按 `event-<CARD_ID>.mp3` 直取 | 需要编码器与构建步骤，体积与兼容性要复测 |
| A3 | `public/voice/` 下放同名 `.mp3` 映射文件，前端先试 mp3、失败回退 `voice/pack/*.wav` | 维护两份资源，需防漂移 |

**今日不选、不改、不删既有 `voice/` 包**。A 决定后，C 在 12/09 只补资源表适配，不碰音频内容。

### 2.3 音色

- 我方（`cn`）与对手（`us`）各固定一个音色，不用随机男女声；
- 系统音色不足时用 `pitch` 模拟（男 `0.75` / 女 `1.1`），沿用 `tts.js` 既有规则；
- 偏好（自动播报开关、音色、音量、语速、字号）存 `localStorage`，刷新后恢复。

---

## 3. 降级矩阵（静默，不阻断谈判）

| 触发 | 行为 | 对外表现 |
|---|---|---|
| 浏览器不支持 `speechSynthesis` | `supported=false`，`speak` 返回 `false` | 无声，无报错 |
| 无可用音色 | 跳过该条，继续下一条 | 无声，无报错 |
| 后端 `/tts` 非 2xx / 超时 | 静默切浏览器 TTS | 不弹窗、不打断 |
| 音频加载 / 播放失败（autoplay 被拒、解码失败） | `stop()` + 静默丢弃该条 | 不报错 |
| 切页 / 组件卸载 / 重新建局 | `stop()`，清空队列 | 声音不跨页延续 |
| 回放模式 | 自动播报关闭，仅手动重播 | 不叠音 |

铁律：语音是**纯增强**。任何分支都不得让 `speak` 的异常冒泡到谈判主流程。

---

## 4. A 的接入点

`src/components/DialogueStage.js` 的 `SpeechControls` 只允许调用这三个方法，**不得**直接碰 `window.speechSynthesis`，也**不得**直接 `fetch('/tts')`：

```js
// 目标门面（示意，今日不实现）
import { speak, stop, queue } from '../services/speech.js';

// 1) 自动播报一条新发言（只对「追加单条新发言」触发）
await speak(text, { party, priority: false, interrupt: false, id: speechKey });

// 2) 用户点喇叭重播
await speak(text, { party, priority: false, interrupt: true, id: null });

// 3) 事件卡 / 终局插队
await speak(cardText, { party, priority: true, interrupt: false, id: cardId });

// 4) 切页 / 停止
stop();

// 5) 队列状态（调试）——只读，不参与布局
queue.status();   // { queued, busy, pack }
```

接入约束：
- **只在「追加单条新发言」时触发**播报；不得对全量重绘触发，否则历史发言会被从头重读；
- 不得用 `MutationObserver` 监听消息列表（无法区分追加与重绘）；
- `SpeechControls` 的 DOM 只负责偏好控件；播放调用由谈判页在「新发言落地」时发起；
- 前端构建产物 `Diplomat-单文件版.html` 由 A 在源码改完后用 `node build-single.mjs` 重新打包，C 不碰。

---

## 5. 今日不实现 / 12/09 待办

| 项 | 状态 |
|---|---|
| 新增 `queue` 导出 | ❌ 今日只定义语义；`voice/player.js` 已有内部队列，是否提升为独立门面待 A 定 |
| 改 `src/services/tts.js` | ❌ 不改 |
| 实现 8765 `/tts` 的 501 | ❌ 等官方文档（endpoint / 鉴权 / 音色 ID）与 A 决策 |
| 新增音频文件 / 转 mp3 | ❌ 不改既有 `voice/pack` |
| `DialogueStage.js` 接入三方法 | ❌ 等 A 排期 |

待 A 回答的两个问题：
1. 资源表以 `voice/pack/manifest.json`（wav）为准，还是新建 `public/voice/*.mp3`（A1 / A2 / A3）？
2. `queue` 是暴露为独立导出，还是只保留 `voice/player.js` 内部队列 + `status()` 只读？
# C · 12/09 语音交接（Voice Handoff）

- 交接人：成员 C（语音）
- 日期：2026-12-09
- 模块目录：`voice/`（在仓库根，与 `Huawei/` 平级）
- 基线：`feat/tts-broadcast`

## 1. 启动

```bat
cd /d "C:\Users\Lenovo\OneDrive\文档\GitHub\Huawei\voice"
start.bat
```

- 服务端口 **8770**（`server.py`）。
- 探针：浏览器打开 <http://127.0.0.1:8770/health>，`ok:true` 表示本机有中文语音。
- 离线、免 Key、免联网：不依赖谈判后端，单独进程即可跑。

## 2. 今日自测输出（`python test_voice.py`，实际）

```
[ok] /health 200 engine=sapi5 ok=True pack=18
[ok] /manifest 200 items=18
[ok] /tts 200 bytes=152558 riff=True
[ok] /tts cache hit 0.03s
ALL PASS
```

## 3. 接口

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/health` | 引擎、音色、预录条数 |
| GET | `/manifest` | 预录清单（前端据此决定播本地文件） |
| GET | `/audio/<file>` | 播 `pack/` 里的预录 wav（只允许 pack 内文件） |
| POST | `/tts` | `{"text":"...","party":"cn","rate":0,"pitch":0}` → `audio/wav` |

全部开 CORS；`/tts` 同句命中缓存（见自测 `cache hit 0.03s`）。

## 4. player 用法（前端）

```js
import { createVoicePlayer } from './voice/player.js';

const voice = createVoicePlayer({ base: 'http://127.0.0.1:8770' });

// 有预录命中就传 id：走本地文件，零等待
await voice.speak('本轮谈判开始。', { id: 'line-open', party: 'cn' });

// 动态文本：走 /tts，服务端缓存同一句
await voice.speak(eventCard.text, { party: 'us', priority: true });

voice.stop();     // 切页 / 关闭播报
voice.status();   // { queued, busy, pack }
```

- `speak` 返回 `Promise<boolean>`（true=实际播出，false=静默降级/被 stop）。
- `priority:true` 插队；`interrupt:true` 先 `stop()`。
- 队列上限 `maxQueue`（默认 24），超出丢最早。

## 5. 三级降级（顺序固定）

1. **预录包**：`manifest.json` 命中 `id` 或原文 → `GET /audio/<file>`；
2. **本地合成**：未命中 → `POST /tts`（缓存同句）；
3. **浏览器 TTS**：服务没起 / 合成失败 → `window.speechSynthesis`。

三步都失败才算静默失败，**绝不阻断谈判主流程**。`fallbackToBrowser:false` 可关掉第 3 级。

## 6. 给 A 的接入片段（5 行）

```js
import { createVoicePlayer } from './voice/player.js';
const voice = createVoicePlayer({ base: 'http://127.0.0.1:8770' });
await voice.speak(text, { id: 'line-open', party: 'cn' }); // 预录包 → /tts → 浏览器，三级自动降级
// 切页 / 关闭播报：
voice.stop();
```

只想保留现有 `src/services/tts.js` 的 UI 控件时，把 `speakChunk()` 里的
`new SpeechSynthesisUtterance(...)` 换成 `voice.speak(text, { party })` 即可，
队列、朗读高亮、字号都不动。

## 7. 已知限制

- **音色**：SAPI 只有 `Microsoft Huihui Desktop`（中文女声）。美方靠 `rate=-2, pitch=-3` 区分，不是真男声；换 `engine.py` 的 `VOICE_PRESETS`/`synthesize()` 可换自然音色，接口不变。
- **中文路径**：SAPI 打不开中文路径（`0x80045040`），引擎先合成到 `%TEMP%` 再复制回 `cache/`，`%TEMP%` 必须可写。
- **无桌面会话**：CI / 服务账号等无交互桌面环境 PowerShell 可能起不来；本地双击 `start.bat` 正常。
- **预录体积**：18 条约 7 MB；瘦身只保留 `compute-chip` 10 张或把截断 110→70。
- **缓存**：`voice/cache/` 与 `voice/__pycache__/` 已由 `.gitignore` 排除，不入库。

## 8. 换引擎（火山 / edge-tts）

只改 `engine.py` 的 `synthesize(text, party, ...)`（返回 `Path` 即可）；
`server.py` 只依赖 `engine.synthesize` 与 `engine.probe`，接口与 player 都不用动。
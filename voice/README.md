# Diplomat 独立语音包 · Voice Pack

离线、免 Key、免联网的语音模块。**不依赖谈判后端**，单独一个进程就能跑：
前端 HTTP 调它，或者直接用 `player.js` 播预录音频。

```
voice/
├─ server.py        HTTP 服务：/health /manifest /audio/<file> /tts
├─ engine.py        SAPI5 合成引擎（缓存 + 中文路径规避）
├─ synth.ps1        PowerShell 合成脚本（SpVoice + SpFileStream）
├─ build_pack.py    预录生成器：事件卡 + 固定台词 → pack/*.wav + manifest.json
├─ player.js        前端播放器（ESM，无依赖）：speak / stop / queue
├─ pack/            预录音频 + manifest.json（18 条，约 7 MB）
├─ cache/           动态合成缓存（不进版本库）
├─ start.bat        一键启动
└─ test_voice.py    自测：health / manifest / tts
```

## 快速开始

```bat
cd /d "C:\Users\Lenovo\OneDrive\文档\GitHub\Huawei\voice"
start.bat
```

浏览器打开 <http://127.0.0.1:8770/health>，看到：

```json
{"engine":"sapi5","ok":true,"pack_items":18,"voices":["Microsoft Huihui Desktop", ...]}
```

`ok: true` 表示本机有中文语音。没有的话服务仍会起来，前端自动退回浏览器 TTS。

## 接口

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/health` | 引擎、音色、预录条数 |
| GET | `/manifest` | 预录清单（前端据此决定播本地文件） |
| GET | `/audio/<file>` | 播 `pack/` 里的预录 wav |
| POST | `/tts` | `{"text":"...","party":"cn","rate":0,"pitch":0}` → `audio/wav` |

全部开 CORS，`/audio` 只允许 `pack/` 内的文件。

## 预录包

```bat
python build_pack.py                    :: 全量：C01–C10 + 8 条固定台词
python build_pack.py --only C01 C02     :: 只补两张
python build_pack.py --pool unclos      :: 换一个卡池
```

- 卡池默认读 `../Huawei/event_cards.json` 的 `compute-chip`（10 张）；
- 事件卡播报 = `标题。正文`（截 110 字），语速 +1；
- 固定台词：`line-open / line-your-turn / line-event / line-deal / line-deadlock / line-timeout / line-vote / line-sign`；
- 产物：`pack/<id>.wav` + `pack/manifest.json`（含时长、字节数、文本）。

## 前端接入（给 A）

```js
import { createVoicePlayer } from './voice/player.js';

const voice = createVoicePlayer({ base: 'http://127.0.0.1:8770' });

// 有预录条目就传 id：走本地文件，零等待
await voice.speak('本轮谈判开始。', { id: 'line-open', party: 'cn' });

// 动态文本：走 /tts，服务会缓存同一句
await voice.speak(eventCard.text, { party: 'us', priority: true });

voice.stop();          // 切页 / 关闭播报
voice.status();        // { queued, busy, pack }
```

播放优先级：**预录包 → /tts → 浏览器 speechSynthesis**。三步都失败才算静默失败，不会阻断谈判。

如果只想保留现有 `src/services/tts.js` 的 UI 控件，把 `speakChunk()` 里的
`new SpeechSynthesisUtterance(...)` 换成 `voice.speak(text, { party })` 即可，
队列、朗读高亮、字号这些都不用动。

## 已知限制

- **音色**：SAPI 只有 `Microsoft Huihui Desktop`（中文女声）。美方用 `rate=-2, pitch=-3` 区分，不是真男声。想要自然音色，换 `engine.py` 的 `VOICE_PRESETS` 与 `synthesize()` 即可，接口不变。
- **路径**：SAPI 打不开中文路径（`0x80045040`），引擎先合成到系统临时目录再复制回 `cache/`，所以 `%TEMP%` 必须可写。
- **无桌面会话**：在无交互桌面的后台环境（CI / 服务账号）里 PowerShell 可能起不来；本地双击 `start.bat` 正常。
- **预录体积**：18 条约 7 MB。要瘦身就只保留 `compute-chip` 的 10 张，或把 `build_pack.py` 里的截断从 110 改到 70。

## 换引擎（火山 / edge-tts）

只改 `engine.py`：

```python
def synthesize(text, party="cn", ...):
    return my_tts(text)   # 返回 Path 即可，server/player 不用动
```

`server.py` 只依赖 `engine.synthesize` 与 `engine.probe`，换实现不影响接口。

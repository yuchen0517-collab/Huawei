# C · 12/10 语音接入说明（Voice Integration）

- 交接人：成员 C
- 日期：2026-12-10
- 前端工程：`Diplomat-components(1)/Diplomat-components(1/`
- 语音包：仓库根 `voice/`（`server.py` 127.0.0.1:8770）

## 1. 改了哪几行（仅 `src/services/tts.js`）

1. **顶部新增导入与状态**：`import { createVoicePlayer } from '../../../../voice/player.js';`
   + `VOICE_BASE='http://127.0.0.1:8770'`、`voicePlayer`、`voiceOnline`。
2. **`probeVoice()`**（新增）：`init()` 时 `fetch(VOICE_BASE + '/health')`，`ok:true` 才 `createVoicePlayer({base, fallbackToBrowser:false})`；
   与后端 AI 模式探测（8765 `/tts`）互不影响。新增 `isVoiceServerOnline()`。
3. **`speakChunk()` 分流**（原浏览器逻辑重命名为 `speakChunkNative`）：在线时先 `voicePlayer.speak(text, {party, id?, priority})`，
   成功返回 `{ended:true}`；异常 / 离线 / 返回 false → 静默回退 `speakChunkNative`（原 `new SpeechSynthesisUtterance`）。
4. **`runQueue()` / `speak()`**：新增 `priority` 参数并把 `id/priority` 透传给 `speakChunk`（预录包命中零等待）。
5. **`stop()`**：先 `voicePlayer.stop()` 再 `window.speechSynthesis.cancel()`——切页 / 关闭自动播报 / 手动 stop 三条路径都同时静音音频与浏览器 TTS。
6. **`speakEventCard(text, cardId, {party='cn', priority=true})`**（新增导出）：事件卡播报优先命中预录包（如 `id:'C01'`）。
7. **`speak()` 守卫放宽**：`if (!state.supported && !(voiceOnline && voicePlayer)) return false;`——仅语音包在线（无 speechSynthesis）时仍可播。

## 2. 行为（三级降级，固定顺序）

1. 预录包：`voicePlayer` 命中 `/manifest` 的 id / 原文 → `GET /audio/<file>`；
2. 本地合成：未命中 → `POST /tts`（服务端缓存同句）；
3. 浏览器 TTS：服务不在 / 合成失败 → 原 `speechSynthesis`（静默，不提示、不阻断谈判）。

## 3. 打包

```bat
cd "Diplomat-components(1)\Diplomat-components(1)"
node build-single.mjs
```
- 本次用随附 Node（v22）构建，`Diplomat-单文件版.html` ≈ **2118 KB**（player.js 已内联，体积上涨属正常）。
- 单文件内已含 `8770` / `/health` / `/manifest` 逻辑，可 `file://` 双击运行。

## 4. 回滚

```bat
git checkout -- src/services/tts.js
node build-single.mjs            :: 重新生成单文件版
```
或直接还原 `Diplomat-单文件版.html` 到上一版本。

## 5. 边界

- 音频资源只在 `voice/pack/`，**不复制**到前端目录；前端只连 `127.0.0.1:8770` 一个端口。
- `voice/cache/`、`voice/__pycache__/` 由 `.gitignore` 排除，不入库。
- 语音不可用不影响主流程（零配置可演示）。
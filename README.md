# 外交谈判模拟器 · Diplomat

> 一款「人 vs AI」的双边外交谈判推演 Demo：**五屏前端 + 规则引擎后端 + 会自己出牌的 AI 对手**。
> 中文界面 · 双击即用 · **没有 API Key 也能玩完整一局** · 不装 Python 也能看完整演示。

![首页](docs/images/01-home.png)

---

## 目录

- [这是什么](#-这是什么)
- [快速开始](#-快速开始)
- [怎么玩](#-怎么玩)
- [界面预览](#-界面预览)
- [目录结构](#-目录结构)
- [三种对手模式](#-三种对手模式)
- [技术架构](#-技术架构)
- [常见问题](#-常见问题)
- [验证记录](#-验证记录)
- [二次开发](#-二次开发)

---

## 📖 这是什么

你在谈判桌上扮演**中方（商务部 · 工信部）**，与**美方（商务部 BIS）**就
「先进计算芯片出口管制 + 关键矿产交换」逐轮交手：

- **出牌**：从 14 张策略卡（锚定报价、条件让步、议题捆绑、暂时休会……）里挑一张；
- **报价**：在报价板上对四条条款（芯片算力门槛 / 第三国再出口限制 / 关键矿产出口安排 / 协议退出与救济安排）逐条给出方案；
- **结算**：对手还价，规则引擎结算「利益 / 形象 / 信任」三项指数，中途还可能弹出突发事件卡；
- **收口**：谈成、谈崩、超时或一方退出后，引擎按四维权重给出 S/A/B/C/D 等级与总分。

它不是脚本动画：局面全部由后端引擎计算，前端只消费 `GET /state`；
对手可以是真大模型、离线规则对手，或引擎录制的整局回放。

| 亮点 | 说明 |
|---|---|
| **零配置可演示** | 起手式选「自动推演」，没 Key / 没后端也会自动回放一整局真实对局（约 1 分钟） |
| **离线可玩** | 没有 API Key 时自动降级为规则对手，全程不联网也能完整玩一局 |
| **规则可解释** | 条款校验、红线判定、三项指数、协议覆盖、四维评分都在引擎里，不是前端硬编码 |
| **可回溯** | 每手写入会话快照，支持回退版本、从任意分支 fork 重演、两局对比 |

---

## 🚀 快速开始

### 第 0 步：下载到本地

任选一种：

```bash
# 方式一：Git 克隆
git clone https://github.com/yuchen0517-collab/Huawei.git

# 方式二：浏览器打开仓库页 → 绿色 Code 按钮 → Download ZIP，然后解压
```

> 解压/克隆到**中文或带空格的路径**都可以（脚本用 `%~dp0` 定位自己）。
> 环境：Windows 10/11 + Chrome 或 Edge（一键脚本是 Windows 批处理；macOS / Linux 见 [常见问题](#-常见问题)）。

### 路线 A：零安装，一分钟看完一整局（推荐先试）

**不需要 Python、不需要 Key、不需要联网。**

1. 双击 **`启动Demo.bat`**，会自动打开首页；
2. 首页点 **「双边谈判」**；
3. 依次选择：`议题：算力资源分配与芯片出口管制` → `我方：中国` → `对手：美国` → `谈判方式：自动推演` → **进入谈判桌**；
4. 过渡页会提示「未检测到 API Key · 自动推演改播引擎录制的整局」，
   随后自动播放一局完整对局：自动选策略卡 → 打开报价板填报价 → 对手还价 → 三项指数变化 → 突发事件卡 → 「完整协议」→ 复盘报告；
5. 右下角「**自动演示中 · 第 n / 6 手 · 点此接管**」可以随时中断回放、自己出牌。

> 想先学规则：首页底部的 **「学习模式」** 是三关交互教程（学习地图 → 课程 → 情景小练 → 学习笔记），
> 纯前端、进度存在浏览器 localStorage，不需要后端也不需要 Key。

### 路线 B：完整版（本地后端 + 离线 AI 对手）

需要本机有 **Python 3.12+**（安装时记得勾选 *Add Python to PATH*）。

1. 双击 **`安装依赖.bat`** —— 只需一次，会在 `Huawei\.venv` 里装好 8 个依赖；
2. 双击 **`启动Demo.bat`** —— 会弹出一个命令行窗口（后端，`http://127.0.0.1:8765`）并自动打开首页；
3. 谈判方式选 **「参与谈判」**，按引导进入谈判桌，自己出牌；
4. 结束后点顶栏「中止谈判 → 确认结束」进入复盘页看评分。

> 这一步同样**不需要 API Key**：对手由 `Huawei/offline_opponent.py` 按双方红线与 ZOPA 推导报价。
> 命令行等价写法：
>
> ```bat
> cd Huawei
> .venv\Scripts\python.exe api.py
> ```

### 路线 C：接入真大模型对手（可选）

在**仓库根目录**（与 `启动Demo.bat` 同级）新建 `key.txt`，里面只写一行 DeepSeek API Key：

```text
sk-你的Key
```

再双击 `启动Demo.bat`。`Huawei\run_online.bat` 会把内容注入 `DEEPSEEK_API_KEY` 环境变量，
后端健康检查返回 `"mode":"online"`，对手改由大模型生成（每手约 4–5 秒）。

> **仓库里不包含任何 Key**，`key.txt` 已在 `.gitignore` 中。也可以直接在启动前设环境变量：
> `set DEEPSEEK_API_KEY=sk-...`

---

## 🎮 怎么玩

```
首页 → 起手式 → 过渡页（建场景 / 建会话）→ 谈判桌 → 复盘转场 → 复盘报告
```

| 屏 | 你要做的事 |
|---|---|
| 首页 | 选一种模式（本轮交付的主链路是**双边谈判**），或进「学习模式」先学 |
| 起手式 | 选议题 + 我方 + 对手 + 谈判方式（参与谈判 / 自动推演） |
| 过渡页 | 等进度条走满；后端在建场景与会话，失败会自动降级 |
| 谈判桌 | 左侧选策略卡 → 报价板填「我方报价」→ 点「结束本轮」；右侧可展开三项指数、对方态势、谈判红线、教练建议 |
| 复盘 | 看四维评分（实质质量 / 立场清晰度 / 外交手腕 / 情绪控制）、协议覆盖与关键节点 |

谈判桌上的几个要点：

- **一次「结束本轮」＝ 我方一手 + 对手一手**，顶栏轮次 +1；
- **策略卡有冷却与本局次数**，置灰的卡由服务端 `available_cards[].state` 决定，不是前端写死；
- **突发事件卡**每局随机弹 1–3 张，卡面写明双方实际指数增减，并留档在「突发事件」清单里；
- **红线判负**：报价触碰我方红线会被直接拒绝并提示触碰了哪一条。

---

## 🖼 界面预览

| 谈判桌 | 报价板 |
|---|---|
| ![谈判桌](docs/images/02-negotiation.png) | ![报价板](docs/images/03-quote-board.png) |

| 三项指数变化 | 终局 |
|---|---|
| ![指数](docs/images/04-indices.png) | ![终局](docs/images/05-endgame.png) |

| 复盘报告 |
|---|
| ![复盘](docs/images/06-debrief.png) |

更多交付证据（自动演示逐帧截图、突发事件卡端到端截图）在 `docs/evidence/`。

---

## 📁 目录结构

```text
Huawei/
├─ README.md                     本文件
├─ 启动Demo.bat                  一键启动：拉起后端 + 打开首页（没装 Python 就进本地演示）
├─ 安装依赖.bat                  一键装依赖：创建 Huawei\.venv
├─ 打开首页.bat                  只开前端页面（不启后端）
├─ Huawei/                       ★ 后端（Python 3.12+，FastAPI）
│  ├─ api.py                     HTTP 层：会话、行动、复盘、自动推演、分叉、对比
│  ├─ neg_cli.py                 对手 Agent：Prompt 组装 + 模型调用 + 输出归一化
│  ├─ negotiation_rules.py       卡牌契约校验、响应闭包、可用卡计算
│  ├─ offline_opponent.py        离线对手：按红线与 ZOPA 推导报价
│  ├─ prompt_context.py          按运行时场景生成对手 System Prompt
│  ├─ scenario_overrides.py      场景补丁、角色条款映射、max_rounds
│  ├─ session_store.py           会话落盘与恢复
│  ├─ neg_events.py              突发事件：抽题、结算、状态投影
│  ├─ event_cards.json           突发事件卡池（C01–C10）
│  ├─ card_registry.json         14 张策略卡的唯一事实来源
│  ├─ C 11.12 三指数/            ★ 规则引擎子系统（状态机 / 条款校验 / 三项指数 / 终局判定）
│  ├─ scenario agent v2/         ★ 场景编译器（内置场景数据 + 按议题现生成）
│  ├─ action_schema.json         行动契约 v2（JSON Schema）
│  ├─ openapi.json               接口契约（可直接导入 Postman / Apifox）
│  └─ test_*.py                  254 条接口 / 契约 / 回归测试
├─ Diplomat-components(1)/Diplomat-components(1)/   ★ 前端（原生 JS，无需构建即可演示）
│  ├─ Diplomat-单文件版.html      预构建产物，双击即用
│  ├─ first page/                ① 首页（双边 / 多方 / 观战 + 学习模式入口）
│  ├─ learn/                     ⓪ 学习模式（三关地图 / 课程 / 小练 / 笔记）
│  ├─ select/                    ② 起手式（议题 / 主体 / 谈判方式）
│  ├─ loading page/              ③ 过渡页　④ 复盘报告
│  ├─ src/                       谈判页源码（组件 / 状态 / 样式分层）
│  └─ build-single.mjs           重新打包单文件版（可选，需要 Node 18+）
└─ docs/
   ├─ 技术说明.md                详细技术口径：接口、契约、评分、已知限制、开发提示
   ├─ images/                    README 截图
   ├─ 截图/                     原始截图
   └─ evidence/                 验收证据（自动演示、突发事件卡）
```

---

## 🤖 三种对手模式

| 模式 | 触发条件 | 对手怎么来 | 适合 |
|---|---|---|---|
| **回放演示** | 起手式选「自动推演」且没有 Key / 后端未启动 | 播放引擎录制的一整局（`src/demo/replay.js`），6 手含 2 张突发事件卡 | 评审 1 分钟看完全流程 |
| **离线规则对手** | 后端已启动，但没有 `DEEPSEEK_API_KEY` | `offline_opponent.py` 按场景红线与 ZOPA 逐轮报价，不调用模型 | 本地调试、无网演示 |
| **在线大模型对手** | 配置了 `key.txt` 或 `DEEPSEEK_API_KEY` | 大模型生成行动，引擎校验并归一化后再落库 | 真实体验「人 vs AI」 |

---

## 🧠 技术架构

```text
浏览器（原生 JS 单页）
   │  GET /state、POST /action（client_action_id + base_version 做幂等与并发控制）
   ▼
FastAPI（Huawei/api.py，:8765）
   ├─ 会话层 session_store.py（快照 / 恢复 / 分叉）
   ├─ 对手层 neg_cli.py + offline_opponent.py + prompt_context.py
   └─ 规则引擎（Huawei/C 11.12 三指数/）
        ├─ 条款校验与红线判定
        ├─ 三项指数 interest / image / trust 逐方结算
        ├─ 突发事件 apply_index_changes
        └─ 终局判定（全协议 / 部分协议 / 僵局 / 退出 / 红线破裂）
```

主要接口（`http://127.0.0.1:8765`）：

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/` | 健康检查，返回 `{"status":"ok","mode":"online\|offline"}` |
| POST | `/session` | 建局（`{scenario_id, agent}`），返回完整局面 |
| GET | `/session/{id}/state` | 局面投影（含场景元数据、三项指数、突发事件卡） |
| POST | `/session/{id}/action` | 提交一手 |
| POST | `/session/{id}/auto_step` · `/takeover` | 自动推演推进 / 接管 |
| POST | `/session/{id}/debrief` | 终局后复盘（四维评分 + 协议覆盖） |
| POST | `/session/{id}/fork` · GET `/compare` | 分支重演 / 两局对比 |

内置场景（`Huawei/scenario agent v2/data/scenarios/`）：

| scenario_id | 议题 |
|---|---|
| `scn-chip-controls-0001` | 中美先进计算芯片出口管制与关键矿产交换（主场景，ZOPA：算力门槛 800–1500） |
| `scn-dst-cn-us-0001` | 中美跨境数字服务税与平台征税安排 |
| `scn-chip-controls-nozopa-0001` | 芯片议题「无合作区间」变体（用来演示谈崩） |

评分口径、行动契约、错误码、突发事件密度参数等细节见 **[docs/技术说明.md](docs/技术说明.md)**。

---

## ❓ 常见问题

**Q：双击 `启动Demo.bat` 弹窗一闪就没了 / 出现乱码？**
A：`.bat` 是 GBK(cp936) 编码 + CRLF 换行写的。用编辑器「另存为 UTF-8」会让 cmd 解析出错，
请保持原样；仓库里已用 `.gitattributes` 固定为不做换行/编码转换。

**Q：没装 Python 能玩吗？**
A：能。`启动Demo.bat` 找不到 `Huawei\.venv` 时会提示「本地演示版」，五屏流程、报价、复盘都能走，
只是对手换成页面内置的模拟对局；想 1 分钟看完整局就走路线 A 的「自动推演」。

**Q：页面一直提示「连不上后端 127.0.0.1:8765」？**
A：确认 `启动Demo.bat` 弹出的命令行窗口还开着（关掉窗口 = 后端停止）；
或手动 `cd Huawei && .venv\Scripts\python.exe api.py` 看报错。这个提示不影响路线 A 的回放。

**Q：8765 端口被占用？**
A：先关掉占用进程（`netstat -ano | findstr 8765`），再重启；前端默认连 8765，改端口需同时改前端 `src/services/serverApi.js`。

**Q：macOS / Linux 怎么跑？**
A：一键脚本是 Windows 批处理。其它平台手动起后端即可：

```bash
cd Huawei
python3 -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
python api.py          # 监听 127.0.0.1:8765
```

然后用浏览器直接打开 `Diplomat-components(1)/Diplomat-components(1)/first page/first page 2.0.html`。

**Q：为什么议题只有中美两边，选别的主体进不去？**
A：本轮场景数据只覆盖中美双边（见「已知限制」）。选其它主体时进入谈判桌会提示改回中美。

**Q：需要联网吗？**
A：不需要。字体、卡面、图片、回放数据全部在仓库里；只有路线 C（真模型对手）才会访问 DeepSeek API。

---

## ✅ 验证记录

| 项 | 命令 | 结果 |
|---|---|---|
| 后端接口 / 契约 / 回归 | `cd Huawei && .venv\Scripts\python.exe -m pytest -q` | **254 passed** |
| 规则引擎子系统 | `cd "Huawei\C 11.12 三指数" && ..\.venv\Scripts\python.exe -m pytest -q tests` | **251 passed** |
| 场景编译器子系统 | `cd "Huawei\scenario agent v2" && ..\.venv\Scripts\python.exe -m pytest -q tests` | **113 passed** |
| 端到端（HTTP） | 建局 → 出一手 → 离线对手还价 → 自动推演到终局 → `/debrief` | 通过（版本号按手递增，复盘返回四维分数） |
| 零依赖回放 | 无后端打开 `Diplomat-单文件版.html?demo=1` | 谈判桌、突发事件卡、复盘正常渲染（截图见 `docs/evidence/demo/`） |
| 无后端降级 | 停掉后端直接进过渡页 | 自动切换本地演示并进入谈判桌 |

---

## 🛠 二次开发

- **改前端**：改 `Diplomat-components(1)/Diplomat-components(1)/src/`，然后在该目录执行
  `node build-single.mjs` 重新生成 `Diplomat-单文件版.html`（需要 Node 18+ 与 esbuild）。
- **改场景**：`Huawei/scenario agent v2/data/scenarios/*.json` —— 条款、红线、权重、`max_rounds` 都在里面。
- **改卡池**：`Huawei/card_registry.json`（前端与引擎共用这一份）。
- **改突发事件**：`Huawei/event_cards.json` + `neg_events.py`；密度可用
  `NEG_EVENT_PROB` / `NEG_EVENT_FIRST_AT` / `NEG_EVENT_MAX` 环境变量调。
- **Key 只从环境变量读**：`DEEPSEEK_API_KEY`。代码与文档里没有任何真实 Key。
- **语音播报（TTS）**：默认走浏览器原生 Web Speech API，零配置、离线可用；我方女声、
  对方男声按 `party` 固定分配，系统中文音色不足时用 pitch（男 0.75 / 女 1.1）补偿。
  后端启动时前端会探测 `GET /tts`，配置 `VOLC_TTS_APPID` / `VOLC_TTS_TOKEN` 后才会
  切到 AI 音色（通道 B 目前是骨架，未配置或请求失败会静默降级到系统音色）。
  自动播报 / 音量 / 语速存在 `diplomat-tts-prefs`，发言字号存在
  `diplomat-speech-size`；回放演示默认关闭自动播报，只保留每条发言的「重播」按钮。

---

## 📄 说明

本项目为「华为杯」参赛作品（队名：外交人会飞），仅供学习与交流使用。
后端 Python + FastAPI，前端原生 JavaScript；第三方组件与字体许可见 [docs/技术说明.md](docs/技术说明.md)。

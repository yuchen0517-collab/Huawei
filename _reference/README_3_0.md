# 外交谈判模拟器 · Diplomat（作品提交包）

一个「人 vs AI」的双边外交谈判推演 Demo：五屏前端 + 规则引擎后端 + 会自己出牌的 AI 对手。
本包是**可直接运行的完整交付**，不依赖网络构建、不需要 Node.js。

---

## 一、30 秒跑起来

1. 双击 **`安装依赖.bat`**（只需一次，会创建 `Huawei\.venv` 并装依赖）
2. 双击 **`启动Demo.bat`** —— 会弹出一个命令行窗口（后端，端口 8765）并自动打开首页
3. 在首页点「双边谈判」，按引导走：
   `选议题 → 选中国 → 选美国 → 谈判方式「参与谈判」→ 进入谈判桌`
4. 过渡页进度条走到 100% 就进入谈判页；选策略卡 + 在报价板填「我方报价」→ 结束本轮
5. 点顶栏「中止谈判 → 确认结束」，进入复盘页看规则评分

> 想先学再谈：首页底部点 **「学习模式」**，进入三关学习地图
> （`学习地图 → 课程 → 情景小练 → 学习笔记`）。进度存在浏览器 localStorage，
> 不需要后端、不需要 Key，三关全部完成后才会出现「开启谈判」。

> 没有 API Key 也能跑：会自动降级成**离线对手**（规则推导报价，不调用大模型）。
> 想用真模型对手，把 Key 存成 `key.txt` 放在本目录（与 `启动Demo.bat` 同级）再启动。

### 只想看效果？起手式里选「自动推演」（无 Key 时自动变成整局演示）

首页没有额外的演示按钮。按普通过程走到起手式，谈判方式选 **「自动推演」**：

- **有 Key** → 真·AI 对 AI，由模型与离手引擎一格格推进；
- **没有 Key（或后端没起）** → 过渡页会提示「未检测到 API Key · 自动推演改播引擎录制的整局」，
  谈判桌直接回放一整局：自动选策略卡、打开报价板填报价、提交、看对手还价、三项指数变化、
  突发事件卡，谈成「完整协议」后自动进复盘。

全程不用点鼠标、不读 Key、不连 `8765`、不装 Python，约 1 分钟看完。回放的是
**离线规则引擎真实跑出来的一局**（每一手的 `/state` 与 `/debrief` 由
`scripts/_capture-demo.mjs` 录制进 `src/demo/replay.js`），所以报价、三项指数、
突发事件卡、四维评分都是引擎的真实输出，只是不再实时计算。右下角角标随时可以
点一下接管，回到手动出牌。

> 录屏/验收的内部快捷方式（页面上没有入口）：`first page/first page 2.0.html?demo=1`
> 会跳过选择直接连播；只跑谈判桌用 `Diplomat-单文件版.html?demo=1`。

### 命令行方式（等价）

```bat
cd Huawei
.venv\Scripts\python.exe api.py
```

浏览器打开：
`Diplomat-components(1)\Diplomat-components(1)\first page\first page 2.0.html`

---

## 一·五、网页渠道（局域网 / 公网访问，用你自己的电脑当服务器）

不想只在自己电脑上双击 html？项目根多了一套「网页渠道」：

| 双击 | 作用 |
|---|---|
| `启动网页版.bat` | 一个端口同时提供前端和 API，打印「本机 / 局域网」地址 |
| `开启公网链接.bat` | 把服务映射成公网 https 地址（出站隧道，不用公网 IP、不用改路由器） |
| `一键公网演示.bat` | 上面两个一起开 |
| `停止网页渠道.bat` | 结束服务与隧道进程 |

- 同一 WiFi 用打印的「局域网」地址，任何网络用「公网链接」；地址都带 `?k=口令`，整条发出去即可；
- 访问口令默认随机生成，`WEB_TOKEN=off` 可关闭，`--token ABC123` 可指定；
- 通道选择（srv.us / Cloudflare / ngrok）、防火墙排查、安全与配额、答辩讲法，
  见 **`网页渠道说明.md`**。

> 网关在 `Huawei/web_server.py`，隧道在 `Huawei/tunnel.py`。原有五屏流程、接口契约、
> 254 条测试，以及「双击单文件 html」的老用法都不受影响——注入的同源补丁只在
> http(s) 下生效，`file://` 时原样放行。

---

## 二、目录结构

```
Diplomat-Demo/
├─ README.md                     本文件
├─ 安装依赖.bat / 启动Demo.bat   一键入口
├─ key.txt                       可选：放模型 Key（不随包提供）
├─ Huawei/                       后端（Python 3.12+）
│  ├─ api.py                     HTTP 层：会话、行动、复盘、自动推演、分支对比
│  ├─ neg_cli.py                 对手 Agent：Prompt 组装 + 模型调用 + 输出归一化
│  ├─ negotiation_rules.py       卡牌契约校验、响应闭包、可用卡计算
│  ├─ offline_opponent.py        离线对手：从场景推双方可接受取值，按轮报价
│  ├─ prompt_context.py          按运行时场景生成对手 System Prompt
│  ├─ scenario_overrides.py      场景补丁与角色条款映射
│  ├─ session_store.py           会话落盘/恢复
│  ├─ C 11.12 三指数/            ★ 规则引擎（独立子系统）
│  │  ├─ engine/                 状态机、条款校验、三项指数、终局判定
│  │  ├─ adapter/                B 场景格式 → 引擎格式
│  │  └─ load_scenario_bridge.py 桥接层
│  ├─ scenario agent v2/         ★ 场景编译器（按议题现生成场景）
│  ├─ fixtures/                  冻结夹具（旧 AI 治理题材，回归用）
│  ├─ card_registry.json         14 张策略卡的唯一事实来源
│  ├─ event_cards.json           突发事件卡池（compute-chip C01–C10 等，谈判页弹卡用）
│  ├─ neg_events.py              突发事件：抽题、结算（apply_index_changes）、/state 投影
│  ├─ action_schema.json         行动契约 v2（JSON Schema）
│  ├─ openapi.json               接口契约（可直接导入 Postman / Apifox）
│  ├─ agents.json                对手人格与基础配置
│  ├─ 谈判对手Agent_prompt.md    对手 Prompt 模板
│  ├─ requirements.txt           依赖
│  └─ test_*.py                  254 条接口/契约/回归测试
├─ Diplomat-components(1)/Diplomat-components(1)/   ★ 前端（原生 JS + Vite）
│  ├─ Diplomat-单文件版.html      已构建产物，双击即用（推荐演示）
│  ├─ first page/                 ① 首页（三种模式 + 学习模式入口）
│  ├─ learn/                      ⓪ 学习模式（三关地图 / 课程 / 学习笔记，纯前端）
│  │  ├─ index.html               学习地图（关卡解锁与总进度）
│  │  ├─ lesson1.html             第一关 · 开局布局
│  │  ├─ learning-level2/3.html   第二 / 三关
│  │  ├─ notes*.html              各关学习笔记
│  │  ├─ progress.js              进度读写与关卡解锁（localStorage）
│  │  └─ assets/                  本地字体子集（离线可用）
│  ├─ select/                     ② 起手式（选议题/主体/谈判方式）
│  ├─ loading page/               ③ 过渡页（真建局）④ 复盘报告
│  ├─ src/                        谈判页源码（组件/状态/样式分层）
│  │  ├─ demo/replay.js           ★ 自动演示数据（引擎录制的一局，勿手改）
│  │  ├─ services/replay.js       回放器：按帧顶替 /state 与 /debrief
│  │  └─ styles/22-demo.css       自动演示角标样式
│  ├─ scripts/_capture-demo.mjs   重新录制自动演示数据（需离线后端）
│  ├─ scripts/_demo-e2e.mjs       自动演示端到端验收（无头 Chrome，截图）
│  ├─ assets/fonts.css            字体令牌（--serif / --latin）
│  └─ build-single.mjs            重新打包单文件版（可选）
└─ docs/
   ├─ 截图/                      谈判页 / 报价板 / 终局 / 复盘
   └─ UI整合方案-1122.md         前端与接口的对齐方案与遗留项
```

---

## 三、五屏流程 + 学习模式

```
首页 → 起手式 → 过渡页（真建会话）→ 谈判页 → 复盘转场 → 复盘报告
```

> 可选先修：首页「学习模式」→ `learn/index.html` 三关地图 → 课程 / 小练 / 学习笔记 → 回首页。
> 学习模式是独立的纯前端子系统（localStorage 记进度），与谈判后端零耦合；
> 主题**固定深色**（与其它四屏一致，不跟随时间、无亮暗切换）。

| 屏 | 作用 | 关键点 |
|---|---|---|
| 首页 | 三种模式：双边 / 多方 / 观战；底部「学习模式」入口 | 本轮交付以**双边**为主链路 |
| 自动演示 | 起手式选「自动推演」：无 Key 时自动改播引擎录制的整局 | 有 Key → 真 AI 对 AI；无 Key → 回放（`?demo=1` 是录屏捷径） |
| 学习地图 | 三关解锁、总进度、知识要点、学习笔记入口 | `neg-l1/l2/l3-state` 存 mastered + drill，5 项/关 |
| 课程页 | 知识卡「标记已掌握」+ 情景小练四选一 | 4 张卡 + 小练选 B 才解锁下一关 |
| 起手式 | 选议题 + 我方 + 对手 + 谈判方式 | 「参与谈判」= 你自己出牌；「自动推演」= AI 对 AI |
| 过渡页 | 后端在建场景/会话 | 进度停在 84% 等接口，拿到 `session_id` 才 100% |
| 谈判页 | 策略卡、报价板、会场、三项指数、教练 | 数据全部来自 `GET /state`，不是本地 mock |
| 复盘 | 规则评分（四维 + 综合）、协议覆盖、关键节点 | 分数由引擎计算，前端不重新加权 |

---

## 四、接口一览（`http://127.0.0.1:8765`）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/` | 健康检查（`{"status":"ok","mode":"online|offline"}`，前端据此判断有没有 Key） |
| GET | `/cases` | 案例库索引（`project/cases/index.json`，3 个真实案例） |
| GET | `/cases/{case_id}/briefing?viewer=` | 谈判前简报投影；私牌只给本人 |
| POST | `/session` | 建局（默认芯片场景），返回完整局面 |
| GET | `/session/{id}/state` | 局面投影（21 个字段，含场景元数据、三项指数、突发事件卡） |
| POST | `/session/{id}/action` | 提交一手（`client_action_id` + `base_version`） |
| POST | `/session/{id}/auto_step` | 自动推演一步 |
| POST | `/session/{id}/takeover` | 接管自动推演 |
| GET | `/session/{id}/auto_status` | 自动推演状态 |
| POST | `/session/{id}/debrief` | 复盘（终局后可用） |
| POST | `/session/{id}/fork` | 从某个版本分叉重演 |
| GET | `/session/{id}/compare` | 两局对比 |
| POST | `/session/compile` | 按议题现生成场景并建局（需 Key；无 Key 时 503 并回 `fallback_scenario_id`） |
| GET/POST | `/api/scenarios`、`/api/scenario/{id}` 等 | 场景服务（列表/详情/自检/依据检索） |

**行动契约**（`action_schema.json`）：
`client_action_id`、`base_version` 走传输层；行动体需要
`action_type`（9 种）、`offer_patch`（条款名 → `{option, note}`）、
`conditions`、`expected_effect`、`public_message`，可选 `card_id` / `card_payload`。

**错误码**：`INVALID_ACTION`、`ROUND_LOCKED`、`VERSION_CONFLICT`、`SESSION_BUSY`、`MODEL_UNAVAILABLE`、`TIMEOUT`。
`engine_error` 会带上引擎原始码，便于定位。

---

## 五、规则与评分口径（便于答辩解释）

- **回合粒度**：一次 `/action` = 我方一手 + 对手一手 = **一个回合**，所以顶栏轮次每提交一次 +1，谈判树也按回合一段段长出来。`action_points` 仍是每回合的出手预算（芯片场景 5），`action_points_left` 一手一回合、每手回满。
- **自动推演**：我方 AI 先报「中间包」再谈，对方方案不差于中间包才签字；谈满第 17 回合（轮次上限 − 3）才采纳对方方案收口，所以不会一手就成交，也不会拖到轮次耗尽。
- **三项指数**：`interest / image / trust`，按场景 `index_rules` 逐方结算，不是写死的演示数字。
- **突发事件卡**：每局会随机弹 1–3 张（默认第 3 轮必出一张，之后按概率 + 最小间隔），
  卡面写明文案与**双方实际**指数增减，同时顶上「突发事件」清单留档、会场发言流留一条
  `⚡ 突发`。数值结算走引擎的 `apply_index_changes`，所以快照 / 回退 / 分叉口径一致。
  密度可用 `NEG_EVENT_PROB` / `NEG_EVENT_FIRST_AT` / `NEG_EVENT_MAX` 等环境变量调，
  详见 `Huawei/README.md` §6.4；卡池文案在 `Huawei/event_cards.json`。
  当前启用的 C01–C10 已配 1200×600 写真卡面（`Diplomat-components(1)/.../src/components/cards/art/`），
  未登记 id 的卡自动回退按 `kind` 绘制的 SVG 兜底图。
- **终局判定**：全覆盖协议 / 部分协议 / 僵局超时 / 一方退出 / 红线破裂，由引擎判定。
- **复盘评分**：`learning_performance` 四维加权 —— 实质质量 35% / 立场清晰度 25% / 外交手腕 20% / 情绪控制 20%，`source="rule"`；总分取引擎结果，前端只做展示与 S/A/B/C/D 映射。
- **协议覆盖**：`agreement_quality.coverage` 只统计协议包内条款（没谈成的不算收益）。
- **BATNA 对比**：只出我方视角的可比净值，对方数值一律置空（防止反推对手底线）。
- **策略卡限制**：冷却 / 本局次数由服务端 `available_cards[].state` 下发（`ready / cooldown / used`），前端据此置灰并禁止选择。对手模型通常不输出 `card_id`；API 层会为无牌的 probe / statement 自动挂一张可用过渡卡，并丢弃与行动类型不匹配或已冷却的卡（报价 / 接受 / 拒绝本身是 card_free 基础行动），避免整轮回滚。

---

## 六、已知限制（演示前看一眼）

1. **主体仅中美**：场景数据只有这两方；起手式里其他席位可选，但点「进入谈判桌」会提示改回中美。
2. **轮次 20**：`max_rounds` 在 `scenario_overrides.py` 统一给 20（一次提交 = 一轮）；僵局阈值同步放宽到连续 5 个来回无新报价。早期场景里是 8 / 15。
3. **现生成场景需要 Key**：起手式里没有数据文件的议题走 `/session/compile`，无 Key 时
   返回 503 并带 `fallback_scenario_id`，前端会**改用内置芯片场景继续**并在过渡页写明
   「该议题暂无内置场景」。要真按该议题谈，仍需配置 Key。
   已有数据文件的议题（芯片 / 数字服务税 / 无 ZOPA 变体）只要传 `scenario_id` 就能直接建局。
4. **策略卡取值约束**：条款控制类卡（附加生效条件 / 设置履约节点 / 加入退出条款）必须给对应角色条款报价（`condition→第三国再出口限制`、`performance→关键矿产出口安排`、`exit→协议退出与救济安排`），前端会提前拦下并提示。
5. **在线模式每手约 4～5 秒**：自动推演整局较慢，演示建议用「参与谈判」。
6. 教练建议是异步生成，默认折叠、不阻塞出牌。

---

## 七、验证记录

| 项 | 结果 |
|---|---|
| 后端测试 | `cd Huawei && .venv\Scripts\python.exe -m pytest -q` → **254 passed** |
| 端到端 | 起手式建会话 → 出牌 → 终局 → 复盘，规则分与四维一致 |
| 自动演示（零配置） | 起手式点「自动推演」（无 Key、后端已停）→ 过渡页自动改播录制局 → 谈判桌 6 手（含 2 张突发事件卡）→ 终局「完整协议」→ 复盘 A / 83 分；控制台零异常，截图在 `docs/evidence/demo/` |
| 议题直取 | `POST /session {scenario_id}` 对芯片 / 数字服务税 / 无 ZOPA 三个内置场景均 200；未知 id 仍 400 |
| 事件卡端到端 | `node scripts/_event-e2e.mjs`（无头 Chrome 真实点击）：第 2–4 轮连弹 C04、C07…，卡面写真图与指数正常，清单可回看，控制台无异常；截图在 `docs/evidence/events/` |
| 规则引擎子系统 | `cd "Huawei\C 11.12 三指数" && ..\.venv\Scripts\python.exe -m pytest -q tests` → 245 passed |
| 场景编译器子系统 | `cd "Huawei\scenario agent v2" && ..\.venv\Scripts\python.exe -m pytest -q tests` → 111 passed |

---

## 八、上传前必做（三分钟清单）

| 动作 | 原因 |
|---|---|
| 删除 `key.txt` | 里面是真 Key，绝不能上传 |
| 删除 `Huawei\.venv\` | 本机安装环境（约 50 MB），接收方跑 `安装依赖.bat` 会自己生成 |
| 删除 `.tools\`、`.web-channel.json`、`ngrok-token.txt` | 网页渠道的本机产物：隧道二进制、ssh 密钥、访问口令、ngrok token，都不该随包发出去 |
| 可选删除 `Diplomat-components(1)/Diplomat-components(1)/node_modules` | 本包已含预构建单文件版，演示不需要 Node |
| 确认 `Diplomat-单文件版.html` 是最新构建 | 它是演示主入口 |
| 确认 `Huawei\event_cards.json` 在包里 | 事件卡文案与指数影响都在这份文件，删了就不弹卡 |

删完后包体积约 16 MB（其中事件卡写真图约 1 MB、验证截图约 4 MB），解压后按第一节三步即可运行。

> `.bat` 文件是 **GBK(cp936)** 编码写的。Windows 的 cmd 默认按 GBK 解析批处理，
> 若用编辑器改成 UTF-8 再保存，会出现「'txt' 不是内部或外部命令」这类乱码报错。

## 九、二次开发提示

- 改前端：改 `src/`，然后在该目录执行 `node build-single.mjs` 重新生成单文件版（需要 Node 18+，并先 `pnpm install` 或 `npm install` 装好 esbuild）。
  注意 esbuild 默认 `charset=ascii`，产物里中文是 `\uXXXX` 转义，按中文搜索产物会搜不到。
- 改学习模式：直接改 `learn/` 下的静态页面；关卡进度键是 `neg-l1-state` / `neg-l2-state` / `neg-l3-state`
  （值 `{mastered:[k1..k4], drill:'B'|null}`）。主题在每页 `<head>` 里写死 `data-theme="dark"`，
  想改回自动日夜就去掉那段引导脚本并恢复 `assets/theme.js` 与顶栏按钮。
  想重置学习进度，在浏览器 DevTools → Application → Local Storage 里删掉这三个键即可。
- 改场景数据：`Huawei/scenario agent v2/data/scenarios/*.json`（`max_rounds`、条款、红线、权重都在里面）。
- 改卡池：`Huawei/card_registry.json`，前端与引擎共用这一份。
- Key 走环境变量 `DEEPSEEK_API_KEY`：`启动Demo.bat`（经 `run_online.bat`）会自动把同级的 `key.txt` 读进环境变量；
  `cd Huawei && .venv\Scripts\python.exe api.py` 这种直接起服务的方式，`api.py` 启动时也会自己回落到
  `../key.txt` / `./key.txt`。环境变量优先，`NEG_OFFLINE=1` 可强制离线。**Key 没有被写进任何代码或文档**。
- 判断有没有 Key 只看 `GET /` 返回的 `mode`：`offline` 说明起服务的那一刻环境里没有 Key——
  `key.txt` 是**启动时**读的，进程起来之后再放 `key.txt` 必须重启后端才会生效（先关掉 8765 那个窗口再重开）。

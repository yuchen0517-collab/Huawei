# Huawei

华为杯比赛共创仓库：协商推演 API（`api.py`）+ C 的规则引擎 + B 的场景编译器。

## 1. 环境要求

- Windows + Git Bash（命令以 Git Bash 为准）。
- Python 3.12 及以上；本机实测 `py -3` 为 **Python 3.15.0**，C 侧 218 条测试可全绿。
- 依赖见 `requirements.txt`（fastapi / uvicorn / pydantic / jsonschema / httpx / requests / pytest）。

## 2. 从零启动（离线模式，不需要 API Key）

在仓库根目录 `Huawei/` 执行：

```bash
py -3 -m venv .venv
.venv/Scripts/python -m pip install -r requirements.txt
NEG_OFFLINE=1 .venv/Scripts/python api.py
```

服务固定监听 `http://127.0.0.1:8765`。另开一个终端验证：

```bash
curl -s http://127.0.0.1:8765/
# {"status":"ok"}
```

`NEG_OFFLINE=1` 必须加在**启动服务的那条命令**上；不加且没有 Key 时，`api.detect_mode()` 也会自动降级为离线。可选 `NEG_SESSION_STORE_DIR=<目录>` 把会话落盘改到临时目录，避免污染 `runtime/sessions/`。

## 3. 在线模式与 Key 的位置

代码只读环境变量 `DEEPSEEK_API_KEY`，**不会自动读取 `key.txt`**。`key.txt` 在仓库的上一级目录（本机为 `D:\RainbowKATE\大学研究生时\华为杯\key.txt`），需要手工导出：

```bash
# Git Bash
export DEEPSEEK_API_KEY=$(cat ../key.txt)
# PowerShell
$env:DEEPSEEK_API_KEY = Get-Content ..\key.txt
```

未设置 Key 时，`/session` 仍可开局并进入离线模式。**离线对手不再依赖议题**：`offline_opponent.py`
从场景的条款、取值范围与双方红线推导一个双方都能接受的取值，并按「先数值、再逐条枚举」分轮报价，
所以芯片 / no-zopa / DST 都能离线一路跑到终局。在线模式只是把对手换成真模型，契约与投影完全一致。

> 默认场景已从旧的 `ai_governance` 换成芯片：`POST /session` 不带 `scenario_path` 时即加载
> `scenario agent v2/data/scenarios/main_chip_controls.json`。旧题材不再由产品提供（见 §4.1 结尾）。

## 4. 必演示场景的脚本化命令

所有写请求都必须带 `client_action_id`（或 `Idempotency-Key` 头）和 `base_version`，否则返回 `422 INVALID_REQUEST`。下面用 `.venv/Scripts/python` 从响应里取 `session_id`。

### 4.1 默认芯片场景：离线自动推演到终局（无需 Key）

三分钟演示走这条：不传 `scenario_path`，默认就是芯片场景，双方自动对抗。

```bash
SID=$(curl -s -X POST http://127.0.0.1:8765/session \
  -H 'Content-Type: application/json' \
  -d '{"scenario_id":"scn-chip-controls-0001","agent":"us"}' \
  | .venv/Scripts/python -c "import sys,json;print(json.load(sys.stdin)['session_id'])")

for i in 1 2 3; do
  curl -s -X POST http://127.0.0.1:8765/session/$SID/auto_step
  echo
done

curl -s -X POST http://127.0.0.1:8765/session/$SID/auto_status
curl -s -X POST http://127.0.0.1:8765/session/$SID/debrief
```

实测：离线对手按桥接方案逐批补齐条款，我方先程序性表态、再还价「中间包」，
第 3 次 `auto_step` 返回 `status=ended`；`terminal_type=FULL_AGREEMENT`、`coverage=1.0`，
`/debrief` 返回 `200 {"debrief","evaluation"}`。

自动推演的签字规则（13:xx 起，实现在 `api.build_auto_action`）：

- 我方还没报过价 → 不签（不对自己没参与的一揽子方案签字）；
- 对方最新方案对我方的效用低于「中间包」（双方红线都能接受的折中方案）→ 不签，
  还价「中间包 ∩ 对方方案」，对方改一条我方就跟一条；
- 谈满 `auto_sign_deadline(engine)`（轮次上限 − 3，现在是第 17 回合）→ 采纳对方当前方案收口，避免空手收场。

离线对手本身就会逐批让步，所以三步成交；在线真模型对手不会这么配合，通常会被还价
多轮，最晚在第 18 回合左右签字。

### 4.2 main_chip_controls（同一场景的显式写法，在线时由真模型当对手）

```bash
SID=$(curl -s -X POST http://127.0.0.1:8765/session \
  -H 'Content-Type: application/json' \
  -d '{"scenario_id":"scn-chip-controls-0001","agent":"us","scenario_path":"scenario agent v2/data/scenarios/main_chip_controls.json"}' \
  | .venv/Scripts/python -c "import sys,json;print(json.load(sys.stdin)['session_id'])")

curl -s -X POST http://127.0.0.1:8765/session/$SID/action \
  -H 'Content-Type: application/json' \
  -d '{
    "client_action_id": "demo-chip-1",
    "base_version": 0,
    "action_type": "offer",
    "card_id": null,
    "offer_patch": {
      "芯片算力门槛": {"option": 1000, "note": "位于中方 800 以上、美方 1500 以下的安全区间。"},
      "第三国再出口限制": {"option": "O2", "note": "避开美方对 O1 的硬红线。"},
      "关键矿产出口安排": {"option": "O2", "note": "避开中方对 O3/O4 的硬红线。"},
      "协议退出与救济安排": {"option": "O2", "note": "双方都可接受的协商延长履约期。"}
    },
    "conditions": [],
    "expected_effect": "以可核查的交换条件推动四项条款收敛。",
    "public_message": "我方就四项条款提出具体方案，愿在相互尊重基础上继续磋商。"
  }'

for i in 1 2 3 4 5; do
  curl -s -X POST http://127.0.0.1:8765/session/$SID/auto_step
  echo
done
curl -s -X POST http://127.0.0.1:8765/session/$SID/debrief
```

脚本化回归里该场景第 5 步到达 `FULL_AGREEMENT`（见 `test_auto.py`）；在线演示时对手由模型生成，步数可能不同，以 `/auto_status` 的 `terminal_type` 为准。

### 4.3 no_zopa_variant（B 芯片场景变体，可离线）

```bash
curl -s -X POST http://127.0.0.1:8765/session \
  -H 'Content-Type: application/json' \
  -d '{"scenario_id":"scn-chip-controls-nozopa-0001","agent":"us","scenario_path":"scenario agent v2/data/scenarios/no_zopa_variant.json"}'
```

拿到 `SID` 后，行动与 `4.2` 完全一致（同一组条款名），只是 `client_action_id` 换成 `demo-nozopa-1`。

### 4.4 backup_dst_bilateral（B 的 DST 双边场景，可离线）

```bash
curl -s -X POST http://127.0.0.1:8765/session \
  -H 'Content-Type: application/json' \
  -d '{"scenario_id":"scn-dst-cn-us-0001","agent":"us","scenario_path":"scenario agent v2/data/scenarios/backup_dst_bilateral.json"}'
```

该场景条款为 `征税门槛` / `追溯适用期` / `加征关税去留` 等，第一条 offer 的 `offer_patch` 需按 `/session/{id}/state` 返回的 `clauses` 现取；不要直接复用芯片场景的条款名。

## 5. 测试三套

```bash
# 1) 仓库根：API / 契约 / 卡牌 / 分支 / 终局收口
py -3 -m pytest -q -p no:cacheprovider

# 2) C 的规则引擎（进入 C 目录）
cd "C 11.12 三指数" && py -3 -m pytest tests/ -q

# 3) B 的场景编译器（进入 B 目录；以 B 自己机器实测为准）
cd "scenario agent v2" && py -3 -m pytest -q
```

11/20 封板实测（默认场景切芯片 + 离线对手改为场景推导之后）：根 **240 passed**、C **251 passed**；
B 的套件需 `openpyxl`，A 的 venv 未装该依赖，仍以 B 自己机器为准。根与 C 任一红都不打 tag；B 侧如有红由 B 自己处理，A 不代修。
11/23 加事件卡后根套件为 **254 passed**（新增 `test_event_cards.py` 8 条，投影字段 20→21）。

真机冒烟（需要有效 Key；会真实调用一次模型）：

```bash
$env:DEEPSEEK_API_KEY = "sk-xxxx"
py -3 smoke_online.py
```

脚本自建一个芯片场景会话、提交一手报价并检查对手回应：Prompt 是否按场景生成、是否提及条款、
是否泄露我方隐藏任务。退出码 `0` 成功、`2` 模型不可用（已确认状态未被污染）、`3` 其他失败。
未设环境变量时会回落到上级目录或仓库根的 `key.txt`。

11/20 真机实测：连续 2 次 `200`（5.4–5.9 s），`version=2`，四个议题全部被对手提及，无隐藏任务泄露。

## 6. 场景覆盖层

`scenario_overrides.py` 在 `load_scenario` 之后统一补齐场景缺少的元数据：条款角色映射、我方每回合行动点（默认 4，子议题不少于 4 时为 5）、轮次上限（20）和双方均无新版本才累计的僵局阈值（5 轮）。它只返回新字典，不修改 B 的场景 JSON，不改条款、选项或双方立场；B 已声明 `clause_roles` 时保留其原值。创建会话与存档恢复使用同一覆盖结果，投影中的 `available_cards[].target_clause` 也来自这份角色映射。

三个 B 场景的 `clause_roles` 注入：

- `scn-chip-controls-0001` / `scn-chip-controls-nozopa-0001`：condition=`第三国再出口限制`，performance=`关键矿产出口安排`，exit=`协议退出与救济安排`；
- `scn-dst-cn-us-0001`：condition=`征税门槛`，performance=`追溯适用期`，exit=`加征关税去留`。

B 的契约（`scenario.schema.json` / `models.py` R17）用 `issue_id` 声明 `clause_roles`，且要求三个角色都指向枚举型条款；
`adapter/scenario_adapter.py::_adapt_clause_roles` 在 B→C 转换时把 `issue_id` 映射成条款名，因为引擎的 `offer_patch`
与卡牌校验都以条款名为键。覆盖层随后只做存在性校验，不再改写角色值。

## 6.1 效用口径（协议质量 / BATNA 比较 / 场景 QA 共用同一套）

`engine/indices.py::score`、`scenario agent v2/agent/scenario/zopa.py`、`terminal.package_utility` 三处必须同口径，
否则同一份协议在 App 与 QA 里会得出相反结论（曾发生：no_zopa 变体在 QA 里双方都该退出、在 App 里双方都大赚）。

- **数值条款：红线锚定。** 该方向上的最差可接受值（同向红线，没有则区间端点）记 0，目标值记 1，超过目标封顶 1.0。
  这样「踩红线 = 不谈」，BATNA 比较才有意义。
- **枚举条款：逐方按 target 位次衰减。** 目标选项 1.0，其余按 order 距离线性递减；B 用 `options[].score_by_party`
  显式给出逐方分时优先采用。不再用「P2 = order/N」反推（该公式只在双方偏好完全镜像时成立）。
- **偏好方向：** 以 `goals[].direction` 为准（适配层透传到 `positions[].direction`）。不能只看红线方向——
  「越高越好 + 上限红线」是合法组合，按红线反推会把方向判反。
- **部分协议：** 协议评价只计协议包里写明的条款，被搁置的议题不计入本次成交收益；
  过程指数 `interest` 仍按现状延续计算，两者用途不同。
- **参考成交方案：** `zopa.suggest_deal` 在可行域内取 max-min 均衡点，不再取「order 最小的选项」（那恒为 P1 最优）。

一致性由 `check_score_alignment.py`（逐项比对 zopa 与引擎）和 `test_score_parity.py`（回归测试）守护；
改动上述任一公式都必须同时跑这两个文件。

## 6.2 对手 System Prompt 与初始指数

- **所有场景统一从运行时场景生成**：`prompt_context.build_scenario_prompt()` 拼出主题、会议场合、议题、
  本方公开立场、按权重排序的目标、红线（数值红线 + 枚举禁用项）、BATNA、隐藏任务卡，
  并附上该场景的公开事实与教学假设；初始指数取 `engine.indices.initial_indices(scenario)`，
  与场景 `index_rules.initial` 一致。默认场景（芯片）与显式传入的场景走同一条代码路径，
  不再有「默认场景用手写文案」的特例。
- 旧的 `ai_governance` 手写 prompt 已从产品移除：它没有对应场景文件，条款也不在任何交付场景里。
  `agents.json._scenario` 仅保留给 `neg_cli.py` 这个独立的 prompt 调试工具，API 不再读取；
  历史契约回归用它冻结出来的夹具 `fixtures/legacy_ai_governance.json`（见 `_scenario_fixtures.py`）。
- 生成过程只读**本方**数据（`parties[side]` 与各条款 `positions[side]` / `redlines[side]`），
  不触碰对方私有字段；`test_scenario_prompt.py` 有专门的「不泄露对方私牌」回归。
- Prompt 里含「条款取值规则」（数值型的范围/步长/单位、枚举型的 option_id 列表），
  每轮 user 消息另带 `clauses` 条款板（名称/类型/范围或选项/当前值）。
  这两处是必需的：缺了它们真实模型会把 `"800TFLOPS(FP16)"` 整串当取值，被引擎判 `VALUE_OUT_OF_RANGE`。
- 对手动作若被引擎拒绝，会带纠正提示重试一次；仍失败才抛回原始错误（保留 `engine_error`）。

## 6.3 指数规则（index_rules）归属

- 每份 B 场景自带 `index_rules`：13 个 effect label × `slight/moderate/major` 三档的
  `image_delta` / `trust_delta`（`interest_delta` 引擎暂不接，固定 0），外加 `scale`、
  逐方 `initial` 与逐方 `sensitivity`。
- 场景没写时，适配层才回落到内置表（`C 11.12 三指数/scenarios/demo_scenario.json`）并打
  `DEFAULT_INDEX_RULES` 警告；三份交付场景现在都已自带，不再借用。
- B 想给某个议题不同的指数手感，直接改该场景里的数字，不用动代码，也不影响其它场景。
- 参与方键用场景自己的 `party_id`（`P1`/`P2`），适配层做大小写归一后再映射成会话约定的 `cn/us`。

## 6.4 突发事件卡（11/23）

一局谈判里会随机发生「突发事件」，弹一张卡并即时结算双方三项指数。

- **数据**：`event_cards.json` 里 `compute-chip` 池（C01–C10，与芯片场景同题；另有 `dst` /
  `unclos` / `neutral` 三个池备用）。事件卡文案、`kind`、`effects.player/agent` 都在这个文件里，
  改文案不用动代码。C01–C10 的卡面写真图在
  `Diplomat-components(1)/.../src/components/cards/art/C01.jpg … C10.jpg`
  （1200×600，`EventCardView.js` 的 `ART_SRC` 按 id 登记；未登记的 id 回退 SVG）。
- **结算**：走引擎唯一写入口 `state.apply_index_changes(..., source="event:C01")`，
  所以指数变化会作为 `index_change` 事件进 `public_events`；快照 / 回退 / 分叉（fork）
  不用另存事件表，`/state.events` 直接从这些记录反推。
- **投影**：`GET /state`（以及 `/action`、`/auto_step` 的响应）新增 `events[]`：
  `id / kind / title / text / flavor / round / impacts[] / no_effect`，
  `impacts` 里的数字是**实际**变化（已按 0–100 clamp），不是文案里的期望值。
- **节奏**（全部可用环境变量覆盖，见 `neg_events.py` 顶部）：

  | 变量 | 默认 | 含义 |
  |---|---|---|
  | `NEG_EVENT_PROB` | 0.30 | 每回合触发概率；`0` 关闭整套事件卡 |
  | `NEG_EVENT_MIN_GAP` | 3 | 两次事件之间至少隔几轮 |
  | `NEG_EVENT_GAP` | 5 | 连续几轮没事件就强制补一张 |
  | `NEG_EVENT_MAX` | 3 | 单局最多几张（`0` 不限） |
  | `NEG_EVENT_FIRST_ROUND` | 2 | 从第几轮开始可能触发 |
  | `NEG_EVENT_FIRST_AT` | 3 | 第一张卡固定在第几轮发生（`0` 不固定），保证演示看得到 |
  | `NEG_EVENT_POOL` | — | 强制指定事件池（`compute-chip` / `dst` / `unclos` / `neutral`） |

- **测试**：`test_event_cards.py` 覆盖「池完整 / 指数精确结算 / 固定轮次保底 / 最小间隔 /
  上限 / 关闭开关 / 刷新不重复结算」。

## 7. 隐私与 debrief

内部归档包含双方私有状态和行动 ID，只能用于候选事务与内部验收，不得写入 HTTP 响应或公开日志。服务重启后内存会话不会恢复（会话记录落盘在 `runtime/sessions/`，含行动账本与教练建议缓存）。

`/debrief` 是同步二态接口：终局后 `200 {"debrief", "evaluation"}`；未终局 `409 {"error": "DEBRIEF_NOT_AVAILABLE", "fail_reason": "谈判尚未结束，复盘暂不可用"}`，不存在 202 占位响应。终局后 `/action` 与 `/auto_step` 均返回 `409 ROUND_LOCKED`（`engine_error=PHASE_CLOSED`），不会继续推进。

评分字段：`GET /state` 的 `speaker_score` 与 `/debrief` 的 `evaluation.learning_performance` 同源，均为 A 侧规则启发式（`source="rule"`）；未评分时整块为 `null`，不是 0。开关见 `api.py` 的 `SPEAKER_SCORE_MODE`（`rule` / `passthrough` / `off`），默认 `rule`。

## 8. 队友交付物

- `C 11.12 三指数/`：C 的规则引擎源码交付（本分支已合入 `feat/rules-c` 的 218 条测试版本）。更新流程：C 群里发新版 → 整体覆盖该目录 → 单独 commit。C 的测试须在其自身目录下运行 `py -3 -m pytest tests/ -q`。
- `scenario agent v2/`：B 的场景编译器交付。api.py 只用其中 `docs/contracts/`（场景契约）和 `data/scenarios/`（场景文件）。

两个目录内的 `__pycache__/`、`.pyc` 等由嵌套 .gitignore 忽略，不入库；仓库根 pytest 通过 `conftest.py` 排除对这两个目录的收集。
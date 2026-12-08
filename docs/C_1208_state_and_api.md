# C · 12/08 契约：state 字段 diff 与 `/vote` `/sign` `/side_talk`

- 角色：成员 C（规则 / 引擎 / 离线策略 / 语音）
- 状态：**契约定稿，接口今日只设计不实现**
- 基线（今日实测）：后端 **254** 条（干净窗口全绿；本机 pytest 进程间歇性 `WinError 10051` 回环被拒，另记）、引擎 **260** 条、场景编译器 **113** 条
- 不变量：双边旧语义 `my_actor / opponent_actor` 保留；一方 accept 不得封印整局；投票 / 终局 / 结局全部规则求值，模型只出行动

---

## 1. 今日范围

| 项 | 今日 | 说明 |
|---|---|---|
| `SessionRecord` 预留字段 | ✅ 已落代码 | 有默认值、只读视图，不参与 `/state` 投影 |
| `/state` 投影扩键 | ❌ 不动 | `PUBLIC_STATE_KEYS` 仍是 **21** 键（`test_contract_v17::test_projection_has_twenty_one_fields_and_no_more` 硬断言），扩键会破旧契约 |
| `/vote` `/sign` `/side_talk` | 📄 只写契约 | 端点、示例 JSON、错误码见第 3 节 |
| 多边 viewer 裁剪 | 📄 只写规则 | 投影落点在 A 侧；C 侧只保证字段与判定口径 |
| 结局求值器 | ✅ 已落代码 + 单测 | 见 `engine/endings.py`、`tests/test_endings.py` |

> 结论先行：**今天不扩 `/state` 键集**。10 个新字段先落在 `SessionRecord`，等 12/09 与 A 对齐投影契约后再一次性扩键并补多边裁剪，避免把 21 键冻结契约打碎。

---

## 2. state 字段 diff

### 2.1 字段表（目标态）

| 字段 | 类型 | 默认 | 进 `/state` | viewer 裁剪 |
|---|---|---|---|---|
| `case_id` | `str` | 当前场景 id | 是 | 否 |
| `actors` | `list[str]` | `[my_actor, opponent_actor]` | 是 | 否 |
| `viewer` | `str` | `my_actor` | 是 | — |
| `seats` | `list[Seat]` | 两席 | 是 | `player_selectable=false` 的席只给 `label` |
| `signatures` | `dict[str,int]` | `{}` | 是 | 只给自己的签，别方只给「已签 / 未签」 |
| `votes` | `dict[str,str]` | `{}` | 是 | 只给自己的票，别方只给计数 |
| `vote_rule` | `dict` | `{"mode":"2/3","threshold":0.667,"veto":[]}` | 是 | 否 |
| `ending_id` | `str \| None` | `None` | 是（终局后） | 否 |
| `side_talks` | `list[SideTalk]` | `[]` | 是 | 只给参与方 |
| `ai_mode` | `str` | `"offline"` | 是 | 否 |

```text
Seat     = {party_id, label, player_selectable}
SideTalk = {id, from_party, to_party, round, text, private: true}
```

### 2.2 今日落点（已写进代码）

`Huawei/api.py::SessionRecord` 末尾新增 10 个带默认值的预留字段（30 字段 → 原 20 + 新 10）：

```python
case_id: str = ""
actors: list = field(default_factory=list)
viewer: str = ""
seats: list = field(default_factory=list)
signatures: dict = field(default_factory=dict)
votes: dict = field(default_factory=dict)
vote_rule: dict = field(default_factory=lambda: {"mode": "2/3", "threshold": 0.667, "veto": []})
ending_id: str | None = None
side_talks: list = field(default_factory=list)
ai_mode: str = "offline"
```

- 新会话（`/session`）与旧会话恢复（`decode_session_document`）都只**只读补齐**：`case_id=scenario_id`、`actors=[my_actor, opponent_actor]`、`viewer=my_actor`、`ai_mode=mode`；
- 不写回落盘 document（持久化 schema 仍是 v1），重启后新字段回到默认值，不参与任何旧逻辑；
- `PUBLIC_STATE_KEYS` 键集不变，仍是 21 键（实测 `len(api.PUBLIC_STATE_KEYS) == 21`）。

### 2.3 viewer 裁剪规则（给 A 的投影口径）

| 视角 | `signatures` | `votes` | `side_talks` |
|---|---|---|---|
| 自己（`viewer == party`） | `{own: version}` 原文 | `{own: vote}` 原文 | `from`/`to` 含自己的条目原文 |
| 别方（参与方，非 viewer） | `"signed"` / `"unsigned"` 布尔 | `{"yes":n,"no":n,"abstain":n}` 计数 | 不含自己则不出现 |
| 非参与方 / 未知 viewer | 计数 | 计数 | `[]` |

铁律：`signatures` 的 version 原文、`votes` 的票面原文**不得跨 party 下发**；否则可由版本号反推对方签署时序。

---

## 3. 三个接口契约

所有接口共用：
- 幂等键：`client_action_id`（同 id 重放返回同结果，不重复计票 / 计签 / 计私聊）；
- 版本闸门：`base_version != current_version` → `409 VERSION_CONFLICT`，响应体带 `current_state`（与 GET `/state` 同一投影模型）；
- 忙碌闸门：自动推演占用会话时 → `429 SESSION_BUSY`，带 `retry_after_ms`。

### 3.1 POST `/session/{id}/vote`

请求：

```json
{
  "party": "P3",
  "vote": "yes",
  "client_action_id": "c-001",
  "base_version": 12
}
```

响应 `200`：完整 state 投影（按 `viewer=party` 裁剪）。

```json
{
  "session_id": "…",
  "case_id": "chip-export-6p",
  "viewer": "P3",
  "current_version": 13,
  "votes": {"P3": "yes"},
  "vote_counts": {"yes": 1, "no": 0, "abstain": 0},
  "vote_rule": {"mode": "2/3", "threshold": 0.667, "veto": []},
  "status": "active"
}
```

错误码：

| 状态 | code | 触发 |
|---|---|---|
| 400 | `INVALID_PARTY` | `party` 不在 `actors`，或为空 / 非法字符串 |
| 400 | `INVALID_VOTE` | `vote` 不在 `yes / no / abstain` |
| 409 | `VERSION_CONFLICT` | `base_version != current_version`（带 `current_state`） |
| 429 | `SESSION_BUSY` | 会话被自动推演占用（带 `retry_after_ms`） |

### 3.2 POST `/session/{id}/sign`

请求：

```json
{"party": "P3", "version": 12}
```

响应 `200`：state 投影，`signatures[P3] = 12`。

```json
{
  "session_id": "…",
  "current_version": 12,
  "signatures": {"P3": 12},
  "status": "active",
  "ending_id": null
}
```

铁律：**签署只写 `signatures[party] = version`，不触发终局**。终局由阈值 / 全员判定在轮次推进或复盘时计算（见第 4 节）。

错误码：

| 状态 | code | 触发 |
|---|---|---|
| 400 | `INVALID_PARTY` | `party` 非法 |
| 409 | `VERSION_CONFLICT` | `version != current_version`（带 `current_state`） |
| 409 | `ALREADY_SIGNED` | `signatures[party] == version` 已存在 |
| 429 | `SESSION_BUSY` | 会话被占用 |

### 3.3 POST `/session/{id}/side_talk`

请求：

```json
{"from": "P1", "to": "P4", "text": "…", "round": 5}
```

响应 `200`：

```json
{"side_talk_id": "st-0007"}
```

错误码：

| 状态 | code | 触发 |
|---|---|---|
| 400 | `INVALID_PARTY` | `from` / `to` 不在 `actors`，或 `from == to` |
| 400 | `INVALID_TEXT` | `text` 为空或超长 |
| 409 | `ROUND_CONFLICT` | 请求 `round` 与当前 `round` 不一致 |
| 429 | `SESSION_BUSY` | 会话被占用 |

可见性：私聊只对 `from` / `to` 两个参与方可见；其他参与方拿到空数组，非参与方拿到计数 0。

---

## 4. 终局判定（伪代码，规则求值）

```python
def decide_ending(state, actors, vote_rule):
    current_version = state.current_version
    signed = [p for p in actors if signatures.get(p) == current_version]

    # veto：名单内的席投 no 直接否决，任何签署数都不算通过
    for party in vote_rule.get("veto", []):
        if votes.get(party) == "no":
            return "DEADLOCK"

    if len(signed) == len(actors):
        return "FULL_AGREEMENT"
    if len(signed) >= threshold_signatories(vote_rule, len(actors)):
        return "COALITION_AGREEMENT"
    return None  # 未通过：继续谈判或落 DEADLOCK
```

- `threshold_signatories` 用整数上取整，`2/3 × 6 = 4`，不得用 `0.667 × 6` 的浮点结果（会把 4 算成 5）；
- **一方 accept 不得封印整局**：`signatures` 只是签署表，`ending` 只在终局求值时计算；
- 模型只输出行动（vote / sign / side_talk 的内容），不得直接写 `ending_id`。

六方默认 `2/3`：

| 签署数 | `len(signed)` | 结果 |
|---|---|---|
| 6/6 | 6 | `FULL_AGREEMENT` |
| 4/6、5/6 | 4、5 | `COALITION_AGREEMENT` |
| 0–3/6 | <4 | 未通过 → 继续谈判 / `DEADLOCK` |

> 引擎代码里的结局 id 统一按现有拼写 `FULL_AGREEMENT` / `COALITION_AGREEMENT`；`engine/endings.py` 已按此实现，`legacy` 双边会话走 `terminal_type` 直译，不引入签署阈值。

---

## 附录 A · 投票 / 签署伪代码（只设计，不实现）

```python
# 共同前置
def _gate(rec, party, base_version):
    with rec.state_lock:
        if party not in rec.actors:
            raise ApiError(400, "INVALID_PARTY")
        if base_version != rec.engine.state.current_version:
            raise ApiError(409, "VERSION_CONFLICT", extra={"current_state": project_state(rec, party)})
        if rec.auto_status == "running":
            raise ApiError(429, "SESSION_BUSY", extra={"retry_after_ms": 1000})


def submit_vote(rec, party, vote, client_action_id, base_version):
    _gate(rec, party, base_version)
    if vote not in ("yes", "no", "abstain"):
        raise ApiError(400, "INVALID_VOTE")
    if rec.idempotency_ledger.get(client_action_id) == ("vote", party, vote):
        return project_state(rec, party)      # 幂等重放，不重复计票
    rec.votes[party] = vote                   # 只写票面，不写终局
    rec.idempotency_ledger[client_action_id] = ("vote", party, vote)
    return project_state(rec, party)


def submit_sign(rec, party, version):
    _gate(rec, party, version)
    if rec.signatures.get(party) == version:
        raise ApiError(409, "ALREADY_SIGNED")
    rec.signatures[party] = version           # 只写签署表，不触发终局
    return project_state(rec, party)


def submit_side_talk(rec, from_party, to_party, text, round_no):
    if from_party == to_party or from_party not in rec.actors or to_party not in rec.actors:
        raise ApiError(400, "INVALID_PARTY")
    if not text or len(text) > MAX_SIDE_TALK_LEN:
        raise ApiError(400, "INVALID_TEXT")
    if round_no != rec.engine.state.round:
        raise ApiError(409, "ROUND_CONFLICT")
    talk = {"id": next_side_talk_id(rec), "from_party": from_party,
            "to_party": to_party, "round": round_no, "text": text, "private": True}
    rec.side_talks.append(talk)               # 只追加，不改局面
    return {"side_talk_id": talk["id"]}
```

设计要点：
- 三个写入口都只改自己的表（`votes` / `signatures` / `side_talks`），不改 `current_version`、不改 `terminal`；
- 终局只在 `advance_round` / `debrief` 的统一入口求值，保证「投票、终局、结局全部规则求值」；
- 幂等账本复用现有 `idempotency_ledger` 模式（12/09 与 A 的落盘 schema 一起扩）。

---

## 附录 B · 离线策略设计（只设计，不实现）

目标：在线模型不可用时，只降级**失败的那一方**，不整局崩；结果确定、可重放。

```python
def offline_offer(policy, view, round_no):
    rng = Random(stable_seed(view.case_id, view.party_id, round_no))
    issues = sort_by_priority(view.open_issues, view.priority_ranking)   # 1. 议题优先级
    movable = [name for name in issues if not hits_redline(view, name)]  # 2. 红线不可让
    return zopa_bid(view, movable, rng)                                  # 3. ZOPA 出价
```

| 约束 | 设计 |
|---|---|
| 确定性 | `stable_seed = hash(case_id, party_id, round)`；不用全局 `random`；同 seed → 同出价 |
| 可重放 | policy 无隐藏状态，输入输出都可序列化；回放与实时走同一函数 |
| 信息隔离 | 每方一个独立 policy 实例，只读「该方可见视图」；禁止读 `opponent.private` / `batna` 真值 |
| 降级粒度 | 单方模型超时 / 报错 → 只把该方 `ai_mode` 置 `offline`，其余方保持原档位 |
| `ai_mode` | `online`（模型可用）/ `offline`（本策略）/ `auto`（探测后选择，运行期可切换） |
| 失败边界 | 离线策略自身异常 → 该方本轮弃权（`statement`），不阻断其他方与主流程 |

现状（不改）：`offline_opponent.py` 已有离线对手能力；本设计只定义多边场景下的目标形态与确定性约束，12/09 后再落实现。

---

## 验收

- [ ] 双边旧用例**一条不改**仍全绿：引擎 260 / 后端 254（干净窗口）/ 场景 113；
- [x] `/state` 键集仍 21，未破 `test_contract_v17`；
- [x] `SessionRecord` 10 个预留字段已就位，实测 30 字段；
- [ ] 多边 `/state` 按 viewer 裁剪（别方签名 / 票数不可见原文）——待 A 接投影，用 2.3 表验收；
- [ ] 三接口实现与错误码（12/09 起）——今日只有本契约。
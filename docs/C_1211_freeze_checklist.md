# C 角色 12/11 内容冻结清单

- 冻结时间：2026-12-11 12:00（本清单落盘即视为冻结基线）
- 基线提交：3115524（feat/tts-broadcast）
- 负责人：成员 C（规则 / 引擎 / 离线策略 / 语音）

## 1. 已冻结项（12:00 起不再变更）

| 类别 | 冻结内容 | 数量 / 口径 |
|---|---|---|
| action_schema 字段 | `action_schema.json` 顶层 `properties` / `required` | 10 个属性，8 个必填 |
| /state 字段 | 双边 `PUBLIC_STATE_KEYS` | 22 键 |
| /state 字段（多边追加） | `MULTILATERAL_STATE_KEYS` | 10 键（仅 `len(actors) > 2` 时追加） |
| card_registry | `card_registry.json` 的 `cards` | 14 张卡 |
| 案例文案 | `scenario agent v2/data/scenarios/*.json` | 3 份案例 |
| UI 结构 | `Diplomat-单文件版.html` 单文件版结构 | 1 套 |

### action_schema 冻结字段（10）

`action_id, actor, action_type, card_id, offer_patch, conditions, expected_effect, public_message, card_payload, effect_labels`

必填 8：`action_id, actor, action_type, card_id, offer_patch, conditions, expected_effect, public_message`。

### /state 冻结字段

- 双边 22 键：`session_id, round, phase, my_offer, opponent_offer, open_issues, action_history, status, mode, clauses, version, action_points, action_points_per_round, action_points_left, coach_advice, available_cards, pending_hint, speaker_score, scenario, indices, events, index_history`
- 多边追加 10 键：`case_id, actors, viewer, seats, signatures, votes, vote_rule, ending_id, side_talks, ai_mode`

### card_registry 冻结 14 张

`anchor_offer, conditional_concession, issue_bundle, issue_split, effective_condition, performance_node, exit_clause, final_offer, probe_priority, demand_basis, verify_capacity, adjourn, mediation, public_commitment`

## 2. 冻结后允许

- P0 bug 修复（改完单独一条提交，提交信息以 `freeze-exception: ` 开头）；
- 测试补强（新增断言、补边界用例，不改既有断言的口径）；
- 文档更新（本清单、接口说明、README）。

## 3. 冻结后禁止

- 新增 / 改名任何对外契约字段（action_schema、/state、/debrief、/vote、/sign 的字段名与形状）；
- 修改 card_registry 卡牌数值 / 效果 / 冷却口径；
- 修改 ending 条件口径（`condition` 五键、比较符、阈值语义）；
- 把 8770 语音服务重新接回（语音统一走浏览器 TTS，见 3115524）。

## 4. openapi.json 检查结论

- 已含 `/session/{session_id}/vote`、`/session/{session_id}/sign`、`/session/{session_id}/check_move`，无需新增路径；
- `ErrorEnvelope.current_state` 已在模型声明，本次 VERSION_CONFLICT 直接复用，无需改 schema；
- 本次无新增 / 改名接口，**openapi.json 只读核对，未改动**。

## 5. 12/11 冻结基线（新增/相关测试命令与结果）

> 环境说明：本机 `fastapi.testclient` 起回环 socket 报 `OSError: [WinError 10051]`
> （网络环境性，非代码回归），因此含 TestClient 的套件无法作为本机基线；
> 下列均为不依赖 TestClient 的确定性结果。

```text
# 1) 引擎全量（C 11.12 三指数）
cd "Huawei/C 11.12 三指数"
..\.venv\Scripts\python.exe -m pytest -q tests
# 276 passed, 1 warning

# 2) 结局求值（含 12/11 新增红线边界 / 终局扫描 / fork 复算）
..\.venv\Scripts\python.exe -m pytest -q tests/test_endings_1209.py tests/test_endings.py
# 30 passed, 1 warning

# 3) 投票签署 + 六方主链
cd "Huawei"
.\.venv\Scripts\python.exe -m pytest -q test_vote_sign.py test_c1211_mainchain.py
# 21 passed
```

覆盖要点（均已断言）：

- 4/6 → `COALITION_AGREEMENT`；6/6 → `FULL_AGREEMENT`；3/6 → 不通过（continue 保持 active / deadlock 终局）；
- veto 席投 no → 即使 5/6 yes 达标也否决；
- `base_version` 过期 → 409 `VERSION_CONFLICT` 且带 `current_state`；
- 同一 `client_action_id` 重放 → 结果一致、账本单条；
- 签署 `signatures[party]=version` 且不触发终局；两签 + 3/6 未达阈值不产生 `FULL_AGREEMENT`；
- 硬红线严格越界 → 终局 `WITHDRAWAL` + `redline_breached` + `redline_breached__<party>`；边界值（==红线）不越界；软红线只置 `redline_soft_touched` 且不改 ending；
- 两条 ending 同时命中取 `endings[]` 靠前一条；
- `/fork` 复算 `ending_id` 与原会话一致（快照已携带 signatures/votes/flags）；
- viewer=P3 看 `/state`：别方 signatures 仅布尔、votes 仅计数。

## 6. 冻结例外记录

| 日期 | 提交 | 内容 | 原因 | 影响面 |
|---|---|---|---|---|
| 2026-12-12 | `C: 12/12 暗线账本 + side_talk 接口 + 隔离测试` | 新增 `POST /session/{id}/side_talk`；`SessionRecord.side_talks` 开始写入 | 计划内 P1（分工 12/12：暗线规则 / 密约账本 / 隔离测试） | 只增不改：`side_talks` 本就在冻结字段内；不消耗行动点、不进公开账本、不改指数与条款 |
| 2026-12-13 | `C: 12/13 语音收尾 + 全量回归 + B 数据兼容 + 功能冻结` | 引擎兼容 B 的 `ending_id` / `WALK_AWAY` / `TIMEOUT` / `trust` 键 / `allowed_flags` / 可选 fallback | 计划内 12/13：修 bug（B 数据格式不兼容） | 只做比较前归一化与白名单扩展，不改任何对外契约字段 |

> 已知缺口：静态 `openapi.json` 尚未包含 `/side_talk`（本次不改 schema），由 A 在文档整理时一并重生成。
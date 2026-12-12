# C 角色 12/12 · 暗线账本与 side_talk 接口

- 日期：2026-12-12
- 负责人：成员 C（规则 / 引擎）
- 基线：`613baac`（feat/tts-broadcast）
- 关联：B 的剧情数据（`side_talk.effects`）、A 的暗线入口 UI

## 1. 边界

| 项 | 规则 |
|---|---|
| 写入方 | 只能由本会话席位（`my_actor`）发起，`from` 必须等于它；否则 `403 NOT_PARTICIPANT` |
| 可见性 | 只对 `participants`（`from` + `to`）可见；第三人 `/state.side_talks` 为 `[]` |
| 公开面 | 不进 `action_history`、不进 `public_message`、不进 `open_issues` |
| 结算 | **今天不改指数、不改条款**；B 的 `effects` 到了再接 |
| 行动点 | 不消耗 |
| 终局 | 不影响终局判定（除非 B 的 effects 明确要求） |

## 2. 数据结构

```json
{
  "id": "st-1a2b3c4d",
  "from": "P1",
  "to": "P4",
  "participants": ["P1", "P4"],
  "round": 5,
  "kind": "secret",
  "text": "如果贵方在 I3 上接受 O2，我方可以在 I4 上放行年度配额。",
  "terms": [
    { "clause": "I3", "option": "O2", "note": "口头密约" }
  ],
  "revealed": false,
  "client_action_id": "st-...",
  "created_at": "2026-12-12T10:00:00+08:00"
}
```

- `participants` 由服务端生成，客户端传了也会被覆盖/忽略；
- `terms` 只是账本，不进入 `offer_patch`，不参与 coverage；
- `revealed` 由终局/复盘流程置位，客户端不可写；
- `client_action_id` 用于幂等重放（同一 id 返回同一条）。

## 3. 接口

```
POST /session/{id}/side_talk
{
  "from": "P1",
  "to": "P4",
  "kind": "secret",
  "text": "...",
  "terms": [{"clause": "I3", "option": "O2", "note": "口头密约"}],
  "client_action_id": "st-...",
  "base_version": 12
}
→ 200 { "side_talk_id": "st-...", "round": 5, "participants": ["P1","P4"] }
```

| 错误 | 触发 |
|---|---|
| `400 INVALID_PARTY` | `to` 不在本局席位，或 `from == to` |
| `400 INVALID_SIDE_TALK` | `kind` 非法、`terms` 超过 5 条、`terms` 结构不对 |
| `400 EMPTY_TEXT` | `text` 去空格后为空 |
| `403 NOT_PARTICIPANT` | `from` 不是本会话席位 |
| `404 SESSION_NOT_FOUND` | 会话不存在 |
| `409 VERSION_CONFLICT` | `base_version` 与服务端 `version` 不一致（带 `current_state`） |
| `409 ROUND_LOCKED` | 谈判已结束 |
| `429 SESSION_BUSY` | 另一轮正在处理 |

## 4. 可见性矩阵

| viewer | 自己的 `side_talks` | 别方暗线 | 公开投影里的原文 |
|---|---|---|---|
| P1（参与） | 1 条 | — | 不出现 |
| P4（参与） | 1 条 | — | 不出现 |
| P2/P3/P5/P6 | `[]` | 不可见 | 不出现 |

第三人返回空数组而不是计数：**计数本身就是侧信道**（能推断谁和谁聊过），所以不给。

## 5. 生命周期

| 阶段 | 动作 |
|---|---|
| 签订 | 写入账本，`revealed=false`，仅参与方可见 |
| 生效 | B 的 `effects` 接入后，在下一手结算按 `party` 施加，日志 `reason="side_talk:<id>"` |
| 揭示 | 终局/复盘按 B 的规则置 `revealed=true`，届时才可进 `/debrief` 叙事 |
| 分叉 | `/fork` 复制截至分叉点的暗线；父会话不变 |

## 6. 测试

`Huawei/test_side_talk_isolation.py`（8 条）：

1. 参与方可见、第三人 `[]`；
2. 原文与 id 不出现在第三人任何公开投影；
3. `client_action_id` 重放不重复记账；
4. 冒充别方 → 403；
5. 非法席位 / 空文本 → 400；
6. `terms` 超过 5 条 → 400；
7. `base_version` 过期 → 409 且带 `current_state`；
8. `/fork` 继承暗线，父会话不变。

## 7. 待定 / 依赖

| 项 | 依赖方 | 处理 |
|---|---|---|
| `side_talk.effects`（是否影响指数/条款） | B | 未到之前只做账本，不编数值 |
| 揭示规则（终局何时公开） | B | 未定之前 `revealed` 恒为 false |
| 暗线入口 UI | A | C 提供接口，A 在谈判桌加“私下沟通”入口 |
| 静态 `openapi.json` | A | 未包含 `/side_talk`，需重新生成或手补；本次不改，登记为已知缺口 |

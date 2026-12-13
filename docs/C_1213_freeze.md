# C 角色 12/13 · 功能冻结

- 冻结时间：2026-12-13（本清单落盘即视为功能冻结）
- 基线提交：`8da4954`（feat/tts-broadcast）+ 12/13 兼容层提交
- 负责人：成员 C（规则 / 引擎 / 离线策略 / 语音）

## 1. 冻结范围（12/13 起不再新增功能）

| 类别 | 状态 |
|---|---|
| `/action`、`/vote`、`/sign`、`/check_move`、`/side_talk` 的请求/响应形状 | 冻结 |
| `/state` 字段（双边 22 键 + 多边 10 键） | 冻结 |
| `card_registry` 14 张卡 | 冻结 |
| ending 条件五键与比较符（`>= <= == in`） | 冻结 |
| 语音方案：浏览器 Web Speech API，不依赖 8770 | 冻结 |
| 案例数据：B 的 `cases/*.json` 结构 | 冻结（只换数据，不改结构） |

## 2. 冻结后允许

- P0 bug 修复：提交信息 `freeze-exception: <原因>`，并在 `docs/C_1211_freeze_checklist.md` 例外表登记；
- 测试补强（不改既有断言口径）；
- 文档更新。

## 3. 冻结后禁止

- 新增/改名契约字段或接口路径；
- 改卡牌数值、冷却、每局次数；
- 改 ending 判定口径（含 terminal 别名以外的语义）；
- 把 8770 语音服务重新接回前端。

## 4. 12/13 兼容层（B 的 case.json → C 的引擎）

只做字段兼容，不改口径：

| B 的写法 | C 的旧口径 | 兼容后 |
|---|---|---|
| `effects: {"cn": {"trust": 1}}` | `{"P1": {"trust_delta": 1}}` | 两种键都认；party_id 在座即认 |
| `endings[].ending_id` | `endings[].id` | 两个都认 |
| `terminal: ["WALK_AWAY"]` | 引擎 `WITHDRAWAL` | 比较前归一化 |
| `terminal: ["TIMEOUT"]` | 引擎 `ROUNDS_EXHAUSTED` | 比较前归一化 |
| `flags: ["darkline_used"]` | 白名单仅 2 个 | `scenario.allowed_flags` 可扩展 |
| endings 无兜底 | 必须 `fallback` | `scenario.endings_require_fallback=False` 时只告警 |

测试：`Huawei/test_case_schema_compat.py`（5 条）全过。

## 5. 12/13 回归基线

> 环境限制：本机 `fastapi.testclient` 起回环 socket 报 `OSError: [WinError 10051]`，
> 含 TestClient 的套件无法在本机跑；以下为不依赖 TestClient 的确定性结果。

```text
# 后端（含 12/13 新增兼容测试）
cd Huawei
.\.venv\Scripts\python.exe -m pytest -q test_vote_sign.py test_c1211_mainchain.py \
    test_multilateral_events.py test_check_move.py test_side_talk_isolation.py test_case_schema_compat.py
# 49 passed

# 引擎
cd "C 11.12 三指数"
..\.venv\Scripts\python.exe -m pytest -q tests
# 281 passed

# 场景编译器
cd "scenario agent v2"
..\.venv\Scripts\python.exe -m pytest -q tests
# 113 passed
```

## 6. 已知缺口

| 缺口 | 影响 | 处理 |
|---|---|---|
| B 的 `cases/` 尚未合并进 `feat/tts-broadcast` | 六方案例数据用不到 | 由 A/队长决定合并；C 的兼容层已就绪 |
| 静态 `openapi.json` 缺 `/side_talk` | 文档与接口不一致 | A 用 `app.openapi()` 重生成，不改手写 |
| `vote_rule` 口径冲突：B 的 sixparty 写 `unanimity/1.0`，分工写 2/3 | 4/6 联盟结局走不到 | 需 B/A 定稿，C 不改数据 |
| 暗线 `darkline.json`（3 拍）与 `/side_talk`（from/to/text）未映射 | 暗线只能手动记账 | 12/14 若仍要演示，加适配脚本 |

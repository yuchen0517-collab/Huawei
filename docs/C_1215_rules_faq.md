# C 角色 · 12/15 现场规则答疑卡

> 每条：**一句话结论** + 依据文件。被追问时先答结论，再报依据，不要展开讲设计史。

## 1. 一局怎么走、怎么算赢

- **结论**：首页 → 起手式 → 过渡页 → 谈判桌（选卡 + 报价 + 结束本轮）→ 复盘；谈成不算赢，
  看 `ending` 与四维评分（实质质量 / 立场清晰度 / 外交手腕 / 情绪控制）。
- **依据**：`docs/技术说明.md`、`Huawei/api.py`（`/debrief` 的 `evaluation`）。

## 2. 投票怎么算通过

- **结论**：`two_thirds` 用整数判定 `yes*3 >= 2*N`，六方 4/6 通过、3/6 不通过；双边 2/2；
  有 veto 席投 `no` 时即使票数达标也否决。
- **依据**：`Huawei/api.py` 的 `vote_threshold()` / `tally_vote()`；`Huawei/test_vote_sign.py`。

## 3. 票数不够怎么办

- **结论**：看 `vote_rule.on_fail`：`continue`（默认）保持 `active` 并写 `vote_failed` 标记；
  `deadlock` 才终局为 `DEADLOCK`。
- **依据**：`Huawei/api.py::cast_vote()`。

## 4. 签署和终局是什么关系

- **结论**：`/sign` 只写 `signatures[party]=version`，**不触发终局**；一方 `accept` 不再一票封印；
  全员签 → `FULL_AGREEMENT`，达到阈值 → `PARTIAL_AGREEMENT`（ending 侧的 `COALITION_AGREEMENT`）。
- **依据**：`Huawei/api.py::sign_agreement()`、`cast_vote()`；`docs/C_1211_freeze_checklist.md`。

## 5. ending 怎么选、条件怎么写

- **结论**：按 `endings[]` 数组顺序取**第一条命中**；条件只用五键 `terminal / clauses / signatories_min / indices / flags`，
  AND 关系；`clauses` 的 op 只支持 `>= <= == in`；`signatories_min` 只收整数。
- **依据**：`Huawei/C 11.12 三指数/engine/endings.py`、`docs/C_1212_side_talk.md`。

## 6. terminal 有哪几种、别名怎么处理

- **结论**：引擎值 `FULL_AGREEMENT / PARTIAL_AGREEMENT / DEADLOCK / WITHDRAWAL / ROUNDS_EXHAUSTED`；
  B 数据里的 `WALK_AWAY → WITHDRAWAL`、`TIMEOUT → ROUNDS_EXHAUSTED`，只在比较前归一化，不改数据。
- **依据**：`engine/terminal.py`、`engine/endings.py::TERMINAL_ALIASES`。

## 7. 硬红线 / 软红线

- **结论**：硬红线**严格越界**才算（`min: value<min`、`max: value>max`、`eq: !=`、`in: not in`），边界值合法；
  硬越界立即终局 `WITHDRAWAL`，置 `redline_breached` 与 `redline_breached__<party_id>`，优先于协议；
  软红线只置 `redline_soft_touched`，仅复盘可见，不改终局。
- **依据**：`engine/terminal.py::redline_check()`、`engine/endings.py`；`Huawei/test_case_schema_compat.py`。

## 8. 事件卡怎么结算

- **结论**：`effects` 按 `party_id` 结算，`{"cn": {"trust": 1}}` 与 `{"trust_delta": 1}` 两种键都认；
  未入座的 party 静默跳过；未知 key / 未知字段加载期报错；事件不改条款，日志 `event:<id>`，`index_history` 可追溯。
- **依据**：`Huawei/neg_events.py::resolve_effects()`、`docs/C_1212_side_talk.md`。

## 9. 暗线（密约）规则

- **结论**：只有 `from` 与 `to` 可见，第三人 `/state.side_talks` 是空数组（不给计数，避免侧信道）；
  不进 `action_history` / `public_message` / `open_issues`；不消耗行动点；**今天不改指数、不改条款**；
  `client_action_id` 幂等。
- **依据**：`docs/C_1212_side_talk.md`、`Huawei/test_side_talk_isolation.py`。

## 10. 语音为什么不用配服务

- **结论**：语音统一走浏览器原生 Web Speech API（`speechSynthesis`），不需要本机 8770、不需要 Key；
  Windows 的 Chrome/Edge 自带中文音色；不支持语音合成的浏览器静默跳过并在控件上明确提示；
  `voice/` 目录是独立实验产物，前端不引用。
- **依据**：`Diplomat-components(1)/.../src/services/tts.js`、`docs/技术说明.md`、提交 `3115524`。

## 11. 没网 / 没 Key 能跑吗

- **结论**：能。未配置 `DEEPSEEK_API_KEY` 时 `detect_mode()` 返回 `offline`，对手由离线规则按红线与 ZOPA 出价，
  完整一局可跑；`ai_mode` 记录在状态里。
- **依据**：`Huawei/api.py::detect_mode()`、`Huawei/offline_opponent.py`。

## 12. 冻结后还能改吗

- **结论**：只允许 P0 修复，提交信息 `freeze-exception: <原因>` 并在 `docs/C_1211_freeze_checklist.md` 例外表登记；
  禁止改契约字段、卡池数值、ending 口径，禁止把 8770 语音服务接回前端。
- **依据**：`docs/C_1213_freeze.md`、`docs/C_1211_freeze_checklist.md`。

## 13. B 的 `cases/` 为什么还不在主分支

- **结论**：B 的案例数据在 `origin/feat/scenario-b`（12/12 的 `9e93e63`），尚未合并进本分支；
  C 的兼容层已就绪（`ending_id`、`WALK_AWAY/TIMEOUT`、`trust` 键、`allowed_flags`、可选 fallback），
  合并后可直接读；这是数据合并问题，不是引擎不兼容。
- **依据**：`origin/feat/scenario-b`、`Huawei/test_case_schema_compat.py`、`docs/C_1213_freeze.md` §6。

## 14. 为什么 B 的 `vote_rule` 写 `unanimity`，我们却按 2/3 说

- **结论**：分工口径是六方 2/3（4/6 通过），B 的 sixparty `case.json` 当前写的是 `unanimity / 1.0`，
  两者冲突；**以团队定稿为准**，定稿前不要现场演示「4/6 → 联盟」这条链路。
- **依据**：`docs/C_1213_freeze.md` §6、`origin/feat/scenario-b:cases/sixparty-2005/case.json`。

## 15. 已知的三个缺口怎么回答

- **结论**：
  1. `cases/` 未合并 → 「数据在 B 的分支，引擎兼容层已就绪，合并即可」；
  2. `vote_rule` 冲突 → 「分工口径 2/3，B 的数据待改，现场按 2/3 讲」；
  3. `openapi.json` 缺 `/side_talk` → 「新增接口用 FastAPI 自动文档，静态文档待重生成，不影响运行」。
- **依据**：`docs/C_1213_freeze.md` §6。

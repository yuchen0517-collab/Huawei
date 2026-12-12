# C 侧 12/12 测试快照（不参与默认收集）

这里放的是 `feat/tts-broadcast` 分支上 C 写的四个测试文件，**保留作验收口径对照**，
但默认 `pytest` 不收集（`pytest.ini` 的 `norecursedirs` 已排除本目录）。

## 为什么不直接跑

这四个文件针对的是 C 分支里的 API 快照（`feat/tts-broadcast` 停在 12/12 的
`Huawei/api.py`），而本工作区 12/10–12/12 已经把同一批接口重构过：

| 文件 | 失败原因 | 本地现状 |
|---|---|---|
| `test_vote_sign.py` | 18/18 失败：整套 `/vote`、`/sign` 改成按条款表决后的语义 | 见 `test_clause_mode.py`、`test_multiparty_engine.py` |
| `test_side_talk_isolation.py` | `api.record_side_talk` 不存在 | 本地改叫 `apply_side_talk_action` / `side_talk_endpoint`，见 `test_darkline_*` |
| `test_check_move.py` | 2 个断言依赖 `project_state(...)["index_history"]` 与 `public_events[*]["card_payload"]` | 双边投影不含 `index_history`；`card_payload` 改由 api 层从 `turn` 拼 |
| `test_c1211_mainchain.py` | `sixparty_case.json` 只解出 2 个 actor（本地六方走 `cases/sixparty-2005/case.json`） | 见 `test_multiparty_contract.py` |

## 想跑的话

```bash
.venv\Scripts\python.exe -m pytest tests_legacy_c\test_vote_sign.py -q
```

跑之前注意它们会 `import api` 并读取 C 分支的 fixture 路径
（`C 11.12 三指数/tests/fixtures/sixparty_case.json`，该 fixture 已随分支并入）。

# C 角色 · 12/15 交付前最终核验

- 采集时间：2026-12-15 17:59（Asia/Shanghai）
- 分支：`feat/tts-broadcast`
- 本地 HEAD：`285330792a437839e4b3832e5511f837ae6226e7`
- 远端 `origin/feat/tts-broadcast`：`285330792a437839e4b3832e5511f837ae6226e7`
- 对比：`0 0`（本地与远端一致），工作区干净

## 1. 备份校验

```text
文件：C:\Users\Lenovo\OneDrive\文档\GitHub\diplomat_backup_1215.zip
大小：27.94 MB（443 个文件）
SHA256：bbb8d9d5025cac86efb7b5c86ad9b6c8553c52574bf135b6297d1d640a6bb63c
校验：与 diplomat_backup_1215.sha256 一致
```

## 2. 主链冒烟

```powershell
cd Huawei
.venv\Scripts\python.exe -m pytest -q test_c1211_mainchain.py test_vote_sign.py test_side_talk_isolation.py test_case_schema_compat.py
```

结果：**34 passed**。

## 3. 队友分支状态（仅记录，未合并）

| 分支 | 最新提交 | 是否已进 `feat/tts-broadcast` |
|---|---|---|
| `origin/feat/scenario-b` | `256e594`（12/12 docs: 新增 PR 描述） | 否 |
| `origin/feat/ui-coach-d` | `88a01a4`（12/13 12.11-12.13） | 否 |
| `origin/feat/negotiator-a` | `8c0d974` | 否 |
| `origin/main` | `dce7276`（12/08 独立语音包） | 是（已在历史中） |

> 是否合并由 A / 队长决定；C 不在交付日单方面合并别人的分支。

## 4. 三个已知缺口（最终口径）

1. **B 的 `cases/` 未进主分支**：数据在 `origin/feat/scenario-b`，C 的兼容层已就绪（`test_case_schema_compat.py` 全过）；
2. **`vote_rule` 冲突**：B 的 sixparty 写 `unanimity / 1.0`，分工口径是 2/3（4/6），现场按 2/3 讲，需 B 改数据；
3. **静态 `openapi.json` 缺 `/side_talk`**：运行时 FastAPI 自动文档已包含，静态文档待 A 用 `app.openapi()` 重生成。

## 5. 现场速查

规则答疑见 [`docs/C_1215_rules_faq.md`](C_1215_rules_faq.md)，备份说明见 [`docs/C_1215_backup.md`](C_1215_backup.md)。

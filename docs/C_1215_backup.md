# C 角色 · 12/15 交付备份清单

- 分支：`feat/tts-broadcast`
- 基线：本文件所在提交（`git rev-parse HEAD`）
- 备份脚本：`scripts/backup_1215.py`

## 1. 怎么备份

```powershell
cd "C:\Users\Lenovo\OneDrive\文档\GitHub\Huawei"
python scripts\backup_1215.py
```

默认输出到仓库**外面**：`C:\Users\Lenovo\OneDrive\文档\GitHub\diplomat_backup_1215.zip`
同目录生成 `diplomat_backup_1215.sha256`，脚本同时在终端打印 `files / size / sha256`。

## 2. 排除清单（不会进包）

- 版本库与依赖：`.git`、`.venv`、`venv`、`node_modules`、`__pycache__`、`.pytest_cache`、`.codeartsdoer`、`.arts`
- 运行时产物：`runtime/sessions`、`Huawei/runtime/sessions`、`voice/cache`、`logs`
- 本机密钥：`key.txt`、`key*.txt`
- 其它：`*.pyc`、`*.pyo`、`_backup*`

**备份包不含任何 Key，也不含已安装的虚拟环境**（恢复时重装即可）。

## 3. 恢复步骤

```powershell
# 1) 解压到任意目录
Expand-Archive -Path "diplomat_backup_1215.zip" -DestinationPath "Huawei"

# 2) 建虚拟环境并装依赖
cd Huawei\Huawei
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt

# 3) 跑测试基线（与 docs/evidence_1214 一致）
.venv\Scripts\python.exe -m pytest -q test_vote_sign.py test_c1211_mainchain.py test_multilateral_events.py test_check_move.py test_side_talk_isolation.py test_case_schema_compat.py
cd "..\C 11.12 三指数"; ..\.venv\Scripts\python.exe -m pytest -q tests
cd "..\scenario agent v2"; ..\.venv\Scripts\python.exe -m pytest -q tests

# 4) 起服务（离线即可演示，不需要 Key）
cd ..\Huawei
.venv\Scripts\python.exe api.py

# 5) 前端：双击 启动Demo.bat，或打开单文件版
```

## 4. 校验

```powershell
# 与同目录 .sha256 比对
Get-FileHash "diplomat_backup_1215.zip" -Algorithm SHA256
```

## 5. 结论

- 备份包对应本仓库当前提交的全部交付物（后端、前端单文件版、voice 独立包、案例、文档、证据）；
- 恢复后按第 3 节即可复现 12/14 的测试基线；
- 若需要重新生成备份，重跑 `scripts/backup_1215.py` 即可。

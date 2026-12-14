# C 角色 12/14 · 全量回归与测试证据

- 采集时间：2026-12-14 09:23（Asia/Shanghai）
- 分支：`feat/tts-broadcast`
- 提交：`15e3677bd6f79afe4dbde5ea1a1fb2c5ec3e5bdb`
- 工作区：干净（0 条未提交改动）
- 功能状态：已冻结，见 [`docs/C_1213_freeze.md`](../C_1213_freeze.md)

## 1. 结果汇总

| 套件 | 结果 | 命令 |
|---|---|---|
| 后端子集 | **49 passed** | 见 `pytest_huawei.txt` |
| 引擎 | **281 passed** | 见 `pytest_engine.txt` |
| 场景编译器 | **113 passed** | 见 `pytest_scenario.txt` |
| 六方主链 | **1 passed** | 见 `e2e_mainchain.txt` |

机器可读汇总：`summary.json`。

## 2. 环境

```text
host: ZYQS-NOTEBOOK
os:   Microsoft Windows NT 10.0.26300.0
python: 3.12.10
pytest: 8.4.2
```

完整环境见 `env.txt`。

## 3. 已知环境限制（非代码回归）

本机 `fastapi.testclient` 起回环 socket 报：

```text
OSError: [WinError 10051] 网络不可达
```

因此含 `TestClient` 的套件（`test_api.py`、`test_e2e.py` 等）无法在本机作为基线，
上表全部是不依赖 `TestClient` 的确定性用例。CI 或正常网络下应能复现全量。

## 4. 文件清单

| 文件 | 说明 |
|---|---|
| `pytest_huawei.txt` | 后端子集：`test_vote_sign` / `test_c1211_mainchain` / `test_multilateral_events` / `test_check_move` / `test_side_talk_isolation` / `test_case_schema_compat` |
| `pytest_engine.txt` | `C 11.12 三指数/tests` |
| `pytest_scenario.txt` | `scenario agent v2/tests` |
| `e2e_mainchain.txt` | 六方建局 → 投票 → 签署 → 终局 → 复盘 → fork 的主链用例（`-v`） |
| `env.txt` | 系统 / Python / pytest / commit / 采集时间 |
| `summary.json` | 机器可读的 passed 数与命令 |

## 5. 复现方式

```powershell
cd "C:\Users\Lenovo\OneDrive\文档\GitHub\Huawei"

# 1) 后端子集
cd Huawei
.\.venv\Scripts\python.exe -m pytest -q test_vote_sign.py test_c1211_mainchain.py `
    test_multilateral_events.py test_check_move.py test_side_talk_isolation.py test_case_schema_compat.py

# 2) 引擎
cd "..\C 11.12 三指数"
..\.venv\Scripts\python.exe -m pytest -q tests

# 3) 场景
cd "..\scenario agent v2"
..\.venv\Scripts\python.exe -m pytest -q tests

# 4) 主链
cd "..\Huawei"
.\.venv\Scripts\python.exe -m pytest -v test_c1211_mainchain.py
```

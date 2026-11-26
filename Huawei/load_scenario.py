"""兼容层：历史测试与脚本从 `load_scenario` 导入，实现已迁到引擎目录。

`api.py` 直接 `sys.path.insert(ENGINE_DIR)` 后导入 `load_scenario_bridge`；
测试文件仍按旧名字 `from load_scenario import ...`。这里只把两条路径接上，
不复制任何实现，避免两份场景装载逻辑漂移。
"""
from __future__ import annotations

import sys
from pathlib import Path

ENGINE_DIR = Path(__file__).resolve().parent / "C 11.12 三指数"
if str(ENGINE_DIR) not in sys.path:
    sys.path.insert(0, str(ENGINE_DIR))

from load_scenario_bridge import (  # noqa: E402,F401
    CLAUSE_NAMES,
    ENGINE_ROOT,
    convert_b_scenario,
    debrief_for,
    evaluate_for,
    get_last_warnings,
    is_b_scenario,
    load_scenario,
    make_scenario,
    make_scenario_with_warnings,
    submit_for,
)

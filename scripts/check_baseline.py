# -*- coding: utf-8 -*-
"""集成基线检查：只把「已知失败清单之外」的失败当成回归。

阶段一的约定（见 docs/planning_12-15/集成基线_1210.md）：
- 收集范围由 pytest.ini / conftest.py 锁在本工作区，_incoming 下的远端
  worktree 不参与；
- 失败分两类：清单里的「原有问题」（归口后续阶段）和清单外的「集成回归」。
  本脚本负责这条分界线，避免每次都要人肉比对一长串 FAILED。

用法：
    python scripts/check_baseline.py       # 跑全部测试并与清单比对
    python scripts/check_baseline.py -v    # 额外把 pytest 原始输出透传出来
    python scripts/check_baseline.py --list

退出码：
    0 没有新失败（可能仍有清单内的已知失败，或有已知项已修好）
    1 出现清单外的新失败 → 视为集成回归
    2 基线清单缺失
    3 pytest 自身没跑起来（收集错误、内部错误、被中断）
"""
from __future__ import annotations

import argparse
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BASELINE = ROOT / "docs" / "planning_12-15" / "基线_已知失败.txt"


def load_known(path: Path) -> list[str]:
    known = []
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        known.append(line)
    return known


def collect_failures(output: str) -> dict[str, str]:
    """把 `pytest -rf` 的短摘要解析成 {node_id: 失败原因}。"""
    failures: dict[str, str] = {}
    for line in output.splitlines():
        for prefix in ("FAILED ", "ERROR "):
            if not line.startswith(prefix):
                continue
            rest = line[len(prefix):].strip()
            node_id, _, reason = rest.partition(" - ")
            node_id = node_id.strip()
            if node_id:
                failures[node_id] = reason.strip()
    return failures


def main() -> int:
    parser = argparse.ArgumentParser(description="对比 A 工作区的测试基线与已知失败清单")
    parser.add_argument("-v", "--verbose", action="store_true", help="透传 pytest 原始输出")
    parser.add_argument("--list", action="store_true", help="只打印已知失败清单")
    args = parser.parse_args()

    if not BASELINE.is_file():
        print(f"[FATAL] 找不到基线清单：{BASELINE}")
        return 2
    known = load_known(BASELINE)

    if args.list:
        print(f"已知失败基线（{len(known)} 条）来自 {BASELINE.relative_to(ROOT)}：")
        for node_id in known:
            print(f"  - {node_id}")
        return 0

    cmd = [sys.executable, "-m", "pytest", "-q", "--tb=no", "-rf", "--color=no"]
    print(f"[baseline] {' '.join(cmd)}")
    proc = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True,
                          encoding="utf-8", errors="replace")
    output = (proc.stdout or "") + (proc.stderr or "")
    if args.verbose:
        print(output)
    else:
        summary = [line for line in output.splitlines() if " passed" in line or " failed" in line]
        if summary:
            print(f"[baseline] pytest 摘要：{summary[-1].strip()}")

    # pytest 只用 0（全过）/1（有失败）/5（没收集到用例）表示正常结束，
    # 其它码（2 中断、3 内部错误、4 用法错误）说明这次运行本身不可信。
    if proc.returncode not in (0, 1, 5):
        print(f"[FATAL] pytest 没有正常跑完（returncode={proc.returncode}），先修收集/环境问题。")
        print(output[-4000:])
        return 3

    failures = collect_failures(output)
    known_set = set(known)
    new_failures = {node: reason for node, reason in failures.items() if node not in known_set}
    still_failing = sorted(node for node in failures if node in known_set)
    fixed = sorted(known_set - set(failures))

    print()
    if still_failing:
        print(f"[baseline] 清单内已知失败 {len(still_failing)} 条（归口后续阶段，不算回归）：")
        for node_id in still_failing:
            print(f"  - {node_id}")
    else:
        print("[baseline] 清单内已知失败已全部不再失败。")

    if fixed:
        print(f"[baseline] 有 {len(fixed)} 条已知项已修好，记得从基线清单里删掉：")
        for node_id in fixed:
            print(f"  - {node_id}")

    if new_failures:
        print(f"[baseline] 出现 {len(new_failures)} 条清单外失败 → 按集成回归处理：")
        for node_id, reason in sorted(new_failures.items()):
            print(f"  - {node_id}  {reason}")
        return 1

    print("[baseline] 没有清单外的失败，基线未被打破。")
    return 0


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    sys.exit(main())

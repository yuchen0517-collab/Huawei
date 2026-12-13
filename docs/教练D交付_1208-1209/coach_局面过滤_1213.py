# -*- coding: utf-8 -*-
"""T5 局面过滤/重排纯函数（12/13）。

严格按 `评测修复清单_1211.md` §2「T5 最小改法」实现，仅做离线模拟：
- 不改 `coach_v1_三案例_1210.json`、不改 fixture、不改契约；
- 输出仍为原 item 结构（v1 item 原样透传，仅做过滤与排序；终局前额外追加 1 条收尾提示 item）。

约束：纯函数，不读网络、不写状态、不依赖服务。
运行（同目录）：py -3 coach_局面过滤_1213.py  —— 读 eval_fixtures_1211.json 的 9 fixture 打印复测表。
"""
from __future__ import annotations

import io
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent

#: 视为「给信任/让步」类卡的建议，trust 偏低时优先展示（仅影响排序，不影响是否入选）。
CONCESSION_CARDS = frozenset({
    "conditional_concession", "performance_node", "mediation",
    "anchor_offer", "final_offer", "issue_bundle", "issue_split",
})


def _parse_hint(item):
    raw = item.get("apply_hint")
    if not raw:
        return None
    try:
        return json.loads(raw) if isinstance(raw, str) else raw
    except (ValueError, TypeError):
        return None


def _clause_of(item):
    hint = _parse_hint(item)
    if isinstance(hint, dict):
        return hint.get("clause")
    return None


def _card_of(item):
    hint = _parse_hint(item)
    if isinstance(hint, dict):
        return hint.get("card_id") or hint.get("action_type")
    return None


def trust_value(indices):
    """从 indices 里取一个 trust 标量：优先顶层 trust，否则取各席位 trust 的最小值。

    indices 缺省/无 trust 时返回 None（不排序）。
    """
    if not isinstance(indices, dict):
        return None
    if isinstance(indices.get("trust"), (int, float)) and not isinstance(indices.get("trust"), bool):
        return float(indices["trust"])
    vals = []
    for key, val in indices.items():
        if key == "_synthetic":
            continue
        if isinstance(val, dict) and isinstance(val.get("trust"), (int, float)) \
                and not isinstance(val.get("trust"), bool):
            vals.append(float(val["trust"]))
    return min(vals) if vals else None


def _rank(items, trust):
    """trust 越低越优先展示「给信任/让步」类卡；仅重排，不增删。稳定排序。"""
    if trust is None or trust >= 50:
        return list(items)
    def key(pair):
        idx, item = pair
        return (0 if _card_of(item) in CONCESSION_CARDS else 1, idx)
    return [item for _, item in sorted(enumerate(items), key=key)]


def _endgame_item(case_id, open_issues):
    """终局前追加 1 条「收尾/accept 准备」纯文本提示（不落报价板、无证据、无 action_id）。"""
    last = open_issues[-1] if open_issues else "剩余分歧"
    return {
        "id": "%s-endgame-accept-prep" % case_id,
        "kind": "opportunity",
        "title": "收尾前准备接受",
        "text": "剩余分歧已收敛（重点：%s）。可按当前文本准备接受，先核对报价板与草稿一致；"
                "提交由玩家决定，教练不自动提交、不改 round/version/ap/草稿。" % last,
        "evidence": [],
        "ap_cost": None,
        "apply_hint": None,
    }


def select_items(case_id, open_issues, version, indices, v1_items):
    """按局面从 v1 候选中过滤/重排建议（纯函数）。

    入参：
        case_id: 案例 id（仅用于生成终局条 id）
        open_issues: 当前未决议题名列表（== issues[].name）
        version: 已提交行动数（0 表示首轮）
        indices: 我方/各席 index 字典（含 trust）
        v1_items: 该案例 v1 建议列表（原样，不修改）
    返回：
        {"status": "pending"|"ready", "items": [...], "filtered_count": int}
        - version==0 → status=pending, items=[]
        - 否则只保留 apply_hint.clause ∈ open_issues 的条目（filtered_count 为其条数）
        - open_issues 为 1–2 条（终局前）时，追加 1 条收尾/accept 准备 item
    """
    open_set = set(open_issues or [])
    if version == 0:
        return {"status": "pending", "items": [], "filtered_count": 0}

    kept = [it for it in (v1_items or []) if _clause_of(it) in open_set]
    kept = _rank(kept, trust_value(indices))

    items = list(kept)
    if 1 <= len(open_set) <= 2 and kept:
        items = items + [_endgame_item(case_id, list(open_issues))]

    return {"status": "ready", "items": items, "filtered_count": len(kept)}


def _signature(items):
    sig = set()
    for it in items:
        hint = _parse_hint(it) or {}
        sig.add((it.get("id"), hint.get("clause"), str(hint.get("from")), str(hint.get("to"))))
    return sig


def main():
    fixtures = json.load(io.open(HERE / "eval_fixtures_1211.json", encoding="utf-8"))["fixtures"]
    v1 = json.load(io.open(HERE / "coach_v1_三案例_1210.json", encoding="utf-8"))["cases"]

    by_case = {}
    rows = []
    for fx in fixtures:
        cid = fx["case_id"]
        res = select_items(cid, fx.get("open_issues", []), fx.get("version", 0),
                           fx.get("indices", {}), v1[cid]["items"])
        sig = _signature(res["items"])
        rows.append((cid, fx["scenario"], res["status"], res["filtered_count"],
                     len(res["items"]), len(sig)))
        by_case.setdefault(cid, {})[fx["scenario"]] = sig

    print("=" * 78)
    print("T5 局面过滤复测（9 fixture）")
    print("=" * 78)
    print("%-20s %-6s %-8s %-10s %-8s %-8s" % ("case", "scen", "status", "filtered", "items", "sig"))
    for r in rows:
        print("%-20s %-6s %-8s %-10d %-8d %-8d" % r)

    print("-" * 78)
    for cid, d in by_case.items():
        mid = d.get("mid", set())
        late = d.get("late", set())
        kai_empty = (len(d.get("kai", set())) == 0)
        print("[%s] kai空集=%s | mid签名=%d | late签名=%d | mid≠late=%s"
              % (cid, kai_empty, len(mid), len(late), mid != late))
    print("-" * 78)
    print("口径对齐（评测修复清单_1211 §2）：中场过滤后 8/4/5；终局前收敛建议 3/1/1（+1 收尾）")
    mids = {cid: n for cid, sc, st, n, it, s in rows if sc == "mid"}
    lates = {cid: n for cid, sc, st, n, it, s in rows if sc == "late"}
    print("  中场 filtered_count:", mids)
    print("  终局前 filtered_count:", lates)
    print("NOTE：纯函数离线模拟；真实运行时 T5 仍待 A 接线后验证。")


if __name__ == "__main__":
    main()
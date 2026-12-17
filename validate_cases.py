#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""校验 12·15 案例包（cases/*/case.json）。

用法：
  python validate_cases.py            # 结构/引用校验；pending 来源只警告
  python validate_cases.py --strict   # pending 来源也当错误

除结构与引用外，本脚本还锁住阶段三统一的案例/规则口径
（《多边引擎与定向发言改造_1210.md》§4 阶段三）：

- ``meta.briefing_source_ids``：3–5 条、必须存在、必须有 URL 与原文摘录；
- ``events[].effects``：键必须是本局 party_id，拒绝 ``player/agent`` 等别名与未知 id，
  值只允许 interest/image/trust（可带 ``_delta`` 后缀）的数值；
- ``endings[].condition``：terminal / clauses / indices / signatories_min 必须机器可判定；
- ``meta.vote_rule``：mode 只允许 two_thirds / 2/3 / two_thirds_present_voting /
  unanimity / consensus_minus_one / majority，threshold 在 0..1，veto 必须是本局席位；
- ``index.json`` 与 ``case.json`` 的标题、类型、席位、vote_rule 及各类数量必须一致，
  避免 /cases 案例卡与 /session 建局口径漂移。
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

BASE = Path(__file__).resolve().parent / "cases"
INDEX = BASE / "index.json"
REQUIRED = ("meta", "background", "parties", "issues", "sources", "facts", "timeline", "events", "endings", "coach_notes")
COND_KEYS = {"terminal", "clauses", "signatories_min", "indices", "flags"}
TERMINAL_TYPES = {
    "FULL_AGREEMENT",
    "PARTIAL_AGREEMENT",
    "COALITION_AGREEMENT",
    "DEADLOCK",
    "WITHDRAWAL",
    "ROUNDS_EXHAUSTED",
    "REDLINE_BREACH",
    "WALK_AWAY",
    "TIMEOUT",
}
CLAUSE_OPS = {">=", "<=", "==", "in"}
INDEX_NAMES = {"interest", "image", "trust"}
VOTE_MODES = {
    "two_thirds",
    "2/3",
    "two_thirds_present_voting",
    "unanimity",
    "consensus_minus_one",
    "majority",
}
BRIEFING_MIN, BRIEFING_MAX = 3, 5

# /cases 案例卡（index.json）必须与 case.json 对齐的字段。
INDEX_FIELDS = ("title", "type", "case_type_label", "timeframe", "decision_point", "seats", "vote_rule")
INDEX_COUNTS = (
    ("source_count", "sources"),
    ("ending_count", "endings"),
    ("event_count", "events"),
    ("issue_count", "issues"),
)


def load_json(path: Path):
    try:
        return json.loads(path.read_text(encoding="utf-8-sig"))
    except Exception as exc:
        raise SystemExit(f"[FATAL] 无法解析 {path}: {exc}")


def _is_number(value) -> bool:
    return not isinstance(value, bool) and isinstance(value, (int, float))


def _check_vote_rule(case_id: str, vote_rule: dict, seat_ids: list[str], errors: list[str]) -> None:
    if not isinstance(vote_rule, dict):
        errors.append(f"{case_id}: meta.vote_rule 必须是对象")
        return
    mode = vote_rule.get("mode")
    if mode not in VOTE_MODES:
        errors.append(f"{case_id}: vote_rule.mode {mode!r} 不在 {sorted(VOTE_MODES)}")
    threshold = vote_rule.get("threshold")
    if not _is_number(threshold) or not 0 <= threshold <= 1:
        errors.append(f"{case_id}: vote_rule.threshold 必须在 0..1")
    veto = vote_rule.get("veto", [])
    if not isinstance(veto, list):
        errors.append(f"{case_id}: vote_rule.veto 必须是数组")
    else:
        for party in veto:
            if party not in seat_ids:
                errors.append(f"{case_id}: vote_rule.veto 引用未知席位 {party}")


def _check_briefing_sources(
    case_id: str,
    selected_ids,
    source_by_id: dict,
    errors: list[str],
) -> None:
    """简报精选来源：3–5 条、存在、带 URL 与原文摘录（材料卡要能展开原文）。"""
    if selected_ids is None:
        return
    if not isinstance(selected_ids, list):
        errors.append(f"{case_id}: meta.briefing_source_ids 必须是数组")
        return
    if not BRIEFING_MIN <= len(selected_ids) <= BRIEFING_MAX:
        errors.append(
            f"{case_id}: meta.briefing_source_ids 数量 {len(selected_ids)} 不在 "
            f"{BRIEFING_MIN}..{BRIEFING_MAX}"
        )
    if len(set(selected_ids)) != len(selected_ids):
        errors.append(f"{case_id}: meta.briefing_source_ids 有重复")
    for source_id in selected_ids:
        source = source_by_id.get(source_id)
        if source is None:
            errors.append(f"{case_id}: meta.briefing_source_ids 引用未知来源 {source_id}")
            continue
        if not source.get("url"):
            errors.append(f"{case_id}/{source_id}: 简报精选来源缺少 URL")
        if not source.get("quote"):
            errors.append(f"{case_id}/{source_id}: 简报精选来源缺少 quote")


def _check_historical(
    case_id: str,
    meta: dict,
    data: dict,
    issue_names: list[str],
    ending_ids: list[str],
    seat_ids: list[str],
    errors: list[str],
) -> None:
    """自动推演的历史复刻配置：结局、最终条款、签署方与轮次必须自洽。"""
    historical = meta.get("historical")
    if historical is None:
        return
    if not isinstance(historical, dict):
        errors.append(f"{case_id}: meta.historical 必须是对象")
        return
    ending_id = historical.get("ending_id")
    if ending_id not in ending_ids:
        errors.append(f"{case_id}: meta.historical.ending_id {ending_id!r} 不在 endings 中")
    if historical.get("terminal_type") not in TERMINAL_TYPES:
        errors.append(
            f"{case_id}: meta.historical.terminal_type "
            f"{historical.get('terminal_type')!r} 非法"
        )
    issue_by_name = {
        issue.get("name"): issue
        for issue in (data.get("issues") or [])
        if isinstance(issue, dict)
    }
    clause_values = historical.get("clause_values")
    if not isinstance(clause_values, dict):
        errors.append(f"{case_id}: meta.historical.clause_values 必须是对象")
    else:
        for name, value in clause_values.items():
            issue = issue_by_name.get(name)
            if name not in issue_names or issue is None:
                errors.append(f"{case_id}: meta.historical.clause_values 引用未知条款 {name!r}")
                continue
            if issue.get("type") == "enumerated":
                options = [option.get("option_id") for option in issue.get("options") or []]
                if value not in options:
                    errors.append(
                        f"{case_id}: meta.historical.clause_values[{name!r}]={value!r} "
                        "不是合法 option"
                    )
            elif issue.get("type") == "numeric":
                bounds = issue.get("range") or {}
                if (
                    not _is_number(value)
                    or not _is_number(bounds.get("min"))
                    or not _is_number(bounds.get("max"))
                    or not bounds["min"] <= value <= bounds["max"]
                ):
                    errors.append(
                        f"{case_id}: meta.historical.clause_values[{name!r}]={value!r} "
                        "不在数值范围"
                    )
    passed = historical.get("passed_clauses")
    if not isinstance(passed, list) or any(name not in issue_names for name in passed):
        errors.append(f"{case_id}: meta.historical.passed_clauses 必须是合法条款名数组")
    signatories = historical.get("signatories")
    if not isinstance(signatories, list) or any(pid not in seat_ids for pid in signatories):
        errors.append(f"{case_id}: meta.historical.signatories 必须是合法席位数组")
    expected_rounds = len(data.get("timeline") or []) + len(data.get("events") or [])
    if meta.get("max_rounds") != expected_rounds:
        errors.append(
            f"{case_id}: 历史复刻的 max_rounds 应为 timeline + events = "
            f"{expected_rounds}，实际 {meta.get('max_rounds')!r}"
        )


def _check_effects(
    case_id: str,
    event_id,
    effects,
    party_ids: list[str],
    errors: list[str],
) -> None:
    """events[].effects 只允许本局 party_id，index 只允许三项指数。"""
    if effects is None:
        return
    if not isinstance(effects, dict):
        errors.append(f"{case_id}/{event_id}: effects 必须是对象")
        return
    for party, spec in effects.items():
        if party not in party_ids:
            errors.append(f"{case_id}/{event_id}: effects 未知 party_id {party}")
            continue
        if not isinstance(spec, dict):
            errors.append(f"{case_id}/{event_id}: effects.{party} 必须是对象")
            continue
        for field, value in spec.items():
            name = field[: -len("_delta")] if isinstance(field, str) and field.endswith("_delta") else field
            if name not in INDEX_NAMES:
                errors.append(f"{case_id}/{event_id}: effects.{party} 未知指数 {field}")
            if not _is_number(value):
                errors.append(f"{case_id}/{event_id}: effects.{party}.{field} 必须是数值")


def _check_ending_condition(
    case_id: str,
    ending_id,
    condition: dict,
    party_ids: list[str],
    issue_ids: list[str],
    errors: list[str],
) -> None:
    """结局条件只能使用五个键，且每个键都必须能落到本局议题/席位。"""
    extra = set(condition) - COND_KEYS
    if extra:
        errors.append(f"{case_id}/{ending_id}: condition 含未知键 {sorted(extra)}")
        return

    terminals = condition.get("terminal")
    if terminals is not None:
        items = [terminals] if isinstance(terminals, str) else terminals
        if not isinstance(items, list):
            errors.append(f"{case_id}/{ending_id}: condition.terminal 必须是数组")
        else:
            for terminal in items:
                if terminal not in TERMINAL_TYPES:
                    errors.append(f"{case_id}/{ending_id}: condition.terminal 含未知终局 {terminal!r}")

    clauses = condition.get("clauses")
    if clauses is not None:
        if not isinstance(clauses, dict):
            errors.append(f"{case_id}/{ending_id}: condition.clauses 必须是对象（issue_id → 规则）")
        else:
            for issue_id, rule in clauses.items():
                if issue_id not in issue_ids:
                    errors.append(f"{case_id}/{ending_id}: condition.clauses 引用未知 issue {issue_id}")
                if not isinstance(rule, dict):
                    errors.append(f"{case_id}/{ending_id}: clauses.{issue_id} 必须是对象")
                    continue
                op = rule.get("op")
                if op not in CLAUSE_OPS:
                    errors.append(f"{case_id}/{ending_id}: clauses.{issue_id}.op {op!r} 非法")
                if op == "in" and not isinstance(rule.get("value"), list):
                    errors.append(f"{case_id}/{ending_id}: clauses.{issue_id} 的 in 需要数组 value")

    indices = condition.get("indices")
    if indices:
        if not isinstance(indices, dict):
            errors.append(f"{case_id}/{ending_id}: condition.indices 必须是对象")
        else:
            for party, rule in indices.items():
                if party not in party_ids:
                    errors.append(f"{case_id}/{ending_id}: condition.indices 引用未知 party_id {party}")
                if not isinstance(rule, dict):
                    errors.append(f"{case_id}/{ending_id}: indices.{party} 必须是对象")
                    continue
                for name, value in rule.items():
                    if name not in INDEX_NAMES:
                        errors.append(f"{case_id}/{ending_id}: indices.{party} 未知指数 {name}")
                    if not _is_number(value):
                        errors.append(f"{case_id}/{ending_id}: indices.{party}.{name} 必须是数值")

    signatories_min = condition.get("signatories_min", 0)
    if (
        isinstance(signatories_min, bool)
        or not isinstance(signatories_min, int)
        or not 0 <= signatories_min <= len(party_ids)
    ):
        errors.append(
            f"{case_id}/{ending_id}: signatories_min 必须是 0..{len(party_ids)} 的整数"
        )

    flags = condition.get("flags", [])
    if not isinstance(flags, list):
        errors.append(f"{case_id}/{ending_id}: condition.flags 必须是数组")
    else:
        for flag in flags:
            if not isinstance(flag, str) or not flag.strip():
                errors.append(f"{case_id}/{ending_id}: condition.flags 元素必须是非空字符串")


def check_case(case_id: str, strict: bool) -> list[str]:
    errors: list[str] = []
    path = BASE / case_id / "case.json"
    if not path.exists():
        return [f"{case_id}: 缺少 case.json"]
    data = load_json(path)
    for key in REQUIRED:
        if key not in data:
            errors.append(f"{case_id}: 缺少字段 {key}")
    meta = data.get("meta") or {}
    if meta.get("case_id") != case_id:
        errors.append(f"{case_id}: meta.case_id 与文件夹不一致")
    seats = meta.get("seats") or []
    if len(seats) < 2:
        errors.append(f"{case_id}: seats 少于 2")
    seat_ids = [s.get("party_id") for s in seats]
    if len(set(seat_ids)) != len(seat_ids):
        errors.append(f"{case_id}: seats 有重复 party_id")
    seat_labels = [s.get("label") for s in seats]
    if any(not isinstance(label, str) or not label.strip() for label in seat_labels):
        errors.append(f"{case_id}: seats.label 不能为空")
    if len(set(seat_labels)) != len(seat_labels):
        errors.append(f"{case_id}: seats.label 有重复")
    _check_vote_rule(case_id, meta.get("vote_rule") or {}, seat_ids, errors)
    relationships_initial = meta.get("relationships_initial")
    if relationships_initial is not None:
        if not isinstance(relationships_initial, dict):
            errors.append(f"{case_id}: meta.relationships_initial 必须是对象")
        else:
            for observer, row in relationships_initial.items():
                if observer not in seat_ids:
                    errors.append(f"{case_id}: relationships_initial 未知看方 {observer}")
                    continue
                if not isinstance(row, dict):
                    errors.append(f"{case_id}: relationships_initial.{observer} 必须是对象")
                    continue
                for target, value in row.items():
                    if target not in seat_ids or target == observer:
                        errors.append(f"{case_id}: relationships_initial.{observer} 未知/自身被看方 {target}")
                    elif (isinstance(value, bool) or not isinstance(value, int)
                          or not 0 <= value <= 100):
                        errors.append(f"{case_id}: relationships_initial.{observer}.{target} 必须是 0–100 的整数")

    parties = data.get("parties") or []
    if len(parties) != len(seats):
        errors.append(f"{case_id}: parties 数量 {len(parties)} != seats {len(seats)}")
    party_ids = [p.get("party_id") for p in parties]
    if set(party_ids) != set(seat_ids):
        errors.append(f"{case_id}: parties 与 seats 的 party_id 不一致")
    for p in parties:
        pid = p.get("party_id")
        public = p.get("public") or {}
        position = public.get("position") or ""
        highlights = public.get("position_highlights")
        if not isinstance(highlights, list) or not highlights:
            errors.append(f"{case_id}/{pid}: 缺少 public.position_highlights")
        else:
            for phrase in highlights:
                if not isinstance(phrase, str) or not phrase.strip():
                    errors.append(f"{case_id}/{pid}: position_highlights 含空短语")
                elif phrase not in position:
                    errors.append(
                        f"{case_id}/{pid}: position_highlights 短语未命中公开立场（{phrase!r}）"
                    )
        goals = (p.get("private") or {}).get("goals") or []
        total = sum(float(g.get("weight", 0)) for g in goals)
        if goals and abs(total - 1.0) > 0.001:
            errors.append(f"{case_id}/{pid}: goals.weight 之和 {total} != 1.0")
        if not (p.get("private") or {}).get("win_condition"):
            errors.append(f"{case_id}/{pid}: 缺少 private.win_condition")
        for r in (p.get("private") or {}).get("redlines") or []:
            if r.get("issue_id") not in [i.get("issue_id") for i in (data.get("issues") or [])]:
                errors.append(f"{case_id}/{pid}: 红线引用未知 issue {r.get('issue_id')}")

    issues = data.get("issues") or []
    if not 3 <= len(issues) <= 5:
        errors.append(f"{case_id}: issues 数量 {len(issues)} 不在 3..5")
    issue_ids = [i.get("issue_id") for i in issues]
    if len(set(issue_ids)) != len(issue_ids):
        errors.append(f"{case_id}: issues 有重复 issue_id")
    issue_names = [i.get("name") for i in issues]
    if len(set(issue_names)) != len(issue_names):
        errors.append(f"{case_id}: issues 有重复 name（条款名必须唯一）")
    for i in issues:
        iid = i.get("issue_id")
        if not i.get("name"):
            errors.append(f"{case_id}/{iid}: 缺少 name")
        if i.get("type") == "enumerated":
            opts = i.get("options") or []
            if len(opts) < 3:
                errors.append(f"{case_id}/{iid}: 枚举选项少于 3")
            if i.get("initial") not in [o.get("option_id") for o in opts]:
                errors.append(f"{case_id}/{iid}: initial 不是合法 option")
        elif i.get("type") == "numeric":
            rg = i.get("range") or {}
            for k in ("min", "max", "step"):
                if not isinstance(rg.get(k), (int, float)):
                    errors.append(f"{case_id}/{iid}: range.{k} 缺失")
            if isinstance(rg.get("min"), (int, float)) and isinstance(rg.get("max"), (int, float)):
                if not rg["min"] <= i.get("initial", rg["min"]) <= rg["max"]:
                    errors.append(f"{case_id}/{iid}: initial 不在 range")
                if rg.get("step", 0) <= 0:
                    errors.append(f"{case_id}/{iid}: step 必须 >0")
        else:
            errors.append(f"{case_id}/{iid}: type 必须是 enumerated/numeric")

    sources = data.get("sources") or []
    source_by_id = {}
    source_ids = [s.get("source_id") for s in sources]
    if len(set(source_ids)) != len(source_ids):
        errors.append(f"{case_id}: sources 有重复 source_id")
    for s in sources:
        sid = s.get("source_id")
        source_by_id[sid] = s
        if not s.get("name"):
            errors.append(f"{case_id}/{sid}: 缺少 name")
        if not s.get("url"):
            msg = f"{case_id}/{sid}: 缺少 URL"
            (errors if strict or s.get("status") != "pending" else []).append(msg)
        if s.get("status") == "verified" and not s.get("quote"):
            errors.append(f"{case_id}/{sid}: verified 来源缺少 quote")

    _check_briefing_sources(case_id, meta.get("briefing_source_ids"), source_by_id, errors)

    for f in data.get("facts") or []:
        if f.get("source_id") not in source_ids:
            errors.append(f"{case_id}/{f.get('fact_id')}: fact 引用未知 source {f.get('source_id')}")
        for iid in f.get("applies_to") or []:
            if iid not in issue_ids:
                errors.append(f"{case_id}/{f.get('fact_id')}: applies_to 未知 issue {iid}")

    for t in data.get("timeline") or []:
        if t.get("source_id") not in source_ids:
            errors.append(f"{case_id}: timeline 引用未知 source {t.get('source_id')}")

    for e in data.get("events") or []:
        event_id = e.get("event_id")
        if e.get("source_id") not in source_ids:
            errors.append(f"{case_id}/{event_id}: event 引用未知 source {e.get('source_id')}")
        for pid in e.get("actors") or []:
            if pid not in party_ids:
                errors.append(f"{case_id}/{event_id}: 未知 actor {pid}")
        for iid in e.get("issue_ids") or []:
            if iid not in issue_ids:
                errors.append(f"{case_id}/{event_id}: 未知 issue {iid}")
        _check_effects(case_id, event_id, e.get("effects"), party_ids, errors)

    endings = data.get("endings") or []
    if len(endings) < 6:
        errors.append(f"{case_id}: endings 少于 6")
    ending_ids = [e.get("ending_id") for e in endings]
    if len(set(ending_ids)) != len(ending_ids):
        errors.append(f"{case_id}: endings 有重复 ending_id")
    for e in endings:
        ending_id = e.get("ending_id")
        cond = e.get("condition") or {}
        if not isinstance(cond, dict):
            errors.append(f"{case_id}/{ending_id}: condition 必须是对象")
        else:
            _check_ending_condition(case_id, ending_id, cond, party_ids, issue_ids, errors)
        if not e.get("summary"):
            errors.append(f"{case_id}/{ending_id}: 缺少 summary")

    _check_historical(
        case_id, meta, data, issue_names, ending_ids, seat_ids, errors
    )

    for n in data.get("coach_notes") or []:
        if n.get("issue_id") not in issue_ids:
            errors.append(f"{case_id}: coach_notes 未知 issue {n.get('issue_id')}")

    return errors


def check_index(index: dict) -> list[str]:
    """``cases/index.json`` 与各案例 ``case.json`` 的目录口径必须一致。"""
    errors: list[str] = []
    cases = index.get("cases") or []
    if not isinstance(cases, list) or not cases:
        return ["index.json: cases 必须是非空数组"]
    entries = [entry for entry in cases if isinstance(entry, dict)]
    if len(entries) != len(cases):
        errors.append("index.json: cases 元素必须是对象")
    case_ids = [entry.get("case_id") for entry in entries]
    if len(set(case_ids)) != len(case_ids):
        errors.append("index.json: cases 有重复 case_id")
    for entry in entries:
        case_id = entry.get("case_id")
        if not isinstance(case_id, str) or not case_id:
            errors.append("index.json: 案例条目缺少 case_id")
            continue
        path = BASE / case_id / "case.json"
        if not path.exists():
            errors.append(f"{case_id}: index.json 引用不存在的 case.json")
            continue
        data = load_json(path)
        meta = data.get("meta") or {}
        for field in INDEX_FIELDS:
            if entry.get(field) != meta.get(field):
                errors.append(f"{case_id}: index.json 的 {field} 与 case.json 不一致")
        for catalog_key, data_key in INDEX_COUNTS:
            actual = len(data.get(data_key) or [])
            if entry.get(catalog_key) != actual:
                errors.append(
                    f"{case_id}: index.json 的 {catalog_key}={entry.get(catalog_key)} "
                    f"与 case.json 的 {data_key} 数量 {actual} 不一致"
                )
    return errors


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--strict", action="store_true", help="pending 来源也当错误")
    args = parser.parse_args()

    if not INDEX.exists():
        print(f"[FATAL] 缺少 {INDEX}")
        return 1
    index = load_json(INDEX)
    cases = index.get("cases") or []
    if not cases:
        print("[FATAL] index.json 没有 cases")
        return 1

    all_errors: list[str] = []
    for entry in cases:
        if not isinstance(entry, dict):
            continue  # check_index 会报「cases 元素必须是对象」
        cid = entry.get("case_id")
        if not isinstance(cid, str) or not cid:
            continue  # check_index 会报「案例条目缺少 case_id」
        errs = check_case(cid, args.strict)
        all_errors.extend(errs)
        status = "OK" if not errs else f"{len(errs)} issues"
        print(f"{cid:24s} {status}")
        for e in errs:
            print(f"  - {e}")

    index_errors = check_index(index)
    all_errors.extend(index_errors)
    status = "OK" if not index_errors else f"{len(index_errors)} issues"
    print(f"{'index.json':24s} {status}")
    for e in index_errors:
        print(f"  - {e}")

    print()
    print(f"cases={len(cases)} errors={len(all_errors)} strict={args.strict}")
    return 1 if all_errors else 0


if __name__ == "__main__":
    sys.exit(main())

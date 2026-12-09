#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""校验 12·15 案例包（cases/*/case.json）。

用法：
  python validate_cases.py            # 结构/引用校验；pending 来源只警告
  python validate_cases.py --strict   # pending 来源也当错误
"""
from __future__ import annotations

import argparse
import json
import sys
from datetime import date
from pathlib import Path

BASE = Path(__file__).resolve().parent / "cases"
INDEX = BASE / "index.json"
REQUIRED = ("meta", "background", "parties", "issues", "sources", "facts", "timeline", "events", "endings", "coach_notes")
COND_KEYS = {"terminal", "clauses", "signatories_min", "indices", "flags"}


def load_json(path: Path):
    try:
        return json.loads(path.read_text(encoding="utf-8-sig"))
    except Exception as exc:
        raise SystemExit(f"[FATAL] 无法解析 {path}: {exc}")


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
    vr = meta.get("vote_rule") or {}
    if not isinstance(vr.get("threshold"), (int, float)) or not 0 <= vr["threshold"] <= 1:
        errors.append(f"{case_id}: vote_rule.threshold 必须在 0..1")

    parties = data.get("parties") or []
    if len(parties) != len(seats):
        errors.append(f"{case_id}: parties 数量 {len(parties)} != seats {len(seats)}")
    party_ids = [p.get("party_id") for p in parties]
    if set(party_ids) != set(seat_ids):
        errors.append(f"{case_id}: parties 与 seats 的 party_id 不一致")
    for p in parties:
        pid = p.get("party_id")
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
    source_ids = [s.get("source_id") for s in sources]
    if len(set(source_ids)) != len(source_ids):
        errors.append(f"{case_id}: sources 有重复 source_id")
    for s in sources:
        sid = s.get("source_id")
        if not s.get("name"):
            errors.append(f"{case_id}/{sid}: 缺少 name")
        if not s.get("url"):
            msg = f"{case_id}/{sid}: 缺少 URL"
            (errors if strict or s.get("status") != "pending" else []).append(msg)
        if s.get("status") == "verified" and not s.get("quote"):
            errors.append(f"{case_id}/{sid}: verified 来源缺少 quote")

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
        if e.get("source_id") not in source_ids:
            errors.append(f"{case_id}/{e.get('event_id')}: event 引用未知 source {e.get('source_id')}")
        for pid in e.get("actors") or []:
            if pid not in party_ids:
                errors.append(f"{case_id}/{e.get('event_id')}: 未知 actor {pid}")
        for iid in e.get("issue_ids") or []:
            if iid not in issue_ids:
                errors.append(f"{case_id}/{e.get('event_id')}: 未知 issue {iid}")

    endings = data.get("endings") or []
    if len(endings) < 6:
        errors.append(f"{case_id}: endings 少于 6")
    ending_ids = [e.get("ending_id") for e in endings]
    if len(set(ending_ids)) != len(ending_ids):
        errors.append(f"{case_id}: endings 有重复 ending_id")
    for e in endings:
        cond = e.get("condition") or {}
        extra = set(cond) - COND_KEYS
        if extra:
            errors.append(f"{case_id}/{e.get('ending_id')}: condition 含未知键 {sorted(extra)}")
        if not e.get("summary"):
            errors.append(f"{case_id}/{e.get('ending_id')}: 缺少 summary")

    for n in data.get("coach_notes") or []:
        if n.get("issue_id") not in issue_ids:
            errors.append(f"{case_id}: coach_notes 未知 issue {n.get('issue_id')}")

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
        cid = entry.get("case_id")
        errs = check_case(cid, args.strict)
        all_errors.extend(errs)
        status = "OK" if not errs else f"{len(errs)} issues"
        print(f"{cid:24s} {status}")
        for e in errs:
            print(f"  - {e}")

    print()
    print(f"cases={len(cases)} errors={len(all_errors)} strict={args.strict}")
    return 1 if all_errors else 0


if __name__ == "__main__":
    sys.exit(main())

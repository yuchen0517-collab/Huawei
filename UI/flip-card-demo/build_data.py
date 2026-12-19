# -*- coding: utf-8 -*-
"""从 cases/<case_id>/case.json 生成角色卡数据 data.js（对齐 parties[].public / .private）。

用法：
  python build_data.py                      # 默认六方会谈
  python build_data.py <case_json路径>      # 指定正式案例包
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]  # 工作区根目录（cases/ 所在层）
CASE_ID = "sixparty-2005"
SRC = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ROOT / "cases" / CASE_ID / "case.json"
case = json.loads(SRC.read_text(encoding="utf-8"))

issues = {i["issue_id"]: i for i in case["issues"]}
sources = {s["source_id"]: s for s in case["sources"]}
seats = {s["party_id"]: s["label"] for s in case["meta"].get("seats", [])}


def issue_name(iid):
    return issues.get(iid, {}).get("name", iid)


def option_label(iid, oid):
    issue = issues.get(iid, {})
    for o in issue.get("options", []):
        if o["option_id"] == oid:
            return o["label"]
    return str(oid)


def target_label(goal):
    iid, t = goal["issue_id"], goal["target"]
    if isinstance(t, str) and t.startswith("O"):
        return option_label(iid, t)
    unit = issues.get(iid, {}).get("unit", "")
    return f"{t}{unit}"


def quote_view(q):
    s = sources.get(q.get("source_id"), {})
    cite = s.get("name", "")
    if s.get("published_at"):
        cite += f" · {s['published_at']}"
    return {"text": q["text"], "cite": cite}


def party_card(p):
    pub, pri = p["public"], p["private"]
    seat = seats.get(p["party_id"]) or p["name"]  # 席位标签优先取 meta.seats（含“主席国”等）
    return {
        "party_id": p["party_id"],
        "seat": seat,
        "short": p["name"].split("（")[0],
        "role_label": p.get("role_label", ""),
        "public": {
            "institution": pub["institution"],
            "position": pub["position"],
            "position_highlights": pub.get("position_highlights", []),
            "style": pub["style"],
            "public_constraints": pub["public_constraints"],
            "key_quotes": [quote_view(q) for q in pub.get("key_quotes", [])],
        },
        "private": {
            "goals": [
                {
                    "issue": issue_name(g["issue_id"]),
                    "target": target_label(g),
                    "weight": round(g["weight"] * 100),
                }
                for g in pri.get("goals", [])
            ],
            "redlines": [
                {
                    "issue": issue_name(r["issue_id"]),
                    "reason": r["reason"],
                    "hard": bool(r.get("hard")),
                }
                for r in pri.get("redlines", [])
            ],
            "batna": pri.get("batna", {}),
            "hidden_task": pri.get("hidden_task", ""),
            "priority_ranking": [issue_name(i) for i in pri.get("priority_ranking", [])],
            "win_condition": pri.get("win_condition", ""),
        },
    }


out = {
    "case": {
        "case_id": case["meta"]["case_id"],
        "title": case["meta"]["title"],
        "case_type_label": case["meta"]["case_type_label"],
        "decision_point": case["meta"]["decision_point"],
        "max_rounds": case["meta"]["max_rounds"],
    },
    "parties": [party_card(p) for p in case["parties"]],
}

js = "window.CASE_DATA = " + json.dumps(out, ensure_ascii=False, indent=2) + ";\n"
case_id = out["case"]["case_id"]
out_names = [f"data.{case_id}.js"]
# 无 ?case= 参数时默认读 data.js（六方会谈），保持旧入口可用。
if case_id == CASE_ID:
    out_names.append("data.js")
for name in out_names:
    (Path(__file__).parent / name).write_text(js, encoding="utf-8")
    print(f"{name} written: {len(out['parties'])} parties, case={case_id}")

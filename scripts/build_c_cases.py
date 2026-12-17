#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""把 C 组的 6 个正式选题卡接入案例库。

数据来源：
- cases/C/选题卡_*.md（议题、席位、来源、事实、事件）
- cases/C/position_highlights.json（公开立场高亮）
- cases/C/illustrations/<case_id>/（事件插画）

运行：
    python scripts/build_c_cases.py
"""

from __future__ import annotations

import json
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CASES_DIR = ROOT / "cases"
C_DIR = CASES_DIR / "C"

sys.path.insert(0, str(ROOT / "scripts"))
import gen_briefing  # noqa: E402
from build_d_cases import (  # noqa: E402
    A,
    CN,
    E,
    G,
    P,
    Q,
    R,
    _cells,
    _parse_issue_ids,
    standard_endings,
)


CARD_FILES = {
    "ru-ua-gas-transit-2019": "选题卡_ru-ua-gas-transit-2019.md",
    "us-iran-algiers-1981": "选题卡_us-iran-algiers-1981.md",
    "us-ussr-recognition-1933": "选题卡_us-ussr-recognition-1933.md",
    "un-budget-2021": "选题卡_un-budget-2021.md",
    "un-scale-1972": "选题卡_un-scale-1972.md",
    "un-scale-1957": "选题卡_un-scale-1957.md",
}

CASE_ORDER = [
    "ru-ua-gas-transit-2019",
    "us-iran-algiers-1981",
    "us-ussr-recognition-1933",
    "un-budget-2021",
    "un-scale-1972",
    "un-scale-1957",
]

NUMERIC_STEPS = {
    ("ru-ua-gas-transit-2019", "I2"): 5,
    ("ru-ua-gas-transit-2019", "I4"): 0.1,
    ("us-iran-algiers-1981", "I2"): 0.1,
    ("us-ussr-recognition-1933", "I2"): 25,
    ("un-budget-2021", "I1"): 0.01,
    ("un-budget-2021", "I2"): 0.5,
    ("un-scale-1972", "I1"): 0.01,
    ("un-scale-1972", "I2"): 0.01,
    ("un-scale-1957", "I1"): 0.01,
}

NUMERIC_UNITS = {
    ("ru-ua-gas-transit-2019", "I2"): "bcm/年",
    ("ru-ua-gas-transit-2019", "I4"): "十亿美元",
    ("us-iran-algiers-1981", "I2"): "十亿美元",
    ("us-ussr-recognition-1933", "I2"): "百万美元",
    ("un-budget-2021", "I1"): "十亿美元",
    ("un-budget-2021", "I2"): "%",
    ("un-scale-1972", "I1"): "%",
    ("un-scale-1972", "I2"): "%",
    ("un-scale-1957", "I1"): "%",
}


def _c_number(text):
    value = float(str(text).replace("%", "").strip())
    return int(value) if value.is_integer() else value


def _c_initial_number(text):
    match = re.match(r"^\s*(-?\d+(?:\.\d+)?)", str(text).replace("%", ""))
    if not match:
        raise ValueError(f"无法解析数值 initial：{text!r}")
    return _c_number(match.group(1))


def _parse_effects(text, party_ids):
    """把选题卡的 effect_suggestion 解析成 events[].effects。

    支持「全体」「其余」以及 `ua, ru: trust +1` 这种写法。
    """
    segments = [item.strip() for item in re.split(r"[；;]", text or "") if item.strip()]
    parsed = []
    mentioned = set()
    for segment in segments:
        match = re.match(r"^(.*?)[:：](.*)$", segment)
        if not match:
            raise ValueError(f"无法解析事件影响：{segment!r}")
        head, body = match.group(1).strip(), match.group(2).strip()
        if head not in ("全体", "其余"):
            for item in re.split(r"[,\s、]+", head):
                if item:
                    mentioned.add(item)
        parsed.append((head, body))

    effects = {}
    for head, body in parsed:
        if head == "全体":
            targets = list(party_ids)
        elif head == "其余":
            targets = [party for party in party_ids if party not in mentioned]
        else:
            targets = [item for item in re.split(r"[,\s、]+", head) if item]
        for target in targets:
            if target not in party_ids:
                raise ValueError(f"事件影响引用未知席位：{target!r}")
            for dim, delta in re.findall(r"(interest|image|trust)\s*([+-]\d+)", body):
                effects.setdefault(target, {})[dim] = effects.setdefault(target, {}).get(dim, 0) + int(delta)
    return effects


def _c_parse_options(cell):
    chunks = [item.strip() for item in re.split(r"[；;]", cell.strip()) if item.strip()]
    if len(chunks) == 1 and " / " in chunks[0]:
        chunks = [item.strip() for item in chunks[0].split(" / ") if item.strip()]
    options = []
    for index, chunk in enumerate(chunks):
        match = re.match(r"(O\d+)\s*(.*)", chunk)
        if not match:
            raise ValueError(f"无法解析选项：{chunk!r}")
        options.append(
            {
                "option_id": match.group(1),
                "label": match.group(2).strip(),
                "order": index + 1,
            }
        )
    return options


def parse_card(case_id):
    text = (C_DIR / CARD_FILES[case_id]).read_text(encoding="utf-8")
    lines = text.splitlines()
    seats = []
    issues = []
    sources = []
    raw_facts = []
    raw_events = []

    for line in lines:
        if not line.startswith("|"):
            continue
        cells = _cells(line)
        if len(cells) == 6 and cells[3] in ("是", "否"):
            party_id = cells[0].strip("`").strip()
            if party_id in ("party_id", "---", ""):
                continue
            seats.append(
                {
                    "party_id": party_id,
                    "name": cells[1],
                    "institution": cells[2],
                    "player_selectable": cells[3] == "是",
                }
            )
            continue
        if re.match(r"^\| I\d+ \|", line) and len(cells) == 7:
            issue_id, name, issue_type, options_cell, initial_cell, dispute, _ = cells
            if issue_type.startswith("numeric"):
                bounds = re.match(
                    r"^\s*([+-]?\d+(?:\.\d+)?)\s*%?\s*(?:[–—-]|至|to)\s*\+?(-?\d+(?:\.\d+)?)\s*%?",
                    options_cell,
                )
                if not bounds:
                    raise ValueError(f"{case_id}/{issue_id}: 无法解析数值范围 {options_cell!r}")
                step = NUMERIC_STEPS.get((case_id, issue_id))
                if step is None:
                    raise ValueError(f"{case_id}/{issue_id}: 缺少数值步长")
                issue = {
                    "issue_id": issue_id,
                    "name": name,
                    "type": "numeric",
                    "unit": NUMERIC_UNITS.get((case_id, issue_id), ""),
                    "range": {
                        "min": _c_number(bounds.group(1)),
                        "max": _c_number(bounds.group(2)),
                        "step": step,
                    },
                    "initial": _c_initial_number(initial_cell),
                    "description": dispute.replace("**", ""),
                }
            else:
                options = _c_parse_options(options_cell)
                initial = re.search(r"O\d+", initial_cell)
                if not initial:
                    raise ValueError(f"{case_id}/{issue_id}: 无法解析 initial {initial_cell!r}")
                issue = {
                    "issue_id": issue_id,
                    "name": name,
                    "type": "enumerated",
                    "unit": "",
                    "options": options,
                    "initial": initial.group(0),
                    "description": dispute.replace("**", ""),
                }
            issues.append(issue)
            continue
        if re.match(r"^\| S\d+ \|", line) and len(cells) == 9:
            url = cells[5].strip().strip("<>")
            source = {
                "source_id": cells[0],
                "name": cells[1],
                "issuer": cells[2] or "",
                "doc_no": "" if cells[3] in ("—", "-") else cells[3],
                "url": url,
                "published_at": "" if cells[4] in ("—", "-") else cells[4],
                "confidence": cells[8],
                "quote": cells[6],
                "locator": cells[7],
                "status": "verified",
            }
            sources.append(source)
            continue
        if re.match(r"^\| F\d+ \|", line) and len(cells) >= 5:
            source_match = re.search(r"S\d+", cells[2])
            if not source_match:
                raise ValueError(f"{case_id}/{cells[0]}: 无法解析来源 {cells[2]!r}")
            raw_facts.append(
                {
                    "fact_id": cells[0],
                    "text": cells[1],
                    "type": "事实",
                    "source_id": source_match.group(0),
                    "quote": cells[3],
                    "applies_text": cells[-1],
                    "usable_by": "all",
                }
            )
            continue
        if re.match(r"^\| EV-\d+ \|", line) and len(cells) == 11:
            actor_text = cells[3].strip()
            if actor_text in ("全", "全案"):
                actors = [seat["party_id"] for seat in seats]
            elif actor_text in ("—", "-"):
                actors = []
            else:
                actors = [item for item in re.split(r"[,\s、]+", actor_text) if item]
            source_match = re.search(r"S\d+", cells[5])
            if not source_match:
                raise ValueError(f"{case_id}/{cells[0]}: 无法解析来源 {cells[5]!r}")
            raw_events.append(
                {
                    "event_id": cells[0],
                    "title": cells[1],
                    "date": cells[2],
                    "actors": actors,
                    "issue_text": cells[4],
                    "source_id": source_match.group(0),
                    "effects_text": cells[7],
                    "text": cells[6],
                    "flavor": cells[10],
                    "art": f"assets/events/{Path(cells[9]).name}",
                }
            )

    if not seats:
        raise ValueError(f"{case_id}: 未解析到席位")
    if not issues:
        raise ValueError(f"{case_id}: 未解析到议题")
    if not sources:
        raise ValueError(f"{case_id}: 未解析到来源")
    if not raw_events:
        raise ValueError(f"{case_id}: 未解析到事件")

    party_ids = [seat["party_id"] for seat in seats]
    issue_ids = [issue["issue_id"] for issue in issues]
    facts = []
    for fact in raw_facts:
        facts.append(
            {
                "fact_id": fact["fact_id"],
                "text": fact["text"],
                "type": fact["type"],
                "source_id": fact["source_id"],
                "quote": fact["quote"],
                "applies_to": _parse_issue_ids(fact["applies_text"], issue_ids),
                "usable_by": fact["usable_by"],
            }
        )
    events = []
    for event in raw_events:
        events.append(
            {
                "event_id": event["event_id"],
                "title": event["title"],
                "date": event["date"],
                "actors": event["actors"],
                "issue_ids": _parse_issue_ids(event["issue_text"], issue_ids),
                "source_id": event["source_id"],
                "effects": _parse_effects(event["effects_text"], party_ids),
                "text": event["text"],
                "flavor": event["flavor"],
                "art": event["art"],
            }
        )
    return {
        "seats": seats,
        "issues": issues,
        "sources": sources,
        "facts": facts,
        "events": events,
    }


def render_sources_md(case):
    meta = case["meta"]
    lines = [
        f"# {meta['title']} · 来源清单",
        "",
        f"> 类型：{meta.get('case_type_label', '')}｜时间：{meta['timeframe']}｜决策点：{meta['decision_point']}",
        f"> 来源共 {len(case['sources'])} 条；以 case.json 为准。A=官方一手文件/记录，B=权威二手文献。",
        "",
        "| 编号 | 资料名称 | 时间 | 发布方 | 文号 | URL | 置信 | 原文摘录 |",
        "|---|---|---|---|---|---|---|---|",
    ]
    for source in case["sources"]:
        quote = str(source.get("quote", "")).replace("\n", " ").replace("|", "｜")
        lines.append(
            f"| {source['source_id']} | {source['name']} | {source.get('published_at', '')} | "
            f"{source.get('issuer', '')} | {source.get('doc_no', '')} | {source['url']} | "
            f"{source.get('confidence', '')} | {quote} |"
        )
    lines += [
        "",
        "## 使用说明",
        "",
        "- 每条来源都带 `source_id`、URL 与原文摘录；`case.json` 的 `facts[].source_id` 与 `events[].source_id` 均引用这些编号。",
        "- `meta.briefing_source_ids` 只选 3–5 条作为简报材料卡；其余来源仍在 `sources.md` / `case.json` 中。",
        "- 本文件由 `scripts/build_c_cases.py` 从 `case.json` 生成；改动请先改 `case.json` 再重跑脚本。",
        "",
    ]
    return "\n".join(lines)


def build_case(case_id, spec):
    parsed = parse_card(case_id)
    highlight_data = json.loads(
        (C_DIR / "position_highlights.json").read_text(encoding="utf-8")
    )
    highlights = highlight_data["cases"][case_id]["parties"]

    events = sorted(parsed["events"], key=lambda item: item["date"])
    issues = sorted(parsed["issues"], key=lambda item: int(item["issue_id"][1:]))
    sources = parsed["sources"]
    seats = parsed["seats"]
    meta_seats = [
        {
            "party_id": seat["party_id"],
            "label": spec["seat_labels"].get(seat["party_id"], seat["name"]),
            "player_selectable": seat["player_selectable"],
        }
        for seat in seats
    ]
    seat_by_id = {seat["party_id"]: seat for seat in seats}
    if set(seat_by_id) != set(highlights):
        raise ValueError(f"{case_id}: 席位与高亮数据不一致")
    issue_ids = [issue["issue_id"] for issue in issues]

    parties = []
    for seat in seats:
        seat_id = seat["party_id"]
        extra = spec["parties"][seat_id]
        goals = extra["goals"]
        if {goal["issue_id"] for goal in goals} != set(issue_ids):
            raise ValueError(f"{case_id}/{seat_id}: goals 未覆盖全部议题")
        if abs(sum(goal["weight"] for goal in goals) - 1.0) > 0.001:
            raise ValueError(f"{case_id}/{seat_id}: goals 权重之和不为 1")
        parties.append(
            {
                "party_id": seat_id,
                "name": seat["name"],
                "role_label": spec["role_labels"].get(seat_id, "代表"),
                "public": {
                    "institution": seat["institution"],
                    "position": highlights[seat_id]["position"],
                    "position_highlights": highlights[seat_id]["position_highlights"],
                    "style": extra["style"],
                    "public_constraints": extra["constraints"],
                    "key_quotes": extra["quotes"],
                },
                "private": {
                    "goals": goals,
                    "redlines": extra["redlines"],
                    "batna": extra["batna"],
                    "hidden_task": extra["hidden_task"],
                    "priority_ranking": extra["priority_ranking"],
                    "win_condition": extra["win_condition"],
                },
            }
        )

    timeline = spec["timeline"]
    max_rounds = len(timeline) + len(events)
    meta = {
        "case_id": case_id,
        "title": spec["title"],
        "type": "historical",
        "case_type_label": spec["case_type_label"],
        "timeframe": spec["timeframe"],
        "decision_point": spec["decision_point"],
        "max_rounds": max_rounds,
        "relationships_initial": spec["relationships_initial"],
        "seats": meta_seats,
        "vote_rule": spec["vote_rule"],
        "decision_nodes": spec["decision_nodes"],
        "briefing_source_ids": spec["briefing_source_ids"],
        "historical": spec["historical"],
    }
    return {
        "meta": meta,
        "background": spec["background"],
        "assumptions": spec["assumptions"],
        "parties": parties,
        "issues": issues,
        "sources": sources,
        "facts": parsed["facts"],
        "timeline": timeline,
        "events": events,
        "endings": spec["endings"],
        "coach_notes": spec["coach_notes"],
    }


def copy_assets(case_id, events):
    target = CASES_DIR / case_id / "assets" / "events"
    target.mkdir(parents=True, exist_ok=True)
    source_dir = C_DIR / "illustrations" / case_id
    for event in events:
        filename = Path(event["art"]).name
        source = source_dir / filename
        if not source.exists():
            raise FileNotFoundError(f"{case_id}: 缺少插画 {source}")
        shutil.copy2(source, target / filename)


def update_index(cases):
    path = CASES_DIR / "index.json"
    index = json.loads(path.read_text(encoding="utf-8-sig"))
    existing = [
        entry for entry in index["cases"]
        if entry.get("case_id") not in cases
    ]
    next_order = max((int(entry.get("order", 0)) for entry in existing), default=0) + 1
    new_entries = []
    for case_id in CASE_ORDER:
        data = cases[case_id]
        meta = data["meta"]
        new_entries.append(
            {
                "case_id": case_id,
                "title": meta["title"],
                "type": meta["type"],
                "case_type_label": meta["case_type_label"],
                "timeframe": meta["timeframe"],
                "decision_point": meta["decision_point"],
                "seats": meta["seats"],
                "vote_rule": meta["vote_rule"],
                "source_count": len(data["sources"]),
                "ending_count": len(data["endings"]),
                "event_count": len(data["events"]),
                "issue_count": len(data["issues"]),
                "summary": CASE_SPECS[case_id]["summary"],
                "order": next_order,
            }
        )
        next_order += 1
    index["cases"] = sorted(
        existing + new_entries,
        key=lambda entry: entry.get("order", 10**6),
    )
    index["updated_at"] = "2026-12-17"
    path.write_text(
        json.dumps(index, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


def main():
    cases = {}
    for case_id in CASE_ORDER:
        case = build_case(case_id, CASE_SPECS[case_id])
        out = CASES_DIR / case_id
        out.mkdir(parents=True, exist_ok=True)
        cases[case_id] = case
        (out / "case.json").write_text(
            json.dumps(case, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
        (out / "sources.md").write_text(
            render_sources_md(case), encoding="utf-8", newline="\n"
        )
        (out / "briefing.md").write_text(
            gen_briefing.render(case), encoding="utf-8", newline="\n"
        )
        copy_assets(case_id, case["events"])
        print(
            f"wrote {case_id}: {len(case['sources'])} sources, "
            f"{len(case['facts'])} facts, {len(case['events'])} events, "
            f"{len(case['endings'])} endings, max_rounds={case['meta']['max_rounds']}"
        )
    update_index(cases)
    print(f"updated {CASES_DIR / 'index.json'}")


CASE_SPECS = {}


# ---------------------------------------------------------------------------
# 1. 俄乌天然气过境协议
# ---------------------------------------------------------------------------
CASE_SPECS["ru-ua-gas-transit-2019"] = {
    "title": "2019·俄乌天然气过境协议：仲裁和解、五年过境与保证量",
    "case_type_label": "史料局·双边",
    "timeframe": "2019-12-19 至 2020-01-01",
    "decision_point": "2019-12-30 Naftogaz/GTSOU—Gazprom 三份文件签署（此前 12-20 Protocol）",
    "summary": "乌克兰要执行 29.18 亿美元仲裁裁决、保住五年过境收入且不买俄气；俄罗斯要一揽子解决 122 亿美元索赔、锁定长期过境并避免新索赔。",
    "seat_labels": {
        "ua": "乌克兰（Naftogaz/GTSOU）",
        "ru": "俄罗斯（Gazprom/能源部）",
    },
    "role_labels": {"ua": "乌克兰（Naftogaz/GTSOU）", "ru": "俄罗斯（Gazprom/能源部）"},
    "vote_rule": {"mode": "unanimity", "threshold": 1, "veto": []},
    "decision_nodes": [
        {"round": 3, "label": "先谈仲裁和解还是先谈过境合同", "options": ["先和解", "先过境", "同步"]},
        {"round": 5, "label": "长期最低保证量", "options": ["65/40 bcm", "40 bcm 单一", "不设保证量"]},
        {"round": 7, "label": "是否纳入直接供气合同", "options": ["只过境", "附供应合同", "短期供应"]},
    ],
    "briefing_source_ids": ["S01", "S02", "S04", "S06"],
    "relationships_initial": {
        "ua": {"ru": 20},
        "ru": {"ua": 15},
    },
    "background": "2019 年 12 月，俄罗斯经乌克兰向欧洲输气的 2009 年合同将于年底到期。Naftogaz 与 Gazprom 在斯德哥尔摩仲裁中就 29.18 亿美元判决、122 亿美元及 13.3 亿立方米索赔对峙；欧盟委员会促成柏林—明斯克三方会谈。12 月 20 日签署 Protocol 后，Gazprom 于 12 月 27 日支付仲裁款，12 月 30 日 Naftogaz/GTSOU 与 Gazprom 签署互联、五年过境与和解三份文件，自 2020-01-01 生效。本轮为 12-30 签署前的封闭磋商；欧盟是促成方而非合同当事方，故本局为 ua—ru 两席双边。",
    "assumptions": [
        A(
            "A1",
            "欧盟委员会是促成/见证方而非 2019-12-30 合同当事方；本局为 ua—ru 两席双边。",
            "选题卡按合同项下权利义务归属 Naftogaz/GTSOU 与 Gazprom 处理，不把欧盟设成第三席。",
            ["I1", "I2", "I3", "I4", "I5"],
        ),
        A(
            "A2",
            "I2 用单一数值表示长期最低保证量：历史回放取 2021–2024 年 40 bcm/年，2020 年 65 bcm 写入事件与结局。",
            "引擎数值条款只能取一个数；65/40 的年度差异保留在文本与来源中。",
            ["I2"],
        ),
        A(
            "A3",
            "I4 为五年最低过境收入（十亿美元）；历史回放取 7.1，对应 Naftogaz 公告“超过 71 亿美元”。",
            "选题卡给出上限 7.5，历史值按 Naftogaz 公告折为 7.1。",
            ["I4"],
        ),
        A(
            "A4",
            "各方目标权重、红线、BATNA 与初始信任为教学设定；克里米亚资产等其他索赔不在本局。",
            "公开来源没有公布谈判授权与内部权重；本局只保证方向与相对排序符合选题卡。",
            ["I1", "I2", "I3", "I4", "I5"],
        ),
    ],
    "timeline": [
        {"date": "2019-12-20", "event": "柏林/明斯克三方会谈签署过境 Protocol", "source_id": "S01"},
        {"date": "2019-12-27", "event": "Gazprom 按斯德哥尔摩仲裁裁决支付 29.18 亿美元", "source_id": "S02"},
        {"date": "2019-12-30", "event": "Naftogaz/GTSOU 与 Gazprom 签署互联、五年过境与和解文件", "source_id": "S02"},
        {"date": "2020-01-01", "event": "新过境合同生效", "source_id": "S02"},
    ],
    "historical": {
        "ending_id": "E01",
        "terminal_type": "FULL_AGREEMENT",
        "clause_values": {
            "过境合同期限": "O3",
            "最低保证过境量": 40,
            "仲裁与索赔和解": "O2",
            "五年过境最低收入": 7.1,
            "直接供气合同": "O1",
        },
        "passed_clauses": [
            "过境合同期限",
            "最低保证过境量",
            "仲裁与索赔和解",
            "五年过境最低收入",
            "直接供气合同",
        ],
        "signatories": ["ua", "ru"],
    },
    "parties": {
        "ua": P(
            "以仲裁判决与五年过境收入为锚，先拿到钱，再锁长期合同",
            [
                "必须执行斯德哥尔摩仲裁裁决",
                "不接受恢复直接购气",
                "2021–2024 年至少 40 bcm/年过境量",
                "需要 2020-01-01 前生效以避免断气",
            ],
            [
                ("S02", "USD 2.918 billion compensation ... received ... on 27 December 2019"),
                ("S02", "65 bcm/year for 2020 and 40 bcm/year for 2021-2024"),
            ],
            [
                ("I1", "O3", 0.15),
                ("I2", 65, 0.25, "higher_better"),
                ("I3", "O2", 0.25),
                ("I4", 7.1, 0.20, "higher_better"),
                ("I5", "O1", 0.15),
            ],
            [
                ("I1", "in", ["O2", "O3"], True, "不接受 2019-12-31 到期不续约（O1）"),
                ("I2", "min", 40, True, "2021–2024 年至少 40 bcm/年，2020 年 65 bcm"),
                ("I3", "in", ["O2", "O3"], True, "不能放弃判决款；O2/O3 均含支付 29.18 亿美元"),
                ("I4", "min", 7.0, True, "五年保证收入不能低于约 70 亿美元"),
                ("I5", "in", ["O1", "O3"], True, "不接受五年直接供应合同（O2）"),
            ],
            45,
            "维持悬案索赔并依靠欧洲临时互联安排；2020-01-01 后过境量存在中断风险。",
            "乌克兰已获仲裁裁决，但国内财政与欧洲冬季供应都需要新合同落地。",
            "确保 29.18 亿美元先到账，拿到五年合同与 40 bcm/年保证量，并维持不直接购气。",
            ["I3", "I2", "I1", "I4", "I5"],
            "I3 为 O2、I2 ≥ 40、I4 ≥ 7.0、I5 为 O1。",
        ),
        "ru": P(
            "以一揽子和解换五年过境，把钱付了但把索赔风险封口",
            [
                "必须终局解决 Naftogaz 全部未决索赔",
                "希望锁定 2020 年以后过境通道",
                "不接受新的价格或索赔风险",
                "需要文件在 2020-01-01 前生效",
            ],
            [
                ("S02", "signed a set of agreements to ensure Russian gas transit over the next five years"),
                ("S05", "documents ... provide for the transit ... after December 31, 2019"),
            ],
            [
                ("I1", "O3", 0.20),
                ("I2", 40, 0.15, "lower_better"),
                ("I3", "O2", 0.30),
                ("I4", 7.0, 0.15, "lower_better"),
                ("I5", "O1", 0.20),
            ],
            [
                ("I1", "in", ["O2", "O3"], True, "必须锁定 2020 年以后过境通道"),
                ("I2", "min", 40, True, "ship-or-pay 最低量不得低于 40 bcm/年"),
                ("I3", "in", ["O2"], True, "必须一揽子和解并互撤索赔（O2）"),
                ("I5", "in", ["O1", "O2"], False, "不排斥未来供应合同，但不接受短期供应 O3"),
            ],
            40,
            "继续以现有通道输气至 2019 年底，面对 122 亿美元索赔与资产冻结；2020 年起过境存在中断风险。",
            "Gazprom 已支付判决款，但只解决判决不等于解决全部未决索赔。",
            "支付 29.18 亿美元并互撤索赔，换得五年过境与 40 bcm/年保证量，且不承担新供应义务。",
            ["I3", "I1", "I2", "I5", "I4"],
            "I3 为 O2、I1 为 O3、I2 ≥ 40、I5 为 O1。",
        ),
    },
    "endings": [
        E(
            "E01",
            "五年过境协议与仲裁和解",
            "full",
            ["FULL_AGREEMENT"],
            {
                "I1": {"op": "in", "value": ["O3"]},
                "I2": {"op": ">=", "value": 40},
                "I3": {"op": "in", "value": ["O2"]},
                "I4": {"op": ">=", "value": 7.0},
                "I5": {"op": "in", "value": ["O1"]},
            },
            2,
            "Naftogaz/GTSOU 与 Gazprom 签署五年过境与和解一揽子，2020-01-01 生效。",
            "2019-12-30 的三份文件把 29.18 亿美元仲裁款、互撤全部未决索赔与五年过境合同绑在一起：2020 年保证过境 65 bcm，2021–2024 年各 40 bcm，五年保证收入超过 71 亿美元；本套协议不含直接供气合同。",
            "仲裁和解、五年合同与 40 bcm/年同时落定",
        ),
        E(
            "E02",
            "一年过渡与仲裁和解",
            "partial",
            ["PARTIAL_AGREEMENT"],
            {
                "I1": {"op": "in", "value": ["O2"]},
                "I3": {"op": "in", "value": ["O2"]},
                "I4": {"op": ">=", "value": 6.5},
            },
            2,
            "双方先以一年过渡合同维持过境，五年长期安排留待后续。",
            "仲裁和解落地，但过境只签一年，欧洲与乌克兰都没有拿到五年收入的确定性；2020 年底仍需重新谈续约与保证量。",
            "先和解、先保供，长期合同后置",
        ),
        E(
            "E03",
            "只结仲裁、不签长期合同",
            "partial",
            ["PARTIAL_AGREEMENT"],
            {
                "I3": {"op": "in", "value": ["O2"]},
                "I1": {"op": "in", "value": ["O1"]},
            },
            2,
            "29.18 亿美元支付与互撤索赔先落地，2020 年过境合同未续。",
            "双方只完成了仲裁和解与撤诉，长期过境合同没有签成。2020-01-01 之后乌克兰通道能否继续输气取决于临时技术安排，欧盟的供应安全压力上升。",
            "钱到账、合同没签",
        ),
        *standard_endings(
            signatories_min=2,
            deadlock_title="过境协议谈判僵局",
            deadlock_summary="仲裁和解、合同期限与保证量互不相让，谈判陷入僵局。",
            deadlock_epilogue="乌克兰坚持 29.18 亿美元到账与五年合同，俄罗斯要求一揽子和解并锁定长期通道；双方都不愿先让，2020-01-01 前未能签署一揽子文件。",
            collapse_title="过境中断",
            collapse_summary="谈判破裂，2019-12-31 合同到期后过境未能续约。",
            collapse_epilogue="一方退出签署程序，2009 年过境合同到期后没有替代安排。乌克兰通道的输气在欧洲冬季面临中断，双方互相指责并把问题推给欧盟。",
            timeout_title="年底期限耗尽",
            timeout_summary="谈判拖到决策点，三份文件未能按时签署。",
            timeout_epilogue="12 月 30 日的签署窗口被耗尽，只有 Protocol 的框架留下。2020-01-01 新合同没有生效，过境安排回到临时状态。",
        ),
    ],
    "coach_notes": [
        CN(
            "I1",
            "合同期限是乌克兰要的改革窗口与俄罗斯要的通道锁定之间的正面冲突；O3 五年是历史落点，O2 一年是折中。",
            "只谈价格或保证量却不碰合同期限，俄罗斯会担心 2020 年后通道随时中断。",
            "把 I2=40 bcm 与 I4=7.0 同 I1=O3 打包，明确五年收入的确定性。",
            "若俄方拒绝五年，就退到 I1=O2（一年过渡）换取 I3=O2 的和解先落地。",
            "俄方一边要五年一边拒绝任何最低保证量，说明它只想锁通道、不想承担 ship-or-pay。",
        ),
        CN(
            "I2",
            "保证量既是乌克兰的过境收入基础，也是俄罗斯的 ship-or-pay 承诺；2020 年 65 bcm、之后 40 bcm 是历史值。",
            "把 2020 年的 65 bcm 当成五年固定量，会超出后续年度的实际管道合同安排。",
            "先接受 40 bcm/年的长期底线，再把 2020 年 65 bcm 写入首年执行条款，换取 I3=O2。",
            "若俄方只肯给更低保证量，就用 I4 的最低收入或 I1 的过渡期限作交换。",
            "俄方要求把保证量写成“能力”而非“承诺”，说明它不愿承担照付不议。",
        ),
        CN(
            "I3",
            "29.18 亿美元是已判决款项，互撤 122 亿美元及 13.3 亿立方米索赔是俄方要的终局性；O2 是唯一的一揽子点。",
            "把 29.18 亿美元支付与撤诉拆开，俄罗斯会担心付钱后仍被追索。",
            "用 I3=O2 换 I1=O3 与 I2≥40，并确认支付在签署前完成。",
            "若对方拒绝互撤全部索赔，就退到 I3=O3（只付判决款、保留其他索赔）并接受 I1=O2。",
            "对方只愿付判决款却要求乌克兰放弃全部索赔，说明它在用一笔钱买终局性。",
        ),
        CN(
            "I4",
            "五年最低收入是乌克兰国内最直观的成果；Naftogaz 公告称将超过 71 亿美元，历史回放取 7.1。",
            "把收入写成“预计”而不是“保证”，乌克兰国内会认为合同没有约束力。",
            "用 I4≥7.0 与 I2≥40 相互印证，再在 I1 上给五年期限。",
            "若俄方压低收入，就要求 I1=O3 并把 2020 年过境量写高作为首年补偿。",
            "俄方接受 ship-or-pay 却拒绝任何最低收入表述，说明合同缺少可执行性。",
        ),
        CN(
            "I5",
            "直接供气是乌克兰最敏感的红线：不想恢复从 Gazprom 直接买气；本套历史协议明确不含供应合同。",
            "为了拿低价气而签五年供应合同（O2），会触碰乌克兰国内政治底线。",
            "坚持 I5=O1（仅过境），用互联协议与欧盟认证满足技术供气需要。",
            "若俄方以供应为筹码，就退到 I5=O3（短期供应）并明确不写长期价格公式。",
            "俄方把供应合同与过境合同捆绑，说明它想用能源恢复对乌直接杠杆。",
        ),
    ],
}


# ---------------------------------------------------------------------------
# 2. 美伊《阿尔及尔协议》
# ---------------------------------------------------------------------------
CASE_SPECS["us-iran-algiers-1981"] = {
    "title": "1981·美伊《阿尔及尔协议》：人质、资产与索赔的交换",
    "case_type_label": "史料局·双边",
    "timeframe": "1979-11-04 至 1981-01-20",
    "decision_point": "1981-01-19 阿尔及利亚政府发布两份宣言；1981-01-20 52 名美国人质离境",
    "summary": "伊朗要美国解冻资产、不干涉内政、撤销制裁与 ICJ 诉讼；美国要 52 名人质安全离境、把对伊索赔转入有约束力的仲裁。",
    "seat_labels": {
        "us": "美国（国务院/财政部）",
        "ir": "伊朗（伊斯兰共和国政府/议会）",
    },
    "role_labels": {"us": "美国（国务院/财政部）", "ir": "伊朗（政府/议会）"},
    "vote_rule": {"mode": "unanimity", "threshold": 1, "veto": []},
    "decision_nodes": [
        {"round": 3, "label": "先谈人质还是先谈资产", "options": ["先人质", "先资产", "同步"]},
        {"round": 5, "label": "索赔救济路径", "options": ["仲裁庭", "美国法院", "一揽子和解"]},
        {"round": 7, "label": "制裁与不干涉承诺的绑定", "options": ["书面绑定", "分步", "不绑定"]},
    ],
    "briefing_source_ids": ["S01", "S02", "S03", "S04"],
    "relationships_initial": {
        "us": {"ir": 10},
        "ir": {"us": 10},
    },
    "background": "1979 年 11 月 4 日美国驻德黑兰使馆 52 名人员被扣押，11 月 14 日美国冻结伊朗资产。1980 年 11 月 2 日伊朗伊斯兰议会提出“美国不干涉、归还资产、撤销制裁与索赔、归还前国王家族资产”四点，此后成为谈判前提。阿尔及利亚居中斡旋，1981 年 1 月 19 日发布《总宣言》与《索赔解决宣言》，美伊以“相互依存的承诺”接受；美国同日发布第 12276 号行政令，1 月 20 日 52 人离境。阿尔及利亚是宣言作出方与托管安排中心，但承诺由美伊两国作出，故本局为 us—ir 两席双边。",
    "assumptions": [
        A(
            "A1",
            "阿尔及利亚是斡旋方与托管中心，不是本局签署方；本局为 us—ir 两席双边。",
            "宣言前言明确“the following interdependent commitments have been made by the two governments”。",
            ["I1", "I2", "I3", "I4"],
        ),
        A(
            "A2",
            "I2 的 8.9 十亿美元取证券 79.55 亿美元与黄金约 9.397 亿美元之和的近似值。",
            "引擎数值条款步长 0.1，历史回放按 8.9 收口。",
            ["I2"],
        ),
        A(
            "A3",
            "I3 的 O1 同时包含美伊索赔法庭与 10 亿美元安全账户；O3 表示不设仲裁的一揽子和解。",
            "选题卡把仲裁庭与安全账户合成一个议题。",
            ["I3"],
        ),
        A(
            "A4",
            "各方目标权重、红线、BATNA 与初始信任为教学设定；前国王家族资产不单列为 I5。",
            "公开来源没有公布谈判授权与内部权重；前国王资产在历史协议中未作为独立条款。",
            ["I1", "I2", "I3", "I4"],
        ),
        A(
            "A5",
            "历史回放按“人质全部离境、资产托管、索赔转仲裁、撤销制裁”收口；执行由美国行政令与阿尔及利亚认证落地。",
            "《阿尔及尔协议》是执行中的真实文本，游戏按宣言主干条款模拟。",
            ["I1", "I2", "I3", "I4"],
        ),
    ],
    "timeline": [
        {"date": "1979-11-04", "event": "美国驻德黑兰使馆 52 名人员被扣押", "source_id": "S01"},
        {"date": "1979-11-14", "event": "美国冻结伊朗资产", "source_id": "S01"},
        {"date": "1980-11-02", "event": "伊朗议会通过“四点”决议", "source_id": "S01"},
        {"date": "1981-01-19", "event": "阿尔及利亚发布两份宣言与美伊 undertakings", "source_id": "S01"},
        {"date": "1981-01-20", "event": "52 名人质安全离境", "source_id": "S03"},
    ],
    "historical": {
        "ending_id": "E01",
        "terminal_type": "FULL_AGREEMENT",
        "clause_values": {
            "52名人质释放": "O1",
            "伊朗资产解冻/托管": 8.9,
            "索赔仲裁与安全账户": "O1",
            "制裁与不干涉": "O1",
        },
        "passed_clauses": [
            "52名人质释放",
            "伊朗资产解冻/托管",
            "索赔仲裁与安全账户",
            "制裁与不干涉",
        ],
        "signatories": ["us", "ir"],
    },
    "parties": {
        "us": P(
            "以 52 人全部离境为闸门，用托管与仲裁换可核查的执行",
            [
                "公共立场是不支付赎金",
                "人质未离境前不能转移托管资产",
                "必须终止美国法院的扣押与诉讼",
                "必须把索赔转入有约束力的仲裁",
            ],
            [
                ("S01", "in the event that ... the 52 U.S. nationals have safely departed"),
                ("S01", "the following interdependent commitments have been made by the two governments"),
            ],
            [
                ("I1", "O1", 0.35),
                ("I2", 0, 0.15, "lower_better"),
                ("I3", "O1", 0.30),
                ("I4", "O1", 0.20),
            ],
            [
                ("I1", "in", ["O1", "O2"], True, "52 人全部离境是协议生效前提"),
                ("I3", "in", ["O1"], True, "必须设索赔法庭与安全账户，结束美国法院诉讼"),
                ("I4", "in", ["O1"], True, "必须撤销 1979-11-04 以来的贸易制裁"),
            ],
            40,
            "继续冻结伊朗资产并通过 ICJ 与美国法院施压；52 人仍被扣押，盟友压力上升。",
            "美国掌握资产冻结与金融渠道，但人质问题需要伊朗配合。",
            "确保 52 人全部安全离境，资产以托管与认证为条件转移，索赔进入仲裁且不付赎金。",
            ["I1", "I3", "I4", "I2"],
            "I1 为 O1、I3 为 O1、I4 为 O1，I2 ≥ 8.0。",
        ),
        "ir": P(
            "以人质为筹码换全部资产与制裁撤销，同时保住不干涉承诺",
            [
                "1980-11-02 议会“四点”是谈判底线",
                "全部冻结资产须返还",
                "美国须书面承诺不干涉内政",
                "不接受在人质离境前资产被无限期扣押",
            ],
            [
                ("S01", "the four points stated in the resolution of November 2, 1980"),
                ("S01", "revoke all trade sanctions ... November 4, 1979"),
            ],
            [
                ("I1", "O1", 0.20),
                ("I2", 8.9, 0.35, "higher_better"),
                ("I3", "O1", 0.20),
                ("I4", "O1", 0.25),
            ],
            [
                ("I1", "in", ["O1", "O2"], True, "人质问题必须纳入一揽子，不接受继续扣押（O3）"),
                ("I2", "min", 8.0, True, "冻结资产（证券+黄金）须全部纳入托管并返还"),
                ("I3", "in", ["O1", "O3"], False, "可接受仲裁庭，也可接受不设仲裁的一揽子和解"),
                ("I4", "in", ["O1", "O3"], True, "美国必须撤销制裁并书面不干涉；部分解除是底线"),
            ],
            35,
            "继续扣押人质并依靠国内强硬路线；资产仍被冻结，制裁与 ICJ 诉讼持续。",
            "伊朗掌握人质与国内动员，但资产冻结与制裁正在消耗经济。",
            "以 52 人全部释放换 8.9 十亿美元资产返还、制裁撤销与 ICJ 诉讼撤回，并取得书面不干涉。",
            ["I2", "I4", "I1", "I3"],
            "I1 为 O1、I2 ≥ 8.5、I4 为 O1。",
        ),
    },
    "endings": [
        E(
            "E01",
            "《阿尔及尔协议》一揽子",
            "full",
            ["FULL_AGREEMENT"],
            {
                "I1": {"op": "in", "value": ["O1"]},
                "I2": {"op": ">=", "value": 8.0},
                "I3": {"op": "in", "value": ["O1"]},
                "I4": {"op": "in", "value": ["O1"]},
            },
            2,
            "美伊以相互依存承诺解决人质、资产、索赔与制裁，52 人于 1981-01-20 离境。",
            "1981-01-19 的《总宣言》与《索赔解决宣言》把 52 人离境、约 89 亿美元资产托管、10 亿美元安全账户、美伊索赔法庭与撤销 1979-11-04 以来贸易制裁绑成一揽子；阿尔及利亚认证离境后资产转移。",
            "人质、资产、仲裁与制裁同时解决",
        ),
        E(
            "E02",
            "人质先走、资产未解冻",
            "partial",
            ["PARTIAL_AGREEMENT"],
            {
                "I1": {"op": "in", "value": ["O1"]},
                "I2": {"op": "<=", "value": 1.0},
                "I4": {"op": "in", "value": ["O2", "O3"]},
            },
            1,
            "52 人获释离境，但资产解冻与制裁撤销未落地。",
            "人道关口先打开：52 人安全离境，但伊朗资产仍大部分被冻结，制裁与 ICJ 诉讼也只部分处理。双方将在下一轮继续围绕资产与索赔谈判。",
            "先放人，钱与制裁后谈",
        ),
        E(
            "E03",
            "分批释放与部分解冻",
            "partial",
            ["PARTIAL_AGREEMENT"],
            {
                "I1": {"op": "in", "value": ["O2"]},
                "I2": {"op": ">=", "value": 4.0},
                "I3": {"op": "in", "value": ["O1"]},
                "I4": {"op": "in", "value": ["O1", "O3"]},
            },
            2,
            "人质分批释放、资产分批解冻，索赔法庭先行运作。",
            "双方以分阶段方式执行：人质分批离开，托管资产分批移交，索赔法庭先行受理；但全部解冻结与制裁撤销没有同步完成，执行期限被拉长。",
            "分批执行的一揽子",
        ),
        *standard_endings(
            signatories_min=2,
            deadlock_title="阿尔及尔谈判僵局",
            deadlock_summary="人质、资产与索赔互不相让，谈判陷入僵局。",
            deadlock_epilogue="美国坚持人质先离境、伊朗坚持资产与制裁先落地，双方都不愿接受对方的先后顺序；阿尔及利亚的托管方案悬而未决。",
            collapse_title="伊朗议会否决",
            collapse_summary="伊朗议会拒绝接受宣言文本，谈判破裂。",
            collapse_epilogue="伊朗议会在国内强硬派压力下否决文本，美国拒绝在资产与人质未绑定前继续让步。52 人仍被扣押，资产冻结与制裁延续。",
            timeout_title="斡旋期限耗尽",
            timeout_summary="谈判拖到就职与移交期限，宣言未能按时发布。",
            timeout_epilogue="1981-01-20 的窗口被耗尽，双方只留下阿尔及利亚的调解记录。人质与资产危机延续到新政府，但协议没有签成。",
        ),
    ],
    "coach_notes": [
        CN(
            "I1",
            "52 人全部离境是美国签字的闸门，也是伊朗手里最重的筹码；O1 是历史落点，O2 分批可作过渡。",
            "先让伊朗无条件放人却不同步谈资产，伊朗会认为交出了唯一筹码。",
            "用 I1=O1 换 I2≥8.0 与 I4=O1，并把资产转移写成“离境后认证即执行”。",
            "若伊朗只肯分批，就退到 I1=O2，并要求 I2 分批对应、由阿尔及利亚认证。",
            "伊朗口头愿意放人却拒绝任何资产返还时间表，说明它想把筹码留到下一轮。",
        ),
        CN(
            "I2",
            "资产解冻是伊朗“四点”的核心，美国要的是托管与“离境后转移”的可核查顺序。",
            "把资产直接交还而无人质离境认证，美国国内会指为“赎金外交”。",
            "用 I2=8.9 换 I1=O1 与 I3=O1，并明确 10 亿美元安全账户与托管安排。",
            "若美国只肯部分解冻，就要求 I4=O1 与 I3=O1 先落地，再分阶段转移资产。",
            "美国一边要求人质离境一边拒绝任何资产托管表述，说明它想空手换人。",
        ),
        CN(
            "I3",
            "索赔转仲裁是美国的硬要求，也是伊朗获得可执行裁决的通道；O1 把仲裁庭与安全账户绑在一起。",
            "只谈资产不碰索赔，美国法院的扣押与诉讼会继续卡住执行。",
            "用 I3=O1 换伊朗撤回美国法院诉讼并接受仲裁裁决约束。",
            "若伊朗坚持不设仲裁（O3），就把 I2 的分批解冻作为替代保障。",
            "伊朗要求取消全部仲裁却仍要美国法院停止诉讼，说明它只想拿钱不认裁决。",
        ),
        CN(
            "I4",
            "撤销制裁、撤回 ICJ 诉讼与书面不干涉是伊朗“四点”的其余部分；美国还要维持“不付赎金”的公开叙事。",
            "只解除部分制裁（O3）却要求伊朗全部放人，伊朗会认为交换不对等。",
            "用 I4=O1 换 I1=O1，并把撤销时点写在人质离境后。",
            "若美国拒绝撤销全部制裁，就退到 I4=O3，同时要求 I2 与 I3 先执行。",
            "美国只谈人质却拒绝任何不干涉措辞，伊朗会把它理解为继续干预。",
        ),
    ],
}


# ---------------------------------------------------------------------------
# 3. 美苏建交与债务换文
# ---------------------------------------------------------------------------
CASE_SPECS["us-ussr-recognition-1933"] = {
    "title": "1933·美苏建交与债务换文：承认、反宣传与索赔让与",
    "case_type_label": "史料局·双边",
    "timeframe": "1933-10 至 1933-11-16",
    "decision_point": "1933-11-16 罗斯福与李维诺夫交换 11 封函件及 1 份备忘录，美国宣布与苏联建交",
    "summary": "美国要苏联承认旧债/索赔、停止共产国际宣传、保障在苏美国人宗教权利；苏联要美国承认、贸易与信贷，拒绝 7500 万美元最低还款。",
    "seat_labels": {
        "us": "美国（国务院）",
        "su": "苏联（外交人民委员部）",
    },
    "role_labels": {"us": "美国（国务院）", "su": "苏联（外交人民委员部）"},
    "vote_rule": {"mode": "unanimity", "threshold": 1, "veto": []},
    "decision_nodes": [
        {"round": 3, "label": "承认与条件的先后", "options": ["先承认", "先条件", "同步"]},
        {"round": 5, "label": "旧债处理路径", "options": ["现金清偿", "索赔让与", "留待后续"]},
        {"round": 7, "label": "贸易与信贷", "options": ["正常贸易", "出口信贷", "不发展贸易"]},
    ],
    "briefing_source_ids": ["S01", "S02", "S03", "S05"],
    "relationships_initial": {
        "us": {"su": 20},
        "su": {"us": 15},
    },
    "background": "1933 年 10 月，美国罗斯福政府与苏联外交人民委员李维诺夫在华盛顿谈判。11 月 8 日赫尔—李维诺夫公报确认双方就承认、债务和宣传问题举行正式会谈；11 月 10 日联合声明称将解决悬案；11 月 15 日美方提出不少于 7500 万美元的旧债/索赔最低安排；11 月 16 日双方交换 11 封函件及 1 份备忘录，美国宣布与苏联建立正常外交关系。苏联作不干涉、反宣传、宗教权利与索赔让与承诺，但债务总额未定，美方未获得现金清偿，也未给苏联政府贷款。",
    "assumptions": [
        A(
            "A1",
            "本局 2 席；美国以行政换文而非参议院条约实施，苏联以政府承诺实施。",
            "1933 年美苏尚未建交，谈判在华盛顿进行，形式为正式外交函件。",
            ["I1", "I2", "I3", "I4", "I5"],
        ),
        A(
            "A2",
            "I2 用 0–150 百万美元表示旧债/索赔现金清偿额；历史回放取 0，因为最终只有 Litvinov Assignment、未确定总额。",
            "选题卡指出债务最终并未结清，只取得索赔让与；数值条款用 0 表示无现金清偿。",
            ["I2"],
        ),
        A(
            "A3",
            "I1 的 O1 是全面建交并交换大使；I3/I4 的 O1 是写入换文与领事公约的书面承诺。",
            "引擎枚举选项只能表示承诺强度，具体信件内容以来源为准。",
            ["I1", "I3", "I4"],
        ),
        A(
            "A4",
            "各方目标权重、红线、BATNA 与初始信任为教学设定；美国参议院与苏联国内强硬派是外部约束。",
            "公开来源没有公布谈判授权与内部权重；本局只保证方向与相对排序符合选题卡。",
            ["I1", "I2", "I3", "I4", "I5"],
        ),
        A(
            "A5",
            "I5 的 O1 是建交后正常贸易但不给政府贷款；O2 是出口信贷；历史回放取 O1。",
            "最终换文没有政府贷款，但有正常贸易安排。",
            ["I5"],
        ),
    ],
    "timeline": [
        {"date": "1933-11-08", "event": "赫尔—李维诺夫公报确认就承认、债务与宣传举行正式会谈", "source_id": "S04"},
        {"date": "1933-11-10", "event": "美苏联合声明称将解决悬案", "source_id": "S04"},
        {"date": "1933-11-15", "event": "罗斯福—李维诺夫备忘录提出不少于 7500 万美元的最低安排", "source_id": "S02"},
        {"date": "1933-11-16", "event": "交换 11 封函件及备忘录，美国宣布与苏联建交", "source_id": "S01"},
    ],
    "historical": {
        "ending_id": "E01",
        "terminal_type": "FULL_AGREEMENT",
        "clause_values": {
            "承认与建交": "O1",
            "旧债与索赔": 0,
            "不干涉与反宣传": "O1",
            "宗教自由与在苏美国人权利": "O1",
            "贸易与信贷": "O1",
        },
        "passed_clauses": [
            "承认与建交",
            "不干涉与反宣传",
            "宗教自由与在苏美国人权利",
            "贸易与信贷",
        ],
        "signatories": ["us", "su"],
    },
    "parties": {
        "us": P(
            "以承认换书面承诺，用索赔让与替代现金旧债",
            [
                "承认必须伴随债务/索赔安排",
                "共产国际与官方宣传必须停止",
                "宗教自由与在苏美国人权利须有保障",
                "先不承担政府信贷风险",
            ],
            [
                ("S01", "decided to establish normal diplomatic relations"),
                ("S02", "a sum to be not less than $75,000,000"),
            ],
            [
                ("I1", "O1", 0.30),
                ("I2", 75, 0.20, "higher_better"),
                ("I3", "O1", 0.20),
                ("I4", "O1", 0.15),
                ("I5", "O1", 0.15),
            ],
            [
                ("I1", "in", ["O1", "O2"], True, "不接受维持不承认（O3）作为结果"),
                ("I2", "min", 75, False, "期望至少 7500 万美元，但可用索赔让与替代现金"),
                ("I3", "in", ["O1", "O2"], True, "共产国际宣传必须停止"),
                ("I4", "in", ["O1", "O2"], True, "宗教与在苏美国人权利须有保障"),
                ("I5", "in", ["O1", "O2"], True, "贸易与信贷可谈，不接受不发展贸易（O3）"),
            ],
            45,
            "继续不承认苏联；美苏贸易有限，共产国际宣传持续，美国国内反苏情绪高。",
            "美国掌握承认与信贷筹码，但 16 年不承认已损害贸易与情报渠道。",
            "以全面建交换书面反宣传、宗教权利与 Litvinov Assignment，现金旧债不成为承认前提。",
            ["I1", "I3", "I4", "I5", "I2"],
            "I1 为 O1、I3 为 O1、I4 为 O1、I5 为 O1，I2 不高于 75。",
        ),
        "su": P(
            "以反宣传、宗教与索赔让与换全面承认，拒绝现金旧债",
            [
                "要平等承认与全面建交",
                "不接受 7500 万美元最低还款",
                "要贸易与信贷",
                "不干涉与反宣传可写入书面承诺",
            ],
            [
                ("S03", "does hereby release and assign all such amounts to the Government of the United States"),
                ("S01", "freedom of conscience and the free exercise of religion"),
            ],
            [
                ("I1", "O1", 0.30),
                ("I2", 0, 0.15, "lower_better"),
                ("I3", "O1", 0.15),
                ("I4", "O1", 0.15),
                ("I5", "O1", 0.25),
            ],
            [
                ("I1", "in", ["O1"], True, "要平等承认与全面建交"),
                ("I2", "max", 25, True, "不接受 7500 万美元最低还款"),
                ("I3", "in", ["O1", "O2"], True, "同意不干涉/反宣传，不接受不承诺（O3）"),
                ("I4", "in", ["O1", "O2"], True, "同意宗教与在苏美国人权利保障"),
                ("I5", "in", ["O1", "O2"], True, "要贸易与信贷，不接受不发展贸易（O3）"),
            ],
            35,
            "维持不被承认、以自给与第三国贸易为主；但缺乏美国信贷、技术与外交渠道。",
            "苏联掌握不干涉/反宣传承诺与索赔让与，但急需外交承认与贸易信贷。",
            "以 Litvinov Assignment 与反宣传、宗教承诺换全面承认，避免现金旧债并争取贸易信贷。",
            ["I1", "I5", "I2", "I3", "I4"],
            "I1 为 O1、I2 ≤ 25、I3 为 O1 或 O2、I5 为 O1 或 O2。",
        ),
    },
    "endings": [
        E(
            "E01",
            "美苏建交与索赔让与",
            "full",
            ["FULL_AGREEMENT"],
            {
                "I1": {"op": "in", "value": ["O1"]},
                "I2": {"op": "<=", "value": 25},
                "I3": {"op": "in", "value": ["O1", "O2"]},
                "I4": {"op": "in", "value": ["O1", "O2"]},
                "I5": {"op": "in", "value": ["O1"]},
            },
            2,
            "1933-11-16 美苏换文建交，苏联作反宣传、宗教与索赔让与承诺，现金旧债未定。",
            "换文把全面承认、书面不干涉与反宣传、领事公约中的宗教权利、Litvinov Assignment 与正常贸易绑在一起；美方未取得 7500 万美元现金清偿，也未给苏联政府贷款。债务问题被留待后续。",
            "建交 + 书面承诺 + 索赔让与",
        ),
        E(
            "E02",
            "仅事实承认与经贸接触",
            "partial",
            ["PARTIAL_AGREEMENT"],
            {
                "I1": {"op": "in", "value": ["O2"]},
                "I2": {"op": "<=", "value": 25},
                "I3": {"op": "in", "value": ["O1", "O2"]},
            },
            1,
            "美国只给事实承认与经贸接触，未建立大使级外交关系。",
            "双方以事实承认和有限贸易安排收场，苏联没有得到完全的外交承认，美国也没有拿到完整的书面承诺。关系正常化被推迟到下一轮。",
            "事实承认，全面建交后置",
        ),
        E(
            "E03",
            "全面建交并给出出口信贷",
            "full",
            ["FULL_AGREEMENT"],
            {
                "I1": {"op": "in", "value": ["O1"]},
                "I2": {"op": "<=", "value": 25},
                "I3": {"op": "in", "value": ["O1"]},
                "I4": {"op": "in", "value": ["O1"]},
                "I5": {"op": "in", "value": ["O2"]},
            },
            2,
            "美苏全面建交，苏联承诺反宣传与宗教权利，美国另给出口信贷。",
            "这是一个推演结局：双方仍以 Litvinov Assignment 处理索赔，但美国同意在贸易之外提供出口信贷。它满足了苏联对信贷的诉求，也把美国的风险敞口写进了后续争论。",
            "建交 + 承诺 + 出口信贷",
            rarity="rare",
        ),
        *standard_endings(
            signatories_min=2,
            deadlock_title="华盛顿谈判僵局",
            deadlock_summary="承认、债务与宣传承诺互不相让，谈判陷入僵局。",
            deadlock_epilogue="美国坚持 7500 万美元最低还款与停止宣传，苏联拒绝把现金旧债作为承认前提；双方都不愿先让，华盛顿会谈未能收口。",
            collapse_title="谈判破裂，继续不承认",
            collapse_summary="美苏谈判破裂，美国维持不承认与宣传指责。",
            collapse_epilogue="一方退出谈判，美国继续不承认苏联，苏联加强反美宣传。16 年不承认状态延续，贸易与信贷渠道没有打开。",
            timeout_title="1933 年窗口耗尽",
            timeout_summary="谈判拖到年末，换文未能按时完成。",
            timeout_epilogue="美苏只留下几轮公报与备忘录，承认与债务安排没有收口。美国国内对承认苏联的争论延续到次年。",
        ),
    ],
    "coach_notes": [
        CN(
            "I1",
            "承认是苏联最想要的，也是美国国内最敏感的让步；O1 全面建交换书面承诺，O2 只是事实承认。",
            "美国无条件先给承认，会失去要求反宣传与债务安排的全部杠杆。",
            "用 I1=O1 换 I3=O1、I4=O1 与 I2 的索赔让与，明确承认与承诺同步生效。",
            "若美方只肯给 O2，就要求 I5=O1 与书面承诺先落地，再争取下轮建交。",
            "美方口头说建交却拒绝任何书面承诺，说明它想空手拿承认的好处。",
        ),
        CN(
            "I2",
            "旧债是美方国内政治的硬指标，但历史结果是“未定 + 索赔让与”，不是现金清偿。",
            "把 7500 万美元写成承认的前提，会把苏联逼到拒签并让谈判回到原点。",
            "接受 Litvinov Assignment 作为临时安排，用 I2=0（或 ≤25）换 I1=O1；现金总额留待后续。",
            "若美方坚持现金，就用 I5=O2（出口信贷）或 I4=O1 的书面保障作替代。",
            "美方只谈历史债务却拒绝讨论索赔让与的互惠内容，说明它想把债务当单方面筹码。",
        ),
        CN(
            "I3",
            "不干涉与反宣传是美方承认条件中的第一位；苏联最怕被要求约束共产国际与国内组织。",
            "把它当作纯口头保证（O2）会让美国参议院与舆论认为承诺不可核查。",
            "用 I3=O1 换 I1=O1，并把约束政府/组织/个人的范围写清楚。",
            "若苏联只肯 O2，就要求 I2=0 加 I4=O1 作为补偿。",
            "苏联只肯口头保证却仍要求全面建交，美方会怀疑承诺没有约束力。",
        ),
        CN(
            "I4",
            "宗教自由与在苏美国人权利是美方的道义要求，也是苏联可低成本给出的书面条款。",
            "把它完全拒掉（O3），会让美国国内的宗教团体与媒体反对承认。",
            "用 I4=O1（写入换文与领事公约）换 I1=O1 与 I2≤25。",
            "若苏联不肯写入领事公约，就退到 I4=O2（一般承诺）并换 I3=O1。",
            "苏联一边接受宗教条款一边限制在苏美国人法律渠道，说明承诺只是纸面。",
        ),
        CN(
            "I5",
            "苏联要贸易与信贷，美国要先把债务/宣传问题解决；历史落点是正常贸易但不给政府贷款。",
            "把出口信贷（O2）当作自动结果，会触发美国国内对“资助苏联”的反弹。",
            "用 I5=O1 换 I3=O1 与 I2 的让与，信贷留待关系正常化后再谈。",
            "若苏联坚持信贷，就用 I5=O2 换 I3=O1、I4=O1，并要求 I2≤25。",
            "苏联只要信贷却不愿作反宣传承诺，说明它想把经济好处与政治条件脱钩。",
        ),
    ],
}


# ---------------------------------------------------------------------------
# 4. 联合国 2021 年方案预算
# ---------------------------------------------------------------------------
CASE_SPECS["un-budget-2021"] = {
    "title": "2021·联合国方案预算：总额、发展优先项与特别政治任务",
    "case_type_label": "史料局·多边",
    "timeframe": "2020-05-11 至 2020-12-31",
    "decision_point": "2020-12-31 联大第七十五届第 48 次全体会议（续会），议程项目 141",
    "summary": "美国要压缩预算并反对“以反以色列偏见为代价的妥协”，多数会员国要保住发展、人道与特别政治任务经费。",
    "seat_labels": {
        "us": "美国（最大分摊国）",
        "cn": "中国（第二大会费分摊国）",
        "de": "德国（欧盟代表）",
        "uk": "英国",
        "jp": "日本",
        "sa": "沙特阿拉伯",
    },
    "role_labels": {
        "us": "最大出资国/反对票",
        "cn": "第二出资国/77 国集团+中国",
        "de": "欧盟代表",
        "uk": "主要出资国",
        "jp": "主要出资国",
        "sa": "77 国集团/阿拉伯集团",
    },
    "vote_rule": {"mode": "two_thirds_present_voting", "threshold": 0.6667, "veto": []},
    "decision_nodes": [
        {"round": 3, "label": "预算总额落到哪一档", "options": ["回到 2.99", "3.10", "3.21"]},
        {"round": 5, "label": "发展与特别政治任务的取舍", "options": ["发展优先", "均衡", "削减"]},
        {"round": 7, "label": "对俄方修正案的处理", "options": ["全案表决", "合并修正", "删除"]},
    ],
    "briefing_source_ids": ["S01", "S02", "S03", "S04", "S05"],
    "relationships_initial": {
        "us": {"cn": 25, "de": 55, "uk": 70, "jp": 60, "sa": 45},
        "cn": {"us": 25, "de": 45, "uk": 40, "jp": 45, "sa": 55},
        "de": {"us": 55, "cn": 45, "uk": 70, "jp": 60, "sa": 45},
        "uk": {"us": 70, "cn": 40, "de": 70, "jp": 60, "sa": 50},
        "jp": {"us": 60, "cn": 45, "de": 60, "uk": 60, "sa": 50},
        "sa": {"us": 45, "cn": 55, "de": 45, "uk": 50, "jp": 50},
    },
    "background": "2021 年方案预算的起点是秘书长 2020 年 5 月 11 日发布的 A/75/6 (Introduction)：29.873 亿美元，比 2020 年净减 2.8%。第五委员会在 12 月 23/24 日以 151 票赞成、2 票反对通过决议草案三，12 月 30 日进入全会程序。美国要求在全会作记录表决并批评预算延续“反以色列偏见”；12 月 31 日联大以 168 票赞成、2 票反对、0 票弃权通过 A/RES/75/254，最终拨款约 32.08 亿美元。本局把 193 个会员国简化为 6 席关键出资方与集团席位，按《宪章》第 18 条第 2 款出席并投票 2/3 表决。",
    "assumptions": [
        A(
            "A1",
            "真实联大有 193 个会员国，本局 6 席是关键出资方与集团席位的简化；历史票数 168-2-0 只作背景。",
            "引擎一桌 6 席；选题卡已按主要出资国、欧盟代表与 77 国集团成员简化。",
            ["I1", "I2", "I3", "I4"],
        ),
        A(
            "A2",
            "按《宪章》第 18 条第 2 款使用 two_thirds_present_voting；弃权不计入分母，6 席全员在场时 4 票赞成可通过。",
            "预算属于第 18 条第 2 款明文列举的“budgetary questions”，记录中没有另作重要问题动议。",
            ["I1", "I2", "I3", "I4"],
        ),
        A(
            "A3",
            "I1 的历史值取 3.21（约 32.08 亿美元）；I2 取 7.5（相对秘书长提案约 7.4% 的增幅）。",
            "引擎数值步长分别为 0.01 与 0.5，按 A/RES/75/254 的拨款额与提案额折算。",
            ["I1", "I2"],
        ),
        A(
            "A4",
            "I3/I4 的发展、人道、UNRWA 与特别政治任务经费为教学选项；历史回放取“全额保留”。",
            "决议正文以拨款段为准，游戏用可交换的优先项选项表达。",
            ["I3", "I4"],
        ),
        A(
            "A5",
            "各方目标权重、红线、BATNA 与初始信任为教学设定；沙特是否足以代表 77 国集团、日本是否换成欧盟轮值主席国不在本局自动解决。",
            "公开来源没有公布谈判授权与内部权重；本局只保证方向与相对排序符合选题卡。",
            ["I1", "I2", "I3", "I4"],
        ),
    ],
    "timeline": [
        {"date": "2020-05-11", "event": "秘书长发布 2021 年拟议方案预算 A/75/6 (Introduction)", "source_id": "S05"},
        {"date": "2020-12-23/24", "event": "第五委员会以 151 票赞成、2 票反对通过决议草案三", "source_id": "S03"},
        {"date": "2020-12-30", "event": "决议草案三 A/C.5/75/L.19 提交全会", "source_id": "S06"},
        {"date": "2020-12-31", "event": "联大以 168-2-0 通过 A/RES/75/254", "source_id": "S01"},
    ],
    "historical": {
        "ending_id": "E01",
        "terminal_type": "FULL_AGREEMENT",
        "clause_values": {
            "2021年预算总额": 3.21,
            "预算增幅": 7.5,
            "发展与人道优先项": "O1",
            "特别政治任务与人权机制经费": "O1",
        },
        "passed_clauses": [
            "2021年预算总额",
            "预算增幅",
            "发展与人道优先项",
            "特别政治任务与人权机制经费",
        ],
        "signatories": ["cn", "de", "uk", "jp", "sa"],
    },
    "parties": {
        "us": P(
            "以削减总额和删除国别机制条款为条件，必要时投反对票",
            [
                "反对以反以色列偏见为代价的妥协",
                "主张效率与削减",
                "不介意作记录表决并投反对票",
                "要求可核查的成果",
            ],
            [
                ("S01", "a budget that reflects an accommodation that extends a shameful legacy of hate, anti-Semitism and anti-Israel bias"),
                ("S01", "Against: Israel, United States of America"),
            ],
            [
                ("I1", 3.00, 0.30, "lower_better"),
                ("I2", 0, 0.15, "lower_better"),
                ("I3", "O2", 0.20),
                ("I4", "O2", 0.35),
            ],
            [
                ("I1", "max", 3.21, True, "超过 32.1 亿美元无法向国内交代"),
                ("I4", "in", ["O2", "O3"], True, "反对“以反以色列偏见为代价的妥协”，必须削减或取消相关机制"),
                ("I3", "in", ["O1", "O2", "O3"], False, "发展资金可谈，但优先削减"),
            ],
            45,
            "投反对票并公开批评预算；依靠 2/3 门槛与其他出资国施压，但预算仍可能通过。",
            "美国是最大分摊国，掌握政治压力与预算辩论的话语权。",
            "把预算压到 32.1 亿美元以内并删除反对的国别机制条款；否则作记录表决并投反对票。",
            ["I1", "I4", "I3", "I2"],
            "I1 ≤ 3.21 且 I4 为 O2/O3，I3 不高于 O2。",
        ),
        "cn": P(
            "保住发展、南南合作与 UNRWA 资金，支持预算但反对资金挪去军事化",
            [
                "强调联合国发展支柱与多边主义",
                "支持通过预算",
                "在预算修正案中支持削弱特定国别机制",
                "不接受发展资金被挪去政治任务",
            ],
            [
                ("S01", "支持通过预算"),
                ("S03", "the Committee adopted resolution A/C.5/75/L.19 ... by a recorded vote of 151 to 2"),
            ],
            [
                ("I1", 3.21, 0.30, "higher_better"),
                ("I2", 7.5, 0.10, "higher_better"),
                ("I3", "O1", 0.35),
                ("I4", "O2", 0.25),
            ],
            [
                ("I3", "in", ["O1"], True, "发展与人道资金不能削减"),
                ("I1", "min", 3.18, True, "不能在发展、人道与 UNRWA 未保障前压缩总额"),
                ("I4", "in", ["O1", "O2", "O3"], False, "更希望削弱特定国别机制，但可接受保留以换取预算通过"),
            ],
            50,
            "支持预算但要求保住发展资金；若发展资金被砍，可弃权但预算仍可能以其他票数通过。",
            "中国是第二大会费分摊国与 77 国集团+中国的重要成员。",
            "保住发展、南南合作、UNRWA 与特别政治任务，支持通过预算并避免发展资金被削减。",
            ["I3", "I1", "I4", "I2"],
            "I3 为 O1 且 I1 ≥ 3.18，支持通过。",
        ),
        "de": P(
            "支持第五委员会共识预算，反对俄方修正案，以效率和改革换美方接受总额",
            [
                "代表欧盟及其成员国发言",
                "反对俄方修正案",
                "支持第五委员会共识预算",
                "强调效率与机构改革",
            ],
            [
                ("S01", "Bientzle 代表欧盟发言"),
                ("S01", "Draft resolution III was adopted by 168 votes to 2"),
            ],
            [
                ("I1", 3.21, 0.25, "higher_better"),
                ("I2", 7.5, 0.15, "higher_better"),
                ("I3", "O1", 0.25),
                ("I4", "O1", 0.35),
            ],
            [
                ("I1", "min", 3.15, True, "不能回到不可执行的削减版"),
                ("I4", "in", ["O1", "O2"], True, "反对取消或合并特别政治任务与人权机制的俄方修正案"),
                ("I3", "in", ["O1", "O2"], False, "希望全额保留，但可接受按比例削减以换取美方支持"),
            ],
            55,
            "支持第五委员会共识预算；若预算被否决，2021 年 1 月 1 日将面临无预算可用的风险。",
            "德国是欧盟最大出资国之一，承担协调欧盟立场与避免停摆的角色。",
            "推动可执行预算，反对取消或合并特别政治任务与人权机制的修正案，并在效率与改革上换取美方接受总额。",
            ["I4", "I1", "I3", "I2"],
            "I1 ≥ 3.18 且 I4 为 O1，支持通过。",
        ),
        "uk": P(
            "要预算纪律与可核查成果，但避免 2021 年无预算可用",
            [
                "安理会常任理事国与主要出资国",
                "支持通过预算",
                "主张预算纪律与可核查的成果",
                "不接受机构无序扩张",
            ],
            [
                ("S01", "支持通过预算"),
                ("S01", "主张预算纪律与可核查的成果"),
            ],
            [
                ("I1", 3.21, 0.30, "higher_better"),
                ("I2", 7.5, 0.15, "higher_better"),
                ("I3", "O1", 0.25),
                ("I4", "O1", 0.30),
            ],
            [
                ("I1", "min", 3.18, True, "预算不能低到无法执行"),
                ("I4", "in", ["O1", "O2"], True, "不接受取消或合并特别政治任务与人权机制"),
                ("I3", "in", ["O1", "O2"], False, "希望全额保留，但可接受效率调整"),
            ],
            55,
            "支持预算并推动改革；若预算被否决，英国将面临盟友对美国孤立主义的指责与无预算风险。",
            "英国是安理会常任理事国与主要出资国，在预算纪律改革上有话语权。",
            "通过可执行预算，维持特别政治任务与人权机制，并以效率与透明度换取美方支持。",
            ["I1", "I4", "I3", "I2"],
            "I1 ≥ 3.18 且 I4 为 O1，支持通过。",
        ),
        "jp": P(
            "控制总额、提高透明度，避免预算被否决",
            [
                "主要出资国，重视预算最大增幅与效率",
                "支持通过预算",
                "倾向控制总额、提高透明度",
                "不愿承担无限追加",
            ],
            [
                ("S01", "支持通过预算"),
                ("S01", "倾向控制总额、提高透明度"),
            ],
            [
                ("I1", 3.18, 0.35, "lower_better"),
                ("I2", 5.0, 0.20, "lower_better"),
                ("I3", "O1", 0.20),
                ("I4", "O1", 0.25),
            ],
            [
                ("I1", "max", 3.25, True, "总额不能突破 32.5 亿美元"),
                ("I2", "max", 8.0, True, "增幅不能超过约 8%"),
                ("I4", "in", ["O1", "O2"], False, "希望保留机构独立性，但可接受效率审查"),
            ],
            55,
            "支持预算但要求透明度；若总额失控，可转向弃权。",
            "日本是主要出资国，国内对联合国预算效率与份额有强烈关注。",
            "把总额控制在 32.1 亿美元左右、增幅不超过 8%，同时支持通过预算。",
            ["I1", "I2", "I4", "I3"],
            "3.15 ≤ I1 ≤ 3.21 且 I2 ≤ 8.0。",
        ),
        "sa": P(
            "保住发展、人道与 UNRWA 资金，在出资国与 77 国集团之间当桥梁",
            [
                "77 国集团/阿拉伯集团成员",
                "支持通过预算",
                "关心发展、人道与近东救济工程处资金",
                "不希望被卷入美以争议",
            ],
            [
                ("S01", "支持通过预算"),
                ("S03", "support for UNRWA and development"),
            ],
            [
                ("I1", 3.21, 0.30, "higher_better"),
                ("I2", 7.5, 0.15, "higher_better"),
                ("I3", "O1", 0.35),
                ("I4", "O1", 0.20),
            ],
            [
                ("I3", "in", ["O1"], True, "发展与人道、UNRWA 资金不能削减"),
                ("I4", "in", ["O1", "O2"], False, "希望保留特别政治任务，但可接受效率审查"),
                ("I1", "min", 3.18, False, "希望预算足以维持发展与人道承诺"),
            ],
            45,
            "支持预算并守住发展资金；若发展资金被砍，可弃权但预算仍可能通过。",
            "沙特是 77 国集团/阿拉伯集团成员，在发展与 UNRWA 议题上有动员能力。",
            "保住发展、人道与 UNRWA 资金，支持通过预算并避免被指选边。",
            ["I3", "I1", "I4", "I2"],
            "I3 为 O1 且 I1 ≥ 3.18，支持通过。",
        ),
    },
    "endings": [
        E(
            "E01",
            "2021 年方案预算 32.08 亿美元通过",
            "full",
            ["FULL_AGREEMENT"],
            {
                "I1": {"op": ">=", "value": 3.18},
                "I2": {"op": ">=", "value": 7.0},
                "I3": {"op": "in", "value": ["O1"]},
                "I4": {"op": "in", "value": ["O1"]},
            },
            4,
            "联大以 168-2-0 通过 A/RES/75/254，预算约 32.08 亿美元。",
            "2020-12-31 联大第七十五届第 48 次全体会议（续会）以 168 票赞成、2 票反对、0 票弃权通过 2021 年方案预算；美国与以色列投反对票。最终拨款约 32.08 亿美元，发展、人道与特别政治任务经费保留。",
            "32.08 亿美元预算在 2/3 门槛下通过",
        ),
        E(
            "E02",
            "削减版预算",
            "full",
            ["FULL_AGREEMENT"],
            {
                "I1": {"op": "<=", "value": 3.05},
                "I2": {"op": "<=", "value": 3.0},
                "I3": {"op": "in", "value": ["O2", "O3"]},
                "I4": {"op": "in", "value": ["O2", "O3"]},
            },
            4,
            "美国主导的削减版预算通过，发展与人道优先项被压缩。",
            "这是一个推演结局：总额回到秘书长提案附近或更低，发展、人道与特别政治任务经费按比例削减或转向新优先事项。美国拿到削减成果，但 77 国集团与部分出资国的不满被写入下一轮预算谈判。",
            "削减总额与优先项后通过",
            rarity="rare",
        ),
        E(
            "E03",
            "发展与人道优先项被削",
            "partial",
            ["PARTIAL_AGREEMENT"],
            {
                "I1": {"op": ">=", "value": 3.10},
                "I3": {"op": "in", "value": ["O2"]},
                "I4": {"op": "in", "value": ["O2"]},
            },
            4,
            "总额维持在 32 亿美元左右，但发展、人道与特别政治任务按比例削减。",
            "预算避免了停摆，但优先项被按比例削减；77 国集团与 UNRWA 支持者认为这是以发展换共识，美国也未拿到全部取消条款。",
            "保总额、削优先项",
        ),
        *standard_endings(
            signatories_min=4,
            deadlock_title="预算谈判僵局",
            deadlock_summary="总额与优先项互不相让，预算表决陷入僵局。",
            deadlock_epilogue="美国要削减并删除相关机制，中国、沙特要全额保发展与人道资金，欧日要可执行预算；各方都不愿先让，2021 年预算未能按时收口。",
            collapse_title="预算被否决，滚动预算",
            collapse_summary="预算未能通过，2021 年面临滚动预算或临时拨款。",
            collapse_epilogue="表决未达到所需 2/3，2021 年 1 月 1 日没有完整年度预算可用。秘书处按滚动预算维持最低运转，机构与项目面临停摆。",
            timeout_title="年底期限耗尽",
            timeout_summary="谈判拖到 12 月 31 日，预算表决未能完成。",
            timeout_epilogue="第五委员会与全会的时间窗口耗尽，2021 年方案预算没有在年度开始前通过。各方把争议带入下一轮续会。",
        ),
    ],
    "coach_notes": [
        CN(
            "I1",
            "预算总额是美国要削减、欧日要可执行、中国与沙特要保发展资金的交汇点；32.1 亿美元左右是历史落点。",
            "只谈总额不碰优先项，美国会认为削减没有落到具体机构与项目。",
            "用 I1=3.21 换美国获得 I4=O2 的效率削减与 I3 的按比例调整。",
            "若美国坚持 3.05 以下，就要求 I3=O2、I4=O2，并把 I2 的增幅压到 3% 以内。",
            "美国一边要 3.21 以上一边说预算太高，说明它在为国内政治保留反对票。",
        ),
        CN(
            "I2",
            "增幅是总额的伴随条款：从提案 29.87 亿到最终约 32.1 亿，增幅约 7%；美国要更低，日本关注上限。",
            "只谈总额不看增幅，会把“美元数”与“相对提案的增长”混为一谈。",
            "用 I2=7.5 与 I1=3.21 相互印证，必要时用 I3=O2 换日本接受 7% 左右。",
            "若美国要求零增长，就把 I1=3.10 与 I4=O2 打包，换取预算不被否决。",
            "日本一边接受 32.1 亿一边要求增幅 0，说明它想在总额与增幅之间两头占。",
        ),
        CN(
            "I3",
            "发展与人道优先项是中国、沙特与 77 国集团的底线；UNRWA 是阿拉伯集团的敏感点。",
            "把发展资金当作可优先削减项，中沙可能转向弃权或反对。",
            "用 I3=O1 换中国、沙特接受 I1=3.21 与 I4=O2 的部分削减。",
            "若美方坚持削减，就退到 I3=O2（按比例）并保住 UNRWA 与最不发达国家专项。",
            "美国只谈“效率”却拒绝披露削减落在哪些发展项目，中沙会怀疑是政治报复。",
        ),
        CN(
            "I4",
            "特别政治任务与人权机制是美国要求删除“反以色列偏见”条款的焦点，也是德国、英国反对俄方修正案的焦点。",
            "把 I4 完全交给美国（O3 取消/合并），德英会认为机构独立性被破坏。",
            "用 I4=O2（削减）或保留（O1）换美方接受 I1=3.21；德英可接受效率审查但不接受取消。",
            "若美国坚持 O3，就要求 I1≤3.05 且 I3=O2，作为交换的代价。",
            "美国只要求删条款却拒绝任何总额让步，说明它准备投反对票而非成交。",
        ),
    ],
}


# ---------------------------------------------------------------------------
# 5. 联合国会费 25% 上限（1972）
# ---------------------------------------------------------------------------
CASE_SPECS["un-scale-1972"] = {
    "title": "1972·联合国会费 25% 上限：分摊比额与重要问题认定",
    "case_type_label": "史料局·多边",
    "timeframe": "1972-10 至 1972-12-13",
    "decision_point": "1972-12-13 联大第二十七届第 2108 次全会，议程项目 77，对 A/8952 决议草案 B（25% 上限）表决",
    "summary": "美国要把自己的会费从 31.52% 降到 25%，苏联集团反对“把负担转给中低收入国家”，而法律顾问刚刚裁定这属于必须 2/3 的“预算问题”。",
    "seat_labels": {
        "us": "美国（提案国/最大分摊国）",
        "su": "苏联",
        "uk": "英国",
        "es": "西班牙",
        "jp": "日本",
        "pl": "波兰",
    },
    "role_labels": {
        "us": "提案国/最大分摊国",
        "su": "反对阵营",
        "uk": "主要分摊国/赞成",
        "es": "中等分摊国/摇摆",
        "jp": "主要分摊国/份额上升期",
        "pl": "苏联集团成员",
    },
    "vote_rule": {"mode": "two_thirds_present_voting", "threshold": 0.6667, "veto": []},
    "decision_nodes": [
        {"round": 3, "label": "25% 上限的实施方式", "options": ["立即", "逐步", "维持现行"]},
        {"round": 5, "label": "最低分摊比率", "options": ["0.02%", "0.03%", "0.04%"]},
        {"round": 7, "label": "低人均收入宽减", "options": ["维持", "调整", "取消"]},
    ],
    "briefing_source_ids": ["S01", "S02", "S03", "S04", "S05"],
    "relationships_initial": {
        "us": {"su": 15, "uk": 65, "es": 55, "jp": 60, "pl": 15},
        "su": {"us": 15, "uk": 20, "es": 30, "jp": 25, "pl": 75},
        "uk": {"us": 65, "su": 20, "es": 55, "jp": 60, "pl": 20},
        "es": {"us": 55, "su": 30, "uk": 55, "jp": 55, "pl": 30},
        "jp": {"us": 60, "su": 25, "uk": 60, "es": 55, "pl": 25},
        "pl": {"us": 15, "su": 75, "uk": 20, "es": 30, "jp": 25},
    },
    "background": "1972 年 10 月，第五委员会审议 1974–1976 年分摊比额。美国提出把最高分摊率从 31.52% 降到 25%（决议草案 B）；苏联与波兰反对把美国减负转给其他国家，英国、西班牙、日本支持。12 月 13 日全会期间，巴巴多斯代表请求说明四份比额决议草案是否需 2/3；法律顾问在 A/PV.2108 第 160–173 段给出意见，认为分摊比额及影响比额的基本原则属于《宪章》第 18 条第 2 款预算问题，主席裁定四份草案均须 2/3。草案 B 以 81 票赞成、27 票反对、22 票弃权通过，成为 A/RES/2961 B (XXVII)。真实联大 130 余个会员国简化为 6 席。",
    "assumptions": [
        A(
            "A1",
            "真实联大 1972 年有 130 余个会员国，本局 6 席为关键行为体简化；历史票数 81-27-22 只作背景。",
            "引擎一桌 6 席；选题卡已按提案国、苏联集团、主要分摊国与摇摆席简化。",
            ["I1", "I2", "I3", "I4"],
        ),
        A(
            "A2",
            "法律顾问意见与主席裁定把分摊比额认定为《宪章》第 18 条第 2 款预算问题，本局用 two_thirds_present_voting；I1 步长取 0.01（选题卡建议 1），以兼容初始值 31.52 与上限 33.33。",
            "选题卡要求把“重要问题”认定作为本案例的程序核心。",
            ["I1", "I2", "I3", "I4"],
        ),
        A(
            "A3",
            "历史回放按草案 B 收口：上限 25% + 逐步实施；最低摊款与低人均收入宽减未随 B 通过，I2 取 0.04、I3 取 O1。",
            "A/RES/2961 B 只通过 25% 上限；draft C/D 另案处理。",
            ["I1", "I2", "I3", "I4"],
        ),
        A(
            "A4",
            "各方目标权重、红线、BATNA 与初始信任为教学设定；西班牙是否换成法国、是否单列程序议题不在本局自动解决。",
            "公开来源没有公布谈判授权与内部权重；本局只保证方向与相对排序符合选题卡。",
            ["I1", "I2", "I3", "I4"],
        ),
        A(
            "A5",
            "6 席全员在场时 2/3 门槛为 4 票；若弃权，出席并投票分母相应减少。",
            "选题卡要求验证 4/6 与弃权两种票型。",
            ["I1", "I2", "I3", "I4"],
        ),
    ],
    "timeline": [
        {"date": "1972-10-21/22", "event": "第五委员会审议 1974–1976 年分摊比额（A/8952）", "source_id": "S05"},
        {"date": "1972-12-13", "event": "法律顾问意见与主席裁定：四份比额草案均须 2/3", "source_id": "S01"},
        {"date": "1972-12-13", "event": "草案 B 以 81-27-22 通过，成为 A/RES/2961 B (XXVII)", "source_id": "S01"},
        {"date": "1973-11-09", "event": "A/RES/3062 (XXVIII) 通过 1974–1976 年比额", "source_id": "S06"},
    ],
    "historical": {
        "ending_id": "E01",
        "terminal_type": "FULL_AGREEMENT",
        "clause_values": {
            "美国最高分摊上限": 25,
            "最低分摊比率": 0.04,
            "低人均收入宽减": "O1",
            "25%上限的实施节奏": "O2",
        },
        "passed_clauses": [
            "美国最高分摊上限",
            "25%上限的实施节奏",
        ],
        "signatories": ["us", "uk", "es", "jp"],
    },
    "parties": {
        "us": P(
            "以 25% 上限为锚，用逐步实施换主要分摊国支持",
            [
                "1948 年以来会员从 58 增至 130 余，31.52% 过高",
                "25% 是目标上限",
                "不能让本决议立即给其他国家加负",
                "需要法律顾问意见支撑 2/3 程序",
            ],
            [
                ("S01", "81 votes to 27, with 22 abstentions"),
                ("S03", "shall not exceed 25 per cent of the total"),
            ],
            [
                ("I1", 25, 0.40, "lower_better"),
                ("I2", 0.02, 0.15, "lower_better"),
                ("I3", "O2", 0.15),
                ("I4", "O2", 0.30),
            ],
            [
                ("I1", "max", 30, True, "25% 是目标，超过 30% 不能接受"),
                ("I4", "in", ["O1", "O2"], True, "不能维持现行 O3"),
                ("I2", "max", 0.04, True, "最低摊款不能高于 0.04%"),
            ],
            55,
            "继续按 31.52% 分摊并推动程序重估；可能以拖欠/国内压力施压。",
            "美国是最大分摊国，掌握提案与国内财政压力。",
            "把 25% 写成原则并以新会员份额与正常增额逐步实现，避免立即加价条款被主要分摊国否决。",
            ["I1", "I4", "I2", "I3"],
            "I1 ≤ 28 且 I4 为 O2，I2 ≤ 0.02。",
        ),
        "su": P(
            "反对把美国减负转给中低收入国家，要求支付能力重估",
            [
                "反对把美国负担转给他国",
                "称 25% 上限 unjustified, unfounded, and unjust",
                "主张由委员会按支付能力重估",
                "不能让社会主义阵营与发展中国家承担差额",
            ],
            [
                ("S01", "unjustified, unfounded, and unjust"),
                ("S01", "Against: Union of Soviet Socialist Republics, Poland"),
            ],
            [
                ("I1", 31.52, 0.35, "higher_better"),
                ("I2", 0.04, 0.20, "higher_better"),
                ("I3", "O1", 0.20),
                ("I4", "O3", 0.25),
            ],
            [
                ("I1", "min", 31, True, "反对把美国负担转给中低收入国家"),
                ("I4", "in", ["O2", "O3"], False, "拒绝 25% 上限，最多接受维持现状"),
                ("I2", "min", 0.04, False, "最低摊款不应下降，否则负担转给大国"),
            ],
            40,
            "在联大反对并通过舆论批评 25% 上限；票数不足以单独否决，但可拉走摇摆票。",
            "苏联是第二大分摊国，在反殖民与支付能力议题上有阵营动员能力。",
            "维护支付能力原则，拒绝把美国减负转嫁给苏联集团与发展中国家。",
            ["I1", "I4", "I2", "I3"],
            "I1 ≥ 31 或 I4 为 O3。",
        ),
        "uk": P(
            "支持 25% 上限，但要求逐步实施与时间表，避免自己份额跳升",
            [
                "支持 25% 上限",
                "重视支付能力原则",
                "不愿立即被加价",
                "希望把新会员份额用于减负",
            ],
            [
                ("S01", "支持 25% 上限"),
                ("S01", "投赞成票"),
            ],
            [
                ("I1", 25, 0.40, "lower_better"),
                ("I2", 0.02, 0.15, "lower_better"),
                ("I3", "O2", 0.15),
                ("I4", "O2", 0.30),
            ],
            [
                ("I1", "max", 28, True, "超过 28% 无法向国内解释"),
                ("I2", "max", 0.04, True, "最低摊款不能高于 0.04%"),
                ("I4", "in", ["O1", "O2"], True, "不能只作原则声明或不实施"),
            ],
            50,
            "支持 25% 上限但要求逐步实施；若立即加价，可转向弃权。",
            "英国是主要分摊国，在支付能力原则上有长期立场。",
            "支持 25% 上限，但要求逐步实施与时间表，控制自身份额上升。",
            ["I1", "I4", "I2", "I3"],
            "I1 ≤ 25 且 I4 为 O2。",
        ),
        "es": P(
            "在支持上限与避免自身份额上升之间摇摆，用宽减换支持",
            [
                "支持 25% 上限",
                "关注低人均收入宽减",
                "担心中等分摊国被 triennial increase 自动加价",
                "需要在发展议题上取得回报",
            ],
            [
                ("S01", "支持 25% 上限"),
                ("S01", "投赞成票"),
            ],
            [
                ("I1", 25, 0.35, "lower_better"),
                ("I2", 0.02, 0.20, "lower_better"),
                ("I3", "O2", 0.20),
                ("I4", "O2", 0.25),
            ],
            [
                ("I1", "max", 28, True, "西班牙的份额不能因此跳升"),
                ("I2", "max", 0.03, True, "最低摊款应下调以减轻低收入国家"),
                ("I4", "in", ["O1", "O2"], True, "不接受维持现行 O3"),
            ],
            45,
            "支持 25% 上限但要求宽减；若自身份额上升，可转向弃权或反对。",
            "西班牙是中等分摊国，关心低人均收入宽减与其他国家份额调整。",
            "以支持 25% 换低人均收入宽减与最低摊款下降，防止自身份额上升。",
            ["I1", "I2", "I4", "I3"],
            "I1 ≤ 25 且 I2 ≤ 0.02。",
        ),
        "jp": P(
            "支持 25% 上限，但要在宽减与逐步实施上取得保障",
            [
                "支持 25% 上限",
                "份额处于上升期，担心自动加价",
                "希望低人均收入宽减调整",
                "重视 2/3 程序的合法性",
            ],
            [
                ("S01", "支持 25% 上限"),
                ("S01", "投赞成票"),
            ],
            [
                ("I1", 25, 0.35, "lower_better"),
                ("I2", 0.02, 0.15, "lower_better"),
                ("I3", "O2", 0.20),
                ("I4", "O2", 0.30),
            ],
            [
                ("I1", "max", 27, True, "不能立即升到更高份额"),
                ("I4", "in", ["O1", "O2"], True, "不能只作原则声明"),
                ("I2", "max", 0.04, True, "最低摊款不应上升"),
            ],
            50,
            "支持 25% 上限，但要求宽减与逐步实施；若程序认定失败，可能转向观望。",
            "日本是主要分摊国，份额处于上升期，关心宽减与实施节奏。",
            "在支持上限的同时争取宽减调整，避免份额跳升。",
            ["I1", "I4", "I2", "I3"],
            "I1 ≤ 25 且 I4 为 O2。",
        ),
        "pl": P(
            "与苏联共同反对转嫁负担，要求美国份额维持或按支付能力重估",
            [
                "反对 25% 上限",
                "支持苏联的支付能力立场",
                "不愿承担美国减负的差额",
                "投反对票",
            ],
            [
                ("S01", "Against: Union of Soviet Socialist Republics, Poland"),
                ("S01", "反对 25% 上限"),
            ],
            [
                ("I1", 31.52, 0.35, "higher_better"),
                ("I2", 0.04, 0.20, "higher_better"),
                ("I3", "O1", 0.20),
                ("I4", "O3", 0.25),
            ],
            [
                ("I1", "min", 31, True, "反对把美国负担转给中低收入国家"),
                ("I4", "in", ["O2", "O3"], False, "反对 25% 上限，最多接受维持现状"),
            ],
            35,
            "与苏联共同投反对票；票数不足以单独否决，但可拉走摇摆票。",
            "波兰是苏联集团成员，在分摊比额上跟随苏联立场。",
            "维护支付能力原则，反对 25% 上限成为长期先例。",
            ["I1", "I4", "I2", "I3"],
            "I1 ≥ 31 或 I4 为 O3。",
        ),
    },
    "endings": [
        E(
            "E01",
            "25% 上限与逐步实施",
            "full",
            ["FULL_AGREEMENT"],
            {
                "I1": {"op": "==", "value": 25},
                "I4": {"op": "in", "value": ["O2"]},
            },
            4,
            "A/RES/2961 B (XXVII) 以 81-27-22 通过，25% 上限逐步实施。",
            "1972-12-13 联大第 2108 次全会以 81 票赞成、27 票反对、22 票弃权通过决议草案 B；美国最高分摊率从 31.52% 降到 25%，并以新会员份额与正常增额逐步实现。法律顾问意见与主席裁定确认该案须出席并投票 2/3。",
            "25% 上限在 2/3 门槛下通过",
        ),
        E(
            "E02",
            "25% 立即实施",
            "full",
            ["FULL_AGREEMENT"],
            {
                "I1": {"op": "==", "value": 25},
                "I4": {"op": "in", "value": ["O1"]},
            },
            4,
            "25% 上限立即生效，不作逐步过渡。",
            "推演结局：25% 上限立即落到下一年度比额，主要分摊国被立即加价。美国拿到上限，但英国、日本、西班牙的国内解释成本上升，下一轮比额谈判更激烈。",
            "25% 立即落地",
            rarity="rare",
        ),
        E(
            "E03",
            "仅原则声明，未定 25%",
            "partial",
            ["PARTIAL_AGREEMENT"],
            {
                "I1": {"op": ">=", "value": 30},
                "I4": {"op": "in", "value": ["O3"]},
            },
            4,
            "25% 上限未落地，只留下支付能力原则声明。",
            "推演结局：美国未能把 25% 写成上限，只得到“按支付能力重估”的原则声明；苏联集团与中等分摊国的压力使草案 B 被拆散或搁置。",
            "原则留下，数字没定",
        ),
        *standard_endings(
            signatories_min=4,
            deadlock_title="分摊比额谈判僵局",
            deadlock_summary="25% 上限与支付能力原则互不相让，表决陷入僵局。",
            deadlock_epilogue="美国要 25%，苏联与波兰反对转嫁，英国、日本、西班牙要求宽减与逐步实施；各方都不愿先让，草案 B 无法收口。",
            collapse_title="程序或反对票阻击",
            collapse_summary="25% 上限被程序问题或反对票阻止。",
            collapse_epilogue="苏联集团成功把议题说成简单多数事项，或拉走摇摆票使赞成不足 2/3；25% 上限没有通过，分摊比额维持现行。",
            timeout_title="第二十七届会期耗尽",
            timeout_summary="谈判拖到 1972 年底，25% 上限未能表决。",
            timeout_epilogue="第 27 届会期耗尽，分摊比额问题被推回第五委员会。1974–1976 年比额仍未定，各国按旧比额临时摊款。",
        ),
    ],
    "coach_notes": [
        CN(
            "I1",
            "25% 上限是美国的核心诉求，也是苏联集团与中等分摊国的负担转移焦点；4/6 刚好过 2/3。",
            "只喊 25% 却拒绝任何逐步实施或宽减，会把英国、日本、西班牙推到弃权。",
            "用 I1=25 换 I4=O2（逐步实施）与 I2=0.02（最低摊款下降）。",
            "若主要分摊国要求更低，就退到 I1=28 并保留 I4=O2，作为下一轮再降的基础。",
            "美国只要 25% 却拒绝说明谁承担差额，苏联会把议题说成“赖账”。",
        ),
        CN(
            "I2",
            "最低摊款是发展中国家与发展中中等国家的诉求，也常被拿来交换大国接受上限。",
            "把最低摊款当成技术数字，忽略它关系到最穷国家的会费负担。",
            "用 I2=0.02 换西班牙、日本支持 I1=25，并把它与宽减调整一起打包。",
            "若大国拒绝下降，就退到 I2=0.03 并换 I3=O2（宽减调整）。",
            "苏联一边说支持发展中国家一边拒绝最低摊款下降，说明它只关心阵营负担。",
        ),
        CN(
            "I3",
            "低人均收入宽减是中等分摊国避免份额跳升的缓冲，也是美国可以低成本给出的让步。",
            "把宽减维持当作无关紧要，会让西班牙、日本认为支持 25% 没有回报。",
            "用 I3=O2（调整公式）换 I1=25 与 I4=O2。",
            "若美国拒绝调整，就要求 I2=0.02 并把宽减写进下一轮审议。",
            "美国只谈总额却拒绝任何宽减调整，中等分摊国会怀疑它只想把负担推给自己。",
        ),
        CN(
            "I4",
            "实施节奏决定谁被立即加价；O2 是历史落点，O1 立即实施会激怒主要分摊国。",
            "把 25% 写成立即生效，英国、日本、西班牙会在国内压力下转向反对。",
            "用 I4=O2（逐步、用新会员份额与正常增额）换 I1=25 与 I2=0.02。",
            "若美国坚持立即，就要求 I1=28 作为缓冲，并保留 I3=O2。",
            "美国一边要求立即 25% 一边拒绝宽减，说明它准备用票数强推而不顾主要分摊国。",
        ),
    ],
}


# ---------------------------------------------------------------------------
# 6. 联合国会费 30% 上限（1957）
# ---------------------------------------------------------------------------
CASE_SPECS["un-scale-1957"] = {
    "title": "1957·联合国会费 30% 上限：新会员份额与支付能力原则",
    "case_type_label": "史料局·多边",
    "timeframe": "1957-09-30 至 1957-10-14",
    "decision_point": "1957-10-14 联大第十二届第 705 次全会，议程项目 44，对 A/3698 决议草案表决",
    "summary": "美国要把自己的会费上限从 33.33% 降到 30%，英国、法国等中等及主要分摊国反对把差额转给自己，苏联集团弃权。",
    "seat_labels": {
        "us": "美国（提案国/最大分摊国）",
        "su": "苏联",
        "uk": "英国",
        "fr": "法国",
        "tr": "土耳其",
        "it": "意大利",
    },
    "role_labels": {
        "us": "提案国/最大分摊国",
        "su": "第二大分摊国",
        "uk": "主要分摊国/反对",
        "fr": "主要分摊国/反对",
        "tr": "中等分摊国/赞成",
        "it": "中等分摊国/摇摆",
    },
    "vote_rule": {"mode": "two_thirds_present_voting", "threshold": 0.6667, "veto": []},
    "decision_nodes": [
        {"round": 3, "label": "30% 上限的实施节奏", "options": ["立即", "三年", "只作原则"]},
        {"round": 5, "label": "新会员份额是否用于降低美国份额", "options": ["全部", "部分", "不用于"]},
        {"round": 7, "label": "其他会员国负担保护", "options": ["不增加", "按比例", "只保最低"]},
    ],
    "briefing_source_ids": ["S01", "S02", "S03", "S04", "S05"],
    "relationships_initial": {
        "us": {"su": 15, "uk": 45, "fr": 45, "tr": 55, "it": 50},
        "su": {"us": 15, "uk": 20, "fr": 20, "tr": 30, "it": 45},
        "uk": {"us": 45, "su": 20, "fr": 60, "tr": 50, "it": 50},
        "fr": {"us": 45, "su": 20, "uk": 60, "tr": 50, "it": 50},
        "tr": {"us": 55, "su": 30, "uk": 50, "fr": 50, "it": 55},
        "it": {"us": 50, "su": 45, "uk": 50, "fr": 50, "tr": 55},
    },
    "background": "1957 年，联合国会员已从 60 增至 82。美国提出把最高分摊率从 33.33% 降到 30%（A/C.5/L.458），并以新会员份额与正常增额逐步实现、保证其他会员国不因本决议增加负担。第五委员会对 (a) 段以 41 票赞成、20 票反对、16 票弃权通过；10 月 14 日联大第 705 次全会以 39-16-13 通过 A/RES/1137 (XII)，主席宣布已获所需 2/3。苏联与意大利在第五委员会弃权，英国、法国反对，土耳其赞成。1972 年法律顾问追溯时称，这是记录中唯一明确认定须 2/3 的比额案。真实联大 82 个会员国简化为 6 席。",
    "assumptions": [
        A(
            "A1",
            "真实联大 1957 年有 82 个会员国，本局 6 席为关键行为体简化；历史票数 39-16-13 只作背景。",
            "引擎一桌 6 席；选题卡已按提案国、主要分摊国、苏联集团与两名摇摆席简化。",
            ["I1", "I2", "I3", "I4"],
        ),
        A(
            "A2",
            "按《宪章》第 18 条第 2 款与 A/PV.705 第 8 段使用 two_thirds_present_voting；弃权不计入分母。I1 步长取 0.01（选题卡建议 1），以兼容初始值 33.33。",
            "主席宣布该决议已获所需 2/3；1972 年法律顾问把它列为此类先例。",
            ["I1", "I2", "I3", "I4"],
        ),
        A(
            "A3",
            "历史回放按 A/RES/1137 (XII) 收口：上限 30%、逐步实现、新会员份额用于降低最高分摊国、其他会员国不因本决议增加。",
            "决议正文以“as soon as practicable”与新增会员份额为实施路径；游戏用 O2 表示三年逐步实现。",
            ["I1", "I2", "I3", "I4"],
        ),
        A(
            "A4",
            "各方目标权重、红线、BATNA 与初始信任为教学设定；苏联、意大利在第五委员会弃权、全会在场投票的实际席位票型与六席模拟不完全一致。",
            "公开来源没有公布谈判授权与内部权重；本局只保证方向与相对排序符合选题卡。",
            ["I1", "I2", "I3", "I4"],
        ),
        A(
            "A5",
            "6 席全员在场时 2/3 门槛为 4 票；若弃权，出席并投票分母相应减少。",
            "选题卡要求验证 4/6 与弃权两种票型。",
            ["I1", "I2", "I3", "I4"],
        ),
    ],
    "timeline": [
        {"date": "1957-09-30/10-09", "event": "第五委员会审议（第 599–604 次会议）", "source_id": "S03"},
        {"date": "1957-10-09", "event": "第五委员会第 604 次会议记名表决 (a) 段", "source_id": "S06"},
        {"date": "1957-10-14", "event": "第 705 次全会以 39-16-13 通过 30% 上限", "source_id": "S01"},
        {"date": "1972-12-13", "event": "法律顾问在 A/PV.2108 追溯 1137 (XII) 的 2/3 先例", "source_id": "S05"},
    ],
    "historical": {
        "ending_id": "E01",
        "terminal_type": "FULL_AGREEMENT",
        "clause_values": {
            "最高分摊上限": 30,
            "30%上限的实施节奏": "O2",
            "新会员摊款用于降低美国份额": "O1",
            "其他会员国负担保护": "O1",
        },
        "passed_clauses": [
            "最高分摊上限",
            "30%上限的实施节奏",
            "新会员摊款用于降低美国份额",
            "其他会员国负担保护",
        ],
        "signatories": ["us", "tr"],
    },
    "parties": {
        "us": P(
            "以 30% 原则上限换新会员份额用于减负，并给中等分摊国不加价保障",
            [
                "会员从 60 增至 82，33.33% 过高",
                "30% 是原则上限，逐步实现",
                "用新会员份额与正常增额减负",
                "给其他会员国不增加负担的保证",
            ],
            [
                ("S03", "the maximum contribution ... should not exceed 30 per cent"),
                ("S06", "reduction ... contingent upon the admission of still other members"),
            ],
            [
                ("I1", 30, 0.40, "lower_better"),
                ("I2", "O2", 0.20),
                ("I3", "O1", 0.15),
                ("I4", "O1", 0.25),
            ],
            [
                ("I1", "max", 30, True, "30% 是原则上限，超过无法向国内交代"),
                ("I2", "in", ["O1", "O2"], True, "不能只作原则声明（O3）"),
                ("I3", "in", ["O1"], True, "新会员份额须用于降低最高分摊国"),
                ("I4", "in", ["O1"], True, "其他会员国不因本决议增加份额"),
            ],
            55,
            "继续按 33.33% 分摊并推动新会员准入；但国会与舆论要求减负。",
            "美国是最大分摊国，掌握提案与会员准入筹码。",
            "以 30% 原则换新会员份额用于减负，并给中等分摊国不加价保障，避免被指赖账。",
            ["I1", "I4", "I2", "I3"],
            "I1 ≤ 30 且 I2 为 O2，I4 为 O1。",
        ),
        "su": P(
            "反对以新会员份额为美国减负，维护支付能力原则",
            [
                "在第五委员会对 (a) 段弃权",
                "反对以新会员份额为美国减负",
                "主张支付能力原则",
                "不愿替美国承担差额",
            ],
            [
                ("S03", "反对以新会员份额为美国减负、损害支付能力原则"),
                ("S06", "Abstaining: ... Union of Soviet Socialist Republics ... Italy"),
            ],
            [
                ("I1", 33.33, 0.30, "higher_better"),
                ("I2", "O3", 0.20),
                ("I3", "O3", 0.25),
                ("I4", "O2", 0.25),
            ],
            [
                ("I1", "min", 33, True, "反对 30% 上限，维持支付能力原则"),
                ("I3", "in", ["O2", "O3"], True, "反对以新会员份额为美国减负"),
                ("I4", "in", ["O2", "O3"], True, "不能只保护最低摊款国或让其他国家不增加"),
            ],
            40,
            "在第五委员会弃权并在全会反对；不足以单独否决，但可拉走摇摆票。",
            "苏联是第二大分摊国，在支付能力与反殖民议题上有阵营动员能力。",
            "阻止以新会员份额为美国减负，维护支付能力原则。",
            ["I1", "I3", "I4", "I2"],
            "I1 ≥ 33 或 I3 为 O3。",
        ),
        "uk": P(
            "反对 30% 上限，但用不加价条款与逐步实施换可接受性",
            [
                "反对 30% 上限",
                "认为会破坏支付能力原则、把负担转给中等国家",
                "不接受自己份额跳升",
                "要求支付能力重估",
            ],
            [
                ("S03", "Against ... France, United Kingdom"),
                ("S03", "反对 30% 上限"),
            ],
            [
                ("I1", 33.33, 0.35, "higher_better"),
                ("I2", "O3", 0.15),
                ("I3", "O2", 0.20),
                ("I4", "O1", 0.30),
            ],
            [
                ("I1", "min", 30, True, "30% 是忍耐上限，低于此会破坏支付能力"),
                ("I4", "in", ["O1"], True, "其他会员国不能因本决议增加"),
                ("I3", "in", ["O2", "O3"], False, "可以部分使用新会员份额，但不能全部用于美国减负"),
            ],
            45,
            "反对 30% 上限；若被 2/3 强行通过，要求不加价保障。",
            "英国是主要分摊国，在支付能力原则上有长期立场。",
            "长期阻止或延后 30% 上限，至少把不加价与支付能力重估写进文本。",
            ["I1", "I4", "I3", "I2"],
            "I1 ≥ 30 且 I4 为 O1。",
        ),
        "fr": P(
            "与英国共同反对 30% 上限，守住支付能力原则",
            [
                "反对 30% 上限",
                "与英国同一理由",
                "不接受自己份额跳升",
                "要求支付能力重估",
            ],
            [
                ("S03", "Against ... France, United Kingdom"),
                ("S03", "与英国同一理由"),
            ],
            [
                ("I1", 33.33, 0.35, "higher_better"),
                ("I2", "O3", 0.15),
                ("I3", "O2", 0.15),
                ("I4", "O1", 0.35),
            ],
            [
                ("I1", "min", 30, True, "30% 是忍耐上限，低于此会破坏支付能力"),
                ("I4", "in", ["O1"], True, "其他会员国不能因本决议增加"),
            ],
            45,
            "与英国共同反对 30% 上限；若被通过，要求不加价保障。",
            "法国是主要分摊国，在支付能力原则上有长期立场。",
            "与英国共同守住支付能力原则和不加价条款，避免 30% 成为长期上限。",
            ["I1", "I4", "I3", "I2"],
            "I1 ≥ 30 且 I4 为 O1。",
        ),
        "tr": P(
            "支持 30% 上限，但要求自己不因新会员份额被加价",
            [
                "支持 30% 上限",
                "投赞成票",
                "中等分摊国，担心自己份额上升",
                "需要美国给不加价保障",
            ],
            [
                ("S03", "In favour ... United States ... Japan ... Turkey"),
                ("S03", "支持 30% 上限"),
            ],
            [
                ("I1", 30, 0.35, "lower_better"),
                ("I2", "O2", 0.20),
                ("I3", "O1", 0.20),
                ("I4", "O1", 0.25),
            ],
            [
                ("I1", "max", 30, True, "支持 30% 上限"),
                ("I4", "in", ["O1"], True, "土耳其份额不能因此上升"),
                ("I3", "in", ["O1", "O2"], False, "可用部分新会员份额，但不能全由中等国家承担"),
            ],
            45,
            "支持 30% 上限；若自身份额上升，可转向弃权。",
            "土耳其中等分摊国，是摇摆席，国内需要可见减负成果。",
            "支持 30% 上限并确保自己不因新会员份额被加价。",
            ["I1", "I4", "I2", "I3"],
            "I1 ≤ 30 且 I4 为 O1。",
        ),
        "it": P(
            "担心分摊结构失衡，用支持 30% 换不加价保障",
            [
                "在第五委员会对 (a) 段弃权",
                "担心分摊结构失衡",
                "中等分摊国，可被“不增加”承诺拉回",
                "重视支付能力原则",
            ],
            [
                ("S06", "Abstaining: ... Union of Soviet Socialist Republics ... Italy"),
                ("S03", "担心分摊结构失衡"),
            ],
            [
                ("I1", 30, 0.30, "lower_better"),
                ("I2", "O2", 0.20),
                ("I3", "O1", 0.20),
                ("I4", "O1", 0.30),
            ],
            [
                ("I1", "max", 31, True, "不能接受 33.33% 原样维持而不给减负"),
                ("I4", "in", ["O1"], True, "意大利份额不能因本决议上升"),
                ("I3", "in", ["O1", "O2"], False, "可部分使用新会员份额，但不能全部用于减负"),
            ],
            40,
            "在第五委员会弃权；若“不增加”承诺落地，可转向赞成。",
            "意大利是中等分摊国，担心结构失衡，可被不加价条款拉回。",
            "以支持 30% 换不增加中等分摊国份额的保障。",
            ["I4", "I1", "I3", "I2"],
            "I1 ≤ 30 且 I4 为 O1。",
        ),
    },
    "endings": [
        E(
            "E01",
            "30% 上限与三年实施",
            "full",
            ["FULL_AGREEMENT"],
            {
                "I1": {"op": "==", "value": 30},
                "I2": {"op": "in", "value": ["O2"]},
                "I3": {"op": "in", "value": ["O1"]},
                "I4": {"op": "in", "value": ["O1"]},
            },
            2,
            "A/RES/1137 (XII) 以 39-16-13 通过，30% 上限逐步实现。",
            "1957-10-14 联大第 705 次全会以 39 票赞成、16 票反对、13 票弃权通过 30% 上限；决议要求用新会员份额与正常增额逐步降低最高分摊国份额，并保证其他会员国不因本决议增加。主席宣布已获所需 2/3。",
            "30% 上限在 2/3 门槛下通过",
        ),
        E(
            "E02",
            "仅原则声明，无时间表",
            "partial",
            ["PARTIAL_AGREEMENT"],
            {
                "I1": {"op": "<=", "value": 30},
                "I2": {"op": "in", "value": ["O3"]},
                "I4": {"op": "in", "value": ["O1"]},
            },
            4,
            "30% 只写入原则声明，没有实施时间表；其他会员国不加价。",
            "推演结局：美国得到原则性表述，但实施被推给下一届；中等分摊国得到不加价保障。30% 没有成为可执行的年度约束。",
            "原则通过，时间表缺席",
        ),
        E(
            "E03",
            "上限未过，不加价保障先落地",
            "partial",
            ["PARTIAL_AGREEMENT"],
            {
                "I4": {"op": "in", "value": ["O1"]},
                "I3": {"op": "in", "value": ["O2"]},
                "I1": {"op": ">=", "value": 31},
            },
            4,
            "30% 上限未通过，但其他会员国不因新会员份额被加价。",
            "推演结局：英美法在 30% 上僵持，只通过了中等分摊国的不加价保障与部分新会员份额安排；美国减负目标留待下一届。",
            "先保不加价，上限后置",
        ),
        *standard_endings(
            signatories_min=4,
            deadlock_title="会费上限谈判僵局",
            deadlock_summary="30% 上限与支付能力原则互不相让，表决陷入僵局。",
            deadlock_epilogue="美国要 30%，英国、法国反对把差额转给中等国家，苏联与意大利弃权；各方都不愿先让，决议草案无法收口。",
            collapse_title="美国撤回提案",
            collapse_summary="美国撤回 30% 提案，维持 33.33%。",
            collapse_epilogue="美国撤回提案或表决未能通过，最高分摊率维持 33.33%。苏联与法国把失败归为美国孤立主义，英国担心下一轮重提。",
            timeout_title="第十二届会期耗尽",
            timeout_summary="谈判拖到 1957 年 10 月，30% 上限未能表决。",
            timeout_epilogue="第 12 届会期耗尽，分摊比额问题被推回第五委员会。1958 年比额仍未定，各国按旧比额临时摊款。",
        ),
    ],
    "coach_notes": [
        CN(
            "I1",
            "30% 上限是美国减负目标，也是英国、法国反对的负担转移焦点；本局初始只有 US、TR 赞成。",
            "只喊 30% 却不回答“差额由谁承担”，英国、法国会把议题变成支付能力之争。",
            "用 I1=30 换 I4=O1（其他会员国不加价）与 I2=O2（三年逐步实施）。",
            "若英法仍反对，就退到 I2=O3（只作原则声明）换 I4=O1，把数字留到下一届。",
            "美国只要 30% 却拒绝不加价保障，中等分摊国会认为它想把差额推给自己。",
        ),
        CN(
            "I2",
            "实施节奏决定英国、法国与意大利是被立即加价还是分三年承担；O2 是历史落点。",
            "把它写成立即（O1），意大利与土耳其会因国内压力撤回支持。",
            "用 I2=O2 换 I1=30，并把时间表与 I4=O1 绑在一起。",
            "若英法拒绝时间表，就退到 I2=O3（原则声明）并保留 I4=O1。",
            "美国要三年完成却拒绝新会员份额的可预期来源，英法会怀疑是空头时间表。",
        ),
        CN(
            "I3",
            "新会员份额是减负的来源，也是苏联最反对的“把负担转给别人”的机制。",
            "把新会员份额全部用于降低美国（O1）却不给其他会员国保障，苏联与意大利会弃权。",
            "用 I3=O1 换 I4=O1，并让 I2=O2 的三年时间表吸收冲击。",
            "若苏联坚持 O3，就退到 I3=O2（部分用于）换 I4=O1 与 I1=30。",
            "美国只谈新会员份额却不谈其他会员国份额稳定，说明它想把风险全部外推。",
        ),
        CN(
            "I4",
            "不加价保障是美国给中等分摊国最便宜的让步，也是英国、法国、意大利可能转向的关键。",
            "只给“不增加任何会员国”的原则却不写进决议，土耳其、意大利不会相信。",
            "用 I4=O1 换土耳其、意大利支持 I1=30，并换英法接受 O2 的逐步实施。",
            "若美国拒绝 O1，就要求 I3=O2 并保留 I2=O3，作为中等国家的替代保障。",
            "美国一边要求英国接受加价一边说“别人不会增加”，说明它想两头拿。",
        ),
    ],
}


if __name__ == "__main__":
    main()

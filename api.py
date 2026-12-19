from __future__ import annotations

import copy
import dataclasses
import json
import math
import os
import re
import sys
import threading
import traceback
import uuid
from dataclasses import dataclass, field
from datetime import datetime
from enum import Enum
from pathlib import Path
from types import SimpleNamespace
from typing import Any, Literal

import neg_cli as neg
import session_store
from fastapi import Body, FastAPI, Query, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from jsonschema import Draft202012Validator
from pydantic import BaseModel, ConfigDict, Field, model_validator
from starlette.concurrency import run_in_threadpool
from starlette.exceptions import HTTPException as StarletteHTTPException

BASE_DIR = Path(__file__).resolve().parent

# B→C 场景转换的唯一实现在成员C 的 load_scenario_bridge（委托 adapter/），
# 位于引擎目录内，需先把该目录加入 sys.path。
ENGINE_DIR = BASE_DIR / "C 11.12 三指数"
if str(ENGINE_DIR) not in sys.path:
    sys.path.insert(0, str(ENGINE_DIR))

from load_scenario_bridge import (
    ENGINE_ROOT,
    debrief_for,
    evaluate_for,
    load_scenario,
    make_scenario,
    submit_for,
)
from adapter import ScenarioContractError, adapt_scenario

from engine.core import IllegalDebriefAccess, RulesEngine
from engine.endings import resolve_ending
from engine.indices import initial_indices, score as clause_score, utility as package_utility
from engine.state import NegotiationState, Offer
from engine.terminal import TERMINAL_TYPES
from engine.validator import ERRORS as ENGINE_ERRORS
from engine.validator import OFFER_ACTIONS
from engine.validator import apply_patch as engine_apply_patch
from engine.validator import effective_plan as engine_effective_plan
from engine.validator import is_redline_violation, is_soft_redline_violation
from engine.validator import redline_violations, soft_redline_violations
from engine.validator import validate_action as validate_engine_action

import clause_flow
import card_ledger
import darkline_contract
import darkline_rules
import neg_events
import negotiation_rules
import offline_opponent
import prompt_context
from prompt_context import build_scenario_prompt
from scenario_overrides import apply_overrides, role_clause

# 默认场景：芯片出口管制。原 `ai_governance` 手写场景已下线——它的条款
# （全球算力资源分配等）不在任何交付场景里，却霸占着「不传 scenario_path」
# 时的默认位置，导致演示与测试都在跑一套已经没有资料支撑的题材。
# 现在默认值指向 B 交付的真实场景，与 README 的演示脚本、smoke_online 同源。
DEFAULT_SCENARIO_PATH = (
    BASE_DIR / "scenario agent v2" / "data" / "scenarios" / "main_chip_controls.json"
)
# 交付里内置的场景都在这一个目录：/session 只拿到 scenario_id 时按 id 反查文件。
# 前端起手式的「议题 → 场景」映射就靠它（芯片 / 数字服务税 / 无 ZOPA 变体）。
SCENARIO_DIR = BASE_DIR / "scenario agent v2" / "data" / "scenarios"
CASES_DIR = BASE_DIR / "cases"
CASE_SCENARIO_IDS = {"chip-2025": "scn-chip-controls-0001"}
_SCENARIO_PATH_CACHE: dict[str, "Path"] = {}


def load_case(case_id: str) -> dict:
    if not isinstance(case_id, str) or not re.fullmatch(r"[a-z0-9-]+", case_id):
        raise ApiError(400, "INVALID_CASE_ID", "case_id 只能包含小写字母、数字和连字符。")
    path = CASES_DIR / case_id / "case.json"
    if not path.exists():
        raise ApiError(404, "CASE_NOT_FOUND", f"案例 {case_id!r} 不存在。")
    try:
        data = json.loads(path.read_text(encoding="utf-8-sig"))
    except (OSError, UnicodeError, json.JSONDecodeError) as exc:
        raise ApiError(500, "CASE_CORRUPT", f"案例 {case_id!r} 无法读取：{exc}")
    if not isinstance(data, dict):
        raise ApiError(500, "CASE_CORRUPT", f"案例 {case_id!r} 顶层必须是对象。")
    return data


_ENDING_TERMINAL_ALIASES = {
    "WALK_AWAY": "WITHDRAWAL",
    "WITHDRAWAL": "WITHDRAWAL",
    "TIMEOUT": "ROUNDS_EXHAUSTED",
    "ROUNDS_EXHAUSTED": "ROUNDS_EXHAUSTED",
}


def case_endings(case_data: dict) -> list[dict]:
    """把案例包 `endings[]` 转成引擎结局表形状。

    只做口径对齐，不改判定数值：
    - `ending_id` → `id`，summary 缺失时退回 epilogue；
    - condition.clauses 的键在案例包里是 issue_id（I1…），引擎按条款名比对；
    - 案例终局别名（WALK_AWAY / TIMEOUT）映射到引擎 TERMINAL_TYPES。
    """
    issues = {
        issue.get("issue_id"): issue.get("name")
        for issue in case_data.get("issues") or []
        if isinstance(issue, dict) and issue.get("issue_id") and issue.get("name")
    }
    endings: list[dict] = []
    for entry in case_data.get("endings") or []:
        if not isinstance(entry, dict):
            continue
        ending_id = entry.get("ending_id") or entry.get("id")
        if not isinstance(ending_id, str) or not ending_id:
            continue
        raw_condition = entry.get("condition")
        condition: dict | None = None
        if isinstance(raw_condition, dict):
            condition = copy.deepcopy(raw_condition)
            terminals = condition.get("terminal")
            if isinstance(terminals, str):
                terminals = [terminals]
            if isinstance(terminals, list):
                condition["terminal"] = [
                    _ENDING_TERMINAL_ALIASES.get(str(item), str(item))
                    for item in terminals
                ]
            clauses = condition.get("clauses")
            if isinstance(clauses, dict):
                condition["clauses"] = {
                    issues.get(name, name): copy.deepcopy(rule)
                    for name, rule in clauses.items()
                }
            elif isinstance(clauses, list):
                condition["clauses"] = [issues.get(name, name) for name in clauses]
            if condition.get("indices") is None:
                condition["indices"] = {}
            if condition.get("flags") is None:
                condition["flags"] = []
        endings.append(
            {
                "id": ending_id,
                "title": str(entry.get("title") or ending_id),
                "type": entry.get("type"),
                "condition": condition,
                "summary": str(entry.get("summary") or entry.get("epilogue") or ""),
                "unlock_hint": entry.get("unlock_hint"),
                "rarity": entry.get("rarity"),
            }
        )
    return endings


def case_public_facts(case_data: dict) -> list[dict]:
    """把案例包的 ``facts[]`` 投影成 prompt 可引用的公开事实。

    ``facts`` 是内容包的主字段，但旧版场景只认带 ``source`` 对象的
    ``public_facts``；此前案例包没有写后一个字段，导致六方会谈等案例的
    AI prompt 虽然有“可引用的事实”小节，实际一条事实都没有。这里把
    ``facts[].source_id`` 补成 ``source``，让各方在谈判时能带着出处说话。
    """
    explicit = case_data.get("public_facts")
    if isinstance(explicit, list) and explicit:
        return copy.deepcopy(explicit)
    sources = {
        source.get("source_id"): source
        for source in case_data.get("sources") or []
        if isinstance(source, dict) and isinstance(source.get("source_id"), str)
    }
    out: list[dict] = []
    for fact in case_data.get("facts") or []:
        if not isinstance(fact, dict):
            continue
        item = copy.deepcopy(fact)
        source = sources.get(item.get("source_id"))
        if source:
            item["source"] = {
                key: copy.deepcopy(source[key])
                for key in ("source_id", "name", "url", "published_at", "confidence")
                if key in source
            }
        out.append(item)
    return out


def apply_case_metadata(scenario: dict, case_data: dict, actors: list[str]) -> dict:
    """把案例级元数据挂到引擎场景上（结局表、投票规则、事件、公开事实与来源）。"""
    meta = case_data.get("meta") or {}
    scenario["case_id"] = meta.get("case_id")
    scenario["vote_rule"] = copy.deepcopy(meta.get("vote_rule") or {})
    scenario["endings"] = case_endings(case_data)
    scenario["case_events"] = copy.deepcopy(case_data.get("events") or [])
    # 自动推演的历史复刻：meta.historical 给出「历史真结局 + 历史最终条款」，
    # timeline 单独作为历史时间线卡展示。没有 historical 的案例（如 chip-2025
    # 「史料局·推演」）不启用，自动推演继续走原来的 AI 对 AI 路径。
    historical = meta.get("historical")
    if isinstance(historical, dict) and isinstance(historical.get("ending_id"), str):
        scenario["history_replay"] = copy.deepcopy(historical)
        timeline = [
            entry for entry in (case_data.get("timeline") or [])
            if isinstance(entry, dict)
        ]
        scenario["history_timeline"] = copy.deepcopy(timeline)
        scenario["history_events"] = [
            {
                "event_id": f"T{index + 1:02d}",
                "kind": "timeline",
                "title": f"历史时间线 · {entry.get('date') or ''}".rstrip(" ·"),
                "text": str(entry.get("event") or ""),
                "date": entry.get("date"),
                "actors": [],
                "issue_ids": [],
                "source_id": entry.get("source_id"),
                "effects": {},
            }
            for index, entry in enumerate(timeline)
        ]
    scenario["public_facts"] = case_public_facts(case_data)
    public_source_fields = (
        "source_id", "name", "issuer", "published_at", "confidence",
        "url", "quote", "locator",
    )
    scenario["case_sources"] = {
        source["source_id"]: {
            key: copy.deepcopy(source[key])
            for key in public_source_fields
            if key in source
        }
        for source in case_data.get("sources") or []
        if isinstance(source, dict) and isinstance(source.get("source_id"), str)
    }
    return scenario


def scenario_from_case(
    case_data: dict,
    player_seat: str,
    opponent_seat: str,
    actors: list[str] | None = None,
) -> dict:
    """把已冻结的案例包投影成 C 的规则引擎入参。

    12/10 阶段二起：案例有几个固定席位就装几个席位（六方装 6 方，由多边
    调度器逐席驱动）；双边仍只装 2 方。转换、校验和规则继续复用 C 的
    adapter / engine，这里不复制第二套规则。
    """
    meta = case_data.get("meta") or {}
    case_id = meta.get("case_id")
    party_by_id = {
        party.get("party_id"): party
        for party in case_data.get("parties") or []
        if isinstance(party, dict)
    }
    seat_ids = [
        seat.get("party_id")
        for seat in meta.get("seats") or []
        if isinstance(seat, dict) and seat.get("party_id")
    ]
    requested = [
        actor for actor in (actors or seat_ids) if isinstance(actor, str) and actor
    ]
    selected_ids = list(dict.fromkeys(requested + [player_seat, opponent_seat]))
    selected_ids = [actor for actor in selected_ids if actor in party_by_id]
    if len(selected_ids) > 2:
        ordered = [actor for actor in seat_ids if actor in selected_ids]
        selected_ids = ordered + [actor for actor in selected_ids if actor not in ordered]
    else:
        selected_ids = [player_seat, opponent_seat]
    selected = [party_by_id[actor] for actor in selected_ids]
    private_state = {
        party["party_id"]: copy.deepcopy(party.get("private") or {})
        for party in selected
    }
    raw = {
        "scenario_id": f"case-{case_id}",
        "title": meta.get("title") or case_id,
        "scenario_type": "hypothesis" if "推演" in (meta.get("case_type_label") or "") else "documented",
        "background": case_data.get("background") or "",
        "assumptions": copy.deepcopy(case_data.get("assumptions") or []),
        "parties": [
            {
                "party_id": party["party_id"],
                "name": party.get("name") or party["party_id"],
                "role_label": "我方" if party["party_id"] == player_seat else "对方",
                "public_position": (party.get("public") or {}).get("position") or "",
            }
            for party in selected
        ],
        "issues": copy.deepcopy(case_data.get("issues") or []),
        "public_facts": case_public_facts(case_data),
        "private_state_by_party": private_state,
        "max_rounds": meta.get("max_rounds") or 10,
        "terminal_rules": copy.deepcopy(case_data.get("terminal_rules") or {
            "allow_walk_away": True,
            "accept_requires_no_open_issue": True,
            "partial_agreement_allowed": True,
        }),
        "clause_roles": copy.deepcopy(case_data.get("clause_roles") or {}),
    }
    if case_data.get("index_rules"):
        raw["index_rules"] = copy.deepcopy(case_data["index_rules"])
    scenario = adapt_scenario(raw)
    return apply_case_metadata(scenario, case_data, selected_ids)


def briefing_sources(data: dict) -> list[dict]:
    """材料卡只出 3–5 条：优先显式精选，再按 A/B/C 置信级稳定排序。"""
    sources = [source for source in data.get("sources") or [] if isinstance(source, dict)]
    selected_ids = (data.get("meta") or {}).get("briefing_source_ids")
    if isinstance(selected_ids, list) and selected_ids:
        by_id = {source.get("source_id"): source for source in sources}
        selected = [by_id[source_id] for source_id in selected_ids if source_id in by_id]
    else:
        rank = {"A": 0, "B": 1, "C": 2}
        selected = sorted(sources, key=lambda source: rank.get(source.get("confidence"), 3))
    return copy.deepcopy(selected[:5])


def briefing_issues(data: dict) -> list[dict]:
    """棋盘卡只出公开条款定义，绝不下发各方 positions/redlines。"""
    allowed = ("issue_id", "name", "type", "unit", "options", "range", "initial", "description")
    return [
        {key: copy.deepcopy(issue[key]) for key in allowed if key in issue}
        for issue in data.get("issues") or []
        if isinstance(issue, dict)
    ]


def scenario_path_for_id(scenario_id: str) -> "Path | None":
    """按 scenario_id 在交付场景目录里找文件；找不到返回 None。

    早先 /session 不认 scenario_id，只认 scenario_path，于是前端选「数字服务税」
    （cnyeur）时只传 id，后端却拿默认芯片场景比对，必然 400 —— 议题明明有数据，
    却只能落到本地演示。这里补上按 id 反查，前端不用再自己拼路径。
    """
    if not isinstance(scenario_id, str) or not scenario_id:
        return None
    if scenario_id in _SCENARIO_PATH_CACHE:
        return _SCENARIO_PATH_CACHE[scenario_id]
    try:
        candidates = sorted(SCENARIO_DIR.glob("*.json"))
    except OSError:
        return None
    for path in candidates:
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        if isinstance(data, dict) and data.get("scenario_id") == scenario_id:
            _SCENARIO_PATH_CACHE[scenario_id] = path
            return path
    return None


def default_scenario_id() -> "str | None":
    """默认场景的 scenario_id：/session/compile 失败时给前端的兜底 id。"""
    try:
        data = json.loads(DEFAULT_SCENARIO_PATH.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None
    value = data.get("scenario_id") if isinstance(data, dict) else None
    return value if isinstance(value, str) and value else None


def _scenario_negotiability(scenario_path: "str | Path") -> dict | None:
    """建局时现算一次 ZOPA，给前端做「该局没有成交区间」的提示。

    只读场景文件、不碰引擎状态；算不出来就返回 None，
    宁可没有提示，也不能让提示把建局拖垮。
    """
    try:
        raw = json.loads(Path(scenario_path).read_text(encoding="utf-8-sig"))
    except (OSError, ValueError):
        return None
    if not isinstance(raw, dict) or not raw.get("issues"):
        return None
    _ensure_scenario_agent_importable()
    try:
        from agent.scenario.zopa import scenario_feasibility

        feasibility = scenario_feasibility(raw)
    except Exception:
        return None

    issue_names = {
        issue.get("issue_id"): issue.get("name")
        for issue in raw.get("issues") or []
        if isinstance(issue, dict)
    }
    party_names = {
        party.get("party_id"): party.get("name")
        for party in raw.get("parties") or []
        if isinstance(party, dict)
    }
    batna = {}
    for party_id, state in (raw.get("private_state_by_party") or {}).items():
        value = ((state or {}).get("batna") or {}).get("utility")
        if isinstance(value, (int, float)):
            batna[party_id] = value

    def _number(value) -> str:
        if isinstance(value, bool) or not isinstance(value, (int, float)):
            return str(value)
        return f"{value:g}"

    def _redline_text(redline: dict, issue: dict) -> str:
        op, value = redline.get("op"), redline.get("value")
        if op == "min":
            return f"不低于 {_number(value)}"
        if op == "max":
            return f"不高于 {_number(value)}"
        if op == "eq":
            return f"必须等于 {_number(value)}"
        if op == "in" and isinstance(value, list):
            labels = {
                option.get("option_id"): option.get("label")
                for option in issue.get("options") or []
                if isinstance(option, dict)
            }
            return "只能选 " + " / ".join(str(labels.get(item) or item) for item in value)
        return str(value)

    issue_by_id = {
        issue.get("issue_id"): issue
        for issue in raw.get("issues") or []
        if isinstance(issue, dict)
    }
    infeasible = set(feasibility.get("infeasible_issues") or [])
    hard_redlines = []
    for party_id, state in (raw.get("private_state_by_party") or {}).items():
        for redline in (state or {}).get("redlines") or []:
            if not isinstance(redline, dict) or not redline.get("hard"):
                continue
            issue_id = redline.get("issue_id")
            if issue_id not in infeasible:
                continue
            issue = issue_by_id.get(issue_id) or {}
            hard_redlines.append({
                "party": party_id,
                "issue_id": issue_id,
                "issue": issue.get("name"),
                "text": _redline_text(redline, issue),
                "reason": redline.get("reason") or "",
            })

    return {
        "zopa_exists": bool(feasibility.get("zopa_exists")),
        "infeasible_issues": [
            {"issue_id": issue_id, "name": issue_names.get(issue_id) or issue_id}
            for issue_id in feasibility.get("infeasible_issues") or []
        ],
        "hard_redlines": hard_redlines,
        "per_issue": feasibility.get("per_issue") or {},
        "batna": batna,
        "party_names": party_names,
    }


MY_ACTOR = "cn"
IDENTITY_FIELDS = ("action_id", "actor", "card_id")
TRANSPORT_FIELDS = ("client_action_id", "base_version")
ACTION_FIELDS = ("action_type", "offer_patch", "conditions", "expected_effect")
OPTIONAL_ACTION_FIELDS = ("effect_labels", "card_payload", "target_party_id", "asks")

# 行动卡 12·17：旧客户端/测试夹具可能不传 card_id。服务层在这里补一张
# 与 action_type 对应的默认行动卡，再由 negotiation_rules 做严格校验。
# 新界面不会走这条兼容分支（它总是显式提交 card_id）。
_DEFAULT_CARD_FOR_ACTION = {
    "offer": "declare_position",
    "counter_offer": "declare_position",
    "statement": "declare_position",
    "accept": "declare_position",
    "reject": "declare_position",
    "conditional_exchange": "declare_position",
    "final_offer": "final_plan",
    "probe": "probe",
    "silence": "strategic_silence",
}


def ensure_action_card(flat: dict) -> dict:
    """给缺省的 action_type 补上默认行动卡；walk_away 保持无卡。"""
    if not isinstance(flat, dict):
        return flat
    action_type = flat.get("action_type")
    if flat.get("card_id") or action_type == "walk_away":
        return flat
    card_id = _DEFAULT_CARD_FOR_ACTION.get(action_type)
    if not card_id:
        return flat
    flat["card_id"] = card_id
    # 旧承诺/程序卡把自由文本塞在 card_payload；新 7 卡里 generated 类卡
    # 不接受客户端载荷，补卡时顺手去掉，避免旧夹具被 CARD_PAYLOAD_FORBIDDEN 卡住。
    if action_type != "probe":
        flat.pop("card_payload", None)
    if action_type != "conditional_exchange":
        flat.pop("asks", None)
    return flat


def ensure_offer_change(flat: dict, engine: RulesEngine, actor: str) -> dict:
    """离线/自动席位：若报价 patch 相对自身当前立场没有变化，挪动一条条款。

    行动卡 12·17 起「无变化的重复报价」不再产生版本。自动席位的桥接方案在
    已经对齐后可能重复同一组取值；这里给它换一个合法且不触自身红线的取值，
    保证响应闭包不会因为重复旧立场而卡住。只在 AI/离线生成路径调用。
    """
    if not isinstance(flat, dict):
        return flat
    if flat.get("action_type") not in ("offer", "counter_offer"):
        return flat
    if flat.get("card_id") not in (None, "declare_position"):
        return flat
    patch = flat.get("offer_patch") or {}
    if not isinstance(patch, dict) or not patch:
        return flat
    all_positions = negotiation_rules._latest_offer_clauses(engine.state)
    current = all_positions.get(actor, {})
    changed = any(
        current.get(name) != (entry.get("option") if isinstance(entry, dict) else entry)
        for name, entry in patch.items()
    )
    if changed:
        return flat
    clauses = {
        clause.get("name"): clause
        for clause in engine.scenario.get("clauses") or []
        if isinstance(clause, dict) and clause.get("name")
    }
    for name in list(patch.keys()) or list(clauses.keys()):
        clause = clauses.get(name)
        if clause is None:
            continue
        old = current.get(name)
        # 优先靠拢其他席位的最新立场：真正的谈判推进，避免两边在桥接值附近来回振荡。
        for other in sorted(all_positions):
            if other == actor:
                continue
            candidate = all_positions.get(other, {}).get(name)
            if candidate is None or candidate == old:
                continue
            try:
                if is_redline_violation(clause, candidate, actor):
                    continue
            except Exception:
                pass
            if not negotiation_rules._option_type_ok(clause, candidate):
                continue
            fixed = copy.deepcopy(flat)
            fixed["offer_patch"] = {
                name: {"option": candidate, "note": "离线策略：向对方最新立场靠拢"}
            }
            return fixed
        alternatives: list = []
        if clause.get("type") == "numeric":
            low, high = clause.get("range") or [0, 100]
            step = clause.get("step") or 1
            base = old if isinstance(old, (int, float)) else clause.get("initial", low)
            if not isinstance(base, (int, float)):
                base = low
            for direction in (1, -1):
                candidate = base + direction * step
                if low <= candidate <= high:
                    alternatives.append(candidate)
        else:
            ids = [
                option.get("id")
                for option in clause.get("options") or []
                if isinstance(option, dict) and option.get("id") is not None
            ]
            if old in ids:
                start = ids.index(old)
                ordered = ids[start + 1 :] + ids[:start]
            else:
                ordered = ids
            alternatives.extend(option for option in ordered if option != old)
        for option in alternatives:
            try:
                if is_redline_violation(clause, option, actor):
                    continue
            except Exception:
                pass
            fixed = copy.deepcopy(flat)
            fixed["offer_patch"] = {
                name: {"option": option, "note": "离线策略：避免无变化的重复报价"}
            }
            return fixed
    return flat


def pick_action_fields(source: dict) -> dict:
    """提取行动字段：必填字段必取，可选字段有才带。"""
    picked = {k: source[k] for k in ACTION_FIELDS}
    picked["card_id"] = source.get("card_id")
    for key in OPTIONAL_ACTION_FIELDS:
        if source.get(key) is not None:
            picked[key] = source[key]
    return picked
PUBLIC_STATE_KEYS = (
    "session_id", "round", "phase", "my_offer", "opponent_offer",
    "open_issues", "action_history", "status", "mode",
    "clauses", "version", "action_points", "action_points_per_round",
    "action_points_left",
    "coach_advice", "available_cards", "pending_hint",
    "speaker_score",
    # 11/22：起手式选完场景后，谈判页要按场景标题/背景/轮数/席位渲染。
    # 幂等账本缓存的就是这份投影，键集必须同步扩，否则回放时被判非法。
    "scenario",
    # 11/22：三项指数（双方公开态势），谈判页两侧栏都要。
    "indices",
    # 11/23：突发事件卡。事件本身由 public_events 的 index_change 反推，
    # 这里只投影「已发生的卡 + 各方实际指数变化」，不另存事件表。
    "events",
    # 12/08：3.1 多边会话契约。以下 10 键与 PRD 6.2 一一对应，
    # 在旧 21 键之后追加，旧前端按键读取，无需同步升级。
    "case_id", "actors", "viewer", "seats", "signatures", "votes",
    "vote_rule", "ending_id", "side_talks", "ai_mode",
    # 12/11 修订：成对信任改为双边/多边都下发（冻结单 §1 的 31 键口径
    # 相应扩到 35 键，见交接_接口冻结回签_1208.md 12/11 修订段）。
    "relationships", "relationships_incoming", "relationship_levels", "relationship_deltas",
    # 12/11 阶段七（W2）：逐条款流程的双时间轴。global_round 整局递增、
    # clause_round 是当前条款内的轮次（12/12 起 5 只是上限）、clause 是条款状态
    # 与流程阶段分组。三键对所有会话都下发（双边同样走逐条款主流程）。
    "global_round", "clause_round", "clause",
    # 12/12 阶段十（W12）：场下关系图。所有 viewer 完全相同，只含 a / b / state
    # 三个键；交易内容一个字节都不进这里（否则第三方能直接归因违约）。
    "side_talk_links",
    # 12/17：暗线历史页的全轮次接触记录（只有 a / b / round / state，零内容）。
    # 与 side_talk_links 分开：关系图只亮当前轮，历史不能随换轮清空。
    "side_talk_history",
)
# 12/10 阶段二：只有多边会话追加的投影键。双边 12/11 起也下发成对信任
# （在 PUBLIC_STATE_KEYS 里），这里只剩多边特有的 4 键。
MULTIPARTY_STATE_KEYS = (
    "offers", "turn", "index_history", "vote_tally",
)
VOTE_VALUES = ("yes", "no", "abstain")
MULTIPARTY_MIN_ACTORS = 3
# 11/16 及以前的投影只有 9 个字段。旧幂等账本里的缓存投影无法按新契约回放，
# 加载时会被丢弃；旧意图号是前端已废弃的 `act-` 前缀，不会被再次提交。
IDEMPOTENCY_HEADER = "Idempotency-Key"

ACTION_SCHEMA = json.loads(
    (BASE_DIR / "action_schema.json").read_text(encoding="utf-8-sig")
)["schema"]
SCHEMA_VALIDATOR = Draft202012Validator(ACTION_SCHEMA)

PROMPT_MD = neg.load_prompt_markdown()
# 对手 System Prompt 一律由运行时场景生成（prompt_context.build_scenario_prompt）。
# 以前这里还缓存一份 agents.json._scenario 的手写 AI 治理 prompt，只服务默认场景；
# 默认场景换成芯片后，那条分支已删除，agent 键只用于校验与日志。
AGENTS = neg.load_agents()

MODEL_ERROR_DETAIL = "AI 对手暂时不可用或返回内容不合规，本轮未推进，请稍后重试。"
INTERNAL_ERROR_DETAIL = "服务内部错误，请稍后重试。"
SESSION_RECORD_ERROR_DETAIL = "会话记录无法恢复，自动推演已停止。"
AUTO_RECORD_INVALID_DETAIL = "自动推演会话记录不一致，已禁止自动推进。"
AUTO_INTERRUPTED_DETAIL = "上次自动推演在完成前中断，已恢复到最后已提交状态。"
AUTO_PAUSED_PERSISTENCE_DETAIL = "会话持久化失败，本轮未推进，可重试自动推演。"
AUTO_ERROR_PERSISTENCE_DETAIL = "会话持久化结果无法确认，已禁止自动推进。"
AUTO_STATUS_ERROR_DETAIL = "自动推演记录不可安全恢复，已禁止自动推进。"
PHASE_CLOSED_DETAIL = "谈判已结束，不能继续自动推进。"
# 12/11 阶段七（W3）：条款冻结后（第 5 轮末到表决结算前）不能再提交行动。
# 对外错误码仍是 ROUND_LOCKED（六码契约不扩），用 engine_error 区分具体原因。
CLAUSE_FROZEN_DETAIL = (
    "当前条款已冻结并进入表决，冻结期不能继续提交行动；"
    "请等待该项表决结算后再进入下一项。"
)
# 12/12（W5）：全部条款结算后进入最终确认 / 签署期，同样不接受行动与修改，
# 但这时唯一合法的动作是签署门（/sign），不是投票。
FINAL_REVIEW_BLOCKED_DETAIL = (
    "全部条款已结算，正在最终确认与整体签署；此时不能再提交谈判行动，"
    "请用 /sign 代表本方签署或拒签最终协议。"
)
SIGN_ALREADY_DECIDED_DETAIL = (
    "该席位已经对最终协议表过态（签署或拒签），不能改口；"
    "如需重谈请在最终确认之前提出，已锁定的条款不会因为拒签而回滚。"
)
FINAL_PROTOCOL_FAILED_DETAIL = "最终协议状态不一致，本次签署未生效。"
CLAUSE_NOT_FINAL_DETAIL = (
    "条款还没有全部结算，现在不能整体签署最终协议；请先把当前条款的表决走完。"
)
# 12/12 阶段七（W4）：条款表决是逐条款模式下**唯一**的投票通道。没有冻结文本
# 就没有票；投过的票不能改。对外仍用六码（ROUND_LOCKED / VERSION_CONFLICT），
# 具体原因放 engine_error，与 W3 的 CLAUSE_FROZEN 同一套做法。
CLAUSE_NOT_VOTING_DETAIL = (
    "当前没有待表决的条款：只有条款冻结并开启表决后才能投票；谈判中请用 /action 提交行动。"
)
VOTE_ALREADY_CAST_DETAIL = (
    "该席位已经投过票：条款表决一席一票，提交后不可修改、不可重复。"
)
BALLOT_MISMATCH_DETAIL = (
    "这次投票指向的表决已不是当前表决（ballot_id 不一致），请刷新后按最新条款重投。"
)
BALLOT_SETTLE_FAILED_DETAIL = "条款表决结算状态不一致，本次投票未生效。"
# 12/12 阶段八（W7 / W8）：暗线交易单的拒绝文案。错误码沿用 W1 契约
# （darkline_contract.ERROR_CODES），不发明第七个对外码。W7 只做迁移合法性；
# W8 补四条额度（``SIDE_TALK_LIMIT``）与目标关闭（``SLIP_TARGET_CLOSED``）；
# W9 补超时与谈崩——它们由事件扫描写入，不是 HTTP 错误，因此这里没有新增文案。
SIDE_TALK_DISABLED_DETAIL = (
    "本局没有场下接触：暗线只在玩家参与的三人及以上局面启用；"
    "双边局没有「旁人」，两人说什么都是公开对话，纯自动推演局则没有玩家。"
)
INVALID_TERMS_DETAIL = "交易条件不合法：币种 / 条款 / 选项必须是本局可谈的三类义务之一。"
SLIP_NOT_FOUND_DETAIL = "交易单不存在，或不属于本会话。"
SLIP_NOT_YOUR_TURN_DETAIL = "现在轮到对方回应这张交易单，本方不能代对方表态。"
SLIP_HANDS_EXCEEDED_DETAIL = (
    "这张交易单已经用满 3 手（1 次提案 + 2 次还价），只能接受或拒绝。"
)
SLIP_CLOSED_DETAIL = (
    "这张交易单已经结束（已接受 / 已拒绝 / 已谈崩）：暗线不提供重开、反悔或复活入口。"
)
# 12/12 阶段八（W8）：四条额度（PRD §3.4）与「目标条款已冻结 / 已表决 / 已锁定」。
#
# 四条额度共用 ``SIDE_TALK_LIMIT``：它们同属会话级不变量，前端不必认四个码；
# 命中哪一条放在错误体的 ``limit`` 字段里（取值 = ``SIDE_TALK_LIMIT_REASONS``），
# 人话放在 detail。四段文案与四个理由放在同一张表里，改措辞只改一处。
# ``SLIP_TARGET_CLOSED`` 是 W1 已冻结的码，不新开。
SIDE_TALK_LIMIT_DETAILS: dict[str, str] = {
    "session_total": (
        "本局交易单已达上限 {total} 条：暗线账本只增不减，本局不再接受新的发起"
        "（还价 / 接受 / 拒绝不受影响）。"
    ),
    "seat_round": (
        "本方在全局第 {global_round} 轮已经发起过一张交易单："
        "每人每全局轮只能发起 1 次（还价 / 接受 / 拒绝不受此限制），"
        "请下一轮再发起，或改由对方发起。"
    ),
    "pair_open": (
        "本方与 {counterparty} 之间已有一张尚未谈完的交易单（{slip_id}）："
        "同一对席位同时只能有 1 条未完成的还价谈判，请先回应那张单，或等它结束。"
    ),
    "pair_clause": (
        "本方与 {counterparty} 之间针对条款 {clauses} 已有一张未结的交易单（{slip_id}）："
        "同一对席位对同一目标条款只能有 1 条未结交易，请先结清那张单，或换一条条款。"
    ),
}
#: 四条额度的理由词表（错误体 ``limit`` 的取值，顺序即校验顺序）。
SIDE_TALK_LIMIT_REASONS = tuple(SIDE_TALK_LIMIT_DETAILS)
#: 已冻结 / 已表决 / 已锁定的条款状态：目标进这些状态后不能再谈新交易（PRD §3.2 末条）。
SIDE_TALK_CLOSED_CLAUSE_STATUSES = ("voting", "passed", "not_passed")
SLIP_TARGET_CLOSED_DETAIL = (
    "目标条款已经冻结或已经表决，不能再对它谈新的暗线交易：请换一条仍在谈判的条款，"
    "或赶在本轮冻结之前把交易谈定（条款冻结后只会表决一次，不再接受新义务）。"
)
# 12/12 阶段九（W11）：结算写入与成对信任（PRD §4.4 / §5.4 / §12）。
#
# 信任只有两个差值：兑现 +2、违约 −20；``released`` 不加不减，只在 ``settlements``
# 留痕。**不互相抵消**：同一方先守约后违约就记两条流水，复盘要能还原先后。
# 判定时点常在「本轮已推进」之后，所以流水与 ``settlements`` 里的轮次一律用显式
# 传入的 ``global_round``，不再读 ``engine.state.round``（§9 待拍板项第 4 条）。
TRUST_HONORED_DELTA = 2
TRUST_BROKEN_DELTA = -20
#: AI 对一张交易单的信任门槛：低于它直接拒绝，不进入还价（PRD §5.4 第 1 步）。
SIDE_TALK_AI_TRUST_FLOOR = 35
AUTO_FIELDS = ("auto_status", "auto_terminal_type", "auto_last_error")
AutoStatus = Literal["running", "paused", "done", "error"]

# 按手快照：只落服务端磁盘，engine_state 是 god_view 存档。
SNAPSHOT_LIMIT = 20
SNAPSHOT_FIELDS = (
    "action_id", "version", "round", "engine_state",
    "messages_len", "action_seq", "auto_status",
)
# fork 幂等只记内存映射：写回原会话会破坏“原会话零改动”的承诺。
FORK_LEDGER: dict[tuple[str, str], str] = {}
FORK_LOCK = threading.Lock()

# ---------------------------------------------------------------------------
# 对外六码（11/17 契约）。引擎原来的 18 个码只放在 engine_error 里。
# 映射表以 C 侧 engine/validator.py 的 ERRORS 为准逐条核对；表里没覆盖到的
# 引擎码（如 DUPLICATE_ACTION，API 层用服务端 action_id 后已不可达）一律归
# INVALID_ACTION，不发明第七个对外码。
# ---------------------------------------------------------------------------
TIMEOUT_DETAIL = "对手模型响应超时，本次未提交，可原样重试。"
INVALID_ACTION_ENGINE_CODES = frozenset({
    "SCHEMA_VIOLATION",
    "UNKNOWN_ACTION_TYPE",
    "PATCH_NOT_ALLOWED",
    "UNKNOWN_CLAUSE",
    "UNKNOWN_OPTION",
    "VALUE_OUT_OF_RANGE",
    "REDLINE_VIOLATION",
    "AGREEMENT_HAS_OPEN_ISSUES",
    "NO_COUNTERPART_OFFER",
    "FINAL_OFFER_EMPTY",
    "WALK_AWAY_FORBIDDEN",
})
ROUND_LOCKED_ENGINE_CODES = frozenset({
    "PHASE_CLOSED",
    "ACTION_POINTS_INSUFFICIENT",
    "TERM_LOCKED",
    "FINAL_OFFER_ALREADY_DECLARED",
    "FINAL_OFFER_LOCKED",
})
ENGINE_ERROR_TO_API = {
    **{code: "INVALID_ACTION" for code in INVALID_ACTION_ENGINE_CODES},
    **{code: "ROUND_LOCKED" for code in ROUND_LOCKED_ENGINE_CODES},
    "VERSION_CONFLICT": "VERSION_CONFLICT",
}
API_ERROR_STATUS = {
    "INVALID_ACTION": 400,
    "ROUND_LOCKED": 409,
    "VERSION_CONFLICT": 409,
    "SESSION_BUSY": 409,
    "MODEL_UNAVAILABLE": 503,
    "TIMEOUT": 504,
}

# 教练禁用词（与前端 §1.5 同一张表；归一化后命中即整条不生成）。
FORBIDDEN_COACH_WORDS = (
    "对方红线", "对方真实", "对方BATNA", "真实底线", "私有", "net_gain", "隐藏底牌",
)
COACH_ACTION_LABELS = {
    "offer": "报价",
    "counter_offer": "反报价",
    "conditional_exchange": "条件交换",
    "final_offer": "最后报价",
    "statement": "发言",
    "accept": "接受",
    "walk_away": "退出",
}
COACH_MAX_ITEMS = 5
COACH_CACHE_LIMIT = 32


class ApiError(Exception):
    def __init__(self, status_code: int, error: str, detail: str, extra: dict | None = None):
        super().__init__(detail)
        self.status_code = status_code
        self.error = error
        self.detail = detail
        self.extra = extra


class ModelUnavailable(ApiError):
    def __init__(self, detail: str = MODEL_ERROR_DETAIL, engine_error: str | None = None):
        extra = {"engine_error": engine_error} if engine_error else None
        super().__init__(503, "MODEL_UNAVAILABLE", detail, extra)


@dataclass(frozen=True)
class AutoError:
    code: str
    detail: str


class AutoErrorResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")
    code: str
    detail: str


class AutoStatusResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")
    session_id: str
    status: AutoStatus
    current_round: int
    terminal_type: str | None
    last_error: AutoErrorResponse | None


# ---------------------------------------------------------------------------
# 对外投影模型：同时作为 openapi.json 的 schema 来源。
# 状态投影的字段必须与 PUBLIC_STATE_KEYS 一一对应（12/12 阶段十起 39 键）。
# ---------------------------------------------------------------------------
class ClauseRange(BaseModel):
    model_config = ConfigDict(extra="forbid")
    min: int | float
    max: int | float
    step: int | float


class ClauseDef(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str
    type: Literal["enum", "numeric"]
    unit: str
    range: ClauseRange | None = None
    options: list[str] | None = None
    # 枚举选项的可读文案：{"O1": "逐案终端用户许可", ...}。
    # 旧字段 options（id 列表）语义一字不动，前端可以只认 id，也可以直接渲染 label。
    option_labels: dict[str, str] | None = None
    initial: int | float | str | None = None


class ScenarioParty(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str
    name: str
    role: str = ""
    public_position: str = ""
    # cn / us 这类会话角色；起手式与谈判页靠它把「我方/对手」对上座。
    actor: str


class ScenarioRedline(BaseModel):
    """我方硬红线的一条，已翻成人话，前端直接渲染。"""

    model_config = ConfigDict(extra="forbid")
    clause: str
    text: str


class ScenarioMeta(BaseModel):
    """场景元数据：谈判页与起手式展示用。

    只放公开信息。参与方的 private（底线、优先序）永不投影——那是私牌。
    """

    model_config = ConfigDict(extra="forbid")
    id: str
    title: str
    background: str = ""
    max_rounds: int
    parties: list[ScenarioParty]
    my_party: str
    opponent_party: str
    # 角色条款：{"condition": "协议退出与救济安排", ...}。条款控制类卡牌必须写到对应条款，
    # 前端据此提示「这张卡要先给哪条报价」，不用等后端 400。
    clause_roles: dict[str, str] = Field(default_factory=dict)
    # 我方自己的硬红线，已翻成人话；只给 viewer=我方，对方的红线一条都不出。
    redlines: list[ScenarioRedline] = Field(default_factory=list)


class OfferView(BaseModel):
    model_config = ConfigDict(extra="forbid")
    version: int
    offers: dict[str, dict]


class ActionHistoryItem(BaseModel):
    """行动账本项：action_id / round / actor / action_type 是前端证据索引的锚点。"""

    model_config = ConfigDict(extra="allow")
    action_id: str
    round: int
    actor: str
    action_type: str
    origin: str
    warnings: list[str]
    # 冻结单 §4：定向发言对象；None = 对全场。
    target_party_id: str | None = None


class CoachEvidence(BaseModel):
    model_config = ConfigDict(extra="forbid")
    kind: Literal["action", "offer", "event"]
    round: int
    action_id: str | None = None
    clause: str | None = None
    label: str
    quote: str | None = None


class CoachItem(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str
    kind: Literal["risk", "opportunity", "next_move"]
    title: str
    text: str
    evidence: list[CoachEvidence]
    ap_cost: int | None
    apply_hint: str | None = None


class CoachAdvice(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: Literal["pending", "ready", "failed"]
    basis_round: int | None = None
    basis_version: int | None = None
    generated_at: str | None = None
    items: list[CoachItem]
    fail_reason: str | None = None


class CardPayloadSpec(BaseModel):
    """卡牌载荷规格（取自 card_registry.json）。

    12/10 阶段四：行动区要按卡牌真实规则组装 /action，不能在前端另抄一份卡池，
    所以把「这张卡能出什么 action_type、载荷要填哪些字段」一并投影出去。
    """

    model_config = ConfigDict(extra="forbid")
    kind: str
    required: list[str] = Field(default_factory=list)
    optional: list[str] = Field(default_factory=list)
    clause_role: str | None = None


class AvailableCard(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str
    name: str
    family: str
    quote_board: bool
    mode: str = "none"
    available: bool
    # 前端置灰用的结构化状态：ready / cooldown / used。
    state: Literal["ready", "cooldown", "used"] = "ready"
    reason: str
    target_clause: str | None = None
    # 阶段四：行动区直接按这两项选 action_type、拼 card_payload。
    action_types: list[str] = Field(default_factory=list)
    payload: CardPayloadSpec | None = None


class PendingHint(BaseModel):
    model_config = ConfigDict(extra="forbid")
    responder: str
    version: int
    deferrals_used: int
    deferrals_left: int
    must_resolve: bool
    text: str


class SpeakerScore(BaseModel):
    """D 回签的评分形状：键名、层级、取值范围一律不改。"""

    model_config = ConfigDict(extra="forbid")
    total: int
    position_clarity: int
    diplomatic_tact: int
    emotional_control: int
    substance_quality: int
    feedback: str
    source: Literal["rule"]


class EventImpact(BaseModel):
    """一张事件卡对某一组代表团的实际指数影响（取自引擎的 index_change）。"""

    model_config = ConfigDict(extra="forbid")
    keys: list[str]
    label: str
    role: str
    count: int
    deltas: dict[str, int]


class EventSource(BaseModel):
    model_config = ConfigDict(extra="forbid")

    source_id: str
    name: str = ""
    issuer: str = ""
    published_at: str = ""
    confidence: str = ""
    url: str = ""
    quote: str = ""
    locator: str = ""


class NegotiationEvent(BaseModel):
    """已发生的一张突发事件卡及其公开来源。"""

    model_config = ConfigDict(extra="forbid")
    id: str
    kind: str
    title: str
    text: str
    flavor: str = ""
    round: int
    impacts: list[EventImpact] = Field(default_factory=list)
    no_effect: bool = False
    pool: Literal["common", "case", "legacy"] = "legacy"
    art: str = ""
    source_id: str | None = None
    source: EventSource | None = None


class SeatProjection(BaseModel):
    model_config = ConfigDict(extra="forbid")
    party_id: str
    label: str
    player_selectable: bool = True
    # 12/10 阶段二：多边逐席状态；双边会话不输出这些键（exclude_unset）。
    is_current: bool = False
    has_acted: bool = False
    offer_version: int = 0
    signed: bool = False
    vote: str | None = None
    ai_status: str = "ai"


class TurnProjection(BaseModel):
    """多边逐席调度投影：固定顺序、当前席位、本人是否该出手。"""

    model_config = ConfigDict(extra="forbid")
    order: list[str]
    current: str | None = None
    index: int = 0
    round: int = 1
    acted: list[str]
    is_my_turn: bool = False
    can_act: bool = False
    waiting_for: str | None = None


class SideTalkObligation(BaseModel):
    """交易单的一侧义务（PRD §3.2 的三类币种）。

    形状与 ``darkline_contract.validate_terms`` 一一对应：票类多一个 ``stance``，
    且只允许 ``yes``——「只承诺行动、不保证结果」钉在类型层，前端不必自己猜。
    """

    model_config = ConfigDict(extra="forbid")
    kind: Literal["vote", "propose", "inaction"]
    clause: str
    option: str
    stance: Literal["yes"] | None = None


class SideTalkTerms(BaseModel):
    """一张交易单的双向义务：我方欠什么、对方欠什么。"""

    model_config = ConfigDict(extra="forbid")
    proposer_owes: SideTalkObligation
    counterparty_owes: SideTalkObligation


class SideTalkProjection(BaseModel):
    """一张交易单（暗线 PRD §7.1）：只投影给参与双方，正文永不进公开通道。

    12/12（W7）起 ``side_talks`` 不再是「一段自由文本」，而是有状态机的结构化
    交易单；字段形状直接取 W1 契约 ``darkline_contract.SLIP_KEYS``，这里只额外
    派生 ``participants``（参与者视图裁剪用，存储层不重复保存）。

    ``extra="allow"`` 保留两处需要：① 旧存档里的自由文本暗线记录（只有
    ``participants`` + ``text``）恢复后仍要能投影，否则读旧局直接 500；
    ② W10 / W11 的结算会往 ``settlements`` 里逐条追加流水，字段还会长。
    """

    model_config = ConfigDict(extra="allow")
    participants: list[str]
    id: str | None = None
    global_round_created: int | None = None
    clause_created: str | None = None
    proposer: str | None = None
    counterparty: str | None = None
    # player | ai：密使卡片（AI 发起）与 AI 发起软上限都读它。
    initiated_by: Literal["player", "ai"] | None = None
    terms: SideTalkTerms | None = None
    status: Literal[
        "draft",
        "pending",
        "countered",
        "accepted",
        "partially_settled",
        "settled",
        "rejected",
        "expired",
    ] | None = None
    obligation_results: dict[str, Literal["pending", "honored", "broken", "released"]] | None = None
    hands: int | None = None
    turn: Literal["proposer", "counterparty"] | None = None
    history: list[dict] | None = None
    settlements: list[dict] | None = None
    expires_on: dict | None = None
    reject_reason: str | None = None


class SideTalkLinkProjection(BaseModel):
    """场下关系图上的一条线（12/12 阶段十 W12）：只有「哪一对、什么状态」。

    **不含任何交易内容**——没有 ``id`` / ``terms`` / ``clause`` / ``option`` /
    ``reject_reason`` / 义务结果，连交易单 id 都不给。六席拿到的数组完全相同
    （PRD §9.1「可见：所有席位」），第三方因此无法从图上归因违约；内容只在
    参与者自己的 ``side_talks`` 里。

    ``state`` 两档：``negotiating``（该对还有开着谈判的单）/ ``closed``（该对本轮
    的单都已结束，常亮到本轮结束）。只含当前 ``global_round``。
    """

    model_config = ConfigDict(extra="forbid")
    a: str
    b: str
    state: Literal["negotiating", "closed"]


class SideTalkHistoryProjection(BaseModel):
    """「暗线历史」回看用的全轮次接触记录：只有「哪一对、哪一轮、什么状态」。

    与 :class:`SideTalkLinkProjection` 同一份零内容口径（不含交易单 id / 条款 /
    义务 / 结果），区别只在轮次：``side_talk_links`` 是谈判桌上的场下关系图，
    按 PRD §9.1 只亮当前 ``global_round``；``side_talk_history`` 是历史页，
    要能看到整局谈判里每一轮出现过的场下接触，旧的轮次不能随换轮消失。
    """

    model_config = ConfigDict(extra="forbid")
    a: str
    b: str
    round: int
    state: Literal["negotiating", "closed"]


class ClauseStateProjection(BaseModel):
    """一条条款的流程状态（12/11 阶段七 W2 起随 ``/state`` 下发）。

    字段形状与 W1 契约 ``darkline_contract.empty_clause_state`` 一一对应，
    额外带 ``name``：前端用它把状态与 ``clauses`` defs 对上，不必依赖数组下标。
    """

    model_config = ConfigDict(extra="forbid")
    clause_id: str
    name: str | None = None
    index: int
    has_baseline: bool
    baseline_value: int | float | str | None = None
    draft_value: int | float | str | None = None
    proposal_version: int
    # W3 起：冻结后由 make_ballot_id(clause_id, proposal_version) 派生，只生成一次。
    ballot_id: str | None = None
    status: Literal["pending", "negotiating", "voting", "passed", "not_passed"]
    locked: bool
    votes: dict[str, str]
    # W4 起写入本轮 tally（yes/no/abstain/threshold/passed）；W2 恒为 null。
    vote_result: dict | None = None
    # 结算后的最终值：通过=新文本，未通过且有现状=initial，无现状=None（不纳入协议）。
    final_value: int | float | str | None = None
    history: list[dict] = Field(default_factory=list)


class ClauseProtocolSummaryProjection(BaseModel):
    """最终协议三计数（PRD §9.1「修改 X 项 / 维持现状 Y 项 / 未采用 Z 项」）。

    只统计已锁定条款；``complete`` 表示全部条款都已结算，这份总结才算定稿。
    """

    model_config = ConfigDict(extra="forbid")
    modified: int
    maintained: int
    rejected: int
    total: int
    settled: int
    complete: bool


class ClauseSigningProjection(BaseModel):
    """签署门逐席状态（W5）：谁签了、谁拒签、还等谁。

    ``ready`` 表示条款已全部锁定（可以开始签）；``complete`` 表示全员已表态
    ——同一份口径驱动「全签 → 完整协议 / 部分签 → 部分协议」的结局求值。
    """

    model_config = ConfigDict(extra="forbid")
    signed: list[str]
    declined: list[str]
    pending: list[str]
    complete: bool
    ready: bool


class ClauseFlowProjection(BaseModel):
    """条款流程分组：当前谈第几条、第几轮、每条的状态。

    ``clause_phase`` 刻意独立于顶层 ``phase``（引擎旧双边语义），见
    《暗线_阶段划分_1211.md》§3.1 的「不把 clause_by_clause 塞进 state.phase」。
    12/12 起 ``max_rounds_per_clause`` 是**上限**：条款可在收敛 / 2/3 动议时
    提前进入表决，到第 5 轮末强制进表决。

    12/12（W5）追加两项收口信息：``summary``（修改 / 维持 / 未采用三计数）
    与 ``signing``（签署门逐席状态）。两者对六席完全一致，都是公开信息。
    """

    model_config = ConfigDict(extra="forbid")
    negotiation_mode: Literal["clause_by_clause"]
    current_clause_index: int
    clause_phase: Literal["negotiating", "voting", "final_review", "signing", "terminal"]
    max_rounds_per_clause: int
    total: int
    states: list[ClauseStateProjection]
    summary: ClauseProtocolSummaryProjection
    signing: ClauseSigningProjection


class StateProjection(BaseModel):
    model_config = ConfigDict(extra="forbid")
    session_id: str
    round: int
    phase: str
    my_offer: OfferView
    opponent_offer: OfferView
    open_issues: list[str]
    action_history: list[ActionHistoryItem]
    status: str
    mode: str
    clauses: list[ClauseDef]
    version: int
    # action_points 语义由 D 回签锁定：恒等于每回合预算（上限），不做递减。
    # 真实剩余手数走 action_points_left，旧字段一个都不改。
    action_points: int = Field(description="每回合预算（上限）")
    action_points_per_round: int = Field(description="我方每回合可出手数")
    action_points_left: int = Field(description="本回合我方剩余手数；一手即一回合，每次提交后回满")
    coach_advice: CoachAdvice | None = None
    available_cards: list[AvailableCard]
    pending_hint: PendingHint | None = None
    # 未评分给 null，不补 0：0 是“算出来很差”，null 是“本轮未评分”。
    speaker_score: SpeakerScore | None = None
    # 起手式选完场景后，谈判页要靠这块渲染标题/背景/轮数/双方席位。
    scenario: ScenarioMeta
    # 三项指数（interest / image / trust），按会话角色分组：{"cn": {...}, "us": {...}}。
    # 谈判页左右两栏都要用；这是双方公开态势，不是私牌。
    indices: dict[str, dict[str, int | float]]
    # 已发生的突发事件卡（按轮次）。开局为空数组，不是 null——前端直接遍历。
    events: list[NegotiationEvent] = Field(default_factory=list)
    # 3.1 多边会话：前 9 项公开；side_talks 只投影参与者可见的记录。
    case_id: str
    actors: list[str]
    viewer: str
    seats: list[SeatProjection]
    signatures: dict[str, int]
    votes: dict[str, Literal["yes", "no", "abstain"]]
    vote_rule: dict
    ending_id: str | None = None
    side_talks: list[SideTalkProjection]
    # 12/12 阶段十（W12）：场下关系图，所有 viewer 相同，只含 a / b / state。
    side_talk_links: list[SideTalkLinkProjection] = Field(
        default_factory=list,
        description="场下关系图：当前全局轮里哪些席位对在接触（不含任何交易内容）",
    )
    # 12/17 暗线历史修复：历史页要回看整局每一轮的场下接触，关系图的
    # side_talk_links 只含当前轮，不能拿来当历史用。
    side_talk_history: list[SideTalkHistoryProjection] = Field(
        default_factory=list,
        description="暗线历史：整局每一轮的场下接触（只有双方、轮次与状态，不含交易内容）",
    )
    ai_mode: Literal["online", "offline", "auto"]
    # 12/10 阶段二：仅多边会话出现的追加键（见 MULTIPARTY_STATE_KEYS）。
    offers: dict[str, OfferView] | None = None
    turn: TurnProjection | None = None
    index_history: list[dict] | None = None
    vote_tally: dict | None = None
    relationships: dict[str, int] | None = None
    relationships_incoming: dict[str, int] | None = None
    relationship_levels: dict[str, dict[str, Literal["cold", "neutral", "warm"] | None]] | None = None
    relationship_deltas: dict[str, dict[str, int]] | None = None
    # 12/11 阶段七（W2）：逐条款双时间轴。global_round 整局递增、clause_round
    # 只用于条款进度展示；clause 分组另带当前条款序号、流程阶段与每条条款状态。
    global_round: int = Field(default=1, description="整局轮次，切换条款不清零")
    clause_round: int = Field(default=1, description="当前条款内第几轮（上限 5 轮，可提前结束）")
    clause: ClauseFlowProjection | None = None


class ApiErrorCode(str, Enum):
    """行动提交/模型调用对外只出这六个码。"""

    INVALID_ACTION = "INVALID_ACTION"
    ROUND_LOCKED = "ROUND_LOCKED"
    VERSION_CONFLICT = "VERSION_CONFLICT"
    SESSION_BUSY = "SESSION_BUSY"
    MODEL_UNAVAILABLE = "MODEL_UNAVAILABLE"
    TIMEOUT = "TIMEOUT"


class ActionErrorResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")
    error: ApiErrorCode
    detail: str
    engine_error: str | None = None
    retry_after: int | None = None
    version: int | None = None
    current_state: StateProjection | None = None


class ErrorEnvelope(BaseModel):
    """六码之外的通用错误（会话不存在、参数校验、复盘未开放等）。"""

    model_config = ConfigDict(extra="forbid")
    error: str
    detail: str
    engine_error: str | None = None
    retry_after: int | None = None
    version: int | None = None
    fail_reason: str | None = None
    # 暗线额度（W8）：``SIDE_TALK_LIMIT`` 时指明命中四条里的哪一条
    # （session_total / seat_round / pair_open / pair_clause），其余错误恒为 null。
    limit: str | None = None


@dataclass(frozen=True)
class RuntimeMetadata:
    messages: tuple
    offline_cursor: int
    action_seq: int
    action_meta: tuple = field(default_factory=tuple)


@dataclass
class SessionRecord:
    session_id: str
    scenario_id: str
    my_actor: str
    opponent_actor: str
    mode: str
    system_prompt: str
    initial_indexes: dict
    model_options: SimpleNamespace
    mutation_lock: threading.Lock
    state_lock: threading.Lock
    engine: RulesEngine
    runtime: RuntimeMetadata
    idempotency_ledger: dict = field(default_factory=dict)
    auto_status: AutoStatus = "paused"
    auto_terminal_type: str | None = None
    auto_last_error: AutoError | None = None
    # coach_advice 按 (version, 行动账本指纹) 缓存：同一 basis_version 下
    # GET /state 与提交响应共用同一份，generated_at 不随请求时间漂移。
    coach_cache: dict = field(default_factory=dict)
    coach_lock: threading.Lock = field(default_factory=threading.Lock)
    # 本回合我方已经出手的次数，逐手 +1、回合结束归零。
    # 只用于投影 action_points_left，不参与任何已签字段的语义。
    my_hands_in_round: int = 0
    # 按手快照（服务端存档，含 god_view engine_state）。最多 SNAPSHOT_LIMIT 条。
    snapshots: list = field(default_factory=list)
    # 3.1 新增字段均有兼容默认值，旧会话恢复与旧测试构造不需要改。
    case_id: str = ""
    actors: list[str] = field(default_factory=list)
    viewer: str = ""
    seats: list[dict] = field(default_factory=list)
    signatures: dict[str, int] = field(default_factory=dict)
    votes: dict[str, str] = field(default_factory=dict)
    vote_rule: dict = field(default_factory=dict)
    ending_id: str | None = None
    # 12/12 阶段八（W7）：暗线交易单账本。每项是 W1 契约的结构化交易单
    # （``darkline_contract.SLIP_KEYS``），不再是「participants + text」的自由文本；
    # 旧形状仍能恢复并投影（见 ``validate_side_talks`` / ``visible_side_talks``）。
    side_talks: list[dict] = field(default_factory=list)
    relationships: dict[str, dict[str, int]] = field(default_factory=dict)
    relationship_changes: list[dict] = field(default_factory=list)
    ai_mode: str = "auto"
    # 12/10 阶段二：建局模式 join/auto；auto 时 /auto_step 可替玩家席位出手。
    play_mode: str = "join"
    # 在线 AI 单方失败后降级为离线策略的席位；只影响该方，不拖垮整局。
    degraded_actors: list[str] = field(default_factory=list)
    # 运行时 flag（redline_* 等）：引擎 state 不落存档，由会话记录持有。
    # 12/12（W4）：整桌表决那条路径已删，`vote_failed` 不再写入——条款未通过
    # 的结果记在条款状态（not_passed）上，不需要第二个标记。
    flags: list[str] = field(default_factory=list)
    # 12/11 阶段七（W2）：逐条款流程。clauses 逐条保存流程状态（W1 契约形状），
    # 建局时从场景条款初始化；clause_phase 是条款流程自己的阶段，与引擎
    # state.phase（旧双边语义）解耦。12/12 起每条款不再固定 5 轮，轮次与当前
    # 条款序号由下面两个字段显式持有（不再由 global_round 整除推出）。
    negotiation_mode: str = clause_flow.CLAUSE_MODE
    clauses: list[dict] = field(default_factory=list)
    clause_phase: str = "negotiating"
    # 12/12：每条款不再固定 5 轮（5 只是上限）。计数器不能再用 global_round
    # 整除推出，必须显式持有；current_clause_index 是 0 基场景序号。
    clause_round: int = 1
    current_clause_index: int = 0
    # 本轮的「结束本条款谈判」动议（每轮最多一条）；轮末按 2/3 支持判定。
    clause_motion: dict | None = None
    # 12/12（W5）：最终协议签署门。`signatures` 记「签署了当前文本的席位」，
    # `sign_refusals` 记明确拒签的席位（值是拒签时被拒的文本版本）。两者合起来
    # 才是「已表态」；只有全部席位都表态，本局才按条款组合 + 签署求结局。
    sign_refusals: dict[str, int] = field(default_factory=dict)


SESSIONS: dict[str, SessionRecord] = {}
SESSIONS_LOCK = threading.Lock()

# 建局时算出的 ZOPA 结论（session_id -> payload）。只存在内存里，不参与
# 公共投影与幂等账本；会话没了，它也就没意义了。
NEGOTIABILITY: dict[str, dict | None] = {}


def detect_mode() -> str:
    if os.environ.get("NEG_OFFLINE", "").strip() == "1":
        return "offline"
    if not os.environ.get("DEEPSEEK_API_KEY", "").strip():
        return "offline"
    return "online"


def load_api_key_from_file() -> str | None:
    """没设 DEEPSEEK_API_KEY 时从 key.txt 兜底读一次，返回读到的 Key。

    只给「直接起服务」这条路兜底：`python api.py`（README 第一节的命令行写法）
    不会经过 run_online.bat，早先这里只认环境变量，key.txt 就白放了，
    GET / 一直回 mode=offline，前端据此把「自动推演」降级成回放，看着像
    「Key 没被读取」。启动Demo.bat 走 run_online.bat 已把 key.txt 注进环境变量，
    这里读不到也不会覆盖它（环境变量优先）。

    刻意不放进 detect_mode()：测试全程只靠环境变量表达「有 Key / 没 Key」，
    若检测时顺手读仓库里的 key.txt，「无 Key 应降级离线」那批用例会随本机
    有没有 key.txt 而变红。
    """
    current = os.environ.get("DEEPSEEK_API_KEY", "").strip()
    if current:
        return current
    # 与 smoke_online.py 同一套回落顺序：仓库根（Huawei 的上一级）优先，其次本目录。
    for candidate in (BASE_DIR.parent / "key.txt", BASE_DIR / "key.txt"):
        try:
            text = candidate.read_text(encoding="utf-8-sig").strip()
        except OSError:
            continue
        if text:
            os.environ["DEEPSEEK_API_KEY"] = text
            return text
    return None


def get_session_store() -> session_store.SessionStore:
    configured = os.environ.get("NEG_SESSION_STORE_DIR", "").strip()
    root = Path(configured) if configured else BASE_DIR / "runtime" / "sessions"
    return session_store.SessionStore(root)


def internal_api_error() -> ApiError:
    if os.environ.get("NEG_DEBUG_500"):
        traceback.print_stack()
    return ApiError(500, "INTERNAL_ERROR", INTERNAL_ERROR_DETAIL)


def get_session(session_id: str) -> SessionRecord:
    with SESSIONS_LOCK:
        rec = SESSIONS.get(session_id)
    if rec is not None:
        return rec
    with SESSIONS_LOCK:
        rec = SESSIONS.get(session_id)
        if rec is not None:
            return rec
        try:
            document = get_session_store().read(session_id)
        except (session_store.SessionStoreNotFound, session_store.InvalidSessionId):
            raise ApiError(404, "SESSION_NOT_FOUND", "会话不存在或服务已重启，请重新开局。")
        except session_store.SessionStoreError:
            raise internal_api_error()
        rec = decode_session_document(document)
        if rec.session_id != session_id:
            raise internal_api_error()
        if (
            document.get("auto_status") == "running"
            and rec.auto_status == "paused"
            and rec.auto_last_error is not None
            and rec.auto_last_error.code == "AUTO_INTERRUPTED"
        ):
            try:
                persist_session(
                    rec,
                    rec.engine,
                    rec.runtime,
                    rec.idempotency_ledger,
                    "paused",
                    None,
                    rec.auto_last_error,
                )
            except Exception:
                raise internal_api_error()
        SESSIONS[session_id] = rec
        return rec


def make_action_id(seq: int) -> str:
    return f"a{seq:06d}"


def restore_engine_from_archive(scenario: dict, session_id: str, archive: dict) -> RulesEngine:
    try:
        if not isinstance(scenario, dict) or not isinstance(archive, dict):
            raise ValueError()
        original = copy.deepcopy(archive)
        restored = copy.deepcopy(original)
        # to_archive_dict() 会带 `_visibility="god_view"` 等存档标记键，
        # 不是 NegotiationState 字段，重建前必须剔除（标记会在重新导出时再生成）。
        state_fields = {f.name for f in dataclasses.fields(NegotiationState)}
        restored = {k: v for k, v in restored.items() if k in state_fields}
        restored["offers"] = [Offer(**offer) for offer in restored["offers"]]
        restored["agreement"] = Offer(**restored["agreement"]) if restored["agreement"] else None
        candidate = RulesEngine(copy.deepcopy(scenario), session_id)
        candidate.state = NegotiationState(**restored)
        if candidate.state.to_archive_dict() != original:
            raise ValueError()
        if candidate.state.session_id != session_id:
            raise ValueError()
        if candidate.state.scenario_id != scenario.get("scenario_id"):
            raise ValueError()
        if (
            isinstance(candidate.state.round, bool)
            or not isinstance(candidate.state.round, int)
            or candidate.state.round < 1
        ):
            raise ValueError()
        return candidate
    except Exception:
        raise ApiError(500, "INTERNAL_ERROR", "规则引擎快照恢复失败，本轮未推进。")


def restore_engine(engine: RulesEngine) -> RulesEngine:
    return restore_engine_from_archive(
        engine.scenario,
        engine.session_id,
        engine.state.to_archive_dict(),
    )


def build_session_snapshot(
    engine: RulesEngine,
    runtime: RuntimeMetadata,
    auto_status: AutoStatus,
) -> dict:
    """构造一条按手快照。engine_state 是 god_view 存档，只允许落服务端磁盘。"""
    try:
        return {
            "action_id": make_action_id(runtime.action_seq) if runtime.action_seq else None,
            "version": runtime.action_seq,
            "round": engine.state.round,
            "engine_state": engine.state.to_archive_dict(),
            "messages_len": len(runtime.messages),
            "action_seq": runtime.action_seq,
            "auto_status": auto_status,
        }
    except Exception:
        raise internal_api_error()


def merge_snapshot(snapshots: list, snapshot: dict) -> list:
    """同版本覆盖、新版本追加，只保留最近 SNAPSHOT_LIMIT 条。"""
    result = copy.deepcopy(snapshots)
    if result and result[-1]["version"] == snapshot["version"]:
        result[-1] = snapshot
    elif result and result[-1]["version"] > snapshot["version"]:
        # 不回退到更旧的状态（例如失败回滚前的预写），保留已有快照。
        return result
    else:
        result.append(snapshot)
    return result[-SNAPSHOT_LIMIT:]


def validate_snapshots(data: Any) -> list:
    if data is None:
        return []
    if not isinstance(data, list):
        raise ValueError()
    result = []
    for item in data:
        if not isinstance(item, dict) or set(item) != set(SNAPSHOT_FIELDS):
            raise ValueError()
        action_id = item["action_id"]
        if action_id is not None and (not isinstance(action_id, str) or not action_id):
            raise ValueError()
        version = item["version"]
        round_no = item["round"]
        messages_len = item["messages_len"]
        action_seq = item["action_seq"]
        for value in (version, round_no, messages_len, action_seq):
            if isinstance(value, bool) or not isinstance(value, int) or value < 0:
                raise ValueError()
        if round_no < 1:
            raise ValueError()
        if not isinstance(item["engine_state"], dict):
            raise ValueError()
        if item["auto_status"] not in ("running", "paused", "done", "error"):
            raise ValueError()
        result.append({
            "action_id": action_id,
            "version": version,
            "round": round_no,
            "engine_state": copy.deepcopy(item["engine_state"]),
            "messages_len": messages_len,
            "action_seq": action_seq,
            "auto_status": item["auto_status"],
        })
    return result[-SNAPSHOT_LIMIT:]


def engine_record_facts(engine: RulesEngine) -> tuple[str, str | None, bool]:
    state = engine.state
    if state.status == "active" and state.phase != "ended" and state.terminal is None:
        return "active", None, True
    if state.status == "ended" and state.phase == "ended" and isinstance(state.terminal, dict):
        terminal_type = state.terminal.get("type")
        if isinstance(terminal_type, str) and terminal_type in TERMINAL_TYPES:
            return "ended", terminal_type, True
    return "invalid", None, False


def auto_error_dict(error: AutoError | dict | None) -> dict | None:
    if error is None:
        return None
    if isinstance(error, AutoError):
        code, detail = error.code, error.detail
    elif isinstance(error, dict) and set(error) == {"code", "detail"}:
        code, detail = error.get("code"), error.get("detail")
    else:
        raise ValueError()
    if not isinstance(code, str) or re.fullmatch(r"[A-Z][A-Z0-9_]*", code) is None:
        raise ValueError()
    if not isinstance(detail, str) or not detail.strip():
        raise ValueError()
    return {"code": code, "detail": detail}


def invalid_auto_error() -> AutoError:
    return AutoError("AUTO_RECORD_INVALID", AUTO_RECORD_INVALID_DETAIL)


def normalize_auto_fields(document: dict, engine: RulesEngine) -> tuple[AutoStatus, str | None, AutoError | None]:
    fact_status, fact_terminal, facts_valid = engine_record_facts(engine)
    if not facts_valid:
        return "error", None, invalid_auto_error()
    if not any(key in document for key in AUTO_FIELDS):
        if fact_status == "ended":
            return "done", fact_terminal, None
        return "paused", None, None
    try:
        status = document["auto_status"]
        terminal_type = document["auto_terminal_type"]
        error_data = auto_error_dict(document["auto_last_error"])
        error = AutoError(**error_data) if error_data is not None else None
        if status not in ("running", "paused", "done", "error"):
            raise ValueError()
        if terminal_type is not None and (
            not isinstance(terminal_type, str) or terminal_type not in TERMINAL_TYPES
        ):
            raise ValueError()
    except (KeyError, TypeError, ValueError):
        return "error", fact_terminal, invalid_auto_error()
    if status == "error":
        if error is None:
            return "error", fact_terminal, invalid_auto_error()
        if fact_status == "active" and terminal_type is None:
            return "error", None, error
        if fact_status == "ended" and terminal_type in (None, fact_terminal):
            return "error", fact_terminal, error
        return "error", fact_terminal, invalid_auto_error()
    if fact_status == "ended":
        if status == "done" and terminal_type == fact_terminal and error is None:
            return "done", fact_terminal, None
        return "error", fact_terminal, invalid_auto_error()
    if status == "paused" and terminal_type is None:
        return "paused", None, error
    if status == "running" and terminal_type is None and error is None:
        return "paused", None, AutoError("AUTO_INTERRUPTED", AUTO_INTERRUPTED_DETAIL)
    return "error", None, invalid_auto_error()


def validate_auto_combination(
    engine: RulesEngine,
    status: str,
    terminal_type: str | None,
    error: AutoError | dict | None,
) -> dict | None:
    error_data = auto_error_dict(error)
    fact_status, fact_terminal, facts_valid = engine_record_facts(engine)
    if not facts_valid:
        raise ValueError()
    if status == "done":
        valid = fact_status == "ended" and terminal_type == fact_terminal and error_data is None
    elif status == "paused":
        valid = fact_status == "active" and terminal_type is None
    elif status == "running":
        valid = fact_status == "active" and terminal_type is None and error_data is None
    elif status == "error":
        valid = error_data is not None and (
            (fact_status == "active" and terminal_type is None)
            or (fact_status == "ended" and terminal_type == fact_terminal)
        )
    else:
        valid = False
    if not valid:
        raise ValueError()
    return error_data


def state_key_set(multipart: bool) -> set[str]:
    """一次投影允许出现的键集：双边 39 键，多边再追加 4 键。"""
    keys = set(PUBLIC_STATE_KEYS)
    if multipart:
        keys.update(MULTIPARTY_STATE_KEYS)
    return keys


def validate_idempotency_ledger(
    ledger: dict, session_id: str, mode: str, multipart: bool = False
) -> dict:
    if not isinstance(ledger, dict):
        raise ValueError()
    allowed = state_key_set(multipart)
    validated = {}
    for client_action_id, state in ledger.items():
        if not isinstance(client_action_id, str) or not client_action_id:
            raise ValueError()
        if not isinstance(state, dict) or set(state) != allowed:
            raise ValueError()
        if state.get("session_id") != session_id or state.get("mode") != mode:
            raise ValueError()
        validated[client_action_id] = copy.deepcopy(state)
    return validated


def drop_legacy_ledger_entries(ledger: Any, multipart: bool = False) -> dict:
    """丢掉字段集与当前契约不一致的旧缓存投影。

    11/17 投影扩到 14 字段、12/08 扩到 31 键、12/10 多边再追加 4 键、
    12/11 双边补成对信任 4 键成 35 键，12/11 阶段七再补逐条款双时间轴 3 键成 38 键，
    12/12 阶段十补场下关系图 1 键成 39 键，
    旧缓存既不能按新契约回放，也不该悄悄补字段（那会让幂等响应与首次
    响应不一致）。旧意图号是前端已废弃的 `act-` 前缀。
    """
    if not isinstance(ledger, dict):
        return ledger
    allowed = state_key_set(multipart)
    return {
        key: value
        for key, value in ledger.items()
        if isinstance(value, dict) and set(value) == allowed
    }


def encode_coach_cache(rec: SessionRecord, engine: RulesEngine, runtime: RuntimeMetadata) -> dict:
    """落盘当前版本的教练建议，保证服务重启后同版本仍逐字节一致。"""
    state = project_engine_state(rec, engine, runtime)
    return {
        "version": state["version"],
        "fingerprint": [item.get("action_id") for item in state["action_history"]],
        "advice": copy.deepcopy(state["coach_advice"]),
    }


def decode_coach_cache(data: Any) -> tuple[int, tuple, dict] | None:
    if data is None:
        return None
    if not isinstance(data, dict) or set(data) != {"version", "fingerprint", "advice"}:
        raise ValueError()
    version = data["version"]
    fingerprint = data["fingerprint"]
    if isinstance(version, bool) or not isinstance(version, int) or version < 0:
        raise ValueError()
    if not isinstance(fingerprint, list) or any(not isinstance(item, str) for item in fingerprint):
        raise ValueError()
    advice = data["advice"]
    CoachAdvice.model_validate(advice)
    if advice.get("basis_version") != version:
        raise ValueError()
    return version, tuple(fingerprint), copy.deepcopy(advice)


def encode_session_document(
    rec: SessionRecord,
    engine: RulesEngine,
    runtime: RuntimeMetadata,
    idempotency_ledger: dict,
    auto_status: AutoStatus,
    auto_terminal_type: str | None,
    auto_last_error: AutoError | dict | None,
    my_hands_in_round: int | None = None,
    snapshots: list | None = None,
    clauses: list | None = None,
    clause_phase: str | None = None,
    clause_round: int | None = None,
    current_clause_index: int | None = None,
    clause_motion: dict | None = None,
    clause_motion_set: bool = False,
    side_talks: list | None = None,
    relationships: dict | None = None,
    relationship_changes: list | None = None,
) -> dict:
    try:
        error_data = validate_auto_combination(
            engine,
            auto_status,
            auto_terminal_type,
            auto_last_error,
        )
        ledger = validate_idempotency_ledger(
            idempotency_ledger, rec.session_id, rec.mode, is_multipart(rec)
        )
        hands = rec.my_hands_in_round if my_hands_in_round is None else my_hands_in_round
        if isinstance(hands, bool) or not isinstance(hands, int) or hands < 0:
            raise ValueError()
        snapshot_data = validate_snapshots(
            rec.snapshots if snapshots is None else snapshots
        )
        # 条款状态可由调用方显式传入（逐手事务里 candidate 还没提交回 rec）：
        # 这样落库内容与「引擎 + 条款」是同一份，不靠先改 rec 再写盘的窗口。
        stored_clauses = rec.clauses if clauses is None else clauses
        stored_phase = rec.clause_phase if clause_phase is None else clause_phase
        stored_round = rec.clause_round if clause_round is None else clause_round
        stored_index = (
            rec.current_clause_index if current_clause_index is None else current_clause_index
        )
        stored_motion = rec.clause_motion if clause_motion_set is False else clause_motion
        # 12/15（W17）：账本与 flag 必须来自同一份——逐手事务里 candidate 账本还没
        # 提交回 rec，`darkline_used` 要在落库那一刻就能从这份账本推出来。
        stored_side_talks = rec.side_talks if side_talks is None else side_talks
        if (
            isinstance(stored_round, bool)
            or not isinstance(stored_round, int)
            or not 1 <= stored_round <= clause_flow.MAX_ROUNDS_PER_CLAUSE
        ):
            raise ValueError()
        if (
            isinstance(stored_index, bool)
            or not isinstance(stored_index, int)
            or stored_index < 0
            or stored_index >= max(1, len(stored_clauses))
        ):
            raise ValueError()
        if stored_motion is not None and not isinstance(stored_motion, dict):
            raise ValueError()
        return {
            "schema_version": 1,
            "session_id": rec.session_id,
            "scenario_id": rec.scenario_id,
            "my_actor": rec.my_actor,
            "opponent_actor": rec.opponent_actor,
            "mode": rec.mode,
            "system_prompt": rec.system_prompt,
            "initial_indexes": copy.deepcopy(rec.initial_indexes),
            "model_options": {
                "no_json_mode": rec.model_options.no_json_mode,
                "temperature": rec.model_options.temperature,
            },
            "scenario": copy.deepcopy(engine.scenario),
            "engine_state": engine.state.to_archive_dict(),
            "snapshots": snapshot_data,
            "runtime": {
                "messages": copy.deepcopy(list(runtime.messages)),
                "offline_cursor": runtime.offline_cursor,
                "action_seq": runtime.action_seq,
                "action_meta": [
                    [action_id, origin, list(warnings)]
                    for action_id, origin, warnings in runtime.action_meta
                ],
            },
            "idempotency_ledger": ledger,
            "my_hands_in_round": hands,
            "coach_cache": encode_coach_cache(rec, engine, runtime),
            "case_id": rec.case_id,
            "actors": session_actors(rec),
            "viewer": rec.viewer or rec.my_actor,
            "seats": session_seats(rec),
            "signatures": copy.deepcopy(rec.signatures),
            "votes": copy.deepcopy(rec.votes),
            "vote_rule": copy.deepcopy(rec.vote_rule),
            "ending_id": rec.ending_id,
            "side_talks": copy.deepcopy(stored_side_talks),
            # 12/12（W11）：结算会在同一次事务里改这两份；由调用方显式传入，
            # 保证「落库的关系矩阵」与「响应里的关系矩阵」是同一份。
            "relationships": copy.deepcopy(
                rec.relationships if relationships is None else relationships
            ),
            "relationship_changes": copy.deepcopy(
                rec.relationship_changes
                if relationship_changes is None
                else relationship_changes
            ),
            "ai_mode": rec.ai_mode,
            "play_mode": rec.play_mode,
            "degraded_actors": list(rec.degraded_actors),
            # 12/15（W17）：`darkline_used` 从**即将落库的那份账本**现推。这样响应、
            # 存档与恢复看到的是同一个 flag，不依赖「谁先改 rec.flags」的顺序。
            "flags": side_talk_used_flags(rec.flags, stored_side_talks),
            # 12/12：条款流程状态与计数器入档。global_round 仍由引擎轮次表达；
            # clause_round / current_clause_index 必须落库（5 轮只是上限，不能整除推）。
            "negotiation_mode": rec.negotiation_mode,
            "clauses": copy.deepcopy(stored_clauses),
            "clause_phase": stored_phase,
            "clause_round": stored_round,
            "current_clause_index": stored_index,
            "clause_motion": copy.deepcopy(stored_motion),
            # 12/12（W5）：拒签记录跟着存档走，否则刷新后「已表态」少一半，
            # 签署门会等一个已经表过态的席位。
            "sign_refusals": copy.deepcopy(rec.sign_refusals),
            "auto_status": auto_status,
            "auto_terminal_type": auto_terminal_type,
            "auto_last_error": error_data,
        }
    except (AttributeError, KeyError, TypeError, ValueError):
        if os.environ.get("NEG_DEBUG_500"):
            traceback.print_exc()
        raise internal_api_error()


def decode_session_document(document: dict) -> SessionRecord:
    required = {
        "session_id",
        "scenario_id",
        "my_actor",
        "opponent_actor",
        "mode",
        "system_prompt",
        "initial_indexes",
        "model_options",
        "scenario",
        "engine_state",
        "runtime",
        "idempotency_ledger",
    }
    try:
        if not isinstance(document, dict) or not required.issubset(document):
            raise ValueError()
        if set(document) - required - set(AUTO_FIELDS) - {
            "schema_version", "coach_cache", "my_hands_in_round", "snapshots",
            "case_id", "actors", "viewer", "seats", "signatures", "votes",
            "vote_rule", "ending_id", "side_talks", "relationships", "relationship_changes", "ai_mode",
            "play_mode", "degraded_actors", "flags",
            # 12/11 阶段七（W2）：逐条款流程状态；12/12 起计数器与动议也入档。
            "negotiation_mode", "clauses", "clause_phase",
            "clause_round", "current_clause_index", "clause_motion",
            # 12/12（W5）：最终协议的拒签记录（签署门）。
            "sign_refusals",
        }:
            raise ValueError()
        if "schema_version" in document and (
            isinstance(document["schema_version"], bool) or document["schema_version"] != 1
        ):
            raise ValueError()
        session_id = document["session_id"]
        scenario_id = document["scenario_id"]
        my_actor = document["my_actor"]
        opponent_actor = document["opponent_actor"]
        mode = document["mode"]
        system_prompt = document["system_prompt"]
        if not all(isinstance(value, str) and value for value in (
            session_id, scenario_id, my_actor, opponent_actor
        )):
            raise ValueError()
        if my_actor == opponent_actor or mode not in ("offline", "online"):
            raise ValueError()
        if not isinstance(system_prompt, str):
            raise ValueError()
        initial_indexes = document["initial_indexes"]
        if not isinstance(initial_indexes, dict) or set(initial_indexes) != set(neg.INDEX_KEYS):
            raise ValueError()
        if any(isinstance(value, bool) or not isinstance(value, int) for value in initial_indexes.values()):
            raise ValueError()
        options = document["model_options"]
        if not isinstance(options, dict) or set(options) != {"no_json_mode", "temperature"}:
            raise ValueError()
        if not isinstance(options["no_json_mode"], bool):
            raise ValueError()
        temperature = options["temperature"]
        if isinstance(temperature, bool) or not isinstance(temperature, (int, float)):
            raise ValueError()
        if not math.isfinite(float(temperature)):
            raise ValueError()
        scenario = document["scenario"]
        if not isinstance(scenario, dict) or scenario.get("scenario_id") != scenario_id:
            raise ValueError()
        parties = scenario.get("parties")
        if not isinstance(parties, list):
            raise ValueError()
        party_ids = {party.get("id") for party in parties if isinstance(party, dict)}
        if my_actor not in party_ids or opponent_actor not in party_ids:
            raise ValueError()
        runtime_data = document["runtime"]
        if not isinstance(runtime_data, dict) or set(runtime_data) != {
            "messages", "offline_cursor", "action_seq", "action_meta"
        }:
            raise ValueError()
        messages = runtime_data["messages"]
        if not isinstance(messages, list):
            raise ValueError()
        for message in messages:
            if not isinstance(message, dict) or set(message) != {"role", "content"}:
                raise ValueError()
            if message["role"] not in ("system", "user", "assistant"):
                raise ValueError()
            if not isinstance(message["content"], str):
                raise ValueError()
        offline_cursor = runtime_data["offline_cursor"]
        action_seq = runtime_data["action_seq"]
        for value in (offline_cursor, action_seq):
            if isinstance(value, bool) or not isinstance(value, int) or value < 0:
                raise ValueError()
        action_meta = []
        for item in runtime_data["action_meta"]:
            if not isinstance(item, list) or len(item) != 3:
                raise ValueError()
            action_id, origin, warnings = item
            if not all(isinstance(value, str) and value for value in (action_id, origin)):
                raise ValueError()
            if not isinstance(warnings, list) or any(not isinstance(value, str) for value in warnings):
                raise ValueError()
            action_meta.append((action_id, origin, tuple(warnings)))
        runtime = RuntimeMetadata(
            messages=tuple(copy.deepcopy(messages)),
            offline_cursor=offline_cursor,
            action_seq=action_seq,
            action_meta=tuple(action_meta),
        )
        scenario = apply_overrides(scenario)
        # 12/11 阶段七（W3）：旧存档没有 clause_rounds_total，恢复时补上——
        # 整局上限要跟着条款数走，不能在恢复后变回 max_rounds=8。
        apply_clause_limits(scenario, len(clause_flow.clause_ids(scenario)))
        engine = restore_engine_from_archive(scenario, session_id, document["engine_state"])
        if engine.state.scenario_id != scenario_id:
            raise ValueError()
        raw_actors = document.get("actors") or []
        multipart = isinstance(raw_actors, list) and len(raw_actors) > 2
        ledger = validate_idempotency_ledger(
            drop_legacy_ledger_entries(
                document["idempotency_ledger"], multipart=multipart
            ),
            session_id,
            mode,
            multipart=multipart,
        )
        # 旧会话记录没有 my_hands_in_round：按 0 处理，等同于旧口径
        # （每回合最多一次 /action），升级后继续可用。
        my_hands_in_round = document.get("my_hands_in_round", 0)
        if (
            isinstance(my_hands_in_round, bool)
            or not isinstance(my_hands_in_round, int)
            or my_hands_in_round < 0
        ):
            raise ValueError()
        actors = document.get("actors", [my_actor, opponent_actor])
        seats = document.get("seats", [])
        signatures = document.get("signatures", {})
        votes = document.get("votes", {})
        vote_rule = document.get("vote_rule", {})
        side_talks = validate_side_talks(document.get("side_talks", []))
        case_id = document.get("case_id", "")
        viewer = document.get("viewer", my_actor)
        ending_id = document.get("ending_id")
        ai_mode = document.get("ai_mode", "auto")
        play_mode = document.get("play_mode", "join")
        degraded_actors = document.get("degraded_actors", [])
        flags = document.get("flags", [])
        relationships = initial_relationships(actors, document.get("relationships"))
        relationship_changes = document.get("relationship_changes", [])
        # 12/12（W5）：拒签记录只认「本局席位 → 版本号」，别的形状一律恢复失败。
        sign_refusals = document.get("sign_refusals", {})
        # 12/11 阶段七（W2）：旧存档没有条款状态时按场景条款重建，等价于建局
        # 初始化；有的话必须与场景条款一一对应，错位宁可恢复失败也不静默读入。
        negotiation_mode = document.get("negotiation_mode", clause_flow.CLAUSE_MODE)
        clause_phase = document.get("clause_phase", "negotiating")
        raw_clauses = document.get("clauses")
        clauses = (
            clause_flow.initialize(scenario)
            if raw_clauses is None
            else clause_flow.validate_states(raw_clauses, scenario)
        )
        # 12/12：每条款不再固定 5 轮，clause_round / current_clause_index 显式存。
        # 旧存档没有这两个键时按旧的「固定 5 轮」窗口迁移；有的话校验范围，
        # 错位宁可恢复失败也不静默读入。已有条款在 voting 时以它为准。
        raw_round = document.get("clause_round")
        raw_index = document.get("current_clause_index")
        if raw_round is None or raw_index is None:
            legacy = clause_flow.timeline(int(engine.state.round), len(clauses))
            stored_round, stored_index = legacy.round_in_clause, legacy.index
        else:
            stored_round, stored_index = raw_round, raw_index
        if (
            isinstance(stored_round, bool)
            or not isinstance(stored_round, int)
            or not 1 <= stored_round <= clause_flow.MAX_ROUNDS_PER_CLAUSE
            or isinstance(stored_index, bool)
            or not isinstance(stored_index, int)
            or not 0 <= stored_index < max(1, len(clauses))
        ):
            raise ValueError()
        clause_flow.activate(clauses, stored_index)
        voting_clauses = [state for state in clauses if state["status"] == "voting"]
        if voting_clauses:
            clause_phase = "voting"
            stored_index = voting_clauses[0]["index"]
        elif clauses and all(state["locked"] for state in clauses) and engine.state.status != "ended":
            # 12/12（W4）：条款结算后会写 passed/not_passed + locked。全部锁定只可能是
            # 最终确认 / 签署阶段——单向收紧，不把「全部已锁定」读回还能继续谈的
            # negotiating。12/12（W5）：`signing` 是签署门自己写的标记（有人签过或
            # 拒签过），重放事件猜不出来，所以只做「有表态才保留」的校验，其余收回
            # `final_review`。
            clause_phase = (
                "signing"
                if clause_phase == "signing" and (signatures or document.get("sign_refusals"))
                else "final_review"
            )
        # 动议只在「本条款本轮」有效；跨轮、跨条款或形状不对的旧值直接丢弃。
        clause_motion = document.get("clause_motion")
        if clause_motion is not None:
            if not (
                isinstance(clause_motion, dict)
                and isinstance(clause_motion.get("global_round"), int)
                and not isinstance(clause_motion.get("global_round"), bool)
                and isinstance(clause_motion.get("clause_index"), int)
                and isinstance(clause_motion.get("version"), int)
                and not isinstance(clause_motion.get("version"), bool)
                and isinstance(clause_motion.get("by"), str)
                and clause_motion["by"] in actors
                and clause_motion["clause_index"] == stored_index
                and clause_motion["global_round"] == int(engine.state.round)
            ):
                clause_motion = None
        if (
            not isinstance(actors, list)
            or any(not isinstance(actor, str) or not actor for actor in actors)
            or len(set(actors)) != len(actors)
            or not {my_actor, opponent_actor}.issubset(set(actors))
            or viewer not in actors
            or not isinstance(case_id, str)
            or not isinstance(seats, list)
            or any(not isinstance(seat, dict) for seat in seats)
            or not isinstance(signatures, dict)
            or any(not isinstance(party, str) or isinstance(version, bool) or not isinstance(version, int) for party, version in signatures.items())
            or not isinstance(sign_refusals, dict)
            or any(
                not isinstance(party, str)
                or party not in actors
                or isinstance(version, bool)
                or not isinstance(version, int)
                for party, version in sign_refusals.items()
            )
            or not isinstance(votes, dict)
            or any(not isinstance(party, str) or vote not in ("yes", "no", "abstain") for party, vote in votes.items())
            or not isinstance(vote_rule, dict)
            or not isinstance(relationship_changes, list)
            or any(not isinstance(item, dict) for item in relationship_changes)
            or (ending_id is not None and not isinstance(ending_id, str))
            or ai_mode not in ("online", "offline", "auto")
            or play_mode not in ("join", "auto")
            or not isinstance(degraded_actors, list)
            or any(not isinstance(actor, str) or actor not in actors for actor in degraded_actors)
            or len(set(degraded_actors)) != len(degraded_actors)
            or not isinstance(flags, list)
            or any(not isinstance(flag, str) or not flag for flag in flags)
            or negotiation_mode != clause_flow.CLAUSE_MODE
            or clause_phase not in clause_flow.CLAUSE_PHASES
        ):
            raise ValueError()
        rec = SessionRecord(
            session_id=session_id,
            scenario_id=scenario_id,
            my_actor=my_actor,
            opponent_actor=opponent_actor,
            mode=mode,
            system_prompt=system_prompt,
            initial_indexes=copy.deepcopy(initial_indexes),
            model_options=SimpleNamespace(
                no_json_mode=options["no_json_mode"],
                temperature=float(temperature),
            ),
            mutation_lock=threading.Lock(),
            state_lock=threading.Lock(),
            engine=engine,
            runtime=runtime,
            idempotency_ledger=ledger,
            my_hands_in_round=my_hands_in_round,
            snapshots=validate_snapshots(document.get("snapshots")),
            case_id=case_id,
            actors=copy.deepcopy(actors),
            viewer=viewer,
            seats=copy.deepcopy(seats),
            signatures=copy.deepcopy(signatures),
            votes=copy.deepcopy(votes),
            vote_rule=copy.deepcopy(vote_rule),
            ending_id=ending_id,
            side_talks=copy.deepcopy(side_talks),
            relationships=relationships,
            relationship_changes=copy.deepcopy(relationship_changes),
            ai_mode=ai_mode,
            play_mode=play_mode,
            degraded_actors=copy.deepcopy(degraded_actors),
            flags=copy.deepcopy(flags),
            negotiation_mode=negotiation_mode,
            clauses=clauses,
            clause_phase=clause_phase,
            clause_round=stored_round,
            current_clause_index=stored_index,
            clause_motion=clause_motion,
            sign_refusals=copy.deepcopy(sign_refusals),
        )
        coach_cache = decode_coach_cache(document.get("coach_cache"))
        if coach_cache is not None:
            coach_version, coach_fingerprint, coach_advice = coach_cache
            rec.coach_cache[coach_version] = (coach_fingerprint, coach_advice)
        status, terminal_type, error = normalize_auto_fields(document, engine)
        rec.auto_status = status
        rec.auto_terminal_type = terminal_type
        rec.auto_last_error = error
        return rec
    except ApiError:
        raise
    except (AttributeError, KeyError, TypeError, ValueError):
        raise ApiError(500, "INTERNAL_ERROR", SESSION_RECORD_ERROR_DETAIL)


def persist_session(
    rec: SessionRecord,
    engine: RulesEngine,
    runtime: RuntimeMetadata,
    idempotency_ledger: dict,
    auto_status: AutoStatus,
    auto_terminal_type: str | None,
    auto_last_error: AutoError | dict | None,
    my_hands_in_round: int | None = None,
    clauses: list | None = None,
    clause_phase: str | None = None,
    clause_round: int | None = None,
    current_clause_index: int | None = None,
    clause_motion: dict | None = None,
    clause_motion_set: bool = False,
    side_talks: list | None = None,
    relationships: dict | None = None,
    relationship_changes: list | None = None,
) -> dict:
    snapshot = build_session_snapshot(engine, runtime, auto_status)
    merged = merge_snapshot(rec.snapshots, snapshot)
    document = encode_session_document(
        rec,
        engine,
        runtime,
        idempotency_ledger,
        auto_status,
        auto_terminal_type,
        auto_last_error,
        my_hands_in_round,
        snapshots=merged,
        clauses=clauses,
        clause_phase=clause_phase,
        clause_round=clause_round,
        current_clause_index=current_clause_index,
        clause_motion=clause_motion,
        clause_motion_set=clause_motion_set,
        side_talks=side_talks,
        relationships=relationships,
        relationship_changes=relationship_changes,
    )
    get_session_store().write(document)
    with rec.state_lock:
        rec.snapshots = merged
    return document


def project_auto_status(rec: SessionRecord) -> AutoStatusResponse:
    with rec.state_lock:
        fact_status, fact_terminal, facts_valid = engine_record_facts(rec.engine)
        status = rec.auto_status
        terminal_type = rec.auto_terminal_type
        error = rec.auto_last_error
        if not facts_valid:
            status, terminal_type, error = "error", None, invalid_auto_error()
        elif fact_status == "ended" and status != "error":
            if status == "done" and terminal_type == fact_terminal and error is None:
                terminal_type = fact_terminal
            else:
                status, terminal_type, error = "error", fact_terminal, invalid_auto_error()
        elif fact_status == "active" and status != "error":
            if status == "done" or terminal_type is not None:
                status, terminal_type, error = "error", None, invalid_auto_error()
            elif status == "running" and error is not None:
                status, terminal_type, error = "error", None, invalid_auto_error()
        error_data = auto_error_dict(error)
        return AutoStatusResponse(
            session_id=rec.session_id,
            status=status,
            current_round=rec.engine.state.round,
            terminal_type=terminal_type,
            last_error=AutoErrorResponse(**error_data) if error_data is not None else None,
        )


def latest_offer(public: dict, actor: str) -> dict:
    offers = [offer for offer in public["offers"] if offer.get("actor") == actor]
    if not offers:
        return {"version": 0, "offers": {}}
    latest = max(offers, key=lambda offer: offer["version"])
    return {"version": latest["version"], "offers": copy.deepcopy(latest["clauses"])}


def action_event_count(public_events: Any) -> int:
    """已提交行动数（我方 + 对手）：顶层 version 与 base_version 的唯一口径。"""
    if not isinstance(public_events, list):
        return 0
    return sum(
        1 for event in public_events
        if isinstance(event, dict) and event.get("type") == "action"
    )


def _is_number(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _clean_number(value: Any) -> int | float:
    """整数值的 float 归一成 int，避免投影里出现 800.0 这种噪声。"""
    if isinstance(value, float) and value.is_integer():
        return int(value)
    return value


DEFAULT_ACTION_POINTS_PER_ROUND = 4


def scenario_budget(scenario: dict) -> int:
    """action_points_per_round = **我方**每回合可出手数。

    口径（11/19 定死）：
    - 默认 4；子议题 >= 4 的场景 5。该值由场景覆盖层
      （scenario_overrides.apply_overrides）按条款数写入场景，
      这里只做兜底与校验，不再从引擎的共享计数反推。
    - 一次 /action = 我方一手 + 对手一手；本项目里"手"只数我方行动。
    - action_points 对外恒等于本函数返回值（D 回签：只显示上限、不递减），
      真实剩余手数由 action_points_left 表达。
    """
    raw = scenario.get("action_points_per_round", DEFAULT_ACTION_POINTS_PER_ROUND)
    if isinstance(raw, bool) or not isinstance(raw, int) or raw < 0:
        return DEFAULT_ACTION_POINTS_PER_ROUND
    return raw


def project_clause_defs(scenario: dict, my_offers: dict) -> list[dict]:
    """把我方场景条款投影成前端 defs。

    数量跟随场景（ai_governance 3 条、芯片场景 4 条），不硬凑 5 条。
    initial 取我方最新报价里该条款的取值；还没报价时回落到场景初始值。
    """
    defs: list[dict] = []
    for clause in scenario.get("clauses") or []:
        if not isinstance(clause, dict):
            continue
        name = clause.get("name")
        if not isinstance(name, str) or not name:
            continue
        entry = my_offers.get(name) if isinstance(my_offers, dict) else None
        offered = entry.get("option") if isinstance(entry, dict) else None
        unit = clause.get("unit") if isinstance(clause.get("unit"), str) else ""
        if clause.get("type") == "numeric":
            range_value = clause.get("range")
            low, high = 0, 0
            if isinstance(range_value, (list, tuple)) and len(range_value) == 2:
                low, high = range_value
            step = clause.get("step")
            if isinstance(step, bool) or not _is_number(step) or step <= 0:
                step = 1
            initial = offered if _is_number(offered) else clause.get("initial")
            if not _is_number(initial):
                initial = low
            defs.append({
                "name": name,
                "type": "numeric",
                "unit": unit,
                "range": {
                    "min": _clean_number(low),
                    "max": _clean_number(high),
                    "step": _clean_number(step),
                },
                "options": None,
                "option_labels": None,
                "initial": _clean_number(initial),
            })
            continue
        options = [
            option.get("id")
            for option in clause.get("options") or []
            if isinstance(option, dict) and isinstance(option.get("id"), str)
        ]
        labels = {
            option.get("id"): option["label"]
            for option in clause.get("options") or []
            if isinstance(option, dict)
            and isinstance(option.get("id"), str)
            and isinstance(option.get("label"), str)
            and option["label"].strip()
            and option["label"] != option.get("id")
        }
        initial = offered if isinstance(offered, str) and offered in options else clause.get("initial")
        if initial not in options:
            initial = options[0] if options else None
        defs.append({
            "name": name,
            "type": "enum",
            "unit": unit,
            "range": None,
            "options": options,
            "option_labels": labels or None,
            "initial": initial,
        })
    return defs


# ---------------------------------------------------------------------------
# speaker_score：D 11/17 选定方案 (b)，A 侧按规则启发式，source 固定 "rule"。
#
# 只读 action_history / public_state / 场景公开定义，不碰引擎状态、不算第二套
# 总分；前端只做展示与 S/A/B/C/D 映射。开关只有一处：
#   SPEAKER_SCORE_MODE = "rule"        规则启发式（当前默认）
#   SPEAKER_SCORE_MODE = "passthrough" D 改口选 (a)：服务端不造数，整块 null
#   SPEAKER_SCORE_MODE = "off"         选 (c)：本轮不上，整块 null
# 三种策略挂在同一张表里，主路径不做 if/elif 分支。
# ---------------------------------------------------------------------------
SPEAKER_SCORE_MODE = os.environ.get("SPEAKER_SCORE_MODE", "rule").strip().lower()
SPEAKER_SCORE_WEIGHTS = {
    "position_clarity": 0.25,
    "diplomatic_tact": 0.20,
    "emotional_control": 0.20,
    "substance_quality": 0.35,
}
SPEAKER_WARNING_IGNORES = frozenset({"缺少 mood", "缺少 round_summary"})
_MISSING = object()


def action_history_view(
    public: dict,
    runtime: RuntimeMetadata,
    player_actor: str = MY_ACTOR,
    actors: list | None = None,
    relationships: dict | None = None,
    ended: bool | None = None,
) -> list[dict]:
    """公开行动账本：与 project_engine_state 使用同一套 origin/warnings 口径。"""
    action_meta = {action_id: (origin, warnings) for action_id, origin, warnings in runtime.action_meta}
    history = []
    for event in public["public_events"]:
        if event.get("type") != "action":
            continue
        record = copy.deepcopy(event)
        # 旧会话里模型可能已经把（S05）写进了行动记录；展示时一并洗掉，
        # 否则刷新旧局仍会在对话框里看到来源编号。
        if isinstance(record.get("public_message"), str):
            record["public_message"] = strip_source_citations(
                record["public_message"]
            )
        # 冻结单 §4：target_party_id 键恒定存在，缺省写 null（不是空串、不省略）。
        record.setdefault("target_party_id", None)
        default_origin = "human" if record.get("actor") == player_actor else "opponent_ai"
        origin, warnings = action_meta.get(record.get("action_id"), (default_origin, ()))
        record["origin"] = origin
        record["warnings"] = list(warnings)
        history.append(record)
    return card_ledger.enrich_history(
        history,
        actors=actors,
        relationships=relationships,
        ended=bool(public.get("status") == "ended" if ended is None else ended),
    )


def _score_int(value: float) -> int:
    return max(0, min(100, int(round(value))))


def _clause_defs(scenario: dict) -> dict[str, dict]:
    return {
        clause["name"]: clause
        for clause in scenario.get("clauses") or []
        if isinstance(clause, dict) and isinstance(clause.get("name"), str)
    }


def _option_of(entry: Any) -> Any:
    return entry.get("option") if isinstance(entry, dict) else entry


def _numeric_option(value: Any) -> float | None:
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return float(value)
    if isinstance(value, str):
        text = value.strip()
        if re.fullmatch(r"-?\d+(?:\.\d+)?", text):
            return float(text)
    return None


def _is_concession(clause: dict | None, previous: Any, current: Any, opponent: Any) -> bool:
    """让步 = 朝对方最新立场移动；没有对方锚点时，任何改动都按试探性让步计。"""
    if opponent is _MISSING or opponent is None:
        return True
    if previous == opponent:
        return current != opponent
    if current == opponent:
        return True
    if clause is not None and clause.get("type") == "numeric":
        before = _numeric_option(previous)
        after = _numeric_option(current)
        target = _numeric_option(opponent)
        if before is not None and after is not None and target is not None:
            return abs(after - target) < abs(before - target)
    return False


def _open_issues_before_accept(my_plan: dict, opponent_plan: dict, scenario: dict) -> list[str]:
    """复刻引擎口径：双方都未表态，或双方表态但取值冲突，才算未决。"""
    issues = []
    for clause in scenario.get("clauses") or []:
        name = clause.get("name")
        if not isinstance(name, str):
            continue
        mine = my_plan.get(name, _MISSING)
        theirs = opponent_plan.get(name, _MISSING)
        if mine is _MISSING and theirs is _MISSING:
            issues.append(name)
        elif mine is not _MISSING and theirs is not _MISSING and mine != theirs:
            issues.append(name)
    return issues


def _speaker_metrics(history: list[dict], public: dict, scenario: dict, me: str) -> dict:
    clauses = _clause_defs(scenario)
    my_plan: dict = {}
    opponent_plan: dict = {}
    metrics = {
        "my_actions": 0,
        "my_offers": 0,
        "my_inquiries": 0,
        "inquiry_yield": 0,
        "condition_actions": 0,
        "reciprocated_concessions": 0,
        "final_offer": False,
        "accept_no_open_issues": None,
        "walks": 0,
        "redline_hits": 0,
        "soft_redline_hits": 0,
        "meaningful_warnings": 0,
        "empty_messages": 0,
        "message_actions": 0,
    }
    statement_indexes = []

    for index, event in enumerate(history):
        actor = event.get("actor")
        action_type = event.get("action_type")
        patch = event.get("offer_patch") or {}
        if not isinstance(patch, dict):
            patch = {}

        if actor != me:
            if action_type in OFFER_ACTIONS:
                for name, entry in patch.items():
                    opponent_plan[name] = _option_of(entry)
            continue

        metrics["my_actions"] += 1
        message = event.get("public_message")
        if isinstance(message, str) and message.strip():
            metrics["message_actions"] += 1
        else:
            metrics["empty_messages"] += 1
        for warning in event.get("warnings") or []:
            if str(warning) not in SPEAKER_WARNING_IGNORES:
                metrics["meaningful_warnings"] += 1

        if action_type == "statement":
            metrics["my_inquiries"] += 1
            statement_indexes.append(index)
        elif action_type == "walk_away":
            metrics["walks"] += 1
        elif action_type == "accept":
            issues = _open_issues_before_accept(my_plan, opponent_plan, scenario)
            metrics["accept_no_open_issues"] = len(issues) == 0

        if action_type not in OFFER_ACTIONS:
            continue

        metrics["my_offers"] += 1
        if action_type == "final_offer":
            metrics["final_offer"] = True
        conditions = event.get("conditions") or []
        if conditions:
            metrics["condition_actions"] += 1

        changed = 0
        concessions = 0
        for name, entry in patch.items():
            value = _option_of(entry)
            previous = my_plan.get(name, _MISSING)
            clause = clauses.get(name)
            if clause is not None:
                if is_redline_violation(clause, value, me):
                    metrics["redline_hits"] += 1
                elif is_soft_redline_violation(clause, value, me):
                    metrics["soft_redline_hits"] += 1
            if previous is not _MISSING and value != previous:
                changed += 1
                if _is_concession(clause, previous, value, opponent_plan.get(name, _MISSING)):
                    concessions += 1
            my_plan[name] = value

        if changed and (conditions or action_type == "conditional_exchange"):
            metrics["reciprocated_concessions"] += 1

    for index in statement_indexes:
        if index + 1 >= len(history):
            continue
        following = history[index + 1]
        if (
            following.get("actor") != me
            and following.get("action_type") in OFFER_ACTIONS
        ):
            metrics["inquiry_yield"] += 1

    metrics["open_issues_now"] = len(public.get("open_issues") or [])
    return metrics


def _speaker_feedback(metrics: dict, terminal_type: str | None) -> str:
    if metrics["redline_hits"] or metrics["soft_redline_hits"]:
        return "红线附近动作偏多，先稳住立场，再用条件交换换取空间。"
    if metrics["walks"]:
        return "过早退出让可谈议题流失，下次先试探对方可接受的条件。"
    if terminal_type == "FULL_AGREEMENT":
        return "达成完整协议，报价清楚、对价也换到了，继续保持节奏。"
    if terminal_type == "PARTIAL_AGREEMENT":
        return "拿到部分协议，未决议题还差一轮收口，下次先清空待议项。"
    if terminal_type in ("DEADLOCK", "WITHDRAWAL", "ROUNDS_EXHAUSTED"):
        return "本轮未能收口，探询偏少；下一步先问清优先项再报价。"
    if not metrics["my_inquiries"]:
        return "报价清楚但探询偏少，先问清对方优先项再让步更有空间。"
    if metrics["my_offers"] > 1 and not metrics["reciprocated_concessions"]:
        return "让步没有换到明确对价，下次把条件写进交换里。"
    return "立场表达清楚，节奏稳；下一步把关键条件写实，推动对方回应。"


def _rule_speaker_score(rec: SessionRecord, engine: RulesEngine, public: dict, history: list[dict]) -> dict | None:
    metrics = _speaker_metrics(history, public, engine.scenario, rec.my_actor)
    if metrics["my_actions"] == 0:
        return None

    terminal_type = None
    coverage = 0.0
    terminal_round = int(public.get("round") or 1)
    if engine.state.status == "ended":
        evaluation = engine.evaluate(rec.my_actor)
        terminal_type = evaluation.get("terminal_type")
        quality = evaluation.get("agreement_quality") or {}
        coverage = quality.get("coverage") or 0.0
        terminal = engine.state.terminal or {}
        terminal_round = int(terminal.get("round") or terminal_round)

    max_rounds = max(1, int(engine.scenario.get("max_rounds") or 12))
    efficiency = 0
    if engine.state.status == "ended":
        efficiency = int(round(12 * max(0.0, 1 - (terminal_round - 1) / max_rounds)))

    position = 50
    position += min(24, 6 * metrics["my_offers"])
    position += 8 if metrics["final_offer"] else 0
    position += 5 if metrics["my_offers"] and metrics["condition_actions"] else 0
    position += 4 if metrics["message_actions"] and not metrics["empty_messages"] else 0
    position += efficiency // 2

    diplomatic = 50
    diplomatic += min(18, 6 * metrics["my_inquiries"])
    diplomatic += min(12, 4 * metrics["condition_actions"])
    diplomatic += 6 if metrics["reciprocated_concessions"] else 0
    diplomatic += 4 if metrics["inquiry_yield"] else 0
    diplomatic += 4 if not metrics["walks"] else -10
    diplomatic -= min(12, 4 * metrics["meaningful_warnings"])
    diplomatic -= min(9, 3 * metrics["soft_redline_hits"])
    diplomatic += efficiency // 4

    emotional = 72
    emotional -= 18 * metrics["redline_hits"]
    emotional -= 8 * metrics["walks"]
    emotional -= min(15, 5 * metrics["meaningful_warnings"])
    emotional -= min(9, 3 * metrics["soft_redline_hits"])
    emotional += 6 if not metrics["redline_hits"] and not metrics["walks"] else 0
    emotional += 6 if metrics["message_actions"] and not metrics["empty_messages"] else 0
    emotional += 4 if metrics["accept_no_open_issues"] else 0
    emotional += efficiency // 3

    substance = 44
    if terminal_type == "FULL_AGREEMENT":
        substance += 18
    elif terminal_type == "PARTIAL_AGREEMENT":
        substance += 10
    substance += int(round(16 * float(coverage)))
    substance += 7 if metrics["accept_no_open_issues"] else 0
    substance += min(10, 5 * metrics["reciprocated_concessions"])
    substance += efficiency
    if terminal_type is not None:
        substance -= 4 * metrics["open_issues_now"]
    if terminal_type in ("DEADLOCK", "WITHDRAWAL", "ROUNDS_EXHAUSTED"):
        substance -= 8
    if metrics["walks"]:
        substance -= 6

    scores = {
        "position_clarity": _score_int(position),
        "diplomatic_tact": _score_int(diplomatic),
        "emotional_control": _score_int(emotional),
        "substance_quality": _score_int(substance),
    }
    total = sum(scores[key] * weight for key, weight in SPEAKER_SCORE_WEIGHTS.items())
    return {
        "total": _score_int(total),
        **scores,
        "feedback": _speaker_feedback(metrics, terminal_type),
        "source": "rule",
    }


def _passthrough_speaker_score(rec: SessionRecord, engine: RulesEngine, public: dict, history: list[dict]) -> None:
    """D 选 (a)：分数由 D 端算，服务端不伪造，默认给 null。"""
    return None


def _off_speaker_score(rec: SessionRecord, engine: RulesEngine, public: dict, history: list[dict]) -> None:
    """D 选 (c)：本轮不上评分，恒为 null。"""
    return None


SPEAKER_SCORE_STRATEGIES = {
    "rule": _rule_speaker_score,
    "passthrough": _passthrough_speaker_score,
    "off": _off_speaker_score,
}


def speaker_score_for(
    rec: SessionRecord,
    engine: RulesEngine,
    public: dict | None = None,
    history: list[dict] | None = None,
) -> dict | None:
    strategy = SPEAKER_SCORE_STRATEGIES.get(SPEAKER_SCORE_MODE)
    if strategy is None:
        return None
    if public is None:
        public = engine.public_state(rec.my_actor)
    if history is None:
        history = action_history_view(
            public,
            rec.runtime,
            actors=session_actors(rec),
            relationships=rec.relationships,
        )
    return strategy(rec, engine, public, history)


def apply_learning_performance(rec: SessionRecord, engine: RulesEngine, evaluation: dict) -> dict:
    """引擎的 learning_performance 恒为 None；在 A 侧就地覆盖，不改引擎。"""
    if isinstance(evaluation, dict) and evaluation.get("learning_performance") is None:
        evaluation["learning_performance"] = copy.deepcopy(speaker_score_for(rec, engine))
    return evaluation


def _coach_now() -> str:
    return datetime.now().astimezone().isoformat(timespec="seconds")


def _coach_normalize(text: str) -> str:
    return re.sub(r"\s+", "", text).lower()


def coach_text_ok(title: str, text: str) -> bool:
    """title + text 归一化后不得命中禁用词。"""
    blob = _coach_normalize(f"{title}{text}")
    return not any(_coach_normalize(word) in blob for word in FORBIDDEN_COACH_WORDS)


def _coach_clamp(text: str, limit: int) -> str:
    return text if len(text) <= limit else text[: limit - 1] + "…"


def coach_evidence_ok(
    evidence: dict,
    history_ids: set,
    basis_round: int,
    clause_names: set,
) -> bool:
    """§1.3 证据断言：round 在 1..basis_round、action_id 可查、clause 同名。"""
    if not isinstance(evidence, dict):
        return False
    if evidence.get("kind") not in ("action", "offer", "event"):
        return False
    round_no = evidence.get("round")
    if isinstance(round_no, bool) or not isinstance(round_no, int):
        return False
    if not 1 <= round_no <= basis_round:
        return False
    clause = evidence.get("clause")
    if clause is not None and clause not in clause_names:
        return False
    label = evidence.get("label")
    if not isinstance(label, str) or not label.strip() or len(label) > 20:
        return False
    if evidence.get("kind") == "action" and evidence.get("action_id") not in history_ids:
        return False
    return True


# 阶段五：小报价单的卡牌优先序。只挑「报价板 + 无角色条款」的卡，
# 否则 apply_hint 会指向一张必须写指定条款的卡，把玩家引到写不出的报价上。
COACH_HINT_CARD_ORDER = (
    "declare_position",
    "final_plan",
)
COACH_HINT_EXPECTED = "生成一条可提交报价；需你在报价板确认，不会自动提交。"


def _coach_number(value) -> float | None:
    """只认真正的数字：bool 与数字字符串都不算（C 的 numeric 约定）。"""
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    return value


def _coach_clause_range(clause: dict) -> tuple[float, float, float]:
    rng = clause.get("range") or {}
    low = _coach_number(rng.get("min"))
    high = _coach_number(rng.get("max"))
    step = _coach_number(rng.get("step"))
    low = 0.0 if low is None else float(low)
    high = 100.0 if high is None else float(high)
    step = 1.0 if not step or step <= 0 else float(step)
    if high < low:
        low, high = high, low
    return low, high, step


def _coach_snap(value: float, low: float, high: float, step: float):
    """对齐到 step 并收进 [low, high]；整数议题返回 int，别把 1200 写成 1200.0。"""
    snapped = round(value / step) * step
    snapped = min(high, max(low, snapped))
    if float(snapped).is_integer() and float(step).is_integer():
        return int(snapped)
    return snapped


def _coach_value_label(clause: dict, value) -> str:
    if value is None or value == "":
        return "未报价"
    if clause.get("type") == "numeric":
        unit = clause.get("unit") or ""
        return f"{value}{(' ' + unit) if unit else ''}"
    labels = clause.get("option_labels") or {}
    label = labels.get(value)
    return f"{value}（{label}）" if label else str(value)


def _coach_option_order(clause: dict) -> list[str]:
    """枚举议题按 option_id 排序（O1 < O2 < …）。

    案例里 `options` 的数组顺序不可靠（六方 I1 是 O2/O1/O3/O4/O5），
    直接按数组下标取「相邻档」会把 O2 和 O1 当成相邻，挪出来的建议没有方向。
    """
    options = [option for option in (clause.get("options") or []) if isinstance(option, str)]
    numbers = {}
    for option in options:
        match = re.match(r"^[A-Za-z]*(\d+)$", option)
        numbers[option] = (0, int(match.group(1)), option) if match else (1, 0, option)
    return sorted(options, key=lambda option: numbers[option])


def coach_redline_bounds(scenario: dict, actor: str) -> dict[str, dict]:
    """我方硬红线的机器可读边界，只给教练挑候选值时用。

    形状：{条款: {"low"/"high": 数字, "banned": [枚举选项]}}。
    只收硬红线（positions[actor].redline / redlines[actor]），软红线是倾向，
    不该把建议卡死；对方红线一律不读——那是私牌。
    """
    bounds: dict[str, dict] = {}
    for clause in (scenario or {}).get("clauses") or []:
        if not isinstance(clause, dict):
            continue
        name = clause.get("name")
        if not isinstance(name, str) or not name:
            continue
        entry: dict = {}
        if clause.get("type") == "numeric":
            position = (clause.get("positions") or {}).get(actor) or {}
            redline = position.get("redline") if isinstance(position, dict) else None
            if _is_number(redline):
                if position.get("redline_direction") == "above_is_violation":
                    entry["high"] = float(redline)
                else:
                    entry["low"] = float(redline)
        else:
            banned = [
                item
                for item in ((clause.get("redlines") or {}).get(actor) or [])
                if isinstance(item, str)
            ]
            if banned:
                entry["banned"] = banned
        if entry:
            bounds[name] = entry
    return bounds


def _coach_numeric_window(clause: dict, bound: dict | None) -> tuple[float, float, float]:
    low, high, step = _coach_clause_range(clause)
    if isinstance(bound, dict):
        if _coach_number(bound.get("low")) is not None:
            low = max(low, float(bound["low"]))
        if _coach_number(bound.get("high")) is not None:
            high = min(high, float(bound["high"]))
    return low, high, step


def _coach_propose_values(clause: dict, mine, theirs, bound: dict | None = None) -> tuple | None:
    """给我方一个合法且确实改动了条款的 from → to；给不出就返回 None。

    `bound` 是 coach_redline_bounds() 里该条款的一项：候选人只在「不踩自己硬红线」
    的取值域里挑，这样页面上的「定位报价板」不会把人引到一条会被 /check_move
    判 REDLINE_VIOLATION 的报价上。
    """
    if not isinstance(clause, dict):
        return None
    if clause.get("type") == "numeric":
        low, high, step = _coach_numeric_window(clause, bound)
        if high < low:
            return None
        base = _coach_number(mine)
        if base is None:
            base = _coach_number(clause.get("initial"))
        if base is None:
            base = low
        if base < low or base > high:
            # 现价已经踩线（历史报价越界）：先给一条拉回红线内的建议。
            return base, _coach_snap(base, low, high, step)
        anchor = _coach_number(theirs)
        if anchor is None:
            anchor = _coach_snap((low + high) / 2, low, high, step)
        anchor = min(high, max(low, anchor))
        to = _coach_snap((base + anchor) / 2, low, high, step)
        if to == base:
            direction = 1 if anchor >= base else -1
            to = _coach_snap(base + direction * step, low, high, step)
        if to == base:
            to = _coach_snap(base - direction * step, low, high, step)
        if to == base:
            return None
        return base, to

    ordered = _coach_option_order(clause)
    if not ordered:
        return None
    banned = set((bound or {}).get("banned") or [])
    legal = [option for option in ordered if option not in banned]
    if not legal:
        return None
    if mine in legal:
        base = mine
    elif mine in ordered:
        # 现价被自己红线禁掉：给离它最近的合法档，先去踩线的隐患。
        distance = ordered.index(mine)
        nearest = sorted(legal, key=lambda option: abs(ordered.index(option) - distance))
        return mine, nearest[0]
    elif clause.get("initial") in legal:
        base = clause.get("initial")
    else:
        base = legal[0]
    if theirs in legal and theirs != base:
        return base, theirs
    # 对方没表态：朝取值域中位走一档，且只在合法档里走。没有方向元数据时，
    # 「离开现状一步」是唯一站得住的建议，比按数组下标乱挪可解释。
    base_index = ordered.index(base)
    middle = (len(ordered) - 1) / 2
    step_dir = 1 if base_index < middle else -1
    for direction in (step_dir, -step_dir):
        index = base_index + direction
        if 0 <= index < len(ordered) and ordered[index] in legal:
            return base, ordered[index]
    for option in legal:
        if option != base:
            return base, option
    return None


def _coach_fallback_value(clause: dict, frm, to, bound: dict | None = None):
    """to 被拒后的备选：从 to 两侧由近到远找第一个合法值；优先不等于 from。

    只保证「合法且不等于 to」——离 to 最近的一档就是最省的那一步；
    实在没有别的取值（贴着取值域边缘）才退回 to 本身。
    """
    if clause.get("type") == "numeric":
        low, high, step = _coach_numeric_window(clause, bound)
        base = _coach_number(frm)
        target = _coach_number(to)
        if target is None:
            return None
        candidates = []
        for multiple in (1, 2, 3):
            candidates.append(target - multiple * step)
            candidates.append(target + multiple * step)
        legal = [
            candidate
            for candidate in candidates
            if low <= candidate <= high
            and _coach_snap(candidate, low, high, step) != target
        ]
        snapped = [_coach_snap(candidate, low, high, step) for candidate in legal]
        for value in snapped:
            if value != base:
                return value
        return snapped[0] if snapped else target

    ordered = _coach_option_order(clause)
    if to not in ordered:
        return None
    banned = set((bound or {}).get("banned") or [])
    legal = set(option for option in ordered if option not in banned)
    to_index = ordered.index(to)
    candidates = []
    for distance in (1, 2, 3):
        candidates.append(to_index + distance)
        candidates.append(to_index - distance)
    nearby = [
        ordered[index]
        for index in candidates
        if 0 <= index < len(ordered) and ordered[index] in legal
    ]
    for value in nearby:
        if value != frm:
            return value
    return nearby[0] if nearby else to


def _coach_card_ok(card: dict) -> bool:
    if not isinstance(card, dict):
        return False
    if card.get("available") is False:
        return False
    payload = card.get("payload") or {}
    if payload.get("kind") not in ("quote_board", "offer_patch") or payload.get("clause_role"):
        return False
    types = card.get("action_types")
    return not types or "offer" in types


def _coach_pick_card(cards: list[dict] | None) -> dict | None:
    """挑一张可以承载「改一条条款」的报价卡；卡池没给就退回基础行动。"""
    if not isinstance(cards, list) or not cards:
        return None
    by_id = {
        card.get("id"): card
        for card in cards
        if isinstance(card, dict) and isinstance(card.get("id"), str)
    }
    for card_id in COACH_HINT_CARD_ORDER:
        card = by_id.get(card_id)
        if card is not None and _coach_card_ok(card):
            return card
    for card in cards:
        if _coach_card_ok(card):
            return card
    return None


def coach_apply_hint(
    clause: dict,
    mine,
    theirs,
    cards: list[dict] | None,
    text: str,
    bound: dict | None = None,
) -> str | None:
    """next_move 的小报价单（冻结单 §2：JSON 字符串，单条 clause/from/to）。

    只读公开报价与本人私牌；不含对方私牌，也不提供一键提交。
    `bound` 是本人对该条款的硬红线，挑值时不会越过去。
    """
    if not isinstance(clause, dict) or not isinstance(clause.get("name"), str):
        return None
    pair = _coach_propose_values(clause, mine, theirs, bound)
    if pair is None:
        return None
    frm, to = pair
    if frm == to:
        return None
    fallback_to = _coach_fallback_value(clause, frm, to, bound)
    card = _coach_pick_card(cards)
    card_id = card.get("id") if isinstance(card, dict) else None
    name = clause["name"]
    hint = {
        "card_id": card_id,
        "action_type": "offer",
        "clause": name,
        "from": frm,
        "to": to,
        "why": text,
        "cost": {
            "ap": 1,
            "concession": f"{name}：{_coach_value_label(clause, frm)} → {_coach_value_label(clause, to)}",
        },
        "fallback": {"card_id": card_id, "clause": name, "to": fallback_to},
        "expected": COACH_HINT_EXPECTED,
    }
    return json.dumps(hint, ensure_ascii=False, separators=(",", ":"))


def build_coach_advice(
    version: int,
    round_no: int,
    clauses: list[dict],
    my_offers: dict,
    opponent_offers: dict,
    open_issues: list[str],
    history: list[dict],
    opponent_actor: str,
    me: str = MY_ACTOR,
    cards: list[dict] | None = None,
    bounds: dict[str, dict] | None = None,
) -> dict:
    """规则启发式，不调模型；同输入必须同输出（generated_at 由缓存层固定）。"""
    advice = {
        "status": "pending",
        "basis_round": round_no,
        "basis_version": version,
        "generated_at": None,
        "items": [],
        "fail_reason": None,
    }
    if version == 0:
        return advice

    clause_names = [clause["name"] for clause in clauses]
    clause_set = set(clause_names)
    history_ids = {
        event.get("action_id") for event in history if isinstance(event, dict)
    }
    patches_by_clause: dict[str, list[dict]] = {}
    for event in history:
        if not isinstance(event, dict):
            continue
        patch = event.get("offer_patch")
        if not isinstance(patch, dict):
            continue
        for name in patch:
            if isinstance(name, str):
                patches_by_clause.setdefault(name, []).append(event)

    def latest_patch(name: str, actor: str | None = None) -> dict | None:
        events = patches_by_clause.get(name, [])
        if actor is not None:
            events = [event for event in events if event.get("actor") == actor]
        return events[-1] if events else None

    def evidence_for(event: dict | None, clause: str | None, side: str) -> dict | None:
        if not isinstance(event, dict):
            return None
        action_id = event.get("action_id")
        event_round = event.get("round")
        if not isinstance(action_id, str) or isinstance(event_round, bool) or not isinstance(event_round, int):
            return None
        verb = COACH_ACTION_LABELS.get(event.get("action_type"), "行动")
        return {
            "kind": "action",
            "round": event_round,
            "action_id": action_id,
            "clause": clause,
            "label": _coach_clamp(f"R{event_round} {side}{verb}", 20),
        }

    items: list[dict] = []
    clause_by_name = {
        clause.get("name"): clause
        for clause in clauses
        if isinstance(clause, dict) and isinstance(clause.get("name"), str)
    }

    def try_add(kind: str, title: str, text: str, evidence: list[dict], hint: str | None = None) -> None:
        if len(items) >= COACH_MAX_ITEMS:
            return
        if not evidence or not 30 <= len(text) <= 90:
            return
        if not coach_text_ok(title, text):
            return
        if any(
            not coach_evidence_ok(item, history_ids, round_no, clause_set)
            for item in evidence
        ):
            return
        items.append({
            "id": f"ca-{version}-{len(items) + 1}",
            "kind": kind,
            "title": _coach_clamp(title, 16),
            "text": text,
            "evidence": evidence,
            "ap_cost": 1 if kind == "next_move" else None,
            "apply_hint": hint,
        })

    def hint_for(name: str, text: str) -> str | None:
        return coach_apply_hint(
            clause_by_name.get(name, {}),
            (my_offers.get(name) or {}).get("option") if isinstance(my_offers.get(name), dict) else None,
            (opponent_offers.get(name) or {}).get("option") if isinstance(opponent_offers.get(name), dict) else None,
            cards,
            text,
            (bounds or {}).get(name),
        )

    open_set = [name for name in open_issues if name in clause_set]
    for name in open_set:
        mine = my_offers.get(name) if isinstance(my_offers, dict) else None
        theirs = opponent_offers.get(name) if isinstance(opponent_offers, dict) else None
        if isinstance(mine, dict) and isinstance(theirs, dict):
            if mine.get("option") == theirs.get("option"):
                continue  # 已一致，交给下面的 opportunity 分支
            evidence = [
                item for item in (
                    evidence_for(latest_patch(name, me), name, "我方"),
                    evidence_for(latest_patch(name, opponent_actor), name, "对手"),
                ) if item is not None
            ]
            latest_round = max((item["round"] for item in evidence), default=round_no)
            try_add(
                "risk",
                f"「{name}」仍未收敛",
                f"第{latest_round}轮双方对「{name}」的取值仍不一致，建议先确认该项口径再安排让步顺序，避免把分歧直接带进终局。",
                evidence,
            )
        elif not isinstance(mine, dict) and not isinstance(theirs, dict):
            anchor = latest_patch(name) or (history[-1] if history else None)
            anchor_patch = anchor.get("offer_patch") if isinstance(anchor, dict) else None
            anchor_clause = name if isinstance(anchor_patch, dict) and name in anchor_patch else None
            evidence = [
                item for item in (evidence_for(anchor, anchor_clause, "最近"),) if item is not None
            ]
            text = f"下一手就「{name}」提出明确取值：该项目前双方都未表态，先锁定一个可交换条款，再推进其余议题。"
            try_add(
                "next_move",
                f"下一手：{name}",
                text,
                evidence,
                hint_for(name, text),
            )
        else:
            # 阶段五：只有一方表过态（六方里很常见），也给下一手，并把
            # 对手的公开报价值当锚点，别让玩家在空白项上凭空开价。
            quoted_me = isinstance(mine, dict)
            anchor = latest_patch(name, me if quoted_me else opponent_actor) or (
                history[-1] if history else None
            )
            anchor_patch = anchor.get("offer_patch") if isinstance(anchor, dict) else None
            anchor_clause = name if isinstance(anchor_patch, dict) and name in anchor_patch else None
            evidence = [
                item for item in (
                    evidence_for(anchor, anchor_clause, "我方" if quoted_me else "对手"),
                ) if item is not None
            ]
            side = "我方" if quoted_me else "对手"
            text = f"「{name}」目前只有{side}表过态，下一手把该项取值写成明确条款，才好拿它与其余议题交换。"
            try_add(
                "next_move",
                f"下一手：{name}",
                text,
                evidence,
                hint_for(name, text),
            )

    for name in clause_names:
        if name in open_set:
            continue
        mine = my_offers.get(name) if isinstance(my_offers, dict) else None
        theirs = opponent_offers.get(name) if isinstance(opponent_offers, dict) else None
        if not (isinstance(mine, dict) and isinstance(theirs, dict)):
            continue
        if mine.get("option") != theirs.get("option"):
            continue
        evidence = [
            item for item in (
                evidence_for(latest_patch(name, me), name, "我方"),
                evidence_for(latest_patch(name, opponent_actor), name, "对手"),
            ) if item is not None
        ]
        try_add(
            "opportunity",
            f"「{name}」已见共识",
            f"「{name}」双方已给出相同取值，可作为本轮交换支点：建议公开确认该项共识，换取对方在未决议题上的让步。",
            evidence,
        )

    advice["status"] = "ready"
    advice["items"] = items
    advice["generated_at"] = _coach_now()
    return advice


def coach_advice_for(
    rec: SessionRecord,
    version: int,
    round_no: int,
    open_issues: list[str],
    history: list[dict],
    my_offers: dict,
    opponent_offers: dict,
    clauses: list[dict],
    cards: list[dict] | None = None,
    opponent_actor: str | None = None,
    bounds: dict[str, dict] | None = None,
) -> dict:
    """get-or-create，按 (version, 行动账本指纹) 缓存，同一版本只算一次。

    opponent_actor：本次投影里的「第一个非本人席位」。六方局里它和
    SessionRecord.opponent_actor 不一定同一个 actor；教练的「对手」证据标签
    必须跟 opponent_offers 同源，否则会出现「拿 cn 的报价、标成对手（us）」。
    """
    fingerprint = tuple(
        event.get("action_id") for event in history if isinstance(event, dict)
    )
    with rec.coach_lock:
        cached = rec.coach_cache.get(version)
        if cached is not None and cached[0] == fingerprint:
            return copy.deepcopy(cached[1])
        try:
            advice = build_coach_advice(
                version=version,
                round_no=round_no,
                clauses=clauses,
                my_offers=my_offers,
                opponent_offers=opponent_offers,
                open_issues=open_issues,
                history=history,
                opponent_actor=opponent_actor or rec.opponent_actor,
                me=rec.my_actor,
                cards=cards,
                bounds=bounds,
            )
        except Exception:
            # 生成失败一律降级为 failed，不许把 /state 打成 500。
            advice = {
                "status": "failed",
                "basis_round": round_no,
                "basis_version": version,
                "generated_at": None,
                "items": [],
                "fail_reason": "教练建议生成失败，可稍后重试",
            }
        rec.coach_cache[version] = (fingerprint, advice)
        if len(rec.coach_cache) > COACH_CACHE_LIMIT:
            for stale in sorted(rec.coach_cache)[: len(rec.coach_cache) - COACH_CACHE_LIMIT]:
                rec.coach_cache.pop(stale, None)
        return copy.deepcopy(advice)


def initial_relationships(actors: list[str], overrides: dict | None = None) -> dict[str, dict[str, int]]:
    if overrides is None:
        overrides = {}
    if not isinstance(overrides, dict):
        raise ValueError("relationships_initial 必须是按看方分层的对象")
    result = {
        observer: {target: 50 for target in actors if target != observer}
        for observer in actors
    }
    for observer, row in overrides.items():
        if observer not in result or not isinstance(row, dict):
            raise ValueError("成对信任包含未知看方或非法行")
        for target, value in row.items():
            if target not in result[observer]:
                raise ValueError("成对信任包含未知被看方或自身关系")
            if isinstance(value, bool) or not isinstance(value, int) or not 0 <= value <= 100:
                raise ValueError("成对信任必须是 0–100 的整数")
            result[observer][target] = value
    return result


def relationship_level(value: int) -> str:
    if value < 35:
        return "cold"
    if value < 65:
        return "neutral"
    return "warm"


def trust_change(
    relationships: dict,
    changes: list,
    actors: list[str],
    observer: str,
    target: str,
    delta: int,
    *,
    global_round: int,
    slip_id: str | None = None,
) -> dict:
    """成对信任的唯一写入口径：截断到 0–100、留一条流水（原地改传入的容器）。

    ``global_round`` 必须显式传：逐条款模式下它就是引擎轮次，但结算发生在「新状态
    已经算完、下一轮可能已经推进」之后，读 ``engine.state.round`` 会把一次第 3 轮的
    违约记到第 4 轮上（§9 待拍板项第 4 条）。``slip_id`` 让复盘能把一格信任变动挂回
    具体那张交易单；手动调整（测试 / 教练）传 ``None``。

    **只留真实变化**：截断后 ``after == before``（已经在 0 或 100）时不追加流水——
    流水是「发生过什么变化」，不是「谁想改多少」。返回值仍照给，调用方读 ``after``。

    W11 起所有信任写入——结算、手动、将来的 AI 应答——都走这一个函数，
    截断口径因此只有一份。
    """
    if observer not in actors or target not in actors or observer == target:
        raise ValueError("成对信任只能发生在不同有效席位之间")
    if isinstance(delta, bool) or not isinstance(delta, int):
        raise ValueError("成对信任增减必须是整数")
    before = initial_relationships(actors, relationships)[observer][target]
    after = max(0, min(100, before + delta))
    relationships.setdefault(observer, {})[target] = after
    change = {
        "observer": observer,
        "target": target,
        "before": before,
        "after": after,
        "delta": after - before,
        "round": int(global_round),
        "slip_id": slip_id,
    }
    if after != before:
        changes.append(change)
    return copy.deepcopy(change)


def change_relationship(
    rec: SessionRecord,
    observer: str,
    target: str,
    delta: int,
    *,
    global_round: int | None = None,
    slip_id: str | None = None,
) -> dict:
    """会话级的成对信任调整（手动 / 测试入口）；截断与流水交给 ``trust_change``。"""
    round_no = rec.engine.state.round if global_round is None else global_round
    return trust_change(
        rec.relationships,
        rec.relationship_changes,
        session_actors(rec),
        observer,
        target,
        delta,
        global_round=round_no,
        slip_id=slip_id,
    )


def relationship_views(
    actors: list[str], relationships: dict, viewer: str, changes: list[dict] | None = None
) -> dict[str, dict]:
    matrix = initial_relationships(actors, relationships)
    latest: dict[tuple[str, str], int] = {}
    for item in changes or []:
        if not isinstance(item, dict):
            continue
        observer = item.get("observer")
        target = item.get("target")
        delta = item.get("delta")
        if (
            observer in matrix and target in matrix[observer]
            and isinstance(delta, int) and not isinstance(delta, bool) and delta != 0
        ):
            latest[(observer, target)] = delta
    return {
        "relationships": {
            target: matrix[viewer][target] for target in actors if target != viewer
        },
        "relationships_incoming": {
            observer: matrix[observer][viewer] for observer in actors if observer != viewer
        },
        "relationship_levels": {
            observer: {
                target: None if target == observer else relationship_level(value)
                for target, value in matrix[observer].items()
            } | {observer: None}
            for observer in actors
        },
        "relationship_deltas": {
            "outgoing": {
                target: latest[(viewer, target)]
                for target in actors if (viewer, target) in latest
            },
            "incoming": {
                observer: latest[(observer, viewer)]
                for observer in actors if (observer, viewer) in latest
            },
        },
    }


def session_actors(rec: SessionRecord) -> list[str]:
    """全部席位；旧双边会话没有 actors 字段时按原两方推导。"""
    actors = [actor for actor in rec.actors if isinstance(actor, str) and actor]
    if actors:
        return list(dict.fromkeys(actors))
    return list(dict.fromkeys((rec.my_actor, rec.opponent_actor)))


def session_seats(rec: SessionRecord) -> list[dict]:
    if rec.seats:
        return copy.deepcopy(rec.seats)
    return [
        {
            "party_id": actor,
            "label": actor,
            "player_selectable": True,
        }
        for actor in session_actors(rec)
    ]


def resolve_viewer(rec: SessionRecord, viewer: str | None = None) -> str:
    selected = viewer or rec.my_actor
    if selected not in session_actors(rec):
        raise ApiError(
            400, "INVALID_VIEWER",
            f"viewer 必须是本会话席位之一：{', '.join(session_actors(rec))}。",
        )
    return selected


def is_multipart(rec: SessionRecord) -> bool:
    """是否多边会话：演员表超过 2 方即走逐席调度。"""
    return len(session_actors(rec)) >= MULTIPARTY_MIN_ACTORS


def acted_actors(engine: RulesEngine) -> list[str]:
    """本回合已经出过手的席位（按首次出手顺序，来自公开行动账本）。"""
    round_no = int(engine.state.round)
    seen: list[str] = []
    for event in engine.state.public_events:
        if not isinstance(event, dict) or event.get("type") != "action":
            continue
        if int(event.get("round") or 0) != round_no:
            continue
        actor = event.get("actor")
        if isinstance(actor, str) and actor and actor not in seen:
            seen.append(actor)
    return seen


def current_actor(rec: SessionRecord, engine: RulesEngine) -> str | None:
    """按 actors 固定顺序，本回合下一个应行动的席位；终局/轮次换挡后为 None。"""
    if engine.state.status != "active" or engine.state.phase == "ended":
        return None
    acted = set(acted_actors(engine))
    for actor in session_actors(rec):
        if actor not in acted:
            return actor
    return None


def turn_projection(rec: SessionRecord, engine: RulesEngine, viewer: str) -> dict:
    order = session_actors(rec)
    acted = acted_actors(engine)
    current = current_actor(rec, engine)
    index = order.index(current) if current in order else len(acted)
    can_act = bool(
        current == viewer
        and engine.state.status == "active"
        and engine.state.phase != "ended"
    )
    return {
        "order": order,
        "current": current,
        "index": index,
        "round": int(engine.state.round),
        "acted": acted,
        "is_my_turn": current == viewer,
        "can_act": can_act,
        "waiting_for": current if current and current != viewer else None,
    }


def index_history_view(public: dict, viewer: str) -> list[dict]:
    """viewer 自己的指数变化流水（来自 public_events 的 index_change）。

    delta 取事件里的实际变化（已 clamp），因此 sum(delta) == 当前值 - 初始值。
    """
    rows: list[dict] = []
    for event in (public or {}).get("public_events") or []:
        if not isinstance(event, dict) or event.get("type") != "index_change":
            continue
        if event.get("party") != viewer:
            continue
        try:
            delta = int(event.get("delta", 0))
            total = int(event.get("after", 0))
            round_no = int(event.get("round", 0))
        except (TypeError, ValueError):
            continue
        rows.append(
            {
                "round": round_no,
                "party": viewer,
                "index": event.get("index"),
                "delta": delta,
                "total": total,
                "reason": event.get("reason") or "",
                "event_id": event.get("event_id"),
            }
        )
    return rows


def vote_threshold(
    actor_count: int,
    vote_rule: dict | None,
    present_voting: int | None = None,
) -> int:
    """按投票规则算「通过」所需的最少 yes 票数。

    - two_thirds / 2/3：整数判定 ceil(2N/3)，六方 4；
    - two_thirds_present_voting：出席并投票者（不含弃权）的 2/3；
    - unanimity：N；consensus_minus_one：N-1（至少 1）；
    - majority：ceil(threshold*N)，threshold 缺省 1/2；
    - 其它：按 threshold 浮点比例上取整，缺省 2/3。
    """
    if actor_count <= 0:
        return 0
    rule = vote_rule or {}
    mode = rule.get("mode") or "two_thirds"
    if mode == "two_thirds_present_voting":
        voting = actor_count if present_voting is None else max(0, int(present_voting))
        return (2 * voting + 2) // 3 if voting else 0
    if mode in ("two_thirds", "2/3"):
        return (2 * actor_count + 2) // 3
    if mode == "unanimity":
        return actor_count
    if mode == "consensus_minus_one":
        return max(1, actor_count - 1)
    try:
        ratio = float(rule.get("threshold"))
    except (TypeError, ValueError):
        ratio = 0.5 if mode == "majority" else 2.0 / 3.0
    product = actor_count * ratio
    rounded = int(product)
    return rounded if product == rounded else rounded + 1


def tally_vote(votes: dict, actors: list, vote_rule: dict | None) -> dict:
    """统计一轮投票；纯函数，不读写会话。"""
    party_list = list(actors or [])
    counts = {"yes": 0, "no": 0, "abstain": 0}
    for party in party_list:
        value = (votes or {}).get(party)
        if value in counts:
            counts[value] += 1
    cast = counts["yes"] + counts["no"] + counts["abstain"]
    present = counts["yes"] + counts["no"]
    threshold = vote_threshold(len(party_list), vote_rule, present_voting=present)
    mode = (vote_rule or {}).get("mode") or "two_thirds"
    if mode == "two_thirds_present_voting":
        passed = present > 0 and counts["yes"] >= threshold
    else:
        passed = len(party_list) > 0 and counts["yes"] >= threshold
    return {
        **counts,
        "cast": cast,
        "total": len(party_list),
        "threshold": threshold,
        "passed": passed,
        "remaining": len(party_list) - cast,
    }


def finalize_ending(
    rec: SessionRecord,
    engine: RulesEngine,
    *,
    clauses: list | None = None,
    side_talks: list | None = None,
) -> dict | None:
    """终局时求值 ending_id；非终局返回 None。

    票/签署/运行时 flag 由会话记录持有（引擎存档不落这三项），求值前回填。
    12/12（W5）：逐条款局走完全部条款时，把「部分通过 / 全部维持现状」写进
    运行时 flag——案例结局表用两个可判定的 flag 区分这两种组合，不靠猜文本。

    12/15（W17）再回填两项，结局因此与暗线、与「没谈完就终局」的条款结果对齐：

    - **``darkline_used``**：朝美双方接受过场下交易时补进 flag。它由账本现推
      （:func:`side_talk_used_flags`），没有第二个写入方；``side_talks`` 显式传入
      时用它——逐手事务里账本还没提交回 ``rec``，同一手里刚接受的单不能被漏掉。
    - **终局协议**：退场 / 轮次耗尽 / 僵局都会在条款没谈完时结束会话。已锁定的
      条款不会回滚，它们就是本局实际形成的文本；结局表里「退场 + 条款组合」的
      条件（六方 E01 朝美密约）读的是 ``state.agreement``，不补这份协议就只能
      落回 ``WALK_AWAY``。已经封印过协议的会话不覆盖——那是本局真值。
    """
    terminal = engine.state.terminal
    if engine.state.status != "ended" or not isinstance(terminal, dict):
        return None
    engine.state.signatures = copy.deepcopy(rec.signatures)
    engine.state.votes = copy.deepcopy(rec.votes)
    flags = side_talk_used_flags(
        rec.flags, rec.side_talks if side_talks is None else side_talks
    )
    states = rec.clauses if clauses is None else clauses
    protocol = session_final_protocol(rec, engine, states)
    if protocol is not None:
        flags = list(dict.fromkeys(flags + protocol_runtime_flags(protocol)))
    elif engine.state.agreement is None:
        compose_terminal_agreement(engine, states)
    engine.state.flags = flags
    ending = resolve_ending(engine.state, engine.scenario, terminal.get("type"))
    ending_id = ending.get("id") if isinstance(ending, dict) else None
    if isinstance(ending_id, str) and ending_id:
        rec.ending_id = ending_id
    return ending if isinstance(ending, dict) else None


def action_version(engine: RulesEngine) -> int:
    """已提交行动数；与 /state.version、base_version 同一口径。"""
    return sum(
        1
        for event in engine.state.public_events
        if isinstance(event, dict) and event.get("type") == "action"
    )


def open_ballot(clauses: list[dict] | None) -> tuple[int, dict] | None:
    """当前开着的条款表决：返回（条款序号，条款状态）；没有则 ``None``。

    逐条款模式下「有没有票可投」只看这条：没有 ``voting`` 条款就是没有表决，
    不存在「先投一次整体票、事后再算」的旁路。
    """
    states = list(clauses or [])
    index = clause_flow.voting_index(states)
    if index is None:
        return None
    return index, states[index]


def ballot_tally(clause: dict, actors: list[str], vote_rule: dict | None) -> dict:
    """当前选票 + 投票规则 → 结算统计（含否决权修正）。

    门槛与分母沿用 :func:`tally_vote`：弃权既不算赞成也不缩分母。否决权席位
    （案例 ``vote_rule.veto``）投反对时，即使赞成票够也直接不通过（PRD §7.3）。
    ``vetoed`` / ``unanimous`` 只是给投影与复盘看的说明字段，不参与判定。
    """
    votes = dict((clause or {}).get("votes") or {})
    tally = tally_vote(votes, actors, vote_rule)
    rule = vote_rule if isinstance(vote_rule, dict) else {}
    veto = [party for party in (rule.get("veto") or []) if isinstance(party, str)]
    tally["vetoed"] = [party for party in veto if votes.get(party) == "no"]
    tally["unanimous"] = bool(tally["total"]) and tally["yes"] == tally["total"]
    if tally["vetoed"]:
        tally["passed"] = False
    return tally


# ---------------------------------------------------------------------------
# 12/12 阶段七（W5）：最终协议与签署门
#
# 接口只有三个，全部围绕「条款结算之后的收口」：
#   · :func:`session_final_protocol` 从条款状态组协议文本（不读报价账本）；
#   · :func:`compose_final_agreement` 把这份文本写进引擎 ``state.agreement``，
#     结局求值因此读的是条款结果，而不是「最后谁报了价」；
#   · :func:`signing_view` 给投影与签署门提供同一份「已签 / 拒签 / 待表态」。
#
# 终局时点：**全部席位都表过态**（签或拒签）才结算。不等墙钟、不掷骰，
# 与「所有超时都必须挂在事件上」的既有口径一致。
# ---------------------------------------------------------------------------
FINAL_PROTOCOL_ACTOR = "moderator"
SIGNING_PENDING_DETAIL = (
    "最终协议还差部分席位表态：请代表本方签署（agree=true）或拒签（agree=false），"
    "全部席位表态后本局自动给出结局。"
)


def session_final_protocol(
    rec: SessionRecord, engine: RulesEngine, clauses: list | None = None
) -> dict | None:
    """当前会话的最终协议（全部条款锁定才有）；否则 ``None``。"""
    states = rec.clauses if clauses is None else clauses
    if not clause_flow.all_locked(states):
        return None
    return clause_flow.final_protocol(list(states), engine.scenario)


def compose_final_agreement(
    engine: RulesEngine, clauses: list | None
) -> dict | None:
    """把条款组出来的最终协议写进引擎 ``state.agreement``，返回协议视图。

    逐条款主流程的最终协议**只能读条款状态**（PRD §9.2 / W4 移交第 2 条）：
    引擎的 ``agreement`` / ``effective_plan`` 仍停在报价账本上，未通过的条款其
    新方案还留在那里，照报价写会把「未通过」写成「已通过」。这里用
    :func:`clause_flow.final_protocol` 的文本覆盖它，并保留 ``kind="agreement"``
    让既有的协议质量 / BATNA 口径继续可用。
    """
    states = list(clauses or [])
    if not clause_flow.all_locked(states):
        return None
    try:
        protocol = clause_flow.final_protocol(states, engine.scenario)
    except darkline_contract.ContractError:
        return None
    engine.state.agreement = Offer(
        action_id="clause-final-protocol",
        actor=FINAL_PROTOCOL_ACTOR,
        version=int(engine.state.current_version or 0),
        clauses=copy.deepcopy(protocol["clauses"]),
        created_round=int(engine.state.round),
        kind="agreement",
        conditions=[],
    )
    return protocol


def protocol_runtime_flags(protocol: dict | None) -> list[str]:
    """条款组合落到运行时 flag 上：供案例结局表区分「部分通过」与「全部维持现状」。

    只写两个可判定的标记，不写任何条款文本：
    - ``clauses_all_maintained``：一条新约定都没形成（全部维持现状）；
    - ``clauses_partially_passed``：部分条款形成新约定、其余维持现状。

    全部通过（= 完整的全套新文本）不写 flag：那由各案例自己的结局条件
    （条款取值 + 签署数）区分，多一个 flag 只会让表更难读。
    """
    if not protocol:
        return []
    summary = protocol.get("summary") or {}
    settled = int(summary.get("settled") or 0)
    modified = int(summary.get("modified") or 0)
    maintained = int(summary.get("maintained") or 0)
    if not settled:
        return []
    if modified == 0 and maintained > 0:
        return ["clauses_all_maintained"]
    if 0 < modified < settled:
        return ["clauses_partially_passed"]
    return []


def protocol_terminal_type(
    protocol: dict | None,
    *,
    signed: int,
    actors: int,
    scenario: dict,
) -> str:
    """最终协议的终局类型：覆盖全 + 全员签署 → 完整协议，否则部分协议。

    ``FULL_AGREEMENT`` 的既有口径是「协议覆盖全部条款」，但逐条款流程里
    「覆盖全」不等于「所有人都签了」——部分签署的协议按 ``PARTIAL_AGREEMENT``
    结算，联合协议类结局（``COALITION_AGREEMENT`` / 案例的 E02 等）才可达。
    场景显式禁止部分协议时一律判僵局，与引擎 ``determine_terminal_type`` 同口径。
    """
    rules = scenario.get("terminal_rules") or {}
    partial_allowed = rules.get("partial_agreement_allowed", True) is not False
    rejected = int(((protocol or {}).get("summary") or {}).get("rejected") or 0)
    if not partial_allowed and (rejected or signed < actors):
        return "DEADLOCK"
    if rejected or signed < actors:
        return "PARTIAL_AGREEMENT"
    return "FULL_AGREEMENT"


def clause_summary_view(states: list | None) -> dict:
    """``/state.clause.summary``：修改 / 维持 / 未采用三个计数（PRD §13.3.5）。"""
    return clause_flow.protocol_summary(list(states or []))


def signing_view(rec: SessionRecord, engine: RulesEngine, clauses: list | None = None) -> dict:
    """``/state.clause.signing``：签署门的逐席状态（签 / 拒签 / 待表态）。

    只认「签的是当前文本版本」的签署——旧文本上的签署在最终协议作废，
    统计口径与引擎 ``resolve_ending`` 的有效签署一致（``signatures[p] == version``）。
    """
    actors = session_actors(rec)
    version = int(engine.state.current_version or 0)
    signatures = rec.signatures if isinstance(rec.signatures, dict) else {}
    refusals = rec.sign_refusals if isinstance(rec.sign_refusals, dict) else {}
    signed = [party for party in actors if signatures.get(party) == version]
    declined = [party for party in actors if party in refusals]
    pending = [party for party in actors if party not in signed and party not in declined]
    return {
        "signed": signed,
        "declined": declined,
        "pending": pending,
        "complete": bool(actors) and not pending,
        "ready": clause_flow.all_locked(rec.clauses if clauses is None else clauses),
    }


def ai_ballot_value(
    scenario: dict,
    clause_id: str,
    draft: Any,
    actor: str,
    obligations: list[dict] | None = None,
) -> str:
    """AI 席位对冻结文本的一票（确定性，W5 的兜底口径 + W16 的义务叠加）。

    规则：
    1. 冻结文本踩到本方硬红线 → 反对（**排在义务之前**：红线是场景的硬约束，
       不该为了让一张交易单兑现就去投一张踩自己红线的票；这类义务在 AI 应答那一步
       就该被拒，走不到这里）；
    2. 本方有一张已接受、未结算的票类义务，且冻结文本正是约定的取值 → 赞成
       （W16：AI 读自身义务，不无意违约。条款通过与否不影响这次守约判定，
       但投 no / 弃权会把 `honored` 改成 `broken`）；
    3. 冻结文本对本方的评价不如现状 → 反对；否则赞成。

    不掷骰、不联网：同一份输入永远得到同一票。
    """
    clause = clause_by_id(scenario or {}, clause_id)
    if clause is None or not isinstance(draft, (str, int, float)) or isinstance(draft, bool):
        return "no"
    if isinstance(draft, str) and not draft.strip():
        return "no"
    if is_redline_violation(clause, draft, actor):
        return "no"
    for obligation in obligations or []:
        if not isinstance(obligation, dict) or obligation.get("kind") != "vote":
            continue
        if obligation.get("clause") != clause_id:
            continue
        try:
            same = darkline_rules.option_key(draft) == darkline_rules.option_key(
                obligation.get("option")
            )
        except darkline_contract.ContractError:
            same = False
        if same:
            return "yes"
    baseline = clause.get("initial")
    if clause_score(clause, draft, actor) + 1e-9 < clause_score(clause, baseline, actor):
        return "no"
    return "yes"


def ai_signs_agreement(scenario: dict, protocol: dict | None, actor: str) -> bool:
    """AI 席位是否签署最终协议：踩红线、或整份协议不如现状 → 拒签。

    「不如现状」用 ``package_utility``（引擎口径的协议效用）与本方「全部条款
    维持初始值」的效用比较，避免同一份协议在 App 与复盘里给出相反结论。
    """
    clauses = (protocol or {}).get("clauses") or {}
    by_name = {
        item.get("name"): item
        for item in (scenario or {}).get("clauses") or []
        if isinstance(item, dict)
    }
    for name, entry in clauses.items():
        clause = by_name.get(name)
        if clause is None:
            continue
        option = entry.get("option") if isinstance(entry, dict) else entry
        if is_redline_violation(clause, option, actor):
            return False
    status_quo = {
        name: {"option": clause.get("initial")}
        for name, clause in by_name.items()
        if clause is not None
    }
    return package_utility(clauses, actor, scenario) + 1e-9 >= package_utility(
        status_quo, actor, scenario
    )


def clause_by_id(scenario: dict, clause_id: str) -> dict | None:
    """按条款 id（``I1``…）取场景条款；口径与 ``clause_flow.clause_ids`` 一致。

    交易单的 ``terms.*.clause``、``/state.clause.states[].clause_id`` 与判定流水都用
    条款 id，而场景条款按 ``issue_id`` 声明、没有时退回条款名。三处不能各写一份
    「id → 条款」的映射，否则暗线交易与条款流程会指向两条不同的条款。
    """
    if not isinstance(clause_id, str) or not clause_id:
        return None
    defs = _clause_defs(scenario or {})
    for name, identity in zip(
        clause_flow.clause_names(scenario or {}), clause_flow.clause_ids(scenario or {})
    ):
        if identity == clause_id:
            return defs.get(name)
    return None


def _clause_option_value(clause: dict, option: Any) -> Any:
    """把契约里的选项字符串还原成引擎口径的取值（数值条款要数字）。

    引擎的红线判定是 ``option < redline`` 这种数值比较，喂字符串会 TypeError；
    而交易单里 ``option`` 按契约恒为字符串（``"40"``）。转换只在这一处做，
    打分与红线因此永远看到同一个值。
    """
    if isinstance(clause, dict) and clause.get("type") == "numeric":
        number = _numeric_option(option)
        return number if number is not None else option
    return option


def _candidate_options(clause: dict) -> list[Any]:
    """条款的候选取值（还价加码用）：枚举取全部选项 id，数值取有意义的几个点。

    数值条款不按 step 铺满整个区间——场景的 ``range`` 可能很大而 step 很小，
    铺满会变成一次几万点的枚举；「有意义的点」只有现状、各方理想值与本人红线，
    加码本来就该落在这些锚点上。
    """
    if not isinstance(clause, dict):
        return []
    if clause.get("type") == "numeric":
        candidates: list[Any] = [clause.get("initial")]
        for position in (clause.get("positions") or {}).values():
            if not isinstance(position, dict):
                continue
            candidates.append(position.get("ideal"))
            candidates.append(position.get("redline"))
        span = clause.get("range") or []
        if isinstance(span, (list, tuple)) and len(span) >= 2:
            candidates.extend([span[0], span[1]])
        out: list[Any] = []
        seen: set[str] = set()
        for value in candidates:
            number = _numeric_option(value)
            if number is None:
                continue
            key = darkline_rules.option_key(number)
            if key in seen:
                continue
            seen.add(key)
            out.append(number)
        return out
    return [
        option.get("id")
        for option in clause.get("options") or []
        if isinstance(option, dict) and isinstance(option.get("id"), str)
    ]


def _better_option(
    clause: dict,
    option: Any,
    *,
    beneficiary: str,
    respect: str,
) -> Any | None:
    """比 ``option`` 对 ``beneficiary`` 更有利、且不踩 ``respect`` 红线的第一个取值。

    「对谁更有利」与「不能踩谁的红线」刻意分开：红线分支里两者是同一方（换成本方
    还能接受的取值），加码分支里则是「对我更好、但对方不会必然拒绝」（不踩对方硬
    红线，读取它不泄露私牌，场景 `redlines` / `positions` 本来就是公开条款定义）。

    排序按收益降序、条款原始顺序兜底；同一份输入永远得到同一个值（不掷骰）。
    """
    current = _clause_option_value(clause, option)
    baseline = clause_score(clause, current, beneficiary)
    best: tuple[float, int, Any] | None = None
    for order, candidate in enumerate(_candidate_options(clause)):
        if darkline_rules.option_key(candidate) == darkline_rules.option_key(current):
            continue
        if is_redline_violation(clause, candidate, respect):
            continue
        gain = clause_score(clause, candidate, beneficiary) - baseline
        if gain <= 1e-9:
            continue
        key = (gain, -order)
        if best is None or key > (best[0], best[1]):
            best = (gain, -order, candidate)
    return None if best is None else best[2]


def _better_own_option(clause: dict, option: Any, actor: str) -> Any | None:
    """红线分支：自己欠的那项换个取值——对本方更好，且不踩本方红线。"""
    return _better_option(clause, option, beneficiary=actor, respect=actor)


def _stronger_demand(clause: dict, option: Any, actor: str, other: str) -> Any | None:
    """加码分支：向对方索取一个对我更好、又不踩对方红线的取值。"""
    return _better_option(clause, option, beneficiary=actor, respect=other)


def side_talk_term_gain(scenario: dict, term: dict, actor: str) -> float:
    """「这项义务对我值多少」：比现状好为正、持平为零、更差为负。

    三类币种口径不同，但都锚在条款 ``initial``（现状）上：
    - ``vote`` / ``propose``：我拿到的是对方把条款写成 ``option`` → 与我方现状打分之差；
    - ``inaction``：我拿到的是对方**不提交** ``option`` → 好处是「避免 option」，
      所以取 ``现状分 − option 分``（对方越不提我讨厌的选项，我越满意）。
    """
    clause = clause_by_id(scenario, term.get("clause"))
    if clause is None:
        return 0.0
    option = _clause_option_value(clause, term.get("option"))
    baseline = clause_score(clause, clause.get("initial"), actor)
    value = clause_score(clause, option, actor)
    return baseline - value if term.get("kind") == "inaction" else value - baseline


def ai_side_talk_reply(
    scenario: dict,
    slip: dict,
    actor: str,
    *,
    relationships: dict | None = None,
    global_round: int = 1,
) -> dict:
    """AI 席位对一张交易单的处置（PRD §5.4 三步；确定性、不掷骰）。

    1. **门槛**：``relationships[AI][发起方] < 35`` → 直接拒绝，**不进还价**；
    2. **红线**：自己欠的那项踩本方硬红线 → 还价（换成本方还能接受的取值）或拒绝；
    3. **效用**：自己得到的那项能改善处境 → 接受；否则还价加码。

    信任等级只调节第 3 步的松紧：``neutral``（35–64）要求**严格**变好，
    ``warm``（65–100）与现状持平即可接受——对应 PRD §5.4 末段「35–64 加码；
    65–100 直接接受或小幅还价」。红线与效用两步不受等级影响。

    返回 ``{"action": "accept"|"counter"|"reject", "terms": dict|None,
    "reason": str, "trust": int, "level": str}``，**不改任何入参**。
    接线（在 AI 回合里真正回这张单）归 W16：本条只交付「一张单该怎么处置」
    这个判定结论，与结算同属判定层（阶段划分 §3.3）。
    """
    if not isinstance(slip, dict) or not isinstance(actor, str):
        raise ApiError(400, "INVALID_REQUEST", "AI 应答需要一张交易单与一个席位。")
    proposer = slip.get("proposer")
    counterparty = slip.get("counterparty")
    if actor == proposer:
        mine, theirs = "proposer_owes", "counterparty_owes"
    elif actor == counterparty:
        mine, theirs = "counterparty_owes", "proposer_owes"
    else:
        raise ApiError(400, "INVALID_PARTY", f"本方不在这张交易单上：{slip.get('id')}。")
    other = counterparty if actor == proposer else proposer
    terms = slip.get("terms") or {}
    # 信任读的是「AI 对发起方」那一格（relationships[AI][对方]），缺省按初始值 50。
    trust_row = (relationships or {}).get(actor) or {}
    raw_trust = trust_row.get(other, 50)
    trust = (
        int(raw_trust)
        if isinstance(raw_trust, (int, float)) and not isinstance(raw_trust, bool)
        else 50
    )
    level = relationship_level(trust)
    answer = {
        "action": "reject",
        "terms": None,
        "reason": "trust_gate",
        "trust": trust,
        "level": level,
    }
    if trust < SIDE_TALK_AI_TRUST_FLOOR:
        # 门槛：冷淡（< 35）不进入还价——PRD §5.4 第 1 步，确定性、不掷骰。
        return answer
    own_term = terms.get(mine)
    gain_term = terms.get(theirs)
    if not isinstance(own_term, dict) or not isinstance(gain_term, dict):
        answer["reason"] = "invalid_terms"
        return answer

    # 第 2 步：红线。自己欠的那项若踩本方硬红线，换一个本方还能接受的取值再谈。
    own_clause = clause_by_id(scenario, own_term.get("clause"))
    if own_clause is not None and is_redline_violation(
        own_clause, _clause_option_value(own_clause, own_term.get("option")), actor
    ):
        safer = _better_own_option(own_clause, own_term.get("option"), actor)
        if safer is None:
            answer["reason"] = "redline_reject"
            return answer
        counter = copy.deepcopy(terms)
        counter[mine]["option"] = darkline_rules.option_key(safer)
        answer.update(
            {"action": "counter", "terms": counter, "reason": "redline_counter"}
        )
        return answer

    # 第 3 步：效用。自己得到的那项能否改善处境。
    gain = side_talk_term_gain(scenario, gain_term, actor)
    better = gain > 1e-9 or (level == "warm" and gain >= -1e-9)
    if better:
        answer.update({"action": "accept", "terms": None, "reason": "utility_accept"})
        return answer
    demand_clause = clause_by_id(scenario, gain_term.get("clause"))
    if demand_clause is None:
        answer["reason"] = "no_better_option"
        return answer
    stronger = _stronger_demand(
        demand_clause, gain_term.get("option"), actor, other
    )
    if stronger is None:
        answer["reason"] = "no_better_option"
        return answer
    counter = copy.deepcopy(terms)
    counter[theirs]["option"] = darkline_rules.option_key(stronger)
    answer.update({"action": "counter", "terms": counter, "reason": "utility_counter"})
    return answer


def cast_vote(
    rec: SessionRecord,
    party: str,
    vote_value: str,
    ballot_id: str | None = None,
    client_action_id: str | None = None,
    base_version: int | None = None,
) -> dict:
    """条款表决（阶段七 W4）：一席一票、票绑 ballot、全员投完才结算。

    与 12/11 之前那版「整桌一次表决」的三点区别，都是逐条款 PRD 的硬要求：

    1. **票绑表决**：只能投当前 ``voting`` 条款的 ``ballot_id``；带错 id 说明客户端
       拿的是别的文本，直接 409，不把票记到别的版本上（PRD §7.1）。
    2. **不可改票**：重复投票返回错误，不覆盖（PRD §7.2）；幂等只认
       ``client_action_id`` 的重放，不认第二次表态。
    3. **不自动签署**：结算只给出 ``ballot_settle`` + 条款 passed/not_passed，
       绝不写 ``signatures``、也不 ``finish`` 整局——条款通过 ≠ 整份协议签署
       （PRD §7.3 末条、§9.1）。签署门与结局映射归 W5。

    ``tally.cast >= tally.total`` 时结算并推进：还有下一条就 ``next_round`` 到
    下一条款第 1 轮；最后一条结算完停在 ``final_review``，等 W5 的最终确认。
    """
    if not rec.mutation_lock.acquire(blocking=False):
        raise ApiError(
            429, "SESSION_BUSY",
            "本会话有另一轮正在处理，请稍后重试；本次未投票。",
            extra={"retry_after": 1},
        )
    try:
        if client_action_id:
            cached = rec.idempotency_ledger.get(client_action_id)
            if cached is not None:
                return copy.deepcopy(cached)
        with rec.state_lock:
            engine = rec.engine
            runtime = rec.runtime
            ledger = copy.deepcopy(rec.idempotency_ledger)
            clauses = copy.deepcopy(rec.clauses)
            clause_phase = rec.clause_phase
            clause_round = rec.clause_round
            clause_index = rec.current_clause_index
            vote_rule = copy.deepcopy(rec.vote_rule)
        actors = session_actors(rec)
        if party not in actors:
            raise ApiError(400, "INVALID_PARTY", f"未知参与方 {party!r}，本局参与方为 {actors}。")
        if vote_value not in VOTE_VALUES:
            raise ApiError(400, "INVALID_VOTE", "vote 只能是 yes / no / abstain。")
        if engine.state.status != "active" or engine.state.phase == "ended":
            raise ApiError(
                409, "ROUND_LOCKED",
                ENGINE_ERRORS.get("PHASE_CLOSED", "谈判已结束，不能再投票。"),
                extra={"engine_error": "PHASE_CLOSED"},
            )
        ballot = open_ballot(clauses)
        if ballot is None:
            raise ApiError(
                409, "ROUND_LOCKED", CLAUSE_NOT_VOTING_DETAIL,
                extra={"engine_error": "CLAUSE_NOT_VOTING"},
            )
        index, clause = ballot
        if ballot_id is not None and ballot_id != clause.get("ballot_id"):
            raise ApiError(
                409, "VERSION_CONFLICT", BALLOT_MISMATCH_DETAIL,
                extra={
                    "engine_error": "BALLOT_MISMATCH",
                    "ballot_id": clause.get("ballot_id"),
                },
            )
        if party in (clause.get("votes") or {}):
            raise ApiError(
                409, "ROUND_LOCKED", VOTE_ALREADY_CAST_DETAIL,
                extra={
                    "engine_error": "VOTE_ALREADY_CAST",
                    "ballot_id": clause.get("ballot_id"),
                },
            )
        version = action_version(engine)
        if base_version is not None and base_version != version:
            raise ApiError(
                409, "VERSION_CONFLICT",
                "客户端基线版本与服务端不一致，请按 current_state 刷新后重试。",
                extra={"version": version},
            )
        try:
            new_clauses = clause_flow.cast_vote(clauses, index, party, vote_value)
        except darkline_contract.ContractError as exc:
            # 预检已经挡住重复 / 未开票；走到这里是状态自相矛盾，按非法请求拒绝。
            raise ApiError(400, "INVALID_VOTE", str(exc))
        candidate = restore_engine(engine)
        candidate.state.signatures = copy.deepcopy(rec.signatures)
        candidate.state.votes = copy.deepcopy(rec.votes)
        candidate.state.flags = list(dict.fromkeys(rec.flags))
        tally = ballot_tally(new_clauses[index], actors, vote_rule)
        phase_out = clause_phase
        round_out = clause_round
        index_out = clause_index
        hands_out = rec.my_hands_in_round
        motion_out = copy.deepcopy(rec.clause_motion)
        # 全员投完才结算：未投满时只记票，条款仍是 voting（PRD §7.2 末段）。
        if tally["total"] > 0 and tally["cast"] >= tally["total"]:
            try:
                new_clauses, event = clause_flow.settle_ballot(
                    new_clauses,
                    engine.scenario,
                    index,
                    result=tally,
                    # 必须带 global_round：fork / 恢复靠它推「下一条款从哪一轮开始」。
                    global_round=int(candidate.state.round),
                )
                candidate.state.public_events.append(event)
                new_clauses, phase_out, index_out, round_out = clause_flow.advance(
                    new_clauses, index
                )
            except darkline_contract.ContractError:
                raise ApiError(500, "INTERNAL_ERROR", BALLOT_SETTLE_FAILED_DETAIL)
            hands_out = 0
            motion_out = None
            if phase_out == "final_review":
                # 12/12（W5）：最后一条结算 = 进最终确认。这里把条款组出来的
                # 最终协议写进引擎，并清掉「旧文本上的签署」——最终协议是一份
                # 新文本，之前对别的版本签过的字不能带进来（PRD §9.2）。
                if compose_final_agreement(candidate, new_clauses) is None:
                    raise ApiError(500, "INTERNAL_ERROR", FINAL_PROTOCOL_FAILED_DETAIL)
                candidate.state.signatures = {}
                rec.signatures = {}
            if phase_out == "negotiating":
                # 表决不占轮次，但结算后的下一条款从下一轮开始；不推进的话新条款
                # 第 1 轮会被上一轮的行动账本误判成「本轮已行动过」。
                round_before = int(candidate.state.round)
                candidate.next_round()
                if candidate.state.round != round_before:
                    # 与 /action 同一口径：真正换回合才抽事件卡。
                    neg_events.maybe_fire(candidate, rec.my_actor, rec.opponent_actor)
                if candidate.state.status == "ended":
                    # 推进撞上引擎终局（轮次耗尽 / 连续无新报价）：照 /action 同一口径
                    # 记结局；仍然不写 signatures，结局只读条款与引擎状态。
                    phase_out = "terminal"
        if candidate.state.status == "ended":
            # 12/15（W17）：条款状态用本次新算的 `new_clauses`——同一手里刚结算的
            # 条款还没提交回 rec，终局协议要读它。
            finalize_ending(rec, candidate, clauses=new_clauses)
            final_auto_status: AutoStatus = "done"
            final_terminal_type = (
                candidate.state.terminal.get("type") if candidate.state.terminal else None
            )
            final_auto_error = None
        else:
            final_auto_status = rec.auto_status
            final_terminal_type = rec.auto_terminal_type
            final_auto_error = rec.auto_last_error
        # W9：结算会推进下一轮，推进也可能撞上引擎终局——超时与谈崩在此结算。
        # W11：同一处接上义务结算与信任落账（账本 / 关系矩阵一起给投影与落库）。
        settled = settle_side_talks(rec, candidate, new_clauses)
        candidate_slips = settled["side_talks"]
        state = project_engine_state(
            rec,
            candidate,
            runtime,
            hands_out,
            clauses=new_clauses,
            clause_phase=phase_out,
            clause_round=round_out,
            current_clause_index=index_out,
            side_talks=candidate_slips,
            relationships=settled["relationships"],
            relationship_changes=settled["relationship_changes"],
        )
        json.dumps(state, ensure_ascii=False)
        new_ledger = copy.deepcopy(ledger)
        if client_action_id:
            new_ledger[client_action_id] = copy.deepcopy(state)
        try:
            persist_session(
                rec, candidate, runtime, new_ledger,
                final_auto_status, final_terminal_type, final_auto_error,
                hands_out,
                clauses=new_clauses,
                clause_phase=phase_out,
                clause_round=round_out,
                current_clause_index=index_out,
                clause_motion=motion_out,
                clause_motion_set=True,
                side_talks=candidate_slips,
                relationships=settled["relationships"],
                relationship_changes=settled["relationship_changes"],
            )
        except session_store.SessionStoreCommitUnknown:
            raise internal_api_error()
        except Exception:
            raise internal_api_error()
        with rec.state_lock:
            rec.engine = candidate
            rec.idempotency_ledger = new_ledger
            rec.auto_status = final_auto_status
            rec.auto_terminal_type = final_terminal_type
            rec.auto_last_error = final_auto_error
            rec.my_hands_in_round = hands_out
            rec.clauses = new_clauses
            rec.clause_phase = phase_out
            rec.clause_round = round_out
            rec.current_clause_index = index_out
            rec.clause_motion = motion_out
            rec.side_talks = candidate_slips
            rec.relationships = settled["relationships"]
            rec.relationship_changes = settled["relationship_changes"]
        return state
    finally:
        rec.mutation_lock.release()


def sign_agreement(
    rec: SessionRecord,
    party: str,
    version: int | None = None,
    client_action_id: str | None = None,
    base_version: int | None = None,
    agree: bool = True,
) -> dict:
    """签署入口：谈判期「签当前文本」，最终确认期走**签署门**（W5）。

    两种语义刻意分开，因为终局含义不同：

    - **谈判期**（``negotiating``）：只记录「本人签了当前报价版本」，不触发终局、
      不改条款阶段——这是 12/11 之前的既有行为，前端「签署当前文本」按钮还在用；
    - **最终确认 / 签署期**（``final_review`` / ``signing``）：签的是**条款组出来的
      最终协议**。第一次表态（签或拒签）把阶段推进到 ``signing``；全部席位都
      表态之后本局自动求结局（PRD §9.2「所有条款处理完毕后再整体签署」）。

    ``agree=False`` 表示明确拒签：拒签不扣指数、不回滚已锁定的条款，只让结局按
    「部分签署」计算（PRD §8.3 / §13.3.3）。冻结期（``voting``）仍拒绝——那时
    唯一合法的动作是给当前条款投票。
    """
    if not rec.mutation_lock.acquire(blocking=False):
        raise ApiError(
            429, "SESSION_BUSY",
            "本会话有另一轮正在处理，请稍后重试；本次未签署。",
            extra={"retry_after": 1},
        )
    try:
        if client_action_id:
            cached = rec.idempotency_ledger.get(client_action_id)
            if cached is not None:
                return copy.deepcopy(cached)
        with rec.state_lock:
            engine = rec.engine
            runtime = rec.runtime
            ledger = copy.deepcopy(rec.idempotency_ledger)
            clauses = copy.deepcopy(rec.clauses)
            stored_phase = rec.clause_phase
            stored_round = rec.clause_round
            stored_index = rec.current_clause_index
            signatures = copy.deepcopy(rec.signatures)
            refusals = copy.deepcopy(rec.sign_refusals)
        actors = session_actors(rec)
        if party not in actors:
            raise ApiError(400, "INVALID_PARTY", f"未知参与方 {party!r}，本局参与方为 {actors}。")
        if engine.state.status != "active" or engine.state.phase == "ended":
            raise ApiError(
                409, "ROUND_LOCKED",
                ENGINE_ERRORS.get("PHASE_CLOSED", "谈判已结束，不能签署。"),
                extra={"engine_error": "PHASE_CLOSED"},
            )
        # 冻结期（voting）不能签整份协议：那时唯一合法的动作是给当前条款投票。
        phase = clause_flow.phase_for(engine.state.status, stored_phase)
        if phase == "voting":
            reject_if_clause_frozen(rec, phase=phase)
        current = int(engine.state.current_version or 0)
        target_version = current if version is None else version
        if isinstance(target_version, bool) or not isinstance(target_version, int):
            raise ApiError(422, "INVALID_REQUEST", "version 必须是整数。")
        if target_version != current:
            raise ApiError(
                409, "VERSION_CONFLICT",
                "签署版本必须是当前报价版本。",
                extra={"version": current},
            )
        if base_version is not None and base_version != action_version(engine):
            raise ApiError(
                409, "VERSION_CONFLICT",
                "客户端基线版本与服务端不一致，请按 current_state 刷新后重试。",
                extra={"version": action_version(engine)},
            )
        if phase in clause_flow.SIGNING_PHASES:
            # ---- 12/12（W5）：最终协议的签署门 ----
            if not clause_flow.all_locked(clauses):
                # 阶段与条款状态不自洽（坏存档）：不猜，按「还不能签」拒绝。
                raise ApiError(
                    409, "ROUND_LOCKED", CLAUSE_NOT_FINAL_DETAIL,
                    extra={"engine_error": "CLAUSE_NOT_FINAL"},
                )
            signed_now = (signatures or {}).get(party) == target_version
            declined_now = party in (refusals or {})
            if agree and signed_now:
                # 同一席位重复签署幂等：不报错、不重复记账。
                return project_state(rec)
            if not agree and declined_now:
                return project_state(rec)
            if agree and declined_now:
                raise ApiError(
                    409, "ROUND_LOCKED", SIGN_ALREADY_DECIDED_DETAIL,
                    extra={"engine_error": "SIGN_ALREADY_DECIDED"},
                )
            if not agree and signed_now:
                raise ApiError(
                    409, "ROUND_LOCKED", SIGN_ALREADY_DECIDED_DETAIL,
                    extra={"engine_error": "SIGN_ALREADY_DECIDED"},
                )
            candidate = restore_engine(engine)
            candidate.state.votes = copy.deepcopy(rec.votes)
            candidate.state.flags = list(dict.fromkeys(rec.flags))
            protocol = compose_final_agreement(candidate, clauses)
            if protocol is None:
                raise ApiError(500, "INTERNAL_ERROR", FINAL_PROTOCOL_FAILED_DETAIL)
            new_signatures = copy.deepcopy(signatures or {})
            new_refusals = copy.deepcopy(refusals or {})
            if agree:
                new_signatures[party] = target_version
                new_refusals.pop(party, None)
            else:
                new_refusals[party] = target_version
                new_signatures.pop(party, None)
            candidate.state.signatures = copy.deepcopy(new_signatures)
            rec.signatures = copy.deepcopy(new_signatures)
            rec.sign_refusals = copy.deepcopy(new_refusals)
            # 第一次表态就把阶段推到 signing：`rebuild` 不从事件猜这个标记，
            # 只有签署门自己写得出来（W4 移交第 1 条）。
            phase_out = "signing"
            # 全部席位都表态（签或拒签）才求结局：不等墙钟、不掷骰。
            signed_count = sum(
                1 for actor in actors if new_signatures.get(actor) == target_version
            )
            decided = sum(
                1 for actor in actors
                if new_signatures.get(actor) == target_version or actor in new_refusals
            )
            final_auto_status: AutoStatus = rec.auto_status
            final_terminal_type = rec.auto_terminal_type
            final_auto_error = rec.auto_last_error
            if decided >= len(actors):
                candidate.finish(
                    protocol_terminal_type(
                        protocol,
                        signed=signed_count,
                        actors=len(actors),
                        scenario=engine.scenario,
                    )
                )
                finalize_ending(rec, candidate, clauses=clauses)
                final_auto_status = "done"
                final_terminal_type = (
                    candidate.state.terminal.get("type")
                    if candidate.state.terminal
                    else None
                )
                final_auto_error = None
            # W9：全部席位表态 = 终局。签署门是最后一条「会话进入 terminal」的
            # 路径，终局兜底在这里扫一次（已接受的交易单不在扫描范围内）。
            # W11：终局必须结算干净——目标事件没发生的义务在这里落到 ``released``。
            settled = settle_side_talks(rec, candidate, clauses)
            candidate_slips = settled["side_talks"]
            state = project_engine_state(
                rec,
                candidate,
                runtime,
                clauses=clauses,
                clause_phase=phase_out,
                clause_round=stored_round,
                current_clause_index=stored_index,
                side_talks=candidate_slips,
                relationships=settled["relationships"],
                relationship_changes=settled["relationship_changes"],
            )
            json.dumps(state, ensure_ascii=False)
            new_ledger = copy.deepcopy(ledger)
            if client_action_id:
                new_ledger[client_action_id] = copy.deepcopy(state)
            try:
                persist_session(
                    rec, candidate, runtime, new_ledger,
                    final_auto_status, final_terminal_type, final_auto_error,
                    clauses=clauses,
                    clause_phase=phase_out,
                    clause_round=stored_round,
                    current_clause_index=stored_index,
                    side_talks=candidate_slips,
                    relationships=settled["relationships"],
                    relationship_changes=settled["relationship_changes"],
                )
            except session_store.SessionStoreCommitUnknown:
                raise internal_api_error()
            except Exception:
                raise internal_api_error()
            with rec.state_lock:
                rec.engine = candidate
                rec.idempotency_ledger = new_ledger
                rec.auto_status = final_auto_status
                rec.auto_terminal_type = final_terminal_type
                rec.auto_last_error = final_auto_error
                rec.clauses = clauses
                rec.clause_phase = phase_out
                rec.side_talks = candidate_slips
                rec.relationships = settled["relationships"]
                rec.relationship_changes = settled["relationship_changes"]
            return state
        # ---- 谈判期：签当前文本版本（旧行为，不触发终局、不改条款阶段）----
        existing = (rec.signatures or {}).get(party)
        if existing == target_version:
            # 冻结单：重复签署幂等，不报错、不重复记账。
            return project_state(rec)
        candidate = restore_engine(engine)
        candidate.state.signatures = copy.deepcopy(rec.signatures)
        candidate.state.votes = copy.deepcopy(rec.votes)
        candidate.state.flags = list(dict.fromkeys(rec.flags))
        candidate.state.signatures[party] = target_version
        rec.signatures = copy.deepcopy(candidate.state.signatures)
        state = project_engine_state(rec, candidate, runtime)
        new_ledger = copy.deepcopy(ledger)
        if client_action_id:
            new_ledger[client_action_id] = copy.deepcopy(state)
        try:
            persist_session(
                rec, candidate, runtime, new_ledger,
                rec.auto_status, rec.auto_terminal_type, rec.auto_last_error,
            )
        except session_store.SessionStoreCommitUnknown:
            raise internal_api_error()
        except Exception:
            raise internal_api_error()
        with rec.state_lock:
            rec.engine = candidate
            rec.idempotency_ledger = new_ledger
        return state
    finally:
        rec.mutation_lock.release()


def propose_clause_motion(rec: SessionRecord, party: str) -> dict:
    """记录一条「结束本条款谈判」的动议；轮末按 2/3 支持判定是否冻结。

    动议**不立刻**冻结：一轮里每个席位各行动一次，等本轮最后一位行动完，
    :func:`clause_close_decision` 会按「发起人 + 已站在桌面文本上的席位」计支持票，
    达到 2/3 才结束本条款并进入表决；未达到就作废，下一轮可以再提。

    这是 12/12「条款不再固定 5 轮」的提前结束通道。支持口径是临时规则
    （最新正式报价 = 桌面文本即视为支持），等 W4 接真正的条款表决后可替换。
    """
    if not rec.mutation_lock.acquire(blocking=False):
        raise ApiError(
            409,
            "SESSION_BUSY",
            "本会话有另一轮正在处理，请稍后重试；本次未提交动议。",
            extra={"retry_after": 1},
        )
    try:
        with rec.state_lock:
            engine = rec.engine
            runtime = rec.runtime
            ledger = copy.deepcopy(rec.idempotency_ledger)
            actors = session_actors(rec)
            clauses = copy.deepcopy(rec.clauses)
            clause_phase = rec.clause_phase
            clause_round = rec.clause_round
            clause_index = rec.current_clause_index
            old_motion = copy.deepcopy(rec.clause_motion)
        if party not in actors:
            raise ApiError(
                400, "INVALID_PARTY", f"未知参与方 {party!r}，本局参与方为 {actors}。"
            )
        if engine.state.status != "active" or engine.state.phase == "ended":
            raise ApiError(
                409, "ROUND_LOCKED",
                ENGINE_ERRORS.get("PHASE_CLOSED", "谈判已结束，不能再提动议。"),
                extra={"engine_error": "PHASE_CLOSED"},
            )
        reject_if_clause_frozen(rec)
        current_round = int(engine.state.round)
        if (
            isinstance(rec.clause_motion, dict)
            and rec.clause_motion.get("global_round") == current_round
            and rec.clause_motion.get("clause_index") == clause_index
        ):
            raise ApiError(
                409,
                "ROUND_LOCKED",
                "本轮已经有一条结束动议，等本轮结束后再提。",
                extra={"engine_error": "MOTION_PENDING"},
            )
        clause_name = _clause_name_at(rec, engine)
        if clause_name is None:
            raise ApiError(
                409, "ROUND_LOCKED", "当前没有可结束的条款。",
                extra={"engine_error": "ROUND_LOCKED"},
            )
        motion = {
            "global_round": current_round,
            "clause_index": clause_index,
            "by": party,
            # 动议也不进快照；记下提出时的行动版本，fork 到更早的快照时丢弃。
            "version": action_version(engine),
        }
        rec.clause_motion = motion
        tally = motion_tally(rec, engine, actors, clause_name)
        try:
            persist_session(
                rec,
                engine,
                runtime,
                ledger,
                rec.auto_status,
                rec.auto_terminal_type,
                rec.auto_last_error,
                rec.my_hands_in_round,
                clauses=clauses,
                clause_phase=clause_phase,
                clause_round=clause_round,
                current_clause_index=clause_index,
                clause_motion=motion,
                clause_motion_set=True,
            )
        except session_store.SessionStoreCommitUnknown:
            rec.clause_motion = old_motion
            raise internal_api_error()
        except Exception:
            rec.clause_motion = old_motion
            raise internal_api_error()
        return {"motion": tally, "state": project_state(rec)}
    finally:
        rec.mutation_lock.release()


# ---------------------------------------------------------------------------
# 暗线（阶段八 W7 / W8 / W9）：结构化交易单账本 · 额度 · 目标关闭 · 超时
#
# 12/11 之前 ``side_talks`` 只是「两个席位 + 一段自由文本」的占位记录：没有状态、
# 没有义务，也没有任何写入口。W7 把它换成 W1 契约定义的结构化交易单——四个动作
# （propose / counter / accept / reject）走同一张迁移表，每张单都过
# ``darkline_contract.validate_slip``，建单、落库、恢复、fork 读的是同一份形状。
# W8 在同一个写入口前面加两道闸：四条发起额度（PRD §3.4）与「目标条款还开着」
# （PRD §3.2 末条，发起与接受各查一次）。
# W9 补「未接受交易怎么结束」：密使卡片在目标条款开票时记 ``rejected(timeout)``、
# 3 手谈崩记 ``expired``、终局兜底同样记 ``rejected(timeout)``——全部挂在事件上，
# 由 :func:`sweep_side_talks` 在写事务里统一落账。
#
# W10 起「兑现 / 违约 / 解除」的判定在 ``darkline_rules.py``（纯函数，只吃账本与
# 事件）；本节仍不调用它——把判定结果写回 ``settlements`` 与信任分是 W11，
# ``side_talk_links`` 投影与界面是 W12 / W14。所以这一节里没有 ``time.time()``、
# 没有信任加减分、也没有任何前端字段。
# ---------------------------------------------------------------------------
SIDE_TALK_ACTIONS = darkline_contract.SIDE_TALK_ACTIONS


def side_talk_gate(rec: SessionRecord) -> None:
    """暗线开关：双边局与纯自动推演局一律 ``SIDE_TALK_DISABLED``（D8）。

    「玩家参与」按建局模式判（``play_mode``）：``auto`` 是服务端替玩家席位出手的
    纯自动推演局，没有「场下」可言；双边局两人之间的每一句话本来就只有对方能听见。
    """
    if not darkline_contract.side_talk_enabled(len(session_actors(rec)), rec.play_mode):
        raise ApiError(400, "SIDE_TALK_DISABLED", SIDE_TALK_DISABLED_DETAIL)


def side_talk_pair(slip: Any) -> frozenset[str]:
    """交易单的无序对 ``frozenset({a, b})``；不合法 / 旧记录给空集。

    额度里有两条按「对」算（同对未完成谈判、同对同条款未结交易）。用 frozenset
    而不是元组：``cn→kp`` 与 ``kp→cn`` 必须是同一对，否则两条额度都能靠换方向绕开。
    """
    participants = darkline_contract.slip_participants(slip)
    return frozenset(participants) if len(participants) == 2 else frozenset()


def side_talk_term_clauses(terms: Any) -> list[str]:
    """``terms`` 里两项义务指向的条款 id（去重保序；形状不对就返回空表）。

    额度与目标校验都要在 ``side_talk_terms`` **之前**用到条款：额度是会话级不变量，
    W7 移交的口径是先拒额度再谈条件；而「同对同条款」这一条又必须先知道条款。
    所以这里对**原始** terms 做一次容错读取——读不到就当作没指向任何条款，
    真正的合法性仍由 ``side_talk_terms`` 负责，这里不抢它的活。
    """
    out: list[str] = []
    if not isinstance(terms, dict):
        return out
    for side in ("proposer_owes", "counterparty_owes"):
        term = terms.get(side)
        clause_id = term.get("clause") if isinstance(term, dict) else None
        if isinstance(clause_id, str) and clause_id and clause_id not in out:
            out.append(clause_id)
    return out


def side_talk_limit_violation(
    side_talks: list,
    *,
    proposer: str,
    counterparty: str,
    terms: Any,
    global_round: int,
) -> tuple[str, str] | None:
    """四条发起额度（PRD §3.4）：返回命中的第一条 ``(理由, 人话)``，全通过返回 ``None``。

    理由词表与外话都在 ``SIDE_TALK_LIMIT_DETAILS`` 一张表里（``limit`` 字段取 ``理由``）。
    固定顺序「每局总数 → 每人每轮 → 同对未完成 → 同对同条款」：从整场不变量收到
    具体的一对一单，几条同时不满足时报最外层那条，错误信息才不会把人引向细分原因。

    - 「每人每全局轮 1 次」按 ``global_round_created`` 数**发起**，还价 / 接受 / 拒绝
      不占额，也不因额度被拒；重复意图号走幂等账本，不会重复计数。
    - 「未结」= 三种结束态（``settled`` / ``rejected`` / ``expired``）之外的全部状态：
      已接受但义务还没结算的单，仍然占着这一对、这一条款的额度。
    """
    total = len(side_talks)
    if total >= darkline_contract.SLIPS_TOTAL_PER_SESSION:
        return (
            "session_total",
            SIDE_TALK_LIMIT_DETAILS["session_total"].format(
                total=darkline_contract.SLIPS_TOTAL_PER_SESSION
            ),
        )
    mine = [
        item
        for item in side_talks
        if isinstance(item, dict)
        and item.get("proposer") == proposer
        and item.get("global_round_created") == global_round
    ]
    if len(mine) >= darkline_contract.SLIPS_PER_SEAT_PER_GLOBAL_ROUND:
        return (
            "seat_round",
            SIDE_TALK_LIMIT_DETAILS["seat_round"].format(global_round=global_round),
        )
    pair = frozenset({proposer, counterparty})
    open_slips = [
        item
        for item in side_talks
        if isinstance(item, dict)
        and darkline_contract.is_open(item.get("status"))
        and side_talk_pair(item) == pair
    ]
    if open_slips:
        return (
            "pair_open",
            SIDE_TALK_LIMIT_DETAILS["pair_open"].format(
                counterparty=counterparty, slip_id=open_slips[0].get("id")
            ),
        )
    targets = set(side_talk_term_clauses(terms))
    same_clause = [
        item
        for item in side_talks
        if isinstance(item, dict)
        and not darkline_contract.is_closed(item.get("status"))
        and side_talk_pair(item) == pair
        and targets & set(side_talk_term_clauses(item.get("terms")))
    ]
    if same_clause:
        hit = [
            clause_id
            for clause_id in side_talk_term_clauses(terms)
            if clause_id in set(side_talk_term_clauses(same_clause[0].get("terms")))
        ]
        return (
            "pair_clause",
            SIDE_TALK_LIMIT_DETAILS["pair_clause"].format(
                counterparty=counterparty,
                clauses=" / ".join(hit),
                slip_id=same_clause[0].get("id"),
            ),
        )
    return None


def side_talk_clause_table(clauses: Any) -> dict[str, dict]:
    """条款状态按 ``clause_id`` 建索引；认不出的形状一律忽略。

    旧存档没有条款表、或交易单指向一条认不出的条款时，所有读这张表的校验都
    当「没有状态可读」处理（目标校验放行、超时扫描不触发），由判定层兜底。
    """
    table: dict[str, dict] = {}
    for item in clauses or []:
        if isinstance(item, dict) and isinstance(item.get("clause_id"), str):
            table.setdefault(item["clause_id"], item)
    return table


def side_talk_target_closed(clause_state: Any) -> bool:
    """条款是否已经不能当暗线目标：冻结（``voting``）/ 已表决 / 已锁定都算关闭。"""
    if not isinstance(clause_state, dict):
        return False
    if clause_state.get("locked"):
        return True
    return clause_state.get("status") in SIDE_TALK_CLOSED_CLAUSE_STATUSES


def side_talk_closed_targets(clauses: Any, terms: Any) -> list[str]:
    """``terms`` 指向的条款里已经关闭的那些（纯函数：条款状态表 + 交易条件进，列表出）。

    两项义务可以指向不同条款，所以逐条判、任一条关闭就整单不合法。没有条款状态的
    旧会话（``clauses`` 为空或认不出这条）一律当「还开着」——缺数据时宁可放行、
    由判定层兜底，也不要在读档路径上误伤。
    """
    table = side_talk_clause_table(clauses)
    return [
        clause_id
        for clause_id in side_talk_term_clauses(terms)
        if side_talk_target_closed(table.get(clause_id))
    ]


def require_side_talk_target_open(rec: SessionRecord, terms: Any) -> None:
    """目标条款已冻结 / 已表决 / 已锁定 → 409 ``SLIP_TARGET_CLOSED``。

    发起与接受两处都调（PRD §3.2 末条 / §3.3）：发起时条款可能已经冻结；接受时还
    可能在「发起到接受之间」冻结，只查发起等于没查。
    """
    closed = side_talk_closed_targets(rec.clauses, terms)
    if not closed:
        return
    raise ApiError(
        409,
        "SLIP_TARGET_CLOSED",
        f"{SLIP_TARGET_CLOSED_DETAIL}（已冻结 / 已表决：{' / '.join(closed)}）",
    )


def side_talk_clauses(scenario: dict) -> dict[str, dict]:
    """本局可谈的条款：``clause_id -> {name, type, options}``，顺序即场景顺序。

    条款 id 一律走 ``clause_flow`` 那一份口径（``issue_id`` 优先、退回条款名），
    交易单的 ``terms.*.clause`` 与 ``/state.clause.states[].clause_id`` 因此同源，
    阶段九的判定器不必在「I1」与「弃核范围与时限」之间二选一。
    """
    names = clause_flow.clause_names(scenario)
    by_name: dict[str, dict] = {}
    for clause in scenario.get("clauses") or []:
        if isinstance(clause, dict) and isinstance(clause.get("name"), str):
            by_name.setdefault(clause["name"], clause)
    table: dict[str, dict] = {}
    for clause_id, name in zip(clause_flow.clause_ids(scenario), names):
        clause = by_name.get(name) or {}
        table[clause_id] = {
            "name": name,
            "type": clause.get("type"),
            "options": [
                option.get("id")
                for option in clause.get("options") or []
                if isinstance(option, dict) and isinstance(option.get("id"), str)
            ],
        }
    return table


def side_talk_option(clause_id: str, clause: dict, option: Any) -> str:
    """把一个条款选项规范成契约要求的字符串；不合法抛 ``INVALID_TERMS``。

    枚举条款只认场景里列出的 ``options[].id``。数值条款（六方的 I3 能源援助）
    没有选项表，按数值规范化成字符串——契约的 ``option`` 是字符串，而引擎报价
    账本里数值条款存的是数字；规范化只有这一份，W10 判定时按同一口径比较，
    不再各处 ``str()``（``50.0`` 与 ``"50"`` 各写一次就是两份真值）。
    """
    choices = clause.get("options") or []
    if choices:
        if isinstance(option, str) and option in choices:
            return option
        raise ApiError(
            400, "INVALID_TERMS",
            f"{INVALID_TERMS_DETAIL}（条款 {clause_id} 没有选项 {option!r}；"
            f"可选：{'/'.join(choices)}）",
        )
    if isinstance(option, bool) or not isinstance(option, (int, float, str)):
        raise ApiError(
            400, "INVALID_TERMS",
            f"{INVALID_TERMS_DETAIL}（条款 {clause_id} 是数值条款，选项必须是数字）",
        )
    try:
        number = float(option)
    except (TypeError, ValueError):
        number = math.nan
    if not math.isfinite(number):
        raise ApiError(
            400, "INVALID_TERMS",
            f"{INVALID_TERMS_DETAIL}（条款 {clause_id} 是数值条款，{option!r} 不是有限数值）",
        )
    # 规范化只留一份：``darkline_rules.option_key`` 是判定器比较时的同一口径
    # （W7 冻结口径第 4 条）。这里再写一遍 ``str(int(...))`` 就是第二份真值。
    return darkline_rules.option_key(number)


def side_talk_terms(terms: Any, scenario: dict) -> dict:
    """校验一张交易单的双向义务，返回规范化副本（币种 / 条款 / 选项都要合法）。

    数值条款的选项先规范化再进契约：W1 的 ``option`` 是**字符串**，而引擎报价
    账本与前端数值滑块给的是数字。这个转换只发生在契约校验之前一次，判定器
    （W10）读到的是同一份字符串，不会出现「40 == "40" 判成两个选项」。
    """
    table = side_talk_clauses(scenario)
    prepared = copy.deepcopy(terms)
    if isinstance(prepared, dict):
        for side in ("proposer_owes", "counterparty_owes"):
            term = prepared.get(side)
            if not isinstance(term, dict):
                continue
            clause_id = term.get("clause")
            clause = table.get(clause_id) if isinstance(clause_id, str) else None
            if clause is None or clause.get("options"):
                continue
            if "option" in term and not isinstance(term["option"], str):
                term["option"] = side_talk_option(clause_id, clause, term["option"])
    try:
        checked = darkline_contract.validate_obligations(prepared)
    except darkline_contract.ContractError as exc:
        raise ApiError(400, "INVALID_TERMS", f"{INVALID_TERMS_DETAIL}（{exc}）")
    for side in ("proposer_owes", "counterparty_owes"):
        term = checked[side]
        clause = table.get(term["clause"])
        if clause is None:
            raise ApiError(
                400, "INVALID_TERMS",
                f"{INVALID_TERMS_DETAIL}（{term['clause']!r} 不是本局条款；"
                f"本局为 {', '.join(table) or '无条款'}）",
            )
        term["option"] = side_talk_option(term["clause"], clause, term["option"])
    return checked


def side_talk_expiry(terms: dict, scenario: dict) -> dict:
    """结算锚点：取两项义务里**最早**会冻结的那条条款（W1 契约只允许两种形状）。

    W9 起它是「密使卡片超时」的唯一判据：目标条款的 ``ballot_open`` 已经发生而
    该单仍未回应 → ``rejected(timeout)``。**不引任何墙钟**——``time.time()`` 会让
    fork / 回放 / e2e 不再「同输入同输出」。还价会改目标条款，所以
    :func:`apply_side_talk_action` 在每次 counter 上都会按新条件重算这个锚点。
    """
    order = {
        clause_id: index
        for index, clause_id in enumerate(clause_flow.clause_ids(scenario))
    }
    positions = [
        order[term["clause"]] for term in terms.values() if term["clause"] in order
    ]
    if not positions:
        return {"event": "terminal"}
    return {"event": "ballot_open", "clause": clause_flow.clause_ids(scenario)[min(positions)]}


def next_side_talk_id(side_talks: list) -> str:
    """``st-0001`` 递增号：账本只增不减，所以「已有条数 + 1」不会撞号。

    刻意不用 uuid：同输入同输出才是回放与快照比较的前提（与 ``ballot_id`` 由
    ``(clause_id, proposal_version)`` 派生同一条理由）。
    """
    return f"st-{len(side_talks) + 1:04d}"


def new_side_talk_slip(
    rec: SessionRecord,
    *,
    slip_id: str,
    proposer: str,
    counterparty: str,
    terms: dict,
    global_round: int,
) -> dict:
    """造一张 ``pending`` 交易单：W1 契约形状 + 两个会话层派生字段。

    ``clause_created`` 记「在哪条条款下谈成的这张单」（两条义务可以指向不同条款）；
    ``initiated_by`` 由「是不是玩家自己的席位」定——密使卡片与 AI 发起软上限
    都读它，而且它必须是**发起那一刻**的事实，不能到 W16 再倒推。
    """
    scenario = rec.engine.scenario
    clause_ids = clause_flow.clause_ids(scenario)
    index = max(0, min(rec.current_clause_index, len(clause_ids) - 1)) if clause_ids else None
    try:
        slip = darkline_contract.new_slip(
            slip_id=slip_id,
            proposer=proposer,
            counterparty=counterparty,
            proposer_owes=terms["proposer_owes"],
            counterparty_owes=terms["counterparty_owes"],
            global_round=global_round,
            clause_created=clause_ids[index] if index is not None else None,
            initiated_by="player" if proposer == rec.my_actor else "ai",
            expires_on=side_talk_expiry(terms, scenario),
        )
    except darkline_contract.ContractError as exc:
        raise ApiError(400, "INVALID_TERMS", f"{INVALID_TERMS_DETAIL}（{exc}）")
    # 字段集定死：还没有拒绝原因也显式写 None。前端与复盘因此不必用「键在不在」
    # 判状态，存档比较也只是值的变化。
    slip["reject_reason"] = None
    return slip


def apply_side_talk_action(
    slip: dict,
    *,
    action: str,
    party: str,
    terms: Any,
    global_round: int,
    scenario: dict,
) -> dict:
    """把一次回应（counter / accept / reject）应用到交易单上，返回新副本。

    迁移合法性只认 W1 契约的 ``SLIP_TRANSITIONS``：这里不自己再写一套状态判断，
    否则「单测照表写、实现另有口径」的漂移一旦发生，表现就是「交易莫名不结算」。
    """
    targets = {"counter": "countered", "accept": "accepted", "reject": "rejected"}
    if action not in targets:
        raise ApiError(
            400, "INVALID_ACTION",
            f"未知动作 {action!r}；本接口只接受 propose / counter / accept / reject。",
        )
    proposer = slip["proposer"]
    counterparty = slip["counterparty"]
    if party not in (proposer, counterparty):
        raise ApiError(400, "INVALID_PARTY", f"本方不在这张交易单上：{slip['id']}。")
    # 先说「单子已经结束」，再说「不该你答」：已接受 / 已拒绝的单被第三人拒绝时，
    # 报「不是你的回合」会把人引向错误的方向。
    if not darkline_contract.is_open(slip["status"]):
        raise ApiError(409, "SLIP_CLOSED", SLIP_CLOSED_DETAIL)
    expected = proposer if slip["turn"] == "proposer" else counterparty
    if party != expected:
        raise ApiError(409, "SLIP_NOT_YOUR_TURN", SLIP_NOT_YOUR_TURN_DETAIL)
    if action == "counter":
        if not darkline_contract.can_counter(int(slip["hands"])):
            raise ApiError(409, "SLIP_HANDS_EXCEEDED", SLIP_HANDS_EXCEEDED_DETAIL)
        if terms is None:
            raise ApiError(
                400, "INVALID_TERMS",
                f"{INVALID_TERMS_DETAIL}（还价必须带新的双向义务。）",
            )
        checked = side_talk_terms(terms, scenario)
        # PRD §3.3：还价只能改目标条款 / 选项，不能换币种——换币种等于新开一张单，
        # 判定规则与 UI 都要重来，已按旧币种记下的义务也会失去锚点。
        for side in ("proposer_owes", "counterparty_owes"):
            old_kind = slip["terms"][side]["kind"]
            if checked[side]["kind"] != old_kind:
                raise ApiError(
                    400, "INVALID_TERMS",
                    f"{INVALID_TERMS_DETAIL}（还价不能换币种：{side} 原本是 "
                    f"{old_kind}，现在是 {checked[side]['kind']}；换币种请另开一张单。）",
                )
    else:
        if terms is not None:
            raise ApiError(
                400, "INVALID_TERMS",
                f"{INVALID_TERMS_DETAIL}（接受 / 拒绝不能再改交易条件；要改请用 counter。）",
            )
        checked = None

    target = targets[action]
    try:
        darkline_contract.require_transition(slip["status"], target)
    except darkline_contract.ContractError as exc:
        raise ApiError(409, "SLIP_CLOSED", f"{SLIP_CLOSED_DETAIL}（{exc}）")

    updated = copy.deepcopy(slip)
    entry: dict[str, Any] = {
        "global_round": int(global_round),
        "actor": party,
        "action": action,
    }
    updated["status"] = target
    if action == "counter":
        updated["terms"] = copy.deepcopy(checked)
        updated["hands"] = int(slip["hands"]) + 1
        # 轮到对方：还价是双向的，但 ``proposer`` / ``counterparty`` 的朝向**不换**。
        # 交换会让「谁欠谁」在结算时张冠李戴，已记的 history 也对不上。
        updated["turn"] = "proposer" if slip["turn"] == "counterparty" else "counterparty"
        # W9：结算锚点跟着新条件重算。还价能换目标条款，锚点若留在创建时的条款上，
        # 这张单会在早已不相干的条款开票时被误判超时（或该超时时不超时）。
        updated["expires_on"] = side_talk_expiry(checked, scenario)
        entry["terms"] = copy.deepcopy(checked)
    elif action == "reject":
        updated["reject_reason"] = "declined"
    updated["history"] = list(slip["history"]) + [entry]
    try:
        return darkline_contract.validate_slip(updated)
    except darkline_contract.ContractError as exc:
        raise ApiError(500, "INTERNAL_ERROR", f"交易单状态不一致，本次未提交：{exc}")


def validate_side_talks(items: Any) -> list[dict]:
    """存档里的交易单：结构化单必须过 W1 契约，旧自由文本记录原样保留。

    读档宁可失败也不要静默读入一张形状不对的单：错位后 ``turn`` / ``hands``
    会算错，而它在界面上只表现为「还价按钮点不动」。
    """
    if not isinstance(items, list):
        raise ValueError()
    out: list[dict] = []
    for item in items:
        if not isinstance(item, dict):
            raise ValueError()
        if "status" in item or "proposer" in item:
            try:
                out.append(darkline_contract.validate_slip(item))
            except darkline_contract.ContractError as exc:
                raise ValueError(str(exc))
        elif not darkline_contract.slip_participants(item):
            raise ValueError()
        else:
            out.append(copy.deepcopy(item))
    return out


def visible_side_talks(
    rec: SessionRecord, viewer: str, side_talks: list | None = None
) -> list[dict]:
    """暗线正文仅参与者可见；非参与者连账本条目也不返回。

    参与双方由 ``darkline_contract.slip_participants`` 现算（结构化单读
    ``proposer`` / ``counterparty``，旧记录退回它自己的 ``participants``），
    投影里再补一个 ``participants``：存储层不重复保存「谁能看到」，投影层不重复
    推导「单上记的是谁」。W12 的 ``side_talk_links`` 也按同一份派生。
    """
    source = rec.side_talks if side_talks is None else side_talks
    visible: list[dict] = []
    for item in source:
        if not isinstance(item, dict):
            continue
        participants = darkline_contract.slip_participants(item)
        if viewer not in participants:
            continue
        entry = copy.deepcopy(item)
        entry["participants"] = participants
        visible.append(entry)
    return visible


# ---------------------------------------------------------------------------
# 阶段十（W12）：场下关系图投影 ``side_talk_links`` —— 只给「哪一对、什么状态」
#
# 这是暗线唯一的**公开**投影：六席拿到的数组逐字节相同，所以它只能携带
# 「谁和谁在接触」，不能携带任何交易内容（条款 / 选项 / 金额 / 结果 / 违约方）。
# 可见性由两个键决定：
#   ① 只亮当前 ``global_round``（按 ``global_round_created`` 过滤）——跨条款但全局轮
#      没推进时不得误判为新轮，推进到下一轮后整组清空；
#   ② 两档状态：``negotiating``（该对还有开着谈判的单）/ ``closed``（该对本轮的单都
#      已结束）。同一对多单时 ``negotiating`` 优先，避免一张刚谈崩、一张还在谈时
#      图上提前熄灭。
#
# 「已结束」的边界取 §9 待拍板项第 3 条：``accepted`` / ``partially_settled`` /
# ``settled`` / ``rejected`` / ``expired`` 都算——接受之后就再没有谈判了，关系图
# 该常亮到本轮结束，而不是等义务结算完才熄。
# ---------------------------------------------------------------------------
#: 场下关系图的两档状态（PRD §9.1；前端不新增第三档）。
SIDE_TALK_LINK_STATES: tuple[str, ...] = ("negotiating", "closed")
#: 关系图上算「已结束」的状态（= 已接受及之后 + 被拒 + 谈崩）。
SIDE_TALK_CLOSED_STATUSES: tuple[str, ...] = (
    "accepted",
    "partially_settled",
    "settled",
    "rejected",
    "expired",
)


def side_talk_link_state(slip: Any) -> str | None:
    """一张单在场下关系图上是哪一档；读不出（旧记录 / 未知状态）返回 ``None``。"""
    if not isinstance(slip, dict):
        return None
    status = slip.get("status")
    if status in darkline_contract.OPEN_STATUSES:
        return "negotiating"
    if status in SIDE_TALK_CLOSED_STATUSES:
        return "closed"
    return None


def side_talk_links(
    actors: list[str], side_talks: Any, global_round: int
) -> list[dict]:
    """场下关系图的唯一投影：``[{a, b, state}]``，与 viewer 无关。

    三条口径（PRD §9.1 / §7.3，阶段划分 §3.4）：

    1. **只含当前全局轮**：按 ``global_round_created`` 过滤。没有这个字段的旧
       自由文本记录 / 未落账记录一律不进场下关系图——它们没有轮次锚点，放进图里
       就等于让一条十几天前的记录永远亮着。
    2. **稳定排序**：按席位在 ``actors`` 里的下标 ``(min, max)`` 升序，``a`` / ``b``
       也按下标从小到大，``cn→kp`` 与 ``kp→cn`` 是同一对、同一顺序，e2e 断言不会
       因为谁先发起而抖动。
    3. **零内容**：条目只有 ``a`` / ``b`` / ``state`` 三个键，连交易单 id 都不给——
       图上能看到的只能是「谁和谁在接触」。
    """
    order = {actor: index for index, actor in enumerate(actors)}
    # 同一对多单时亮哪一档：``negotiating`` 优先（常量顺序不是优先级，别拿下标比）。
    priority = {"negotiating": 1, "closed": 0}
    links: dict[tuple[int, int], dict] = {}
    for slip in side_talks if isinstance(side_talks, list) else []:
        if not isinstance(slip, dict):
            continue
        created = slip.get("global_round_created")
        if isinstance(created, bool) or not isinstance(created, int):
            continue
        if created != int(global_round):
            continue
        participants = darkline_contract.slip_participants(slip)
        if len(participants) != 2 or participants[0] == participants[1]:
            continue
        first, second = participants
        if first not in order or second not in order:
            continue
        state = side_talk_link_state(slip)
        if state is None:
            continue
        low, high = sorted((order[first], order[second]))
        current = links.get((low, high))
        if current is None or priority[state] > priority[current["state"]]:
            links[(low, high)] = {"a": actors[low], "b": actors[high], "state": state}
    return [links[pair] for pair in sorted(links)]


def side_talk_history(actors: list[str], side_talks: Any) -> list[dict]:
    """暗线历史页的全轮次投影：``[{a, b, round, state}]``，与 viewer 无关。

    和 :func:`side_talk_links` 同源、同口径——只回答「哪一对、哪一轮、什么状态」，
    不含交易单 id / 条款 / 义务 / 结果，任何席位拿到的都逐字节相同。唯一的区别是
    **不按当前轮过滤**：关系图只亮当前 ``global_round``，历史页则要回看整局。

    - 没有 ``global_round_created`` 的旧自由文本记录 / 未落账记录不进历史
      （与 ``side_talk_links`` / 复盘账本同口径：没有轮次锚点，放进来会串轮）。
    - 同一对席位在同一轮有多张单时合并成一条，``negotiating`` 优先——历史页
      显示的是「这一轮这对席位有过接触」，不是逐张交易单的原文（原文只在
      参与者的 ``side_talks`` 与终局复盘的 ``side_talk_ledger``）。
    - 按 ``round`` 升序、再按席位顺序排；前端插入列表时自然变成最新一轮在上。
    """
    order = {actor: index for index, actor in enumerate(actors)}
    priority = {"negotiating": 1, "closed": 0}
    entries: dict[tuple[int, int, int], dict] = {}
    for slip in side_talks if isinstance(side_talks, list) else []:
        if not isinstance(slip, dict):
            continue
        created = slip.get("global_round_created")
        if isinstance(created, bool) or not isinstance(created, int) or created < 1:
            continue
        participants = darkline_contract.slip_participants(slip)
        if len(participants) != 2 or participants[0] == participants[1]:
            continue
        if participants[0] not in order or participants[1] not in order:
            continue
        state = side_talk_link_state(slip)
        if state is None:
            continue
        low, high = sorted((order[participants[0]], order[participants[1]]))
        key = (created, low, high)
        current = entries.get(key)
        if current is None or priority[state] > priority[current["state"]]:
            entries[key] = {
                "a": actors[low],
                "b": actors[high],
                "round": created,
                "state": state,
            }
    return [entries[key] for key in sorted(entries)]


# ---------------------------------------------------------------------------
# 阶段十（W13）：复盘账本与三统计 —— 终局后一次性公开，不再按 viewer 裁剪
#
# 复盘是暗线**唯一**允许公开交易全文的地方（PRD §9.5 / D18）。账本含被拒绝与
# 谈崩的单，每笔带双方义务（``terms``）、各自结果（``obligation_results``）、
# 判定事件与信任变化（``settlements[].trigger / observer / target / before /
# after``；变化量用 ``after - before``，截断时会小于 ±2 / −20）。三统计全部从
# 账本现算，不新增计数器：
#   ① 发起数（含被拒）：一张交易单 = 一次发起，还价 / 接受 / 拒绝不另计；
#   ② 转化率：走到 ``accepted`` 及之后（含 ``partially_settled`` / ``settled``，
#      义务结算不改「谈成过」这个事实）÷ 发起数；无发起时为 0.0；
#   ③ 违约数：``obligation_results`` 里 ``broken`` 的**义务**数——同一张单可以
#      一方 honored 一方 broken，按单数会把这一条算丢。
#
# 12/11 之前的自由文本暗线记录没有 ``id`` / ``status`` / ``global_round_created``，
# 不进复盘账本、也不计数——与 W12 的 ``side_talk_links`` 同口径：没有状态机的记录
# 给不出「双方义务、各自结果、判定事件」，混进来只会让三个数与条目对不上。
# ---------------------------------------------------------------------------
#: 转化率的分子：走到「已接受」及之后的状态。
SIDE_TALK_ACCEPTED_STATUSES: tuple[str, ...] = (
    "accepted",
    "partially_settled",
    "settled",
)


def side_talk_ledger(rec: SessionRecord, side_talks: list | None = None) -> list[dict]:
    """复盘用全量账本：结构化交易单逐张深拷贝，另补派生 ``participants``。

    与 :func:`visible_side_talks` 的唯一区别是可见性：终局后不再按 viewer 裁剪
    （D18「复盘全量」），任何席位之间的每一笔都进复盘。旧自由文本记录没有状态机，
    不进账本（见本节头注释）。
    """
    source = rec.side_talks if side_talks is None else side_talks
    ledger: list[dict] = []
    for item in source if isinstance(source, list) else []:
        if not isinstance(item, dict) or "status" not in item:
            continue
        entry = copy.deepcopy(item)
        entry["participants"] = darkline_contract.slip_participants(item)
        ledger.append(entry)
    return ledger


def side_talk_stats(side_talks: Any) -> dict:
    """复盘三统计（PRD S-8）：发起数（含被拒）/ 转化率 / 违约数，全部从账本算。

    ``accepted`` 单列只是给转化率一个可核对的分子（同一遍循环得出，不是第二个
    计数器）：前端要显示「2 / 4 谈成、50%」时不必从比率反推。
    """
    initiated = 0
    accepted = 0
    broken = 0
    for item in side_talks if isinstance(side_talks, list) else []:
        if not isinstance(item, dict) or "status" not in item:
            continue
        initiated += 1
        if item.get("status") in SIDE_TALK_ACCEPTED_STATUSES:
            accepted += 1
        results = item.get("obligation_results")
        if isinstance(results, dict):
            broken += sum(1 for value in results.values() if value == "broken")
    return {
        "initiated": initiated,
        "accepted": accepted,
        "conversion_rate": (accepted / initiated) if initiated else 0.0,
        "broken": broken,
    }


# ---------------------------------------------------------------------------
# 阶段八（W9）：超时与谈崩 —— 全部挂在事件上，不读墙钟
#
# PRD §3.2 / §3.3 / §4.4 只承认三种「未接受交易」的自动收尾：
#   ① 密使卡片：AI 发起、还等玩家回应，目标条款的 ``ballot_open`` 已经发生
#      → ``rejected`` + ``reject_reason=timeout``；
#   ② 3 手谈崩：``hands`` 用满且跨过一个全局轮边界仍未接受 / 拒绝
#      → ``expired`` + ``reject_reason=hands_exceeded``；
#   ③ 终局兜底：会话进入 ``terminal`` 时仍未回应 → 同样 ``rejected(timeout)``。
# 三条都不扣信任、不记违约、不写 ``settlements``——账本只留一条痕。
#
# 为什么不用 ``time.time()``：fork / 回放 / e2e 都要求「同输入同输出」。挂墙钟等于
# 让同一份存档在不同机器上得出不同账本；挂事件则让扫描变成状态推进的副作用——
# ``ballot_open`` / ``next_round`` / ``terminal`` 三次推进就是该扫的全部时机。
#
# 唯一的写入方是 :func:`sweep_side_talks`。它不读 rec 上的派生缓存，而是在每处
# 「可能跨轮 / 开票 / 终局」的写事务里对新状态扫一遍，返回值同时交给
# ``project_engine_state`` 与 ``persist_session``：一份账本只有一个真值，
# 响应里的 ``/state.side_talks`` 与刚落库的那份必须是同一份。
#
# 阶段九（W11）在这条链后面再接一段：``settle_side_talks`` = 超时扫描 →
# 义务结算（``darkline_rules``）→ ``settlements`` 与成对信任落账。顺序不能反：
# 未接受的单在扫描里就收掉了，判定器只处理 ``accepted`` 及之后，两者互不相交。
# ---------------------------------------------------------------------------
def side_talk_ballot_opened(clause_state: Any) -> bool:
    """该条款的唯一表决是否已经开启（= 目标条款的 ``ballot_open`` 是否发生过）。

    读 ``ballot_id`` 而不是 ``status == voting``：``ballot_id`` 是 W3 冻结那一手
    写进条款状态的落库形态，结算后仍然保留；只看 ``voting`` 会漏掉「已经表决完」
    这种同样「开过票、再不能接受」的情形。
    """
    return isinstance(clause_state, dict) and isinstance(clause_state.get("ballot_id"), str)


def side_talk_answer_seat(slip: Any) -> str | None:
    """这张单现在等谁回应（``turn`` 是唯一朝向；接受 / 拒绝都不改它）。"""
    if not isinstance(slip, dict):
        return None
    proposer = slip.get("proposer")
    counterparty = slip.get("counterparty")
    if not isinstance(proposer, str) or not isinstance(counterparty, str):
        return None
    return proposer if slip.get("turn") == "proposer" else counterparty


def side_talk_last_action_round(slip: Any) -> int:
    """最后一次动作发生在哪个全局轮：3 手谈崩的计时起点。

    读 ``history[-1].global_round``（四个动作写入时都会带），旧记录退回
    ``global_round_created``，再读不出就按 1 处理——宁可晚一轮谈崩，
    也不要把一张读不出轮次的旧单当场判死。
    """
    history = slip.get("history") if isinstance(slip, dict) else None
    for entry in reversed(history if isinstance(history, list) else []):
        if not isinstance(entry, dict):
            continue
        value = entry.get("global_round")
        if isinstance(value, int) and not isinstance(value, bool) and value >= 1:
            return value
    created = slip.get("global_round_created") if isinstance(slip, dict) else None
    if isinstance(created, int) and not isinstance(created, bool) and created >= 1:
        return created
    return 1


def side_talk_timeout_verdict(
    slip: Any,
    *,
    clauses: Any,
    global_round: int,
    terminal: bool,
    player: str | None,
) -> tuple[str, str] | None:
    """一张**未接受**的单此刻该不该被事件收走；返回（目标状态，原因）或 ``None``。

    优先级：已结束除外 → 终局兜底 → 密使超时 → 3 手谈崩。

    - **先挡已结束的单**：``accepted`` 及之后一律不参与（PRD §4.1 末条「已接受
      交易不能通过超期不处理逃避结算」）。这里不专门判 accepted，而是认契约的
      ``OPEN_STATUSES``：不在谈判中就没有超时这条路。
    - **终局兜底最先判**：会话已经结束，任何还开着的单都不该在复盘里显示成
      「谈判中」；此时已没有「回应」可言，原因记 ``timeout``。
    - **密使超时只认 ``initiated_by=ai`` 且此刻等玩家回应**：玩家自己发起的单在
      目标关闭之后仍然只能由对方拒绝（W8 已冻结的 ``SLIP_TARGET_CLOSED`` 口径），
      不能被超时扫描悄悄改掉状态。
    - **3 手谈崩最后判**：``hands`` 用满且全局轮已经走过一个边界（当前轮 > 最后
      一次动作所在轮）仍未接受 / 拒绝。
    """
    if not isinstance(slip, dict):
        return None
    status = slip.get("status")
    if not isinstance(status, str) or not darkline_contract.is_open(status):
        return None
    if terminal:
        return ("rejected", "timeout")
    if slip.get("initiated_by") == "ai" and player is not None:
        if side_talk_answer_seat(slip) == player:
            expiry = slip.get("expires_on")
            if isinstance(expiry, dict) and expiry.get("event") == "ballot_open":
                table = side_talk_clause_table(clauses)
                if side_talk_ballot_opened(table.get(expiry.get("clause"))):
                    return ("rejected", "timeout")
    hands = slip.get("hands")
    if (
        isinstance(hands, int)
        and not isinstance(hands, bool)
        and hands >= darkline_contract.MAX_HANDS
    ):
        if int(global_round) > side_talk_last_action_round(slip):
            return ("expired", "hands_exceeded")
    return None


def side_talk_closed_copy(
    slip: dict, *, status: str, reason: str, global_round: int
) -> dict:
    """把一张单收成事件给出的结束态，返回副本（不改入参）。

    ``history`` 追加一条 ``actor=system`` 的记录：四个动作之外，``timeout`` /
    ``expire`` 是**事件**写的，不是哪个席位谈的。动作词表 ``SIDE_TALK_ACTIONS``
    仍然是四个（W7 移交的第 4 条：谈崩不是动作），这里只写日志。
    """
    updated = copy.deepcopy(slip)
    updated["status"] = status
    updated["reject_reason"] = reason
    updated["history"] = list(updated.get("history") or []) + [
        {
            "global_round": int(global_round),
            "actor": "system",
            "action": "timeout" if status == "rejected" else "expire",
        }
    ]
    return updated


def sweep_side_talks(
    rec: SessionRecord,
    engine: RulesEngine,
    clauses: list | None = None,
    side_talks: list | None = None,
) -> list[dict]:
    """按新状态扫一遍账本，收掉超时 / 谈崩的未接受交易单；返回新账本（不改入参）。

    调用点固定四处：``run_turn`` / ``run_seat_turn``（跨轮、冻结开票、引擎终局）、
    ``cast_vote``（结算推进下一轮、撞上终局）、``sign_agreement``（签署门终局）。
    刻意不放进 ``side_talk_action``：开票 / 跨轮发生时账本已经被收过一遍，再扫一次
    只会让「这次动作该不该被超时覆盖」变成第二个判断口径。

    幂等：同一状态扫第二次不再改任何单——``rejected`` / ``expired`` 都已在
    ``OPEN_STATUSES`` 之外，``timeout`` / ``expire`` 各只写一次。
    """
    source = rec.side_talks if side_talks is None else side_talks
    states = rec.clauses if clauses is None else clauses
    # 与各写入口的终局门同一口径：引擎不在局中 = 会话已进入 terminal。
    terminal = engine_terminal(engine)
    global_round = int(engine.state.round)
    player = rec.my_actor or None
    swept: list[dict] = []
    for item in copy.deepcopy(list(source)):
        # 12/11 之前的自由文本记录没有状态机：不改形状、不参与扫描。
        if not isinstance(item, dict) or "status" not in item:
            swept.append(item)
            continue
        verdict = side_talk_timeout_verdict(
            item,
            clauses=states,
            global_round=global_round,
            terminal=terminal,
            player=player,
        )
        if verdict is None:
            swept.append(item)
            continue
        status, reason = verdict
        swept.append(
            side_talk_closed_copy(
                item, status=status, reason=reason, global_round=global_round
            )
        )
    return swept


# ---------------------------------------------------------------------------
# 阶段九（W11）：结算写入与成对信任
#
# W10 的判定器只回答「这项义务是什么结果」；本条把结果写回账本：
#   ① 每条判定 → 该单 ``settlements`` 追加一条（含 observer/target/before/after）；
#   ② ``honored`` → 对方对我方 +2；``broken`` → 受害方对违约方 −20；``released`` 只留痕；
#   ③ 每次变化 ``max(0, min(100, ·))``，一次一格、**只扣受害方那一格**、不互相抵消；
#   ④ 整体状态 ``accepted → partially_settled → settled``（判定器已给，写入不改）。
#
# 四件事只在「新状态算完之后、投影与落库之前」做一次，返回值同时给
# ``project_engine_state`` 与 ``persist_session``——与 W9 的扫描同一套事务口径。
# 判定读的事件流用 ``darkline_rules.event_stream`` 现推（把正式报价插回它自己
# 那一笔的位置），因此不需要往 ``public_events`` 补发 ``obligor_action``。
# ---------------------------------------------------------------------------
def engine_terminal(engine: RulesEngine) -> bool:
    """会话是否已进入终局（终局门 / 超时扫描 / 结算判定共用同一口径）。"""
    return engine.state.status != "active" or engine.state.phase == "ended"


def apply_settlement_trust(
    side_talks: list,
    judgments: list,
    *,
    relationships: dict,
    relationship_changes: list,
    actors: list[str],
    global_round: int,
) -> dict:
    """把判定流水落成 ``settlements`` 与成对信任（纯函数：不改入参）。

    一条判定 → 一条 ``settlements`` 条目 +（仅在真加分 / 扣分时）一条信任流水：

    - ``honored``：``relationships[other][obligor] += 2``——「对方对我方」加分，
      ``other`` 是受益方；
    - ``broken``：``relationships[other][obligor] -= 20``——``other`` 是受害方，
      **只扣受害方那一格**，第三方与其他方向一分不动；
    - ``released``：不加不减，条目里 ``before == after``，不写信任流水。

    条目字段 = 判定流水全部字段 + ``observer / target / before / after``：
    ``note`` 由判定器写好（含「条款是否通过不影响本次守约判定」等口径），这里不重写。
    """
    ledger = copy.deepcopy(list(side_talks))
    matrix = copy.deepcopy(dict(relationships or {}))
    changes = copy.deepcopy(list(relationship_changes or []))
    positions = {
        item.get("id"): index
        for index, item in enumerate(ledger)
        if isinstance(item, dict)
    }
    for judgment in judgments or []:
        if not isinstance(judgment, dict):
            continue
        index = positions.get(judgment.get("slip_id"))
        if index is None:
            # 判定流水一定带 slip_id（``settle_ledger`` 逐张打标）。挂不回单据的
            # 条目直接跳过：宁可不写，也不要把它记到别的单上、更不要只改信任。
            continue
        observer = judgment.get("other")
        target = judgment.get("obligor")
        if observer not in actors or target not in actors or observer == target:
            raise ValueError("结算流水里的 observer / target 不在本局席位中")
        result = judgment.get("result")
        delta = (
            TRUST_HONORED_DELTA
            if result == "honored"
            else TRUST_BROKEN_DELTA
            if result == "broken"
            else 0
        )
        entry = dict(judgment)
        entry["observer"] = observer
        entry["target"] = target
        entry["before"] = initial_relationships(actors, matrix)[observer][target]
        entry["after"] = entry["before"]
        if delta:
            change = trust_change(
                matrix,
                changes,
                actors,
                observer,
                target,
                delta,
                global_round=global_round,
                slip_id=judgment.get("slip_id"),
            )
            entry["after"] = change["after"]
        slip = ledger[index]
        slip["settlements"] = list(slip.get("settlements") or []) + [entry]
        if "status" in slip:
            try:
                ledger[index] = darkline_contract.validate_slip(slip)
            except darkline_contract.ContractError as exc:
                # 账本坏了要立刻停下：这是 500 级问题，不能静默写进存档。
                raise ApiError(
                    500, "INTERNAL_ERROR", f"交易单结算后状态不一致，本次未提交：{exc}"
                )
    return {
        "side_talks": ledger,
        "relationships": matrix,
        "relationship_changes": changes,
    }


def settle_side_talks(
    rec: SessionRecord,
    engine: RulesEngine,
    clauses: list | None = None,
    side_talks: list | None = None,
) -> dict:
    """结算写入口：超时扫描（W9）→ 义务判定（W10）→ ``settlements`` 与信任（W11）。

    调用点与 ``sweep_side_talks`` 的四处完全一致（``/action`` 两条、``/vote``、
    ``/sign``），顺序固定「先扫超时、后判结算」：超时只改未接受的单，判定只处理
    ``accepted`` 及之后，两者互不相交，反过来会让一张刚被收掉的单多一条判定。

    事件流现推（``event_stream``）：把正式报价按它自己那一笔的位置插回条款事件序列，
    因此不需要往 ``public_events`` 补发 ``obligor_action``——两条路只能选一条，
    同时在两处产出会让同一笔提交在事件账本里出现两次。

    返回的三份东西必须一起去投影与落库：账本、``relationships``、
    ``relationship_changes``。只传账本会让响应里的关系矩阵落后于结算。
    """
    source = rec.side_talks if side_talks is None else side_talks
    states = rec.clauses if clauses is None else clauses
    swept = sweep_side_talks(rec, engine, states, source)
    mapping = dict(
        zip(clause_flow.clause_names(engine.scenario), clause_flow.clause_ids(engine.scenario))
    )
    events = darkline_rules.event_stream(engine.state.public_events, mapping)
    global_round = int(engine.state.round)
    ledger, judgments = darkline_rules.settle_ledger(
        swept,
        events=events,
        terminal=engine_terminal(engine),
        global_round=global_round,
    )
    settled = apply_settlement_trust(
        ledger,
        judgments,
        relationships=rec.relationships,
        relationship_changes=rec.relationship_changes,
        actors=session_actors(rec),
        global_round=global_round,
    )
    settled = settle_card_effects(rec, engine, settled)
    settled["judgments"] = judgments
    return settled


# 行动卡 12·17：承诺违约与沉默解读的成对信任/形象调整幅度（可由评分配置替换）。
PLEDGE_BREACH_TRUST_DELTA = -8


def settle_card_effects(
    rec: SessionRecord,
    engine: RulesEngine,
    settled: dict,
) -> dict:
    """行动卡账本结算：沉默解读改「成对信任 + 形象」，具体承诺违约降成对信任。

    只在 settle_side_talks 的写事务里调用；用 rec.flags 里的
    `card:silence:<action_id>` / `card:commitment:<action_id>` 标记做幂等，
    重复投影/重试不会二次扣分。只写成对信任与形象指数，不改利益指数，
    也不把成对信任混进三指数里的 trust。
    """
    relationships = settled["relationships"]
    changes = settled["relationship_changes"]
    actors = session_actors(rec)
    flags = list(rec.flags or [])
    terminal = engine.state.status == "ended"
    public = engine.public_state(rec.my_actor)
    history = action_history_view(
        public,
        rec.runtime,
        rec.my_actor,
        actors=actors,
        relationships=relationships,
        ended=terminal,
    )

    for event in history:
        action_id = str(event.get("action_id") or "")
        if not action_id:
            continue
        silence_marker = f"card:silence:{action_id}"
        record = event.get("silence_record")
        if record and silence_marker not in flags:
            flags.append(silence_marker)
            interpretations = record.get("interpretations") or {}
            target = event.get("actor")
            round_no = int(event.get("round") or 1)
            image_delta = 0
            labels = []
            for observer, info in interpretations.items():
                if not isinstance(info, dict):
                    continue
                delta = int(info.get("trust_delta") or 0)
                labels.append(f"{observer}→{target}：{info.get('label', '')}")
                if delta:
                    trust_change(
                        relationships,
                        changes,
                        actors,
                        observer,
                        target,
                        delta,
                        global_round=round_no,
                    )
                image_delta = min(image_delta, int(info.get("image_delta") or 0))
            if image_delta and target in engine.state.indices:
                engine.state.apply_index_changes(
                    [(target, "image", image_delta)],
                    reason="战略沉默解读：" + "；".join(labels),
                    source=action_id,
                    round_no=round_no,
                )

        commitment_marker = f"card:commitment:{action_id}"
        commitment = event.get("commitment")
        if (
            terminal
            and commitment
            and commitment.get("kind") == "specific"
            and commitment.get("status") == "broken"
            and commitment_marker not in flags
        ):
            flags.append(commitment_marker)
            party = commitment.get("party")
            round_no = int(engine.state.round or 1)
            for observer in actors:
                if observer == party:
                    continue
                trust_change(
                    relationships,
                    changes,
                    actors,
                    observer,
                    party,
                    PLEDGE_BREACH_TRUST_DELTA,
                    global_round=round_no,
                )

    if flags != list(rec.flags or []):
        rec.flags = flags
    settled["relationships"] = relationships
    settled["relationship_changes"] = changes
    return settled


def side_talk_action(
    rec: SessionRecord,
    party: str,
    action: str,
    *,
    target: str | None = None,
    slip_id: str | None = None,
    terms: Any = None,
    client_action_id: str | None = None,
    base_version: int | None = None,
) -> dict:
    """暗线交易单的唯一写入口（阶段八 W7 / W8）：发起 / 还价 / 接受 / 拒绝。

    事务口径与 ``/vote`` / ``/sign`` 一致：非阻塞取会话锁 → 先在副本上算新状态 →
    落库 → 提交回内存。幂等账本存的仍是**完整** ``/state`` 投影（与现有写入口
    同一份缓存），所以重复 ``client_action_id`` 返回首次响应，不会多出第二张单。

    W8 的两道闸只挡在**发起**与**接受**上：发起先过四条额度（``SIDE_TALK_LIMIT``，
    ``limit`` 字段说明是哪一条）再验目标条款是否还开着（``SLIP_TARGET_CLOSED``）；
    接受在迁移合法之后再验一次目标（发起到接受之间条款可能已冻结）。还价 / 拒绝
    不占额、不查目标——还价改变的目标由「接受」这一关最终把关。

    ``base_version`` 与 ``/action`` / ``/vote`` 同一口径的乐观并发控制；不带就不校验。
    """
    if not rec.mutation_lock.acquire(blocking=False):
        raise ApiError(
            429, "SESSION_BUSY",
            "本会话有另一轮正在处理，请稍后重试；本次未提交交易单。",
            extra={"retry_after": 1},
        )
    try:
        if client_action_id:
            cached = rec.idempotency_ledger.get(client_action_id)
            if cached is not None:
                return copy.deepcopy(cached)
        side_talk_gate(rec)
        with rec.state_lock:
            engine = rec.engine
            runtime = rec.runtime
            ledger = copy.deepcopy(rec.idempotency_ledger)
            side_talks = copy.deepcopy(rec.side_talks)
        actors = session_actors(rec)
        scenario = engine.scenario
        if action not in SIDE_TALK_ACTIONS:
            raise ApiError(
                400, "INVALID_ACTION",
                f"未知动作 {action!r}；本接口只接受 {'/'.join(SIDE_TALK_ACTIONS)}。",
            )
        if party not in actors:
            raise ApiError(400, "INVALID_PARTY", f"未知参与方 {party!r}，本局参与方为 {actors}。")
        if engine.state.status != "active" or engine.state.phase == "ended":
            raise ApiError(
                409, "ROUND_LOCKED",
                ENGINE_ERRORS.get("PHASE_CLOSED", "谈判已结束，不能再发起场下接触。"),
                extra={"engine_error": "PHASE_CLOSED"},
            )
        version = action_version(engine)
        if base_version is not None and base_version != version:
            raise ApiError(
                409, "VERSION_CONFLICT",
                "客户端基线版本与服务端不一致，请按 current_state 刷新后重试。",
                extra={"version": version},
            )
        global_round = int(engine.state.round)
        if action == "propose":
            if not isinstance(target, str) or target not in actors or target == party:
                others = [actor for actor in actors if actor != party]
                raise ApiError(
                    400, "INVALID_PARTY",
                    f"发起对象必须是本局另一席位（可选：{', '.join(others)}）。",
                )
            if slip_id is not None:
                raise ApiError(400, "INVALID_REQUEST", "发起新交易单时不需要 slip_id。")
            # W8：四条额度在条款合法性之前（W7 移交的口径）。额度是会话级不变量，
            # 先拒额度再谈条件，错误信息更准；被拒的发起不落账，因此也不占额。
            violation = side_talk_limit_violation(
                side_talks,
                proposer=party,
                counterparty=target,
                terms=terms,
                global_round=global_round,
            )
            if violation is not None:
                reason, detail = violation
                raise ApiError(
                    409, "SIDE_TALK_LIMIT", detail, extra={"limit": reason}
                )
            checked = side_talk_terms(terms, scenario)
            # W8：目标条款此刻还可能谈吗（发起校验一次，接受在下面再校验一次）。
            require_side_talk_target_open(rec, checked)
            side_talks = side_talks + [
                new_side_talk_slip(
                    rec,
                    slip_id=next_side_talk_id(side_talks),
                    proposer=party,
                    counterparty=target,
                    terms=checked,
                    global_round=global_round,
                )
            ]
        else:
            if not isinstance(slip_id, str) or not slip_id:
                raise ApiError(400, "INVALID_REQUEST", "还价 / 接受 / 拒绝必须带 slip_id。")
            position = next(
                (
                    index
                    for index, item in enumerate(side_talks)
                    if isinstance(item, dict) and item.get("id") == slip_id
                ),
                None,
            )
            if position is None:
                raise ApiError(404, "SLIP_NOT_FOUND", SLIP_NOT_FOUND_DETAIL)
            try:
                current = darkline_contract.validate_slip(side_talks[position])
            except darkline_contract.ContractError as exc:
                raise ApiError(500, "INTERNAL_ERROR", f"交易单记录不一致，本次未提交：{exc}")
            side_talks[position] = apply_side_talk_action(
                current,
                action=action,
                party=party,
                terms=terms,
                global_round=global_round,
                scenario=scenario,
            )
            # W8：接受要再查一次目标（PRD §3.3「接受前必须重新校验目标条款尚未冻结
            # 或表决」）。放在迁移之后：先报「单子已结束 / 不该你答」（W7 的口径），
            # 再报目标关闭；被拒的接受不落账，单子保持 pending——它的收尾归 W9 的
            # 事件扫描（开票 / 3 手 / 终局），不靠这条拒绝路径改状态。
            if action == "accept":
                require_side_talk_target_open(rec, side_talks[position]["terms"])
        # 响应按**动作发出方**的视角投影：他必须能看见自己刚谈的那张单。
        # （写入类端点历来只回本人的视图，别人的正文要另开 /state?viewer=… ）
        state = project_engine_state(
            rec, engine, runtime, viewer=party, side_talks=side_talks
        )
        json.dumps(state, ensure_ascii=False)
        new_ledger = copy.deepcopy(ledger)
        if client_action_id:
            new_ledger[client_action_id] = copy.deepcopy(state)
        try:
            persist_session(
                rec,
                engine,
                runtime,
                new_ledger,
                rec.auto_status,
                rec.auto_terminal_type,
                rec.auto_last_error,
                side_talks=side_talks,
            )
        except session_store.SessionStoreCommitUnknown:
            raise internal_api_error()
        except Exception:
            raise internal_api_error()
        with rec.state_lock:
            rec.side_talks = side_talks
            # 12/15（W17）：朝美接受这张单的话，flag 与账本同一次事务落库。
            # 现推而不是「接受时写一次」：AI 应答（run_seat_turn）与 HTTP 两条
            # 接受路径共用这一份口径，不需要各自记得补一行。
            rec.flags = side_talk_used_flags(rec.flags, side_talks)
            rec.idempotency_ledger = new_ledger
        return state
    finally:
        rec.mutation_lock.release()


# ---------------------------------------------------------------------------
# 阶段十二（W16）：AI 主动发起 · 应答接线 · 读自身义务
#
# 十二 之前暗线只做成了「玩家能发起、AI 只能挂着」：W11 的 ``ai_side_talk_reply``
# 没有调用方，``initiated_by=ai`` 的单只能靠 e2e 用 API 代打（W14 / W15 都记着
# 这条缺口）。本节补的是一层**策略**，不动契约、不动判定：
#   · 额度与目标有效性仍是 W8 的两道闸（``side_talk_limit_violation`` /
#     ``side_talk_closed_targets``）；
#   · 结算仍是 W11 的 ``settle_side_talks``（超时扫描 → 判定 → 信任）；
#   · 一张 AI 发起、AI 接受的单，照样走 W10 的九组判定，没有第二条结算路径。
#
# 三条口径：
#   ① **AI 应答**：轮到一个 AI 席位出手时，先把「等它回应」的单逐张处置
#      （``ai_side_talk_reply`` 三步：门槛 / 红线 / 效用），再做公开行动。
#      顺序不能反：接受了一张「正式提交 X=O」的单，这一手的报价就得带上它，
#      否则条款在本轮末冻结时这笔承诺会直接变成违约。
#   ② **AI 主动发起**：跨过一个全局轮边界后的第一手，AI 席位按桥接价值排序
#      各尝试一张。取值一律用 ``offline_opponent.bridge_option``（与离线报价
#      同一份推导），额度四条 + 契约的 AI 软上限（每局 8 / 同对 2）逐张校验。
#   ③ **AI 读自身义务**：离线提案把「必须提交的取值」并进 ``offer_patch``、
#      把「承诺不作为的取值」剔出去；离线投票按义务投赞成；在线 prompt 注入
#      「你的未结承诺」。没有这一条，AI 会在不知情的情况下违约，玩家没法信任判定。
#
# 为什么仍然不读墙钟、不掷骰：与 W9 / W11 同一条理由——fork / 回放 / e2e 都要求
# 「同输入同输出」。发不发、发给谁、发哪一版，全部由账本 + 条款状态 + 桥接价值决定。
#
# 运行开关 ``NEG_AI_SIDE_TALK=0``：关掉 AI 的主动发起与自动应答（默认开）。
# 与 ``NEG_EVENT_PROB=0`` 同一做法——旧用例断言的是「自己造的那几张单」，AI 主动
# 进场会把账本、信任矩阵与投票口径一起改写；A 根用例在 conftest 里统一关掉，
# W16 自己的用例（``test_darkline_offline.py``）显式打开。
# ---------------------------------------------------------------------------
AI_SIDE_TALK_ENV = "NEG_AI_SIDE_TALK"
#: 算「未结义务」的交易单状态：已接受之后、彻底结束之前。
SIDE_TALK_OBLIGATION_STATUSES: tuple[str, ...] = ("accepted", "partially_settled")
#: AI 主动发起的（本方欠, 对方欠）币种组合。只用提案与票两类：
#: 「不作为」能表达更重的承诺，但它的判定要等条款冻结才出结果，演示时因果最远，
#: 先留给玩家发起；AI 被玩家要求不作为时，读义务那一侧照样遵守（见
#: ``side_talk_obligation_patch``）。
AI_SIDE_TALK_SHAPES: tuple[tuple[str, str], ...] = (
    ("vote", "propose"),
    ("propose", "vote"),
    ("propose", "propose"),
    ("vote", "vote"),
)
#: 每个全局轮最多几张 AI 主动发起的交易单（策略层常量，不进 W1 契约）。
#: 「按桥接价值排序取前 N」里的 N：同轮 5 个 AI 席位都会算出候选，只取价值最高的
#: 两张，其余留到下一轮。不设这条：一次跨轮就会同时亮 4–5 条线（实测过），
#: 看起来像刷单，也会把每局 8 条的软上限两轮吃光。
AI_INITIATED_PER_ROUND_CAP = 2


def ai_side_talk_enabled() -> bool:
    """AI 主动发起 / 自动应答的运行开关（环境变量，默认开）。"""
    return os.environ.get(AI_SIDE_TALK_ENV, "").strip() != "0"


def _seat_is_ai(rec: SessionRecord, actor: str) -> bool:
    """这个席位是不是服务端代打的（玩家自己的席位不算，纯自动推演局全员算）。

    与 ``auto_acting_seats`` 同一口径，但这里问的是「**这一个**席位」：``auto=True``
    也可能落在玩家席位上（``play_mode=auto`` 或自动推演正在跑），那种场合不该由
    服务端替玩家去谈暗线。
    """
    if rec.play_mode == "auto":
        return True
    return actor != rec.my_actor


def side_talk_clause_labels(scenario: dict) -> dict[str, str]:
    """条款 id → 条款名。只读场景，不另存一份映射（口径与 ``clause_flow`` 同源）。"""
    return dict(
        zip(clause_flow.clause_ids(scenario or {}), clause_flow.clause_names(scenario or {}))
    )


def side_talk_own_obligations(
    rec: SessionRecord, actor: str, side_talks: list | None = None
) -> list[dict]:
    """本方**已接受且尚未结算**的义务（AI 读义务、prompt 摘要共用这一份口径）。

    - 只认 ``accepted`` / ``partially_settled``：未接受的单没有义务，已结束的不再管；
    - 只取本方那一侧且结果仍为 ``pending`` 的；
    - 带上对方是谁、对方欠什么（同一张单的另一半）——读义务时要知道「这承诺换来了
      什么」，但**不带**对方的私牌，也不带任何信任分。
    """
    labels = side_talk_clause_labels(rec.engine.scenario)
    source = rec.side_talks if side_talks is None else side_talks
    out: list[dict] = []
    for slip in source if isinstance(source, list) else []:
        if not isinstance(slip, dict) or "status" not in slip:
            continue
        if slip.get("status") not in SIDE_TALK_OBLIGATION_STATUSES:
            continue
        proposer = slip.get("proposer")
        counterparty = slip.get("counterparty")
        if proposer == actor:
            side, other = "proposer", counterparty
        elif counterparty == actor:
            side, other = "counterparty", proposer
        else:
            continue
        results = slip.get("obligation_results")
        if not isinstance(results, dict) or results.get(side) != "pending":
            continue
        terms = slip.get("terms") if isinstance(slip.get("terms"), dict) else {}
        term = terms.get(f"{side}_owes")
        if not isinstance(term, dict) or term.get("kind") not in darkline_contract.CURRENCY_KINDS:
            continue
        clause_id = term.get("clause")
        if not isinstance(clause_id, str) or not clause_id:
            continue
        option = term.get("option")
        try:
            option_key = darkline_rules.option_key(option)
        except darkline_contract.ContractError:
            continue
        other_side = "counterparty_owes" if side == "proposer" else "proposer_owes"
        other_term = terms.get(other_side)
        out.append(
            {
                "slip_id": slip.get("id"),
                "side": side,
                "other": other,
                "kind": term["kind"],
                "clause": clause_id,
                "clause_name": labels.get(clause_id) or clause_id,
                "option": option_key,
                "stance": term.get("stance"),
                "mine": copy.deepcopy(term),
                "theirs": copy.deepcopy(other_term) if isinstance(other_term, dict) else None,
            }
        )
    return out


def side_talk_pending_clauses(side_talks: Any) -> dict[str, set[str]]:
    """每个席位当前挂着的未结义务落在哪些条款上（发起候选用来避开矛盾义务）。

    只读账本，不判定：一张已接受的单上两项义务都可能还挂着，双方各记一条。
    """
    out: dict[str, set[str]] = {}
    for slip in side_talks if isinstance(side_talks, list) else []:
        if not isinstance(slip, dict) or slip.get("status") not in SIDE_TALK_OBLIGATION_STATUSES:
            continue
        results = slip.get("obligation_results")
        terms = slip.get("terms") if isinstance(slip.get("terms"), dict) else {}
        for side, party in (
            ("proposer", slip.get("proposer")),
            ("counterparty", slip.get("counterparty")),
        ):
            if not isinstance(party, str) or not party:
                continue
            if not isinstance(results, dict) or results.get(side) != "pending":
                continue
            term = terms.get(f"{side}_owes")
            clause_id = term.get("clause") if isinstance(term, dict) else None
            if isinstance(clause_id, str) and clause_id:
                out.setdefault(party, set()).add(clause_id)
    return out


def side_talk_submitted(engine: RulesEngine, actor: str) -> set[tuple[str, str]]:
    """该席位已经「正式提交」过的 ``(条款 id, 选项)``。

    口径与 W10 的判定器同一份转换（``darkline_rules.event_stream`` 把正式报价插回
    它自己那一笔的位置）：只有 ``offer`` / ``counter_offer`` / ``conditional_exchange``
    / ``final_offer`` 里的条款取值算提交，公开表态与草稿都不算。提案义务因此**不需要
    另存「已提交」标记**——公开行动账本就是唯一真值。
    """
    mapping = dict(
        zip(clause_flow.clause_names(engine.scenario), clause_flow.clause_ids(engine.scenario))
    )
    out: set[tuple[str, str]] = set()
    for event in darkline_rules.event_stream(engine.state.public_events, mapping):
        if event.get("event") != "obligor_action" or event.get("actor") != actor:
            continue
        try:
            out.add((event["clause_id"], darkline_rules.option_key(event["option"])))
        except darkline_contract.ContractError:
            continue
    return out


def side_talk_obligation_patch(
    scenario: dict,
    obligations: list[dict] | None,
    *,
    submitted: set[tuple[str, str]] | frozenset = frozenset(),
) -> tuple[dict, list[tuple[str, str]]]:
    """把未结义务翻成这一手报价的（必须提交, 必须避免）。

    - ``propose``：义务要求「正式提交 X=O」→ 必须写进 ``offer_patch``（值是引擎口径，
      数值条款还原成数字）。``submitted`` 里已有的不再重复补：提交过一次就算兑现，
      再写一遍只会盖掉收敛中的桌面文本。
    - ``inaction``：义务要求「不提交 X=O」→ 这一手的补丁里不能出现 X=O。判定只认
      「提交过这个选项」，所以换成别的取值、或整条不写，都算守约。
    - ``vote``：投票不在 ``offer_patch`` 里，由 ``ai_ballot_value`` 读义务投赞成。
    """
    labels = side_talk_clause_labels(scenario)
    by_name = {
        item.get("name"): item
        for item in (scenario or {}).get("clauses") or []
        if isinstance(item, dict) and item.get("name")
    }
    required: dict[str, dict] = {}
    forbidden: list[tuple[str, str]] = []
    for obligation in obligations or []:
        if not isinstance(obligation, dict):
            continue
        clause_id = obligation.get("clause")
        name = labels.get(clause_id) or obligation.get("clause_name")
        option = obligation.get("option")
        if not isinstance(name, str) or not name or not isinstance(option, str) or not option:
            continue
        kind = obligation.get("kind")
        clause = by_name.get(name) or {}
        try:
            key = darkline_rules.option_key(option)
        except darkline_contract.ContractError:
            continue
        if kind == "propose":
            if (clause_id, key) in submitted:
                continue
            required[name] = {
                "option": _clause_option_value(clause, key),
                "note": (
                    f"履行与 {obligation.get('other')} 的场下协议"
                    f"（{obligation.get('slip_id')}）：正式提交本条取值。"
                ),
            }
        elif kind == "inaction":
            forbidden.append((name, key))
    return required, forbidden


def merge_obligation_patch(
    patch: dict, *, required: dict, forbidden: list[tuple[str, str]]
) -> dict:
    """把义务并进一份 ``offer_patch``（不改入参）。

    顺序有语义：先剔掉「承诺不作为」的取值，再盖上「必须提交」的取值。同一份补丁里
    同时有「必须提交 X=O1」与「承诺不提交 X=O2」时，先剔 O2 再写 O1，才不会把刚
    加上的 O1 又剔掉。
    """
    out = copy.deepcopy(dict(patch or {}))
    for name, option in forbidden or []:
        entry = out.get(name)
        if not isinstance(entry, dict):
            continue
        try:
            same = darkline_rules.option_key(entry.get("option")) == darkline_rules.option_key(option)
        except darkline_contract.ContractError:
            same = False
        if same:
            out.pop(name, None)
    for name, entry in (required or {}).items():
        out[name] = copy.deepcopy(entry)
    return out


def enforce_obligations_on_action(
    flat: dict, engine: RulesEngine, actor: str, obligations: list[dict] | None
) -> dict:
    """在线模型给的行动也要过义务（剔掉违诺取值、补上必须提交的取值）。

    离线策略自己会按义务排版；在线模型只会看到 prompt 里的「你的未结承诺」，
    它可能漏、也可能写反。这里做**兜底**而不是重写：只在报价类行动上改
    ``offer_patch``，改完重新过一遍行动 schema；过不了就保留原样（宁可不补，
    也不提交一份结构不合法的行动）。
    """
    if not obligations or not isinstance(flat, dict):
        return flat
    if flat.get("action_type") not in OFFER_ACTIONS:
        return flat
    required, forbidden = side_talk_obligation_patch(
        engine.scenario, obligations, submitted=side_talk_submitted(engine, actor)
    )
    if not required and not forbidden:
        return flat
    patch = merge_obligation_patch(flat.get("offer_patch") or {}, required=required, forbidden=forbidden)
    if not isinstance(patch, dict) or not patch:
        # 报价类行动必须有至少一条条款（v2 schema），剔空了就不能硬改成报价。
        return flat
    fixed = copy.deepcopy(flat)
    fixed["offer_patch"] = patch
    try:
        check_flat_schema(fixed, opponent=True)
    except ApiError:
        return flat
    return fixed


def side_talk_ai_term(kind: str, clause_id: str, option: Any) -> dict:
    """构造一项候选义务（票类自动补 ``stance=yes``：契约层只允许这一种承诺）。"""
    term: dict[str, Any] = {
        "kind": kind,
        "clause": clause_id,
        "option": darkline_rules.option_key(option),
    }
    if kind == "vote":
        term["stance"] = "yes"
    return term


def side_talk_candidates(
    rec: SessionRecord,
    engine: RulesEngine,
    actor: str,
    *,
    clauses: list | None = None,
    side_talks: list | None = None,
) -> list[dict]:
    """一个 AI 席位的主动发起候选，按桥接价值降序（确定性，不掷骰）。

    候选 =（我欠一条行动义务, 对方欠一条行动义务）。取值一律用
    ``offline_opponent.bridge_option`` 的桥接值（与离线报价同一份推导），所以
    「AI 在桌面上报什么」与「AI 在场下承诺什么」不会互相打脸。

    价值口径 ``gain(对方欠我的) + gain(我欠对方的)``：两项都锚在条款现状上，
    ``side_talk_term_gain``（W11 定死三类币种的正负号）给出「这项对我值多少」——
    对方欠我的那一项是收益，我欠对方的那一项是代价，一张单的净价值就是两项之和。
    要求收益为正（不为零和交易买单），且净价值为正。

    硬性过滤（宁可不发，也不发一张会踩红线或自相矛盾的单）：
    - 任一项义务的取值踩本方 / 对方硬红线 → 丢弃；
    - 目标条款已冻结 / 已表决 / 已锁定 → 丢弃；
    - 我或对方在目标条款上已有未结义务 → 丢弃。
    """
    scenario = engine.scenario
    states = rec.clauses if clauses is None else clauses
    actors = session_actors(rec)
    others = [party for party in actors if party != actor]
    open_ids: list[str] = []
    for state in states or []:
        if not isinstance(state, dict):
            continue
        clause_id = state.get("clause_id")
        if isinstance(clause_id, str) and clause_id and not side_talk_target_closed(state):
            if clause_id not in open_ids:
                open_ids.append(clause_id)
    if not open_ids or not others:
        return []
    pending = side_talk_pending_clauses(rec.side_talks if side_talks is None else side_talks)
    actor_order = {party: index for index, party in enumerate(actors)}
    clause_order = {clause_id: index for index, clause_id in enumerate(open_ids)}
    shape_order = {shape: index for index, shape in enumerate(AI_SIDE_TALK_SHAPES)}
    out: list[dict] = []
    for other in others:
        pair = [actor, other]
        # 同一对席位的桥接取值与「对我值多少」在一张单里要用很多次，先算一遍。
        bridge: dict[str, tuple[dict, str, float]] = {}
        for clause_id in open_ids:
            clause = clause_by_id(scenario, clause_id)
            if clause is None:
                continue
            option = offline_opponent.bridge_option(clause, pair)
            if option is None:
                continue
            try:
                key = darkline_rules.option_key(option)
            except darkline_contract.ContractError:
                continue
            gain = side_talk_term_gain(
                scenario, {"kind": "propose", "clause": clause_id, "option": key}, actor
            )
            bridge[clause_id] = (clause, key, gain)
        for my_clause, (my_clause_def, my_option, my_gain) in bridge.items():
            for their_clause, (their_clause_def, their_option, their_gain) in bridge.items():
                if my_clause == their_clause and len(bridge) > 1:
                    continue
                if their_gain <= 1e-9:
                    continue
                if my_clause in pending.get(actor, set()):
                    continue
                if their_clause in pending.get(other, set()):
                    continue
                try:
                    if is_redline_violation(
                        my_clause_def, _clause_option_value(my_clause_def, my_option), actor
                    ):
                        continue
                    if is_redline_violation(
                        their_clause_def, _clause_option_value(their_clause_def, their_option), other
                    ):
                        continue
                except Exception:
                    continue
                for my_kind, their_kind in AI_SIDE_TALK_SHAPES:
                    value = their_gain + my_gain
                    if value <= 1e-9:
                        continue
                    if (
                        my_kind == their_kind
                        and my_clause == their_clause
                        and my_option == their_option
                    ):
                        # 双方欠的是同一件事：这张单没有交换，判定也只会同生同死。
                        continue
                    out.append(
                        {
                            "counterparty": other,
                            "value": round(value, 6),
                            "my_clause": my_clause,
                            "their_clause": their_clause,
                            "shape": (my_kind, their_kind),
                            "terms": {
                                "proposer_owes": side_talk_ai_term(my_kind, my_clause, my_option),
                                "counterparty_owes": side_talk_ai_term(
                                    their_kind, their_clause, their_option
                                ),
                            },
                        }
                    )
    out.sort(
        key=lambda item: (
            -item["value"],
            actor_order.get(item["counterparty"], 0),
            clause_order.get(item["my_clause"], 0),
            clause_order.get(item["their_clause"], 0),
            shape_order.get(item["shape"], 0),
        )
    )
    return out


def ai_side_talk_limit(
    side_talks: list, *, proposer: str, counterparty: str, terms: Any, global_round: int
) -> str:
    """AI 发起的额外限额：返回命中的理由（空串 = 全通过）。

    先过 W8 的四条额度（与玩家同额，``seat_round`` 也是每席每全局轮 1 次），
    再过 W1 契约给 AI 的两个软上限：每局合计 8 条、同一对席位 2 条。
    理由词表只在内部用（AI 被额度挡住不报错，只是这一轮不发）。
    """
    violation = side_talk_limit_violation(
        side_talks,
        proposer=proposer,
        counterparty=counterparty,
        terms=terms,
        global_round=global_round,
    )
    if violation is not None:
        return violation[0]
    ai_slips = [
        item
        for item in side_talks
        if isinstance(item, dict) and item.get("initiated_by") == "ai"
    ]
    if len(ai_slips) >= darkline_contract.AI_INITIATED_SOFT_CAP:
        return "ai_session_cap"
    pair = frozenset({proposer, counterparty})
    if (
        sum(1 for item in ai_slips if side_talk_pair(item) == pair)
        >= darkline_contract.AI_INITIATED_PER_PAIR_CAP
    ):
        return "ai_pair_cap"
    return ""


def ai_side_talk_answer(
    rec: SessionRecord,
    engine: RulesEngine,
    actor: str,
    side_talks: list | None = None,
) -> list[dict]:
    """一个 AI 席位在轮到自己时，把「等它回应」的交易单逐张处置（PRD §5.4）。

    三步判定在 ``ai_side_talk_reply``（W11 交付），这里只做落账，并把两条「判定
    给不出动作」的边界补成确定性的拒绝：

    - **3 手已满**：还价不再合法（第 3 手后只能接受或拒绝）→ 拒绝。「还想再要」
      的语义就是拒绝当前条款，而不是把单子挂到谈崩。
    - **目标条款已关闭**：接受会被 W8 的 ``SLIP_TARGET_CLOSED`` 拒（PRD §3.3
      末条「已经失效的交易不能接受，只能拒绝或自动谈崩」）→ 拒绝。

    幂等：已接受 / 已拒绝 / 谈崩的单不在 ``OPEN_STATUSES`` 里，再扫一遍不改任何
    东西；同一席位同一轮最多被调用一次（它在自己的回合里）。
    """
    ledger = copy.deepcopy(rec.side_talks if side_talks is None else side_talks)
    if not isinstance(ledger, list) or not ledger:
        return ledger
    positions = {
        item.get("id"): index for index, item in enumerate(ledger) if isinstance(item, dict)
    }
    global_round = int(engine.state.round)
    for slip in copy.deepcopy(ledger):
        if not isinstance(slip, dict) or "status" not in slip:
            continue
        if slip.get("status") not in darkline_contract.OPEN_STATUSES:
            continue
        slip_id = slip.get("id")
        if slip_id not in positions:
            continue
        if side_talk_answer_seat(slip) != actor:
            continue
        try:
            reply = ai_side_talk_reply(
                engine.scenario,
                slip,
                actor,
                relationships=rec.relationships,
                global_round=global_round,
            )
        except ApiError:
            continue
        action = reply.get("action")
        terms = reply.get("terms")
        if action == "counter":
            try:
                if not darkline_contract.can_counter(int(slip.get("hands") or 1)):
                    action, terms = "reject", None
            except (TypeError, ValueError, darkline_contract.ContractError):
                action, terms = "reject", None
        if action == "accept" and side_talk_closed_targets(rec.clauses, slip.get("terms")):
            action, terms = "reject", None
        if action not in ("counter", "accept", "reject"):
            continue
        try:
            ledger[positions[slip_id]] = apply_side_talk_action(
                slip,
                action=action,
                party=actor,
                terms=terms,
                global_round=global_round,
                scenario=engine.scenario,
            )
        except ApiError:
            # 判定给的动作过不了 W7 / W8（例如还价条件不再合法）：这一张保持原样，
            # 由 W9 的 3 手 / 开票 / 终局兜底收尾——不在这里造第二个收尾口径。
            continue
    return ledger


def ai_side_talk_round(
    rec: SessionRecord,
    engine: RulesEngine,
    clauses: list | None = None,
    side_talks: list | None = None,
) -> list[dict]:
    """回合边界：AI 席位按桥接价值排序主动发起场下交易。

    触发点是「新一个全局轮的第一手」（``run_seat_turn`` 里 ``first_of_round``）：
    那一刻上一轮已全员出完，本轮的条款与额度都还干净，AI 的场下动作与玩家在回合
    边界的判断处在同一时点。第一轮不触发——开局先让玩家看到桌面，别一进来就被
    密使卡片埋掉。

    排序与「取前 N」：先取每席自己的最优候选，再按桥接价值降序逐张尝试，每轮最多
    ``AI_INITIATED_PER_ROUND_CAP`` 张（同轮 5 个 AI 席位都会算出候选，只取价值最高的
    两张，其余留到下一轮）。每张都过 W8 四条额度 + W1 的 AI 软上限 + 目标有效性；
    被额度挡下不报错——AI 这轮不发而已，不能把一手公开行动搞失败。
    """
    ledger = copy.deepcopy(rec.side_talks if side_talks is None else side_talks)
    if not isinstance(ledger, list):
        return []
    if not ai_side_talk_enabled():
        return ledger
    if not darkline_contract.side_talk_enabled(len(session_actors(rec)), rec.play_mode):
        return ledger
    if engine_terminal(engine):
        return ledger
    global_round = int(engine.state.round)
    if global_round <= 1:
        # 第一轮不触发：开局先让玩家看到桌面与各方立场，别一进来就被密使卡片埋掉。
        return ledger
    states = rec.clauses if clauses is None else clauses
    used_this_round = sum(
        1
        for item in ledger
        if isinstance(item, dict)
        and item.get("initiated_by") == "ai"
        and item.get("global_round_created") == global_round
    )
    budget = max(0, AI_INITIATED_PER_ROUND_CAP - used_this_round)
    if not budget:
        return ledger
    ready: list[tuple[float, int, dict, str]] = []
    for order, seat in enumerate(auto_acting_seats(rec)):
        mine = [
            item
            for item in ledger
            if isinstance(item, dict)
            and item.get("initiated_by") == "ai"
            and item.get("proposer") == seat
            and item.get("global_round_created") == global_round
        ]
        if mine:
            # 每席每全局轮 1 次（与玩家同额，W8 的 seat_round 口径）。
            continue
        candidates = side_talk_candidates(rec, engine, seat, clauses=states, side_talks=ledger)
        if not candidates:
            continue
        ready.append((candidates[0]["value"], -order, candidates[0], seat))
    ready.sort(key=lambda item: (item[0], item[1]), reverse=True)
    for _value, _order, candidate, seat in ready:
        if budget <= 0:
            break
        terms = candidate["terms"]
        if ai_side_talk_limit(
            ledger,
            proposer=seat,
            counterparty=candidate["counterparty"],
            terms=terms,
            global_round=global_round,
        ):
            continue
        try:
            checked = side_talk_terms(terms, engine.scenario)
        except ApiError:
            continue
        if side_talk_closed_targets(states, checked):
            continue
        try:
            ledger = ledger + [
                new_side_talk_slip(
                    rec,
                    slip_id=next_side_talk_id(ledger),
                    proposer=seat,
                    counterparty=candidate["counterparty"],
                    terms=checked,
                    global_round=global_round,
                )
            ]
        except (ApiError, darkline_contract.ContractError):
            # 造单失败（条款在这几微秒内关了 / 选项规范化失败）就跳过这一张：
            # AI 的场下动作永远不能把一手公开行动搞失败。
            continue
        budget -= 1
    return ledger


# ---------------------------------------------------------------------------
# 阶段十二（W17）：``darkline_used`` → E01，以及「没谈完就终局」的协议回填
#
# W16 之前，暗线在结局链路上完全不存在：朝美接受过交易也只是一个账本事实，
# 案例结局表 E01「朝美密约」写的 ``flags: ['darkline_used']`` 没有写入方。本节只做
# **接线**，不改判定、不改可见性：
#   · ``darkline_used`` 只看一件事——**朝美双方**接受过一张交易单（``accepted``
#     及之后）。提案 / 还价 / 拒绝 / 谈崩都不算，其他席位组合一律不算。
#   · flag 由账本现推（:func:`side_talk_used_flags`），落库、恢复、fork 都读同一
#     份账本，因此没有第二条写入路径，也不会出现「内存里有、存档里没有」。
#   · 违约不撤销 flag：它表示「用过暗线」，不表示「守约」（PRD §9.2 待拍板项 2）。
#   · flag 不是结局开关：E01 仍要同时满足 terminal=WALK_AWAY + I1∈{O3,O4} +
#     signatories_min=2；只写 flag 打不出 E01（见 ``test_darkline_offline``）。
#
# 另一半是 :func:`compose_terminal_agreement`：退场 / 轮次耗尽 / 僵局会在条款
# 没谈完时结束会话，而结局表里「退场 + 条款组合」的条件读 ``state.agreement``。
# 已锁定条款不会回滚，把它们的文本补进协议，结局与复盘看到的才是本局实际达成
# 的那一部分，而不是「什么都没签」。
# ---------------------------------------------------------------------------
#: 朝美接受场下交易后写进会话 ``flags`` 的标记（案例结局表的 E01 条件用）。
DARKLINE_USED_FLAG = "darkline_used"
#: 触发 ``darkline_used`` 的席位组合：只有朝美（PRD §11.1 第 13 条）。
DARKLINE_PARTIES: tuple[str, ...] = ("cn", "us")


def side_talk_darkline_used(slip: Any) -> bool:
    """这张单谈成时是否该记 ``darkline_used``：只看「朝美 + 已接受」两件事。

    ``settled`` / ``partially_settled`` 都算「谈成过」——义务结算完、甚至一方违约，
    都不改变「用过暗线」这个事实；``rejected`` / ``expired`` / 还在谈的单不算。
    """
    if not isinstance(slip, dict):
        return False
    if slip.get("status") not in SIDE_TALK_ACCEPTED_STATUSES:
        return False
    return set(darkline_contract.slip_participants(slip)) == set(DARKLINE_PARTIES)


def side_talk_used_flags(flags: Any, side_talks: Any) -> list[str]:
    """会话 flag + 账本 → 应落库的 flag 列表（幂等、只增不减）。

    调用点有四处，读的都是同一份账本：``encode_session_document``（落库）、
    ``finalize_ending``（求结局）与两条写路径提交时（``/side_talk``、逐席回合）。
    所以「哪一手里接受的」不影响 flag 什么时候出现——它跟着账本走。
    """
    out = list(dict.fromkeys(flags or []))
    if DARKLINE_USED_FLAG in out:
        return out
    if any(side_talk_darkline_used(slip) for slip in side_talks or []):
        out.append(DARKLINE_USED_FLAG)
    return out


def compose_terminal_agreement(engine: RulesEngine, clauses: list | None) -> dict | None:
    """终局早于「全部条款谈完」时，用已锁定条款补一份协议（W17）。

    只在 ``state.agreement is None`` 时调用：legacy ``accept`` 已经封印过一份协议，
    那是本局真值，不能被「已锁定条款」盖掉（否则走 accept 收口的旧结局会变）。
    没有一条已锁定条款、或锁定条款都没有可采纳文本时什么都不做——空协议会让
    结局表把「什么都没谈成」读成「有一份协议」。
    """
    states = list(clauses or [])
    if engine.state.agreement is not None:
        return None
    if not any(isinstance(state, dict) and state.get("locked") is True for state in states):
        return None
    try:
        protocol = clause_flow.final_protocol(states, engine.scenario, settled_only=True)
    except darkline_contract.ContractError:
        return None
    if not protocol or not protocol.get("clauses"):
        return None
    engine.state.agreement = Offer(
        action_id="clause-terminal-protocol",
        actor=FINAL_PROTOCOL_ACTOR,
        version=int(engine.state.current_version or 0),
        clauses=copy.deepcopy(protocol["clauses"]),
        created_round=int(engine.state.round),
        kind="agreement",
        conditions=[],
    )
    return protocol


def scenario_meta_for(rec: SessionRecord, engine: RulesEngine, viewer: str | None = None) -> dict:
    """把引擎场景投影成谈判页要的元数据。

    只取公开字段。participant.private（底线、优先序、BATNA 说明）一律不出去——
    那是私牌，泄露了后端就没法玩了。
    """
    scenario = engine.scenario if isinstance(engine.scenario, dict) else {}
    viewer_actor = resolve_viewer(rec, viewer)
    actors = session_actors(rec)
    parties: list[dict] = []
    for index, party in enumerate(scenario.get("parties") or []):
        if not isinstance(party, dict):
            continue
        party_id = party.get("id") or f"P{index + 1}"
        # 案例场景的 party.id 就是 party_id（六方即 cn/us/kp/...）；B 的旧场景
        # 常用 P1/P2，此时按场景顺序映射到会话 actors。不能再用「role_label
        # 是对方 → rec.opponent_actor」的两方推导，否则六方会把五席并成一人。
        if str(party_id) in actors:
            actor = str(party_id)
        elif index < len(actors):
            actor = actors[index]
        else:
            actor = actors[-1] if actors else rec.my_actor
        role = party.get("role") if isinstance(party.get("role"), str) else ""
        parties.append({
            "id": str(party_id),
            "name": str(party.get("name") or party_id),
            "role": role,
            "public_position": (
                party.get("public_position")
                if isinstance(party.get("public_position"), str)
                else ""
            ),
            "actor": actor,
        })
    if not parties:
        parties = [
            {"id": "P1", "name": rec.my_actor, "role": "我方", "public_position": "", "actor": rec.my_actor},
            {"id": "P2", "name": rec.opponent_actor, "role": "对方", "public_position": "", "actor": rec.opponent_actor},
        ]
    # role 永远是 viewer 相对身份，不能因切换视角把原我方继续标成「我方」。
    for party in parties:
        party["role"] = "我方" if party["actor"] == viewer_actor else "对方"
    my_party = next((p["id"] for p in parties if p["actor"] == viewer_actor), parties[0]["id"])
    opponent_party = next(
        (p["id"] for p in parties if p["actor"] != viewer_actor),
        parties[-1]["id"],
    )
    try:
        max_rounds = int(scenario.get("max_rounds") or 12)
    except (TypeError, ValueError):
        max_rounds = 12
    return {
        "id": str(scenario.get("scenario_id") or rec.scenario_id),
        "title": str(scenario.get("title") or rec.scenario_id),
        "background": scenario.get("background") if isinstance(scenario.get("background"), str) else "",
        "max_rounds": max_rounds,
        "parties": parties,
        "my_party": my_party,
        "opponent_party": opponent_party,
        "clause_roles": {
            str(role): str(name)
            for role, name in (scenario.get("clause_roles") or {}).items()
            if isinstance(role, str) and isinstance(name, str)
        },
        "redlines": my_redlines(viewer_actor, scenario),
    }


def my_redlines(actor: str, scenario: dict) -> list[dict]:
    """把我方硬红线翻成人话。

    数值条款看 positions[actor] 的 redline / redline_direction；
    枚举条款看 redlines[actor]（里面列的是「禁止取值」）。软红线不列——
    软红线是倾向，不是底线，混在一起反而让人不敢谈。
    """
    out: list[dict] = []
    for clause in scenario.get("clauses") or []:
        if not isinstance(clause, dict):
            continue
        name = clause.get("name")
        if not isinstance(name, str) or not name:
            continue
        unit = clause.get("unit") if isinstance(clause.get("unit"), str) else ""
        suffix = f" {unit}" if unit else ""
        if clause.get("type") == "numeric":
            position = (clause.get("positions") or {}).get(actor) or {}
            redline = position.get("redline") if isinstance(position, dict) else None
            if not _is_number(redline):
                continue
            direction = position.get("redline_direction")
            if direction == "above_is_violation":
                out.append({"clause": name, "text": f"不得高于 {_clean_number(redline)}{suffix}"})
            else:
                out.append({"clause": name, "text": f"不得低于 {_clean_number(redline)}{suffix}"})
            continue
        banned = [item for item in ((clause.get("redlines") or {}).get(actor) or []) if isinstance(item, str)]
        labels = {
            option.get("id"): option.get("label")
            for option in clause.get("options") or []
            if isinstance(option, dict) and isinstance(option.get("id"), str)
        }
        for option in banned:
            label = labels.get(option) or option
            out.append({"clause": name, "text": f"不接受「{label}」"})
    return out


def indices_view(engine: RulesEngine) -> dict[str, dict[str, int | float]]:
    """三项指数投影（双方都出），只做数值清洗，不重算任何口径。"""
    raw = getattr(engine.state, "indices", None)
    if not isinstance(raw, dict):
        raw = getattr(engine.state, "init_indices", None)
    result: dict[str, dict[str, int | float]] = {}
    if not isinstance(raw, dict):
        return result
    for actor, values in raw.items():
        if not isinstance(actor, str) or not isinstance(values, dict):
            continue
        cleaned = {
            key: _clean_number(value)
            for key, value in values.items()
            if isinstance(key, str) and _is_number(value)
        }
        if cleaned:
            result[actor] = cleaned
    return result


# ---------------------------------------------------------------------------
# 12/11 阶段七（W3）：条款状态机 · 冻结与开票
# ---------------------------------------------------------------------------
def apply_clause_limits(scenario: dict, clause_count: int) -> dict:
    """逐条款模式：把「Σ 条款轮次」写成引擎整局上限的依据。

    不改 ``scenario["max_rounds"]``（案例包与前端仍按原值展示），只在场景上
    加一个 ``clause_rounds_total``；引擎 ``max_rounds_for`` 见到它才把上限放宽到
    「总轮次 + 1」。没有该键的旧场景（含 C 引擎自己的用例）行为一字不变。
    """
    scenario["clause_rounds_total"] = clause_flow.total_rounds(clause_count)
    return scenario


def reject_if_clause_frozen(rec: SessionRecord, phase: str | None = None) -> None:
    """冻结期禁行动：第 5 轮末冻结后到表决结算前，/action 一律明确拒绝。

    对外错误码仍是六码里的 ``ROUND_LOCKED``（不发明第七码），用
    ``engine_error=CLAUSE_FROZEN`` 区分「冻结」与「已终局 / 不是你的回合」。
    ``final_review`` / ``signing`` 也在此列：那时只剩签署门可走，按同一口径
    拒绝行动（提示语不同，``engine_error`` 不变，前端不必认新码）。
    """
    current = rec.clause_phase if phase is None else phase
    if not clause_flow.actions_blocked(current):
        return
    detail = (
        FINAL_REVIEW_BLOCKED_DETAIL
        if current in clause_flow.SIGNING_PHASES
        else CLAUSE_FROZEN_DETAIL
    )
    raise ApiError(
        409,
        "ROUND_LOCKED",
        detail,
        extra={"engine_error": "CLAUSE_FROZEN"},
    )


MOTION_SUPPORT_NOTE = (
    "结束动议按 2/3 席位支持才算通过；支持 = 该席位最新正式报价已等于当前桌面文本。"
)


def _clause_name_at(rec: SessionRecord, engine: RulesEngine) -> str | None:
    names = clause_flow.clause_names(engine.scenario)
    index = rec.current_clause_index
    if 0 <= index < len(names):
        return names[index]
    return None


def _latest_position(engine: RulesEngine, actor: str, clause_name: str) -> Any:
    """该席位最近一次正式报价里对当前条款的取值；没有报过返回 ``_MISSING``。"""
    for offer in reversed(engine.state.offers):
        if offer.actor != actor:
            continue
        entry = offer.clauses.get(clause_name)
        if isinstance(entry, dict) and entry.get("option") is not None:
            return entry["option"]
        return _MISSING
    return _MISSING


def _table_value(engine: RulesEngine, clause_name: str) -> Any:
    plan = engine_effective_plan(engine.state, engine.scenario)
    entry = plan.get(clause_name)
    value = entry.get("option") if isinstance(entry, dict) else entry
    return _MISSING if value is None else value


def clause_converged(engine: RulesEngine, actors: list[str], clause_name: str) -> bool:
    """全员都正式表过态，且当前条款取值完全一致。"""
    values = [_latest_position(engine, actor, clause_name) for actor in actors]
    if any(value is _MISSING for value in values):
        return False
    first = values[0]
    return all(value == first for value in values[1:])


def motion_tally(
    rec: SessionRecord, engine: RulesEngine, actors: list[str], clause_name: str
) -> dict:
    """当前轮结束动议的支持票（发起人自己算一票，其余看是否已站在桌面文本上）。"""
    motion = rec.clause_motion
    threshold = (2 * len(actors) + 2) // 3
    support: list[str] = []
    if isinstance(motion, dict) and motion.get("clause_index") == rec.current_clause_index:
        proposer = motion.get("by")
        table = _table_value(engine, clause_name)
        for actor in actors:
            if actor == proposer:
                support.append(actor)
                continue
            value = _latest_position(engine, actor, clause_name)
            if table is not _MISSING and value is not _MISSING and value == table:
                support.append(actor)
    return {
        "by": (motion or {}).get("by") if isinstance(motion, dict) else None,
        "support": support,
        "support_count": len(support),
        "threshold": threshold,
        "passed": bool(motion) and len(support) >= threshold,
    }


def clause_close_decision(
    rec: SessionRecord, engine: RulesEngine, actors: list[str]
) -> str | None:
    """本轮结束后当前条款是否该结束；返回 ``converged`` / ``motion`` / ``cap`` / ``None``。

    调用方必须先确认「本轮全员行动已完成」。上限只强制进入表决，不结束整局。
    """
    clause_name = _clause_name_at(rec, engine)
    if clause_name is None:
        return None
    converged = clause_converged(engine, actors, clause_name)
    tally = motion_tally(rec, engine, actors, clause_name)
    return clause_flow.close_reason(
        rec.clause_round, converged=converged, motion_passed=tally["passed"]
    )


def _current_clause_draft(
    rec: SessionRecord, engine: RulesEngine
) -> tuple[int, Any, int]:
    """要写进条款的 (序号, 桌面文本, 提案版本)。

    桌面文本取引擎的当前全局方案（``effective_plan``），提案版本取最近一次
    正式报价版本——与 ``/state.clause`` 的实时草稿同一口径，冻结只是把这一刻
    的值钉死。
    """
    index = max(0, min(rec.current_clause_index, max(0, len(rec.clauses) - 1)))
    names = clause_flow.clause_names(engine.scenario)
    plan = engine_effective_plan(engine.state, engine.scenario)
    versions = clause_flow.proposal_versions(
        engine.scenario, [offer.to_dict() for offer in engine.state.offers]
    )
    clause_id = rec.clauses[index]["clause_id"] if rec.clauses else ""
    option = None
    if index < len(names):
        entry = plan.get(names[index])
        option = entry.get("option") if isinstance(entry, dict) else entry
    return index, option, int(versions.get(clause_id, 0))


def freeze_current_clause(
    rec: SessionRecord, engine: RulesEngine, reason: str
) -> tuple[list[dict], str, list[dict]]:
    """本轮结束时冻结当前条款并开启唯一表决；返回（条款状态，条款阶段，事件）。

    结束原因由 :func:`clause_close_decision` 给出（``converged`` / ``motion`` /
    ``cap``）。事件按 §5 形状产出，调用方必须把它们追加到
    ``engine.state.public_events``：存档 / 快照 / fork 因此天然带上事件源，
    阶段九的判定器与阶段十的投影都从同一份事件读。
    """
    if engine.state.status != "active" or not rec.clauses:
        return rec.clauses, rec.clause_phase, []
    index, draft, version = _current_clause_draft(rec, engine)
    states, events = clause_flow.freeze_and_open(
        rec.clauses,
        engine.scenario,
        index,
        draft_value=draft,
        proposal_version=version,
        global_round=int(engine.state.round),
        clause_round=rec.clause_round,
        reason=reason,
    )
    return states, "voting", events


def project_engine_state(
    rec: SessionRecord,
    engine: RulesEngine,
    runtime: RuntimeMetadata,
    hands_used: int | None = None,
    viewer: str | None = None,
    clauses: list | None = None,
    clause_phase: str | None = None,
    clause_round: int | None = None,
    current_clause_index: int | None = None,
    side_talks: list | None = None,
    relationships: dict | None = None,
    relationship_changes: list | None = None,
) -> dict:
    viewer_actor = resolve_viewer(rec, viewer)
    actors = session_actors(rec)
    # 逐手事务里 candidate 的条款状态还没提交回 rec，可由调用方显式传入，
    # 保证「响应里的条款状态」与「刚要落库的条款状态」是同一份。
    clause_states = rec.clauses if clauses is None else clauses
    clause_stage = rec.clause_phase if clause_phase is None else clause_phase
    clause_no = rec.clause_round if clause_round is None else clause_round
    clause_at = (
        rec.current_clause_index
        if current_clause_index is None
        else current_clause_index
    )
    clause_no = max(1, min(int(clause_no), clause_flow.MAX_ROUNDS_PER_CLAUSE))
    if clause_states:
        clause_at = max(0, min(int(clause_at), len(clause_states) - 1))
    else:
        clause_at = 0
    opponent_actor = next(
        (actor for actor in actors if actor != viewer_actor),
        viewer_actor,
    )
    multipart = is_multipart(rec)
    public = engine.public_state(viewer_actor)
    history = action_history_view(
        public,
        runtime,
        rec.my_actor,
        actors=actors,
        relationships=relationships if relationships is not None else rec.relationships,
    )
    # 同一次遍历里得到 version：已提交行动数，不另建计数器、不落库。
    version = len(history)
    # 12/12：双时间轴。global_round 就是引擎的整局轮次（一轮 = 全体有效席位
    # 各行动一次）；clause_round / current_clause_index 由会话记录显式持有
    # （5 轮只是上限，条款可提前结束，不能再整除推）。
    global_round = int(public["round"])
    clause_stage_view = clause_flow.phase_for(public["status"], clause_stage)
    offers_by_party = {
        actor: latest_offer(public, actor) for actor in actors
    }
    my_offer = offers_by_party.get(viewer_actor) or {"version": 0, "offers": {}}
    opponent_offer = offers_by_party.get(opponent_actor) or {"version": 0, "offers": {}}
    clauses = project_clause_defs(engine.scenario, my_offer["offers"])
    budget = scenario_budget(engine.scenario)
    open_issues = copy.deepcopy(public["open_issues"])
    registry = negotiation_rules.load_registry()
    card_specs = {card["id"]: card for card in registry.get("cards", [])}
    available_cards = negotiation_rules.available_cards(
        viewer_actor, engine.state, registry, scenario=engine.scenario
    )
    for card in available_cards:
        spec = card_specs.get(card["id"]) or {}
        payload_spec = spec.get("payload") or {}
        role = payload_spec.get("clause_role")
        card["target_clause"] = role_clause(engine.scenario, role) if role else None
        # 阶段四行动区契约：卡牌能出哪些 action_type、载荷字段怎么填，全部以注册表为准。
        card["action_types"] = list(spec.get("action_types") or [])
        card["mode"] = spec.get("mode") or "none"
        if payload_spec:
            card["payload"] = {
                "kind": payload_spec.get("kind") or "",
                "required": list(payload_spec.get("required") or []),
                "optional": list(payload_spec.get("optional") or []),
                "clause_role": payload_spec.get("clause_role"),
            }
    # 教练含我方私牌与候选着法，非默认玩家视角不返回原玩家教练内容。
    # 阶段五：小报价单要指向一张「本回合真能出」的卡，且不踩本人硬红线，
    # 所以先算完可用卡与红线边界，再算教练。
    coach_advice = coach_advice_for(
        rec,
        version,
        public["round"],
        open_issues,
        history,
        my_offer["offers"],
        opponent_offer["offers"],
        clauses,
        available_cards,
        opponent_actor,
        coach_redline_bounds(engine.scenario, viewer_actor),
    ) if viewer_actor == rec.my_actor else None
    pending_hint = negotiation_rules.pending_hint(engine.state, engine.scenario, registry)
    acted = acted_actors(engine)
    used = rec.my_hands_in_round if hands_used is None else hands_used
    if isinstance(used, bool) or not isinstance(used, int):
        used = 0
    if multipart:
        # 多边一桌一文本：每方每轮最多一手，所以本人剩余手数只有 0/1。
        action_points = 1
        action_points_left = 0 if viewer_actor in acted else 1
        if engine.state.status == "ended" or engine.state.phase == "ended":
            action_points_left = 0
    else:
        action_points = budget
        action_points_left = max(0, min(budget, budget - used))
        if viewer_actor != rec.my_actor:
            action_points_left = budget
    scenario_meta = scenario_meta_for(rec, engine, viewer_actor)
    events = neg_events.events_view(
        public.get("public_events"),
        engine.scenario,
        viewer_actor,
        scenario_meta.get("parties"),
    )
    # 12/12（W4）：条款表决的票只有一份真值——当前开着的条款的 ``votes``。
    # 顶层 ``votes``、``seats[].vote``、``vote_tally`` 都只是它的投影：
    # 没有开着的表决就是空票，不再另存一份"整桌票"，否则同一个数字会出现两份。
    ballot_index = clause_flow.voting_index(clause_states)
    ballot_votes = (
        copy.deepcopy(clause_states[ballot_index].get("votes") or {})
        if ballot_index is not None
        else {}
    )
    seats = session_seats(rec)
    if multipart:
        current = current_actor(rec, engine)
        signed_version = int(getattr(engine.state, "current_version", 0) or 0)
        for seat in seats:
            party = seat.get("party_id")
            seat["is_current"] = party == current
            seat["has_acted"] = party in acted
            seat["offer_version"] = int((offers_by_party.get(party) or {}).get("version") or 0)
            seat["signed"] = rec.signatures.get(party) == signed_version
            seat["vote"] = ballot_votes.get(party)
            if party == rec.my_actor:
                seat["ai_status"] = "human"
            elif party in rec.degraded_actors or rec.mode == "offline":
                seat["ai_status"] = "offline"
            else:
                seat["ai_status"] = "online"
    result = {
        "session_id": rec.session_id,
        "round": public["round"],
        "phase": public["phase"],
        "my_offer": my_offer,
        "opponent_offer": opponent_offer,
        "open_issues": open_issues,
        "action_history": history,
        "status": public["status"],
        "mode": rec.mode,
        "clauses": clauses,
        "version": version,
        # 11/17 回签：action_points 恒等于预算（UI 只显示上限，不做递减）。
        # 11/19：真实剩余手数另开 action_points_left，旧字段语义一字不动。
        # 12/10 多边：每方每轮最多一手，两个字段都按 1 口径输出。
        "action_points": action_points,
        "action_points_per_round": action_points,
        "action_points_left": action_points_left,
        "coach_advice": coach_advice,
        "available_cards": available_cards,
        "pending_hint": pending_hint,
        "speaker_score": speaker_score_for(rec, engine, public, history) if viewer_actor == rec.my_actor else None,
        "scenario": scenario_meta,
        "indices": indices_view(engine),
        "events": events,
        "case_id": rec.case_id or rec.scenario_id,
        "actors": actors,
        "viewer": viewer_actor,
        "seats": seats,
        "signatures": copy.deepcopy(rec.signatures),
        "votes": ballot_votes,
        "vote_rule": copy.deepcopy(rec.vote_rule) or {
            "mode": "unanimity", "threshold": 1.0, "veto": [],
        },
        "ending_id": rec.ending_id,
        "side_talks": visible_side_talks(rec, viewer_actor, side_talks),
        # 12/12（W12）：场下关系图。与 viewer 无关，六席拿到的这份逐字节相同；
        # 账本用调用方传进来的那一份，保证「响应里的交易单」与「图上的线」同一真值。
        "side_talk_links": side_talk_links(
            actors,
            rec.side_talks if side_talks is None else side_talks,
            global_round,
        ),
        # 12/17：暗线历史页的全轮次接触记录。与关系图分开——关系图只亮当前轮，
        # 历史页要能回看整局每一轮的「谁和谁」，内容仍然一个字节都不给。
        "side_talk_history": side_talk_history(
            actors, rec.side_talks if side_talks is None else side_talks
        ),
        "ai_mode": rec.ai_mode,
    }
    # 成对信任：双边与多边都输出；SituationPanel 的关系矩阵对两种局都渲染，
    # 双边局此前只缺这几个键（显示「等待服务端成对信任」）。
    # 12/12（W11）：结算会在同一手改这两份，调用方显式传入新值——否则响应里的
    # 交易单显示「已兑现」，关系矩阵却还是结算前的分数。
    result.update(
        relationship_views(
            actors,
            rec.relationships if relationships is None else relationships,
            viewer_actor,
            rec.relationship_changes
            if relationship_changes is None
            else relationship_changes,
        )
    )
    if multipart:
        result.update(
            {
                "offers": offers_by_party,
                "turn": turn_projection(rec, engine, viewer_actor),
                "index_history": index_history_view(public, viewer_actor),
                # 表决统计同样只投影当前开着的表决；没开票时是「0 票 / 门槛照旧」。
                "vote_tally": (
                    ballot_tally(clause_states[ballot_index], actors, rec.vote_rule)
                    if ballot_index is not None
                    else tally_vote({}, actors, rec.vote_rule)
                ),
            }
        )
    # 12/11 阶段七（W2）：逐条款双时间轴与条款状态。三键对所有会话下发，
    # 位置与 PUBLIC_STATE_KEYS 一致；clause 分组是公开信息（一桌一文本）。
    # W3 起：未冻结条款的草稿值取当前桌面文本（引擎报价账本），冻结条款用
    # 自己的文本快照——实时草稿不落库，避免 fork / 恢复时多一份要回滚的状态。
    # 12/12：max_rounds_per_clause 是对外展示的**上限**（5），不是固定长度。
    clause_plan = engine_effective_plan(engine.state, engine.scenario)
    clause_versions = clause_flow.proposal_versions(
        engine.scenario, [offer.to_dict() for offer in engine.state.offers]
    )
    result.update(
        {
            "global_round": global_round,
            "clause_round": clause_no,
            "clause": {
                "negotiation_mode": rec.negotiation_mode,
                "current_clause_index": clause_at,
                "clause_phase": clause_stage_view,
                "max_rounds_per_clause": clause_flow.MAX_ROUNDS_PER_CLAUSE,
                "total": len(clause_states),
                "states": clause_flow.states_view(
                    clause_states, engine.scenario, clause_plan, clause_versions
                ),
                # 12/12（W5）：最终协议的三计数与签署门逐席状态。两者都在
                # 「全部条款锁定」之后才有内容；谈判中分别是 0 与「全员待表态」。
                "summary": clause_summary_view(clause_states),
                "signing": signing_view(rec, engine, clause_states),
            },
        }
    )
    return result


def project_state(rec: SessionRecord, viewer: str | None = None) -> dict:
    with rec.state_lock:
        return project_engine_state(rec, rec.engine, rec.runtime, viewer=viewer)


def lookup_snapshot(rec: SessionRecord, at_version: int, at_action_id: str | None) -> dict | None:
    with rec.state_lock:
        snapshots = copy.deepcopy(rec.snapshots)
        current_version = rec.runtime.action_seq
    if at_version > current_version:
        return None
    target = at_version
    if at_action_id is not None:
        versions = sorted({
            item["version"] for item in snapshots if item["action_id"] == at_action_id
        })
        if not versions:
            return None
        if at_version not in versions:
            raise ApiError(
                400, "INVALID_REQUEST",
                "at_version 与 at_action_id 指向不同快照，二者必须一致或只提供一个。",
            )
        target = at_version
    candidates = [item for item in snapshots if item["version"] <= target]
    if not candidates:
        return None
    return max(candidates, key=lambda item: item["version"])


def fork_session(
    rec: SessionRecord,
    at_version: int | None = None,
    at_action_id: str | None = None,
    idempotency_key: str | None = None,
) -> dict:
    if at_version is None and at_action_id is None:
        raise ApiError(422, "INVALID_REQUEST", "需要提供 at_version 或 at_action_id。")
    if at_version is not None and (
        isinstance(at_version, bool) or not isinstance(at_version, int) or at_version < 0
    ):
        raise ApiError(422, "INVALID_REQUEST", "字段 at_version 必须是大于等于 0 的整数。")
    if at_action_id is not None and (
        not isinstance(at_action_id, str) or not at_action_id.strip()
    ):
        raise ApiError(422, "INVALID_REQUEST", "字段 at_action_id 必须是非空字符串。")
    key = idempotency_key.strip() if isinstance(idempotency_key, str) and idempotency_key.strip() else None
    with FORK_LOCK:
        ledger_key = (rec.session_id, key) if key else None
        if ledger_key is not None and ledger_key in FORK_LEDGER:
            return project_state(get_session(FORK_LEDGER[ledger_key]))
        if at_version is None:
            with rec.state_lock:
                snapshots = copy.deepcopy(rec.snapshots)
            versions = sorted({
                item["version"] for item in snapshots if item["action_id"] == at_action_id
            })
            if not versions:
                raise ApiError(
                    409, "VERSION_CONFLICT", "该版本没有可用快照。",
                    extra={"version": rec.runtime.action_seq},
                )
            at_version = versions[-1]
        snapshot = lookup_snapshot(rec, at_version, at_action_id)
        if snapshot is None:
            current_version = rec.runtime.action_seq
            raise ApiError(
                409, "VERSION_CONFLICT", "该版本没有可用快照。",
                extra={"version": current_version},
            )
        with rec.state_lock:
            messages = tuple(copy.deepcopy(list(rec.runtime.messages)))
            action_meta = tuple(copy.deepcopy(list(rec.runtime.action_meta)))
            offline_cursor = rec.runtime.offline_cursor
            scenario = copy.deepcopy(rec.engine.scenario)
        messages_len = snapshot["messages_len"]
        action_seq = snapshot["action_seq"]
        if messages_len > len(messages) or action_seq > len(action_meta):
            raise ApiError(
                409, "VERSION_CONFLICT", "该版本没有可用快照。",
                extra={"version": rec.runtime.action_seq},
            )
        try:
            child_scenario = apply_overrides(scenario)
        except ValueError:
            raise internal_api_error()
        with SESSIONS_LOCK:
            new_id = str(uuid.uuid4())
            while new_id in SESSIONS:
                new_id = str(uuid.uuid4())
        archive = copy.deepcopy(snapshot["engine_state"])
        archive["session_id"] = new_id
        try:
            engine = restore_engine_from_archive(child_scenario, new_id, archive)
        except ApiError:
            raise ApiError(
                409, "VERSION_CONFLICT", "该版本没有可用快照。",
                extra={"version": rec.runtime.action_seq},
            )
        child_meta = action_meta[:action_seq]
        if rec.mode == "offline":
            child_cursor = sum(1 for _, origin, _ in child_meta if origin == "opponent_ai")
        else:
            child_cursor = offline_cursor
        child_runtime = RuntimeMetadata(
            messages=messages[:messages_len],
            offline_cursor=child_cursor,
            action_seq=action_seq,
            action_meta=child_meta,
        )
        fact_status, fact_terminal, facts_valid = engine_record_facts(engine)
        if not facts_valid:
            raise internal_api_error()
        if fact_status == "ended":
            auto_status: AutoStatus = "done"
            terminal_type = fact_terminal
        else:
            auto_status = "paused"
            terminal_type = None
        public = engine.public_state("")
        hands_used = sum(
            1 for event in public["public_events"]
            if event.get("type") == "action"
            and event.get("actor") == rec.my_actor
            and event.get("round") == public["round"]
        )
        # 12/11 阶段七（W3）：条款状态必须跟着快照回退。父会话可能已经冻结了
        # 某一条款，而子会话回溯到的版本还没冻结——按子会话引擎里的公开事件
        # 重放条款状态与计数器，而不是拷贝父会话的当前值。事件自相矛盾
        # （重复开票、未开票就结算、ballot_id 对不上）时宁可拒绝这次 fork。
        try:
            (
                child_clauses,
                child_clause_phase,
                child_clause_index,
                child_clause_round,
            ) = clause_flow.rebuild(
                engine.scenario,
                engine.state.public_events,
                global_round=int(engine.state.round),
            )
        except darkline_contract.ContractError:
            raise ApiError(
                409, "VERSION_CONFLICT", "该版本没有可用快照。",
                extra={"version": rec.runtime.action_seq},
            )
        if fact_status == "ended":
            child_clause_phase = "terminal"
        # 结束动议只在「同一条款、同一全局轮、且是在这个快照之后提出」时带过去；
        # 它不进引擎快照，所以必须用提出时的行动版本和子会话版本比较。
        child_motion = None
        motion = rec.clause_motion
        if (
            isinstance(motion, dict)
            and motion.get("clause_index") == child_clause_index
            and motion.get("global_round") == int(engine.state.round)
            and motion.get("by") in session_actors(rec)
            and int(motion.get("version") or 0) <= int(action_seq)
        ):
            child_motion = copy.deepcopy(motion)
        child = SessionRecord(
            session_id=new_id,
            scenario_id=rec.scenario_id,
            my_actor=rec.my_actor,
            opponent_actor=rec.opponent_actor,
            mode=rec.mode,
            system_prompt=rec.system_prompt,
            initial_indexes=copy.deepcopy(rec.initial_indexes),
            model_options=SimpleNamespace(
                no_json_mode=rec.model_options.no_json_mode,
                temperature=rec.model_options.temperature,
            ),
            mutation_lock=threading.Lock(),
            state_lock=threading.Lock(),
            engine=engine,
            runtime=child_runtime,
            idempotency_ledger={},
            auto_status=auto_status,
            auto_terminal_type=terminal_type,
            auto_last_error=None,
            my_hands_in_round=hands_used,
            case_id=rec.case_id,
            actors=session_actors(rec),
            viewer=rec.my_actor,
            seats=session_seats(rec),
            signatures=copy.deepcopy(rec.signatures),
            votes=copy.deepcopy(rec.votes),
            vote_rule=copy.deepcopy(rec.vote_rule),
            ending_id=rec.ending_id,
            side_talks=copy.deepcopy(rec.side_talks),
            relationships=copy.deepcopy(rec.relationships),
            relationship_changes=copy.deepcopy(rec.relationship_changes),
            ai_mode=rec.ai_mode,
            play_mode=rec.play_mode,
            degraded_actors=copy.deepcopy(rec.degraded_actors),
            flags=copy.deepcopy(rec.flags),
            # 12/11 阶段七（W3）：条款状态由子会话的公开事件重放得到（见上），
            # 已冻结 / 已开票的条款不会跟着父会话「回到」未冻结状态。
            negotiation_mode=rec.negotiation_mode,
            clauses=child_clauses,
            clause_phase=child_clause_phase,
            clause_round=child_clause_round,
            current_clause_index=child_clause_index,
            clause_motion=child_motion,
            # 拒签记录与签署表同源：fork 回更早版本时两支各自独立，不做跨支同步。
            sign_refusals=copy.deepcopy(rec.sign_refusals),
        )
        try:
            persist_session(
                child,
                engine,
                child_runtime,
                {},
                auto_status,
                terminal_type,
                None,
                hands_used,
            )
        except session_store.SessionStoreCommitUnknown:
            raise internal_api_error()
        except Exception:
            raise internal_api_error()
        with SESSIONS_LOCK:
            SESSIONS[new_id] = child
        if ledger_key is not None:
            FORK_LEDGER[ledger_key] = new_id
        return project_state(child)


def _compare_side(rec: SessionRecord) -> dict:
    with rec.state_lock:
        engine = rec.engine
        public = engine.public_state(rec.my_actor)
        fact_status, fact_terminal, facts_valid = engine_record_facts(engine)
        terminal_type = (
            fact_terminal if facts_valid and fact_status == "ended" else None
        )
        evaluation = apply_learning_performance(
            rec, engine, engine.evaluate(rec.my_actor)
        )
        plan = engine_effective_plan(engine.state, engine.scenario)
        actions = [
            copy.deepcopy(event) for event in public["public_events"]
            if event.get("type") == "action"
        ]
        scenario = copy.deepcopy(engine.scenario)
    return {
        "view": {
            "session_id": rec.session_id,
            "terminal_type": terminal_type,
            "round": public["round"],
            "evaluation": evaluation,
        },
        "plan": plan,
        "actions": actions,
        "scenario": scenario,
    }


def _action_event_key(event: dict) -> str:
    return json.dumps(event, ensure_ascii=False, sort_keys=True, separators=(",", ":"))


def compare_sessions(left_rec: SessionRecord, right_rec: SessionRecord) -> dict:
    if left_rec.scenario_id != right_rec.scenario_id:
        raise ApiError(
            400, "INVALID_REQUEST",
            "两支会话必须同源（同一 scenario_id）才能对比。",
        )
    left = _compare_side(left_rec)
    right = _compare_side(right_rec)
    common = 0
    for left_event, right_event in zip(left["actions"], right["actions"]):
        if _action_event_key(left_event) != _action_event_key(right_event):
            break
        common += 1
    diverged_action = left["actions"][common - 1].get("action_id") if common else ""
    diff = []
    left_plan = left["plan"]
    right_plan = right["plan"]
    for clause in left["scenario"].get("clauses") or []:
        if not isinstance(clause, dict):
            continue
        name = clause.get("name")
        if not isinstance(name, str) or not name:
            continue
        left_value = (left_plan.get(name) or {}).get("option")
        right_value = (right_plan.get(name) or {}).get("option")
        if left_value != right_value:
            diff.append({
                "clause": name,
                "left": left_value,
                "right": right_value,
            })
    return {
        "left": left["view"],
        "right": right["view"],
        "diverged_at": {"version": common, "action_id": diverged_action},
        "diff": diff,
    }


def takeover_session(rec: SessionRecord) -> AutoStatusResponse:
    if not rec.mutation_lock.acquire(blocking=False):
        raise ApiError(
            409, "SESSION_BUSY",
            "本会话有另一轮正在处理，请稍后重试；本次未接管。",
            extra={"retry_after": 1},
        )
    try:
        with rec.state_lock:
            status = rec.auto_status
            terminal_type = rec.auto_terminal_type
            error = rec.auto_last_error
            engine = rec.engine
            runtime = rec.runtime
            ledger = copy.deepcopy(rec.idempotency_ledger)
        if status != "running":
            return project_auto_status(rec)
        try:
            persist_session(
                rec, engine, runtime, ledger, "paused", terminal_type, error,
            )
        except session_store.SessionStoreCommitUnknown:
            mark_auto_persistence_error(rec)
            raise internal_api_error()
        except Exception:
            raise internal_api_error()
        set_auto_fields(rec, "paused", terminal_type, error)
        return project_auto_status(rec)
    finally:
        rec.mutation_lock.release()


def create_session(req: "CreateSessionRequest") -> dict:
    # 新旧建局入口共用同一引擎。案例模式绝不回退芯片；旧 scenario 模式也
    # 对未知 id 明确报错，避免「点了 A 案，实际开了 B 案」。
    case_data = load_case(req.case_id) if req.case_id else None
    my_actor = MY_ACTOR
    agent = req.agent
    requested_scenario_id = req.scenario_id
    seats: list[dict] = []
    vote_rule: dict = {}
    scenario: dict | None = None
    actors: list[str] = []
    if case_data is not None:
        meta = case_data.get("meta") or {}
        seats = copy.deepcopy(meta.get("seats") or [])
        vote_rule = copy.deepcopy(meta.get("vote_rule") or {})
        seat = next((item for item in seats if item.get("party_id") == req.player_seat), None)
        if not req.player_seat or seat is None or not seat.get("player_selectable", False):
            raise ApiError(400, "INVALID_PLAYER_SEAT", "player_seat 必须是本案例可选择席位。")
        my_actor = req.player_seat
        actors = [item["party_id"] for item in seats if item.get("party_id")]
        agent = next(actor for actor in actors if actor != my_actor)
        if req.case_id in CASE_SCENARIO_IDS:
            requested_scenario_id = CASE_SCENARIO_IDS[req.case_id]
        else:
            requested_scenario_id = f"case-{req.case_id}"
            try:
                scenario = scenario_from_case(
                    case_data, my_actor, agent, actors=actors
                )
            except (ScenarioContractError, ValueError, KeyError) as exc:
                raise ApiError(500, "CASE_CORRUPT", f"案例 {req.case_id!r} 无法转为可执行场景：{exc}")
    scenario_path = req.scenario_path
    if scenario is None:
        if not scenario_path:
            matched = scenario_path_for_id(requested_scenario_id)
            if matched is None:
                raise ApiError(400, "INVALID_SCENARIO", f"未知 scenario_id：{requested_scenario_id!r}。")
            scenario_path = str(matched)
        try:
            scenario = apply_overrides(load_scenario(scenario_path))
        except (OSError, ValueError) as exc:
            raise ApiError(400, "INVALID_SCENARIO", f"场景文件加载失败：{exc}")
    if case_data is not None:
        # 案例卡、简报和谈判桌必须使用同一个案例包的公开命名与背景。
        meta = case_data.get("meta") or {}
        scenario["title"] = meta.get("title") or scenario.get("title")
        scenario["background"] = case_data.get("background") or scenario.get("background")
        scenario["max_rounds"] = meta.get("max_rounds") or scenario.get("max_rounds")
        # 无论场景来自案例适配还是内置 scenario 文件（当前芯片案例走后者），
        # 结局表、投票规则与多边事件池都以案例包为准。
        apply_case_metadata(scenario, case_data, actors)
    scenario_id = scenario.get("scenario_id")
    if not scenario_id:
        raise ApiError(400, "INVALID_SCENARIO", "场景文件缺少 scenario_id。")
    if requested_scenario_id != scenario_id:
        raise ApiError(
            400, "INVALID_SCENARIO",
            f"scenario_id 应为 {scenario_id!r}，收到 {requested_scenario_id!r}。",
        )
    if case_data is None and (agent != "us" or agent not in AGENTS or not isinstance(AGENTS.get(agent), dict)):
        raise ApiError(400, "INVALID_AGENT", f"临时场景仅支持对手国家代码 'us'，收到 {agent!r}。")
    cfg = AGENTS.get(agent) or AGENTS["us"]
    if not seats:
        scenario_parties = [party for party in (scenario.get("parties") or []) if isinstance(party, dict)]
        for index, actor in enumerate((my_actor, agent)):
            party = scenario_parties[index] if index < len(scenario_parties) else {}
            seats.append({
                "party_id": actor,
                "label": str(party.get("name") or actor),
                "player_selectable": True,
            })
    if not actors:
        actors = [seat["party_id"] for seat in seats if seat.get("party_id")]
    multipart = len(actors) >= MULTIPARTY_MIN_ACTORS
    # prompt 与初始指数一律从场景派生：默认场景与自定义场景走同一条路径，
    # 不再有「默认场景用手写文案」的特例（BACKLOG #3 的收尾）。
    indexes = initial_indices(scenario).get(agent) or {
        k: int(cfg.get(f"initial_{k}", 50)) for k in neg.INDEX_KEYS
    }
    prompt = build_scenario_prompt(PROMPT_MD, scenario, agent)
    try:
        relationships = initial_relationships(
            actors, ((case_data or {}).get("meta") or {}).get("relationships_initial")
        )
    except ValueError as exc:
        raise ApiError(500, "CASE_CORRUPT", f"案例成对信任初始值无效：{exc}")
    with SESSIONS_LOCK:
        session_id = str(uuid.uuid4())
        while session_id in SESSIONS:
            session_id = str(uuid.uuid4())
        # 12/11 阶段七（W2/W3）：条款状态按场景条款顺序初始化，当前条款从
        # pending 进入 negotiating；同时把「Σ 条款轮次」写成整局上限依据，
        # 否则六方局会在第 9 轮被旧的 max_rounds=8 判成 ROUNDS_EXHAUSTED。
        clauses = clause_flow.initialize(scenario)
        clause_flow.activate(clauses, 0)
        apply_clause_limits(scenario, len(clauses))
        engine = RulesEngine(scenario, session_id)
        # 引擎 action_points 是共享计数、每手 -1：双边一次 /action 提交我方 +
        # 对手两手，故给 2×预算；多边每轮每席一手，给席位数。
        engine.state.action_points = (
            len(actors) if multipart else 2 * scenario_budget(scenario)
        )
        runtime = RuntimeMetadata(
            messages=({"role": "system", "content": prompt},),
            offline_cursor=0,
            action_seq=0,
        )
        rec = SessionRecord(
            session_id=session_id,
            scenario_id=scenario_id,
            my_actor=my_actor,
            opponent_actor=agent,
            mode=detect_mode() if req.ai_mode == "auto" else req.ai_mode,
            system_prompt=prompt,
            initial_indexes=indexes,
            model_options=SimpleNamespace(no_json_mode=False, temperature=0.7),
            mutation_lock=threading.Lock(),
            state_lock=threading.Lock(),
            engine=engine,
            runtime=runtime,
            auto_status="paused",
            auto_terminal_type=None,
            auto_last_error=None,
            case_id=req.case_id or "",
            actors=actors,
            viewer=my_actor,
            seats=seats,
            vote_rule=vote_rule,
            relationships=relationships,
            ai_mode=req.ai_mode,
            play_mode=req.mode,
            # 12/11 阶段七（W2）：条款流程状态在建局时按场景条款顺序初始化，
            # 之后由 W3 起的状态机推进；这里只固化「现状值 / 是否有原条款」。
            clauses=clauses,
        )
        initial_state = project_engine_state(rec, engine, runtime)
        json.dumps(initial_state, ensure_ascii=False)
        try:
            persist_session(
                rec,
                engine,
                runtime,
                rec.idempotency_ledger,
                "paused",
                None,
                None,
            )
        except Exception:
            raise internal_api_error()
        SESSIONS[session_id] = rec
        # 建局时就地把 ZOPA 结论存下来（只在内存里），前端进桌前用一次。
        # 不放公共投影：那 21 个字段是锁定契约，改就要动幂等账本。
        NEGOTIABILITY[session_id] = _scenario_negotiability(scenario_path) if scenario_path else None
    return initial_state


def schema_detail(err) -> str:
    path = ".".join(str(p) for p in err.absolute_path)
    where = f"字段 {path}" if path else "行动对象"
    validator = err.validator
    if validator == "required":
        match = re.search(r"'([^']+)'", err.message)
        return f"{where}缺少必填字段 {match.group(1) if match else ''}。"
    if validator == "additionalProperties":
        match = re.search(r"'([^']+)'", err.message)
        return f"{where}存在不允许的额外字段 {match.group(1) if match else ''}。"
    if validator == "enum":
        return f"{where}取值 {err.instance!r} 不在允许范围内。"
    if validator == "type":
        return f"{where}类型不正确，应为 {err.validator_value}。"
    if validator == "maxProperties":
        return "非报价类行动的 offer_patch 必须为空对象 {}。"
    if validator == "minLength":
        return f"{where}不能为空。"
    return f"{where}不符合要求：{err.message}"


def check_flat_schema(flat: dict, opponent: bool = False) -> None:
    err = next(SCHEMA_VALIDATOR.iter_errors(flat), None)
    if err is not None:
        if opponent:
            raise ModelUnavailable()
        raise ApiError(400, "INVALID_ACTION", schema_detail(err))


def run_validate_action(wrapped: dict, opponent: bool = False) -> list:
    try:
        _, warns = neg.validate_action(wrapped)
    except ValueError as e:
        if opponent:
            raise ModelUnavailable()
        raise ApiError(400, "INVALID_ACTION", str(e))
    return list(warns)


def _check_error(
    code, message, field: str | None = None, retry_round: int | None = None
) -> dict:
    item = {
        "code": str(code or "INVALID_ACTION"),
        "field": field or "",
        "message": str(message or ""),
    }
    if retry_round is not None:
        item["retry_round"] = int(retry_round)
    return item


def _normalize_check_payload(payload: dict, viewer: str, action_id: str) -> dict:
    flat = {
        key: copy.deepcopy(value)
        for key, value in payload.items()
        if key not in TRANSPORT_FIELDS and key not in ("actor", "action_id")
    }
    flat["action_id"] = action_id
    flat["actor"] = viewer
    flat.setdefault("card_id", None)
    ensure_action_card(flat)
    return flat


def _check_risk(flat: dict, state, scenario: dict, viewer: str) -> dict:
    action_type = flat.get("action_type")
    patch = flat.get("offer_patch") or {}
    hard: list = []
    soft: list = []
    try:
        if action_type in OFFER_ACTIONS and patch:
            plan = engine_apply_patch(engine_effective_plan(state, scenario), patch)
            touched = {name: plan[name] for name in patch if name in plan}
            hard = redline_violations(touched, scenario, parties=(viewer,))
            soft = soft_redline_violations(touched, scenario)
        elif action_type == "accept":
            plan = engine_effective_plan(state, scenario)
            hard = redline_violations(plan, scenario, parties=(viewer,))
            soft = soft_redline_violations(plan, scenario)
    except Exception:
        hard, soft = [], []
    clauses = sorted({name for name, _party in hard} | {name for name, _party in soft})
    level = "hard" if hard else ("soft" if soft else "none")
    return {"level": level, "redline": bool(hard), "clauses": clauses}


def _check_cost(flat: dict, state, viewer: str) -> dict:
    card_id = flat.get("card_id")
    cooldown = 0
    next_available = int(getattr(state, "round", 1) or 1)
    uses_left = None
    if card_id:
        card = None
        try:
            registry = negotiation_rules.load_registry()
            cards = {
                card.get("id"): card
                for card in (registry.get("cards") or [])
                if isinstance(card, dict)
            }
            card = cards.get(card_id)
        except Exception:
            card = None
        if card:
            cooldown = int(card.get("cooldown") or 0)
            last = None
            try:
                last = negotiation_rules._last_use_round(state, viewer, card_id)
            except Exception:
                last = None
            if cooldown > 0 and last is not None:
                next_available = int(last) + cooldown + 1
            limit = card.get("uses_per_game")
            if limit is not None:
                try:
                    used = negotiation_rules._use_count(state, viewer, card_id)
                except Exception:
                    used = 0
                uses_left = int(limit) - int(used)
    return {
        "action_points": 1,
        "cooldown_rounds": cooldown,
        "next_available_round": next_available,
        "uses_left": uses_left,
    }


def check_move(rec: SessionRecord, payload: dict) -> dict:
    """只读校验一次行动，和 /action 用同一套判定（schema + 卡规则 + 引擎条款）。

    不扣行动点、不推进版本、不写账本、不触发对手；错误全量返回不 fail-fast。
    """
    if not isinstance(payload, dict):
        raise ApiError(422, "INVALID_REQUEST", "请求体顶层必须是 JSON 对象。")
    viewer = rec.my_actor or rec.viewer
    supplied_actor = payload.get("actor")
    if isinstance(supplied_actor, str) and supplied_actor and supplied_actor != viewer:
        return {
            "ok": False,
            "errors": [_check_error("INVALID_ACTOR", f"只能校验自己的行动；viewer={viewer!r}。")],
            "normalized": None,
            "cost": {"action_points": 0, "cooldown_rounds": 0, "next_available_round": 0, "uses_left": None},
            "risk": {"level": "none", "redline": False, "clauses": []},
            "warnings": [],
        }
    with rec.state_lock:
        engine = rec.engine
        runtime = rec.runtime
    candidate = restore_engine(engine)
    candidate.state.action_points = len(session_actors(rec))
    action_id = make_action_id(int(getattr(runtime, "action_seq", 0) or 0) + 900000)
    flat = _normalize_check_payload(payload, viewer, action_id)
    flat = negotiation_rules.normalize_noop_offer(flat, candidate.state)
    errors: list = []
    warnings: list = []
    # 12/11 阶段七（W3）：冻结期禁行动。/check_move 是 /action 的只读预演，
    # 两处口径必须一致，否则界面会先显示「可提交」再被 /action 拒绝。
    if clause_flow.actions_blocked(rec.clause_phase):
        errors.append(_check_error("CLAUSE_FROZEN", CLAUSE_FROZEN_DETAIL))

    # 1) 公开行动 schema：全量收集（target_party_id 的语义校验在引擎层）。
    schema_errors = []
    try:
        for err in SCHEMA_VALIDATOR.iter_errors(flat):
            schema_errors.append(
                _check_error(
                    "INVALID_ACTION",
                    schema_detail(err),
                    field=".".join(str(part) for part in err.absolute_path),
                )
            )
    except Exception:
        schema_errors.append(_check_error("INVALID_ACTION", "行动对象无法校验。"))
    errors.extend(schema_errors)

    if not schema_errors:
        # 2) 模型输出契约（与 /action 的 run_validate_action 同源）
        try:
            wrapped = {
                "action": pick_action_fields(flat),
                "public_message": flat.get("public_message"),
            }
            warnings.extend(list(run_validate_action(wrapped)))
        except ApiError as exc:
            errors.append(_check_error(exc.error, exc.detail, field="public_message"))
        # 3) 卡规则
        if (
            candidate.scenario.get("action_contract_version") == 2
            or candidate.scenario.get("clause_roles")
        ):
            try:
                ok_card, code, detail = negotiation_rules.check_card_action(
                    flat, candidate.state, candidate.scenario
                )
                if not ok_card:
                    retry_round = None
                    if code == "CARD_COOLING":
                        retry_round = _check_cost(flat, candidate.state, viewer)["next_available_round"]
                    errors.append(_check_error(code, detail, retry_round=retry_round))
            except ApiError as exc:
                errors.append(_check_error(exc.error, exc.detail))
        # 4) 引擎条款校验（含红线与 target）
        try:
            ok_engine, code, detail = validate_engine_action(
                flat, candidate.state, candidate.scenario
            )
            if not ok_engine:
                message = detail or ENGINE_ERRORS.get(code, "")
                errors.append(_check_error(code, message))
        except Exception as exc:
            errors.append(_check_error("INVALID_ACTION", f"引擎校验异常：{type(exc).__name__}。"))

    return {
        "ok": not errors,
        "errors": errors,
        "normalized": copy.deepcopy(flat),
        "cost": _check_cost(flat, candidate.state, viewer),
        "risk": _check_risk(flat, candidate.state, candidate.scenario, viewer),
        "warnings": warnings,
    }


def extract_transport_fields(
    payload: Any,
    idempotency_key: str | None = None,
) -> tuple[dict, str, int]:
    """意图号可来自 body 的 client_action_id 或 Idempotency-Key 头，互为别名。

    两个都给且不相等 → 400 INVALID_REQUEST；都没给 → 422（保持必填语义）。
    意图号是不透明字符串，不校验格式（前端已把 act- 改成 req-）。
    """
    if not isinstance(payload, dict):
        raise ApiError(422, "INVALID_REQUEST", "请求体顶层必须是 JSON 对象。")
    body_id = payload.get("client_action_id")
    if body_id is not None and not isinstance(body_id, str):
        raise ApiError(422, "INVALID_REQUEST", "字段 client_action_id 必须是非空字符串。")
    header_id = idempotency_key if isinstance(idempotency_key, str) else None
    body_present = isinstance(body_id, str) and bool(body_id.strip())
    header_present = isinstance(header_id, str) and bool(header_id.strip())
    if body_present and header_present and body_id != header_id:
        raise ApiError(
            400, "INVALID_REQUEST",
            "Idempotency-Key 头与 body 的 client_action_id 不一致，二者必须相同或只提供一个。",
        )
    client_action_id = body_id if body_present else (header_id if header_present else None)
    if client_action_id is None:
        raise ApiError(422, "INVALID_REQUEST", "缺少必填字段 client_action_id（或 Idempotency-Key 头）。")
    if "base_version" not in payload:
        raise ApiError(422, "INVALID_REQUEST", "缺少必填字段 base_version。")
    base_version = payload["base_version"]
    if isinstance(base_version, bool) or not isinstance(base_version, int) or base_version < 0:
        raise ApiError(422, "INVALID_REQUEST", "字段 base_version 必须是大于等于 0 的整数。")
    action_payload = {k: v for k, v in payload.items() if k not in TRANSPORT_FIELDS}
    return action_payload, client_action_id, base_version


def adapt_client_action(
    payload: Any, rec: SessionRecord, action_id: str, actor: str | None = None
) -> tuple[dict, list]:
    if not isinstance(payload, dict):
        raise ApiError(422, "INVALID_REQUEST", "请求体顶层必须是 JSON 对象。")
    flat = {k: v for k, v in payload.items() if k not in ("action_id", "actor")}
    flat["action_id"] = action_id
    flat["actor"] = actor or rec.my_actor
    flat.setdefault("card_id", None)
    ensure_action_card(flat)
    flat = negotiation_rules.normalize_noop_offer(flat, rec.engine.state)
    check_flat_schema(flat)
    wrapped = {
        "action": pick_action_fields(flat),
        "public_message": flat["public_message"],
    }
    warns = run_validate_action(wrapped)
    flat["public_message"] = flat["public_message"].strip()
    return flat, warns


def auto_floor_package(engine: RulesEngine) -> dict:
    """自动推演的「中间包」：双方红线都能接受的折中方案，用来还价与设签字门槛。

    复用离线对手的 bridge_plan（它本来就是按双方红线取可接受值），避免自动推演
    再维护第二套折中口径。取满 cursor 即拿到覆盖全部条款的完整中间包。
    """
    clauses = engine.scenario.get("clauses") or []
    if not clauses:
        return {}
    try:
        return offline_opponent.bridge_plan(engine.scenario, len(clauses))
    except Exception:
        return {}


def auto_package_value(engine: RulesEngine, clauses: dict | None, actor: str) -> float:
    """按场景权重算一版方案对 actor 的效用（0~1）；算不出来按 0 处理。"""
    if not isinstance(clauses, dict) or not clauses:
        return 0.0
    try:
        return float(package_utility(clauses, actor, engine.scenario))
    except Exception:
        return 0.0


def auto_counter_package(engine: RulesEngine, rec: SessionRecord, their_offer) -> dict:
    """还价：逐条取「我方中间包 / 对方最新值」里对我方更有利的那个。

    既不会照抄对方的一揽子方案（等于一步投降），也不会死守理想值；
    对方改一条，我方的还价就跟着动一条，看起来才像在谈。
    """
    floor = auto_floor_package(engine)
    their_clauses = their_offer.clauses if their_offer is not None else {}
    counter = {}
    for clause in engine.scenario.get("clauses") or []:
        name = clause.get("name")
        mine = (floor.get(name) or {}).get("option")
        theirs = (their_clauses.get(name) or {}).get("option")
        if mine is None and theirs is None:
            continue
        if mine is None:
            value = theirs
        elif theirs is None:
            value = mine
        else:
            # score 已按各方红线锚定过，直接比大小即可，不用自己判断方向。
            mine_score = clause_score(clause, mine, rec.my_actor)
            theirs_score = clause_score(clause, theirs, rec.my_actor)
            value = mine if mine_score >= theirs_score else theirs
        counter[name] = {"option": value, "note": "我方还价：按中间包收口"}
    return counter


# 临近轮次上限还没谈拢就收口：留 3 个回合的余量，不再死磕，
# 接受对方当前方案，避免自动演示空手收场。上限本身来自场景（现在 20 轮）。
AUTO_SIGN_DEADLINE_RESERVE = 3


def auto_sign_deadline(engine: RulesEngine) -> int:
    """自动推演的收口回合 = 场景轮次上限 − 3（至少留到第 3 回合）。"""
    max_rounds = int(engine.scenario.get("max_rounds") or 12)
    return max(3, max_rounds - AUTO_SIGN_DEADLINE_RESERVE)


def auto_accept_ready(
    rec: SessionRecord, engine: RulesEngine, actor: str | None = None
) -> bool:
    """自动推演要不要签字。

    三条都满足才签：
      1) 引擎判定没有未决条款（双方取值一致或只有一方表态）；
      2) 我方已经提过自己的方案——不对自己没参与的一揽子方案签字；
      3) 对方最新方案对我方的效用不低于「双方都能接受的中间包」；
         但到了 auto_sign_deadline(engine) 之后降级为「能签就签」，别空手收场。
    """
    actor = actor or rec.my_actor
    if engine.state.open_issues:
        return False
    if int(engine.state.round) >= auto_sign_deadline(engine):
        return True
    my_offer = next(
        (offer for offer in reversed(engine.state.offers) if offer.actor == actor),
        None,
    )
    if my_offer is None:
        return False
    their_offer = next(
        (offer for offer in reversed(engine.state.offers) if offer.actor != actor),
        None,
    )
    their_value = auto_package_value(
        engine, their_offer.clauses if their_offer is not None else None, actor
    )
    floor_value = auto_package_value(engine, auto_floor_package(engine), actor)
    return their_value + 1e-9 >= floor_value


def build_auto_action(
    rec: SessionRecord,
    engine: RulesEngine,
    action_id: str,
    actor: str | None = None,
) -> tuple[dict, list]:
    actor = actor or rec.my_actor
    accepting = not engine.state.open_issues
    pending = negotiation_rules.pending_response(engine.state, engine.scenario)
    countering = bool(pending and pending["responder"] == actor)
    offer_patch = {}
    card_payload = None
    if accepting:
        text = offline_opponent.ACCEPT_SPEECH
        action_type = "accept"
        card_id = "declare_position"
    elif countering:
        # 先解决挂起版本，对方下一手才能合法产生新版本。
        text = offline_opponent.auto_speech(engine.scenario, engine.state.round, actor)
        action_type = "counter_offer"
        card_id = "declare_position"
        offer_patch = copy.deepcopy(engine.state.offers[-1].clauses)
    else:
        text = offline_opponent.auto_speech(engine.scenario, engine.state.round, actor)
        # 过渡卡的选择与载荷构造和离线对手共用一份实现，避免两边挑卡口径漂移。
        turn = offline_opponent.transition_action(
            engine.scenario, engine.state, actor, text, pending.get("responder") if pending else None
        )
        if turn is None:
            raise ApiError(
                400, "INVALID_ACTION", "当前没有可用的过渡卡，本轮未推进。",
                extra={"engine_error": "CARD_EXHAUSTED"},
            )
        action_type = turn["action_type"]
        card_id = turn["card_id"]
        card_payload = turn.get("card_payload")
    flat = {
        "action_id": action_id,
        "actor": actor,
        "card_id": card_id,
        "action_type": action_type,
        "offer_patch": offer_patch,
        "conditions": [],
        "expected_effect": "",
        "public_message": text,
    }
    if card_payload is not None:
        flat["card_payload"] = card_payload
    flat = ensure_offer_change(flat, engine, actor)
    check_flat_schema(flat, opponent=True)
    wrapped = {
        "action": pick_action_fields(flat),
        "public_message": flat["public_message"],
    }
    warns = run_validate_action(wrapped, opponent=True)
    if accepting:
        ok, code, _ = validate_engine_action(
            copy.deepcopy(flat),
            engine.state,
            engine.scenario,
        )
        if not ok:
            raise engine_action_error(code)
    return flat, warns


def ai_prompt_for(rec: SessionRecord, actor: str, scenario: dict) -> str:
    """多边每个 AI 席位用自己那份场景 Prompt；主对手沿用建局缓存。"""
    if actor == rec.opponent_actor:
        return rec.system_prompt
    return build_scenario_prompt(PROMPT_MD, scenario, actor)


def generate_opponent_turn(
    rec: SessionRecord,
    candidate_messages: list,
    runtime: RuntimeMetadata,
    engine: RulesEngine | None = None,
    actor: str | None = None,
) -> dict:
    actor = actor or rec.opponent_actor
    scenario = engine.scenario if engine is not None else rec.engine.scenario
    if rec.mode == "offline" or actor in rec.degraded_actors:
        # 离线对手按「场景 + 第几手 + 当前状态」推导行动，不再回放写死的 AI 治理
        # 台词。换场景（芯片 / DST / 之后新增）不需要改这里，也不需要联网。
        # 传 state 是为了遵守响应闭包：窗口不属于对手时只能走过渡卡。
        state = engine.state if engine is not None else rec.engine.state
        return offline_opponent.build_offline_turn(
            scenario, runtime.offline_cursor, state, actor
        )
    try:
        obj, _, _ = neg.call_with_retry(
            list(candidate_messages),
            ai_prompt_for(rec, actor, scenario),
            rec.model_options,
        )
    except neg.ModelTimeout:
        # 超时不是模型不可用：504 且明确告诉前端“本次未提交、可原样重试”。
        # 绝不能让它变成 SystemExit——那会把整个 uvicorn 进程带走。
        raise ApiError(504, "TIMEOUT", TIMEOUT_DETAIL, extra={"engine_error": "MODEL_TIMEOUT"})
    except SystemExit:
        raise ModelUnavailable()
    except Exception:
        raise ModelUnavailable()
    if obj is None:
        raise ModelUnavailable()
    return obj


def normalize_opponent_turn(
    raw_obj: Any, rec: SessionRecord, action_id: str, actor: str | None = None
) -> tuple[dict, list, dict]:
    actor = actor or rec.opponent_actor
    if not isinstance(raw_obj, dict):
        raise ModelUnavailable()
    obj = copy.deepcopy(raw_obj)
    action = obj.get("action")
    if not isinstance(action, dict):
        raise ModelUnavailable()
    action["action_id"] = action_id
    action["actor"] = actor
    action.setdefault("card_id", None)
    action.setdefault("conditions", [])
    action.setdefault("expected_effect", "")
    flat = {k: action.get(k) for k in IDENTITY_FIELDS + ACTION_FIELDS}
    for key in OPTIONAL_ACTION_FIELDS:
        if action.get(key) is not None:
            flat[key] = action[key]
    flat["public_message"] = obj.get("public_message")
    check_flat_schema(flat, opponent=True)
    try:
        checked, warns = neg.validate_action(obj)
    except ValueError:
        raise ModelUnavailable()
    checked_action = checked["action"]
    opp_flat = {
        "action_id": checked_action["action_id"],
        "actor": checked_action["actor"],
        "card_id": checked_action["card_id"],
        "action_type": checked_action["action_type"],
        "offer_patch": checked_action["offer_patch"],
        "conditions": checked_action["conditions"],
        "expected_effect": checked_action["expected_effect"],
        "public_message": strip_source_citations(
            checked["public_message"].strip()
        ),
    }
    for key in OPTIONAL_ACTION_FIELDS:
        if checked_action.get(key) is not None:
            opp_flat[key] = checked_action[key]
    # neg.validate_action 只认模型输出契约、会丢掉 target；从原始 action 补回。
    if action.get("target_party_id") is not None:
        opp_flat["target_party_id"] = action["target_party_id"]
    # 进历史记录的模型输出也同步清掉（S05）这类引用标记，避免下一轮模仿。
    if isinstance(checked.get("public_message"), str):
        checked["public_message"] = strip_source_citations(
            checked["public_message"]
        )
    return opp_flat, list(warns), checked


def repair_opponent_action(
    flat: dict, engine: RulesEngine, actor: str
) -> dict:
    """把对手模型给的行动补成 7 张行动卡下可接受的形状。

    模型 Prompt 现在会列出 7 张行动卡，但模型仍可能漏填 card_id、选错卡或
    给出与卡不匹配的载荷。这里只补结构性缺陷，不改模型表达的条款意图：
      · 缺卡 → 按 action_type 补默认卡（declare_position / final_plan / probe / strategic_silence）；
      · 条件交换缺 asks → 降级为普通报价（declare_position + offer）；
      · statement 带了 patch → 视为报价（offer），避免 PATCH_NOT_ALLOWED；
      · 卡在冷却/用尽 → 换成当前可用的同类卡或降级语义；
      · 战略沉默在双边最终方案回应阶段不可用 → 降级为无版本声明。
    """
    action_type = flat.get("action_type")
    registry = negotiation_rules.load_registry()
    specs = {
        str(card.get("id")): card
        for card in registry.get("cards", [])
        if isinstance(card, dict) and card.get("id")
    }
    rows = {
        str(row.get("id")): row
        for row in negotiation_rules.available_cards(
            actor, engine.state, registry, scenario=engine.scenario
        )
    }
    party_ids = [
        str(party.get("id"))
        for party in engine.scenario.get("parties") or []
        if isinstance(party, dict) and party.get("id")
    ]
    target = next((pid for pid in party_ids if pid != actor), None)
    if target is None and party_ids:
        target = party_ids[0]
    message = str(flat.get("public_message") or "").strip()
    payload_in = flat.get("card_payload")
    payload_in = payload_in if isinstance(payload_in, dict) else {}
    asks_in = flat.get("asks")
    patch = copy.deepcopy(flat.get("offer_patch") or {})
    noop_offer = (
        action_type in ("offer", "counter_offer")
        and bool(patch)
        and not negotiation_rules._ours_changed(engine.state, actor, patch)
    )

    def usable(card_id: str, action: str) -> bool:
        spec = specs.get(card_id)
        row = rows.get(card_id)
        if not spec or not row or not row.get("available"):
            return False
        return action in (spec.get("action_types") or [])

    desired_type = action_type
    current_card = flat.get("card_id")

    if action_type == "walk_away":
        fixed = copy.deepcopy(flat)
        fixed["card_id"] = None
        fixed["offer_patch"] = {}
        fixed.pop("card_payload", None)
        fixed.pop("asks", None)
        return fixed

    # 结构性归一：先让「行动类型 ↔ 条款 patch」自洽。
    if action_type == "statement" and patch:
        desired_type = "offer"
    elif action_type in ("offer", "counter_offer") and not patch:
        desired_type = "statement"
    elif action_type == "final_offer" and not patch:
        desired_type = "statement"
    elif action_type == "conditional_exchange" and not (isinstance(asks_in, list) and asks_in):
        desired_type = "offer" if patch else "statement"
    elif action_type == "conditional_exchange" and not patch:
        desired_type = "statement"

    # 战略沉默在双边最终方案回应阶段不可用：保留「不发言」的语义，降级为声明。
    if action_type == "silence" and not usable("strategic_silence", "silence"):
        desired_type = "statement"
        current_card = "declare_position"

    # 双方已经没有未决条款、再报同一组取值不会产生变化：直接接受，避免来回振荡。
    if noop_offer and not engine.state.open_issues and can_accept_now(engine, actor):
        desired_type = "accept"
        patch = {}
        current_card = "declare_position"

    if desired_type in ("accept", "reject") and current_card not in ("declare_position",):
        current_card = "declare_position"

    # 选择最终卡牌：模型自己选的卡只要可用且行动类型匹配就优先保留。
    card_id = current_card if isinstance(current_card, str) and usable(current_card, desired_type) else None
    if card_id is None:
        if desired_type in ("offer", "counter_offer", "statement", "accept", "reject"):
            card_id = "declare_position"
        elif desired_type == "final_offer":
            card_id = "final_plan"
        elif desired_type == "conditional_exchange":
            card_id = "conditional_exchange"
        elif desired_type == "probe":
            card_id = "probe"
        elif desired_type == "silence":
            card_id = "strategic_silence"
    if not card_id or not usable(card_id, desired_type):
        # 逐级降级，保证最终交回引擎的一定是一张可用卡。
        if desired_type in ("conditional_exchange", "final_offer", "probe", "silence"):
            desired_type = "offer" if patch else "statement"
            card_id = "declare_position"
        if not usable(card_id or "", desired_type):
            for fallback in offline_opponent.TRANSITION_PREFERENCE:
                if usable(fallback, desired_type):
                    card_id = fallback
                    break
    if not card_id:
        return flat

    spec = specs[card_id]
    kind = (spec.get("payload") or {}).get("kind")
    fixed = copy.deepcopy(flat)
    fixed["action_type"] = desired_type
    fixed["card_id"] = card_id
    fixed.pop("asks", None)
    if kind in ("quote_board", "offer_patch", "offer_patch_asks"):
        if desired_type in ("statement", "accept", "reject"):
            fixed["offer_patch"] = {}
        else:
            fixed["offer_patch"] = patch
        fixed.pop("card_payload", None)
        if card_id == "conditional_exchange":
            fixed["asks"] = copy.deepcopy(asks_in if isinstance(asks_in, list) else [])
    elif kind == "probe":
        fixed["offer_patch"] = {}
        payload: dict = {}
        if isinstance(payload_in.get("target"), str) and payload_in.get("target"):
            payload["target"] = payload_in["target"]
        elif target:
            payload["target"] = target
        clause = payload_in.get("clause")
        if isinstance(clause, str) and clause.strip():
            payload["clause"] = clause.strip()[:120]
        fixed["card_payload"] = payload
    else:
        fixed["offer_patch"] = {}
        fixed.pop("card_payload", None)
    if card_id == "strategic_silence":
        fixed["public_message"] = ""
        fixed["conditions"] = []
        fixed["expected_effect"] = ""
    return ensure_offer_change(fixed, engine, actor)


def sync_opponent_checked(checked: dict, fixed: dict) -> None:
    """把修复后的行动同步回模型对话历史。

    只同步 action_type / offer_patch 这类模型自己也会输出的字段；card_id 与
    card_payload 是前端/规则层概念，Prompt 契约里没有，写回历史会让模型在
    下一轮模仿输出 card_id，反而制造「declare_position + counter_offer」这类
    卡牌与行动类型不匹配的脏数据。
    """
    action = checked.get("action") if isinstance(checked, dict) else None
    if not isinstance(action, dict):
        return
    if action.get("action_type") != fixed.get("action_type"):
        action["action_type"] = fixed.get("action_type")
    if (action.get("offer_patch") or {}) != (fixed.get("offer_patch") or {}):
        action["offer_patch"] = copy.deepcopy(fixed.get("offer_patch") or {})
    action.pop("card_id", None)
    action.pop("card_payload", None)


def engine_action_error(
    code: str | None,
    engine: RulesEngine | None = None,
    engine_detail: str | None = None,
) -> ApiError:
    """引擎码 → 对外六码；原始码一律放进 engine_error。

    映射表没覆盖到的引擎码归 INVALID_ACTION（不发明第七个对外码）。
    引擎自己的 detail 优先（例如「X 触碰 cn 红线」），否则退回码表文案——
    只说「方案触碰红线」等于让玩家自己猜是哪条，没法修。
    """
    if code is None:
        return ApiError(500, "INTERNAL_ERROR", SESSION_RECORD_ERROR_DETAIL)
    api_code = ENGINE_ERROR_TO_API.get(code, "INVALID_ACTION")
    status_code = API_ERROR_STATUS[api_code]
    detail = (engine_detail or "").strip() or ENGINE_ERRORS.get(
        code, "规则引擎拒绝了该行动，本轮未推进。"
    )
    extra: dict = {"engine_error": code}
    if api_code == "VERSION_CONFLICT" and engine is not None:
        # 六码契约要求 VERSION_CONFLICT 带顶层 version（行动数口径）。
        extra["version"] = action_event_count(engine.state.public_events)
    return ApiError(status_code, api_code, detail, extra=extra)


def submit_engine_action(engine: RulesEngine, flat: dict) -> list:
    # 身份收口走 C 侧 submit_for（强制 actor=viewer，丢弃客户端自带 actor），
    # 与 adapt_client_action 的 flat["actor"] = rec.my_actor 同一口径。
    fixed = negotiation_rules.normalize_noop_offer(flat, engine.state)
    ok, code, engine_detail, events = submit_for(engine, fixed["actor"], copy.deepcopy(fixed))
    if ok:
        return events
    raise engine_action_error(code, engine, engine_detail)


def build_clause_board(
    engine: RulesEngine, viewer: str, only: str | None = None
) -> list[dict]:
    """给对手模型看的条款板：合法取值范围 / 选项 + 当前取值。

    此前每轮 user 消息只有 round / indexes / 用户发言，模型不知道数值条款的范围，
    曾把展示字符串「800TFLOPS(FP16)」写进 option，被引擎判 VALUE_OUT_OF_RANGE。
    注意这里读的是引擎场景（`engine.scenario`），不是 `public_state`——
    引擎的公开状态里没有条款定义，条款投影是 API 层另外拼的。

    ``only`` 只保留当前正在谈的条款：逐条款模式下让模型从输入层面就看不到
    其他条款的取值，而不是只在提示词里口头要求「别谈别的」。
    """
    plan = engine_effective_plan(engine.state, engine.scenario)
    board: list[dict] = []
    for clause in engine.scenario.get("clauses") or []:
        if only is not None and clause.get("name") != only:
            continue
        item: dict = {"name": clause.get("name"), "type": clause.get("type")}
        if clause.get("unit"):
            item["unit"] = clause["unit"]
        if clause.get("type") == "numeric":
            span = clause.get("range") or []
            item["range"] = {
                "min": span[0] if len(span) > 0 else None,
                "max": span[1] if len(span) > 1 else None,
                "step": clause.get("step"),
            }
        else:
            item["options"] = [
                option.get("id") for option in clause.get("options") or []
            ]
        current = (plan.get(clause.get("name")) or {}).get("option")
        if current is not None:
            item["current"] = current
        board.append(item)
    return board


_SOURCE_ID = r"(?:S(?:-[A-Z]{2,6})?\d{1,4}|[A-Z]{2,5}-\d{1,4})"
_SOURCE_CITATION_RE = re.compile(
    r"[（(]\s*(?:(?:来源|依据|出处)\s*[:：]\s*)?"
    + _SOURCE_ID
    + r"(?:\s*[、,，/]\s*"
    + _SOURCE_ID
    + r")*[^（）()]{0,160}[）)]"
)


def strip_source_citations(text: str) -> str:
    """去掉对话框里误生成的来源引用标记，例如「（S05）」「（来源：S01 · xxx）」。

    12/15 试玩反馈：对手 Agent 把事实附录里的 source_id 抄进了公开发言，
    对话框里出现「（S05）」这类内部编号。正常情况 Prompt 已不再提供来源编号，
    这里再兜一层，避免模型偶尔复述旧格式时把编号漏到玩家界面。
    """
    if not isinstance(text, str) or not text:
        return text
    cleaned = _SOURCE_CITATION_RE.sub("", text)
    cleaned = re.sub(r"[ \t]+([。；，、])", r"\1", cleaned)
    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned)
    return cleaned.strip()


def opponent_repair_hint(error: ApiError, board: list[dict]) -> str:
    """对手动作被引擎拒绝后追加的纠正提示（只用于重试，不写入会话历史）。"""
    engine_error = (error.extra or {}).get("engine_error") or "INVALID_ACTION"
    return json.dumps(
        {
            "correction": f"你上一次的 action 被规则引擎拒绝：{engine_error}（{error.detail}）",
            "rules": "数值型条款的 option 必须是数字，不能带单位或文字；"
            "枚举型必须是 option_id。条款名必须与下列完全一致。",
            "clauses": board,
            "instruction": "请据此重新输出一个合法的 JSON 行动，格式与之前一致。",
        },
        ensure_ascii=False,
    )


def set_auto_fields(
    rec: SessionRecord,
    status: AutoStatus,
    terminal_type: str | None,
    error: AutoError | None,
) -> None:
    with rec.state_lock:
        rec.auto_status = status
        rec.auto_terminal_type = terminal_type
        rec.auto_last_error = error


def mark_auto_persistence_error(rec: SessionRecord) -> None:
    fact_status, fact_terminal, facts_valid = engine_record_facts(rec.engine)
    terminal_type = fact_terminal if facts_valid and fact_status == "ended" else None
    set_auto_fields(
        rec,
        "error",
        terminal_type,
        AutoError("AUTO_PERSISTENCE_FAILED", AUTO_ERROR_PERSISTENCE_DETAIL),
    )


def pause_auto_or_error(
    rec: SessionRecord,
    engine: RulesEngine,
    runtime: RuntimeMetadata,
    ledger: dict,
    error: AutoError,
) -> None:
    try:
        persist_session(rec, engine, runtime, ledger, "paused", None, error)
    except Exception:
        mark_auto_persistence_error(rec)
        raise internal_api_error()
    set_auto_fields(rec, "paused", None, error)


def fail_auto_system(
    rec: SessionRecord,
    engine: RulesEngine,
    runtime: RuntimeMetadata,
    ledger: dict,
) -> None:
    error = invalid_auto_error()
    try:
        persist_session(rec, engine, runtime, ledger, "error", None, error)
    except Exception:
        mark_auto_persistence_error(rec)
    else:
        set_auto_fields(rec, "error", None, error)
    raise internal_api_error()


def check_auto_gate(rec: SessionRecord, engine: RulesEngine) -> None:
    fact_status, fact_terminal, facts_valid = engine_record_facts(engine)
    if rec.auto_status == "error":
        raise ApiError(409, "AUTO_STATUS_ERROR", AUTO_STATUS_ERROR_DETAIL)
    if facts_valid and fact_status == "ended":
        if (
            rec.auto_status == "done"
            and rec.auto_terminal_type == fact_terminal
            and rec.auto_last_error is None
        ):
            raise ApiError(
                409,
                "ROUND_LOCKED",
                PHASE_CLOSED_DETAIL,
                extra={
                    "engine_error": "PHASE_CLOSED",
                    "auto_status": "done",
                    "current_round": engine.state.round,
                    "terminal_type": fact_terminal,
                },
            )
        set_auto_fields(rec, "error", fact_terminal, invalid_auto_error())
        raise ApiError(409, "AUTO_STATUS_ERROR", AUTO_STATUS_ERROR_DETAIL)
    if not facts_valid or rec.auto_status == "done":
        set_auto_fields(rec, "error", None, invalid_auto_error())
        raise ApiError(409, "AUTO_STATUS_ERROR", AUTO_STATUS_ERROR_DETAIL)
    if rec.auto_status != "paused":
        set_auto_fields(rec, "error", None, invalid_auto_error())
        raise ApiError(409, "AUTO_STATUS_ERROR", AUTO_STATUS_ERROR_DETAIL)


def is_ordinary_auto_error(exc: ApiError) -> bool:
    # 业务性失败（含模型超时）→ pause；只有内部/持久化故障才标 error。
    return exc.status_code < 500 or exc.error in ("MODEL_UNAVAILABLE", "TIMEOUT")


def auto_error_for(exc: ApiError) -> AutoError:
    """auto_last_error 记底层原因：引擎码优先，其次才是对外码。"""
    code = exc.error
    if isinstance(exc.extra, dict) and isinstance(exc.extra.get("engine_error"), str):
        code = exc.extra["engine_error"]
    return AutoError(code, exc.detail)


def can_accept_now(engine: RulesEngine, actor: str) -> bool:
    """双方最新报价都已存在，且引擎的 accept 前置已通过。

    （13:xx 起回合粒度改为「一手一回合」，轮次推进不再调用这个判定；
    保留它作为规则查询工具，别再把它接回 run_turn 的推进条件。）

    这是回合结束条件 c) 的实现口径（11/19 D 确认）：真实引擎里报价
    version 全局递增，同一 version 只会挂一条 Offer，双方
    latest_offer.version 永远不同；能用真实状态表达的「可以 accept」
    只能是「引擎当前允许 accept」。
    """
    public = engine.public_state(actor)
    if public["status"] != "active":
        return False
    parties = {
        party.get("id")
        for party in engine.scenario.get("parties") or []
        if isinstance(party, dict) and isinstance(party.get("id"), str)
    }
    have_offer = {
        offer.get("actor")
        for offer in public["offers"]
        if isinstance(offer, dict)
    }
    if not parties or not parties <= have_offer:
        return False
    rules = engine.scenario.get("terminal_rules", {}) or {}
    partial_allowed = rules.get("partial_agreement_allowed", True) is not False
    allow_open = rules.get("allow_accept_with_open_issues") is True
    requires_full = not partial_allowed or (
        not allow_open and rules.get("accept_requires_no_open_issues", True)
    )
    return not requires_full or not public["open_issues"]


def run_turn(
    rec: SessionRecord,
    payload: Any = None,
    auto: bool = False,
    idempotency_key: str | None = None,
) -> dict:
    action_payload = payload
    client_action_id = None
    base_version = None
    if not auto:
        action_payload, client_action_id, base_version = extract_transport_fields(
            payload, idempotency_key
        )
    if not rec.mutation_lock.acquire(blocking=False):
        raise ApiError(
            409, "SESSION_BUSY",
            "本会话有另一轮正在处理，请稍后重试；本次未推进。",
            extra={"retry_after": 1},
        )
    auto_started = False
    business_active = False
    try:
        if not auto:
            cached = rec.idempotency_ledger.get(client_action_id)
            if cached is not None:
                return copy.deepcopy(cached)
        with rec.state_lock:
            engine = rec.engine
            runtime = rec.runtime
            ledger = copy.deepcopy(rec.idempotency_ledger)
            hands_used = rec.my_hands_in_round
        # 终局锁必须在卡牌/行动校验之前：否则卡牌层可能先返回
        # SELF_REVISION_LOCKED 等 400，终局后仍被当成“普通非法行动”。
        if not auto and (engine.state.status != "active" or engine.state.phase == "ended"):
            raise ApiError(
                409, "ROUND_LOCKED",
                ENGINE_ERRORS.get("PHASE_CLOSED", "谈判已结束，不能再提交行动。"),
                extra={"engine_error": "PHASE_CLOSED"},
            )
        # 12/11 阶段七（W3）：条款冻结期禁行动（双边同样走逐条款主流程）。
        reject_if_clause_frozen(rec)
        if auto:
            check_auto_gate(rec, engine)
            try:
                persist_session(
                    rec,
                    engine,
                    runtime,
                    ledger,
                    "running",
                    None,
                    None,
                )
            except session_store.SessionStoreCommitUnknown:
                mark_auto_persistence_error(rec)
                raise internal_api_error()
            except Exception:
                pause_auto_or_error(
                    rec,
                    engine,
                    runtime,
                    ledger,
                    AutoError("AUTO_PERSISTENCE_FAILED", AUTO_PAUSED_PERSISTENCE_DETAIL),
                )
                raise internal_api_error()
            auto_started = True
            set_auto_fields(rec, "running", None, None)
            business_active = True
        candidate = restore_engine(engine)
        budget = scenario_budget(candidate.scenario)
        # 引擎侧不能被 AP 挡住：引擎 action_points 是双方共享、每手 -1，
        # 一次 /action 提交我方 + 对手两手，所以铺满到 2×我方手数。
        candidate.state.action_points = 2 * budget
        if not auto:
            # base_version 与顶层 version 同一口径：已提交行动数。
            # 报价版本（current_version）只在报价类行动时 +1，不能当基线。
            current_state = project_engine_state(rec, candidate, runtime)
            if base_version != current_state["version"]:
                raise ApiError(
                    409, "VERSION_CONFLICT",
                    "客户端基线版本与服务端当前版本不一致，请按 current_state 刷新后重试，本轮未推进。",
                    extra={
                        "current_state": current_state,
                        "version": current_state["version"],
                    },
                )
        current_round = candidate.public_state(rec.my_actor)["round"]
        my_id = make_action_id(runtime.action_seq + 1)
        opp_id = make_action_id(runtime.action_seq + 2)
        if auto:
            my_flat, my_warns = build_auto_action(rec, candidate, my_id)
            origin = "auto_player"
        else:
            my_flat, my_warns = adapt_client_action(action_payload, rec, my_id)
            origin = "human"
        submit_engine_action(candidate, my_flat)
        # 双边语义：accept 即双方签署（引擎不写 signatures，多边才逐席签）。
        # 这样案例结局表的 signatories_min / 图鉴才能拿到 E01… 而不是回落 DEADLOCK。
        accept_signed = False
        if (
            my_flat.get("action_type") == "accept"
            and len(session_actors(rec)) <= 2
            and candidate.state.agreement is not None
        ):
            version_now = int(candidate.state.current_version or 0)
            candidate.state.signatures = {
                actor: version_now for actor in session_actors(rec)
            }
            accept_signed = True
        candidate_meta = runtime.action_meta + ((my_id, origin, tuple(my_warns)),)
        candidate_seq = runtime.action_seq + 1
        candidate_cursor = runtime.offline_cursor
        # 条款板要在我方行动提交之后取，这样对手看到的是最新局面。
        # 逐条款谈判下只给当前条款，模型才不会在一条发言里把全部条款都谈完。
        current_clause = prompt_context.current_clause_context(
            candidate.scenario, rec.current_clause_index
        )
        clause_board = build_clause_board(
            candidate, rec.my_actor, only=current_clause.get("name")
        )
        user_message = my_flat["public_message"]
        target_party = my_flat.get("target_party_id")
        if target_party == rec.opponent_actor:
            user_message = "（本轮发言定向给你方）\n" + user_message
        user_msg = neg.build_user_message(
            current_round,
            rec.initial_indexes,
            user_message,
            clause_board,
            current_clause=current_clause or None,
        )
        candidate_messages = list(runtime.messages) + [
            {"role": "user", "content": user_msg}
        ]
        if candidate.public_state(rec.my_actor)["status"] != "ended":
            raw_opp = generate_opponent_turn(rec, candidate_messages, runtime, candidate)
            opp_flat, opp_warns, opp_checked = normalize_opponent_turn(raw_opp, rec, opp_id)
            repaired = repair_opponent_action(opp_flat, candidate, rec.opponent_actor)
            if repaired is not opp_flat:
                sync_opponent_checked(opp_checked, repaired)
                opp_flat = repaired
            if target_party == rec.opponent_actor:
                opp_flat["target_party_id"] = rec.my_actor
            try:
                submit_engine_action(candidate, opp_flat)
            except ApiError as first_error:
                # 对手（模型）给出了引擎不接受的动作：带纠正提示重试一次。
                # 仍失败则抛回原始错误，保留「engine_error 可见」的既有契约。
                repair_messages = list(candidate_messages) + [
                    {
                        "role": "user",
                        "content": opponent_repair_hint(first_error, clause_board),
                    }
                ]
                raw_opp = generate_opponent_turn(rec, repair_messages, runtime, candidate)
                opp_flat, opp_warns, opp_checked = normalize_opponent_turn(
                    raw_opp, rec, opp_id
                )
                repaired = repair_opponent_action(opp_flat, candidate, rec.opponent_actor)
                if repaired is not opp_flat:
                    sync_opponent_checked(opp_checked, repaired)
                    opp_flat = repaired
                if target_party == rec.opponent_actor:
                    opp_flat["target_party_id"] = rec.my_actor
                try:
                    submit_engine_action(candidate, opp_flat)
                except ApiError:
                    raise first_error
            assistant_obj = {k: v for k, v in opp_checked.items() if not k.startswith("_")}
            candidate_messages.append(
                {"role": "assistant", "content": json.dumps(assistant_obj, ensure_ascii=False)}
            )
            candidate_meta += ((opp_id, "opponent_ai", tuple(opp_warns)),)
            candidate_seq += 1
            candidate_cursor += 1 if rec.mode == "offline" else 0
        candidate_public = candidate.public_state(rec.my_actor)
        hands_used += 1
        ended = candidate_public["status"] == "ended"
        # 12/12：本轮（一次 /action 双方各一手，正好是「每方每轮一手」）结束时，
        # 先判当前条款是否「谈完」：收敛 / 2/3 动议 / 第 5 轮上限。结束就冻结
        # 开票、global_round 停在原地；没结束才 next_round 并 clause_round +1。
        round_before = candidate.state.round
        candidate_clauses = rec.clauses
        candidate_phase = rec.clause_phase
        candidate_round = rec.clause_round
        candidate_index = rec.current_clause_index
        candidate_motion = rec.clause_motion
        if ended or hands_used >= budget or can_accept_now(candidate, rec.my_actor):
            clause_events: list[dict] = []
            reason = None
            if not ended:
                reason = clause_close_decision(rec, candidate, session_actors(rec))
            if reason:
                candidate_clauses, candidate_phase, clause_events = freeze_current_clause(
                    rec, candidate, reason
                )
                candidate.state.public_events.extend(clause_events)
                candidate_motion = None
            if not clause_events:
                candidate.next_round()
                candidate_motion = None
                if candidate.state.round != round_before:
                    hands_used = 0
                    # next_round 把引擎 AP 重置回场景值；新回合仍须铺满 2×预算。
                    candidate.state.action_points = 2 * budget
                    candidate_round = min(
                        candidate_round + 1, clause_flow.MAX_ROUNDS_PER_CLAUSE
                    )
        # 只有真正换回合时才抽事件；同一回合内的多次出手不重复抽卡。
        if candidate.state.round != round_before:
            neg_events.maybe_fire(candidate, rec.my_actor, rec.opponent_actor)
        new_runtime = RuntimeMetadata(
            messages=tuple(candidate_messages),
            offline_cursor=candidate_cursor,
            action_seq=candidate_seq,
            action_meta=candidate_meta,
        )
        fact_status, fact_terminal, facts_valid = engine_record_facts(candidate)
        if not facts_valid:
            raise ApiError(500, "INTERNAL_ERROR", SESSION_RECORD_ERROR_DETAIL)
        if accept_signed:
            rec.signatures = copy.deepcopy(candidate.state.signatures)
        if fact_status == "ended":
            # 12/15（W17）：双边同样走逐条款主流程，终局协议要读本次算出的条款状态。
            finalize_ending(rec, candidate, clauses=candidate_clauses)
            final_auto_status = "done"
            final_terminal_type = fact_terminal
            final_auto_error = None
        elif auto:
            final_auto_status = "paused"
            final_terminal_type = None
            final_auto_error = None
        else:
            final_auto_status = rec.auto_status
            final_terminal_type = rec.auto_terminal_type
            final_auto_error = rec.auto_last_error
        # 条款状态与计数器由 candidate 显式传给投影与落库两处，不先改 rec：
        # 这样 GET /state 不会在「rec 已换条款、引擎还没提上来」的窗口里读到半成品。
        # W9：这一手可能跨过全局轮 / 冻结开票 / 走到终局——超时与谈崩在这里结算，
        # 返回值同时进投影与落库，响应里的账本因此就是刚落库的那份。
        # W11：同一处接上义务结算与信任落账（账本 / 关系矩阵一起给投影与落库）。
        settled = settle_side_talks(rec, candidate, candidate_clauses)
        candidate_slips = settled["side_talks"]
        state = project_engine_state(
            rec,
            candidate,
            new_runtime,
            hands_used,
            clauses=candidate_clauses,
            clause_phase=candidate_phase,
            clause_round=candidate_round,
            current_clause_index=candidate_index,
            side_talks=candidate_slips,
            relationships=settled["relationships"],
            relationship_changes=settled["relationship_changes"],
        )
        json.dumps(state, ensure_ascii=False)
        new_ledger = copy.deepcopy(ledger)
        if not auto:
            new_ledger[client_action_id] = copy.deepcopy(state)
        business_active = False
        try:
            persist_session(
                rec,
                candidate,
                new_runtime,
                new_ledger,
                final_auto_status,
                final_terminal_type,
                final_auto_error,
                hands_used,
                clauses=candidate_clauses,
                clause_phase=candidate_phase,
                clause_round=candidate_round,
                current_clause_index=candidate_index,
                clause_motion=candidate_motion,
                clause_motion_set=True,
                side_talks=candidate_slips,
                relationships=settled["relationships"],
                relationship_changes=settled["relationship_changes"],
            )
        except session_store.SessionStoreCommitUnknown:
            mark_auto_persistence_error(rec)
            raise internal_api_error()
        except Exception:
            if auto:
                pause_auto_or_error(
                    rec,
                    engine,
                    runtime,
                    ledger,
                    AutoError("AUTO_PERSISTENCE_FAILED", AUTO_PAUSED_PERSISTENCE_DETAIL),
                )
            raise internal_api_error()
        with rec.state_lock:
            rec.engine = candidate
            rec.runtime = new_runtime
            rec.idempotency_ledger = new_ledger
            rec.auto_status = final_auto_status
            rec.auto_terminal_type = final_terminal_type
            rec.auto_last_error = final_auto_error
            rec.my_hands_in_round = hands_used
            rec.clauses = candidate_clauses
            rec.clause_phase = candidate_phase
            rec.clause_round = candidate_round
            rec.current_clause_index = candidate_index
            rec.clause_motion = candidate_motion
            rec.side_talks = candidate_slips
            rec.relationships = settled["relationships"]
            rec.relationship_changes = settled["relationship_changes"]
        return state
    except ApiError as exc:
        if auto and business_active:
            business_active = False
            if is_ordinary_auto_error(exc):
                pause_auto_or_error(
                    rec,
                    engine,
                    runtime,
                    ledger,
                    auto_error_for(exc),
                )
                raise
            fail_auto_system(rec, engine, runtime, ledger)
        raise
    except Exception:
        if auto and business_active:
            business_active = False
            pause_auto_or_error(
                rec,
                engine,
                runtime,
                ledger,
                AutoError("INTERNAL_ERROR", INTERNAL_ERROR_DETAIL),
            )
            raise internal_api_error()
        if auto and auto_started:
            mark_auto_persistence_error(rec)
        raise internal_api_error()
    finally:
        rec.mutation_lock.release()


def _public_turn_brief(engine: RulesEngine, actor: str) -> str:
    """给 AI 的当前局面摘要：本回合谁对谁说了什么。"""
    round_no = int(engine.state.round)
    lines: list[str] = []
    last: dict | None = None
    for event in engine.state.public_events:
        if not isinstance(event, dict) or event.get("type") != "action":
            continue
        if int(event.get("round") or 0) != round_no:
            continue
        last = event
        speaker = event.get("actor")
        target = event.get("target_party_id")
        label = f"{speaker} → {target}" if target else f"{speaker} → 全场"
        message = str(event.get("public_message") or "").strip()
        if message:
            lines.append(f"{label}：{message[:400]}")
    if not lines:
        return f"现在轮到你（{actor}）发言。你可以报价、回应或作程序性说明。"
    text = "本回合公开发言（按固定顺序）：\n" + "\n".join(lines)
    if last is not None and last.get("target_party_id") == actor:
        text += f"\n上一条发言明确指向你（{actor}），请优先回应。"
    elif last is not None and last.get("card_id") == "probe" and not last.get("target_party_id"):
        text += "\n上一条是对全场的试探，请在本回合就议题优先级、主张依据、履约能力择项回应。"
    text += f"\n现在轮到你（{actor}）发言。定向发言只改变称呼对象，不插队、不额外触发回应。"
    return text


def _ai_messages_for(
    rec: SessionRecord,
    engine: RulesEngine,
    actor: str,
    obligations: list[dict] | None = None,
) -> list[dict]:
    scenario = engine.scenario
    indexes = engine.state.indices.get(actor) or {}
    clean_indexes = {}
    for key in neg.INDEX_KEYS:
        value = indexes.get(key, 50)
        clean_indexes[key] = (
            int(value)
            if isinstance(value, (int, float)) and not isinstance(value, bool)
            else 50
        )
    # 逐条款谈判：本手只把当前条款放进 user 消息，并显式告诉模型焦点在哪一条。
    # 此前 clauses 是整个条款板、Prompt 又要求「围绕上述议题」，模型会在第一手
    # 把五条条款一次性总结完（12/15 试玩反馈）。
    current_clause = prompt_context.current_clause_context(
        scenario, rec.current_clause_index
    )
    board = build_clause_board(engine, actor, only=current_clause.get("name"))
    user = neg.build_user_message(
        int(engine.state.round),
        clean_indexes,
        _public_turn_brief(engine, actor),
        board,
        current_clause=current_clause or None,
    )
    system = ai_prompt_for(rec, actor, scenario)
    # W16：只给**本方**的未结义务（不含对方的私牌、信任分与任何推断）。
    section = prompt_context.obligations_section(obligations)
    if section:
        system = system.rstrip() + "\n\n" + section
    return [
        {"role": "system", "content": system},
        {"role": "user", "content": user},
    ]


def _ai_target(engine: RulesEngine, actor: str) -> str | None:
    """被点名方在轮到自己时回点发言方；其余默认对全场。"""
    round_no = int(engine.state.round)
    last = None
    for event in engine.state.public_events:
        if (
            isinstance(event, dict)
            and event.get("type") == "action"
            and int(event.get("round") or 0) == round_no
        ):
            last = event
    if last is not None and last.get("target_party_id") == actor:
        speaker = last.get("actor")
        if isinstance(speaker, str) and speaker and speaker != actor:
            return speaker
    return None


def _offline_cursor_for(engine: RulesEngine, actor: str) -> int:
    return sum(
        1
        for event in engine.state.public_events
        if isinstance(event, dict)
        and event.get("type") == "action"
        and event.get("actor") == actor
    )


def _latest_offer_for(engine: RulesEngine, actor: str):
    for offer in reversed(engine.state.offers):
        if offer.actor == actor:
            return offer
    return None


def _converged_patch(rec: SessionRecord, engine: RulesEngine, actor: str) -> dict:
    """离线多边策略：以可接受区间为底，尽量吸收玩家最新报价里合法的条款。

    目的是让六方离线局在玩家给出方案后能逐步收敛，而不是六方各报各的、
    打满轮次只能吃 TIMEOUT。只吸收玩家（rec.my_actor）的方案；触碰本席
    硬红线的条款不吸收。返回空对象表示没有可吸收的玩家方案。
    """
    player_offer = _latest_offer_for(engine, rec.my_actor)
    if player_offer is None or not player_offer.clauses:
        return {}
    clauses = {
        clause["name"]: clause
        for clause in engine.scenario.get("clauses") or []
        if isinstance(clause, dict) and clause.get("name")
    }
    patch: dict[str, dict] = {}
    for name, entry in player_offer.clauses.items():
        clause = clauses.get(name)
        if clause is None or not isinstance(entry, dict):
            continue
        option = entry.get("option")
        if option is None:
            continue
        try:
            if is_redline_violation(clause, option, actor):
                continue
        except Exception:
            continue
        patch[name] = {"option": option, "note": "吸收玩家最新方案中的可接受条款"}
    return patch


def _submit_ai_offline(
    rec: SessionRecord,
    engine: RulesEngine,
    actor: str,
    action_id: str,
    obligations: list[dict] | None = None,
) -> tuple[dict, list]:
    """离线策略：能签就签，否则按可接受区间递进报价。

    W16：先算这一手的「义务补丁」——未结的提案义务必须出现在正式报价里，承诺
    不作为的取值必须剔出去。为此有两处顺序调整：

    ① 还有没提交的提案义务时**不签**：先提交再收口，否则条款一冻结这笔承诺就
       直接变成违约（AI 不该在不知情的情况下把玩家坑掉）；
    ② 有义务补丁时优先走报价路径：过渡卡（probe / statement）按 schema 不允许带
       ``offer_patch``，走那条路等于这一手发不出「正式提交」，义务就白欠一轮。
    """
    obligations = [row for row in obligations or [] if isinstance(row, dict)]
    required, forbidden = side_talk_obligation_patch(
        engine.scenario, obligations, submitted=side_talk_submitted(engine, actor)
    )
    if required or forbidden:
        base = _converged_patch(rec, engine, actor) or offline_opponent.bridge_plan(
            engine.scenario, _offline_cursor_for(engine, actor)
        )
        patch = merge_obligation_patch(base, required=required, forbidden=forbidden)
        if patch:
            flat = {
                "action_id": action_id,
                "actor": actor,
                "card_id": "declare_position",
                "action_type": "counter_offer"
                if _latest_offer_for(engine, actor) is not None
                else "offer",
                "offer_patch": patch,
                "conditions": [],
                "expected_effect": "履行场下承诺，并继续就剩余分歧磋商。",
                "public_message": (
                    "我方按此前场下沟通就相关条款正式表态，并愿在此基础上继续对表。"
                ),
            }
            flat = ensure_offer_change(flat, engine, actor)
            try:
                check_flat_schema(flat, opponent=True)
                submit_engine_action(engine, flat)
                return flat, []
            except ApiError:
                # 响应闭包还挂在对方身上（窗口不在我方）：这一手发新报价会被拒，
                # 退回正常路径，下一手再兑现——账本里这一笔仍是 pending，不算违约。
                pass
    if not required and auto_accept_ready(rec, engine, actor):
        try:
            flat, warns = build_auto_action(rec, engine, action_id, actor)
            submit_engine_action(engine, flat)
            return flat, warns
        except ApiError:
            # accept 前置未过（例如还有人没报价）→ 退回正常报价，不拖垮整局。
            pass
    converged = merge_obligation_patch(
        _converged_patch(rec, engine, actor), required=required, forbidden=forbidden
    )
    if converged:
        flat = {
            "action_id": action_id,
            "actor": actor,
            "card_id": "declare_position",
            "action_type": "counter_offer"
            if _latest_offer_for(engine, actor) is not None
            else "offer",
            "offer_patch": converged,
            "conditions": [],
            "expected_effect": "在玩家方案基础上收口分歧",
            "public_message": "我方在各方最新方案基础上提出对表版本，愿就剩余分歧继续磋商。",
        }
        flat = ensure_offer_change(flat, engine, actor)
        try:
            check_flat_schema(flat, opponent=True)
            submit_engine_action(engine, flat)
            return flat, []
        except ApiError:
            pass
    raw = offline_opponent.build_offline_turn(
        engine.scenario, _offline_cursor_for(engine, actor), engine.state, actor
    )
    flat, warns, _checked = normalize_opponent_turn(raw, rec, action_id, actor)
    repaired = repair_opponent_action(flat, engine, actor)
    if repaired is not flat:
        flat = repaired
    # W16：过渡卡 / 拒绝这类行动发不出「正式提交」，只对报价类行动套义务补丁。
    flat = enforce_obligations_on_action(flat, engine, actor, obligations)
    target = _ai_target(engine, actor)
    if target:
        flat["target_party_id"] = target
        payload = flat.get("card_payload")
        if isinstance(payload, dict) and not payload.get("target"):
            payload["target"] = target
    submit_engine_action(engine, flat)
    return flat, warns


def _submit_ai_online(
    rec: SessionRecord,
    engine: RulesEngine,
    runtime: RuntimeMetadata,
    actor: str,
    action_id: str,
    obligations: list[dict] | None = None,
) -> tuple[dict, list]:
    messages = _ai_messages_for(rec, engine, actor, obligations=obligations)
    raw = generate_opponent_turn(rec, messages, runtime, engine, actor=actor)
    flat, warns, _checked = normalize_opponent_turn(raw, rec, action_id, actor)
    repaired = repair_opponent_action(flat, engine, actor)
    if repaired is not flat:
        flat = repaired
    flat = enforce_obligations_on_action(flat, engine, actor, obligations)
    target = _ai_target(engine, actor)
    if target:
        flat["target_party_id"] = target
        payload = flat.get("card_payload")
        if isinstance(payload, dict) and not payload.get("target"):
            payload["target"] = target
    try:
        submit_engine_action(engine, flat)
    except ApiError as first_error:
        current_clause = prompt_context.current_clause_context(
            engine.scenario, rec.current_clause_index
        )
        board = build_clause_board(
            engine, actor, only=current_clause.get("name")
        )
        repair_messages = list(messages) + [
            {"role": "user", "content": opponent_repair_hint(first_error, board)}
        ]
        raw = generate_opponent_turn(rec, repair_messages, runtime, engine, actor=actor)
        flat, warns, _checked = normalize_opponent_turn(raw, rec, action_id, actor)
        repaired = repair_opponent_action(flat, engine, actor)
        if repaired is not flat:
            flat = repaired
        flat = enforce_obligations_on_action(flat, engine, actor, obligations)
        target = _ai_target(engine, actor)
        if target:
            flat["target_party_id"] = target
            payload = flat.get("card_payload")
            if isinstance(payload, dict) and not payload.get("target"):
                payload["target"] = target
        try:
            submit_engine_action(engine, flat)
        except ApiError:
            raise first_error
    return flat, warns


def _run_ai_seat(
    rec: SessionRecord,
    engine: RulesEngine,
    runtime: RuntimeMetadata,
    actor: str,
    action_id: str,
    obligations: list[dict] | None = None,
) -> tuple[dict, list, bool]:
    """执行一个 AI 席位；在线失败只降级该席位，返回 (flat, warns, degraded)。"""
    degraded = False
    if rec.mode == "online" and actor not in rec.degraded_actors:
        try:
            flat, warns = _submit_ai_online(
                rec, engine, runtime, actor, action_id, obligations=obligations
            )
            return flat, warns, False
        except ApiError:
            degraded = True
    flat, warns = _submit_ai_offline(rec, engine, actor, action_id, obligations=obligations)
    return flat, warns, degraded


def run_seat_turn(
    rec: SessionRecord,
    payload: Any = None,
    auto: bool = False,
    idempotency_key: str | None = None,
) -> dict:
    """多边逐席事务：一手只推进一个席位，所有写操作串行。"""
    action_payload = payload
    client_action_id = None
    base_version = None
    if not auto:
        action_payload, client_action_id, base_version = extract_transport_fields(
            payload, idempotency_key
        )
    if not rec.mutation_lock.acquire(blocking=False):
        raise ApiError(
            409, "SESSION_BUSY",
            "本会话有另一轮正在处理，请稍后重试；本次未推进。",
            extra={"retry_after": 1},
        )
    try:
        if not auto:
            cached = rec.idempotency_ledger.get(client_action_id)
            if cached is not None:
                return copy.deepcopy(cached)
        with rec.state_lock:
            engine = rec.engine
            runtime = rec.runtime
            ledger = copy.deepcopy(rec.idempotency_ledger)
            degraded_now = list(rec.degraded_actors)
        if engine.state.status != "active" or engine.state.phase == "ended":
            raise ApiError(
                409, "ROUND_LOCKED",
                ENGINE_ERRORS.get("PHASE_CLOSED", "谈判已结束，不能再提交行动。"),
                extra={"engine_error": "PHASE_CLOSED"},
            )
        # 12/11 阶段七（W3）：冻结期禁行动。必须在「是不是你的回合」之前判，
        # 否则冻结后全员都已行动，会被误判成普通的 ROUND_LOCKED。
        reject_if_clause_frozen(rec)
        actors = session_actors(rec)
        acting = current_actor(rec, engine)
        if acting is None:
            raise ApiError(
                409, "ROUND_LOCKED",
                "当前回合没有待行动的席位，请刷新状态后重试。",
                extra={"engine_error": "ROUND_LOCKED"},
            )
        if auto:
            if (
                acting == rec.my_actor
                and rec.play_mode != "auto"
                and rec.auto_status != "running"
            ):
                current_state = project_engine_state(rec, engine, runtime)
                raise ApiError(
                    409, "ROUND_LOCKED",
                    "当前是你的回合，请提交 /action；/auto_step 不会替玩家出牌。",
                    extra={"current_state": current_state, "version": current_state["version"]},
                )
            check_auto_gate(rec, engine)
            actor = acting
            origin = "auto_player" if actor == rec.my_actor else "seat_ai"
        else:
            viewer = rec.my_actor
            current_state = project_engine_state(rec, engine, runtime)
            if acting != viewer:
                raise ApiError(
                    409, "ROUND_LOCKED",
                    f"当前是 {acting} 的回合，请等待；本次未提交。",
                    extra={"current_state": current_state, "version": current_state["version"]},
                )
            if base_version != current_state["version"]:
                raise ApiError(
                    409, "VERSION_CONFLICT",
                    "客户端基线版本与服务端当前版本不一致，请按 current_state 刷新后重试，本轮未推进。",
                    extra={
                        "current_state": current_state,
                        "version": current_state["version"],
                    },
                )
            actor = viewer
            origin = "human"
        candidate = restore_engine(engine)
        candidate.state.action_points = len(actors)
        action_id = make_action_id(runtime.action_seq + 1)
        degraded = False
        # W16：AI 的场下动作与公开行动放在同一条写事务里。
        # ``first_of_round`` 必须在提交行动**之前**算：提交之后账本里就有这一手了。
        first_of_round = not acted_actors(engine)
        side_talk_ledger = copy.deepcopy(rec.side_talks)
        obligations: list[dict] = []
        if auto:
            if _seat_is_ai(rec, actor) and ai_side_talk_enabled() and darkline_contract.side_talk_enabled(
                len(actors), rec.play_mode
            ):
                # 先应答、后出手：接受了一张「正式提交 X=O」的单，这一手的报价就得带上它。
                side_talk_ledger = ai_side_talk_answer(rec, candidate, actor, side_talk_ledger)
                obligations = side_talk_own_obligations(rec, actor, side_talk_ledger)
            _flat, warns, degraded = _run_ai_seat(
                rec, candidate, runtime, actor, action_id, obligations=obligations
            )
        else:
            _flat, warns = adapt_client_action(
                action_payload, rec, action_id, actor=actor
            )
            submit_engine_action(candidate, _flat)
        # 多边 accept 视为共同文本达成：引擎按全部最新报价合并协议，
        # 终局求值需要签署数才能命中案例结局（E03 等），故把全体记为已签当前版本。
        if _flat.get("action_type") == "accept" and candidate.state.agreement is not None:
            version_now = int(candidate.state.current_version or 0)
            candidate.state.signatures = {name: version_now for name in actors}
            rec.signatures = copy.deepcopy(candidate.state.signatures)
        candidate_meta = runtime.action_meta + ((action_id, origin, tuple(warns)),)
        candidate_seq = runtime.action_seq + 1
        if degraded and actor not in degraded_now:
            degraded_now.append(actor)
        # 一方一手：全员出完才结束本轮。本轮末先判当前条款是否「谈完」
        # （收敛 / 2/3 动议 / 第 5 轮上限）：结束就冻结开票、global_round 停在
        # 原地等 W4 结算；没结束才 next_round，并让 clause_round +1。
        candidate_clauses = rec.clauses
        candidate_phase = rec.clause_phase
        candidate_round = rec.clause_round
        candidate_index = rec.current_clause_index
        candidate_motion = rec.clause_motion
        if candidate.state.status != "ended" and len(acted_actors(candidate)) >= len(actors):
            round_before = candidate.state.round
            reason = clause_close_decision(rec, candidate, actors)
            if reason:
                candidate_clauses, candidate_phase, clause_events = freeze_current_clause(
                    rec, candidate, reason
                )
                candidate.state.public_events.extend(clause_events)
                candidate_motion = None
            if not reason or not clause_events:
                candidate.next_round()
                candidate.state.action_points = len(actors)
                candidate_round = min(
                    candidate_round + 1, clause_flow.MAX_ROUNDS_PER_CLAUSE
                )
                candidate_motion = None
                if candidate.state.round != round_before:
                    neg_events.maybe_fire(candidate, rec.my_actor, rec.opponent_actor)
        ended = candidate.state.status == "ended"
        if ended:
            # 12/15（W17）：账本 / 条款状态显式传入——同一手里 AI 刚接受过的朝美单
            # 还没提交回 rec，flag 与「已锁定条款组成的协议」都要读这一份新状态。
            finalize_ending(
                rec,
                candidate,
                clauses=candidate_clauses,
                side_talks=side_talk_ledger,
            )
        acted = acted_actors(candidate)
        hands_used = 1 if rec.my_actor in acted else 0
        new_runtime = RuntimeMetadata(
            messages=runtime.messages,
            offline_cursor=runtime.offline_cursor,
            action_seq=candidate_seq,
            action_meta=candidate_meta,
        )
        fact_status, fact_terminal, facts_valid = engine_record_facts(candidate)
        if not facts_valid:
            raise ApiError(500, "INTERNAL_ERROR", SESSION_RECORD_ERROR_DETAIL)
        if fact_status == "ended":
            finalize_ending(
                rec,
                candidate,
                clauses=candidate_clauses,
                side_talks=side_talk_ledger,
            )
            final_auto_status = "done"
            final_terminal_type = fact_terminal
            final_auto_error = None
        elif auto:
            final_auto_status = "paused"
            final_terminal_type = None
            final_auto_error = None
        else:
            final_auto_status = rec.auto_status
            final_terminal_type = rec.auto_terminal_type
            final_auto_error = rec.auto_last_error
        old_degraded = list(rec.degraded_actors)
        rec.degraded_actors = degraded_now
        # 条款状态与计数器由 candidate 显式传给投影与落库两处，不先改 rec。
        # W9：本轮末可能跨过全局轮 / 冻结开票 / 走到终局——超时与谈崩在此结算。
        # W11：同一处接上义务结算与信任落账（账本 / 关系矩阵一起给投影与落库）。
        # W16：新一个全局轮的第一手，AI 席位在回合边界主动发起场下交易。
        # 放在结算之前：刚发起 / 刚回应的单与这一手的投影、落库是同一份账本。
        if first_of_round:
            side_talk_ledger = ai_side_talk_round(
                rec, candidate, candidate_clauses, side_talk_ledger
            )
        settled = settle_side_talks(rec, candidate, candidate_clauses, side_talk_ledger)
        candidate_slips = settled["side_talks"]
        state = project_engine_state(
            rec,
            candidate,
            new_runtime,
            hands_used,
            clauses=candidate_clauses,
            clause_phase=candidate_phase,
            clause_round=candidate_round,
            current_clause_index=candidate_index,
            side_talks=candidate_slips,
            relationships=settled["relationships"],
            relationship_changes=settled["relationship_changes"],
        )
        json.dumps(state, ensure_ascii=False)
        new_ledger = copy.deepcopy(ledger)
        if not auto:
            new_ledger[client_action_id] = copy.deepcopy(state)
        try:
            persist_session(
                rec,
                candidate,
                new_runtime,
                new_ledger,
                final_auto_status,
                final_terminal_type,
                final_auto_error,
                hands_used,
                clauses=candidate_clauses,
                clause_phase=candidate_phase,
                clause_round=candidate_round,
                current_clause_index=candidate_index,
                clause_motion=candidate_motion,
                clause_motion_set=True,
                side_talks=candidate_slips,
                relationships=settled["relationships"],
                relationship_changes=settled["relationship_changes"],
            )
        except session_store.SessionStoreCommitUnknown:
            rec.degraded_actors = old_degraded
            mark_auto_persistence_error(rec)
            raise internal_api_error()
        except Exception:
            rec.degraded_actors = old_degraded
            raise internal_api_error()
        with rec.state_lock:
            rec.engine = candidate
            rec.runtime = new_runtime
            rec.idempotency_ledger = new_ledger
            rec.auto_status = final_auto_status
            rec.auto_terminal_type = final_terminal_type
            rec.auto_last_error = final_auto_error
            rec.my_hands_in_round = hands_used
            rec.degraded_actors = degraded_now
            rec.clauses = candidate_clauses
            rec.clause_phase = candidate_phase
            rec.clause_round = candidate_round
            rec.current_clause_index = candidate_index
            rec.clause_motion = candidate_motion
            rec.side_talks = candidate_slips
            # 12/15（W17）：AI 在回合里接受了朝美单，flag 与账本同一次事务提交。
            rec.flags = side_talk_used_flags(rec.flags, candidate_slips)
            rec.relationships = settled["relationships"]
            rec.relationship_changes = settled["relationship_changes"]
        return state
    finally:
        rec.mutation_lock.release()


def run_action_dispatch(
    rec: SessionRecord, payload: Any, idempotency_key: str | None = None
) -> dict:
    if is_multipart(rec):
        return run_seat_turn(rec, payload, auto=False, idempotency_key=idempotency_key)
    return run_turn(rec, payload, False, idempotency_key)


# ---------------------------------------------------------------------------
# 12/12 阶段七（W5）：冻结期与签署期的自动推进
#
# 条款流程里有两个阶段「没有回合可推」：
#   · voting：全员各投一票，没有先后顺序；
#   · final_review / signing：全员各表一次态，也没有先后顺序。
# 纯自动局（以及其余席位的 AI）如果不在这两个阶段出手，整局就会停在表决门口
# ——这正是 W3 起 `test_auto_mode_can_run_all_six_seats_to_terminal` 被标 xfail
# 的原因。`/auto_step` 因此在这两个阶段改为「替未表态的 AI 席位表态」：
# 一次调用走完所有 AI 席位，剩下的只有玩家自己；玩家不表态就永远结算不了，
# 这不是可以在服务端替他决定的事。
# ---------------------------------------------------------------------------
CLAUSE_VOTE_PENDING_DETAIL = (
    "当前条款表决还差部分席位投票：AI 席位已经投完，请代表本方投票（/vote）。"
)
SIGNING_PENDING_DETAIL = (
    "最终协议还差部分席位表态：AI 席位已经签完，请代表本方签署或拒签（/sign）。"
)


def auto_acting_seats(rec: SessionRecord) -> list[str]:
    """可以替它自动表态的席位：自动局全员，否则除玩家外的全部席位。

    ``degraded_actors``（在线 AI 失败降级为离线策略的席位）本来就不是玩家，
    已经在返回值里；玩家席位只有在 ``play_mode=auto``（纯自动推演）时才由服务端
    代打，与 ``/auto_step`` 的既有口径一致。
    """
    actors = session_actors(rec)
    if rec.play_mode == "auto":
        return list(actors)
    return [actor for actor in actors if actor != rec.my_actor]


def auto_vote_turn(rec: SessionRecord) -> dict:
    """冻结期的一次自动推进：替所有未投票的 AI 席位投完当前这一票。

    逐席走 ``cast_vote``，与手投**完全同一条路**：票绑 ballot、不可改、投满自动
    结算并推进下一条款。不另写一套「批量记账」，否则票的真值会出现第二份。
    """
    check_auto_gate(rec, rec.engine)
    with rec.state_lock:
        clauses = copy.deepcopy(rec.clauses)
        scenario = copy.deepcopy(rec.engine.scenario)
    index = clause_flow.voting_index(clauses)
    if index is None:
        raise ApiError(
            409, "ROUND_LOCKED", CLAUSE_NOT_VOTING_DETAIL,
            extra={"engine_error": "CLAUSE_NOT_VOTING"},
        )
    clause = clauses[index]
    seats = auto_acting_seats(rec)
    pending = [seat for seat in seats if seat not in (clause.get("votes") or {})]
    if not pending:
        raise ApiError(
            409, "ROUND_LOCKED", CLAUSE_VOTE_PENDING_DETAIL,
            extra={
                "engine_error": "CLAUSE_VOTE_PENDING",
                "ballot_id": clause.get("ballot_id"),
            },
        )
    state: dict | None = None
    for seat in pending:
        with rec.state_lock:
            clauses_now = copy.deepcopy(rec.clauses)
        index_now = clause_flow.voting_index(clauses_now)
        if index_now is None:
            break
        current = clauses_now[index_now]
        if seat in (current.get("votes") or {}):
            continue
        # W16：AI 投票要读自身未结的票类义务——按约投赞成，票类义务才记 honored。
        obligations = side_talk_own_obligations(rec, seat)
        value = ai_ballot_value(
            scenario,
            current["clause_id"],
            current.get("draft_value"),
            seat,
            obligations=obligations,
        )
        state = cast_vote(rec, seat, value)
        if rec.engine.state.status != "active" or rec.engine.state.phase == "ended":
            break
    if state is None:
        return project_state(rec)
    return state


def auto_sign_turn(rec: SessionRecord) -> dict:
    """最终确认 / 签署期的一次自动推进：替未表态的 AI 席位签署或拒签。

    拒签是 PRD §8.3 允许的动作：`agree=False` 只让结局按「部分签署」计算，
    不回滚任何已锁定的条款。逐席走 ``sign_agreement``，全部席位表态后由那里
    统一求结局。
    """
    check_auto_gate(rec, rec.engine)
    with rec.state_lock:
        clauses = copy.deepcopy(rec.clauses)
        signatures = copy.deepcopy(rec.signatures)
        refusals = copy.deepcopy(rec.sign_refusals)
        scenario = copy.deepcopy(rec.engine.scenario)
        version = int(rec.engine.state.current_version or 0)
    if not clause_flow.all_locked(clauses):
        raise ApiError(
            409, "ROUND_LOCKED", CLAUSE_NOT_FINAL_DETAIL,
            extra={"engine_error": "CLAUSE_NOT_FINAL"},
        )
    seats = auto_acting_seats(rec)
    pending = [
        seat
        for seat in seats
        if signatures.get(seat) != version and seat not in refusals
    ]
    if not pending:
        raise ApiError(
            409, "ROUND_LOCKED", SIGNING_PENDING_DETAIL,
            extra={"engine_error": "SIGNING_PENDING"},
        )
    protocol = clause_flow.final_protocol(clauses, scenario)
    state: dict | None = None
    for seat in pending:
        with rec.state_lock:
            signatures_now = copy.deepcopy(rec.signatures)
            refusals_now = copy.deepcopy(rec.sign_refusals)
            version_now = int(rec.engine.state.current_version or 0)
        if signatures_now.get(seat) == version_now or seat in refusals_now:
            continue
        agree = ai_signs_agreement(scenario, protocol, seat)
        state = sign_agreement(rec, seat, version=version_now, agree=agree)
        if rec.engine.state.status != "active" or rec.engine.state.phase == "ended":
            break
    if state is None:
        return project_state(rec)
    return state


def auto_step_dispatch(rec: SessionRecord) -> dict:
    # 自动推演 = 历史复刻：有 meta.historical 的案例按 timeline + events 逐条回放，
    # 最后落到历史真结局。没有 historical 的案例（如 chip-2025 推演局）保留原
    # AI 对 AI 路径。接管本席后 play_mode 仍是 auto，但分支由 auto_status 控制。
    if rec.play_mode == "auto" and history_replay_plan(rec.engine.scenario) is not None:
        return history_auto_step(rec)
    # 冻结 / 签署期没有回合可推：改为替 AI 席位投票 / 表态（W5）。
    if rec.clauses:
        with rec.state_lock:
            clauses = copy.deepcopy(rec.clauses)
            engine_status = rec.engine.state.status
            engine_phase = rec.engine.state.phase
        if engine_status == "active" and engine_phase != "ended":
            if clause_flow.voting_index(clauses) is not None:
                return auto_vote_turn(rec)
            if clause_flow.all_locked(clauses):
                return auto_sign_turn(rec)
    if is_multipart(rec):
        return run_seat_turn(rec, auto=True)
    return run_turn(rec, auto=True)


# ---------------------------------------------------------------------------
# 自动推演 · 历史复刻（复刻局）
#
# 自动推演不再让 AI 自由谈判：有 meta.historical 的案例按「历史时间线 + 事件卡」
# 一条一拍地展示史实，最后用 meta.historical 的条款取值与历史结局收口。
# 轮次由历史条目数决定（不是场景原来的 max_rounds=8），因此六方 / 美法 / 联大
# 三个案例分别走 16 / 16 / 17 拍。没有历史真结局的案例不启用这条路径。
# ---------------------------------------------------------------------------
def history_replay_plan(scenario: dict | None) -> dict | None:
    """把案例的历史材料排成自动推演脚本；没有历史结局时返回 None。"""
    scenario = scenario if isinstance(scenario, dict) else {}
    spec = scenario.get("history_replay")
    if not isinstance(spec, dict):
        return None
    ending_id = spec.get("ending_id")
    terminal_type = spec.get("terminal_type")
    if not isinstance(ending_id, str) or not ending_id:
        return None
    if terminal_type not in TERMINAL_TYPES:
        return None
    beats: list[dict] = []
    order = 0
    for index, entry in enumerate(scenario.get("history_timeline") or []):
        if not isinstance(entry, dict):
            continue
        date = str(entry.get("date") or "")
        beats.append({
            "id": f"T{index + 1:02d}",
            "kind": "timeline",
            "date": date,
            "title": f"历史时间线 · {date}".rstrip(" ·"),
            "_order": order,
        })
        order += 1
    for entry in scenario.get("case_events") or []:
        if not isinstance(entry, dict):
            continue
        event_id = entry.get("event_id") or entry.get("id")
        if not isinstance(event_id, str) or not event_id:
            continue
        beats.append({
            "id": event_id,
            "kind": "event",
            "date": str(entry.get("date") or ""),
            "title": str(entry.get("title") or event_id),
            "_order": order,
        })
        order += 1
    if not beats:
        return None
    beats.sort(key=lambda item: (item["date"], item["_order"]))
    for index, beat in enumerate(beats):
        beat["round"] = index + 1
        beat.pop("_order", None)
    return {
        "ending_id": ending_id,
        "terminal_type": terminal_type,
        "clause_values": dict(spec.get("clause_values") or {}),
        "passed_clauses": {
            item for item in (spec.get("passed_clauses") or []) if isinstance(item, str)
        },
        "signatories": [
            item for item in (spec.get("signatories") or []) if isinstance(item, str)
        ],
        "beats": beats,
    }


def _history_apply_beat(
    candidate: RulesEngine,
    beat: dict,
    actors: list[str],
    my_actor: str,
    opponent_actor: str,
) -> None:
    """结算一拍历史条目：把对应事件卡的指数变化写进公开事件（可被事件卡投影读到）。"""
    cards = {card["id"]: card for card in neg_events.history_cards(candidate.scenario)}
    card = cards.get(beat["id"]) or {}
    try:
        changes = (
            neg_events.resolve_effects(card, actors, my_actor, opponent_actor)
            if card else []
        )
    except neg_events.EffectConfigError:
        changes = []
    if not changes:
        marker = my_actor if my_actor in actors else (actors[0] if actors else my_actor)
        changes = [(marker, "interest", 0)]
    candidate.state.apply_index_changes(
        changes,
        reason=neg_events.SOURCE_PREFIX + beat["id"],
        source="event",
        round_no=int(candidate.state.round),
    )


def _history_finalize_clauses(
    scenario: dict,
    plan: dict,
    actors: list[str],
    round_no: int,
) -> tuple[list[dict], list[dict]]:
    """按历史最终条款组出已锁定条款：通过的条款投 yes，其余按现状维持。"""
    names = clause_flow.clause_names(scenario)
    clause_ids = clause_flow.clause_ids(scenario)
    version_map = clause_flow.proposal_versions(scenario, [])
    clause_defs = [
        clause for clause in (scenario.get("clauses") or [])
        if isinstance(clause, dict) and isinstance(clause.get("name"), str)
    ]
    states = clause_flow.initialize(scenario)
    events: list[dict] = []
    for index, name in enumerate(names):
        target = plan["clause_values"].get(name)
        if target is None and index < len(clause_defs):
            target = clause_defs[index].get("initial")
        clause_id = clause_ids[index] if index < len(clause_ids) else name
        version = int(version_map.get(clause_id, 0))
        states, opened = clause_flow.freeze_and_open(
            states,
            scenario,
            index,
            draft_value=target,
            proposal_version=version,
            global_round=round_no,
            clause_round=1,
            reason="cap",
        )
        events.extend(opened)
        passed = name in plan["passed_clauses"]
        vote = "yes" if passed else "no"
        for actor in actors:
            states = clause_flow.cast_vote(states, index, actor, vote)
        result = tally_vote(
            {actor: vote for actor in actors}, actors, scenario.get("vote_rule")
        )
        states, settled = clause_flow.settle_ballot(
            states, scenario, index, result=result, global_round=round_no
        )
        events.append(settled)
    return states, events


def history_auto_step(rec: SessionRecord) -> dict:
    if not rec.mutation_lock.acquire(blocking=False):
        raise ApiError(
            409, "SESSION_BUSY",
            "本会话有另一轮正在处理，请稍后重试；本次未推进。",
            extra={"retry_after": 1},
        )
    try:
        with rec.state_lock:
            engine = rec.engine
            runtime = rec.runtime
            ledger = copy.deepcopy(rec.idempotency_ledger)
            clauses_now = copy.deepcopy(rec.clauses)
            clause_phase = rec.clause_phase
            clause_round = rec.clause_round
            clause_index = rec.current_clause_index
            motion = copy.deepcopy(rec.clause_motion)
            side_talks = copy.deepcopy(rec.side_talks)
            relationships = copy.deepcopy(rec.relationships)
            rel_changes = copy.deepcopy(rec.relationship_changes)
            hands = rec.my_hands_in_round
            signatures = copy.deepcopy(rec.signatures)
            flags = copy.deepcopy(rec.flags)
        check_auto_gate(rec, engine)
        plan = history_replay_plan(engine.scenario)
        if plan is None:
            raise ApiError(409, "AUTO_STATUS_ERROR", AUTO_STATUS_ERROR_DETAIL)
        candidate = restore_engine(engine)
        actors = session_actors(rec)
        total = len(plan["beats"])
        round_no = max(1, min(int(candidate.state.round or 1), total))
        beat = plan["beats"][round_no - 1]
        _history_apply_beat(
            candidate, beat, actors, rec.my_actor, rec.opponent_actor
        )
        final_status: AutoStatus = "paused"
        final_terminal: str | None = None
        final_error: AutoError | None = None
        if round_no >= total:
            states, clause_events = _history_finalize_clauses(
                candidate.scenario, plan, actors, round_no
            )
            candidate.state.public_events.extend(clause_events)
            protocol = clause_flow.final_protocol(states, candidate.scenario)
            offers = [
                Offer(
                    action_id=f"history-offer-{index}",
                    actor=actor,
                    version=index,
                    clauses=copy.deepcopy(protocol["clauses"]),
                    created_round=round_no,
                    kind="offer",
                )
                for index, actor in enumerate(actors, start=1)
            ]
            candidate.state.offers = offers
            candidate.state.current_version = len(offers)
            candidate.state.agreement = Offer(
                action_id="history-replay-agreement",
                actor="moderator",
                version=len(offers),
                clauses=copy.deepcopy(protocol["clauses"]),
                created_round=round_no,
                kind="agreement",
                conditions=[],
            )
            candidate.state.open_issues = []
            candidate.state.action_points = len(actors)
            signers = [
                item for item in plan["signatories"] if item in actors
            ] or list(actors)
            signatures = {item: len(offers) for item in signers}
            candidate.state.signatures = copy.deepcopy(signatures)
            candidate.state.votes = {}
            rec.signatures = copy.deepcopy(signatures)
            candidate.finish(plan["terminal_type"])
            finalize_ending(rec, candidate, clauses=states, side_talks=side_talks)
            rec.ending_id = plan["ending_id"]
            flags = copy.deepcopy(candidate.state.flags)
            clauses_now = states
            clause_phase = "terminal"
            clause_round = clause_flow.MAX_ROUNDS_PER_CLAUSE
            clause_index = max(0, len(states) - 1)
            final_status = "done"
            final_terminal = (
                candidate.state.terminal.get("type")
                if isinstance(candidate.state.terminal, dict)
                else plan["terminal_type"]
            )
        else:
            candidate.state.round = round_no + 1
            candidate.state.action_points = len(actors)
        state = project_engine_state(
            rec,
            candidate,
            runtime,
            hands,
            clauses=clauses_now,
            clause_phase=clause_phase,
            clause_round=clause_round,
            current_clause_index=clause_index,
            side_talks=side_talks,
            relationships=relationships,
            relationship_changes=rel_changes,
        )
        json.dumps(state, ensure_ascii=False)
        try:
            persist_session(
                rec,
                candidate,
                runtime,
                ledger,
                final_status,
                final_terminal,
                final_error,
                hands,
                clauses=clauses_now,
                clause_phase=clause_phase,
                clause_round=clause_round,
                current_clause_index=clause_index,
                clause_motion=motion,
                clause_motion_set=True,
                side_talks=side_talks,
                relationships=relationships,
                relationship_changes=rel_changes,
            )
        except session_store.SessionStoreCommitUnknown:
            raise internal_api_error()
        except Exception:
            raise internal_api_error()
        with rec.state_lock:
            rec.engine = candidate
            rec.idempotency_ledger = ledger
            rec.auto_status = final_status
            rec.auto_terminal_type = final_terminal
            rec.auto_last_error = final_error
            rec.my_hands_in_round = hands
            rec.clauses = clauses_now
            rec.clause_phase = clause_phase
            rec.clause_round = clause_round
            rec.current_clause_index = clause_index
            rec.clause_motion = motion
            rec.side_talks = side_talks
            rec.relationships = relationships
            rec.relationship_changes = rel_changes
            rec.signatures = signatures
            rec.flags = flags
        return state
    finally:
        rec.mutation_lock.release()


class CreateSessionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    # 旧契约：scenario_id + agent；3.1 新契约：case_id + player_seat + mode + ai_mode。
    scenario_id: str | None = None
    agent: str | None = None
    scenario_path: str | None = None
    case_id: str | None = None
    player_seat: str | None = None
    mode: Literal["join", "auto"] = "join"
    ai_mode: Literal["online", "offline", "auto"] = "auto"

    @model_validator(mode="after")
    def validate_request_mode(self):
        # 案例请求不强迫携带旧字段；旧请求仍保持 scenario_id/agent 必填。
        if self.case_id is None and (self.scenario_id is None or self.agent is None):
            raise ValueError("旧建局模式必须同时提供 scenario_id 和 agent；案例建局请提供 case_id。")
        return self


class ForkRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    at_version: int | None = None
    at_action_id: str | None = None


class VoteRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    # 冻结单用 party_id；C 的旧接口用 party；两种都认，语义相同。
    party_id: str | None = None
    party: str | None = None
    vote: Literal["yes", "no", "abstain"]
    # 12/12（W4）：票绑当前条款的表决。带错 id（客户端拿的是别的文本）直接 409；
    # 不带也按当前唯一开着的表决记，兼容旧前端。
    ballot_id: str | None = None
    base_version: int | None = None
    client_action_id: str | None = None

    @model_validator(mode="after")
    def validate_party(self):
        if not (self.party_id or self.party):
            raise ValueError("必须提供 party_id（或兼容字段 party）。")
        if self.party_id and self.party and self.party_id != self.party:
            raise ValueError("party_id 与 party 不一致。")
        return self


class ClauseMotionRequest(BaseModel):
    """结束当前条款谈判的动议（12/12 起：条款不再固定 5 轮）。"""

    model_config = ConfigDict(extra="forbid")
    party_id: str | None = None
    party: str | None = None

    @model_validator(mode="after")
    def validate_party(self):
        if not (self.party_id or self.party):
            raise ValueError("必须提供 party_id（或兼容字段 party）。")
        if self.party_id and self.party and self.party_id != self.party:
            raise ValueError("party_id 与 party 不一致。")
        return self


class SignRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    party_id: str | None = None
    party: str | None = None
    # version = 文本版本（current_version）；base_version = 行动数基线（可选）。
    version: int | None = None
    base_version: int | None = None
    client_action_id: str | None = None
    # 12/12（W5）：最终协议的签署门。true = 签署（默认，兼容旧前端），
    # false = 明确拒签——拒签不回滚已锁定条款，只让结局按「部分签署」计算。
    agree: bool = True

    @model_validator(mode="after")
    def validate_party(self):
        if not (self.party_id or self.party):
            raise ValueError("必须提供 party_id（或兼容字段 party）。")
        if self.party_id and self.party and self.party_id != self.party:
            raise ValueError("party_id 与 party 不一致。")
        return self


class SideTalkRequest(BaseModel):
    """暗线交易单的一个动作（阶段八 W7，PRD §8 的请求体）。

    ``terms`` 刻意不收窄成模型：契约层要把「一段自由文本承诺」明确判为不可判定
    （``darkline_contract.validate_terms`` 有专门文案），pydantic 先挡掉只会剩下
    一句「字段不合法」。``party_id`` / ``party`` 是可选的兼容字段——PRD 的请求体
    不带席位，席位由建局玩家或 ``viewer`` 查询参数决定。
    """

    model_config = ConfigDict(extra="forbid")
    action: Literal["propose", "counter", "accept", "reject"]
    # propose 必填：对方席位。counter / accept / reject 不读它。
    target: str | None = None
    # counter / accept / reject 必填：要回应的那张单。
    slip_id: str | None = None
    # propose / counter 必填：双方义务；accept / reject 不允许带。
    terms: Any = None
    party_id: str | None = None
    party: str | None = None
    base_version: int | None = None
    client_action_id: str | None = None

    @model_validator(mode="after")
    def validate_party(self):
        if self.party_id and self.party and self.party_id != self.party:
            raise ValueError("party_id 与 party 不一致。")
        return self


app = FastAPI(title="谈判 HTTP API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(ApiError)
async def api_error_handler(request: Request, exc: ApiError) -> JSONResponse:
    content = {"error": exc.error, "detail": exc.detail}
    if exc.extra:
        content.update(exc.extra)
    # VERSION_CONFLICT 的 current_state 与 GET /state 走同一个投影模型，
    # 否则错误体里会少掉响应模型补的可空字段（如 evidence.quote），
    # 前端换基线时会看到两份“看起来不一样”的状态。
    if isinstance(content.get("current_state"), dict):
        try:
            content["current_state"] = StateProjection.model_validate(
                content["current_state"]
            ).model_dump(mode="json", exclude_unset=True)
        except Exception:
            pass
    return JSONResponse(status_code=exc.status_code, content=content)


@app.exception_handler(RequestValidationError)
async def validation_error_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    errors = exc.errors()
    for err in errors:
        if err.get("type") == "json_invalid":
            return JSONResponse(
                status_code=400,
                content={"error": "INVALID_JSON", "detail": "请求体不是合法 JSON。"},
            )
    parts = []
    for err in errors[:3]:
        loc = ".".join(str(x) for x in err.get("loc", []) if x != "body") or "请求体"
        err_type = err.get("type", "")
        if err_type == "missing":
            parts.append(f"缺少字段 {loc}")
        elif err_type == "extra_forbidden":
            parts.append(f"存在不允许的额外字段 {loc}")
        elif err_type == "string_type":
            parts.append(f"字段 {loc} 必须是字符串")
        else:
            parts.append(f"字段 {loc} 不合法（{err.get('msg', '')}）")
    detail = "；".join(parts) if parts else "请求参数校验失败"
    return JSONResponse(
        status_code=422,
        content={"error": "INVALID_REQUEST", "detail": detail + "。"},
    )


@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request: Request, exc: StarletteHTTPException) -> JSONResponse:
    if exc.status_code == 404:
        return JSONResponse(
            status_code=404,
            content={"error": "NOT_FOUND", "detail": "请求的路径不存在。"},
        )
    if exc.status_code == 405:
        return JSONResponse(
            status_code=405,
            content={"error": "METHOD_NOT_ALLOWED", "detail": "该路径不支持此 HTTP 方法。"},
            headers=getattr(exc, "headers", None),
        )
    return JSONResponse(
        status_code=exc.status_code,
        content={"error": "HTTP_ERROR", "detail": str(exc.detail)},
        headers=getattr(exc, "headers", None),
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    # 对外只回笼统文案；栈打到 stderr，否则真机上一个 500 完全没法查。
    traceback.print_exception(type(exc), exc, exc.__traceback__)
    return JSONResponse(
        status_code=500,
        content={"error": "INTERNAL_ERROR", "detail": "服务内部错误，请稍后重试。"},
    )


@app.get("/")
def health() -> dict:
    # mode 让前端在建局前就能判断「有没有 Key」：起手式选「自动推演」时，
    # 没 Key 就改播引擎录制的一局（离线对手的 auto_step 也能跑，但没有报价板的
    # 导演脚本可看，评审看到的是一手一手的自动结算，不如回放清楚）。
    return {"status": "ok", "mode": detect_mode()}


@app.get("/cases")
def list_cases() -> dict:
    """案例库索引（project/cases/index.json）。

    前端起手式只读这一份；没有数据就返回 404，让前端显示「案例库未就绪」，
    不再静默回落到某个内置场景。
    """
    path = CASES_DIR / "index.json"
    if not path.exists():
        raise ApiError(404, "CASES_NOT_FOUND", "案例库索引不存在。")
    try:
        return json.loads(path.read_text(encoding="utf-8-sig"))
    except (OSError, UnicodeError, json.JSONDecodeError) as exc:
        raise ApiError(500, "CASES_CORRUPT", f"案例库索引无法读取：{exc}")


def _asset_file(root: Path, asset_path: str) -> Path:
    """把 URL 里的相对资源路径安全地解析到指定根目录下。"""
    base = root.resolve()
    target = (base / asset_path).resolve()
    try:
        target.relative_to(base)
    except ValueError:
        raise ApiError(404, "ASSET_NOT_FOUND", "资源不存在。")
    if not target.is_file():
        raise ApiError(404, "ASSET_NOT_FOUND", "资源不存在。")
    return target


@app.get("/cases/{case_id}/assets/{asset_path:path}")
def case_asset(case_id: str, asset_path: str):
    """案例包内的插画等静态资源（事件卡 ``art`` 指向这里）。"""
    if not re.fullmatch(r"[a-z0-9-]+", case_id):
        raise ApiError(400, "INVALID_CASE_ID", "case_id 只能包含小写字母、数字和连字符。")
    target = _asset_file(CASES_DIR / case_id / "assets", asset_path)
    return FileResponse(target)


@app.get("/common-assets/{asset_path:path}")
def common_asset(asset_path: str):
    """案例通用事件池的插画（``cases/events_common_assets``）。"""
    target = _asset_file(CASES_DIR / "events_common_assets", asset_path)
    return FileResponse(target)


@app.get("/cases/{case_id}/briefing")
def case_briefing(case_id: str, viewer: str = Query("", description="查看者 party_id；为空则只返回公开档案")) -> dict:
    """谈判前简报投影：背景 + 时间线 + 各方公开档案 + 本人机密页。

    私牌只在 viewer 等于该 party_id 时返回；其他人一律只看 public。
    briefing.md 不能直接下发，必须走这个投影。
    """
    data = load_case(case_id)
    valid_viewers = {
        party.get("party_id")
        for party in data.get("parties") or []
        if isinstance(party, dict)
    }
    if viewer and viewer not in valid_viewers:
        raise ApiError(400, "INVALID_VIEWER", "viewer 必须是本案例的 party_id。")
    parties = []
    for party in data.get("parties") or []:
        entry = {
            "party_id": party.get("party_id"),
            "name": party.get("name"),
            "role_label": party.get("role_label"),
            "public": party.get("public") or {},
        }
        if viewer and viewer == party.get("party_id"):
            entry["private"] = party.get("private") or {}
        parties.append(entry)
    return {
        "case_id": data.get("meta", {}).get("case_id"),
        # 自动推演的复刻脚本（历史真结局 + 最终条款）只留给服务端；谈判前简报
        # 不下发，避免手动局提前拿到「答案」。
        "meta": {
            key: value
            for key, value in (data.get("meta") or {}).items()
            if key != "historical"
        },
        "background": data.get("background") or "",
        "timeline": data.get("timeline") or [],
        "sources": briefing_sources(data),
        "issues": briefing_issues(data),
        "parties": parties,
        "viewer": viewer,
    }


@app.get("/cases/{case_id}/gallery")
def case_gallery(case_id: str) -> dict:
    """图鉴公开定义；求值 condition 与私牌不下发，解锁状态仍由前端按 case_id 存储。"""
    data = load_case(case_id)
    fields = ("ending_id", "title", "type", "summary", "epilogue", "unlock_hint", "rarity")
    endings = [
        {key: copy.deepcopy(ending[key]) for key in fields if key in ending}
        for ending in data.get("endings") or []
        if isinstance(ending, dict)
    ]
    meta = data.get("meta") or {}
    public_meta_fields = ("case_id", "title", "type", "case_type_label", "timeframe", "decision_point")
    return {
        "case_id": case_id,
        "meta": {key: copy.deepcopy(meta[key]) for key in public_meta_fields if key in meta},
        "decision_nodes": copy.deepcopy(meta.get("decision_nodes") or []),
        "endings": endings,
    }


# ---------------------------------------------------------------------------
# AI 语音合成探针与代理骨架（前端 multipartyVoice.js 的通道 B）
#
# 前端启动时 GET /tts 探一次：只有明确拿到 mode=ai 才切到火山引擎；未配置凭证、
# 请求失败等任何异常都静默回落到浏览器 speechSynthesis，不阻断谈判主流程。
# ---------------------------------------------------------------------------
TTS_PROVIDER = "volcengine-seed-tts"
TTS_MISSING_CREDENTIAL_DETAIL = "未配置 VOLC_TTS_APPID / VOLC_TTS_TOKEN，自动使用浏览器系统音色。"


def _tts_credentials() -> tuple[str, str]:
    app_id = os.getenv("VOLC_TTS_APPID") or os.getenv("VOLCENGINE_TTS_APPID") or ""
    token = os.getenv("VOLC_TTS_TOKEN") or os.getenv("VOLCENGINE_TTS_TOKEN") or ""
    return app_id, token


@app.get("/tts")
def tts_status() -> dict:
    """AI 语音合成状态探针。"""
    app_id, token = _tts_credentials()
    enabled = bool(app_id and token)
    return {
        "mode": "ai" if enabled else "system",
        "available": enabled,
        "provider": TTS_PROVIDER,
        "reason": "" if enabled else TTS_MISSING_CREDENTIAL_DETAIL,
    }


@app.post("/tts")
async def tts_synthesize() -> JSONResponse:
    """AI 语音合成代理（骨架）。

    endpoint、鉴权方式、音色 ID 与音频编码以火山引擎官方文档为准；当前只保证
    「未配置时明确降级」，前端收到非 2xx 会静默改用系统音色。
    """
    app_id, token = _tts_credentials()
    if not (app_id and token):
        return JSONResponse(
            status_code=503,
            content={
                "error": "TTS_NOT_CONFIGURED",
                "mode": "system",
                "detail": "未配置火山语音凭证，自动降级到系统音色。",
            },
        )
    return JSONResponse(
        status_code=501,
        content={
            "error": "TTS_NOT_IMPLEMENTED",
            "mode": "system",
            "detail": "火山鉴权与音色映射待按官方文档接入。",
        },
    )


@app.post(
    "/session",
    response_model=StateProjection,
    response_model_exclude_unset=True,
    responses={
        400: {"model": ErrorEnvelope, "description": "场景或对手不合法"},
        422: {"model": ErrorEnvelope, "description": "请求体校验失败"},
    },
)
def create_session_endpoint(req: CreateSessionRequest) -> dict:
    return create_session(req)


# ---------------------------------------------------------------------------
# 按议题现生成场景（起手式里没有现成场景数据的那几个议题）
#
# 编译器属于 B（scenario agent v2）。这里只做三件事：延迟导入、把生成的场景
# 落到 runtime/compiled/、用同一个 create_session 建会话。离线/无 Key 时
# compile_scenario 会抛 stage="llm" 的错，统一变成 503，前端据此提示改用固定场景。
# ---------------------------------------------------------------------------
SCENARIO_AGENT_DIR = BASE_DIR / "scenario agent v2"
COMPILED_DIR = BASE_DIR / "runtime" / "compiled"

COMPILE_ERRORS = {
    422: {"model": ErrorEnvelope, "description": "议题没有可谈区间（SCENARIO_NOT_NEGOTIABLE）"},
    503: {"model": ErrorEnvelope, "description": "场景编译器不可用或缺模型 Key（SCENARIO_COMPILE_FAILED）"},
}


class CompileSessionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    topic: str
    agent: str = "us"


def _ensure_scenario_agent_importable() -> None:
    """让 `agent.scenario` 能被导入。

    坑：引擎目录里也有一个 `agent` 包（`agent/audit`），而且它先被引擎导入，
    于是 `sys.modules['agent'].__path__` 被钉在引擎目录上，光加 sys.path 没用。
    这里把 B 的 `agent/` 目录追加进同一个包的 __path__，两个包共存。
    """
    extra = str(SCENARIO_AGENT_DIR / "agent")
    if str(SCENARIO_AGENT_DIR) not in sys.path:
        sys.path.insert(0, str(SCENARIO_AGENT_DIR))
    try:
        import agent as agent_pkg  # noqa: F401 - 只是为了拿到已加载的包对象
    except ImportError:
        return
    package_path = getattr(agent_pkg, "__path__", None)
    if package_path is not None and extra not in list(package_path):
        package_path.append(extra)


def _compile_fallback_extra() -> dict:
    """编译失败时随错误一起给前端一个可用的内置场景 id。

    前端拿到就退回默认芯片场景并把话说明白（「该议题暂无内置场景」），
    比直接甩一句「场景搭建失败」体面——评审点任何议题都还能继续演。
    """
    default_id = default_scenario_id()
    return {"fallback_scenario_id": default_id} if default_id else {}


def compile_scenario_for_topic(topic: str) -> dict:
    text = (topic or "").strip()
    if not text:
        raise ApiError(422, "INVALID_TOPIC", "topic 不能为空。")
    _ensure_scenario_agent_importable()
    try:
        from agent.scenario.compiler import ScenarioCompileError, compile_scenario
    except Exception as exc:  # 包缺失、依赖缺失都归到这里
        raise ApiError(
            503, "SCENARIO_AGENT_UNAVAILABLE",
            f"场景编译器不可用：{type(exc).__name__}。",
            extra=_compile_fallback_extra(),
        )
    try:
        result = compile_scenario(text, mode="auto")
    except ScenarioCompileError as exc:
        status = 503 if getattr(exc, "stage", "") == "llm" else 422
        extra = {"fail_reason": "场景生成失败，请改用固定议题"}
        if status == 503:
            extra.update(_compile_fallback_extra())
        raise ApiError(
            status, "SCENARIO_COMPILE_FAILED", str(exc),
            extra=extra,
        )
    if result.scenario is None:
        raise ApiError(
            422, "SCENARIO_NOT_NEGOTIABLE",
            "该议题算下来没有可谈区间，换一个更具体的说法再试。",
            extra={"fail_reason": "没有可谈区间"},
        )
    return result.scenario.to_dict()


@app.post(
    "/session/compile",
    response_model=StateProjection,
    response_model_exclude_unset=True,
    responses=COMPILE_ERRORS,
)
def compile_session_endpoint(req: CompileSessionRequest) -> dict:
    scenario = compile_scenario_for_topic(req.topic)
    scenario_id = scenario.get("scenario_id")
    if not isinstance(scenario_id, str) or not scenario_id:
        raise ApiError(422, "SCENARIO_COMPILE_FAILED", "生成的场景缺少 scenario_id。")
    COMPILED_DIR.mkdir(parents=True, exist_ok=True)
    path = COMPILED_DIR / f"{scenario_id}-{uuid.uuid4().hex[:8]}.json"
    try:
        path.write_text(json.dumps(scenario, ensure_ascii=False, indent=2), encoding="utf-8")
    except OSError as exc:
        raise ApiError(500, "INTERNAL_ERROR", f"场景落盘失败：{exc}")
    return create_session(
        CreateSessionRequest(
            scenario_id=scenario_id,
            agent=req.agent,
            scenario_path=str(path),
        )
    )


# B 的场景服务（列表 / 详情 / 自检 / 依据检索）挂在 /api 前缀下，编译走上面的
# /session/compile。挂不上只影响 /api/*，不影响主接口，所以吞掉异常只打日志。
def _mount_scenario_router() -> None:
    _ensure_scenario_agent_importable()
    try:
        from agent.scenario.api import create_router

        app.include_router(create_router())
    except Exception as exc:  # noqa: BLE001 - 场景服务是可选的
        print(f"[warn] 场景 API 未挂载：{type(exc).__name__}: {exc}", file=sys.stderr)


_mount_scenario_router()


@app.get(
    "/session/{session_id}/state",
    response_model=StateProjection,
    response_model_exclude_unset=True,
    responses={404: {"model": ErrorEnvelope, "description": "会话不存在"}},
)
def state_endpoint(
    session_id: str,
    viewer: str = Query("", description="查看视角 party_id；为空则沿用建局玩家席位"),
) -> dict:
    rec = get_session(session_id)
    return project_state(rec, viewer or None)


@app.post(
    "/session/{session_id}/vote",
    response_model=StateProjection,
    response_model_exclude_unset=True,
    responses={
        400: {"model": ErrorEnvelope, "description": "INVALID_PARTY / INVALID_VOTE"},
        404: {"model": ErrorEnvelope, "description": "SESSION_NOT_FOUND"},
        409: {"model": ErrorEnvelope, "description": "ROUND_LOCKED / VERSION_CONFLICT / SESSION_BUSY"},
    },
)
def vote_endpoint(
    session_id: str,
    req: VoteRequest,
    viewer: str = Query("", description="代表哪个席位投票；缺省为建局玩家席位"),
) -> dict:
    """条款表决投票（12/12 起 W4）：只投当前冻结条款的唯一表决。

    请求体可带 ``ballot_id`` 把票钉在某一版文本上；不带就投当前开着的那一张。
    一席一票、投完不可改；全员投完后服务端自动结算并推进，**不写签署**。
    谈判中的表态走 ``/action``——没有冻结文本时这里一律 409 ``CLAUSE_NOT_VOTING``。
    """
    rec = get_session(session_id)
    party = req.party_id or req.party
    if party not in session_actors(rec):
        raise ApiError(400, "INVALID_PARTY", f"未知参与方 {party!r}，本局参与方为 {session_actors(rec)}。")
    if viewer:
        if resolve_viewer(rec, viewer) != party:
            raise ApiError(400, "INVALID_PARTY", "viewer 与 party_id 必须一致（只能代表本人席位投票）。")
    elif party != rec.my_actor:
        raise ApiError(400, "INVALID_PARTY", "只能代表本人席位投票；如需指定席位请带 viewer 参数。")
    return cast_vote(
        rec,
        party,
        req.vote,
        req.ballot_id,
        client_action_id=req.client_action_id,
        base_version=req.base_version,
    )


@app.post(
    "/session/{session_id}/clause/motion",
    responses={
        400: {"model": ErrorEnvelope, "description": "INVALID_PARTY"},
        404: {"model": ErrorEnvelope, "description": "SESSION_NOT_FOUND"},
        409: {"model": ErrorEnvelope, "description": "CLAUSE_FROZEN / MOTION_PENDING / ROUND_LOCKED / SESSION_BUSY"},
    },
)
def clause_motion_endpoint(
    session_id: str,
    req: ClauseMotionRequest,
    viewer: str = Query("", description="代表哪个席位提动议；缺省为建局玩家席位"),
) -> dict:
    """提前结束当前条款谈判的动议（12/12 起条款不再固定 5 轮）。

    动议在**本轮末**结算：支持 = 发起人 + 最新正式报价已等于桌面文本的席位，
    达到 2/3 才冻结开票；未达到就作废，下一轮可再提。UI 入口归 W6，
    AI 主动提动议归 W12。
    """
    rec = get_session(session_id)
    party = req.party_id or req.party
    if party not in session_actors(rec):
        raise ApiError(400, "INVALID_PARTY", f"未知参与方 {party!r}，本局参与方为 {session_actors(rec)}。")
    if viewer:
        if resolve_viewer(rec, viewer) != party:
            raise ApiError(400, "INVALID_PARTY", "viewer 与 party_id 必须一致（只能代表本人席位提动议）。")
    elif party != rec.my_actor:
        raise ApiError(400, "INVALID_PARTY", "只能代表本人席位提动议；如需指定席位请带 viewer 参数。")
    return propose_clause_motion(rec, party)


@app.post(
    "/session/{session_id}/sign",
    response_model=StateProjection,
    response_model_exclude_unset=True,
    responses={
        400: {"model": ErrorEnvelope, "description": "INVALID_PARTY"},
        404: {"model": ErrorEnvelope, "description": "SESSION_NOT_FOUND"},
        409: {"model": ErrorEnvelope, "description": "ROUND_LOCKED / VERSION_CONFLICT / SESSION_BUSY"},
    },
)
def sign_endpoint(
    session_id: str,
    req: SignRequest,
    viewer: str = Query("", description="代表哪个席位签署；缺省为建局玩家席位"),
) -> dict:
    """签署最终协议 / 签署当前文本（12/12 W5）。

    谈判期：记录「本人签了当前报价版本」，不触发终局（旧行为）。
    最终确认 / 签署期：进入签署门——``agree=true`` 签约，``agree=false`` 拒签；
    全部席位表态后本局自动按「条款组合 + 签署」求结局。
    """
    rec = get_session(session_id)
    party = req.party_id or req.party
    if party not in session_actors(rec):
        raise ApiError(400, "INVALID_PARTY", f"未知参与方 {party!r}，本局参与方为 {session_actors(rec)}。")
    if viewer:
        if resolve_viewer(rec, viewer) != party:
            raise ApiError(400, "INVALID_PARTY", "viewer 与 party_id 必须一致（只能代表本人席位签署）。")
    elif party != rec.my_actor:
        raise ApiError(400, "INVALID_PARTY", "只能代表本人席位签署；如需指定席位请带 viewer 参数。")
    return sign_agreement(
        rec,
        party,
        req.version,
        client_action_id=req.client_action_id,
        base_version=req.base_version,
        agree=req.agree,
    )


@app.post(
    "/session/{session_id}/side_talk",
    response_model=StateProjection,
    response_model_exclude_unset=True,
    responses={
        400: {"model": ErrorEnvelope, "description": "INVALID_PARTY / INVALID_TERMS / SIDE_TALK_DISABLED"},
        404: {"model": ErrorEnvelope, "description": "SESSION_NOT_FOUND / SLIP_NOT_FOUND"},
        409: {
            "model": ErrorEnvelope,
            "description": (
                "SLIP_NOT_YOUR_TURN / SLIP_HANDS_EXCEEDED / SLIP_CLOSED / "
                "SIDE_TALK_LIMIT（带 limit）/ SLIP_TARGET_CLOSED / "
                "ROUND_LOCKED / VERSION_CONFLICT / SESSION_BUSY"
            ),
        },
        422: {"model": ErrorEnvelope, "description": "INVALID_REQUEST"},
    },
)
def side_talk_endpoint(
    session_id: str,
    req: SideTalkRequest,
    viewer: str = Query("", description="代表哪个席位发起 / 回应；缺省为建局玩家席位"),
) -> dict:
    """暗线交易单（阶段八 W7 / W8 / W9）：发起 / 还价 / 接受 / 拒绝。

    一张单只有双方能看见、只有轮到的那个席位能答；接受之后不能再改口，
    拒绝与谈崩也不能复活。W8 起发起还要过四条额度（每人每全局轮 1 次、同一对席位
    1 条未完成谈判、同一对同一目标条款 1 条未结交易、每局共 24 条，统一报
    ``SIDE_TALK_LIMIT`` + ``limit``），并校验目标条款尚未冻结 / 表决（发起与接受
    各一次，``SLIP_TARGET_CLOSED``）。W9 的收尾（``expired`` / ``rejected(timeout)``）
    不在这条路径上写：它们由 ``/action``、``/vote``、``/sign`` 里的事件扫描落账，
    所以这里永远读不到一张「刚被超时」的单再改第二次。
    """
    rec = get_session(session_id)
    party = (
        req.party_id
        or req.party
        or (resolve_viewer(rec, viewer) if viewer else rec.my_actor)
    )
    if party not in session_actors(rec):
        raise ApiError(400, "INVALID_PARTY", f"未知参与方 {party!r}，本局参与方为 {session_actors(rec)}。")
    if viewer:
        if resolve_viewer(rec, viewer) != party:
            raise ApiError(400, "INVALID_PARTY", "viewer 与 party_id 必须一致（只能代表本人席位发起 / 回应）。")
    elif party != rec.my_actor:
        raise ApiError(400, "INVALID_PARTY", "只能代表本人席位发起 / 回应；如需指定席位请带 viewer 参数。")
    return side_talk_action(
        rec,
        party,
        req.action,
        target=req.target,
        slip_id=req.slip_id,
        terms=req.terms,
        client_action_id=req.client_action_id,
        base_version=req.base_version,
    )


@app.post(
    "/session/{session_id}/fork",
    response_model=StateProjection,
    response_model_exclude_unset=True,
    responses={
        400: {"model": ErrorEnvelope, "description": "at_version / at_action_id 不一致"},
        404: {"model": ErrorEnvelope, "description": "SESSION_NOT_FOUND"},
        409: {"model": ErrorEnvelope, "description": "VERSION_CONFLICT（该版本没有可用快照）"},
        422: {"model": ErrorEnvelope, "description": "INVALID_REQUEST"},
    },
)
def fork_endpoint(session_id: str, req: ForkRequest, request: Request) -> dict:
    return fork_session(
        get_session(session_id),
        req.at_version,
        req.at_action_id,
        request.headers.get(IDEMPOTENCY_HEADER),
    )


@app.get(
    "/session/{session_id}/compare",
    responses={
        400: {"model": ErrorEnvelope, "description": "两支会话不同源"},
        404: {"model": ErrorEnvelope, "description": "SESSION_NOT_FOUND"},
    },
)
def compare_endpoint(session_id: str, other: str) -> dict:
    return compare_sessions(get_session(session_id), get_session(other))


@app.post(
    "/session/{session_id}/takeover",
    response_model=AutoStatusResponse,
    responses={
        404: {"model": ErrorEnvelope, "description": "SESSION_NOT_FOUND"},
        409: {"model": AutoStatusResponse, "description": "SESSION_BUSY"},
    },
)
def takeover_endpoint(session_id: str) -> AutoStatusResponse:
    return takeover_session(get_session(session_id))


@app.get("/session/{session_id}/auto_status")
def auto_status_endpoint(session_id: str) -> AutoStatusResponse:
    return project_auto_status(get_session(session_id))


@app.get(
    "/session/{session_id}/negotiability",
    responses={404: {"model": ErrorEnvelope, "description": "SESSION_NOT_FOUND"}},
)
def session_negotiability_endpoint(session_id: str) -> dict:
    """建局时现算的 ZOPA 结论，前端进桌前查一次。

    只在「没有成交区间」时返回细节（哪条议题、双方硬红线、BATNA）——
    有交集的局只回 zopa_exists=true，否则等于开局前把双方底牌递给玩家。
    """
    get_session(session_id)
    payload = NEGOTIABILITY.get(session_id)
    if payload is None:
        return {"session_id": session_id, "negotiability": None}
    if payload.get("zopa_exists"):
        return {"session_id": session_id, "negotiability": {"zopa_exists": True}}
    return {"session_id": session_id, "negotiability": payload}


@app.post(
    "/session/{session_id}/action",
    response_model=StateProjection,
    response_model_exclude_unset=True,
    responses={
        400: {"model": ActionErrorResponse, "description": "INVALID_ACTION / INVALID_REQUEST"},
        404: {"model": ErrorEnvelope, "description": "SESSION_NOT_FOUND"},
        409: {"model": ActionErrorResponse, "description": "ROUND_LOCKED / VERSION_CONFLICT / SESSION_BUSY"},
        422: {"model": ErrorEnvelope, "description": "INVALID_REQUEST"},
        503: {"model": ActionErrorResponse, "description": "MODEL_UNAVAILABLE"},
        504: {"model": ActionErrorResponse, "description": "TIMEOUT"},
    },
)
async def action_endpoint(session_id: str, request: Request) -> dict:
    rec = get_session(session_id)
    try:
        payload = await request.json()
    except json.JSONDecodeError:
        raise ApiError(400, "INVALID_JSON", "请求体不是合法 JSON。")
    idempotency_key = request.headers.get(IDEMPOTENCY_HEADER)
    return await run_in_threadpool(
        run_action_dispatch, rec, payload, idempotency_key
    )


@app.post(
    "/session/{session_id}/check_move",
    responses={
        400: {"model": ErrorEnvelope, "description": "INVALID_REQUEST"},
        404: {"model": ErrorEnvelope, "description": "SESSION_NOT_FOUND"},
    },
)
def check_move_endpoint(session_id: str, payload: dict = Body(...)) -> dict:
    return check_move(get_session(session_id), payload)


@app.post(
    "/session/{session_id}/auto_step",
    response_model=StateProjection,
    response_model_exclude_unset=True,
    responses={
        404: {"model": ErrorEnvelope, "description": "SESSION_NOT_FOUND"},
        409: {"model": ErrorEnvelope, "description": "ROUND_LOCKED / AUTO_STATUS_ERROR / SESSION_BUSY"},
        503: {"model": ErrorEnvelope, "description": "MODEL_UNAVAILABLE"},
        504: {"model": ErrorEnvelope, "description": "TIMEOUT"},
    },
)
def auto_step_endpoint(session_id: str) -> dict:
    return auto_step_dispatch(get_session(session_id))


@app.post(
    "/session/{session_id}/debrief",
    responses={
        404: {"model": ErrorEnvelope, "description": "SESSION_NOT_FOUND"},
        409: {"model": ErrorEnvelope, "description": "DEBRIEF_NOT_AVAILABLE（带面向用户的 fail_reason）"},
        500: {"model": ErrorEnvelope, "description": "复盘生成失败（带 fail_reason）"},
    },
)
def debrief_endpoint(session_id: str) -> dict:
    rec = get_session(session_id)
    with rec.state_lock:
        engine = rec.engine
        try:
            debrief = debrief_for(engine, rec.my_actor)
            # 对外评价唯一出口：evaluate_for 会把他方 batna / net_gain /
            # better_than_batna 置 None，禁止直出 engine.evaluate()。
            evaluation = apply_learning_performance(
                rec, engine, evaluate_for(engine, rec.my_actor)
            )
        except IllegalDebriefAccess as exc:
            raise ApiError(
                409, "DEBRIEF_NOT_AVAILABLE", str(exc),
                extra={"fail_reason": "谈判尚未结束，复盘暂不可用"},
            )
        except Exception as exc:
            raise ApiError(
                500, "INTERNAL_ERROR", f"复盘生成失败：{type(exc).__name__}。",
                extra={"fail_reason": "复盘生成失败，请稍后重试"},
            )
    with rec.state_lock:
        # 12/12（W5）：最终总结——「修改 X / 维持现状 Y / 未采用 Z」与逐条款文本。
        # 逐条款局的最终协议只读条款状态，与 /state.clause.summary 同一份口径。
        clauses = copy.deepcopy(rec.clauses)
        scenario = rec.engine.scenario
        # 12/12（W13）：复盘三件套——全量账本、三统计、完整精确矩阵。终局闸门已由
        # debrief_for 把住，这里不再按 viewer 裁剪（D18 / PRD §9.5）：账本含被拒绝与
        # 谈崩的单，矩阵是每个席位之间的精确分值。
        side_talks = copy.deepcopy(rec.side_talks)
        relationships = copy.deepcopy(rec.relationships)
    ledger = side_talk_ledger(rec, side_talks)
    debrief["side_talk_ledger"] = ledger
    debrief["side_talk_stats"] = side_talk_stats(ledger)
    debrief["relationships"] = initial_relationships(session_actors(rec), relationships)
    if clauses:
        debrief["clause_summary"] = clause_summary_view(clauses)
        debrief["clause_protocol"] = (
            clause_flow.final_protocol(clauses, scenario)["rows"]
            if clause_flow.all_locked(clauses)
            else []
        )
    result = {"debrief": debrief, "evaluation": evaluation}
    json.dumps(result, ensure_ascii=False)
    return result


if __name__ == "__main__":
    import uvicorn

    # 直接 `python api.py` 时也要能用 key.txt，否则 README 里这条「等价」的命令
    # 会静默降级成离线对手（key.txt 只在 run_online.bat 那条路上被注入环境变量）。
    key = load_api_key_from_file()
    if detect_mode() == "online":
        print(f"[mode] online  - 对手由真模型生成（Key 长度 {len(key or '')}），每手约 4-5 秒")
    else:
        print("[mode] offline - 没读到 DEEPSEEK_API_KEY / key.txt，使用离线对手")

    # NEG_HOST 默认仍然只听本机；局域网试玩时用 NEG_HOST=0.0.0.0 让同网段设备访问。
    # NEG_PORT 默认 8765；防火墙只放行了别的 Python 时，可让本服务退到回环端口由转发器对外。
    host = (os.environ.get("NEG_HOST") or "127.0.0.1").strip() or "127.0.0.1"
    port = int((os.environ.get("NEG_PORT") or "8765").strip() or "8765")
    if host != "127.0.0.1":
        print(f"[net] 后端监听 {host}:{port} —— 同局域网设备可访问")
    else:
        print(f"[net] 后端监听 {host}:{port}（仅本机）")
    uvicorn.run(app, host=host, port=port)

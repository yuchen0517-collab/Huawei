"""谈判行动契约 v3（行动卡 12·17）：7 张行动卡、一手一张卡、报价板与卡牌联动。

本模块不修改、也不依赖 C 侧引擎的实现细节，只读取引擎已经写进
`NegotiationState` 的公开事实（`offers` / `public_events` / `round`）。
因此它可以脱离引擎单独运行、单独测试，也可以作为
`engine.validator.validate_action` 的前置一层直接插入。

口径
----
1. 除「宣布退出」(walk_away) 外，任何行动都必须挂 7 张行动卡之一。
2. 表明立场：非空且确有变化的 offer_patch → 新版本；空 patch 必须是
   statement，属于合法公开声明（计过渡），不是空转。
3. 条件交换：至少一条我方让步（offer_patch）+ 至少一条索取（asks）。
4. 战略沉默：action_type=silence，无发言、无条款、无版本；不计过渡。
5. 过渡行动：试探、公开承诺、建设性模糊、表明立场的无版本声明。
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Tuple

DEFAULT_REGISTRY = Path(__file__).resolve().with_name("card_registry.json")

OFFER_ACTIONS = ("offer", "counter_offer", "conditional_exchange", "final_offer")
# 会解除 pending 的行动：产生新版本、接受/拒绝或退出。
RESOLVING_ACTIONS = (
    "accept",
    "reject",
    "walk_away",
    "offer",
    "counter_offer",
    "conditional_exchange",
    "final_offer",
)

TRANSITION_FAMILIES = ("info", "promise")
TRANSITION_TYPES = ("probe", "statement")

ERRORS: Dict[str, str] = {
    "CARD_UNKNOWN": "未登记的卡牌。",
    "CARD_REQUIRED": "除宣布退出外，每一手都必须携带一张行动卡。",
    "CARD_ACTION_MISMATCH": "该卡牌不能用于此行动类型。",
    "CARD_REQUIRES_QUOTE_BOARD": "该卡牌必须走报价板并给出条款变更。",
    "CARD_FORBIDS_QUOTE_BOARD": "非报价类卡牌不得修改条款。",
    "CARD_COOLING": "该卡牌仍在冷却中。",
    "CARD_EXHAUSTED": "该卡牌本局使用次数已用尽。",
    "CARD_PAYLOAD_MISSING": "该卡牌缺少必要的载荷字段。",
    "CARD_PAYLOAD_FORBIDDEN": "该卡牌不允许携带载荷。",
    "CARD_PAYLOAD_INVALID": "卡牌载荷不合法。",
    "CARD_UNAVAILABLE": "当前条件下该卡牌不可用。",
    "ASKS_REQUIRED": "条件交换至少要向一方提出一条索取。",
    "ASKS_INVALID": "索取数组不合法。",
    "ASKS_TARGET_NOT_OTHER": "索取只能指向本场其他席位。",
    "ASKS_CLAUSE_NOT_DISCUSSING": "只能对当前待讨论/讨论中的条款提出索取。",
    "ASKS_NO_CHANGE": "索取值与目标席位当前立场相同，不计入交换。",
    "ASKS_DUPLICATE": "同一席位同一款只能提出一条索取。",
    "PENDING_RESPONSE_EXCEEDED": "必须对当前报价版本表态：接受、拒绝或反报价。",
    "SELF_REVISION_LOCKED": "对方尚未表态，不得自行改版。",
    "REPEAT_HOLD_FORBIDDEN": "无新信息时不得连续维持原报价。",
    "EMPTY_TURN": "该行动不会改变任何状态，属于空转回合。",
}


# ----------------------------------------------------------------------
# 载入与访问器（同时兼容 dataclass 状态与 dict 状态）
# ----------------------------------------------------------------------
def load_registry(path: Optional[str | Path] = None) -> dict:
    with open(path or DEFAULT_REGISTRY, "r", encoding="utf-8") as handle:
        return json.load(handle)


def _get(obj: Any, name: str, default: Any = None) -> Any:
    if isinstance(obj, dict):
        return obj.get(name, default)
    return getattr(obj, name, default)


def _fail(code: str, detail: str = "") -> Tuple[bool, str, str]:
    message = ERRORS.get(code, code)
    if detail:
        message = f"{message}{detail}"
    return False, code, message


def _ok() -> Tuple[bool, str, str]:
    return True, "", ""


def _parties(scenario: dict) -> List[str]:
    parties = scenario.get("parties", [])
    if isinstance(parties, dict):
        return list(parties.keys())
    return [party["id"] for party in parties if isinstance(party, dict) and party.get("id")]


def _other(actor: str, scenario: dict) -> Optional[str]:
    for party in _parties(scenario):
        if party != actor:
            return party
    return None


def _action_events(state: Any) -> List[dict]:
    return [
        event
        for event in _get(state, "public_events", []) or []
        if isinstance(event, dict) and event.get("type") == "action"
    ]


def _card_index(registry: dict) -> Dict[str, dict]:
    return {card["id"]: card for card in registry.get("cards", [])}


def _clause_map(scenario: dict) -> Dict[str, dict]:
    return {
        clause.get("name"): clause
        for clause in (scenario.get("clauses") or [])
        if isinstance(clause, dict) and clause.get("name")
    }


def _latest_offer_clauses(state: Any) -> Dict[str, Dict[str, Any]]:
    """各席位最新报价里的条款取值：{actor: {clause: option}}。"""
    result: Dict[str, Dict[str, Any]] = {}
    for offer in _get(state, "offers", []) or []:
        actor = _get(offer, "actor")
        clauses = _get(offer, "clauses") or {}
        if not isinstance(actor, str) or not isinstance(clauses, dict):
            continue
        result[actor] = {
            name: (entry.get("option") if isinstance(entry, dict) else entry)
            for name, entry in clauses.items()
        }
    return result


def current_discussion_clauses(state: Any, scenario: dict) -> List[str]:
    """当前「待讨论/讨论中」的条款：尚未被所有席位表态一致的条款。

    与引擎 open_issues 的差异：只一方表态、其他方尚未表态时也算在谈。
    这符合 PRD §2「当前讨论条款」的口径，并让公开承诺/建设性模糊能覆盖
    只有我方明确立场、对方尚未回应的条款。
    """
    parties = _parties(scenario)
    positions = _latest_offer_clauses(state)
    names: List[str] = []
    for clause in scenario.get("clauses") or []:
        if not isinstance(clause, dict) or not clause.get("name"):
            continue
        name = clause["name"]
        stated = [positions[p][name] for p in parties if name in positions.get(p, {})]
        if not stated:
            names.append(name)
            continue
        if len(stated) == len(parties) and len(set(stated)) == 1:
            continue
        names.append(name)
    return names


def _ours_changed(state: Any, actor: str, patch: dict) -> bool:
    """patch 里是否至少有一条与我方当前立场不同。"""
    mine = _latest_offer_clauses(state).get(actor, {})
    for name, entry in (patch or {}).items():
        option = entry.get("option") if isinstance(entry, dict) else entry
        if name not in mine or mine.get(name) != option:
            return True
    return False


def normalize_noop_offer(action: dict, state: Any) -> dict:
    """表明立场的 offer 与当前立场完全相同时，按 PRD 降级为无版本声明。

    仅处理 `declare_position` 的 offer/counter_offer；条件交换、最终方案
    的“无变化”仍应被校验拒绝。
    """
    if not isinstance(action, dict):
        return action
    if action.get("action_type") not in ("offer", "counter_offer"):
        return action
    if action.get("card_id") != "declare_position":
        return action
    patch = action.get("offer_patch") or {}
    if not patch or not _ours_changed(state, action.get("actor"), patch):
        fixed = dict(action)
        fixed["action_type"] = "statement"
        fixed["offer_patch"] = {}
        return fixed
    return action


# ----------------------------------------------------------------------
# 派生事实：pending、过渡次数、卡牌使用历史
# ----------------------------------------------------------------------
def pending_response(state: Any, scenario: dict) -> Optional[dict]:
    """当前挂起的表态窗口；没有报价时为 None。"""
    offers = _get(state, "offers", []) or []
    if not offers:
        return None
    last = offers[-1]
    actor = _get(last, "actor")
    responder = _other(actor, scenario)
    if responder is None:
        return None
    return {
        "responder": responder,
        "offeror": actor,
        "version": _get(last, "version"),
        "action_id": _get(last, "action_id"),
    }


def _events_after(state: Any, action_id: Any) -> List[dict]:
    events = _action_events(state)
    for index, event in enumerate(events):
        if event.get("action_id") == action_id:
            return events[index + 1 :]
    return events


def is_transition(action_type: str, card: Optional[dict]) -> bool:
    """是否属于「不表态的过渡行动」。战略沉默不计过渡。"""
    if card is not None:
        card_id = card.get("id")
        if card_id == "strategic_silence":
            return False
        if card_id in ("probe", "public_pledge", "constructive_ambiguity"):
            return True
        if card_id == "declare_position" and action_type == "statement":
            return True
        return card.get("family") in TRANSITION_FAMILIES
    return action_type in TRANSITION_TYPES


def deferral_count(
    state: Any,
    scenario: dict,
    actor: str,
    registry: dict,
    pending: Optional[dict] = None,
) -> int:
    """本版本窗口内，该方已经用掉的过渡次数。"""
    pending = pending or pending_response(state, scenario)
    if pending is None:
        return 0
    cards = _card_index(registry)
    used = 0
    for event in _events_after(state, pending["action_id"]):
        if event.get("actor") != actor:
            continue
        card = cards.get(event.get("card_id") or "")
        if is_transition(event.get("action_type"), card):
            used += 1
    return used


def _last_use_round(state: Any, actor: str, card_id: str) -> Optional[int]:
    last = None
    for event in _action_events(state):
        if event.get("actor") == actor and event.get("card_id") == card_id:
            last = int(event.get("round", 0))
    return last


def _use_count(state: Any, actor: str, card_id: str) -> int:
    return sum(
        1
        for event in _action_events(state)
        if event.get("actor") == actor and event.get("card_id") == card_id
    )


# ----------------------------------------------------------------------
# 载荷校验
# ----------------------------------------------------------------------
def _option_type_ok(clause: dict, option: Any) -> bool:
    if clause.get("type") == "numeric":
        if isinstance(option, bool) or not isinstance(option, (int, float)):
            return False
        span = clause.get("range") or [0, 0]
        if isinstance(span, (list, tuple)) and len(span) == 2:
            return span[0] <= option <= span[1]
        return True
    if not isinstance(option, str):
        return False
    ids = [item.get("id") for item in clause.get("options") or [] if isinstance(item, dict)]
    return not ids or option in ids


def _check_asks(
    action: dict, state: Any, scenario: dict
) -> Tuple[bool, str, str]:
    asks = action.get("asks")
    if asks is None:
        return _fail("ASKS_REQUIRED", "")
    if not isinstance(asks, list) or not asks:
        return _fail("ASKS_REQUIRED", "")
    actor = action.get("actor")
    parties = _parties(scenario)
    clauses = _clause_map(scenario)
    discussing = set(current_discussion_clauses(state, scenario))
    positions = _latest_offer_clauses(state)
    seen: set[tuple[str, str]] = set()
    for index, ask in enumerate(asks):
        if not isinstance(ask, dict):
            return _fail("ASKS_INVALID", f"asks[{index}] 必须是对象。")
        extra = set(ask) - {"party", "clause", "option"}
        if extra:
            return _fail("ASKS_INVALID", f"asks[{index}] 不接受字段 {', '.join(sorted(extra))}。")
        party = ask.get("party")
        clause_name = ask.get("clause")
        option = ask.get("option")
        if not isinstance(party, str) or party not in parties:
            return _fail("ASKS_INVALID", f"asks[{index}].party={party!r} 不是场景参与方。")
        if party == actor:
            return _fail("ASKS_TARGET_NOT_OTHER", f"asks[{index}] 指向了自己。")
        if not isinstance(clause_name, str) or clause_name not in clauses:
            return _fail("ASKS_INVALID", f"asks[{index}].clause={clause_name!r} 不存在。")
        if clause_name not in discussing:
            return _fail("ASKS_CLAUSE_NOT_DISCUSSING", f"条款「{clause_name}」已不在讨论中。")
        clause = clauses[clause_name]
        if not _option_type_ok(clause, option):
            return _fail("ASKS_INVALID", f"asks[{index}].option={option!r} 与条款类型不符。")
        current = positions.get(party, {}).get(clause_name)
        if current is not None and current == option:
            return _fail("ASKS_NO_CHANGE", f"asks[{index}] 与 {party} 当前立场相同。")
        key = (party, clause_name)
        if key in seen:
            return _fail("ASKS_DUPLICATE", f"{party} · {clause_name} 重复索取。")
        seen.add(key)
    return _ok()


def _check_target_payload(card: dict, action: dict, scenario: dict) -> Tuple[bool, str, str]:
    payload = action.get("card_payload")
    if payload is None:
        payload = {}
    if not isinstance(payload, dict):
        return _fail("CARD_PAYLOAD_INVALID", "card_payload 必须是对象。")
    spec = card.get("payload") or {}
    allowed = ["target", "clause"]
    extra = [name for name in payload if name not in allowed]
    if extra:
        return _fail("CARD_PAYLOAD_INVALID", f"卡牌 {card['id']} 不接受字段 {', '.join(extra)}。")
    target = payload.get("target")
    if target is not None:
        if target not in _parties(scenario):
            return _fail("CARD_PAYLOAD_INVALID", f"target={target!r} 不是场景参与方。")
        if target == action.get("actor"):
            return _fail("CARD_PAYLOAD_INVALID", "试探目标不能是自己。")
    clause_name = payload.get("clause")
    if clause_name is not None and clause_name not in _clause_map(scenario):
        return _fail("CARD_PAYLOAD_INVALID", f"clause={clause_name!r} 不存在。")
    if spec.get("required"):
        missing = [name for name in spec["required"] if not payload.get(name)]
        if missing:
            return _fail("CARD_PAYLOAD_MISSING", f"卡牌 {card['id']} 缺少 {', '.join(missing)}。")
    return _ok()


def _check_payload(
    card: dict, action: dict, state: Any, scenario: dict
) -> Tuple[bool, str, str]:
    spec = card.get("payload") or {}
    kind = spec.get("kind")
    card_id = card.get("id")
    action_type = action.get("action_type")
    patch = action.get("offer_patch") or {}
    actor = action.get("actor")
    payload = action.get("card_payload")

    if card.get("quote_board"):
        if payload:
            return _fail("CARD_PAYLOAD_FORBIDDEN", f"卡牌 {card_id} 不使用 card_payload。")
        if action_type == "statement":
            if patch:
                return _fail("CARD_FORBIDS_QUOTE_BOARD", f"卡牌 {card_id} 的无版本声明不得修改条款。")
            return _ok()
        if action_type in ("accept", "reject"):
            if patch:
                return _fail("CARD_FORBIDS_QUOTE_BOARD", f"卡牌 {card_id} 的接受/拒绝不得修改条款。")
            return _ok()
        if not patch:
            return _fail("CARD_REQUIRES_QUOTE_BOARD", f"卡牌 {card_id} 要求条款变更。")
        if not _ours_changed(state, actor, patch):
            return _fail("CARD_REQUIRES_QUOTE_BOARD", f"卡牌 {card_id} 的条款取值没有实际变化。")
        if card_id == "conditional_exchange":
            return _check_asks(action, state, scenario)
        if action.get("asks"):
            return _fail("ASKS_INVALID", "仅条件交换卡可以携带 asks。")
        return _ok()

    if kind == "probe":
        if action.get("asks"):
            return _fail("ASKS_INVALID", "只有条件交换可以携带 asks。")
        return _check_target_payload(card, action, scenario)

    if kind == "generated":
        if action.get("asks"):
            return _fail("ASKS_INVALID", "只有条件交换可以携带 asks。")
        discussing = current_discussion_clauses(state, scenario)
        if not discussing:
            return _fail("CARD_UNAVAILABLE", f"卡牌 {card_id} 需要至少一条讨论中的条款。")
        if card_id == "public_pledge":
            my_positions = _latest_offer_clauses(state).get(actor, {})
            if not any(name in my_positions for name in discussing):
                return _fail("CARD_UNAVAILABLE", "公开承诺需要我方在讨论中条款上有明确立场。")
        return _ok()

    if card_id == "strategic_silence":
        if payload:
            return _fail("CARD_PAYLOAD_FORBIDDEN", "战略沉默不使用 card_payload。")
        if action.get("asks"):
            return _fail("ASKS_INVALID", "只有条件交换可以携带 asks。")
        if patch:
            return _fail("CARD_FORBIDS_QUOTE_BOARD", "战略沉默不得修改条款。")
        if action.get("conditions") or action.get("expected_effect") or action.get("public_message"):
            return _fail(
                "CARD_PAYLOAD_INVALID",
                "战略沉默不发言、不改条款：conditions / expected_effect / public_message 必须为空。",
            )
        # 双边进入最终方案回应后不可用。
        if len(_parties(scenario)) <= 2:
            offers = _get(state, "offers", []) or []
            other = _other(actor, scenario)
            if offers:
                last = offers[-1]
                if (
                    _get(last, "actor") == other
                    and _get(last, "kind") == "final_offer"
                ):
                    return _fail("CARD_UNAVAILABLE", "双边最终方案回应阶段只能接受或拒绝整份方案。")
        return _ok()

    return _ok()


# ----------------------------------------------------------------------
# 主校验
# ----------------------------------------------------------------------
def check_card_action(
    action: dict,
    state: Any,
    scenario: dict,
    registry: Optional[dict] = None,
) -> Tuple[bool, str, str]:
    """契约 v3 校验。返回 (ok, code, detail)，与引擎 validate_action 同形。"""
    registry = registry or load_registry()
    strict = registry.get("strict") or {}
    cards = _card_index(registry)

    action_type = action.get("action_type")
    actor = action.get("actor")
    card_id = action.get("card_id")
    patch = action.get("offer_patch") or {}

    card = None
    if card_id:
        card = cards.get(card_id)
        if card is None:
            return _fail("CARD_UNKNOWN", f"card_id={card_id!r}。")
        if action_type not in (card.get("action_types") or []):
            return _fail(
                "CARD_ACTION_MISMATCH",
                f"卡牌 {card_id} 只允许 {card.get('action_types')}，收到 {action_type!r}。",
            )

        cooldown = int(card.get("cooldown") or 0)
        if cooldown > 0:
            last_round = _last_use_round(state, actor, card_id)
            if last_round is not None:
                available = last_round + cooldown + 1
                if int(_get(state, "round", 1)) < available:
                    return _fail(
                        "CARD_COOLING",
                        f"卡牌 {card_id} 冷却至第 {available} 回合（当前第 {_get(state, 'round', 1)} 回合）。",
                    )

        limit = card.get("uses_per_game")
        if limit is not None and _use_count(state, actor, card_id) >= int(limit):
            return _fail("CARD_EXHAUSTED", f"卡牌 {card_id} 本局限用 {limit} 次。")

        if not card.get("quote_board") and patch:
            return _fail(
                "CARD_FORBIDS_QUOTE_BOARD",
                f"卡牌 {card_id} 属于「{card.get('family')}」，不得修改条款。",
            )

        ok, code, detail = _check_payload(card, action, state, scenario)
        if not ok:
            return ok, code, detail
    else:
        # ---- 无卡行动 ----
        if action_type == "walk_away":
            pass
        elif strict.get("require_card_for_action", True):
            return _fail("CARD_REQUIRED", f"action_type={action_type!r}。")
        if action_type in OFFER_ACTIONS and not patch:
            return _fail(
                "EMPTY_TURN",
                f"{action_type} 必须给出至少一条条款变更，否则会空转地推进版本号。",
            )
        if action_type in ("probe", "statement", "silence") and not card_id:
            if action_type == "silence":
                return _fail("CARD_REQUIRED", "战略沉默必须携带 strategic_silence 卡。")
            return _fail("EMPTY_TURN", f"{action_type} 必须挂靠一张行动卡。")

    # ---- 响应闭包 ----
    pending = pending_response(state, scenario)
    limit = int(strict.get("max_deferrals", 1))
    if pending is not None:
        if actor == pending["responder"]:
            if is_transition(action_type, card):
                used = deferral_count(state, scenario, actor, registry, pending)
                if used >= limit:
                    return _fail(
                        "PENDING_RESPONSE_EXCEEDED",
                        f"V{pending['version']} 已给过 {limit} 次过渡，必须表态。",
                    )
        elif actor == pending["offeror"] and action_type in OFFER_ACTIONS:
            if not strict.get("allow_self_revision", False):
                return _fail(
                    "SELF_REVISION_LOCKED",
                    f"V{pending['version']} 对方尚未表态。",
                )

    # ---- 重复维持原报价 ----
    if action_type == "reject" and not patch:
        last = None
        for event in _action_events(state):
            if event.get("actor") == actor:
                last = event
        if (
            last is not None
            and last.get("action_type") == "reject"
            and last.get("version") == _get(state, "current_version")
        ):
            return _fail("REPEAT_HOLD_FORBIDDEN", "")

    return _ok()


# ----------------------------------------------------------------------
# 给前端用：可解释的挂起状态 + 可用卡牌
# ----------------------------------------------------------------------
def pending_hint(
    state: Any, scenario: dict, registry: Optional[dict] = None
) -> Optional[dict]:
    registry = registry or load_registry()
    strict = registry.get("strict") or {}
    pending = pending_response(state, scenario)
    if pending is None:
        return None
    used = deferral_count(state, scenario, pending["responder"], registry, pending)
    limit = int(strict.get("max_deferrals", 1))
    return {
        "responder": pending["responder"],
        "version": pending["version"],
        "deferrals_used": used,
        "deferrals_left": max(0, limit - used),
        "must_resolve": used >= limit,
        "text": (
            f"等 {pending['responder']} 对 V{pending['version']} 表态，"
            f"还剩 {max(0, limit - used)} 次过渡机会。"
        ),
    }


def available_cards(
    actor: str,
    state: Any,
    registry: Optional[dict] = None,
    scenario: Optional[dict] = None,
) -> List[Dict[str, Any]]:
    """列出该方当前可用卡牌及不可用原因，供前端置灰。"""
    registry = registry or load_registry()
    result: List[Dict[str, Any]] = []
    discussing = current_discussion_clauses(state, scenario) if scenario else []
    my_positions = _latest_offer_clauses(state).get(actor, {}) if scenario else {}
    for card in registry.get("cards", []):
        reason = ""
        cooldown = int(card.get("cooldown") or 0)
        last_round = _last_use_round(state, actor, card["id"])
        if cooldown > 0 and last_round is not None:
            available = last_round + cooldown + 1
            if int(_get(state, "round", 1)) < available:
                reason = f"冷却至第 {available} 回合"
        limit = card.get("uses_per_game")
        if not reason and limit is not None and _use_count(state, actor, card["id"]) >= int(limit):
            reason = f"本局限用 {limit} 次，已用尽"
        if not reason and scenario:
            if card["id"] == "public_pledge" and not any(name in my_positions for name in discussing):
                reason = "当前没有我方有明确立场的讨论中条款"
            elif card["id"] == "constructive_ambiguity" and not discussing:
                reason = "当前没有讨论中的条款"
            elif card["id"] == "strategic_silence" and len(_parties(scenario)) <= 2:
                offers = _get(state, "offers", []) or []
                other = _other(actor, scenario)
                if offers and _get(offers[-1], "actor") == other and _get(offers[-1], "kind") == "final_offer":
                    reason = "最终方案回应阶段只能接受或拒绝整份方案"
        result.append(
            {
                "id": card["id"],
                "name": card["name"],
                "family": card["family"],
                "quote_board": bool(card.get("quote_board")),
                "mode": card.get("mode") or "none",
                "available": not reason,
                "reason": reason,
            }
        )
    return result

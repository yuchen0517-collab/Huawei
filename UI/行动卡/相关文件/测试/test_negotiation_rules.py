"""行动卡 12·17 的校验测试（7 张卡、一手一张、asks、战略沉默）。"""
from __future__ import annotations

import copy
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
ENGINE_DIR = ROOT / "C 11.12 三指数"
if str(ENGINE_DIR) not in sys.path:
    sys.path.insert(0, str(ENGINE_DIR))

from engine.core import RulesEngine  # noqa: E402
from load_scenario_bridge import load_scenario  # noqa: E402

import negotiation_rules as rules  # noqa: E402

REGISTRY = rules.load_registry()
COUNTER = 0


def make_engine(ap: int = 8) -> RulesEngine:
    scenario = copy.deepcopy(load_scenario())
    scenario["action_points_per_round"] = ap
    scenario["deadlock_rounds"] = 99
    scenario["max_rounds"] = 50
    return RulesEngine(scenario)


def action(actor, action_type, patch=None, card_id=None, payload=None, asks=None, public_message="test", expected_effect="test"):
    global COUNTER
    COUNTER += 1
    item = {
        "action_id": f"t-{COUNTER:04d}",
        "actor": actor,
        "action_type": action_type,
        "card_id": card_id,
        "offer_patch": patch or {},
        "conditions": [],
        "expected_effect": expected_effect,
        "public_message": public_message,
    }
    if payload is not None:
        item["card_payload"] = payload
    if asks is not None:
        item["asks"] = asks
    return item


def _candidate_patches(scenario):
    for clause in scenario.get("clauses", []):
        if clause.get("type") == "numeric":
            low, high = clause.get("range", [0, 0])
            for value in (low, (low + high) // 2, high):
                yield {clause["name"]: {"option": value, "note": "t"}}
        else:
            for option in clause.get("options", []):
                yield {clause["name"]: {"option": option["id"], "note": "t"}}


def pick_legal_patch(engine, actor="cn", action_type="offer"):
    for patch in _candidate_patches(engine.scenario):
        trial = copy.deepcopy(engine)
        ok, _code, _msg, _events = trial.submit_action(
            action(actor, action_type, patch, card_id="declare_position")
        )
        if ok:
            return patch
    raise AssertionError("场景里找不到合法条款变更")


def submit(engine, item):
    ok, code, msg, _events = engine.submit_action(dict(item))
    assert ok, f"引擎拒绝了 {item['action_type']}: {code} {msg}"


def check(engine, item):
    return rules.check_card_action(item, engine.state, engine.scenario, REGISTRY)


def test_registry_has_exactly_seven_cards_and_four_families():
    assert set(REGISTRY["families"]) == {"offer", "info", "promise", "posture"}
    assert {card["id"] for card in REGISTRY["cards"]} == {
        "declare_position", "conditional_exchange", "final_plan",
        "probe", "public_pledge", "constructive_ambiguity", "strategic_silence",
    }
    assert [item["action_type"] for item in REGISTRY["basic_actions"]] == ["walk_away"]


def test_card_is_required_except_walk_away():
    engine = make_engine()
    patch = pick_legal_patch(engine, "cn")
    ok, code, _ = check(engine, action("cn", "offer", patch))
    assert not ok and code == "CARD_REQUIRED"
    ok, code, _ = check(engine, action("cn", "walk_away"))
    assert ok, code


def test_statement_without_patch_is_legal_for_declare_position():
    engine = make_engine()
    item = action("cn", "statement", card_id="declare_position")
    ok, code, _ = check(engine, item)
    assert ok, code
    version = engine.state.current_version
    submit(engine, item)
    assert engine.state.current_version == version


def test_offer_without_patch_requires_quote_board_card():
    engine = make_engine()
    ok, code, _ = check(engine, action("cn", "offer", card_id="declare_position"))
    assert not ok and code == "CARD_REQUIRES_QUOTE_BOARD"


def test_non_quote_card_forbids_patch():
    engine = make_engine()
    patch = pick_legal_patch(engine, "cn")
    ok, code, _ = check(engine, action("cn", "probe", patch, card_id="probe", payload={"target": "us"}))
    assert not ok and code == "CARD_FORBIDS_QUOTE_BOARD"


def test_card_action_mismatch_and_unknown_card():
    engine = make_engine()
    patch = pick_legal_patch(engine, "cn")
    ok, code, _ = check(engine, action("cn", "offer", patch, card_id="final_plan"))
    assert not ok and code == "CARD_ACTION_MISMATCH"
    ok, code, _ = check(engine, action("cn", "offer", patch, card_id="anchor_offer"))
    assert not ok and code == "CARD_UNKNOWN"


def test_probe_payload_validation():
    engine = make_engine()
    ok, code, _ = check(engine, action("cn", "probe", card_id="probe"))
    assert ok, code
    ok, code, _ = check(engine, action("cn", "probe", card_id="probe", payload={"target": "us", "bribe": 1}))
    assert not ok and code == "CARD_PAYLOAD_INVALID"
    ok, code, _ = check(engine, action("cn", "probe", card_id="probe", payload={"target": "ru"}))
    assert not ok and code == "CARD_PAYLOAD_INVALID"


def test_cooldown_blocks_following_rounds():
    engine = make_engine()
    item = action("cn", "probe", card_id="probe", payload={"target": "us"})
    assert check(engine, item)[0]
    submit(engine, item)
    for _ in range(2):
        engine.next_round()
        ok, code, _ = check(engine, action("cn", "probe", card_id="probe", payload={"target": "us"}))
        assert not ok and code == "CARD_COOLING"
    engine.next_round()
    ok, code, _ = check(engine, action("cn", "probe", card_id="probe", payload={"target": "us"}))
    assert ok, code


def test_final_plan_uses_per_game():
    engine = make_engine()
    patch = pick_legal_patch(engine, "cn")
    item = action("cn", "final_offer", patch, card_id="final_plan")
    assert check(engine, item)[0]
    submit(engine, item)
    ok, code, _ = check(engine, action("cn", "final_offer", patch, card_id="final_plan"))
    assert not ok and code == "CARD_EXHAUSTED"


def test_conditional_exchange_requires_patch_and_asks():
    engine = make_engine()
    patch = pick_legal_patch(engine, "cn")
    ok, code, _ = check(engine, action("cn", "conditional_exchange", patch, card_id="conditional_exchange"))
    assert not ok and code == "ASKS_REQUIRED"
    clause = next(item for item in engine.scenario["clauses"] if item["name"] not in patch)
    option = ((clause["range"][0] + clause["range"][1]) // 2 if clause["type"] == "numeric" else clause["options"][0]["id"])
    asks = [{"party": "us", "clause": clause["name"], "option": option}]
    ok, code, _ = check(engine, action("cn", "conditional_exchange", patch, card_id="conditional_exchange", asks=asks))
    assert ok, code


def test_conditional_exchange_rejects_self_and_duplicate():
    engine = make_engine()
    patch = pick_legal_patch(engine, "cn")
    clause = next(item for item in engine.scenario["clauses"] if item["name"] not in patch)
    option = ((clause["range"][0] + clause["range"][1]) // 2 if clause["type"] == "numeric" else clause["options"][0]["id"])
    self_ask = [{"party": "cn", "clause": clause["name"], "option": option}]
    ok, code, _ = check(engine, action("cn", "conditional_exchange", patch, card_id="conditional_exchange", asks=self_ask))
    assert not ok and code == "ASKS_TARGET_NOT_OTHER"
    duplicate = [{"party": "us", "clause": clause["name"], "option": option}] * 2
    ok, code, _ = check(engine, action("cn", "conditional_exchange", patch, card_id="conditional_exchange", asks=duplicate))
    assert not ok and code == "ASKS_DUPLICATE"


def test_strategic_silence_is_legal_and_not_a_transition():
    engine = make_engine()
    patch = pick_legal_patch(engine, "cn")
    submit(engine, action("cn", "offer", patch, card_id="declare_position"))
    silence = action("us", "silence", card_id="strategic_silence", public_message="", expected_effect="")
    ok, code, _ = check(engine, silence)
    assert ok, code
    version = engine.state.current_version
    submit(engine, silence)
    assert engine.state.current_version == version
    pending = rules.pending_response(engine.state, engine.scenario)
    assert pending is not None
    assert rules.deferral_count(engine.state, engine.scenario, "us", REGISTRY, pending) == 0


def test_deferral_limit_is_one():
    engine = make_engine()
    patch = pick_legal_patch(engine, "cn")
    submit(engine, action("cn", "offer", patch, card_id="declare_position"))
    first = action("us", "probe", card_id="probe", payload={"target": "cn"})
    assert check(engine, first)[0]
    submit(engine, first)
    second = action("us", "statement", card_id="constructive_ambiguity")
    ok, code, _ = check(engine, second)
    assert not ok and code == "PENDING_RESPONSE_EXCEEDED"


def test_self_revision_locked():
    engine = make_engine()
    patch = pick_legal_patch(engine, "cn")
    submit(engine, action("cn", "offer", patch, card_id="declare_position"))
    other = next(candidate for candidate in _candidate_patches(engine.scenario) if candidate != patch)
    ok, code, _ = check(engine, action("cn", "offer", other, card_id="declare_position"))
    assert not ok and code == "SELF_REVISION_LOCKED"


def test_repeat_hold_forbidden():
    engine = make_engine()
    patch = pick_legal_patch(engine, "cn")
    submit(engine, action("cn", "offer", patch, card_id="declare_position"))
    hold = action("us", "reject", card_id="declare_position")
    assert check(engine, hold)[0]
    submit(engine, hold)
    ok, code, _ = check(engine, action("us", "reject", card_id="declare_position"))
    assert not ok and code == "REPEAT_HOLD_FORBIDDEN"


def test_legal_flow_passes_checker_and_engine():
    engine = make_engine()
    patch = pick_legal_patch(engine, "cn")
    flow = [
        action("cn", "offer", patch, card_id="declare_position"),
        action("us", "probe", card_id="probe", payload={"target": "cn"}),
        action("us", "counter_offer", patch, card_id="declare_position"),
    ]
    for item in flow:
        ok, code, msg = check(engine, item)
        assert ok, f"{item['action_type']} 被契约层拒绝：{code} {msg}"
        submit(engine, item)


def test_available_cards_marks_cooldown():
    engine = make_engine()
    submit(engine, action("cn", "probe", card_id="probe", payload={"target": "us"}))
    engine.next_round()
    table = {row["id"]: row for row in rules.available_cards("cn", engine.state, REGISTRY)}
    assert table["probe"]["available"] is False
    assert "冷却" in table["probe"]["reason"]
    assert table["probe"]["quote_board"] is False
    assert table["declare_position"]["quote_board"] is True

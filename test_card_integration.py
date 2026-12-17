"""行动卡 12·17 的 API／真实引擎集成验收（7 张卡、一手一张）。"""
from __future__ import annotations

import copy
import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

import api
import negotiation_rules as rules
from _scenario_fixtures import legacy_body

ROOT = Path(__file__).resolve().parent
CLIENT = TestClient(api.app, raise_server_exceptions=False)
COUNTER = 0

OFFER_PATCH = {
    "全球算力资源分配": {
        "option": "以既有联盟实践为蓝本设立高风险 AI 出口管制的可核查机制",
        "note": "以对称、可核查的安排回应各方关切。",
    }
}


@pytest.fixture(autouse=True)
def clean_api_sessions(monkeypatch, tmp_path):
    monkeypatch.setenv("NEG_OFFLINE", "1")
    monkeypatch.delenv("DEEPSEEK_API_KEY", raising=False)
    monkeypatch.setenv("NEG_SESSION_STORE_DIR", str(tmp_path))
    api.SESSIONS.clear()
    yield
    api.SESSIONS.clear()


def _next_id(prefix="card"):
    global COUNTER
    COUNTER += 1
    return f"{prefix}-{COUNTER:04d}"


def new_session():
    response = CLIENT.post("/session", json=legacy_body())
    assert response.status_code == 200, response.text
    return response.json()["session_id"]


def post_action(session_id, action, base_version=0):
    payload = {
        "conditions": [],
        "expected_effect": "",
        "public_message": action.get("public_message", "我方按行动契约提交本手行动。"),
        **copy.deepcopy(action),
        "client_action_id": _next_id("req"),
        "base_version": base_version,
    }
    return CLIENT.post(f"/session/{session_id}/action", json=payload)


def test_registry_is_seven_cards_and_four_families():
    registry = rules.load_registry()
    assert set(registry["families"]) == {"offer", "info", "promise", "posture"}
    assert {card["id"] for card in registry["cards"]} == {
        "declare_position", "conditional_exchange", "final_plan",
        "probe", "public_pledge", "constructive_ambiguity", "strategic_silence",
    }
    assert [item["action_type"] for item in registry["basic_actions"]] == ["walk_away"]


def test_old_card_id_is_rejected():
    sid = new_session()
    response = post_action(sid, {
        "action_type": "offer",
        "card_id": "anchor_offer",
        "offer_patch": OFFER_PATCH,
    })
    assert response.status_code == 400
    assert response.json().get("engine_error") == "CARD_UNKNOWN"


def test_card_missing_is_filled_with_declare_position():
    sid = new_session()
    response = post_action(sid, {
        "action_type": "offer",
        "card_id": None,
        "offer_patch": OFFER_PATCH,
    })
    assert response.status_code == 200, response.text
    assert response.json()["action_history"][0]["card_id"] == "declare_position"


def test_declare_position_statement_without_patch_is_legal_and_no_version():
    sid = new_session()
    before = CLIENT.get(f"/session/{sid}/state").json()
    response = post_action(sid, {
        "action_type": "statement",
        "card_id": "declare_position",
        "offer_patch": {},
        "public_message": "我方对当前讨论条款表明立场。",
    })
    assert response.status_code == 200, response.text
    state = response.json()
    mine = state["action_history"][0]
    assert mine["action_type"] == "statement"
    assert mine["card_id"] == "declare_position"
    assert state["my_offer"]["version"] == before["my_offer"]["version"]


def test_declare_position_offer_creates_new_version():
    sid = new_session()
    response = post_action(sid, {
        "action_type": "offer",
        "card_id": "declare_position",
        "offer_patch": OFFER_PATCH,
    })
    assert response.status_code == 200, response.text
    state = response.json()
    mine = state["action_history"][0]
    assert mine["action_type"] == "offer"
    assert mine["card_id"] == "declare_position"
    assert state["my_offer"]["version"] == 1


def test_probe_payload_is_forwarded_to_public_history():
    sid = new_session()
    response = post_action(sid, {
        "action_type": "probe",
        "card_id": "probe",
        "card_payload": {"target": "us"},
        "offer_patch": {},
        "public_message": "请贵方就三项问题作出回应。",
    })
    assert response.status_code == 200, response.text
    record = response.json()["action_history"][0]
    assert record["card_id"] == "probe"
    assert record["card_payload"] == {"target": "us"}
    assert record["probe_record"]["target"] == "us"
    assert record["probe_record"]["unanswered"]


def test_probe_without_target_is_a_broadcast_probe():
    """发言对象 = 全场：不写 target，账本记 null，而不是回填成第一个其他席位。"""
    sid = new_session()
    response = post_action(sid, {
        "action_type": "probe",
        "card_id": "probe",
        "card_payload": {},
        "offer_patch": {},
        "public_message": "请各方就三项问题作出回应。",
    })
    assert response.status_code == 200, response.text
    record = response.json()["action_history"][0]
    assert record["card_id"] == "probe"
    assert record["target_party_id"] is None
    assert record["probe_record"]["target"] is None
    assert record["probe_record"]["unanswered"]


def test_conditional_exchange_asks_are_recorded():
    sid = new_session()
    ask_clause = "前沿模型评测门槛"
    asks = [{"party": "us", "clause": ask_clause, "option": 50}]
    response = post_action(sid, {
        "action_type": "conditional_exchange",
        "card_id": "conditional_exchange",
        "offer_patch": OFFER_PATCH,
        "asks": asks,
        "public_message": "我方在算力分配上让步，换取贵方在评测门槛上作出安排。",
    })
    assert response.status_code == 200, response.text
    mine = response.json()["action_history"][0]
    assert mine["card_id"] == "conditional_exchange"
    assert mine["asks"][0]["target"] == "us"
    assert mine["asks"][0]["status"] in ("open", "fulfilled")
    assert response.json()["my_offer"]["offers"].get(ask_clause) is None


def test_conditional_exchange_requires_asks():
    sid = new_session()
    response = post_action(sid, {
        "action_type": "conditional_exchange",
        "card_id": "conditional_exchange",
        "offer_patch": OFFER_PATCH,
    })
    assert response.status_code == 400
    assert response.json()["error"] == "INVALID_ACTION"


def test_final_plan_can_only_be_used_once():
    sid = new_session()
    first = post_action(sid, {
        "action_type": "final_offer",
        "card_id": "final_plan",
        "offer_patch": OFFER_PATCH,
        "public_message": "我方提出最终方案。",
    })
    assert first.status_code == 200, first.text
    assert first.json()["action_history"][0]["action_type"] == "final_offer"
    second = post_action(sid, {
        "action_type": "final_offer",
        "card_id": "final_plan",
        "offer_patch": OFFER_PATCH,
        "public_message": "我方再次提出最终方案。",
    }, base_version=first.json()["version"])
    assert second.status_code == 400
    assert second.json().get("engine_error") == "CARD_EXHAUSTED"


def test_strategic_silence_is_legal_and_does_not_create_version():
    sid = new_session()
    before = CLIENT.get(f"/session/{sid}/state").json()
    response = post_action(sid, {
        "action_type": "silence",
        "card_id": "strategic_silence",
        "offer_patch": {},
        "expected_effect": "",
        "public_message": "",
    })
    assert response.status_code == 200, response.text
    state = response.json()
    mine = state["action_history"][0]
    assert mine["action_type"] == "silence"
    assert mine["card_id"] == "strategic_silence"
    assert mine["public_message"] == ""
    assert state["my_offer"]["version"] == before["my_offer"]["version"]
    assert mine["silence_record"]["consecutive"] >= 1


def test_public_pledge_takes_snapshot_without_version():
    sid = new_session()
    offer = post_action(sid, {
        "action_type": "offer",
        "card_id": "declare_position",
        "offer_patch": OFFER_PATCH,
    })
    assert offer.status_code == 200, offer.text
    version_before = offer.json()["my_offer"]["version"]
    response = post_action(sid, {
        "action_type": "statement",
        "card_id": "public_pledge",
        "offer_patch": {},
        "public_message": "我方就当前讨论条款作出公开承诺。",
    }, base_version=offer.json()["version"])
    assert response.status_code == 200, response.text
    state = response.json()
    pledge = next(item for item in state["action_history"] if item["card_id"] == "public_pledge")
    assert pledge["commitment"]["kind"] == "specific"
    assert pledge["commitment"]["snapshot"]
    assert state["my_offer"]["version"] == version_before


def test_projection_available_cards_expose_new_contract():
    state = CLIENT.get(f"/session/{new_session()}/state").json()
    cards = {card["id"]: card for card in state["available_cards"]}
    assert "declare_position" in cards
    assert cards["declare_position"]["action_types"]
    assert cards["declare_position"]["payload"]["kind"] == "quote_board"
    assert cards["conditional_exchange"]["payload"]["kind"] == "offer_patch_asks"
    assert cards["final_plan"]["payload"]["kind"] == "offer_patch"
    assert cards["probe"]["mode"] == "none"
    assert cards["strategic_silence"]["family"] == "posture"
    assert set(state) == set(api.PUBLIC_STATE_KEYS)


def test_schema_is_v3_with_silence_and_asks():
    schema = json.loads((ROOT / "action_schema.json").read_text(encoding="utf-8-sig"))["schema"]
    assert "silence" in schema["properties"]["action_type"]["enum"]
    assert "asks" in schema["properties"]
    assert schema["properties"]["asks"]["items"]["required"] == ["party", "clause", "option"]


def test_old_14_ids_never_appear_in_registry():
    registry = rules.load_registry()
    ids = {card["id"] for card in registry["cards"]}
    old = {
        "anchor_offer", "conditional_concession", "issue_bundle", "issue_split",
        "effective_condition", "performance_node", "exit_clause", "final_offer",
        "probe_priority", "demand_basis", "verify_capacity", "adjourn",
        "mediation", "public_commitment",
    }
    assert not (ids & old)

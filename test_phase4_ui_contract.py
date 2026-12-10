"""阶段四前端行动区契约：/state.available_cards 必须带够组装 /action 的信息。

前端（frontend/select/multiparty.js）不再抄一份 card_registry.json：
它按 action_types 选 action_type、按 payload.kind 拼 card_payload。这两个字段一旦
不投影，行动区就只能猜规则，或者把卡池复制到页面里。本文件锁住这份契约。
"""

import pytest
from fastapi.testclient import TestClient

import api

client = TestClient(api.app, raise_server_exceptions=False)


@pytest.fixture(autouse=True)
def clean_env(monkeypatch, tmp_path):
    monkeypatch.setenv("NEG_OFFLINE", "1")
    monkeypatch.delenv("DEEPSEEK_API_KEY", raising=False)
    monkeypatch.setenv("NEG_SESSION_STORE_DIR", str(tmp_path))
    api.SESSIONS.clear()
    api.FORK_LEDGER.clear()
    yield
    api.SESSIONS.clear()
    api.FORK_LEDGER.clear()


def create(player="cn"):
    response = client.post("/session", json={
        "case_id": "sixparty-2005",
        "player_seat": player,
        "mode": "join",
        "ai_mode": "offline",
    })
    assert response.status_code == 200, response.text
    return response.json()


def cards_of(state):
    return {card["id"]: card for card in state["available_cards"]}


def test_available_cards_expose_action_types_and_payload_contract():
    state = create("cn")
    cards = cards_of(state)
    registry = api.negotiation_rules.load_registry()
    specs = {card["id"]: card for card in registry["cards"]}

    # 每张可用卡都带齐两项：action_types 与 payload（含 kind / required / optional）。
    for card in state["available_cards"]:
        spec = specs[card["id"]]
        assert card["action_types"] == list(spec.get("action_types") or [])
        assert card["payload"]["kind"] == spec["payload"]["kind"]
        assert card["payload"]["required"] == list(spec["payload"].get("required") or [])
        assert card["payload"]["optional"] == list(spec["payload"].get("optional") or [])

    probe = cards["verify_capacity"]
    assert probe["action_types"] == ["probe"]
    assert probe["payload"] == {
        "kind": "probe", "required": ["target"], "optional": ["clause"], "clause_role": None,
    }
    offering = cards["anchor_offer"]
    assert offering["action_types"] == ["offer"]
    assert offering["payload"]["kind"] == "offer_patch"
    commitment = cards["public_commitment"]
    assert commitment["action_types"] == ["statement"]
    assert commitment["payload"]["kind"] == "commitment"


def test_ui_shaped_probe_action_is_accepted_by_formal_action_endpoint():
    """按前端契约组装 probe：action_type + card_payload.target，正式端点直接收。"""
    state = create("cn")
    probe = cards_of(state)["verify_capacity"]
    payload = {
        "client_action_id": "phase4-probe-1",
        "base_version": state["version"],
        "action_type": probe["action_types"][0],
        "card_id": probe["id"],
        "card_payload": {"target": "us"},
        "offer_patch": {},
        "conditions": [],
        "expected_effect": "",
        "public_message": "请美方说明核查安排。",
        "target_party_id": "us",
    }
    response = client.post(f"/session/{state['session_id']}/action", json=payload)
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["action_history"][-1]["card_id"] == "verify_capacity"
    assert body["action_history"][-1]["action_type"] == "probe"
    assert body["action_history"][-1]["target_party_id"] == "us"
    # 定向发言不改变回合归属：下一席仍是 us（cn 已经出过一手）。
    assert body["turn"]["acted"] == ["cn"]
    assert body["turn"]["current"] == "us"


def test_ui_shaped_statement_action_requires_no_offer_patch():
    """承诺卡：statement + card_payload.text，offer_patch 必须为空对象。"""
    state = create("cn")
    commitment = cards_of(state)["public_commitment"]
    payload = {
        "client_action_id": "phase4-commitment-1",
        "base_version": state["version"],
        "action_type": commitment["action_types"][0],
        "card_id": commitment["id"],
        "card_payload": {"text": "我方愿在现有文本基础上继续磋商。"},
        "offer_patch": {},
        "conditions": [],
        "expected_effect": "",
        "public_message": "我方愿在现有文本基础上继续磋商。",
        "target_party_id": None,
    }
    response = client.post(f"/session/{state['session_id']}/action", json=payload)
    assert response.status_code == 200, response.text
    record = response.json()["action_history"][-1]
    assert record["action_type"] == "statement"
    assert record["target_party_id"] is None


def test_bilateral_projection_also_carries_card_contract():
    response = client.post("/session", json={
        "case_id": "chip-2025", "player_seat": "cn", "mode": "join", "ai_mode": "offline",
    })
    assert response.status_code == 200, response.text
    state = response.json()
    assert set(state) == set(api.PUBLIC_STATE_KEYS)
    cards = cards_of(state)
    assert cards["final_offer"]["action_types"] == ["final_offer"]
    assert cards["final_offer"]["payload"]["kind"] == "offer_patch"
    # 角色条款在芯片场景有定义：target_clause 必须给出可读条款名。
    role_cards = [card for card in state["available_cards"] if card["payload"]["clause_role"]]
    assert role_cards
    assert all(card["target_clause"] for card in role_cards)


def test_available_card_openapi_schema_has_new_fields():
    schema = api.app.openapi()["components"]["schemas"]
    props = schema["AvailableCard"]["properties"]
    assert {"action_types", "payload"} <= set(props)
    assert schema["CardPayloadSpec"]["properties"].keys() >= {"kind", "required", "optional", "clause_role"}

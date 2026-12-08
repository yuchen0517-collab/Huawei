import copy

import pytest
from fastapi.testclient import TestClient

import api
from _scenario_fixtures import chip_offer_patch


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


def create_case(player="cn", case_id="chip-2025"):
    response = client.post("/session", json={
        "case_id": case_id,
        "player_seat": player,
        "mode": "join",
        "ai_mode": "offline",
    })
    assert response.status_code == 200, response.text
    return response.json()


def test_state_has_31_keys_and_case_identity():
    state = create_case("us")
    assert len(api.PUBLIC_STATE_KEYS) == 31
    assert set(state) == set(api.PUBLIC_STATE_KEYS)
    assert state["case_id"] == "chip-2025"
    assert state["actors"] == ["us", "cn"]
    assert state["viewer"] == "us"
    assert {seat["party_id"] for seat in state["seats"]} == {"cn", "us"}
    assert state["signatures"] == {}
    assert state["votes"] == {}
    assert state["side_talks"] == []
    assert state["ending_id"] is None
    assert state["ai_mode"] == "offline"


def test_cases_briefing_and_gallery_are_public_projections():
    response = client.get("/cases")
    assert response.status_code == 200
    cases = response.json()["cases"]
    assert {item["case_id"] for item in cases} == {
        "sixparty-2005", "chip-2025", "us-france-dst-2021",
    }

    public = client.get("/cases/chip-2025/briefing")
    assert public.status_code == 200
    assert all("private" not in party for party in public.json()["parties"])
    assert "assumptions" not in public.json()

    own = client.get("/cases/chip-2025/briefing?viewer=cn")
    assert own.status_code == 200
    parties = {party["party_id"]: party for party in own.json()["parties"]}
    assert parties["cn"]["private"]["goals"]
    assert "private" not in parties["us"]
    assert len(own.json()["sources"]) == 5
    allowed = {"issue_id", "name", "type", "unit", "options", "range", "initial", "description"}
    assert all(set(issue) <= allowed for issue in own.json()["issues"])

    invalid = client.get("/cases/chip-2025/briefing?viewer=kp")
    assert invalid.status_code == 400
    assert invalid.json()["error"] == "INVALID_VIEWER"

    gallery = client.get("/cases/chip-2025/gallery")
    assert gallery.status_code == 200
    assert len(gallery.json()["endings"]) == 6
    assert all("condition" not in ending for ending in gallery.json()["endings"])


def test_all_cases_create_their_own_session_without_chip_fallback():
    expected_clauses = {
        "sixparty-2005": {"弃核范围与时限", "安全保障形式", "能源与经济援助"},
        "chip-2025": {"芯片算力门槛", "第三国再出口限制", "关键矿产出口安排"},
        "us-france-dst-2021": {"DST 税率与门槛", "市场国征税权", "301 报复关税"},
    }
    for case_id, seat in (("sixparty-2005", "cn"), ("chip-2025", "us"), ("us-france-dst-2021", "fr")):
        response = client.post("/session", json={
            "case_id": case_id, "player_seat": seat, "mode": "join", "ai_mode": "offline",
        })
        assert response.status_code == 200, response.text
        state = response.json()
        assert state["case_id"] == case_id
        assert state["viewer"] == seat
        assert expected_clauses[case_id] <= {clause["name"] for clause in state["clauses"]}
        assert state["scenario"]["title"] == api.load_case(case_id)["meta"]["title"]
        assert "fallback_scenario_id" not in state
        if case_id == "sixparty-2005":
            assert len(state["actors"]) == 6
            assert len(state["seats"]) == 6


def test_viewer_switches_offers_redlines_and_private_coach():
    state = create_case("cn")
    sid = state["session_id"]
    action = {
        "client_action_id": "viewer-offer-1",
        "base_version": 0,
        "action_type": "offer",
        "offer_patch": chip_offer_patch(),
        "conditions": [],
        "expected_effect": "推进交换。",
        "public_message": "我方提出一揽子交换方案。",
        "card_id": None,
    }
    response = client.post(f"/session/{sid}/action", json=action)
    assert response.status_code == 200, response.text
    cn = client.get(f"/session/{sid}/state?viewer=cn").json()
    us = client.get(f"/session/{sid}/state?viewer=us").json()
    assert cn["my_offer"] == us["opponent_offer"]
    assert cn["opponent_offer"] == us["my_offer"]
    assert cn["scenario"]["redlines"] != us["scenario"]["redlines"]
    assert next(p for p in cn["scenario"]["parties"] if p["actor"] == "cn")["role"] == "我方"
    assert next(p for p in us["scenario"]["parties"] if p["actor"] == "us")["role"] == "我方"
    assert us["coach_advice"] is None
    assert us["speaker_score"] is None
    invalid = client.get(f"/session/{sid}/state?viewer=kp")
    assert invalid.status_code == 400
    assert invalid.json()["error"] == "INVALID_VIEWER"


def test_side_talks_are_participant_scoped():
    state = create_case("cn")
    sid = state["session_id"]
    rec = api.SESSIONS[sid]
    rec.side_talks = [
        {"id": "st-cn-us", "participants": ["cn", "us"], "text": "双边沟通"},
        {"id": "st-us-fr", "participants": ["us", "fr"], "text": "第三方沟通"},
        {"id": "st-invalid", "participants": "cn", "text": "不合法记录不投影"},
    ]
    cn = client.get(f"/session/{sid}/state?viewer=cn").json()
    us = client.get(f"/session/{sid}/state?viewer=us").json()
    assert [item["id"] for item in cn["side_talks"]] == ["st-cn-us"]
    assert [item["id"] for item in us["side_talks"]] == ["st-cn-us", "st-us-fr"]


def test_fork_and_persistence_keep_multiparty_fields():
    state = create_case("us")
    sid = state["session_id"]
    rec = api.SESSIONS[sid]
    rec.signatures = {"us": 0}
    rec.votes = {"us": "yes"}
    rec.ending_id = "E_TEST"
    rec.side_talks = [{"id": "st-1", "participants": ["us", "cn"], "text": "密谈"}]
    api.persist_session(rec, rec.engine, rec.runtime, rec.idempotency_ledger, "paused", None, None)

    fork = client.post(f"/session/{sid}/fork", json={"at_version": 0})
    assert fork.status_code == 200, fork.text
    child_id = fork.json()["session_id"]
    assert fork.json()["case_id"] == "chip-2025"
    assert fork.json()["actors"] == ["us", "cn"]
    assert fork.json()["signatures"] == {"us": 0}
    assert fork.json()["votes"] == {"us": "yes"}
    assert fork.json()["ending_id"] == "E_TEST"

    api.SESSIONS.clear()
    restored = client.get(f"/session/{child_id}/state?viewer=us")
    assert restored.status_code == 200, restored.text
    assert restored.json()["viewer"] == "us"
    assert restored.json()["side_talks"][0]["id"] == "st-1"
    assert restored.json()["vote_rule"] == state["vote_rule"]

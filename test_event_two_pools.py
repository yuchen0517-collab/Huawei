import copy

import pytest
from fastapi.testclient import TestClient

import api
import neg_events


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


def create_case():
    response = client.post("/session", json={
        "case_id": "sixparty-2005",
        "player_seat": "cn",
        "mode": "join",
        "ai_mode": "offline",
    })
    assert response.status_code == 200, response.text
    return response.json()


def test_case_session_merges_common_and_case_event_pools():
    state = create_case()
    scenario = api.SESSIONS[state["session_id"]].engine.scenario
    pool = neg_events.load_pool(scenario)
    by_id = {card["id"]: card for card in pool}

    assert by_id["G-01"]["scope"] == "common"
    assert by_id["G-01"]["no_effect"] is True
    assert by_id["G-01"]["art"] == "G-01.jpg"
    assert by_id["EV-01"]["scope"] == "case"
    assert by_id["EV-01"]["source_id"]
    assert by_id["EV-01"]["art"] == "assets/events/EV-01.jpg"
    assert set(scenario["case_sources"]["S01"]) <= {
        "source_id", "name", "issuer", "published_at", "confidence", "url", "quote", "locator",
    }


def test_common_event_is_logged_without_changing_indices():
    state = create_case()
    sid = state["session_id"]
    rec = api.SESSIONS[sid]
    rec.engine.state.round = 3
    before = copy.deepcopy(rec.engine.state.indices)

    class FirstCard:
        @staticmethod
        def random():
            return 0.0

        @staticmethod
        def choice(cards):
            return cards[0]

    card = neg_events.maybe_fire(rec.engine, "cn", "us", FirstCard())
    assert card["id"] == "G-01"
    assert rec.engine.state.indices == before

    projected = client.get(f"/session/{sid}/state?viewer=cn").json()
    event = next(item for item in projected["events"] if item["id"] == "G-01")
    assert event["pool"] == "common"
    assert event["no_effect"] is True
    assert event["impacts"] == []
    assert event["source"] is None
    assert event["art"] == "/common-assets/G-01.jpg"


def test_case_event_projection_includes_public_source():
    state = create_case()
    sid = state["session_id"]
    rec = api.SESSIONS[sid]
    rec.engine.state.apply_index_changes(
        [("cn", "image", 1)], reason="event:EV-02", source="event",
    )

    projected = client.get(f"/session/{sid}/state?viewer=cn").json()
    event = next(item for item in projected["events"] if item["id"] == "EV-02")
    assert event["pool"] == "case"
    assert event["source_id"] == "S06"
    assert event["source"]["source_id"] == "S06"
    assert event["source"]["url"]
    assert event["source"]["quote"]
    assert "private" not in event["source"]
    assert event["art"] == "/cases/sixparty-2005/assets/events/EV-02.jpg"


def test_case_event_asset_is_served_and_traversal_is_rejected():
    ok = client.get("/cases/sixparty-2005/assets/events/EV-01.jpg")
    assert ok.status_code == 200
    assert ok.headers["content-type"].startswith("image/jpeg")

    blocked = client.get("/cases/sixparty-2005/assets/../case.json")
    assert blocked.status_code == 404

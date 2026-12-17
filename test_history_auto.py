"""自动推演 · 历史复刻：有历史真结局的案例逐条回放史实并落到历史结局。"""

import pytest
from fastapi.testclient import TestClient

import api

client = TestClient(api.app, raise_server_exceptions=False)


@pytest.fixture(autouse=True)
def clean_env(monkeypatch, tmp_path):
    monkeypatch.setenv("NEG_OFFLINE", "1")
    monkeypatch.delenv("DEEPSEEK_API_KEY", raising=False)
    monkeypatch.setenv("NEG_SESSION_STORE_DIR", str(tmp_path))
    monkeypatch.setenv("NEG_EVENT_PROB", "0")
    monkeypatch.setenv("NEG_AI_SIDE_TALK", "0")
    api.SESSIONS.clear()
    yield
    api.SESSIONS.clear()


def create_auto(case_id: str, seat: str) -> dict:
    response = client.post("/session", json={
        "case_id": case_id,
        "player_seat": seat,
        "mode": "auto",
        "ai_mode": "offline",
    })
    assert response.status_code == 200, response.text
    return response.json()


def step(session_id: str) -> dict:
    response = client.post(f"/session/{session_id}/auto_step")
    assert response.status_code == 200, response.text
    return response.json()


@pytest.mark.parametrize(
    "case_id, seat, ending_id, rounds",
    [
        ("sixparty-2005", "cn", "E03", 16),
        ("us-france-dst-2021", "us", "E03", 16),
        ("un-natural-resources-1962", "cl", "E01", 17),
        ("us-japan-trade-2019", "us", "E01", 10),
        ("us-australia-fta-2004", "us", "E01", 11),
        ("us-mexico-minute-323", "us", "E01", 12),
        ("un-china-representation-1971", "cn", "E01", 10),
        ("uniting-for-peace-1950", "us", "E01", 11),
        ("nile-waters-1959", "eg", "E01", 9),
        ("itaipu-treaty-1973", "br", "E01", 8),
        ("bakassi-greentree-2006", "ng", "E01", 9),
        ("un-nauru-trusteeship-1947", "au", "E01", 8),
        ("un-southwest-africa-trusteeship-1947", "za", "E01", 9),
        ("un-palestine-partition-1947", "us", "E01", 9),
        ("ru-ua-gas-transit-2019", "ua", "E01", 9),
        ("us-iran-algiers-1981", "us", "E01", 10),
        ("us-ussr-recognition-1933", "us", "E01", 9),
        ("un-budget-2021", "cn", "E01", 9),
        ("un-scale-1972", "us", "E01", 9),
        ("un-scale-1957", "us", "E01", 9),
    ],
)
def test_history_auto_replays_timeline_and_events_to_true_ending(
    case_id, seat, ending_id, rounds
):
    state = create_auto(case_id, seat)
    sid = state["session_id"]
    for _ in range(rounds + 2):
        state = step(sid)
        if state["status"] == "ended":
            break
    assert state["status"] == "ended"
    assert state["ending_id"] == ending_id
    assert state["round"] == rounds
    assert state["scenario"]["max_rounds"] == rounds
    # 每一拍一条历史条目；轮次由历史条目数决定，不再是场景原来的 8 轮。
    assert len(state["events"]) == rounds
    assert [event["round"] for event in state["events"]] == list(range(1, rounds + 1))
    # 历史复刻不产生 AI 自由行动的账本。
    assert state["action_history"] == []
    assert state["clause"]["clause_phase"] == "terminal"
    assert all(clause["locked"] for clause in state["clause"]["states"])


def test_history_auto_advances_one_history_beat_per_step():
    state = create_auto("sixparty-2005", "cn")
    sid = state["session_id"]
    first = step(sid)
    assert first["status"] == "active"
    assert first["round"] == 2
    assert [event["id"] for event in first["events"]] == ["T01"]
    assert first["events"][0]["title"].startswith("历史时间线 · 2003-08-27")
    second = step(sid)
    assert second["round"] == 3
    assert [event["id"] for event in second["events"]] == ["T01", "EV-01"]
    assert second["action_history"] == []


def test_history_auto_survives_session_restore():
    state = create_auto("sixparty-2005", "cn")
    sid = state["session_id"]
    for _ in range(3):
        step(sid)
    api.SESSIONS.clear()
    restored = client.get(f"/session/{sid}/state?viewer=cn")
    assert restored.status_code == 200, restored.text
    body = restored.json()
    assert body["status"] == "active"
    assert body["round"] == 4
    assert [event["id"] for event in body["events"]] == ["T01", "EV-01", "T02"]
    for _ in range(20):
        body = step(sid)
        if body["status"] == "ended":
            break
    assert body["status"] == "ended"
    assert body["ending_id"] == "E03"


def test_chip_auto_keeps_ai_negotiation_without_historical_ending():
    """chip-2025 是「史料局·推演」，没有历史真结局，自动推演仍走 AI 对 AI。"""
    state = create_auto("chip-2025", "cn")
    rec = api.SESSIONS[state["session_id"]]
    assert "history_replay" not in rec.engine.scenario
    for _ in range(30):
        state = step(rec.session_id)
        if state["status"] == "ended":
            break
    assert state["status"] == "ended"
    assert state["ending_id"] is not None
    # 原来的 AI 推进路径会留下行动账本。
    assert state["action_history"]

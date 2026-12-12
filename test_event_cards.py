"""突发事件卡：选题 / 结算 / 投影（11/23）。

事件不单独存档：结算走 `state.apply_index_changes(source="event:<id>")`，
`/state.events` 从 public_events 反推。所以这里既测「触发一次改了多少指数」，
也测「刷新 / 多轮之后不会重复结算、不会凭空多卡」。
"""

from __future__ import annotations

import itertools
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

import api
import neg_events
import scenario_overrides as overrides
from _scenario_fixtures import chip_body, chip_offer_patch
from engine.core import RulesEngine
from load_scenario_bridge import load_scenario

ROOT = Path(__file__).resolve().parent
CHIP_PATH = ROOT / "scenario agent v2" / "data" / "scenarios" / "main_chip_controls.json"
CLIENT = TestClient(api.app, raise_server_exceptions=False)
COUNTER = itertools.count(1)
PARTIES = [
    {"id": "cn", "name": "中方（商务部·工信部）", "role": "我方", "actor": "cn"},
    {"id": "us", "name": "美方（商务部 BIS）", "role": "对方", "actor": "us"},
]


class FixedRng:
    """固定抽中某张卡，并让概率判定必中（random() 返回 0 一定小于 prob）。"""

    def __init__(self, card: dict):
        self.card = card

    def random(self) -> float:
        return 0.0

    def choice(self, seq):
        assert self.card in seq, "指定的卡不在候选池里"
        return self.card


class AnyRng:
    """概率必中、卡随机取第一张：多轮触发时用（上一张不会重复出现）。"""

    def random(self) -> float:
        return 0.0

    def choice(self, seq):
        return seq[0]


class NeverRng:
    """概率永远不中、卡取第一张：用来验证「第一张卡按固定轮次保底」。"""

    def random(self) -> float:
        return 0.999

    def choice(self, seq):
        return seq[0]


@pytest.fixture(autouse=True)
def clean_env(monkeypatch, tmp_path):
    monkeypatch.setenv("NEG_OFFLINE", "1")
    monkeypatch.delenv("DEEPSEEK_API_KEY", raising=False)
    monkeypatch.setenv("NEG_SESSION_STORE_DIR", str(tmp_path))
    # 默认压成「每回合必中、不限次数」，单个用例再按需要覆盖。
    monkeypatch.setenv("NEG_EVENT_PROB", "1")
    monkeypatch.setenv("NEG_EVENT_MIN_GAP", "0")
    monkeypatch.setenv("NEG_EVENT_GAP", "0")
    monkeypatch.setenv("NEG_EVENT_MAX", "0")
    monkeypatch.setenv("NEG_EVENT_FIRST_ROUND", "1")
    monkeypatch.setenv("NEG_EVENT_FIRST_AT", "0")
    monkeypatch.delenv("NEG_EVENT_POOL", raising=False)
    api.SESSIONS.clear()
    yield
    api.SESSIONS.clear()


def make_engine() -> RulesEngine:
    scenario = overrides.apply_overrides(load_scenario(CHIP_PATH))
    scenario["action_points_per_round"] = 10
    scenario["deadlock_rounds"] = 99
    scenario["max_rounds"] = 50
    return RulesEngine(scenario, f"event-test-{next(COUNTER)}")


def apply_one_action(session_id: str, version: int, seq: int):
    payload = {
        "client_action_id": f"evt-{seq}",
        "base_version": version,
        "action_type": "offer",
        "offer_patch": chip_offer_patch(),
        "conditions": [],
        "expected_effect": "事件卡验收：提交一版完整报价。",
        "public_message": "我方报一版完整方案，供对方回应。",
        "card_id": None,
    }
    return CLIENT.post(f"/session/{session_id}/action", json=payload)


def test_pool_is_compute_chip_and_complete():
    pool = neg_events.load_pool({"scenario_id": "scn-chip-controls-0001", "title": "芯片"})
    assert [card["id"] for card in pool] == [f"C{index:02d}" for index in range(1, 11)]
    for card in pool:
        assert card["title"]
        assert card["text"]
        assert card["kind"] in {
            "technology", "scandal", "conflict", "diplomacy", "economy", "disaster", "interlude",
        }
        assert set(card["effects"]) == {"player", "agent"}


def test_maybe_fire_applies_exact_deltas_and_projects_card():
    engine = make_engine()
    engine.state.round = 3
    card = next(item for item in neg_events.load_pool(engine.scenario) if item["id"] == "C01")
    before = {actor: dict(engine.state.indices[actor]) for actor in ("cn", "us")}

    fired = neg_events.maybe_fire(engine, "cn", "us", rng=FixedRng(card))
    assert fired is not None and fired["id"] == "C01"

    for actor, side in (("cn", "player"), ("us", "agent")):
        effects = card["effects"][side]
        for index in ("interest", "image", "trust"):
            delta = int(effects.get(f"{index}_delta", 0) or 0)
            assert engine.state.indices[actor][index] == before[actor][index] + delta

    events = neg_events.events_view(engine.state.public_events, engine.scenario, "cn", PARTIES)
    assert len(events) == 1
    card_view = events[0]
    assert card_view["id"] == "C01"
    assert card_view["round"] == 3
    assert card_view["kind"] == "conflict"
    assert card_view["no_effect"] is False
    impacts = {impact["keys"][0]: impact["deltas"] for impact in card_view["impacts"]}
    assert impacts["cn"] == {"interest": -5, "trust": -2}
    assert impacts["us"] == {"interest": 2, "image": -2, "trust": -2}

    # 反推两次必须是同一份结果：投影本身不写状态，不能越看越多。
    assert neg_events.events_view(
        engine.state.public_events, engine.scenario, "cn", PARTIES
    ) == events


def test_maybe_fire_respects_first_round_probability_and_cap(monkeypatch):
    engine = make_engine()
    card = neg_events.load_pool(engine.scenario)[0]

    monkeypatch.setenv("NEG_EVENT_FIRST_ROUND", "5")
    engine.state.round = 3
    assert neg_events.maybe_fire(engine, "cn", "us", rng=FixedRng(card)) is None

    monkeypatch.setenv("NEG_EVENT_FIRST_ROUND", "1")
    monkeypatch.setenv("NEG_EVENT_PROB", "0")
    engine.state.round = 5
    assert neg_events.maybe_fire(engine, "cn", "us", rng=FixedRng(card)) is None

    monkeypatch.setenv("NEG_EVENT_PROB", "1")
    assert neg_events.maybe_fire(engine, "cn", "us", rng=FixedRng(card)) is not None
    monkeypatch.setenv("NEG_EVENT_MAX", "1")
    engine.state.round = 6
    assert neg_events.maybe_fire(engine, "cn", "us", rng=FixedRng(card)) is None


def test_maybe_fire_keeps_min_gap_between_cards(monkeypatch):
    monkeypatch.setenv("NEG_EVENT_MIN_GAP", "3")
    engine = make_engine()
    engine.state.round = 3
    assert neg_events.maybe_fire(engine, "cn", "us", rng=AnyRng()) is not None
    engine.state.round = 4
    assert neg_events.maybe_fire(engine, "cn", "us", rng=AnyRng()) is None
    engine.state.round = 5
    assert neg_events.maybe_fire(engine, "cn", "us", rng=AnyRng()) is None
    engine.state.round = 6
    assert neg_events.maybe_fire(engine, "cn", "us", rng=AnyRng()) is not None


def test_first_card_fires_at_configured_round(monkeypatch):
    """演示保底：概率一直不中，第一张卡也要按 FIRST_AT 的轮次出来。"""
    monkeypatch.setenv("NEG_EVENT_PROB", "0.30")
    monkeypatch.setenv("NEG_EVENT_FIRST_AT", "3")
    engine = make_engine()
    engine.state.round = 2
    assert neg_events.maybe_fire(engine, "cn", "us", rng=NeverRng()) is None
    engine.state.round = 3
    assert neg_events.maybe_fire(engine, "cn", "us", rng=NeverRng()) is not None

    monkeypatch.setenv("NEG_EVENT_FIRST_AT", "0")
    fresh = make_engine()
    fresh.state.round = 3
    assert neg_events.maybe_fire(fresh, "cn", "us", rng=NeverRng()) is None


def test_state_starts_with_empty_events():
    created = CLIENT.post("/session", json=chip_body())
    assert created.status_code == 200, created.text
    state = CLIENT.get(f"/session/{created.json()['session_id']}/state")
    assert state.status_code == 200, state.text
    assert state.json()["events"] == []


@pytest.mark.skip(
    reason="12/12 turn granularity 改动：单次 /action 后 round 不再立即 +1（见 test_turn_granularity.py）"
)
def test_action_projects_one_event_and_refresh_does_not_double_apply(monkeypatch):
    created = CLIENT.post("/session", json=chip_body())
    assert created.status_code == 200, created.text
    session_id = created.json()["session_id"]

    response = apply_one_action(session_id, 0, 1)
    assert response.status_code == 200, response.text
    after = response.json()
    assert after["round"] == 2
    assert len(after["events"]) == 1
    card = after["events"][0]
    assert card["id"] in {item["id"] for item in neg_events.load_pool({"scenario_id": "scn-chip-controls-0001"})}
    assert card["round"] == after["round"]
    assert card["impacts"], "事件卡必须带指数影响"
    assert {impact["keys"][0] for impact in card["impacts"]} == {"cn", "us"}

    # 再读两次 /state：事件与指数都不能变（投影只读，结算只发生一次）。
    first = CLIENT.get(f"/session/{session_id}/state").json()
    second = CLIENT.get(f"/session/{session_id}/state").json()
    assert first["events"] == after["events"] == second["events"]
    assert first["indices"] == after["indices"] == second["indices"]


def test_action_disabled_when_probability_zero(monkeypatch):
    monkeypatch.setenv("NEG_EVENT_PROB", "0")
    created = CLIENT.post("/session", json=chip_body())
    assert created.status_code == 200, created.text
    response = apply_one_action(created.json()["session_id"], 0, 1)
    assert response.status_code == 200, response.text
    assert response.json()["events"] == []

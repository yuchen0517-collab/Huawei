"""12/10 任务 A 回归：多边事件结算（effects 按 party_id）。

覆盖任务 A 验收：
1. 六方一张卡命中 P1/P3/P5 → 只有这三方指数变化，另三方不变；
2. 同一张卡在双边用 player/agent → 与旧口径完全一致；
3. 六方出现 player 键 → E_EFFECT_PARTY（未知键 / 非法 delta 键同理）；
4. index_history 能查到 reason="event:C01"，且 delta 之和 = 前后差值。
"""

import json
import uuid
from pathlib import Path

import pytest

import api
import neg_events
from engine.core import RulesEngine

ROOT = Path(__file__).resolve().parent
FIXTURE = ROOT / "C 11.12 三指数" / "tests" / "fixtures" / "sixparty_case.json"
SIX = ["P1", "P2", "P3", "P4", "P5", "P6"]


def load_fixture():
    return json.loads(FIXTURE.read_text(encoding="utf-8-sig"))


def make_engine():
    data = load_fixture()
    scenario = {key: value for key, value in data.items() if key != "cards"}
    return RulesEngine(scenario, f"six-evt-{uuid.uuid4().hex[:8]}"), data["cards"]


def test_sixparty_card_hits_only_p1_p3_p5():
    engine, cards = make_engine()
    card = cards[0]
    before = {party: dict(engine.state.indices[party]) for party in SIX}

    changes = neg_events.resolve_effects(card, SIX, "P1", "P2")
    assert {party for party, _index, _delta in changes} == {"P1", "P3", "P5"}

    engine.state.apply_index_changes(changes, reason="event:C01", source="event")
    for party in SIX:
        expected = dict(before[party])
        for hit_party, index, delta in changes:
            if hit_party == party:
                expected[index] += delta
        assert engine.state.indices[party] == expected
    for party in ("P2", "P4", "P6"):
        assert engine.state.indices[party] == before[party]


def test_bilateral_alias_matches_legacy():
    card = {
        "effects": {
            "player": {"interest_delta": -5, "trust_delta": -2},
            "agent": {"interest_delta": 2, "image_delta": -2, "trust_delta": -2},
        }
    }
    changes = set(neg_events.resolve_effects(card, ["cn", "us"], "cn", "us"))
    legacy = set()
    for actor, side in (("cn", "player"), ("us", "agent")):
        for index, delta in neg_events._card_effects(card, side).items():
            legacy.add((actor, index, delta))
    assert changes == legacy


def test_sixparty_alias_rejected():
    with pytest.raises(neg_events.EffectConfigError) as info:
        neg_events.resolve_effects({"effects": {"player": {"interest_delta": 1}}}, SIX, "P1", "P2")
    assert info.value.code == "E_EFFECT_PARTY"


def test_bad_delta_field_rejected():
    with pytest.raises(neg_events.EffectConfigError) as info:
        neg_events.resolve_effects({"effects": {"P1": {"foo_delta": 1}}}, SIX, "P1", "P2")
    assert info.value.code == "E_EFFECT_FIELD"


def test_unknown_key_rejected():
    with pytest.raises(neg_events.EffectConfigError) as info:
        neg_events.resolve_effects({"effects": {"X": {"interest_delta": 1}}}, ["cn", "us"], "cn", "us")
    assert info.value.code == "E_EFFECT_PARTY"


def test_unseated_party_skipped():
    card = {"effects": {"P1": {"interest_delta": -5}, "P3": {"image_delta": 3}, "P5": {"trust_delta": -2}}}
    changes = neg_events.resolve_effects(card, ["P1", "P2", "P3"], "P1", "P2")
    assert {party for party, _i, _d in changes} == {"P1", "P3"}


def test_index_history_reason_and_delta_sum(monkeypatch):
    engine, cards = make_engine()
    card = cards[0]
    monkeypatch.setattr(neg_events, "load_pool", lambda scenario=None: [card])
    for name, value in (
        ("NEG_EVENT_PROB", "1"),
        ("NEG_EVENT_MIN_GAP", "0"),
        ("NEG_EVENT_GAP", "0"),
        ("NEG_EVENT_MAX", "0"),
        ("NEG_EVENT_FIRST_ROUND", "1"),
        ("NEG_EVENT_FIRST_AT", "0"),
    ):
        monkeypatch.setenv(name, value)
    engine.state.round = 3
    initial = {party: dict(engine.state.indices[party]) for party in SIX}

    fired = neg_events.maybe_fire(engine, "P1", "P2")
    assert fired is not None and fired["id"] == "C01"

    public = engine.public_state("P1")
    rows = api.index_history_view(public, "P1")
    assert rows and all(row["reason"] == "event:C01" for row in rows)
    for index in ("interest", "image", "trust"):
        delta_sum = sum(row["delta"] for row in rows if row["index"] == index)
        assert delta_sum == engine.state.indices["P1"][index] - initial["P1"][index]
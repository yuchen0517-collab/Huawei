"""12/13 兼容层回归：让 C 的引擎吃得下 B 的 case.json 字段形状。

四条断言：
1. events.effects 同时认 {"cn": {"trust": 1}} 与 {"trust_delta": 1}；
2. endings 同时认 id / ending_id；
3. terminal 的 WALK_AWAY / TIMEOUT 与引擎 WITHDRAWAL / ROUNDS_EXHAUSTED 等价；
4. allowed_flags 可扩展、endings_require_fallback=False 时允许没有兜底。
"""

from types import SimpleNamespace
from pathlib import Path
import sys

import pytest

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "C 11.12 三指数"))

import neg_events
from engine import endings

SIX = [
    {"id": "cn", "name": "中国"},
    {"id": "us", "name": "美国"},
    {"id": "kp", "name": "朝鲜"},
    {"id": "kr", "name": "韩国"},
    {"id": "jp", "name": "日本"},
    {"id": "ru", "name": "俄罗斯"},
]
ACTORS = [party["id"] for party in SIX]


def test_effects_accept_plain_index_keys():
    card = {
        "effects": {
            "cn": {"trust": 1},
            "us": {"interest_delta": -2},
            "kr": {"trust_delta": 2},
        }
    }
    changes = neg_events.resolve_effects(card, ACTORS, "cn", "us")
    assert ("cn", "trust", 1) in changes
    assert ("us", "interest", -2) in changes
    assert ("kr", "trust", 2) in changes


def test_effects_reject_unknown_key():
    card = {"effects": {"xx": {"trust": 1}}}
    with pytest.raises(neg_events.EffectConfigError) as exc:
        neg_events.resolve_effects(card, ACTORS, "cn", "us")
    assert exc.value.code == "E_EFFECT_PARTY"


def _scenario(endings_table, **extra):
    scenario = {
        "case_id": "sixparty-2005",
        "parties": SIX,
        "vote_rule": {"mode": "two_thirds", "threshold": None, "veto": []},
        "max_rounds": 8,
        "endings": endings_table,
    }
    scenario.update(extra)
    return scenario


def _state(**overrides):
    base = {
        "signatures": {"cn": 1, "us": 1},
        "current_version": 1,
        "flags": ["darkline_used"],
        "agreement": SimpleNamespace(clauses={"I1": {"option": "O3"}}),
        "indices": {},
    }
    base.update(overrides)
    return SimpleNamespace(**base)


def test_ending_id_alias_and_walk_away_terminal():
    table = [
        {
            "ending_id": "E01",
            "title": "朝美密约",
            "summary": "密约成形",
            "type": "collapse",
            "condition": {
                "terminal": ["WALK_AWAY"],
                "clauses": {"I1": {"op": "in", "value": ["O3", "O4"]}},
                "signatories_min": 2,
                "indices": {},
                "flags": ["darkline_used"],
            },
        },
        {
            "ending_id": "E99",
            "title": "兜底",
            "summary": "",
            "condition": {"terminal": ["DEADLOCK"]},
        },
    ]
    scenario = _scenario(table, allowed_flags=["darkline_used"], endings_require_fallback=False)
    endings.validate_endings(scenario)  # 不抛即通过：ending_id / flag / fallback 都兼容

    result = endings.resolve_ending(_state(), scenario, "WITHDRAWAL")
    assert result["id"] == "E01"
    assert result["title"] == "朝美密约"


def test_timeout_terminal_alias():
    table = [
        {
            "ending_id": "E07",
            "title": "超时",
            "summary": "",
            "condition": {"terminal": ["TIMEOUT"]},
        }
    ]
    scenario = _scenario(table, endings_require_fallback=False)
    result = endings.resolve_ending(_state(signatures={"cn": 1}, flags=[], agreement=None), scenario, "ROUNDS_EXHAUSTED")
    assert result["id"] == "E07"


def test_fallback_still_required_by_default():
    table = [
        {
            "ending_id": "E01",
            "title": "x",
            "condition": {"terminal": ["WALK_AWAY"]},
        }
    ]
    with pytest.raises(endings.EndingsConfigError) as exc:
        endings.validate_endings(_scenario(table))
    assert "E_NO_FALLBACK" in str(exc.value)

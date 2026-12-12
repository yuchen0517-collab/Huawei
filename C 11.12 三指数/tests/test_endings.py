"""结局求值器骨架回归（12/08）。

覆盖任务书第 5 节：
- fixture 的 condition 只允许 5 个键；
- 同一局日志，6/6 与 4/6 两种打法必须得到不同 ending_id；
- fork（深拷贝重建）后结果一致；
- 其余四个结局占位冒烟；
- 旧双边会话没有 signatures 字段时仍按 terminal_type 直译。
"""

import copy
import json
import os
import unittest
from types import SimpleNamespace

from engine.endings import ENDING_IDS, ENDING_KEYS, resolve_ending
from tests import ROOT

FIXTURE_PATH = os.path.join(ROOT, "tests", "fixtures", "endings_sixparty.json")
TODO_CLAUSES = ("TODO_CLAUSE_1", "TODO_CLAUSE_2", "TODO_CLAUSE_3")
ALL_PARTIES = ["P%d" % index for index in range(1, 7)]


def load_fixture():
    with open(FIXTURE_PATH, "r", encoding="utf-8") as handle:
        return json.load(handle)


def sixparty_scenario():
    data = load_fixture()
    return {
        "scenario_id": "sixparty-test",
        "parties": [{"id": party} for party in ALL_PARTIES],
        "endings": data["endings"],
        "vote_rule": {"mode": "2/3", "threshold": 0.667, "veto": []},
    }


def sixparty_state(signed_parties=()):
    return SimpleNamespace(
        current_version=3,
        signatures={party: 3 for party in signed_parties},
        agreement=SimpleNamespace(
            clauses={name: {"option": "TODO", "note": ""} for name in TODO_CLAUSES}
        ),
        indices={
            party: {"interest": 60, "image": 50, "trust": 50}
            for party in ALL_PARTIES
        },
        flags=[],
        round=5,
        status="ended",
    )


def snapshot(state):
    return {
        "current_version": state.current_version,
        "signatures": dict(state.signatures),
        "clauses": sorted(state.agreement.clauses),
        "indices": copy.deepcopy(state.indices),
        "flags": list(state.flags),
    }


class ConditionShapeTest(unittest.TestCase):
    def test_fixture_conditions_use_only_five_keys(self):
        data = load_fixture()
        self.assertEqual(
            {entry["id"] for entry in data["endings"]}, set(ENDING_IDS)
        )
        for entry in data["endings"]:
            with self.subTest(ending=entry["id"]):
                self.assertEqual(set(entry["condition"]), set(ENDING_KEYS))


class SixPartyEndingTest(unittest.TestCase):
    def test_full_agreement_six_of_six(self):
        result = resolve_ending(
            sixparty_state(ALL_PARTIES), sixparty_scenario(), "FULL_AGREEMENT"
        )
        self.assertEqual(result["id"], "FULL_AGREEMENT")
        self.assertIn("signatories=6/6", result["matched"])

    def test_coalition_agreement_four_of_six(self):
        result = resolve_ending(
            sixparty_state(ALL_PARTIES[:4]), sixparty_scenario(), "PARTIAL_AGREEMENT"
        )
        self.assertEqual(result["id"], "COALITION_AGREEMENT")
        self.assertIn("signatories=4/6", result["matched"])

    def test_two_plays_same_log_get_different_ending(self):
        scenario = sixparty_scenario()
        base_log = sixparty_state(())

        play_full = copy.deepcopy(base_log)
        play_full.signatures = {party: 3 for party in ALL_PARTIES}
        play_coalition = copy.deepcopy(base_log)
        play_coalition.signatures = {party: 3 for party in ALL_PARTIES[:4]}

        full = resolve_ending(play_full, scenario, "FULL_AGREEMENT")
        coalition = resolve_ending(play_coalition, scenario, "PARTIAL_AGREEMENT")
        self.assertNotEqual(full["id"], coalition["id"])

    def test_fork_deepcopy_is_stable(self):
        scenario = sixparty_scenario()
        state = sixparty_state(ALL_PARTIES)
        forked = copy.deepcopy(state)
        self.assertEqual(
            resolve_ending(state, scenario, "FULL_AGREEMENT"),
            resolve_ending(forked, scenario, "FULL_AGREEMENT"),
        )

    def test_resolve_does_not_mutate_state_or_scenario(self):
        scenario = sixparty_scenario()
        state = sixparty_state(ALL_PARTIES[:4])
        before_state = snapshot(state)
        before_scenario = copy.deepcopy(scenario)
        resolve_ending(state, scenario, "PARTIAL_AGREEMENT")
        self.assertEqual(snapshot(state), before_state)
        self.assertEqual(scenario, before_scenario)

    def test_less_than_threshold_does_not_seal(self):
        result = resolve_ending(
            sixparty_state(ALL_PARTIES[:3]), sixparty_scenario(), "PARTIAL_AGREEMENT"
        )
        self.assertEqual(result["id"], "DEADLOCK")


class PlaceholderEndingSmokeTest(unittest.TestCase):
    def test_deadlock_walk_away_timeout_redline_smoke(self):
        cases = (
            ("DEADLOCK", "DEADLOCK"),
            ("WITHDRAWAL", "WALK_AWAY"),
            ("ROUNDS_EXHAUSTED", "TIMEOUT"),
            ("REDLINE_BREACH", "REDLINE_BREACH"),
        )
        for terminal_type, expected in cases:
            with self.subTest(terminal=terminal_type):
                result = resolve_ending(
                    sixparty_state(()), sixparty_scenario(), terminal_type
                )
                self.assertEqual(result["id"], expected)
                self.assertTrue(result["title"])


class LegacyDoublePartyTest(unittest.TestCase):
    def test_missing_signatures_keeps_double_party_semantics(self):
        state = SimpleNamespace(current_version=1, agreement=None, indices={})
        scenario = {"parties": [{"id": "cn"}, {"id": "us"}]}
        for terminal_type, expected in (
            ("FULL_AGREEMENT", "FULL_AGREEMENT"),
            ("PARTIAL_AGREEMENT", "COALITION_AGREEMENT"),
            ("WITHDRAWAL", "WALK_AWAY"),
            ("ROUNDS_EXHAUSTED", "TIMEOUT"),
        ):
            with self.subTest(terminal=terminal_type):
                result = resolve_ending(state, scenario, terminal_type)
                self.assertEqual(result["id"], expected)

    def test_empty_signatures_dict_on_double_party_still_legacy(self):
        """12/09 若给引擎 state 补默认空 dict，双边旧会话不得被改写。"""
        state = SimpleNamespace(
            current_version=1, agreement=None, indices={}, signatures={}
        )
        scenario = {"parties": [{"id": "cn"}, {"id": "us"}]}
        result = resolve_ending(state, scenario, "FULL_AGREEMENT")
        self.assertEqual(result["id"], "FULL_AGREEMENT")


if __name__ == "__main__":
    unittest.main()
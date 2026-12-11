"""12/09 任务 B 回归：表驱动结局求值 + 装载校验。

覆盖任务书 §3.4：
- FULL_AGREEMENT / COALITION_AGREEMENT / DEADLOCK 三条必过；
- 两条命中按 endings[] 顺序取第一条；
- 硬红线越界 → WALK_AWAY 且优先于协议；软红线不改 ending；
- dict clauses 的 >= <= == in；
- 装载校验错误码 E_CONDITION_KEY / E_CONDITION_OP / E_SIGNATORIES_TYPE / E_FLAG，
  以及 ending_id 重复、无 fallback；条件缺失允许装载且求值跳过记 warning。
"""

import copy
import unittest
from types import SimpleNamespace

from engine.core import RulesEngine
from engine.endings import (
    EndingsConfigError,
    resolve_ending,
    validate_endings,
)
from engine.state import Offer
from engine.validator import is_redline_violation

ALL = ["P%d" % index for index in range(1, 7)]


def scenario(endings):
    return {
        "scenario_id": "case-1209",
        "case_id": "case-1209",
        "parties": [{"id": party} for party in ALL],
        "endings": endings,
        "vote_rule": {"mode": "two_thirds", "threshold": None, "veto": []},
    }


def state(signed=(), flags=None, clauses=None):
    return SimpleNamespace(
        current_version=1,
        signatures={party: 1 for party in signed},
        agreement=SimpleNamespace(clauses=clauses or {}),
        indices={party: {"interest": 60, "image": 50, "trust": 50} for party in ALL},
        flags=list(flags or []),
        round=3,
        status="ended",
    )


def base_endings():
    return [
        {
            "id": "FULL_AGREEMENT",
            "title": "完整协议",
            "condition": {
                "terminal": ["FULL_AGREEMENT"],
                "clauses": [],
                "signatories_min": 6,
                "indices": {},
                "flags": [],
            },
            "summary": "六方全签。",
        },
        {
            "id": "COALITION_AGREEMENT",
            "title": "联合协议",
            "condition": {
                "terminal": ["PARTIAL_AGREEMENT"],
                "clauses": [],
                "signatories_min": 4,
                "indices": {},
                "flags": [],
            },
            "summary": "四方以上签署。",
        },
        {
            "id": "DEADLOCK",
            "title": "僵局",
            "condition": {},
            "summary": "兜底僵局。",
        },
    ]


class EndingMatchTest(unittest.TestCase):
    def test_full_coalition_deadlock(self):
        scn = scenario(base_endings())
        self.assertEqual(resolve_ending(state(ALL), scn, "FULL_AGREEMENT")["id"], "FULL_AGREEMENT")
        self.assertEqual(resolve_ending(state(ALL[:4]), scn, "PARTIAL_AGREEMENT")["id"], "COALITION_AGREEMENT")
        self.assertEqual(resolve_ending(state(ALL[:3]), scn, "PARTIAL_AGREEMENT")["id"], "DEADLOCK")
        self.assertEqual(resolve_ending(state(()), scn, "DEADLOCK")["id"], "DEADLOCK")

    def test_two_matches_takes_first(self):
        endings = [
            {"id": "FIRST", "title": "A", "condition": {"terminal": []}, "summary": "a"},
            {"id": "SECOND", "title": "B", "condition": {}, "summary": "b"},
        ]
        result = resolve_ending(state(ALL), scenario(endings), "ANY")
        self.assertEqual(result["id"], "FIRST")

    def test_hard_redline_priority_over_agreement(self):
        scn = scenario(base_endings())
        result = resolve_ending(state(ALL, flags=["redline_breached"]), scn, "FULL_AGREEMENT")
        self.assertEqual(result["id"], "WALK_AWAY")
        result2 = resolve_ending(
            state(ALL, flags=["redline_breached__P3"]), scn, "FULL_AGREEMENT"
        )
        self.assertEqual(result2["id"], "WALK_AWAY")

    def test_soft_redline_does_not_change_ending(self):
        scn = scenario(base_endings())
        result = resolve_ending(
            state(ALL, flags=["redline_soft_touched"]), scn, "FULL_AGREEMENT"
        )
        self.assertEqual(result["id"], "FULL_AGREEMENT")

    def test_dict_clauses_operators(self):
        endings = [
            {
                "id": "AGREED",
                "title": "达成",
                "condition": {
                    "terminal": ["FULL_AGREEMENT"],
                    "clauses": {
                        "I1": {"op": ">=", "value": 800},
                        "I2": {"op": "<=", "value": 100},
                        "I3": {"op": "in", "value": ["O1", "O2"]},
                        "I4": {"op": "==", "value": "O1"},
                    },
                    "signatories_min": 6,
                    "indices": {},
                    "flags": [],
                },
                "summary": "ok",
            },
            {"id": "DEADLOCK", "title": "僵局", "condition": {}, "summary": "fallback"},
        ]
        scn = scenario(endings)
        good = {"I1": {"option": 800}, "I2": {"option": 100}, "I3": {"option": "O2"}, "I4": {"option": "O1"}}
        self.assertEqual(resolve_ending(state(ALL, clauses=good), scn, "FULL_AGREEMENT")["id"], "AGREED")
        bad = dict(good, I1={"option": 700})
        self.assertEqual(resolve_ending(state(ALL, clauses=bad), scn, "FULL_AGREEMENT")["id"], "DEADLOCK")

    def test_missing_condition_skipped_with_warning(self):
        endings = [
            {"id": "E07", "title": "人道突破", "condition": None, "summary": "TODO"},
            {"id": "DEADLOCK", "title": "僵局", "condition": {}, "summary": "fallback"},
        ]
        warnings = []
        result = resolve_ending(state(ALL), scenario(endings), "ANY", warnings=warnings)
        self.assertEqual(result["id"], "DEADLOCK")
        self.assertTrue(any(w["code"] == "ENDING_CONDITION_MISSING" for w in warnings))


class ValidateEndingsTest(unittest.TestCase):
    def _raises(self, endings, code, require_fallback=True):
        with self.assertRaises(EndingsConfigError) as ctx:
            validate_endings(scenario(endings), require_fallback=require_fallback)
        self.assertEqual(ctx.exception.code, code)

    def test_condition_extra_key(self):
        self._raises(
            [{"id": "X", "condition": {"terminal": [], "bogus": 1}}, {"id": "F", "condition": {}}],
            "E_CONDITION_KEY",
        )

    def test_bad_operator(self):
        self._raises(
            [
                {"id": "X", "condition": {"clauses": {"I1": {"op": ">", "value": 1}}}},
                {"id": "F", "condition": {}},
            ],
            "E_CONDITION_OP",
        )

    def test_in_requires_array(self):
        self._raises(
            [
                {"id": "X", "condition": {"clauses": {"I3": {"op": "in", "value": "O1"}}}},
                {"id": "F", "condition": {}},
            ],
            "E_CONDITION_OP",
        )

    def test_signatories_type(self):
        self._raises(
            [{"id": "X", "condition": {"signatories_min": "6"}}, {"id": "F", "condition": {}}],
            "E_SIGNATORIES_TYPE",
        )

    def test_runtime_flag_in_data(self):
        self._raises(
            [{"id": "X", "condition": {"flags": ["redline_breached"]}}, {"id": "F", "condition": {}}],
            "E_FLAG",
        )

    def test_unknown_flag(self):
        self._raises(
            [{"id": "X", "condition": {"flags": ["bogus"]}}, {"id": "F", "condition": {}}],
            "E_FLAG",
        )

    def test_duplicate_ending_id(self):
        self._raises(
            [{"id": "X", "condition": {}}, {"id": "X", "condition": {}}],
            "E_ENDING_DUPLICATE",
        )

    def test_no_fallback(self):
        self._raises(
            [
                {"id": "X", "condition": {"terminal": ["FULL_AGREEMENT"]}},
                {"id": "Y", "condition": {"terminal": ["DEADLOCK"]}},
            ],
            "E_NO_FALLBACK",
        )

    def test_missing_condition_allowed_and_warned(self):
        warnings = validate_endings(
            scenario(
                [
                    {"id": "E07", "condition": None},
                    {"id": "F", "condition": {}},
                ]
            )
        )
        self.assertTrue(any(w["code"] == "ENDING_CONDITION_MISSING" for w in warnings))


def redline_scenario(soft=False):
    positions = {
        party: {
            "ideal": 900,
            "redline": 800,
            "redline_direction": "below_is_violation",
            "soft": soft,
        }
        for party in ALL
    }
    return {
        "scenario_id": "case-redline",
        "case_id": "case-redline",
        "parties": [{"id": party} for party in ALL],
        "clauses": [
            {
                "name": "I1",
                "type": "numeric",
                "initial": 900,
                "range": [0, 1000],
                "positions": positions,
            }
        ],
        "endings": base_endings(),
        "vote_rule": {"mode": "two_thirds", "threshold": None, "veto": []},
    }


def engine_with_agreement(soft=False, option=799):
    scenario = redline_scenario(soft)
    engine = RulesEngine(scenario, "redline-scan")
    engine.state.agreement = Offer(
        action_id="x",
        actor="P1",
        version=0,
        clauses={"I1": {"option": option, "note": ""}},
        created_round=1,
        kind="agreement",
        conditions=[],
    )
    engine.finish("FULL_AGREEMENT")
    return engine, scenario


class RedlineTerminalScanTest(unittest.TestCase):
    def test_hard_redline_strict_breach_marks_flags_and_withdraws(self):
        engine, scenario = engine_with_agreement(option=799)
        self.assertEqual(engine.state.terminal["type"], "WITHDRAWAL")
        self.assertIn("redline_breached", engine.state.flags)
        self.assertIn("redline_breached__P3", engine.state.flags)
        self.assertEqual(
            resolve_ending(engine.state, scenario, "WITHDRAWAL")["id"], "WALK_AWAY"
        )

    def test_boundary_value_is_not_breach(self):
        engine, _scenario = engine_with_agreement(option=800)
        self.assertEqual(engine.state.terminal["type"], "FULL_AGREEMENT")
        self.assertNotIn("redline_breached", engine.state.flags)
        self.assertFalse(
            any(flag.startswith("redline_breached__") for flag in engine.state.flags)
        )

    def test_soft_redline_only_touches_flag(self):
        engine, _scenario = engine_with_agreement(soft=True, option=799)
        self.assertEqual(engine.state.terminal["type"], "FULL_AGREEMENT")
        self.assertIn("redline_soft_touched", engine.state.flags)
        self.assertNotIn("redline_breached", engine.state.flags)

    def test_fork_deepcopy_recomputes_same_ending(self):
        engine, scenario = engine_with_agreement(option=799)
        forked = copy.deepcopy(engine.state)
        original = resolve_ending(engine.state, scenario, "WITHDRAWAL")
        copied = resolve_ending(forked, scenario, "WITHDRAWAL")
        self.assertEqual(original, copied)
        self.assertEqual(copied["id"], "WALK_AWAY")


class StrictRedlineBoundaryTest(unittest.TestCase):
    def test_is_redline_violation_boundary_is_strict(self):
        clause = redline_scenario(False)["clauses"][0]
        self.assertFalse(is_redline_violation(clause, 800, "P1"))
        self.assertTrue(is_redline_violation(clause, 799, "P1"))
        self.assertFalse(is_redline_violation(clause, 801, "P1"))


if __name__ == "__main__":
    unittest.main()
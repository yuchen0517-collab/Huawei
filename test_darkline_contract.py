"""W1 契约测试：交易单状态机、事件形状、额度常量与错误码。

对应《暗线_阶段划分_1211.md》W1 与《暗线_PRD_1211.md》§3.2 / §3.3 / §3.4 / §7.1 / §8。
这些用例不碰 api.py，也不起服务：契约漂移必须在单测这一层就被拦住，
不能等到 e2e 表现为「交易莫名不结算」。
"""
from __future__ import annotations

import json

import pytest

import darkline_contract as dc


# ---------------------------------------------------------------------------
# 常量与状态集
# ---------------------------------------------------------------------------
def test_contract_version_and_event_names_are_frozen():
    assert dc.CONTRACT_VERSION == "1.0"
    assert dc.EVENTS == ("clause_freeze", "ballot_open", "ballot_settle", "obligor_action")


def test_status_partition_covers_every_status_once():
    assert set(dc.OPEN_STATUSES) | set(dc.CLOSED_STATUSES) < set(dc.SLIP_STATUSES)
    assert not set(dc.OPEN_STATUSES) & set(dc.CLOSED_STATUSES)
    # 剩下四种是「已接受」链上的中间态，既不算谈判中，也不算结束。
    assert set(dc.SLIP_STATUSES) - set(dc.OPEN_STATUSES) - set(dc.CLOSED_STATUSES) == {
        "accepted",
        "partially_settled",
    }


def test_quota_constants_match_prd_defaults():
    assert dc.MAX_HANDS == 3
    assert dc.MAX_ROUNDS_PER_CLAUSE == 5
    assert dc.SLIPS_PER_SEAT_PER_GLOBAL_ROUND == 1
    assert dc.OPEN_TALKS_PER_PAIR == 1
    assert dc.OPEN_SLIPS_PER_PAIR_PER_CLAUSE == 1
    assert dc.SLIPS_TOTAL_PER_SESSION == 24
    assert dc.AI_INITIATED_SOFT_CAP == 8
    assert dc.AI_INITIATED_PER_PAIR_CAP == 2


def test_error_codes_cover_prd_section8():
    expected = {
        "INVALID_PARTY",
        "SIDE_TALK_DISABLED",
        "SIDE_TALK_LIMIT",
        "SLIP_NOT_FOUND",
        "SLIP_HANDS_EXCEEDED",
        "SLIP_NOT_YOUR_TURN",
        "SLIP_TARGET_CLOSED",
    }
    assert expected <= set(dc.ERROR_CODES)
    assert dc.ERROR_CODES["SLIP_NOT_FOUND"] == 404
    assert dc.ERROR_CODES["SIDE_TALK_LIMIT"] == 409


def test_error_codes_only_grew_by_slip_closed():
    """阶段八（W7）只加了一个码：已结束的单被再操作时，需要一个说得出口的 409。"""
    assert dc.ERROR_CODES["SLIP_CLOSED"] == 409
    assert set(dc.ERROR_CODES) == {
        "INVALID_PARTY",
        "SIDE_TALK_DISABLED",
        "INVALID_TERMS",
        "SLIP_NOT_FOUND",
        "SIDE_TALK_LIMIT",
        "SLIP_HANDS_EXCEEDED",
        "SLIP_NOT_YOUR_TURN",
        "SLIP_TARGET_CLOSED",
        "SLIP_CLOSED",
    }


def test_side_talk_action_vocabulary_is_frozen():
    """四个动作就是 PRD §8 的全部取值；``expired`` 是状态，不是动作。"""
    assert dc.SIDE_TALK_ACTIONS == ("propose", "counter", "accept", "reject")


# ---------------------------------------------------------------------------
# 状态迁移
# ---------------------------------------------------------------------------
def test_transition_table_matches_prd():
    # 未接受的三态之间可以还价、接受、拒绝、谈崩。
    for source in ("pending", "countered"):
        for target in ("countered", "accepted", "rejected", "expired"):
            assert dc.can_transition(source, target), (source, target)
    # 已接受之后只能往结束走。
    assert dc.can_transition("accepted", "partially_settled")
    assert dc.can_transition("accepted", "settled")
    assert dc.can_transition("partially_settled", "settled")
    # 已接受绝不能回到未接受态，也不能超时/被拒。
    for target in ("draft", "pending", "countered", "rejected", "expired"):
        assert not dc.can_transition("accepted", target), target


def test_terminal_states_have_no_outgoing():
    for status in dc.CLOSED_STATUSES:
        assert dc.SLIP_TRANSITIONS[status] == frozenset(), status
        for target in dc.SLIP_STATUSES:
            assert not dc.can_transition(status, target), (status, target)


def test_unknown_status_is_not_silently_allowed():
    assert not dc.can_transition("nope", "pending")
    assert not dc.can_transition("pending", "nope")
    with pytest.raises(dc.ContractError, match="status 未知"):
        dc.require_transition("nope", "pending")
    with pytest.raises(dc.ContractError, match="status 未知"):
        dc.require_transition("pending", "nope")


def test_require_transition_message_names_both_states():
    with pytest.raises(dc.ContractError) as excinfo:
        dc.require_transition("settled", "pending")
    assert "settled" in str(excinfo.value) and "pending" in str(excinfo.value)
    dc.require_transition("pending", "countered")  # 合法迁移不抛


def test_hands_limit_stops_at_three():
    assert dc.can_counter(1) and dc.can_counter(2)
    assert not dc.can_counter(3)
    assert not dc.can_counter(0)
    with pytest.raises(dc.ContractError):
        dc.can_counter("2")


def test_side_talk_enabled_only_for_multilateral_player_games():
    assert dc.side_talk_enabled(6, "join")
    assert dc.side_talk_enabled(3, "join")
    assert not dc.side_talk_enabled(2, "join")   # 双边局没有“旁人”
    assert not dc.side_talk_enabled(6, "auto")   # 纯自动推演局没有玩家
    with pytest.raises(dc.ContractError):
        dc.side_talk_enabled(True, "join")
    with pytest.raises(dc.ContractError):
        dc.side_talk_enabled(6, "")


# ---------------------------------------------------------------------------
# 表决
# ---------------------------------------------------------------------------
def test_ballot_id_is_deterministic():
    assert dc.make_ballot_id("I1", 4) == "ballot-I1-v4"
    assert dc.make_ballot_id("I1", 4) == dc.make_ballot_id("I1", 4)
    assert dc.make_ballot_id("I1", 5) != dc.make_ballot_id("I1", 4)


def test_new_ballot_is_valid_and_bound_to_version():
    ballot = dc.new_ballot("I3", 7, global_round=12)
    assert ballot["ballot_id"] == "ballot-I3-v7"
    assert ballot["votes"] == {}
    assert ballot["result"] is None
    assert dc.validate_ballot(ballot) == ballot


def test_ballot_id_mismatch_is_rejected():
    ballot = dc.new_ballot("I3", 7, global_round=12)
    ballot["ballot_id"] = "ballot-I1-v7"
    with pytest.raises(dc.ContractError, match="ballot_id"):
        dc.validate_ballot(ballot)


# ---------------------------------------------------------------------------
# 事件
# ---------------------------------------------------------------------------
EVENT_PAYLOADS = {
    "clause_freeze": {"clause_id": "I1", "proposal_version": 3, "draft_value": "O2"},
    "ballot_open": {"clause_id": "I1", "ballot_id": "ballot-I1-v3", "proposal_version": 3},
    "ballot_settle": {
        "clause_id": "I1",
        "ballot_id": "ballot-I1-v3",
        "proposal_version": 3,
        "votes": {"cn": "yes", "us": "no", "kp": "abstain"},
        "draft_value": "O2",
        "passed": True,
    },
    "obligor_action": {"actor": "kp", "clause_id": "I3", "option": "O1", "global_round": 4},
}


@pytest.mark.parametrize("kind", dc.EVENTS)
def test_event_roundtrip_all_kinds(kind):
    event = dc.make_event(kind, **EVENT_PAYLOADS[kind])
    assert event["event"] == kind
    assert dc.validate_event(event) == event
    json.dumps(event)  # 必须能直接进快照


def test_event_unknown_kind_is_rejected():
    with pytest.raises(dc.ContractError, match="未知事件"):
        dc.make_event("slip_settled", clause_id="I1")
    with pytest.raises(dc.ContractError, match="未知"):
        dc.validate_event({"event": "nope"})


def test_event_missing_field_is_rejected_with_path():
    payload = dict(EVENT_PAYLOADS["ballot_settle"])
    payload.pop("votes")
    with pytest.raises(dc.ContractError, match=r"ballot_settle\.votes"):
        dc.make_event("ballot_settle", **payload)


def test_event_extra_field_is_rejected_to_stop_drift():
    payload = dict(EVENT_PAYLOADS["ballot_open"])
    payload["note"] = "临时加个字段"
    with pytest.raises(dc.ContractError, match="不是已冻结字段"):
        dc.make_event("ballot_open", **payload)


def test_event_type_checks():
    with pytest.raises(dc.ContractError):  # bool 不是 int
        dc.make_event(
            "ballot_open", clause_id="I1", ballot_id="ballot-I1-v1", proposal_version=True
        )
    with pytest.raises(dc.ContractError, match="votes"):
        dc.make_event(
            "ballot_settle",
            clause_id="I1",
            ballot_id="ballot-I1-v1",
            proposal_version=1,
            votes={"cn": "maybe"},
            draft_value="O2",
            passed=True,
        )
    with pytest.raises(dc.ContractError):  # 未通过必须是布尔值，不接受 "false" 字符串
        dc.make_event(
            "ballot_settle",
            clause_id="I1",
            ballot_id="ballot-I1-v1",
            proposal_version=1,
            votes={"cn": "yes"},
            draft_value="O2",
            passed="false",
        )


# ---------------------------------------------------------------------------
# 义务与交易单
# ---------------------------------------------------------------------------
def test_terms_accept_all_three_currency_kinds():
    assert dc.validate_terms({"kind": "vote", "clause": "I1", "option": "O2", "stance": "yes"}) == {
        "kind": "vote",
        "clause": "I1",
        "option": "O2",
        "stance": "yes",
    }
    assert dc.validate_terms({"kind": "propose", "clause": "I3", "option": "O1"}) == {
        "kind": "propose",
        "clause": "I3",
        "option": "O1",
    }
    assert dc.validate_terms({"kind": "inaction", "clause": "I4", "option": "O3"}) == {
        "kind": "inaction",
        "clause": "I4",
        "option": "O3",
    }


def test_vote_term_must_promise_yes_only():
    with pytest.raises(dc.ContractError, match="stance"):
        dc.validate_terms({"kind": "vote", "clause": "I1", "option": "O2", "stance": "no"})
    with pytest.raises(dc.ContractError, match="stance"):
        dc.validate_terms({"kind": "vote", "clause": "I1", "option": "O2"})


def test_terms_reject_unknown_kind_and_drifting_keys():
    with pytest.raises(dc.ContractError, match="kind"):
        dc.validate_terms({"kind": "intel", "clause": "I1", "option": "O2"})
    with pytest.raises(dc.ContractError, match="合法字段"):
        dc.validate_terms({"kind": "propose", "clause": "I1", "option": "O2", "amount": 3})
    with pytest.raises(dc.ContractError, match="缺失"):
        dc.validate_terms({"kind": "propose", "clause": "I1"})


def test_terms_reject_free_text_commitment():
    """旧 FR-08 的「把某段话写进文本」不可判定，契约层直接挡住。"""
    with pytest.raises(dc.ContractError, match="不可判定"):
        dc.validate_terms("保证支持I1通过")


def test_new_slip_is_valid_pending():
    slip = dc.new_slip(
        slip_id="st-0007",
        proposer="cn",
        counterparty="kp",
        proposer_owes={"kind": "vote", "clause": "I1", "option": "O2", "stance": "yes"},
        counterparty_owes={"kind": "propose", "clause": "I3", "option": "O1"},
        global_round=3,
        clause_created="I1",
        expires_on={"event": "ballot_open", "clause": "I1"},
    )
    assert slip["status"] == "pending"
    assert slip["hands"] == 1
    assert slip["turn"] == "counterparty"
    assert slip["obligation_results"] == {"proposer": "pending", "counterparty": "pending"}
    assert slip["expires_on"] == {"event": "ballot_open", "clause": "I1"}
    assert dc.is_open(slip["status"])
    assert dc.validate_slip(slip) == slip
    json.dumps(slip)


def test_slip_requires_both_obligations():
    with pytest.raises(dc.ContractError, match="counterparty_owes"):
        dc.validate_obligations(
            {"proposer_owes": {"kind": "propose", "clause": "I1", "option": "O2"}}
        )


def test_slip_with_same_party_on_both_sides_is_rejected():
    base = dc.new_slip(
        slip_id="st-1",
        proposer="cn",
        counterparty="kp",
        proposer_owes={"kind": "propose", "clause": "I1", "option": "O2"},
        counterparty_owes={"kind": "propose", "clause": "I3", "option": "O1"},
        global_round=1,
    )
    base["counterparty"] = "cn"
    with pytest.raises(dc.ContractError, match="同一席位"):
        dc.validate_slip(base)


def test_slip_hands_cannot_exceed_three():
    base = dc.new_slip(
        slip_id="st-1",
        proposer="cn",
        counterparty="kp",
        proposer_owes={"kind": "propose", "clause": "I1", "option": "O2"},
        counterparty_owes={"kind": "propose", "clause": "I3", "option": "O1"},
        global_round=1,
    )
    base["hands"] = 4
    with pytest.raises(dc.ContractError, match="hands"):
        dc.validate_slip(base)


def test_settled_slip_must_have_a_settled_obligation():
    base = dc.new_slip(
        slip_id="st-1",
        proposer="cn",
        counterparty="kp",
        proposer_owes={"kind": "propose", "clause": "I1", "option": "O2"},
        counterparty_owes={"kind": "vote", "clause": "I3", "option": "O1", "stance": "yes"},
        global_round=1,
    )
    base["status"] = "settled"
    with pytest.raises(dc.ContractError, match="pending"):
        dc.validate_slip(base)
    base["obligation_results"] = {"proposer": "honored", "counterparty": "broken"}
    checked = dc.validate_slip(base)
    assert dc.is_closed(checked["status"])


def test_rejected_and_expired_need_no_settlement():
    base = dc.new_slip(
        slip_id="st-1",
        proposer="cn",
        counterparty="kp",
        proposer_owes={"kind": "propose", "clause": "I1", "option": "O2"},
        counterparty_owes={"kind": "propose", "clause": "I3", "option": "O1"},
        global_round=1,
    )
    for status, reason in (("rejected", "timeout"), ("expired", "hands_exceeded")):
        slip = dict(base, status=status, reject_reason=reason)
        assert dc.validate_slip(slip)["status"] == status


def test_reject_reason_must_be_known():
    base = dc.new_slip(
        slip_id="st-1",
        proposer="cn",
        counterparty="kp",
        proposer_owes={"kind": "propose", "clause": "I1", "option": "O2"},
        counterparty_owes={"kind": "propose", "clause": "I3", "option": "O1"},
        global_round=1,
    )
    slip = dict(base, status="rejected", reject_reason="player_was_busy")
    with pytest.raises(dc.ContractError, match="reject_reason"):
        dc.validate_slip(slip)


def test_slip_participants_is_derived_from_the_two_sides():
    """「谁能看到」与「单上记的是谁」同源，不另存一份 participants。"""
    slip = dc.new_slip(
        slip_id="st-1",
        proposer="cn",
        counterparty="kp",
        proposer_owes={"kind": "propose", "clause": "I1", "option": "O2"},
        counterparty_owes={"kind": "propose", "clause": "I3", "option": "O1"},
        global_round=1,
    )
    assert dc.slip_participants(slip) == ["cn", "kp"]
    # 12/11 之前的自由文本暗线记录没有 proposer / counterparty，退回读它自己的。
    assert dc.slip_participants({"participants": ["us", "fr"], "text": "旧记录"}) == ["us", "fr"]
    assert dc.slip_participants({"participants": "cn"}) == []
    assert dc.slip_participants("不是对象") == []


# ---------------------------------------------------------------------------
# 条款状态
# ---------------------------------------------------------------------------
def test_empty_clause_state_starts_from_baseline():
    state = dc.empty_clause_state("I1", 0, has_baseline=True, baseline_value="O5")
    assert state["draft_value"] == "O5"
    assert state["status"] == "pending"
    assert state["locked"] is False
    assert state["ballot_id"] is None
    assert dc.validate_clause_state(state) == state


def test_voting_clause_requires_ballot():
    state = dc.empty_clause_state("I1", 0, has_baseline=True, baseline_value="O5")
    state["status"] = "voting"
    with pytest.raises(dc.ContractError, match="ballot_id"):
        dc.validate_clause_state(state)


def test_locked_clause_must_be_passed_or_not_passed():
    state = dc.empty_clause_state("I1", 0, has_baseline=True, baseline_value="O5")
    state["locked"] = True
    state["status"] = "negotiating"
    with pytest.raises(dc.ContractError, match="locked"):
        dc.validate_clause_state(state)
    state["status"] = "passed"
    assert dc.validate_clause_state(state)["status"] == "passed"


def test_expires_on_shapes():
    assert dc.validate_expires_on({"event": "ballot_open", "clause": "I1"}) == {
        "event": "ballot_open",
        "clause": "I1",
    }
    assert dc.validate_expires_on({"event": "terminal"}) == {"event": "terminal"}
    with pytest.raises(dc.ContractError, match="event"):
        dc.validate_expires_on({"event": "round_end"})
    with pytest.raises(dc.ContractError, match="clause"):
        dc.validate_expires_on({"event": "ballot_open"})
    with pytest.raises(dc.ContractError, match="只对 ballot_open"):
        dc.validate_expires_on({"event": "terminal", "clause": "I1"})

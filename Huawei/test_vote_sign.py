"""12/09 任务 A 回归：/vote 与 /sign 的多边投票/签署语义。

只调用 api 层函数（不依赖 HTTP TestClient），保证在受限网络环境下可稳定复现。
覆盖：
- two_thirds 整数判定：4/6、3/6、5/6、6/6；
- 投票终局：4/6→COALITION、6/6→FULL、3/6 continue→vote_failed、3/6 deadlock→DEADLOCK；
- sign 记录不触发终局、ALREADY_SIGNED；
- INVALID_PARTY / INVALID_VOTE / VERSION_CONFLICT；
- 幂等重放不重复记账；
- 多边投影裁剪（别方 signatures 只给布尔、votes 给计数、side_talks 只给参与方）；
- 双边投影仍是原 21 字段、双边投票阈值 2。
"""

import os
import tempfile
import threading
import uuid
from types import SimpleNamespace

import api

SIX = ["P1", "P2", "P3", "P4", "P5", "P6"]
os.environ.setdefault("NEG_OFFLINE", "1")
os.environ["NEG_SESSION_STORE_DIR"] = tempfile.mkdtemp(prefix="vote-sign-")


def _scenario(parties):
    return {
        "scenario_id": "vote-sign-test",
        "parties": [{"id": p, "name": p, "role": ""} for p in parties],
        "clauses": [],
        "action_points_per_round": 4,
        "max_rounds": 12,
        "deadlock_rounds": 2,
    }


def make_rec(parties=SIX, vote_rule=None):
    sid = str(uuid.uuid4())
    scenario = _scenario(parties)
    rec = api.SessionRecord(
        session_id=sid,
        scenario_id="vote-sign-test",
        my_actor=parties[0],
        opponent_actor=parties[1],
        mode="offline",
        system_prompt="",
        initial_indexes={"interest": 50, "image": 50, "trust": 50},
        model_options=SimpleNamespace(no_json_mode=False, temperature=0.7),
        mutation_lock=threading.Lock(),
        state_lock=threading.Lock(),
        engine=api.RulesEngine(scenario, sid),
        runtime=api.RuntimeMetadata(messages=(), offline_cursor=0, action_seq=0),
        case_id="vote-sign-test",
        actors=list(parties),
        viewer=parties[0],
        seats=[],
        ai_mode="offline",
    )
    if vote_rule is not None:
        rec.vote_rule = vote_rule
    api.SESSIONS[sid] = rec
    return rec


def _cast_all(rec, yes_parties):
    last = None
    for party in rec.actors:
        last = api.cast_vote(rec, party, "yes" if party in yes_parties else "no")
    return last


# ---- 整数判定：4/6 通过、3/6 不过、5/6 通过、6/6 通过 ----
def test_two_thirds_integer_threshold():
    assert api.vote_threshold(6, {"mode": "two_thirds"}) == 4
    assert api.vote_threshold(3, {"mode": "two_thirds"}) == 2
    assert api.vote_threshold(2, {"mode": "two_thirds"}) == 2
    cases = {
        "4/6": (SIX[:4], True),
        "3/6": (SIX[:3], False),
        "5/6": (SIX[:5], True),
        "6/6": (SIX, True),
    }
    for label, (yes, expected) in cases.items():
        tally = api.tally_vote({p: "yes" for p in yes}, SIX, {"mode": "two_thirds"})
        assert tally["passed"] is expected, (label, tally)
        assert tally["threshold"] == 4
        assert tally["total"] == 6


def test_vote_4_of_6_coalition_ending():
    rec = make_rec()
    state = _cast_all(rec, SIX[:4])
    assert state["status"] == "ended"
    assert state["ending_id"] == "COALITION_AGREEMENT"
    assert rec.engine.state.terminal["type"] == "PARTIAL_AGREEMENT"
    # 4 名 yes 方记为签署
    assert sum(1 for p in SIX if rec.engine.state.signatures.get(p) == 0) == 4


def test_vote_6_of_6_full_ending():
    rec = make_rec()
    state = _cast_all(rec, SIX)
    assert state["status"] == "ended"
    assert state["ending_id"] == "FULL_AGREEMENT"
    assert rec.engine.state.terminal["type"] == "FULL_AGREEMENT"


def test_vote_3_of_6_continue_keeps_active():
    rec = make_rec()
    state = _cast_all(rec, SIX[:3])
    assert state["status"] == "active"
    assert state["ending_id"] is None
    assert "vote_failed" in rec.engine.state.flags


def test_vote_3_of_6_deadlock_ends():
    rec = make_rec(vote_rule={"mode": "two_thirds", "threshold": None, "veto": [], "on_fail": "deadlock"})
    state = _cast_all(rec, SIX[:3])
    assert state["status"] == "ended"
    assert state["ending_id"] == "DEADLOCK"


def test_partial_vote_does_not_settle():
    rec = make_rec()
    state = api.cast_vote(rec, "P1", "yes")
    assert state["status"] == "active"
    assert rec.engine.state.votes.get("P1") == "yes"


def test_sign_records_without_terminal_and_already_signed():
    rec = make_rec()
    state = api.sign_agreement(rec, "P1", 0)
    assert state["status"] == "active"
    assert rec.engine.state.signatures.get("P1") == 0
    try:
        api.sign_agreement(rec, "P1", 0)
    except api.ApiError as exc:
        assert exc.status_code == 409 and exc.error == "ALREADY_SIGNED"
    else:
        raise AssertionError("ALREADY_SIGNED 未触发")


def test_invalid_party_and_vote():
    rec = make_rec()
    try:
        api.cast_vote(rec, "PX", "yes")
    except api.ApiError as exc:
        assert exc.status_code == 400 and exc.error == "INVALID_PARTY"
    else:
        raise AssertionError("INVALID_PARTY 未触发")
    try:
        api.cast_vote(rec, "P1", "maybe")
    except api.ApiError as exc:
        assert exc.status_code == 400 and exc.error == "INVALID_VOTE"
    else:
        raise AssertionError("INVALID_VOTE 未触发")


def test_version_conflict_on_vote():
    rec = make_rec()
    try:
        api.cast_vote(rec, "P1", "yes", base_version=99)
    except api.ApiError as exc:
        assert exc.status_code == 409 and exc.error == "VERSION_CONFLICT"
    else:
        raise AssertionError("VERSION_CONFLICT 未触发")


def test_sign_version_conflict():
    rec = make_rec()
    try:
        api.sign_agreement(rec, "P1", 99)
    except api.ApiError as exc:
        assert exc.status_code == 409 and exc.error == "VERSION_CONFLICT"
    else:
        raise AssertionError("sign VERSION_CONFLICT 未触发")


def test_idempotent_vote_replay():
    rec = make_rec()
    first = api.cast_vote(rec, "P1", "yes", client_action_id="c-1")
    second = api.cast_vote(rec, "P1", "yes", client_action_id="c-1")
    assert first == second
    # 只记一次
    assert rec.engine.state.votes == {"P1": "yes"}


def test_multilateral_projection_crop():
    rec = make_rec()
    rec.seats = [{"party": "P1"}]
    rec.side_talks = [
        {"participants": ["P1", "P2"], "text": "private-a"},
        {"participants": ["P3", "P4"], "text": "private-b"},
    ]
    api.cast_vote(rec, "P1", "yes")
    api.cast_vote(rec, "P2", "no")
    state = api.project_state(rec)
    # 多边：基础字段 + 10 个多边字段
    assert len(state) == len(api.PUBLIC_STATE_KEYS) + len(api.MULTILATERAL_STATE_KEYS)
    assert set(state) == set(api.PUBLIC_STATE_KEYS) | set(api.MULTILATERAL_STATE_KEYS)
    # 己方给具体版本/表态，别方 signatures 只给布尔
    assert state["signatures"]["P1"] is None  # 尚未终局签署
    assert state["signatures"]["P2"] is False
    assert state["votes"]["P1"] == "yes"
    assert "P2" not in state["votes"]  # 别方不给具体表态
    assert state["votes"]["counts"]["yes"] == 1
    assert state["votes"]["counts"]["no"] == 1
    # side_talks 只给参与方 P1
    assert [t["text"] for t in state["side_talks"]] == ["private-a"]


def test_bilateral_projection_unchanged_and_vote_threshold_two():
    rec = make_rec(parties=["cn", "us"])
    state = api.project_state(rec)
    assert set(state) == set(api.PUBLIC_STATE_KEYS)
    assert len(state) == len(api.PUBLIC_STATE_KEYS)
    assert api.vote_threshold(2, {"mode": "two_thirds"}) == 2
    # 双方 yes → 通过；单方 yes 不算
    api.cast_vote(rec, "cn", "yes")
    last = api.cast_vote(rec, "us", "yes")
    assert last["status"] == "ended"
    # 双边投影仍是 21 字段（无多边 ending_id），终局结局记在 SessionRecord。
    assert "ending_id" not in last
    assert rec.ending_id == "FULL_AGREEMENT"
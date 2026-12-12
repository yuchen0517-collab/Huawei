"""12/12 暗线账本隔离回归：/side_talk 只对参与方可见，且不进公开信息。

只调用 api 层函数（不依赖 HTTP TestClient），覆盖：
- 参与方可见 / 第三人不可见（空数组，不给计数）；
- 暗线原文不出现在任何人的公开投影里；
- client_action_id 幂等；
- 冒充别方 → 403；非法席位 / 空文本 / 非法条款 → 400；
- base_version 过期 → 409；
- fork 继承暗线，父会话不变。
"""

import json
import os
import tempfile
import threading
import uuid
from types import SimpleNamespace

import pytest

import api

SIX = ["P1", "P2", "P3", "P4", "P5", "P6"]
os.environ.setdefault("NEG_OFFLINE", "1")
os.environ["NEG_SESSION_STORE_DIR"] = tempfile.mkdtemp(prefix="side-talk-")


def _scenario(parties):
    return {
        "scenario_id": "side-talk-test",
        "parties": [{"id": p, "name": p, "role": ""} for p in parties],
        "clauses": [],
        "action_points_per_round": 4,
        "max_rounds": 12,
        "deadlock_rounds": 2,
    }


def make_rec(parties=SIX):
    sid = str(uuid.uuid4())
    scenario = _scenario(parties)
    rec = api.SessionRecord(
        session_id=sid,
        scenario_id="side-talk-test",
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
        case_id="side-talk-test",
        actors=list(parties),
        viewer=parties[0],
        seats=[],
        ai_mode="offline",
    )
    api.SESSIONS[sid] = rec
    return rec


def make_req(**overrides):
    payload = {
        "from": "P1",
        "to": "P4",
        "kind": "secret",
        "text": "如果贵方在 I3 上接受 O2，我方可以在 I4 上放行年度配额。",
    }
    payload.update(overrides)
    return api.SideTalkRequest(**payload)


def project(rec, viewer):
    rec.viewer = viewer
    return api.project_state(rec)


def test_participants_see_third_party_does_not():
    rec = make_rec()
    result = api.record_side_talk(rec, make_req())
    assert result["participants"] == ["P1", "P4"]

    for viewer in ("P1", "P4"):
        state = project(rec, viewer)
        assert len(state["side_talks"]) == 1, viewer
        assert state["side_talks"][0]["id"] == result["side_talk_id"]

    for viewer in ("P2", "P3", "P5", "P6"):
        state = project(rec, viewer)
        assert state["side_talks"] == [], viewer


def test_text_never_leaks_to_public_projection():
    rec = make_rec()
    result = api.record_side_talk(rec, make_req())
    text = "如果贵方在 I3 上接受 O2，我方可以在 I4 上放行年度配额。"

    for viewer in ("P2", "P3", "P5", "P6"):
        blob = json.dumps(project(rec, viewer), ensure_ascii=False)
        assert text not in blob, viewer
        assert result["side_talk_id"] not in blob, viewer


def test_idempotent_replay_returns_same_entry():
    rec = make_rec()
    first = api.record_side_talk(rec, make_req(client_action_id="st-1"))
    second = api.record_side_talk(rec, make_req(client_action_id="st-1"))
    assert first["side_talk_id"] == second["side_talk_id"]
    assert len(rec.side_talks) == 1


def test_impersonation_is_rejected():
    rec = make_rec()
    with pytest.raises(api.ApiError) as exc:
        api.record_side_talk(rec, make_req(**{"from": "P4", "to": "P1"}))
    assert exc.value.status_code == 403
    assert exc.value.error == "NOT_PARTICIPANT"
    assert rec.side_talks == []


def test_invalid_party_and_empty_text():
    rec = make_rec()
    with pytest.raises(api.ApiError) as exc:
        api.record_side_talk(rec, make_req(to="P9"))
    assert exc.value.status_code == 400
    assert exc.value.error == "INVALID_PARTY"

    with pytest.raises(api.ApiError) as exc:
        api.record_side_talk(rec, make_req(text="   "))
    assert exc.value.status_code == 400
    assert exc.value.error == "EMPTY_TEXT"


def test_too_many_terms_is_rejected():
    rec = make_rec()
    terms = [{"clause": "I1", "option": i, "note": ""} for i in range(6)]
    with pytest.raises(api.ApiError) as exc:
        api.record_side_talk(rec, make_req(terms=terms))
    assert exc.value.status_code == 400
    assert exc.value.error == "INVALID_SIDE_TALK"


def test_version_conflict_carries_current_state():
    rec = make_rec()
    with pytest.raises(api.ApiError) as exc:
        api.record_side_talk(rec, make_req(base_version=99))
    assert exc.value.status_code == 409
    assert exc.value.error == "VERSION_CONFLICT"
    assert exc.value.extra["version"] == 0
    assert "current_state" in exc.value.extra


def test_fork_inherits_side_talk_and_parent_unchanged():
    rec = make_rec()
    api.record_side_talk(rec, make_req())
    parent_count = len(rec.side_talks)

    state = api.fork_session(rec, at_version=0)
    child = api.get_session(state["session_id"])
    assert len(child.side_talks) == parent_count
    assert child.side_talks[0]["text"] == rec.side_talks[0]["text"]
    assert len(rec.side_talks) == parent_count

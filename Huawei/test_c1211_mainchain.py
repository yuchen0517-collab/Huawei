"""12/11 主链回归：六方建局 → 签署 → 投票 → 终局 → /debrief → /fork，以及双边旧链。

本机 TestClient 起回环 socket 会 OSError WinError 10051（环境性），因此测试直接调用
api 层入口（create_session / sign_agreement / cast_vote / debrief_endpoint / fork_session），
与 HTTP endpoint 共用同一实现，验证的是同一条主链。
"""

import json
import os
import tempfile
from pathlib import Path

import api

ROOT = Path(__file__).resolve().parent
SIX = ROOT / "C 11.12 三指数" / "tests" / "fixtures" / "sixparty_case.json"
CHIP = ROOT / "scenario agent v2" / "data" / "scenarios" / "main_chip_controls.json"
os.environ.setdefault("NEG_OFFLINE", "1")
os.environ["NEG_SESSION_STORE_DIR"] = tempfile.mkdtemp(prefix="mainchain-")


def test_sixparty_main_chain_then_bilateral_legacy():
    state = api.create_session(
        api.CreateSessionRequest(
            scenario_id="sixparty-case", agent="us", scenario_path=str(SIX)
        )
    )
    sid = state["session_id"]
    rec = api.SESSIONS[sid]
    assert len(state["actors"]) == 6
    assert len(state["seats"]) == 6
    assert state["vote_rule"]["mode"] == "two_thirds"
    assert state["vote_rule"]["threshold"] is None
    assert state["viewer"] == state["actors"][0]

    signed = None
    for party in rec.actors[:2]:
        signed = api.sign_agreement(rec, party, 0)
    assert signed["status"] == "active"
    assert rec.ending_id is None
    assert rec.engine.state.signatures == {"P1": 0, "P2": 0}

    last = None
    for index, party in enumerate(rec.actors):
        last = api.cast_vote(rec, party, "yes" if index < 4 else "no")
    assert last["status"] == "ended"
    assert last["ending_id"] == "COALITION_AGREEMENT"
    assert rec.engine.state.terminal["type"] == "PARTIAL_AGREEMENT"

    debrief = api.debrief_endpoint(sid)
    assert set(debrief) == {"debrief", "ending", "evaluation"}
    assert debrief["ending"]["id"] == "COALITION_AGREEMENT"
    assert debrief["debrief"]["terminal"]["type"] == "PARTIAL_AGREEMENT"

    child = api.fork_session(rec, at_version=0)
    assert child["session_id"] != sid
    assert child["ending_id"] == rec.ending_id == "COALITION_AGREEMENT"

    chip = json.loads(CHIP.read_text(encoding="utf-8-sig"))
    bilateral = api.create_session(
        api.CreateSessionRequest(scenario_id=chip["scenario_id"], agent="us")
    )
    brec = api.SESSIONS[bilateral["session_id"]]
    assert brec.actors == ["cn", "us"]
    assert brec.seats == []
    assert "ending_id" not in bilateral
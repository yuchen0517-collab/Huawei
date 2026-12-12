"""阶段七 W6 前端契约：条款导航 / 结束原因 / 表决 / 最终协议的服务端契约。

W6 只改前端（`frontend/select/multiparty.{html,js}` + `multipartyCore.js`），
但它能显示什么完全取决于 `/state.clause` 与三个端点。本文件锁住这份契约：

1. 页面结构：谈判桌上的条款导航条、动议入口、表决 / 最终确认入口；
2. 纯函数层：导航标题、结束原因、表决视图、最终协议视图都由
   `multipartyCore.js` 计算（可被 node --test 覆盖），页面不再自己数票；
3. 请求形状：`/vote` 带 `ballot_id`、`/sign` 带 `agree`、动议走
   `/clause/motion`——用「界面会怎么发」的请求体直接打正式端点；
4. 投影字段：`clause.summary` / `clause.signing` / `clause.states[].ballot_id` /
   `history`（结束原因的唯一来源）。

刻意不做：不测浏览器渲染（那是 `phase4.e2e.mjs` / `phase6.e2e.mjs`），
不重复 `test_clause_mode.py` 已覆盖的服务端判定细则。
"""

import copy
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

import api
import clause_flow
import darkline_contract as dc
import offline_opponent

client = TestClient(api.app, raise_server_exceptions=False)
SIX = ["cn", "us", "kp", "kr", "jp", "ru"]
ROOT = Path(__file__).resolve().parent
SELECT = ROOT / "frontend" / "select"
CLAUSE_GROUP_KEYS = {
    "negotiation_mode",
    "current_clause_index",
    "clause_phase",
    "max_rounds_per_clause",
    "total",
    "states",
    "summary",
    "signing",
}
CLAUSE_STATE_KEYS = {
    "clause_id",
    "name",
    "index",
    "has_baseline",
    "baseline_value",
    "draft_value",
    "proposal_version",
    "ballot_id",
    "status",
    "locked",
    "votes",
    "vote_result",
    "final_value",
    "history",
}


@pytest.fixture(autouse=True)
def clean_env(monkeypatch, tmp_path):
    monkeypatch.setenv("NEG_OFFLINE", "1")
    monkeypatch.delenv("DEEPSEEK_API_KEY", raising=False)
    monkeypatch.setenv("NEG_SESSION_STORE_DIR", str(tmp_path))
    # 事件卡会随机改指数，让「第几轮到表决」随抽卡漂移；本文件只锁接口形状。
    monkeypatch.setenv("NEG_EVENT_PROB", "0")
    api.SESSIONS.clear()
    api.FORK_LEDGER.clear()
    yield
    api.SESSIONS.clear()
    api.FORK_LEDGER.clear()


@pytest.fixture(autouse=True)
def scripted_ai_offers(monkeypatch):
    """AI 每轮对当前条款报桥接值：玩家照抄即第 1 轮收敛，冻结时点可控。"""

    def run(rec, engine, runtime, actor, action_id, **_kwargs):
        names = clause_flow.clause_names(engine.scenario)
        index = max(0, min(rec.current_clause_index, len(names) - 1))
        name = names[index]
        plan = offline_opponent.bridge_plan(
            engine.scenario, len(engine.scenario["clauses"])
        )
        flat = {
            "action_id": action_id,
            "actor": actor,
            "card_id": None,
            "action_type": "offer",
            "offer_patch": {name: {"option": plan[name]["option"], "note": "脚本报价"}},
            "conditions": [],
            "expected_effect": "按脚本对当前条款报价",
            "public_message": "我方就当前条款给出方案。",
        }
        api.submit_engine_action(engine, flat)
        return flat, [], False

    monkeypatch.setattr(api, "_run_ai_seat", run)


def create(player="cn"):
    response = client.post("/session", json={
        "case_id": "sixparty-2005",
        "player_seat": player,
        "mode": "join",
        "ai_mode": "offline",
    })
    assert response.status_code == 200, response.text
    return response.json()


def state_of(sid, viewer="cn"):
    response = client.get(f"/session/{sid}/state?viewer={viewer}")
    assert response.status_code == 200, response.text
    return response.json()


# ---------------------------------------------------------------------------
# 1. 页面结构：导航条与两个入口
# ---------------------------------------------------------------------------
def test_page_has_clause_navigation_and_entry_points():
    html = (SELECT / "multiparty.html").read_text(encoding="utf-8")
    for element in (
        'id="clauseNav"',
        'id="clauseNavHeadline"',
        'id="clauseNavPhase"',
        'id="clauseNavReason"',
        'id="clauseTrack"',
        'id="clauseNavNote"',
        'id="clauseMotionButton"',
        'id="clauseVoteButton"',
    ):
        assert element in html, element
    # 动议入口必须挂 data-action，页面才走同一套事件委托。
    assert 'data-action="clause-motion"' in html
    # 表决入口沿用「表决与签署」弹窗，不另开页面。
    assert 'data-action="open-vote"' in html


# ---------------------------------------------------------------------------
# 2. 纯函数层：导航 / 结束原因 / 表决 / 最终协议都在这层
# ---------------------------------------------------------------------------
def test_core_exposes_clause_flow_helpers_and_headline_format():
    source = (SELECT / "multipartyCore.js").read_text(encoding="utf-8")
    for name in (
        "clauseFlowView",
        "ballotView",
        "protocolView",
        "signingProgress",
        "clauseStatusText",
        "freezeReason",
        "closeReasonText",
        "clauseResultOf",
        "motionText",
        "CLAUSE_PHASE_LABELS",
        "CLAUSE_STATUS_LABELS",
        "CLOSE_REASON_LABELS",
        "CLAUSE_RESULT_LABELS",
    ):
        assert f"export function {name}" in source or f"export const {name}" in source, name
    # 谈判桌上那行字的模板只能有一份（e2e 按这个格式断言）。
    assert "当前条款 ${index + 1}/${total} · ${roundText}" in source
    assert "第 ${round} 轮（上限 ${maxRounds}）" in source
    # 结束原因只读服务端事件，不在前端重算。
    assert 'event !== \'clause_freeze\'' in source
    assert "clause.summary" in source and "clause.signing" in source


def test_controller_wires_motion_vote_and_signing_without_recounting():
    source = (SELECT / "multiparty.js").read_text(encoding="utf-8")
    # 动议：走 /clause/motion，并且按「本轮 + 本条」缓存服务端的 tally。
    assert "/clause/motion?" in source
    assert "clause-motion" in source
    assert "app.motion.pending" in source
    # 表决：带 ballot_id 与幂等号；带错时按 BALLOT_MISMATCH 自动刷新。
    assert "ballot_id: ballotId ?? null" in source
    assert "BALLOT_MISMATCH" in source
    assert "VOTE_ALREADY_CAST" not in source  # 前端不靠错误码兜底「已投不可改」
    assert "ballot.canVote" in source
    # 签署：agree=false 是拒签，两个按钮分开。
    assert "agree: agree !== false" in source
    assert "sign-agree" in source and "sign-decline" in source
    assert "SIGN_ALREADY_DECIDED" in source
    # 三计数与签署门只渲染服务端下发的，不在前端从 states 数。
    assert "signingProgress(state, seats())" in source
    assert "protocolView(state)" in source
    # 条款冻结期关掉行动区，别让玩家点了才吃 409。
    assert "clausePhase !== 'negotiating'" in source


# ---------------------------------------------------------------------------
# 3. 投影字段：前端读的每个字段都得在 /state 里
# ---------------------------------------------------------------------------
def test_state_clause_group_carries_everything_the_ui_reads():
    state = create()
    group = state["clause"]
    assert set(group) == CLAUSE_GROUP_KEYS
    assert set(group["states"][0]) == CLAUSE_STATE_KEYS
    assert group["max_rounds_per_clause"] == dc.MAX_ROUNDS_PER_CLAUSE == 5
    assert group["summary"] == {
        "modified": 0, "maintained": 0, "rejected": 0,
        "total": len(group["states"]), "settled": 0, "complete": False,
    }
    assert group["signing"] == {
        "signed": [], "declined": [], "pending": SIX, "complete": False, "ready": False,
    }
    # 未冻结条款没有 ballot / history，导航据此显示「未开票」。
    assert all(item["ballot_id"] is None for item in group["states"])
    assert all(item["history"] == [] for item in group["states"])


def test_openapi_exposes_w6_endpoints_and_fields():
    schema = api.app.openapi()
    assert "/session/{session_id}/clause/motion" in schema["paths"]
    assert "ballot_id" in schema["components"]["schemas"]["VoteRequest"]["properties"]
    assert "agree" in schema["components"]["schemas"]["SignRequest"]["properties"]
    clause_flow_props = schema["components"]["schemas"]["ClauseFlowProjection"]["properties"]
    assert clause_flow_props.keys() >= {"summary", "signing", "states", "clause_phase"}
    clause_props = schema["components"]["schemas"]["ClauseStateProjection"]["properties"]
    assert clause_props.keys() >= {"ballot_id", "history", "vote_result", "final_value"}


# ---------------------------------------------------------------------------
# 4. 表决：界面形状的请求体直接打正式端点
# ---------------------------------------------------------------------------
def drive_clause_to_ballot(sid, player="cn", tag="w6"):
    """把当前条款推到表决：玩家照抄桥接值 → 第 1 轮收敛 → 冻结开票。"""
    rec = api.SESSIONS[sid]
    index = rec.current_clause_index
    name = clause_flow.clause_names(rec.engine.scenario)[index]
    bridge = offline_opponent.bridge_plan(
        rec.engine.scenario, len(rec.engine.scenario["clauses"])
    )[name]["option"]
    state = state_of(sid, player)
    for attempt in range(len(SIX) + 2):
        if state["clause"]["clause_phase"] != "negotiating":
            break
        if state["turn"]["current"] == player:
            response = client.post(f"/session/{sid}/action", json={
                "client_action_id": f"{tag}-offer-{index}-{attempt}",
                "base_version": state["version"],
                "action_type": "offer",
                "offer_patch": {name: {"option": bridge, "note": "对表"}},
                "conditions": [],
                "expected_effect": "推进共同文本",
                "public_message": "我方就当前条款给出方案。",
                "card_id": None,
            })
        else:
            response = client.post(f"/session/{sid}/auto_step")
        assert response.status_code == 200, response.text
        state = response.json()
    assert state["clause"]["clause_phase"] == "voting", state["clause"]
    return state


def ui_vote(sid, party, value, ballot_id, client_id=None):
    """界面 vote 按钮发出的请求体（multiparty.js 的 api.vote）。"""
    body = {
        "party_id": party,
        "vote": value,
        "ballot_id": ballot_id,
        "base_version": state_of(sid)["version"],
    }
    if client_id:
        body["client_action_id"] = client_id
    return client.post(f"/session/{sid}/vote?viewer={party}", json=body)


def test_ui_shaped_ballot_vote_binds_ballot_and_cannot_be_recast():
    state = create()
    sid = state["session_id"]
    frozen = drive_clause_to_ballot(sid)
    index = frozen["clause"]["current_clause_index"]
    clause = frozen["clause"]["states"][index]
    ballot_id = clause["ballot_id"]
    assert ballot_id == dc.make_ballot_id(clause["clause_id"], clause["proposal_version"])
    # 结束原因写进 history：前端唯一的结束原因来源。
    freeze_event = next(
        event for event in clause["history"] if event["event"] == "clause_freeze"
    )
    assert freeze_event["reason"] in clause_flow.CLOSE_REASONS

    # 带错 ballot_id（页面拿的是旧文本）：409 + 真正的 ballot_id，前端据此刷新重投。
    mismatch = ui_vote(sid, "cn", "yes", "ballot-stale-v0")
    assert mismatch.status_code == 409
    body = mismatch.json()
    assert body["error"] == "VERSION_CONFLICT"
    assert body["engine_error"] == "BALLOT_MISMATCH"
    assert body["ballot_id"] == ballot_id

    ok = ui_vote(sid, "cn", "yes", ballot_id, client_id="w6-vote-cn")
    assert ok.status_code == 200, ok.text
    assert ok.json()["votes"] == {"cn": "yes"}
    assert ok.json()["clause"]["states"][index]["votes"] == {"cn": "yes"}
    # 同一意图号重放走幂等账本，返回首次响应（不重复记账）。
    replay = ui_vote(sid, "cn", "yes", ballot_id, client_id="w6-vote-cn")
    assert replay.status_code == 200
    assert replay.json()["votes"] == {"cn": "yes"}
    # 换个意图号再投一票：一席一票，不可改（前端把按钮关掉，服务端兜底）。
    recast = ui_vote(sid, "cn", "no", ballot_id)
    assert recast.status_code == 409
    assert recast.json()["engine_error"] == "VOTE_ALREADY_CAST"
    assert state_of(sid)["votes"] == {"cn": "yes"}

    # 六席投完 → 结算 → 推进到下一条款，轮次回到 1，动议清空。
    last = ok.json()
    for party in SIX:
        if party == "cn":
            continue
        response = ui_vote(sid, party, "yes", ballot_id)
        assert response.status_code == 200, response.text
        last = response.json()
    settled = last["clause"]["states"][index]
    assert settled["locked"] is True and settled["status"] == "passed"
    assert settled["vote_result"]["yes"] == 6 and settled["vote_result"]["passed"] is True
    assert last["clause"]["current_clause_index"] == index + 1
    assert last["clause_round"] == 1
    assert last["votes"] == {}


# ---------------------------------------------------------------------------
# 5. 签署门：界面用 agree 区分签署 / 拒签
# ---------------------------------------------------------------------------
def ui_sign(sid, party, agree):
    """界面签署按钮的请求体（multiparty.js 的 api.sign）。"""
    return client.post(f"/session/{sid}/sign?viewer={party}", json={
        "party_id": party,
        "base_version": state_of(sid)["version"],
        "agree": agree,
    })


def test_ui_shaped_sign_gate_uses_agree_flag_and_locks_the_decision():
    state = create()
    sid = state["session_id"]
    last = None
    for _ in range(len(api.SESSIONS[sid].clauses)):
        frozen = drive_clause_to_ballot(sid)
        index = frozen["clause"]["current_clause_index"]
        ballot_id = frozen["clause"]["states"][index]["ballot_id"]
        for party in SIX:
            response = ui_vote(sid, party, "yes", ballot_id)
            assert response.status_code == 200, response.text
            last = response.json()
    assert last["clause"]["clause_phase"] == "final_review"
    assert last["clause"]["summary"]["complete"] is True
    assert last["clause"]["signing"]["ready"] is True

    # 拒签：不回滚已锁定条款，只让结局按部分签署算。
    refused = ui_sign(sid, "cn", False)
    assert refused.status_code == 200, refused.text
    body = refused.json()
    assert body["clause"]["clause_phase"] == "signing"
    assert body["clause"]["signing"]["declined"] == ["cn"]
    assert body["clause"]["signing"]["pending"] == SIX[1:]
    assert all(clause["locked"] for clause in body["clause"]["states"])

    # 拒签后不能改签（PRD §8.3：表态不可翻转）。
    flip = ui_sign(sid, "cn", True)
    assert flip.status_code == 409
    assert flip.json()["engine_error"] == "SIGN_ALREADY_DECIDED"
    # 重复拒签幂等：不报错、不重复记账。
    again = ui_sign(sid, "cn", False)
    assert again.status_code == 200
    assert again.json()["clause"]["signing"]["declined"] == ["cn"]

    # 其余五席签完 → 服务端求结局（部分签署 → 部分协议或案例的中立结局）。
    final = None
    for party in SIX[1:]:
        response = ui_sign(sid, party, True)
        assert response.status_code == 200, response.text
        final = response.json()
    assert final["status"] == "ended"
    assert final["ending_id"] is not None
    assert final["clause"]["clause_phase"] == "terminal"
    assert final["clause"]["signing"]["complete"] is True
    assert final["clause"]["signing"]["declined"] == ["cn"]
    # 终局后签署门关闭。
    closed = ui_sign(sid, "us", True)
    assert closed.status_code == 409
    assert closed.json()["engine_error"] == "PHASE_CLOSED"


# ---------------------------------------------------------------------------
# 6. 动议：界面入口打的是 /clause/motion，tally 形状给前端直接渲染
# ---------------------------------------------------------------------------
def test_ui_shaped_motion_returns_tally_and_blocks_a_second_one():
    state = create()
    sid = state["session_id"]
    first = client.post(f"/session/{sid}/clause/motion?viewer=cn", json={"party_id": "cn"})
    assert first.status_code == 200, first.text
    body = first.json()
    assert set(body) == {"motion", "state"}
    motion = body["motion"]
    assert set(motion) == {"by", "support", "support_count", "threshold", "passed"}
    assert motion["by"] == "cn" and "cn" in motion["support"]
    assert motion["threshold"] == 4  # ceil(2/3 × 6)，与服务端同一算式
    # 前端缓存「本轮 + 本条」所需的两项：从返回的 state 里取。
    assert body["state"]["global_round"] == state["global_round"]
    assert body["state"]["clause"]["current_clause_index"] == 0
    # 同一轮再提：MOTION_PENDING（前端据此把入口关掉）。
    second = client.post(f"/session/{sid}/clause/motion?viewer=us", json={"party_id": "us"})
    assert second.status_code == 409
    assert second.json()["engine_error"] == "MOTION_PENDING"
    # 冻结期不能提动议。
    frozen = drive_clause_to_ballot(sid)
    assert frozen["clause"]["clause_phase"] == "voting"
    blocked = client.post(f"/session/{sid}/clause/motion?viewer=cn", json={"party_id": "cn"})
    assert blocked.status_code == 409
    assert blocked.json()["engine_error"] == "CLAUSE_FROZEN"


def test_clause_group_is_public_but_votes_stay_per_clause():
    """导航对六席完全一致；票只属于当前这一张表决（前端不缓存第二份票）。"""
    state = create()
    sid = state["session_id"]
    groups = [state_of(sid, viewer)["clause"] for viewer in SIX]
    assert all(group == groups[0] for group in groups)
    frozen = drive_clause_to_ballot(sid)
    index = frozen["clause"]["current_clause_index"]
    ballot_id = frozen["clause"]["states"][index]["ballot_id"]
    answer = ui_vote(sid, "cn", "yes", ballot_id)
    assert answer.status_code == 200
    body = answer.json()
    # 顶层 votes 只是当前条款票的投影；结算前不会出现第二份真值。
    assert body["votes"] == body["clause"]["states"][index]["votes"] == {"cn": "yes"}
    assert all(seat["vote"] == ("yes" if seat["party_id"] == "cn" else None) for seat in body["seats"])
    assert copy.deepcopy(body["clause"]) == state_of(sid, viewer="us")["clause"]

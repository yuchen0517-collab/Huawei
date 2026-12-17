"""阶段七（W2/W3/W4/W5）：逐条款流程的会话字段、双时间轴、冻结、表决与签署门。

W2（本文件上半部分）：``/state`` 的 ``global_round`` / ``clause_round`` /
``clause`` 三组字段、条款状态初始化、存档 / 恢复 / fork。

W3：第 5 轮末冻结、冻结期禁行动、``ballot_open`` 的唯一 ``ballot_id``、
§5 事件形状、条款级整局回合上限、fork 回溯到冻结之前。

W4（本文件中段）：条款表决——票绑 ``ballot_id``、一席一票不可改、
全员投完才 ``ballot_settle``、结算后锁定并推进、**不自动写签署**。

W5（本文件最后一节）：签署门与最终协议——最后一条结算即组最终协议（读条款
``final_value``，不读报价账本）、``final_review`` → 首次表态进 ``signing``、
全员签 / 部分签 / 全维持三种收口各自的结局、``/auto_step`` 替 AI 席位投票与表态。

刻意不测：前端条款导航（W6）。
"""

import copy

import pytest
from fastapi.testclient import TestClient

import api
import clause_flow
import darkline_contract as dc
import offline_opponent
from _scenario_fixtures import LEGACY_ID, LEGACY_PATH, chip_offer_patch
from engine.terminal import max_rounds_for as engine_max_rounds

client = TestClient(api.app, raise_server_exceptions=False)
SIX = ["cn", "us", "kp", "kr", "jp", "ru"]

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
STATEMENT = {
    "action_type": "statement",
    "card_id": "public_pledge",
    "card_payload": {"text": "我方主张继续对表。"},
    "offer_patch": {},
    "conditions": [],
    "expected_effect": "",
    "public_message": "我方注意到各方表态，愿继续在现有框架下磋商。",
}


@pytest.fixture(autouse=True)
def clean_env(monkeypatch, tmp_path):
    monkeypatch.setenv("NEG_OFFLINE", "1")
    monkeypatch.delenv("DEEPSEEK_API_KEY", raising=False)
    monkeypatch.setenv("NEG_SESSION_STORE_DIR", str(tmp_path))
    # W3 的冻结时点与轮次强相关；事件卡会随机改指数，进而让离线 AI 的
    # 接受 / 报价选择漂移。本文件只测条款流程，固定关掉事件卡。
    monkeypatch.setenv("NEG_EVENT_PROB", "0")
    api.SESSIONS.clear()
    api.FORK_LEDGER.clear()
    yield
    api.SESSIONS.clear()
    api.FORK_LEDGER.clear()


@pytest.fixture(autouse=True)
def scripted_ai_offers(monkeypatch):
    """把多边 AI 固定成「每轮对当前条款报桥接值」：不收敛（玩家不报该条款）、不 accept。

    直接用真实离线策略会让「第 5 轮上限」用例随策略漂移（可能提前 accept / 收敛）；
    这也不触发全局 deadlock——每轮都有新报价。需要早期结束的用例会在测试内覆盖它。
    """

    def run(rec, engine, runtime, actor, action_id, **_kwargs):
        names = clause_flow.clause_names(engine.scenario)
        index = max(0, min(rec.current_clause_index, len(names) - 1))
        name = names[index]
        plan = offline_opponent.bridge_plan(
            engine.scenario, len(engine.scenario["clauses"])
        )
        option = plan[name]["option"]
        flat = {
            "action_id": action_id,
            "actor": actor,
            "card_id": None,
            "action_type": "offer",
            "offer_patch": {name: {"option": option, "note": "脚本报价"}},
            "conditions": [],
            "expected_effect": "按脚本对当前条款报价",
            "public_message": "我方就当前条款给出方案。",
        }
        api.submit_engine_action(engine, flat)
        return flat, [], False

    monkeypatch.setattr(api, "_run_ai_seat", run)


def create_case(case_id="sixparty-2005", player="cn"):
    response = client.post("/session", json={
        "case_id": case_id,
        "player_seat": player,
        "mode": "join",
        "ai_mode": "offline",
    })
    assert response.status_code == 200, response.text
    return response.json()


def create_legacy():
    response = client.post("/session", json={
        "scenario_id": LEGACY_ID,
        "agent": "us",
        "scenario_path": LEGACY_PATH,
    })
    assert response.status_code == 200, response.text
    return response.json()


def state_of(sid, viewer=""):
    suffix = f"?viewer={viewer}" if viewer else ""
    response = client.get(f"/session/{sid}/state{suffix}")
    assert response.status_code == 200, response.text
    return response.json()


# ---------------------------------------------------------------------------
# 字段形状
# ---------------------------------------------------------------------------
def test_state_exposes_clause_groups_for_bilateral_and_multiparty():
    # 12/12 阶段十（W12）补 side_talk_links、12/17 补 side_talk_history 后 40 键；多边另加 4 键。
    assert len(api.PUBLIC_STATE_KEYS) == 40
    assert {"global_round", "clause_round", "clause"} <= set(api.PUBLIC_STATE_KEYS)

    for state, multipart in ((create_case(), True), (create_legacy(), False)):
        expected = set(api.PUBLIC_STATE_KEYS)
        if multipart:
            expected |= set(api.MULTIPARTY_STATE_KEYS)
        assert set(state) == expected
        assert state["global_round"] == 1
        assert state["clause_round"] == 1
        group = state["clause"]
        assert set(group) == CLAUSE_GROUP_KEYS
        assert group["negotiation_mode"] == "clause_by_clause"
        assert group["current_clause_index"] == 0
        assert group["clause_phase"] == "negotiating"
        assert group["max_rounds_per_clause"] == dc.MAX_ROUNDS_PER_CLAUSE == 5
        assert group["total"] == len(group["states"]) == len(state["clauses"])
        for item in group["states"]:
            assert set(item) == CLAUSE_STATE_KEYS
            # 状态本身必须与 W1 契约同形：额外的 name 只服务前端对照。
            assert dc.validate_clause_state(item) == {
                key: item[key] for key in item if key != "name"
            }


def test_clause_states_initialize_from_scenario_order_and_initial_values():
    state = create_case()
    rec = api.SESSIONS[state["session_id"]]
    clauses = rec.engine.scenario["clauses"]
    states = state["clause"]["states"]

    assert [item["index"] for item in states] == list(range(len(clauses)))
    assert [item["clause_id"] for item in states] == ["I1", "I2", "I3", "I4", "I5"]
    assert [item["name"] for item in states] == [clause["name"] for clause in clauses]
    for position, (item, clause) in enumerate(zip(states, clauses)):
        assert item["has_baseline"] is True
        assert item["baseline_value"] == clause["initial"]
        # 初始化时草稿值等于现状值：还没人提案，未通过就回落到这里。
        assert item["draft_value"] == item["baseline_value"]
        assert item["proposal_version"] == 0
        assert item["ballot_id"] is None
        # W3 起：当前条款一开始谈就是 negotiating，其余仍待谈判。
        assert item["status"] == ("negotiating" if position == 0 else "pending")
        assert item["locked"] is False
        assert item["votes"] == {}
        assert item["vote_result"] is None
        assert item["final_value"] is None
        assert item["history"] == []


def test_clause_ids_fall_back_to_clause_name_without_issue_id():
    """旧夹具场景的条款没有 issue_id：id 退回条款名，不能留空。"""
    state = create_legacy()
    ids = [item["clause_id"] for item in state["clause"]["states"]]
    names = [item["name"] for item in state["clause"]["states"]]
    assert ids == names
    assert len(ids) == 3


def test_case_clauses_and_clause_states_align():
    for case_id, player in (
        ("chip-2025", "cn"),
        ("us-france-dst-2021", "us"),
        ("sixparty-2005", "kp"),
    ):
        state = create_case(case_id, player)
        group = state["clause"]
        # 逐条款 PRD §4.1：案例只开放配置的 3–5 项条款。
        assert 3 <= group["total"] <= 5, case_id
        assert [item["name"] for item in group["states"]] == [
            clause["name"] for clause in state["clauses"]
        ], case_id


# ---------------------------------------------------------------------------
# 双时间轴
# ---------------------------------------------------------------------------
def test_timeline_maps_five_rounds_per_clause():
    assert clause_flow.timeline(1, 5) == clause_flow.Timeline(0, 1, 5)
    assert clause_flow.timeline(5, 5) == clause_flow.Timeline(0, 5, 5)
    # 第 6 个整局轮进入第 2 条条款，且条款内轮次归 1。
    assert clause_flow.timeline(6, 5) == clause_flow.Timeline(1, 1, 5)
    assert clause_flow.timeline(10, 5) == clause_flow.Timeline(1, 5, 5)
    assert clause_flow.timeline(25, 5) == clause_flow.Timeline(4, 5, 5)


def test_timeline_clamps_after_last_clause_and_on_empty_scenario():
    # 条款谈完后停在最后一条的第 5 轮，由 clause_phase 表达后续阶段。
    assert clause_flow.timeline(26, 5) == clause_flow.Timeline(4, 5, 5)
    assert clause_flow.timeline(1, 0) == clause_flow.Timeline(0, 1, 0)
    with pytest.raises(dc.ContractError):
        clause_flow.timeline("2", 5)
    with pytest.raises(dc.ContractError):
        clause_flow.timeline(2, True)


def test_global_round_and_clause_round_follow_engine_round():
    state = create_case()
    sid = state["session_id"]
    response = client.post(f"/session/{sid}/action", json={
        **copy.deepcopy(STATEMENT),
        "client_action_id": "p-round-1",
        "base_version": state["version"],
    })
    assert response.status_code == 200, response.text
    # 六方其余五席各出一手后，整局轮次 +1。
    for _ in range(5):
        step = client.post(f"/session/{sid}/auto_step")
        assert step.status_code == 200, step.text
    after = state_of(sid)
    assert after["round"] == 2
    assert after["global_round"] == 2
    assert after["clause_round"] == 2
    assert after["clause"]["current_clause_index"] == 0


def test_projection_reads_stored_clause_counters_not_global_round():
    """12/12 起每条款不再固定 5 轮：轮次与当前条款序号由会话记录持有。

    投影必须读存储值，不能再拿 ``global_round`` 整除推——否则条款提前结束后
    界面会跳到错误的条款 / 轮次。
    """
    state = create_case()
    sid = state["session_id"]
    rec = api.SESSIONS[sid]
    rec.engine.state.round = 6
    # 只改引擎轮次、不改计数器：投影仍按存储值展示（证明没有整除推导）。
    assert state_of(sid)["clause_round"] == 1
    assert state_of(sid)["clause"]["current_clause_index"] == 0

    rec.clause_round = 3
    rec.current_clause_index = 1
    mapped = state_of(sid)
    assert mapped["global_round"] == 6
    assert mapped["clause_round"] == 3
    assert mapped["clause"]["current_clause_index"] == 1


def test_clause_phase_is_terminal_when_engine_ended():
    state = create_case()
    sid = state["session_id"]
    rec = api.SESSIONS[sid]
    rec.engine.state.status = "ended"
    assert state_of(sid)["clause"]["clause_phase"] == "terminal"
    # 记录里的阶段不被投影改写：「终局」是视图规则，不是把会话写坏。
    assert rec.clause_phase == "negotiating"


def test_clause_group_is_identical_for_every_viewer():
    state = create_case()
    sid = state["session_id"]
    groups = [state_of(sid, viewer)["clause"] for viewer in ("cn", "us", "kp", "kr", "jp", "ru")]
    assert all(group == groups[0] for group in groups)


# ---------------------------------------------------------------------------
# 存档 / 恢复 / fork
# ---------------------------------------------------------------------------
def test_clause_state_persists_and_reloads():
    state = create_case()
    sid = state["session_id"]
    api.SESSIONS.clear()
    restored = state_of(sid)
    assert restored["clause"] == state["clause"]
    assert restored["global_round"] == state["global_round"] == 1
    assert restored["clause_round"] == state["clause_round"] == 1


def test_legacy_session_document_without_clause_fields_is_migrated():
    """旧存档没有条款状态：恢复时按场景条款重建，不把会话读坏。"""
    state = create_case()
    sid = state["session_id"]
    store = api.get_session_store()
    document = store.read(sid)
    for key in (
        "negotiation_mode",
        "clauses",
        "clause_phase",
        "clause_round",
        "current_clause_index",
        "clause_motion",
    ):
        document.pop(key, None)
    store.write(document)

    api.SESSIONS.clear()
    restored = state_of(sid)
    assert restored["clause"]["negotiation_mode"] == "clause_by_clause"
    assert restored["clause"]["clause_phase"] == "negotiating"
    assert restored["clause"]["states"] == state["clause"]["states"]
    # 旧存档没有计数器：按旧的固定 5 轮窗口迁移（第 1 轮 → 第 1 条第 1 轮）。
    assert restored["clause_round"] == 1
    assert restored["clause"]["current_clause_index"] == 0


def test_fork_deep_copies_clause_state():
    state = create_case()
    sid = state["session_id"]
    fork = client.post(f"/session/{sid}/fork", json={"at_version": 0})
    assert fork.status_code == 200, fork.text
    child = fork.json()
    assert child["clause"] == state["clause"]

    # 两支互不影响：改母会话的草稿值不得影响子会话。
    api.SESSIONS[sid].clauses[0]["draft_value"] = "被改脏的值"
    assert state_of(child["session_id"])["clause"]["states"][0]["draft_value"] != "被改脏的值"


# ---------------------------------------------------------------------------
# 校验
# ---------------------------------------------------------------------------
def test_validate_states_rejects_misaligned_clause_state():
    state = create_case()
    rec = api.SESSIONS[state["session_id"]]
    scenario = rec.engine.scenario
    good = state["clause"]["states"]
    expected = clause_flow.activate(clause_flow.initialize(scenario), 0)
    assert clause_flow.validate_states(good, scenario) == expected

    with pytest.raises(dc.ContractError, match="一一对应"):
        clause_flow.validate_states(good[:-1], scenario)
    with pytest.raises(dc.ContractError, match="index"):
        clause_flow.validate_states(list(reversed(good)), scenario)
    with pytest.raises(dc.ContractError, match="clause_id"):
        broken = copy.deepcopy(good)
        broken[0]["clause_id"] = "I9"
        clause_flow.validate_states(broken, scenario)


# ---------------------------------------------------------------------------
# W3：条款状态机 · 冻结与开票
# ---------------------------------------------------------------------------
def _statement(client_id):
    return {
        "client_action_id": client_id,
        "action_type": "statement",
        "card_id": "public_pledge",
        "card_payload": {"text": "我方愿继续对表。"},
        "offer_patch": {},
        "conditions": [],
        "expected_effect": "",
        "public_message": "我方注意到各方表态，愿继续在现有框架下磋商。",
    }


def advance_one(sid, player="cn", step=0):
    """推进一手：玩家席位只表态，其余席位走 /auto_step。"""
    state = state_of(sid, viewer=player)
    current = state["turn"]["current"]
    assert current is not None, state["clause"]
    if current == player:
        body = _statement(f"w3-{step}")
        body["base_version"] = state["version"]
        response = client.post(f"/session/{sid}/action", json=body)
    else:
        response = client.post(f"/session/{sid}/auto_step")
    assert response.status_code == 200, response.text
    return response.json()


def drive_until_ballot(sid, player="cn", max_steps=80):
    """玩家只表态、其余席位自动推进，直到当前条款冻结开票。"""
    state = state_of(sid, viewer=player)
    for step in range(max_steps):
        if state["clause"]["clause_phase"] != "negotiating":
            return state
        state = advance_one(sid, player, step)
    raise AssertionError(f"{max_steps} 手内没有走到冻结：{state['clause']}")


def freeze_steps(sid):
    return [
        event
        for event in api.SESSIONS[sid].engine.state.public_events
        if isinstance(event, dict) and event.get("event")
    ]


def test_fifth_round_end_freezes_clause_and_projects_voting():
    state = create_case()
    sid = state["session_id"]
    frozen = drive_until_ballot(sid)

    assert frozen["status"] == "active"
    assert frozen["round"] == frozen["global_round"] == 5
    assert frozen["clause_round"] == 5
    group = frozen["clause"]
    assert group["clause_phase"] == "voting"
    assert group["current_clause_index"] == 0
    assert group["total"] == len(group["states"])

    clause = group["states"][0]
    assert clause["status"] == "voting"
    assert clause["locked"] is False
    assert clause["ballot_id"] == dc.make_ballot_id(
        clause["clause_id"], clause["proposal_version"]
    )
    assert clause["draft_value"] not in (None, "")
    # 只有当前条款进入表决；后续条款仍待谈判，不能提前开票。
    assert [item["status"] for item in group["states"][1:]] == ["pending"] * (
        len(group["states"]) - 1
    )

    # 第 5 轮六席全部行动完才冻结：30 手，且第 5 轮恰好六席各一手。
    history = frozen["action_history"]
    assert len(history) == 30
    assert [item["actor"] for item in history if item["round"] == 5] == SIX
    # 没收敛也没动议 → 第 5 轮上限强制进表决。
    events = freeze_steps(sid)
    assert events[0]["reason"] == "cap"
    assert events[0]["clause_round"] == 5
    # 表决不占轮次：global_round 停在 5，next_round 没有被调用。
    assert api.SESSIONS[sid].engine.state.round == 5


def test_freeze_emits_contract_events_in_order():
    state = create_case()
    sid = state["session_id"]
    frozen = drive_until_ballot(sid)

    events = freeze_steps(sid)
    assert [event["event"] for event in events] == ["clause_freeze", "ballot_open"]
    for event in events:
        assert dc.validate_event(event) == event

    freeze, ballot = events
    # §5 的必填字段逐项点名，避免只靠 validate_event 自证。
    assert {"event", "clause_id", "proposal_version", "draft_value"} <= set(freeze)
    assert {"event", "clause_id", "ballot_id", "proposal_version"} <= set(ballot)
    clause = frozen["clause"]["states"][0]
    assert freeze["clause_id"] == ballot["clause_id"] == clause["clause_id"]
    assert (
        freeze["proposal_version"]
        == ballot["proposal_version"]
        == clause["proposal_version"]
    )
    assert freeze["draft_value"] == clause["draft_value"]
    assert ballot["ballot_id"] == clause["ballot_id"]
    assert freeze["global_round"] == ballot["global_round"] == 5
    assert freeze["clause_index"] == ballot["clause_index"] == 0

    # 条款事件不是行动：version / action_history 只数行动事件。
    assert frozen["version"] == 30
    assert len(frozen["action_history"]) == 30
    assert api.action_version(api.SESSIONS[sid].engine) == 30


def test_frozen_draft_is_the_last_formal_offer_for_the_clause():
    """冻结文本 = 当前条款最近一次正式报价；冻结后不再跟随后续报价。"""
    state = create_case()
    sid = state["session_id"]
    frozen = drive_until_ballot(sid)
    clause = frozen["clause"]["states"][0]
    name = clause["name"]

    # 从公开行动账本独立推导（AI 脚本每轮都在报当前条款，最后一手是 ru 的报价）。
    expected_value = None
    expected_version = 0
    for event in api.SESSIONS[sid].engine.state.public_events:
        if event.get("type") != "action":
            continue
        patch = event.get("offer_patch") or {}
        if name in patch:
            expected_value = patch[name].get("option")
            expected_version = int(event.get("version") or 0)
    assert expected_value is not None
    assert clause["draft_value"] == expected_value
    assert clause["proposal_version"] == expected_version > 0


def test_actions_and_auto_step_are_rejected_while_voting():
    """冻结期只有投票合法：/action 明确拒绝，/auto_step 只替 AI 席位投票。

    12/12（W5）起 ``/auto_step`` 在表决期不再一律 409——纯自动局与其余席位
    需要它把票投完，否则整局会永远停在表决门口。它**不替玩家投票**：AI 席位
    投完后只剩玩家时返回 ``CLAUSE_VOTE_PENDING``，玩家的票只能自己投。
    """
    state = create_case()
    sid = state["session_id"]
    drive_until_ballot(sid)
    before = state_of(sid)

    body = _statement("w3-after-freeze")
    body["base_version"] = before["version"]
    rejected = client.post(f"/session/{sid}/action", json=body)
    assert rejected.status_code == 409
    payload = rejected.json()
    assert payload["error"] == "ROUND_LOCKED"
    assert payload["engine_error"] == "CLAUSE_FROZEN"
    assert "冻结" in payload["detail"]

    # AI 席位（cn 是玩家，剩下五席）的票由 /auto_step 投完，票数真实累积。
    stepped = client.post(f"/session/{sid}/auto_step")
    assert stepped.status_code == 200, stepped.text
    body = stepped.json()
    assert body["clause"]["clause_phase"] == "voting"
    assert body["vote_tally"]["cast"] == 5
    assert set(body["votes"]) == set(SIX[1:])
    # 票是「按本方评价」算出来的，不是一律赞成：冻结文本 O1（全面弃核）对朝方
    # 比现状 O5 更差，所以它投反对。
    assert body["votes"]["kp"] == "no"
    assert body["vote_tally"]["yes"] == 4 and body["vote_tally"]["no"] == 1

    # 只剩玩家：/auto_step 不再替玩家表态，也不假装结算。
    waiting = client.post(f"/session/{sid}/auto_step")
    assert waiting.status_code == 409
    assert waiting.json()["engine_error"] == "CLAUSE_VOTE_PENDING"
    assert waiting.json()["ballot_id"] == before["clause"]["states"][0]["ballot_id"]
    assert state_of(sid)["vote_tally"]["cast"] == 5

    # /check_move 与 /action 同口径：预演阶段就告诉前端「现在不能提交」。
    checked = client.post(f"/session/{sid}/check_move", json=_statement("w3-check"))
    assert checked.status_code == 200
    assert checked.json()["ok"] is False
    assert [error["code"] for error in checked.json()["errors"]] == ["CLAUSE_FROZEN"]

    # 被拒的行动一个字都不写：条款状态与事件数不变（只有票变了）。
    assert state_of(sid)["clause"]["states"][0]["ballot_id"] == (
        before["clause"]["states"][0]["ballot_id"]
    )
    assert len(freeze_steps(sid)) == 2


def test_legacy_vote_and_sign_cannot_bypass_freeze():
    """冻结期的整份签署被挡住；投票只走条款表决（W4 的 /vote 语义）。

    W3 时这里断言的是「/vote 也一律 409」；W4 接通条款表决后，/vote 在冻结期
    变成**唯一的合法入口**（只记条款的票，不写签署、不终局），/sign 仍然拒绝。
    """
    state = create_case()
    sid = state["session_id"]
    drive_until_ballot(sid)

    clause = state_of(sid)["clause"]["states"][0]
    voted = client.post(
        f"/session/{sid}/vote?viewer=cn",
        json={"party_id": "cn", "vote": "yes", "ballot_id": clause["ballot_id"]},
    )
    assert voted.status_code == 200, voted.text
    body = voted.json()
    assert body["status"] == "active"
    assert body["signatures"] == {}
    assert body["votes"] == {"cn": "yes"}
    # 整桌票（rec.votes）不再由 /vote 写入：票只存在当前条款上。
    assert api.SESSIONS[sid].votes == {}

    signed = client.post(f"/session/{sid}/sign", json={"party_id": "cn", "version": 0})
    assert signed.status_code == 409
    assert signed.json()["engine_error"] == "CLAUSE_FROZEN"
    assert state_of(sid)["signatures"] == {}


def test_ballot_id_is_generated_once_and_survives_restore():
    state = create_case()
    sid = state["session_id"]
    frozen = drive_until_ballot(sid)
    ballot_id = frozen["clause"]["states"][0]["ballot_id"]
    assert len(freeze_steps(sid)) == 2

    rec = api.SESSIONS[sid]
    states, phase, events = api.freeze_current_clause(rec, rec.engine, "cap")
    assert events == []
    assert phase == "voting"
    assert states[0]["ballot_id"] == ballot_id

    # 刷新（清内存重读存档）后不丢票、不重开：事件与 id 都还在。
    api.SESSIONS.clear()
    restored = state_of(sid)
    assert restored["clause"]["clause_phase"] == "voting"
    assert restored["clause"]["states"][0]["ballot_id"] == ballot_id
    assert len(freeze_steps(sid)) == 2


def test_freeze_only_happens_after_the_last_action_of_round_five():
    state = create_case()
    sid = state["session_id"]
    # 前 29 手：第 5 轮还差最后一席（ru），条款仍在谈。
    for step in range(29):
        advance_one(sid, step=step)
    pending = state_of(sid)
    assert pending["round"] == 5 and pending["clause_round"] == 5
    assert pending["clause"]["clause_phase"] == "negotiating"
    assert pending["clause"]["states"][0]["status"] == "negotiating"
    assert pending["clause"]["states"][0]["ballot_id"] is None
    assert freeze_steps(sid) == []

    # 第 30 手（第 5 轮最后一席）之后才冻结。
    last = advance_one(sid, step=29)
    assert last["clause"]["clause_phase"] == "voting"
    assert [event["event"] for event in freeze_steps(sid)] == [
        "clause_freeze",
        "ballot_open",
    ]


def test_fork_rolls_clause_state_back_to_before_freeze():
    state = create_case()
    sid = state["session_id"]
    frozen = drive_until_ballot(sid)
    ballot_id = frozen["clause"]["states"][0]["ballot_id"]
    assert frozen["version"] == 30

    # v29：第 5 轮还差一席，条款未冻结——子会话必须回到「未冻结」。
    early = client.post(f"/session/{sid}/fork", json={"at_version": 29})
    assert early.status_code == 200, early.text
    before = early.json()
    assert before["round"] == 5
    assert before["clause"]["clause_phase"] == "negotiating"
    assert before["clause"]["states"][0]["status"] == "negotiating"
    assert before["clause"]["states"][0]["ballot_id"] is None
    assert before["clause"]["states"][0]["history"] == []

    # v30：冻结之后分叉，两支拿到同一个确定性 ballot。
    after = client.post(f"/session/{sid}/fork", json={"at_version": 30}).json()
    assert after["clause"]["clause_phase"] == "voting"
    assert after["clause"]["states"][0]["ballot_id"] == ballot_id
    assert after["clause"]["states"][0]["status"] == "voting"
    assert after["clause"]["states"][0]["history"] == freeze_steps(sid)


def test_repeating_the_freezing_action_does_not_open_a_second_ballot():
    """玩家在末位（ru）时，冻结由玩家那一手触发：重放同一意图号必须幂等。"""
    state = create_case(player="ru")
    sid = state["session_id"]
    for step in range(29):
        advance_one(sid, player="ru", step=step)
    pending = state_of(sid, viewer="ru")
    assert pending["turn"]["current"] == "ru"
    assert pending["clause"]["clause_phase"] == "negotiating"

    body = _statement("w3-freeze-by-player")
    body["base_version"] = pending["version"]
    frozen = client.post(f"/session/{sid}/action", json=body)
    assert frozen.status_code == 200, frozen.text
    assert frozen.json()["clause"]["clause_phase"] == "voting"
    ballot_id = frozen.json()["clause"]["states"][0]["ballot_id"]
    events_before = copy.deepcopy(freeze_steps(sid))
    assert [event["event"] for event in events_before] == [
        "clause_freeze",
        "ballot_open",
    ]

    replay = client.post(f"/session/{sid}/action", json=body)
    assert replay.status_code == 200, replay.text
    assert replay.json() == frozen.json()
    assert freeze_steps(sid) == events_before
    assert state_of(sid, viewer="ru")["clause"]["states"][0]["ballot_id"] == ballot_id


def test_bilateral_session_freezes_at_round_five_too(monkeypatch):
    """双边复用同一流程：第 5 轮上限同样冻结，而不是一路谈到全局轮次上限。"""

    calls = {"n": 0}

    def opponent_offer(rec, messages, runtime, *extra):
        # 对手每轮对当前条款报一个与玩家不同的值：不 accept 提前终局、不收敛，
        # 同时避免「整轮无人报价」的全局 deadlock，于是只能靠手数用满推进。
        value = 1200 if calls["n"] % 2 == 0 else 1300
        calls["n"] += 1
        return {
            "action": {
                "action_type": "offer",
                "card_id": None,
                "offer_patch": {"芯片算力门槛": {"option": value, "note": "对手报价"}},
                "conditions": [],
                "expected_effect": "",
            },
            "public_message": "我方就芯片算力门槛给出方案。",
        }

    monkeypatch.setattr(api, "generate_opponent_turn", opponent_offer)
    state = create_case("chip-2025", "cn")
    sid = state["session_id"]
    assert state["actors"] == ["cn", "us"]

    for step in range(60):
        if state["status"] != "active" or state["clause"]["clause_phase"] != "negotiating":
            break
        patch = chip_offer_patch()
        patch["芯片算力门槛"]["option"] = 1000 if step % 2 == 0 else 1100
        body = {
            "action_type": "offer",
            "offer_patch": patch,
            "conditions": [],
            "expected_effect": "推进共同文本",
            "public_message": "我方提出一揽子折中方案，请对方对表。",
            "card_id": None,
            "client_action_id": f"w3-bilateral-{step}",
            "base_version": state["version"],
        }
        response = client.post(f"/session/{sid}/action", json=body)
        assert response.status_code == 200, response.text
        state = response.json()
    else:
        raise AssertionError("60 手内没有走到冻结")

    assert state["status"] == "active"
    assert state["round"] == state["global_round"] == 5
    assert state["clause"]["clause_phase"] == "voting"
    # 25 次 /action × 双方各一手 = 50 条行动；双边也按第 5 轮上限冻结。
    assert state["version"] == 50
    clause = state["clause"]["states"][0]
    assert clause["status"] == "voting"
    assert clause["ballot_id"] == dc.make_ballot_id(
        clause["clause_id"], clause["proposal_version"]
    )
    events = freeze_steps(sid)
    assert [event["event"] for event in events] == ["clause_freeze", "ballot_open"]
    assert events[0]["reason"] == "cap"
    assert events[1]["ballot_id"] == clause["ballot_id"]

    # 冻结后双边的 /action 也一样被明确拒绝。
    body["client_action_id"] = "w3-bilateral-after-freeze"
    body["base_version"] = state["version"]
    rejected = client.post(f"/session/{sid}/action", json=body)
    assert rejected.status_code == 409
    assert rejected.json()["engine_error"] == "CLAUSE_FROZEN"


def test_clause_mode_uses_total_clause_rounds_as_global_cap():
    """引擎层单测：直接改 state.round 验证整局上限。

    端到端「走完 25 轮再逐条结算」要等 W4 / W5 的结算与推进，W3 走不到。
    """
    state = create_case()
    sid = state["session_id"]
    rec = api.SESSIONS[sid]

    # 对外仍按案例包的 8 轮展示；引擎内部按 Σ 条款轮次（5×5）放宽。
    assert rec.engine.scenario["max_rounds"] == 16
    assert state["scenario"]["max_rounds"] == 16
    assert rec.engine.scenario["clause_rounds_total"] == 25
    assert engine_max_rounds(rec.engine.scenario) == 26

    # 第 8 轮末推进到第 9 轮：旧的 max_rounds=8 会在这里判 ROUNDS_EXHAUSTED，
    # 逐条款模式下必须继续，否则第 2 条条款永远走不到。
    candidate = api.restore_engine(rec.engine)
    candidate.state.round = 8
    candidate.state.rounds_without_offer = 0
    candidate.next_round()
    assert candidate.state.round == 9
    assert candidate.state.status == "active"
    assert candidate.state.terminal is None

    # 上限仍然存在：走完最后一条 + 结算推进后，再多推一轮才判轮次耗尽。
    candidate.state.round = 26
    candidate.state.rounds_without_offer = 0
    candidate.next_round()
    assert candidate.state.round == 27
    assert candidate.state.status == "ended"
    assert candidate.state.terminal["type"] == "ROUNDS_EXHAUSTED"


def script_ai(monkeypatch, offers_by_actor):
    """把多边 AI 固定成脚本：按席给报价；没给报价的席位只表态。

    报价走引擎真实校验（红线和条款取值都要合法），只是不再调用离线策略——
    这样「收敛 / 动议」用例的结束条件与轮次完全确定。
    """

    def run(rec, engine, runtime, actor, action_id, **_kwargs):
        patch = offers_by_actor.get(actor)
        if patch:
            flat = {
                "action_id": action_id,
                "actor": actor,
                "card_id": None,
                "action_type": "offer",
                "offer_patch": copy.deepcopy(patch),
                "conditions": [],
                "expected_effect": "按脚本收口",
                "public_message": "我方按脚本对当前条款给出方案。",
            }
        else:
            flat = {
                "action_id": action_id,
                "actor": actor,
                "card_id": "public_pledge",
                "card_payload": {"text": "我方继续听取各方意见。"},
                "action_type": "statement",
                "offer_patch": {},
                "conditions": [],
                "expected_effect": "",
                "public_message": "我方继续听取各方意见。",
            }
        api.submit_engine_action(engine, flat)
        return flat, [], False

    monkeypatch.setattr(api, "_run_ai_seat", run)


def player_offer(sid, name, option, client_id):
    state = state_of(sid)
    body = {
        "action_type": "offer",
        "offer_patch": {name: {"option": option, "note": "测试报价"}},
        "conditions": [],
        "expected_effect": "",
        "public_message": "我方就当前条款报价。",
        "card_id": None,
        "client_action_id": client_id,
        "base_version": state["version"],
    }
    response = client.post(f"/session/{sid}/action", json=body)
    assert response.status_code == 200, response.text
    return response.json()


def clause_option(rec):
    """当前条款、一个对 cn 合法且与桥接值不同的选项。"""
    clause = rec.engine.scenario["clauses"][0]
    name = clause["name"]
    bridge = offline_opponent.bridge_plan(
        rec.engine.scenario, len(rec.engine.scenario["clauses"])
    )[name]["option"]
    other = next(option for option in clause["options"] if option["id"] != bridge)
    return name, bridge, other["id"]


def test_clause_closes_early_when_all_seats_converge(monkeypatch):
    """全员正式表态且取值一致 → 第 1 轮就冻结，不必等 5 轮上限。"""
    state = create_case()
    sid = state["session_id"]
    rec = api.SESSIONS[sid]
    name, bridge, _other = clause_option(rec)
    patch = {name: {"option": bridge, "note": "全员收口"}}
    script_ai(monkeypatch, {actor: patch for actor in SIX if actor != "cn"})

    player_offer(sid, name, bridge, "w3-converge")
    last = None
    for _ in range(5):
        response = client.post(f"/session/{sid}/auto_step")
        assert response.status_code == 200, response.text
        last = response.json()
    assert last["round"] == 1
    assert last["clause"]["clause_phase"] == "voting"
    events = freeze_steps(sid)
    assert [event["event"] for event in events] == ["clause_freeze", "ballot_open"]
    assert events[0]["reason"] == "converged"
    assert events[0]["clause_round"] == 1
    # 第 1 轮六席各一手就结束，没有走到第 5 轮。
    assert len(last["action_history"]) == 6


def test_clause_motion_passes_with_two_thirds_support(monkeypatch):
    """结束动议：发起人 + 最新报价等于桌面文本的席位达到 2/3 → 本轮末冻结。"""
    state = create_case()
    sid = state["session_id"]
    rec = api.SESSIONS[sid]
    name, bridge, other = clause_option(rec)
    patch = {name: {"option": bridge, "note": "站在桌面文本上"}}
    script_ai(monkeypatch, {actor: patch for actor in SIX if actor != "cn"})

    # 玩家先报另一个合法值：不会全员收敛，但桌面文本最后会落在 AI 的 bridge 上。
    player_offer(sid, name, other, "w3-motion-offer")
    motion = client.post(
        f"/session/{sid}/clause/motion?viewer=cn", json={"party_id": "cn"}
    )
    assert motion.status_code == 200, motion.text
    preview = motion.json()["motion"]
    assert preview["support_count"] == 1  # 此刻只有发起人
    assert preview["threshold"] == 4

    last = None
    for _ in range(5):
        response = client.post(f"/session/{sid}/auto_step")
        assert response.status_code == 200, response.text
        last = response.json()
    assert last["clause"]["clause_phase"] == "voting"
    events = freeze_steps(sid)
    assert events[0]["reason"] == "motion"
    assert events[0]["clause_round"] == 1
    assert len(last["action_history"]) == 6


def test_clause_motion_without_two_thirds_continues(monkeypatch):
    """支持不够就作废并继续谈；动议只在当轮有效。"""
    state = create_case()
    sid = state["session_id"]
    rec = api.SESSIONS[sid]
    name, bridge, other = clause_option(rec)
    # 只有 us 站在 bridge 上，其余四席只表态：支持 = 发起人 + us = 2 < 4。
    script_ai(monkeypatch, {"us": {name: {"option": bridge, "note": "唯一报价值"}}})

    player_offer(sid, name, other, "w3-motion-fail-offer")
    motion = client.post(
        f"/session/{sid}/clause/motion?viewer=cn", json={"party_id": "cn"}
    )
    assert motion.status_code == 200, motion.text
    last = None
    for _ in range(5):
        response = client.post(f"/session/{sid}/auto_step")
        assert response.status_code == 200, response.text
        last = response.json()
    assert last["clause"]["clause_phase"] == "negotiating"
    assert last["round"] == 2
    assert last["clause_round"] == 2
    assert freeze_steps(sid) == []
    assert api.SESSIONS[sid].clause_motion is None

    # 同一轮不能重复提动议。
    second = client.post(
        f"/session/{sid}/clause/motion?viewer=cn", json={"party_id": "cn"}
    )
    assert second.status_code == 200, second.text
    duplicated = client.post(
        f"/session/{sid}/clause/motion?viewer=cn", json={"party_id": "cn"}
    )
    assert duplicated.status_code == 409
    assert duplicated.json()["engine_error"] == "MOTION_PENDING"


def test_close_reason_and_rebuild_are_pure_and_idempotent():
    state = create_case()
    scenario = api.SESSIONS[state["session_id"]].engine.scenario
    states = clause_flow.activate(clause_flow.initialize(scenario), 0)

    # 结束判定：收敛 > 动议 > 上限；前 4 轮没有其它条件就继续。
    assert clause_flow.close_reason(1) is None
    assert clause_flow.close_reason(4) is None
    assert clause_flow.close_reason(2, converged=True) == "converged"
    assert clause_flow.close_reason(2, motion_passed=True) == "motion"
    assert clause_flow.close_reason(5) == "cap"
    assert clause_flow.close_reason(5, motion_passed=True) == "motion"
    assert clause_flow.close_reason(5, converged=True) == "converged"
    with pytest.raises(dc.ContractError):
        clause_flow.close_reason(0)

    # 条款状态与场景错位时宁可当场报错，也不要把 ballot_id 记到别的条款上。
    broken = copy.deepcopy(states)
    broken[0]["clause_id"] = "I9"
    with pytest.raises(dc.ContractError, match="错位"):
        clause_flow.freeze_and_open(
            broken,
            scenario,
            0,
            draft_value="O1",
            proposal_version=1,
            global_round=5,
            clause_round=3,
            reason="cap",
        )

    frozen, events = clause_flow.freeze_and_open(
        states,
        scenario,
        0,
        draft_value=states[0]["baseline_value"],
        proposal_version=7,
        global_round=3,
        clause_round=2,
        reason="converged",
    )
    assert [event["event"] for event in events] == ["clause_freeze", "ballot_open"]
    assert events[0]["reason"] == "converged"
    assert events[0]["clause_round"] == events[1]["clause_round"] == 2
    assert frozen[0]["status"] == "voting"
    assert frozen[0]["ballot_id"] == dc.make_ballot_id(frozen[0]["clause_id"], 7)
    # 每条款只表决一次：再冻结不产事件、不改状态。
    again, no_events = clause_flow.freeze_and_open(
        frozen,
        scenario,
        0,
        draft_value="O9",
        proposal_version=9,
        global_round=3,
        clause_round=2,
        reason="motion",
    )
    assert no_events == []
    assert again == frozen

    # 参数校验：负数版本 / 非法轮次 / 非法结束原因都直接报错。
    with pytest.raises(dc.ContractError, match="proposal_version"):
        clause_flow.freeze_and_open(
            states, scenario, 0, draft_value="O1", proposal_version=-1,
            global_round=5, clause_round=1, reason="cap",
        )
    with pytest.raises(dc.ContractError, match="global_round"):
        clause_flow.freeze_and_open(
            states, scenario, 0, draft_value="O1", proposal_version=0,
            global_round=0, clause_round=1, reason="cap",
        )
    with pytest.raises(dc.ContractError, match="clause_round"):
        clause_flow.freeze_and_open(
            states, scenario, 0, draft_value="O1", proposal_version=0,
            global_round=1, clause_round=0, reason="cap",
        )
    with pytest.raises(dc.ContractError, match="reason"):
        clause_flow.freeze_and_open(
            states, scenario, 0, draft_value="O1", proposal_version=0,
            global_round=1, clause_round=1, reason="timeout",
        )

    # 事件重放（fork 用的就是它）与现场推进得到同一份状态与计数器。
    rebuilt, phase, index, round_no = clause_flow.rebuild(
        scenario, events, global_round=3
    )
    assert phase == "voting"
    assert rebuilt == frozen
    assert index == 0
    assert round_no == 2
    # 没有条款事件的旧存档：重放结果 = 初始化 + 当前条款 negotiating。
    plain, phase, index, round_no = clause_flow.rebuild(scenario, [], global_round=2)
    assert phase == "negotiating"
    assert index == 0
    assert round_no == 2
    assert [item["status"] for item in plain] == ["negotiating"] + ["pending"] * (
        len(plain) - 1
    )


def test_rebuild_rejects_inconsistent_event_stream():
    """坏事件流不能在 fork 时悄悄变成一个非法的条款状态。"""
    scenario = api.SESSIONS[create_case()["session_id"]].engine.scenario
    states = clause_flow.activate(clause_flow.initialize(scenario), 0)
    _, events = clause_flow.freeze_and_open(
        states,
        scenario,
        0,
        draft_value=states[0]["baseline_value"],
        proposal_version=7,
        global_round=5,
        clause_round=5,
        reason="cap",
    )
    clause_id = states[0]["clause_id"]
    ballot_id = events[1]["ballot_id"]

    # 重复开票。
    with pytest.raises(dc.ContractError, match="重复开票"):
        clause_flow.rebuild(scenario, events + [copy.deepcopy(events[1])], global_round=5)
    # ballot_id 与冻结版本对不上。
    bad = copy.deepcopy(events)
    bad[1]["ballot_id"] = "ballot-I1-v999"
    with pytest.raises(dc.ContractError, match="ballot_id"):
        clause_flow.rebuild(scenario, bad, global_round=5)
    # 未开票就结算。
    settle = dc.make_event(
        "ballot_settle",
        clause_id=clause_id,
        ballot_id=ballot_id,
        proposal_version=7,
        votes={"cn": "yes", "us": "yes"},
        draft_value=states[0]["baseline_value"],
        passed=True,
        global_round=5,
    )
    with pytest.raises(dc.ContractError, match="未开票"):
        clause_flow.rebuild(scenario, [settle], global_round=5)

    # 全部条款结算并锁定 → 重放得到 final_review，而不是被推回谈判中。
    one = {
        "scenario_id": "one-clause",
        "clauses": [{"name": "唯一条款", "issue_id": "I1", "initial": "O1"}],
    }
    one_states = clause_flow.activate(clause_flow.initialize(one), 0)
    _, one_events = clause_flow.freeze_and_open(
        one_states,
        one,
        0,
        draft_value="O2",
        proposal_version=3,
        global_round=1,
        clause_round=1,
        reason="converged",
    )
    settled = dc.make_event(
        "ballot_settle",
        clause_id="I1",
        ballot_id=one_events[1]["ballot_id"],
        proposal_version=3,
        votes={"cn": "yes", "us": "yes"},
        draft_value="O2",
        passed=True,
        global_round=1,
    )
    rebuilt, phase, index, round_no = clause_flow.rebuild(
        one, one_events + [settled], global_round=5
    )
    assert phase == "final_review"
    assert index == 0
    assert round_no == clause_flow.MAX_ROUNDS_PER_CLAUSE
    assert rebuilt[0]["status"] == "passed"
    assert rebuilt[0]["locked"] is True
    assert rebuilt[0]["final_value"] == "O2"


def test_freeze_without_baseline_uses_empty_text_instead_of_none():
    scenario = {"scenario_id": "tmp", "clauses": [{"name": "无原条款", "issue_id": "I9"}]}
    states = clause_flow.initialize(scenario)
    assert states[0]["has_baseline"] is False
    frozen, events = clause_flow.freeze_and_open(
        states,
        scenario,
        0,
        draft_value=None,
        proposal_version=0,
        global_round=5,
        clause_round=5,
        reason="cap",
    )
    assert events[0]["draft_value"] == ""
    assert frozen[0]["draft_value"] == ""
    assert frozen[0]["ballot_id"] == "ballot-I9-v0"


# ---------------------------------------------------------------------------
# W4 · 条款表决：票绑 ballot、不可改票、结算锁定、不自动写签署
# ---------------------------------------------------------------------------
def cast_ballot_vote(sid, party, value, ballot_id=None, client_id=None, base_version=None):
    body = {"party_id": party, "vote": value}
    if ballot_id is not None:
        body["ballot_id"] = ballot_id
    if client_id is not None:
        body["client_action_id"] = client_id
    if base_version is not None:
        body["base_version"] = base_version
    return client.post(f"/session/{sid}/vote?viewer={party}", json=body)


def ballot_votes(sid):
    state = state_of(sid)
    index = state["clause"]["current_clause_index"]
    return state["clause"]["states"][index]["votes"]


def fast_ballot(sid, step=0):
    """用「第 1 轮全员收敛」把当前条款推到表决，返回冻结后的 ``/state``。

    表决用例只关心**冻结之后**，走满 5 轮要 30 手；把玩家这一手报到与脚本 AI
    相同的值上，轮末就判成 ``converged``，只要 6 手。冻结流程本身（第 5 轮上限、
    动议、冻结期禁行动）由 W3 用例覆盖，这里不重复驱动。用的是真实的
    ``/action`` + ``/auto_step``，不是手写的假状态。
    """
    rec = api.SESSIONS[sid]
    name, bridge, _other = clause_option(rec)
    player_offer(sid, name, bridge, f"w4-fast-{step}")
    state = state_of(sid)
    for _ in range(len(state["actors"])):
        if state["clause"]["clause_phase"] != "negotiating":
            break
        response = client.post(f"/session/{sid}/auto_step")
        assert response.status_code == 200, response.text
        state = response.json()
    assert state["clause"]["clause_phase"] == "voting", state["clause"]
    return state


def vote_all(sid, values, prefix="w4"):
    """按座位顺序投完票；返回最后一次响应体。"""
    last = None
    for party in SIX:
        response = cast_ballot_vote(
            sid, party, values.get(party, "yes"), client_id=f"{prefix}-{party}"
        )
        assert response.status_code == 200, (party, response.text)
        last = response.json()
    return last


def settled_events(sid):
    return [event for event in freeze_steps(sid) if event.get("event") == "ballot_settle"]


def test_vote_requires_an_open_ballot():
    """谈判中没有冻结文本就没有票：/vote 一律 CLAUSE_NOT_VOTING。"""
    state = create_case()
    sid = state["session_id"]
    before = state_of(sid)
    assert before["clause"]["clause_phase"] == "negotiating"
    assert before["votes"] == {}
    assert before["vote_tally"]["total"] == 6 and before["vote_tally"]["cast"] == 0

    rejected = cast_ballot_vote(sid, "cn", "yes", client_id="w4-no-ballot")
    assert rejected.status_code == 409
    payload = rejected.json()
    assert payload["error"] == "ROUND_LOCKED"
    assert payload["engine_error"] == "CLAUSE_NOT_VOTING"
    assert "冻结" in payload["detail"]
    # 被拒的请求一个字都不写。
    assert state_of(sid) == before

    # 其他席位同样不能"先投着等结算"。
    for party in SIX[1:]:
        assert cast_ballot_vote(sid, party, "yes").status_code == 409
    assert state_of(sid) == before


def test_ballot_vote_is_bound_to_ballot_id_and_proposal_version():
    state = create_case()
    sid = state["session_id"]
    frozen = fast_ballot(sid)
    clause = frozen["clause"]["states"][0]
    ballot_id = clause["ballot_id"]
    # 票绑的 id 由 (clause_id, proposal_version) 派生，客户端算得出来也对得上。
    assert ballot_id == dc.make_ballot_id(clause["clause_id"], clause["proposal_version"])

    wrong = cast_ballot_vote(sid, "cn", "yes", ballot_id="ballot-I1-v999")
    assert wrong.status_code == 409
    assert wrong.json()["error"] == "VERSION_CONFLICT"
    assert wrong.json()["engine_error"] == "BALLOT_MISMATCH"
    # 报错里带上真正的 ballot_id，前端可以直接改投当前那一张。
    assert wrong.json()["ballot_id"] == ballot_id
    assert ballot_votes(sid) == {}

    accepted = cast_ballot_vote(sid, "cn", "yes", ballot_id=ballot_id, client_id="w4-bound")
    assert accepted.status_code == 200, accepted.text
    body = accepted.json()
    assert body["votes"] == {"cn": "yes"}
    assert body["clause"]["states"][0]["votes"] == {"cn": "yes"}
    assert body["clause"]["states"][0]["ballot_id"] == ballot_id
    assert body["clause"]["states"][0]["proposal_version"] == clause["proposal_version"]
    # 未投满：仍在本条款表决中，不提前结算、不提前出结果。
    assert body["clause"]["clause_phase"] == "voting"
    assert body["vote_tally"]["cast"] == 1
    assert body["vote_tally"]["remaining"] == 5
    assert body["vote_tally"]["threshold"] == 4
    assert settled_events(sid) == []


def test_duplicate_vote_is_rejected_instead_of_overwritten():
    state = create_case()
    sid = state["session_id"]
    frozen = fast_ballot(sid)
    ballot_id = frozen["clause"]["states"][0]["ballot_id"]

    first = cast_ballot_vote(sid, "cn", "yes", ballot_id=ballot_id, client_id="w4-dup-1")
    assert first.status_code == 200, first.text
    assert ballot_votes(sid) == {"cn": "yes"}

    changed = cast_ballot_vote(sid, "cn", "no", ballot_id=ballot_id, client_id="w4-dup-2")
    assert changed.status_code == 409
    assert changed.json()["error"] == "ROUND_LOCKED"
    assert changed.json()["engine_error"] == "VOTE_ALREADY_CAST"
    # 不是覆盖：原票还在，票数不变。
    assert ballot_votes(sid) == {"cn": "yes"}
    assert state_of(sid)["vote_tally"]["cast"] == 1

    # 同一意图号重放走幂等账本，返回第一次的响应，不算第二次投票。
    replay = cast_ballot_vote(sid, "cn", "yes", ballot_id=ballot_id, client_id="w4-dup-1")
    assert replay.status_code == 200, replay.text
    assert replay.json() == first.json()
    assert ballot_votes(sid) == {"cn": "yes"}


def test_all_seats_vote_settles_ballot_and_locks_clause():
    """4/6 通过、6/6 一致通过：结算产出 ballot_settle、条款锁定、不写签署。"""
    state = create_case()
    sid = state["session_id"]
    frozen = drive_until_ballot(sid)
    clause = frozen["clause"]["states"][0]
    frozen_round = frozen["round"]
    last = vote_all(sid, {}, prefix="w4-pass")

    # 条款通过并永久锁定。
    cl0 = last["clause"]["states"][0]
    assert cl0["status"] == "passed"
    assert cl0["locked"] is True
    assert cl0["votes"] == {party: "yes" for party in SIX}
    assert cl0["vote_result"]["passed"] is True
    assert cl0["vote_result"]["unanimous"] is True
    assert cl0["vote_result"]["yes"] == 6
    assert cl0["vote_result"]["cast"] == cl0["vote_result"]["total"] == 6
    assert cl0["vote_result"]["threshold"] == 4
    assert cl0["final_value"] == clause["draft_value"]

    # 条款通过 ≠ 整份协议：不写签署、不终局（W5 的签署门）。
    assert last["status"] == "active"
    assert last["signatures"] == {}
    assert last["ending_id"] is None
    assert api.SESSIONS[sid].signatures == {}

    # 结算后推进：下一条款从第 1 轮开始，整局轮次 +1（表决不占轮次）。
    assert last["clause"]["clause_phase"] == "negotiating"
    assert last["clause"]["current_clause_index"] == 1
    assert last["clause_round"] == 1
    assert last["round"] == last["global_round"] == frozen_round + 1
    assert last["clause"]["states"][1]["status"] == "negotiating"
    assert last["clause"]["states"][1]["ballot_id"] is None
    # 冻结那一手留下的手数必须归零，否则下一条第 1 轮会被误判成「手数已满」。
    assert api.SESSIONS[sid].my_hands_in_round == 0
    assert api.SESSIONS[sid].clause_motion is None

    events = settled_events(sid)
    assert len(events) == 1
    settle = events[0]
    assert dc.validate_event(settle) == settle
    assert settle["clause_id"] == clause["clause_id"]
    assert settle["ballot_id"] == clause["ballot_id"]
    assert settle["proposal_version"] == clause["proposal_version"]
    assert settle["votes"] == cl0["votes"]
    assert settle["draft_value"] == clause["draft_value"]
    assert settle["passed"] is True
    # 结算事件必须带 global_round：fork / 恢复靠它推下一条款的起始轮。
    assert settle["global_round"] == frozen_round
    assert settle["clause_index"] == 0
    assert settle["tally"]["yes"] == 6
    assert [event["event"] for event in freeze_steps(sid)] == [
        "clause_freeze",
        "ballot_open",
        "ballot_settle",
    ]


def test_failed_ballot_keeps_baseline_and_does_not_deadlock():
    """3/6 赞成 → 未通过，维持原条款；不触发全局 DEADLOCK，直接进下一项。"""
    state = create_case()
    sid = state["session_id"]
    frozen = fast_ballot(sid)
    clause = frozen["clause"]["states"][0]
    assert clause["has_baseline"] is True
    assert clause["draft_value"] != clause["baseline_value"]

    votes = {party: ("yes" if index < 3 else "no") for index, party in enumerate(SIX)}
    last = vote_all(sid, votes, prefix="w4-fail")

    cl0 = last["clause"]["states"][0]
    assert cl0["status"] == "not_passed"
    assert cl0["locked"] is True
    assert cl0["vote_result"]["passed"] is False
    assert cl0["vote_result"]["yes"] == 3
    assert cl0["vote_result"]["no"] == 3
    # 有原条款未通过 → 最终值必须完全等于原条款（PRD §7.4 / §13.2.3）。
    assert cl0["final_value"] == clause["baseline_value"]
    assert cl0["final_value"] != clause["draft_value"]

    # 单项未通过不是整局僵局：状态仍 active，也没有 vote_failed 之类的旧标记。
    assert last["status"] == "active"
    assert last["ending_id"] is None
    assert api.SESSIONS[sid].engine.state.terminal is None
    assert "vote_failed" not in api.SESSIONS[sid].flags
    # 直接进入下一项，而不是停在原地或全局 DEADLOCK。
    assert last["clause"]["current_clause_index"] == 1
    assert last["clause"]["clause_phase"] == "negotiating"
    assert last["clause_round"] == 1


def test_abstain_does_not_count_as_yes_and_keeps_the_denominator():
    # 4 赞成 / 1 弃权 / 1 反对：弃权不算赞成，但也不缩分母，4 >= 4 仍通过。
    passed = create_case()
    sid = passed["session_id"]
    fast_ballot(sid)
    last = vote_all(
        sid,
        {"cn": "yes", "us": "yes", "kp": "yes", "kr": "yes", "jp": "abstain", "ru": "no"},
        prefix="w4-abstain-pass",
    )
    cl0 = last["clause"]["states"][0]
    assert cl0["status"] == "passed"
    assert cl0["vote_result"]["yes"] == 4
    assert cl0["vote_result"]["abstain"] == 1
    assert cl0["vote_result"]["no"] == 1
    assert cl0["vote_result"]["total"] == 6
    assert cl0["vote_result"]["threshold"] == 4
    assert cl0["vote_result"]["unanimous"] is False

    # 3 赞成 / 2 弃权 / 1 反对：分母仍是 6，门槛仍是 4，所以不通过。
    failed = create_case()
    sid = failed["session_id"]
    fast_ballot(sid)
    last = vote_all(
        sid,
        {"cn": "yes", "us": "yes", "kp": "yes", "kr": "abstain", "jp": "abstain", "ru": "no"},
        prefix="w4-abstain-fail",
    )
    cl0 = last["clause"]["states"][0]
    assert cl0["status"] == "not_passed"
    assert cl0["vote_result"]["yes"] == 3
    assert cl0["vote_result"]["abstain"] == 2
    assert cl0["vote_result"]["cast"] == 6
    assert cl0["vote_result"]["threshold"] == 4


def test_veto_seat_vote_no_blocks_a_passing_tally():
    """否决权席位反对时，即使赞成票够门槛也不通过（PRD §13.2.6）。"""
    state = create_case()
    sid = state["session_id"]
    rec = api.SESSIONS[sid]
    rec.vote_rule = {"mode": "two_thirds", "threshold": 0.6667, "veto": ["kp"]}
    api.persist_session(rec, rec.engine, rec.runtime, rec.idempotency_ledger, "paused", None, None)
    fast_ballot(sid)

    last = vote_all(
        sid,
        {"cn": "yes", "us": "yes", "kp": "no", "kr": "yes", "jp": "yes", "ru": "yes"},
        prefix="w4-veto",
    )
    cl0 = last["clause"]["states"][0]
    assert cl0["vote_result"]["yes"] == 5 >= cl0["vote_result"]["threshold"]
    assert cl0["vote_result"]["vetoed"] == ["kp"]
    assert cl0["vote_result"]["passed"] is False
    assert cl0["status"] == "not_passed"
    assert settled_events(sid)[0]["passed"] is False


def test_votes_survive_refresh_and_cannot_be_recast():
    state = create_case()
    sid = state["session_id"]
    frozen = fast_ballot(sid)
    ballot_id = frozen["clause"]["states"][0]["ballot_id"]

    for party in SIX[:3]:
        response = cast_ballot_vote(
            sid, party, "yes", ballot_id=ballot_id, client_id=f"w4-refresh-{party}"
        )
        assert response.status_code == 200, response.text

    api.SESSIONS.clear()  # 刷新：内存会话清空，只能从存档恢复
    restored = state_of(sid)
    assert restored["clause"]["clause_phase"] == "voting"
    assert restored["clause"]["states"][0]["ballot_id"] == ballot_id
    assert restored["clause"]["states"][0]["votes"] == {party: "yes" for party in SIX[:3]}
    assert restored["votes"] == {party: "yes" for party in SIX[:3]}
    assert restored["vote_tally"]["cast"] == 3

    # 恢复后重复投票仍被拒，不覆盖也不重复计数。
    again = cast_ballot_vote(sid, SIX[0], "no", ballot_id=ballot_id, client_id="w4-after-refresh")
    assert again.status_code == 409
    assert again.json()["engine_error"] == "VOTE_ALREADY_CAST"
    # 还没投的席位可以继续投，票数接着累积。
    fresh = cast_ballot_vote(sid, SIX[3], "yes", ballot_id=ballot_id, client_id="w4-fresh")
    assert fresh.status_code == 200
    assert fresh.json()["vote_tally"]["cast"] == 4


def test_fork_rolls_ballot_votes_back_to_the_freeze_point():
    """fork 按事件重放：冻结之后投的票不属于更早的分支。"""
    state = create_case()
    sid = state["session_id"]
    frozen = fast_ballot(sid)
    ballot_id = frozen["clause"]["states"][0]["ballot_id"]
    freeze_version = frozen["version"]
    for party in SIX[:3]:
        assert cast_ballot_vote(
            sid, party, "yes", ballot_id=ballot_id, client_id=f"w4-fork-{party}"
        ).status_code == 200

    child = client.post(f"/session/{sid}/fork", json={"at_version": freeze_version})
    assert child.status_code == 200, child.text
    body = child.json()
    assert body["clause"]["clause_phase"] == "voting"
    assert body["clause"]["states"][0]["ballot_id"] == ballot_id
    # 冻结那一手之前的快照里还没有任何票。
    assert body["clause"]["states"][0]["votes"] == {}
    assert body["votes"] == {}
    assert settled_events(child.json()["session_id"]) == []


def test_fork_after_settlement_rebuilds_the_same_locked_clause():
    """结算写入与事件重放必须给同一份条款状态（否则 fork 会读到另一种结论）。"""
    state = create_case()
    sid = state["session_id"]
    frozen = fast_ballot(sid)
    clause = frozen["clause"]["states"][0]
    settled = vote_all(sid, {}, prefix="w4-rebuild")
    settled_clause = settled["clause"]["states"][0]

    # 结算后下一条款先走一手，这样才有结算之后的快照可以 fork。
    nxt = state_of(sid)
    assert nxt["turn"]["current"] == "cn"
    body = _statement("w4-after-settle")
    body["base_version"] = nxt["version"]
    moved = client.post(f"/session/{sid}/action", json=body)
    assert moved.status_code == 200, moved.text

    child = client.post(f"/session/{sid}/fork", json={"at_version": moved.json()["version"]})
    assert child.status_code == 200, child.text
    rebuilt = child.json()
    assert rebuilt["clause"]["current_clause_index"] == 1
    assert rebuilt["clause"]["clause_phase"] == "negotiating"
    assert rebuilt["clause_round"] == 1
    assert rebuilt["global_round"] == settled["global_round"]
    # 已结算条款按事件重放出来的一字不差。
    assert rebuilt["clause"]["states"][0] == settled_clause
    assert rebuilt["clause"]["states"][0]["status"] == "passed"
    assert rebuilt["clause"]["states"][0]["locked"] is True
    assert rebuilt["clause"]["states"][0]["final_value"] == clause["draft_value"]
    assert rebuilt["clause"]["states"][0]["vote_result"] == settled_clause["vote_result"]


def test_settled_clause_cannot_be_voted_or_settled_again():
    state = create_case()
    sid = state["session_id"]
    frozen = fast_ballot(sid)
    rec = api.SESSIONS[sid]
    voted = copy.deepcopy(rec.clauses)
    for party in SIX:
        voted = clause_flow.cast_vote(voted, 0, party, "yes")
    settled, event = clause_flow.settle_ballot(
        voted,
        rec.engine.scenario,
        0,
        result=api.ballot_tally(voted[0], SIX, rec.vote_rule),
        global_round=frozen["round"],
    )
    assert settled[0]["locked"] is True
    assert event["event"] == "ballot_settle"
    assert event["ballot_id"] == rec.clauses[0]["ballot_id"]

    # 锁定后：不能补票、不能重复结算。
    with pytest.raises(dc.ContractError, match="已结算"):
        clause_flow.cast_vote(settled, 0, "cn", "yes")
    with pytest.raises(dc.ContractError, match="已结算"):
        clause_flow.settle_ballot(
            settled,
            rec.engine.scenario,
            0,
            result=api.ballot_tally(settled[0], SIX, rec.vote_rule),
            global_round=frozen["round"],
        )
    # 未经开票的条款同样不能投票 / 结算。
    with pytest.raises(dc.ContractError, match="尚未开票"):
        clause_flow.cast_vote(copy.deepcopy(rec.clauses), 1, "cn", "yes")
    with pytest.raises(dc.ContractError, match="尚未开票"):
        clause_flow.settle_ballot(
            copy.deepcopy(rec.clauses),
            rec.engine.scenario,
            1,
            result={"passed": True, "cast": 0},
            global_round=frozen["round"],
        )
    # 票值非法 / 条款序号越界都在纯函数层挡住。
    with pytest.raises(dc.ContractError, match="选票"):
        clause_flow.cast_vote(copy.deepcopy(rec.clauses), 0, "cn", "maybe")
    with pytest.raises(dc.ContractError, match="越界"):
        clause_flow.cast_vote(copy.deepcopy(rec.clauses), 9, "cn", "yes")

    # 结算票数与已投席位对不上时宁可直接报错，也不要写出一份自相矛盾的账本。
    with pytest.raises(dc.ContractError, match="票数"):
        clause_flow.settle_ballot(
            copy.deepcopy(rec.clauses),
            rec.engine.scenario,
            0,
            result={"passed": True, "cast": 6},
            global_round=frozen["round"],
        )


def test_last_clause_settles_into_final_review_without_advancing_round():
    """最后一条结算 → final_review，轮次固定为上限（与 rebuild 的推导一致）。"""
    scenario = {
        "scenario_id": "one-clause",
        "clauses": [{"name": "唯一条款", "issue_id": "I1", "initial": "O5"}],
    }
    states = clause_flow.activate(clause_flow.initialize(scenario), 0)
    frozen, events = clause_flow.freeze_and_open(
        states,
        scenario,
        0,
        draft_value="O2",
        proposal_version=3,
        global_round=5,
        clause_round=5,
        reason="cap",
    )
    for party in ("cn", "us"):
        frozen = clause_flow.cast_vote(frozen, 0, party, "yes")
    tally = {
        "yes": 2, "no": 0, "abstain": 0, "cast": 2, "total": 2,
        "threshold": 2, "passed": True, "remaining": 0,
        "vetoed": [], "unanimous": True,
    }
    settled, event = clause_flow.settle_ballot(
        frozen, scenario, 0, result=tally, global_round=5
    )
    advanced, phase, index, round_no = clause_flow.advance(settled, 0)
    assert phase == "final_review"
    assert index == 0
    assert round_no == clause_flow.MAX_ROUNDS_PER_CLAUSE
    assert advanced[0]["status"] == "passed"
    assert advanced[0]["final_value"] == "O2"
    # 重放同一串事件也必须得到 final_review，不能把已锁定的局推回谈判中。
    rebuilt, rebuilt_phase, rebuilt_index, rebuilt_round = clause_flow.rebuild(
        scenario, events + [event], global_round=5
    )
    assert (rebuilt_phase, rebuilt_index, rebuilt_round) == (phase, index, round_no)
    assert rebuilt[0]["vote_result"] == settled[0]["vote_result"]


def test_ballot_vote_checks_the_client_base_version():
    state = create_case()
    sid = state["session_id"]
    frozen = fast_ballot(sid)
    clause = frozen["clause"]["states"][0]

    stale = cast_ballot_vote(
        sid, "cn", "yes", ballot_id=clause["ballot_id"], base_version=frozen["version"] + 5
    )
    assert stale.status_code == 409
    assert stale.json()["error"] == "VERSION_CONFLICT"
    # 版本对不上时一个字都不写：票没有被记下来。
    assert ballot_votes(sid) == {}

    ok = cast_ballot_vote(
        sid, "cn", "yes", ballot_id=clause["ballot_id"], base_version=frozen["version"]
    )
    assert ok.status_code == 200, ok.text
    assert ok.json()["votes"] == {"cn": "yes"}


def test_bilateral_ballot_needs_both_seats_and_does_not_sign(monkeypatch):
    """双边复用同一张表决：chip-2025 是 unanimity，2/2 才算通过。"""

    calls = {"n": 0}

    def opponent_offer(rec, messages, runtime, *extra):
        value = 1200 if calls["n"] % 2 == 0 else 1300
        calls["n"] += 1
        return {
            "action": {
                "action_type": "offer",
                "card_id": None,
                "offer_patch": {"芯片算力门槛": {"option": value, "note": "对手报价"}},
                "conditions": [],
                "expected_effect": "",
            },
            "public_message": "我方就芯片算力门槛给出方案。",
        }

    monkeypatch.setattr(api, "generate_opponent_turn", opponent_offer)
    state = create_case("chip-2025", "cn")
    sid = state["session_id"]
    assert state["actors"] == ["cn", "us"]
    assert state["vote_rule"]["mode"] == "unanimity"

    for step in range(60):
        if state["status"] != "active" or state["clause"]["clause_phase"] != "negotiating":
            break
        patch = chip_offer_patch()
        patch["芯片算力门槛"]["option"] = 1000 if step % 2 == 0 else 1100
        body = {
            "action_type": "offer",
            "offer_patch": patch,
            "conditions": [],
            "expected_effect": "推进共同文本",
            "public_message": "我方提出一揽子折中方案，请对方对表。",
            "card_id": None,
            "client_action_id": f"w4-bilateral-{step}",
            "base_version": state["version"],
        }
        response = client.post(f"/session/{sid}/action", json=body)
        assert response.status_code == 200, response.text
        state = response.json()
    else:
        raise AssertionError("60 手内没有走到冻结")

    clause = state["clause"]["states"][0]
    ballot_id = clause["ballot_id"]
    assert state["clause"]["clause_phase"] == "voting"
    first = cast_ballot_vote(sid, "cn", "yes", ballot_id=ballot_id, client_id="w4-bi-cn")
    assert first.status_code == 200, first.text
    body = first.json()
    # 一票不足以结算：双边默认须双方赞成（PRD §7.3 末段）。
    assert body["clause"]["clause_phase"] == "voting"
    assert body["votes"] == {"cn": "yes"}
    assert body["clause"]["states"][0]["votes"] == {"cn": "yes"}
    assert settled_events(sid) == []

    last = cast_ballot_vote(sid, "us", "yes", ballot_id=ballot_id, client_id="w4-bi-us")
    assert last.status_code == 200, last.text
    body = last.json()
    cl0 = body["clause"]["states"][0]
    assert cl0["status"] == "passed"
    assert cl0["locked"] is True
    assert cl0["vote_result"]["threshold"] == 2
    assert cl0["final_value"] == clause["draft_value"]
    # 条款通过不等于双方签署：signatures 仍为空。
    assert body["signatures"] == {}
    assert body["status"] == "active"
    assert body["clause"]["current_clause_index"] == 1
    assert body["clause_round"] == 1

def test_restore_tightens_a_fully_settled_session_to_final_review():
    """存档里全部条款都已锁定 → 恢复时只能是最终确认，不能读回「还能继续谈」。"""
    state = create_case()
    sid = state["session_id"]
    fast_ballot(sid)
    vote_all(sid, {}, prefix="w4-all-locked")
    rec = api.SESSIONS[sid]
    for clause in rec.clauses:
        clause["locked"] = True
        clause["status"] = "passed"
        clause["final_value"] = clause["draft_value"]
    rec.clause_phase = "negotiating"  # 故意写坏：恢复时按「全部锁定」单向收紧
    api.persist_session(
        rec, rec.engine, rec.runtime, rec.idempotency_ledger, "paused", None, None
    )

    api.SESSIONS.clear()
    restored = state_of(sid)
    assert restored["clause"]["clause_phase"] == "final_review"
    assert all(item["locked"] for item in restored["clause"]["states"])
    # 最终确认阶段不再有行动入口，也没有可投的票。
    body = _statement("w4-final-review")
    body["base_version"] = restored["version"]
    rejected = client.post(f"/session/{sid}/action", json=body)
    assert rejected.status_code == 409
    assert rejected.json()["engine_error"] == "CLAUSE_FROZEN"
    assert cast_ballot_vote(sid, "cn", "yes").status_code == 409


# ---------------------------------------------------------------------------
# W5 · 签署门与最终协议
# ---------------------------------------------------------------------------
def clause_bridge(rec, index=None):
    """当前（或指定）条款名 + 离线桥接值：让本轮「全员收敛」到同一个文本。"""
    index = rec.current_clause_index if index is None else index
    names = clause_flow.clause_names(rec.engine.scenario)
    name = names[index]
    bridge = offline_opponent.bridge_plan(
        rec.engine.scenario, len(rec.engine.scenario["clauses"])
    )[name]["option"]
    return name, bridge


def drive_clause_to_ballot(sid, player="cn", step=0):
    """把**当前**条款推到表决：玩家报桥接值 → 本轮全员收敛 → 冻结开票。"""
    rec = api.SESSIONS[sid]
    index = rec.current_clause_index
    name, bridge = clause_bridge(rec, index)
    state = state_of(sid, viewer=player)
    for _ in range(len(SIX) + 2):
        if state["clause"]["clause_phase"] != "negotiating":
            break
        if state["turn"]["current"] == player:
            body = {
                "client_action_id": f"w5-drive-{index}-{step}",
                "base_version": state["version"],
                "action_type": "offer",
                "offer_patch": {name: {"option": bridge, "note": "对表"}},
                "conditions": [],
                "expected_effect": "推进共同文本",
                "public_message": "我方就当前条款给出方案。",
                "card_id": None,
            }
            response = client.post(f"/session/{sid}/action", json=body)
        else:
            response = client.post(f"/session/{sid}/auto_step")
        assert response.status_code == 200, response.text
        state = response.json()
    assert state["clause"]["clause_phase"] == "voting", state["clause"]
    return state


def drive_to_final_review(sid, values=None, player="cn", prefix="w5"):
    """逐条款走到最后一条结算：返回 ``final_review`` 的 ``/state``。

    每一轮都是「玩家报桥接值 → 本轮收敛 → 冻结 → 六席投票（默认全 yes）」，
    走的是真实 ``/action`` + ``/auto_step`` + ``/vote``，不是手写状态。
    """
    total = len(api.SESSIONS[sid].clauses)
    last = None
    for clause_no in range(total):
        drive_clause_to_ballot(sid, player, clause_no)
        last = vote_all(sid, values or {}, prefix=f"{prefix}-{clause_no}")
    assert last["clause"]["clause_phase"] == "final_review", last["clause"]
    return last


def sign_party(sid, party, agree=True, client_id=None):
    body = {"party_id": party, "agree": agree}
    if client_id is not None:
        body["client_action_id"] = client_id
    return client.post(f"/session/{sid}/sign?viewer={party}", json=body)


def sign_all(sid, agree=None, stop_after=None, prefix="w5-sign"):
    agree = agree or {}
    last = None
    for index, party in enumerate(SIX):
        if stop_after is not None and index >= stop_after:
            break
        response = sign_party(
            sid, party, agree.get(party, True), client_id=f"{prefix}-{party}"
        )
        assert response.status_code == 200, (party, response.text)
        last = response.json()
    return last


def test_final_protocol_classifies_clauses_and_rejects_unsettled():
    """纯函数：通过 = 新文本、未通过有现状 = 现状、无现状或空文本 = 不纳入。"""
    scenario = {
        "scenario_id": "w5-protocol",
        "clauses": [
            {"name": "通过项", "issue_id": "I1", "initial": "O5"},
            {"name": "维持项", "issue_id": "I2", "initial": 0},
            {"name": "无现状项", "issue_id": "I3"},
            {"name": "空文本项", "issue_id": "I4", "initial": "O2"},
        ],
    }
    states = clause_flow.activate(clause_flow.initialize(scenario), 0)
    with pytest.raises(dc.ContractError, match="尚未全部结算"):
        clause_flow.final_protocol(states, scenario)
    assert clause_flow.all_locked([]) is False
    assert clause_flow.all_locked(states) is False

    def settle(states, index, passed, draft, parties=("cn", "us")):
        states = clause_flow.activate(states, index)
        states, _events = clause_flow.freeze_and_open(
            states,
            scenario,
            index,
            draft_value=draft,
            proposal_version=1,
            global_round=1,
            clause_round=1,
            reason="converged",
        )
        for party in parties:
            states = clause_flow.cast_vote(states, index, party, "yes")
        tally = {
            "yes": len(parties) if passed else 0,
            "no": 0 if passed else len(parties),
            "abstain": 0,
            "cast": len(parties),
            "total": len(parties),
            "threshold": len(parties),
            "passed": passed,
            "remaining": 0,
            "vetoed": [],
            "unanimous": passed,
        }
        states, _event = clause_flow.settle_ballot(
            states, scenario, index, result=tally, global_round=1
        )
        return states

    states = settle(states, 0, True, "O2")
    states = settle(states, 1, False, 50.0)
    # 无原条款且未通过 → 新提案不纳入最终协议（final_value = None）。
    states = settle(states, 2, False, "O1")
    # 通过但冻结文本为空（无原条款又无人提案）→ 同样不纳入。
    states = settle(states, 3, True, "")
    assert clause_flow.all_locked(states) is True

    protocol = clause_flow.final_protocol(states, scenario)
    assert protocol["clauses"] == {
        "通过项": {"option": "O2", "note": "本次表决通过，采用新文本"},
        "维持项": {"option": 0, "note": "本次表决未通过，维持原条款"},
    }
    assert protocol["summary"] == {
        "modified": 1,
        "maintained": 1,
        "rejected": 2,
        "total": 4,
        "settled": 4,
        "complete": True,
    }
    assert [row["result"] for row in protocol["rows"]] == [
        "modified",
        "maintained",
        "rejected",
        "rejected",
    ]
    # 未结算的条款不进总结：谈判中不能先显示一半的「维持现状」。
    pending_state = clause_flow.initialize(scenario)[0]
    partial = clause_flow.protocol_summary(states[:2] + [pending_state])
    assert partial["settled"] == 2 and partial["total"] == 3
    assert partial["complete"] is False
    assert clause_flow.protocol_summary(states[:1])["modified"] == 1


def test_last_clause_settles_into_final_review_with_final_protocol():
    """最后一条结算 → 最终确认：最终协议读条款 final_value，旧签署作废。"""
    state = create_case()
    sid = state["session_id"]
    # 谈判期先签一次「当前文本」：它属于旧文本，进最终确认时必须被清掉。
    early = sign_party(sid, "cn", True, client_id="w5-early-sign")
    assert early.status_code == 200, early.text
    assert early.json()["signatures"] == {"cn": 0}

    final = drive_to_final_review(sid, prefix="w5-final")
    group = final["clause"]
    assert group["clause_phase"] == "final_review"
    assert final["status"] == "active" and final["ending_id"] is None
    # 三计数与条款逐项对上。
    assert group["summary"] == {
        "modified": len(group["states"]),
        "maintained": 0,
        "rejected": 0,
        "total": len(group["states"]),
        "settled": len(group["states"]),
        "complete": True,
    }
    # 最终协议只读条款：每个条款的最终值都等于它自己的 final_value。
    rec = api.SESSIONS[sid]
    agreement = rec.engine.state.agreement
    assert agreement is not None and agreement.kind == "agreement"
    for clause in group["states"]:
        assert agreement.clauses[clause["name"]]["option"] == clause["final_value"]
    # 旧文本上的签署不带进最终协议；签署门从「全员待表态」开始。
    assert final["signatures"] == {}
    assert rec.signatures == {}
    assert group["signing"] == {
        "signed": [],
        "declined": [],
        "pending": list(SIX),
        "complete": False,
        "ready": True,
    }
    # 最终确认阶段只剩签署门：行动与投票都被拒。
    body = _statement("w5-after-final")
    body["base_version"] = final["version"]
    rejected = client.post(f"/session/{sid}/action", json=body)
    assert rejected.status_code == 409
    assert rejected.json()["engine_error"] == "CLAUSE_FROZEN"
    assert "签署" in rejected.json()["detail"]
    assert cast_ballot_vote(sid, "cn", "yes").status_code == 409


def test_final_protocol_follows_clause_results_not_the_offer_plan():
    """未通过的条款即使报价账本里还留着新方案，最终协议也必须写现状。"""
    state = create_case()
    sid = state["session_id"]
    # 每条款 3 赞成 / 3 反对 → 全部未通过、全部维持现状。
    votes = {party: ("yes" if index < 3 else "no") for index, party in enumerate(SIX)}
    final = drive_to_final_review(sid, values=votes, prefix="w5-maintain")
    rec = api.SESSIONS[sid]
    plan = api.engine_effective_plan(rec.engine.state, rec.engine.scenario)
    agreement = rec.engine.state.agreement.clauses
    for clause in final["clause"]["states"]:
        assert clause["status"] == "not_passed" and clause["locked"] is True
        assert clause["final_value"] == clause["baseline_value"]
        assert agreement[clause["name"]]["option"] == clause["baseline_value"]
        # 报价账本里仍是新方案：两者必须不同，否则这个用例证明不了「读条款」。
        if clause["draft_value"] != clause["baseline_value"]:
            assert plan[clause["name"]]["option"] == clause["draft_value"]
    assert final["clause"]["summary"] == {
        "modified": 0,
        "maintained": len(final["clause"]["states"]),
        "rejected": 0,
        "total": len(final["clause"]["states"]),
        "settled": len(final["clause"]["states"]),
        "complete": True,
    }


def test_signing_promotes_phase_and_all_seats_sign_into_full_agreement():
    """首次表态把阶段推到 signing；六席全签 → 完整协议（E03）。"""
    state = create_case()
    sid = state["session_id"]
    drive_to_final_review(sid, prefix="w5-all-sign")

    first = sign_party(sid, "cn", True, client_id="w5-sign-first")
    assert first.status_code == 200, first.text
    body = first.json()
    assert body["clause"]["clause_phase"] == "signing"
    assert body["clause"]["signing"]["signed"] == ["cn"]
    assert body["clause"]["signing"]["pending"] == SIX[1:]
    assert body["status"] == "active" and body["ending_id"] is None
    assert api.SESSIONS[sid].clause_phase == "signing"

    # 重复签署幂等：不报错、不重复记账。
    again = sign_party(sid, "cn", True, client_id="w5-sign-first-again")
    assert again.status_code == 200
    assert again.json()["clause"]["signing"]["signed"] == ["cn"]

    last = sign_all(sid, prefix="w5-all-sign")
    assert last["clause"]["signing"]["complete"] is True
    assert last["signatures"] == {party: last["signatures"][party] for party in SIX}
    rec = api.SESSIONS[sid]
    assert last["status"] == "ended"
    assert rec.engine.state.terminal["type"] == "FULL_AGREEMENT"
    assert last["ending_id"] == "E03"
    assert last["clause"]["clause_phase"] == "terminal"
    # 结局读的是条款组合：五项全部通过 → 修改 5 项。
    assert last["clause"]["summary"]["modified"] == len(last["clause"]["states"])


def test_partial_signature_yields_coalition_ending_without_rolling_back():
    """四签两拒签 → 部分协议（联合协议）：已锁定条款一项都不回滚。"""
    state = create_case()
    sid = state["session_id"]
    final = drive_to_final_review(sid, prefix="w5-coalition")
    locked_before = [copy.deepcopy(clause) for clause in final["clause"]["states"]]

    last = sign_all(sid, {"jp": False, "ru": False}, prefix="w5-coalition")
    rec = api.SESSIONS[sid]
    assert last["clause"]["signing"]["declined"] == ["jp", "ru"]
    assert last["clause"]["signing"]["signed"] == ["cn", "us", "kp", "kr"]
    assert last["status"] == "ended"
    assert rec.engine.state.terminal["type"] == "PARTIAL_AGREEMENT"
    assert last["ending_id"] == "COALITION_AGREEMENT"
    # 拒签只是让结局按「部分签署」算，条款结果一字不动（PRD §13.3.3）。
    assert [clause["final_value"] for clause in last["clause"]["states"]] == [
        clause["final_value"] for clause in locked_before
    ]
    assert all(clause["locked"] for clause in last["clause"]["states"])
    # 拒签的席位不会出现在有效签署里（引擎按「签署版本 == 当前版本」判定）。
    assert set(rec.engine.state.signatures) == {"cn", "us", "kp", "kr"}


def test_all_clauses_failed_maps_to_all_maintained_ending():
    """五项全部未通过 + 全员签署 → 维持现状（E08），不是全局僵局。"""
    state = create_case()
    sid = state["session_id"]
    votes = {party: ("yes" if index < 3 else "no") for index, party in enumerate(SIX)}
    drive_to_final_review(sid, values=votes, prefix="w5-all-maintained")
    last = sign_all(sid, prefix="w5-all-maintained")
    rec = api.SESSIONS[sid]
    assert last["status"] == "ended"
    assert rec.engine.state.terminal["type"] == "FULL_AGREEMENT"
    assert "clauses_all_maintained" in rec.engine.state.flags
    assert "clauses_partially_passed" not in rec.engine.state.flags
    assert last["ending_id"] == "E08"
    assert last["clause"]["summary"]["modified"] == 0
    # 全部维持现状仍是一份可签的协议：六席都签了，并没有因此判僵局。
    assert last["clause"]["signing"]["complete"] is True


def test_partially_passed_clauses_map_to_partial_clause_ending():
    """部分条款通过、其余维持现状 + 全员签署 → E09（PRD §13.3.7 的另一半）。"""
    state = create_case()
    sid = state["session_id"]
    total = len(api.SESSIONS[sid].clauses)
    fail_votes = {party: ("yes" if index < 3 else "no") for index, party in enumerate(SIX)}
    last = None
    for clause_no in range(total):
        drive_clause_to_ballot(sid, "cn", clause_no)
        # 偶数序号通过、奇数序号未通过 → 既有「修改」也有「维持现状」。
        values = {} if clause_no % 2 == 0 else fail_votes
        last = vote_all(sid, values, prefix=f"w5-mixed-{clause_no}")
    summary = last["clause"]["summary"]
    assert summary["modified"] >= 1 and summary["maintained"] >= 1
    assert summary["modified"] + summary["maintained"] == total

    signed = sign_all(sid, prefix="w5-mixed")
    rec = api.SESSIONS[sid]
    assert signed["status"] == "ended"
    assert "clauses_partially_passed" in rec.engine.state.flags
    assert "clauses_all_maintained" not in rec.engine.state.flags
    assert signed["ending_id"] == "E09"
    # 通过条款写新文本、未通过条款写现状：协议文本必须逐条对上 final_value。
    agreement = rec.engine.state.agreement.clauses
    for clause in signed["clause"]["states"]:
        assert agreement[clause["name"]]["option"] == clause["final_value"]


def test_signing_state_survives_restore():
    """签署到一半刷新：阶段、已签席位、三计数、最终协议都不能丢。"""
    state = create_case()
    sid = state["session_id"]
    drive_to_final_review(sid, prefix="w5-restore")
    partial = sign_all(sid, stop_after=2, prefix="w5-restore")
    assert partial["clause"]["clause_phase"] == "signing"

    agreement_before = copy.deepcopy(api.SESSIONS[sid].engine.state.agreement.clauses)
    api.SESSIONS.clear()
    restored = state_of(sid)
    assert restored["clause"]["clause_phase"] == "signing"
    assert restored["clause"]["signing"]["signed"] == ["cn", "us"]
    assert restored["clause"]["signing"]["pending"] == SIX[2:]
    assert restored["clause"]["summary"]["complete"] is True
    assert api.SESSIONS[sid].engine.state.agreement.clauses == agreement_before
    assert api.SESSIONS[sid].sign_refusals == {}

    # 恢复后继续签完，结局仍然正确。
    last = sign_all(sid, prefix="w5-restore-after")
    assert last["status"] == "ended" and last["ending_id"] == "E03"


def test_signing_cannot_be_flipped_once_decided():
    """签过就不能改拒签，拒签过也不能补签；没签的席位可以继续签。"""
    state = create_case()
    sid = state["session_id"]
    drive_to_final_review(sid, prefix="w5-flip")

    assert sign_party(sid, "cn", True).status_code == 200
    flipped = sign_party(sid, "cn", False)
    assert flipped.status_code == 409
    assert flipped.json()["engine_error"] == "SIGN_ALREADY_DECIDED"

    assert sign_party(sid, "us", False).status_code == 200
    rec = api.SESSIONS[sid]
    assert rec.sign_refusals == {"us": int(rec.engine.state.current_version)}
    retry = sign_party(sid, "us", True)
    assert retry.status_code == 409
    assert retry.json()["engine_error"] == "SIGN_ALREADY_DECIDED"
    # 重复拒签幂等。
    assert sign_party(sid, "us", False).status_code == 200

    last = sign_all(sid, {"cn": True, "us": False}, prefix="w5-flip")
    assert last["status"] == "ended"
    assert last["ending_id"] == "COALITION_AGREEMENT"


def test_auto_step_votes_for_ai_seats_and_then_waits_for_the_player():
    """表决期的 /auto_step：AI 席位一次投完；只剩玩家时返回 CLAUSE_VOTE_PENDING。"""
    state = create_case()
    sid = state["session_id"]
    frozen = drive_clause_to_ballot(sid)
    ballot_id = frozen["clause"]["states"][0]["ballot_id"]

    stepped = client.post(f"/session/{sid}/auto_step")
    assert stepped.status_code == 200, stepped.text
    body = stepped.json()
    assert body["clause"]["clause_phase"] == "voting"
    assert body["vote_tally"]["cast"] == len(SIX) - 1
    assert "cn" not in body["votes"]  # 玩家席位不被代投

    waiting = client.post(f"/session/{sid}/auto_step")
    assert waiting.status_code == 409
    assert waiting.json()["engine_error"] == "CLAUSE_VOTE_PENDING"
    assert waiting.json()["ballot_id"] == ballot_id

    # 玩家投下最后一票 → 结算并推进下一条款。
    last = cast_ballot_vote(sid, "cn", "yes", ballot_id=ballot_id, client_id="w5-last")
    assert last.status_code == 200, last.text
    settled = last.json()
    assert settled["clause"]["states"][0]["locked"] is True
    assert settled["clause"]["current_clause_index"] == 1


def test_auto_step_signs_for_ai_seats_and_waits_for_the_player():
    """签署期的 /auto_step：AI 席位一次签完；只剩玩家时返回 SIGNING_PENDING。"""
    state = create_case()
    sid = state["session_id"]
    drive_to_final_review(sid, prefix="w5-auto-sign")

    stepped = client.post(f"/session/{sid}/auto_step")
    assert stepped.status_code == 200, stepped.text
    body = stepped.json()
    assert body["clause"]["clause_phase"] == "signing"
    assert body["clause"]["signing"]["pending"] == ["cn"]
    assert body["status"] == "active"

    waiting = client.post(f"/session/{sid}/auto_step")
    assert waiting.status_code == 409
    assert waiting.json()["engine_error"] == "SIGNING_PENDING"

    last = sign_party(sid, "cn", True, client_id="w5-auto-sign-cn").json()
    assert last["status"] == "ended" and last["ending_id"] == "E03"


def test_debrief_reports_the_final_clause_summary():
    """复盘的最终总结与 /state 同源：三计数 + 逐条款归属（PRD §13.3.5）。"""
    state = create_case()
    sid = state["session_id"]
    final = drive_to_final_review(sid, prefix="w5-debrief")
    sign_all(sid, prefix="w5-debrief")
    debrief = client.post(f"/session/{sid}/debrief")
    assert debrief.status_code == 200, debrief.text
    body = debrief.json()["debrief"]
    assert body["clause_summary"] == final["clause"]["summary"]
    rows = body["clause_protocol"]
    assert [row["clause_id"] for row in rows] == [
        clause["clause_id"] for clause in final["clause"]["states"]
    ]
    assert all(row["result"] == "modified" for row in rows)

"""阶段八 / 九（W7–W9 / W11）：结构化交易单账本、额度、目标关闭、超时与结算写入。

对应《暗线_阶段划分_1211.md》W7 / W8 / W9 / W11 与《暗线_PRD_1211.md》
§3.1 / §3.3 / §3.4 / §4.1 / §4.4 / §7.1 / §8 / §9.4。

W7（账本与迁移，`side_talks` 从「一段自由文本」变成有状态机的交易单）：

- 4 个动作都能改变状态，且迁移只认 W1 契约的 ``SLIP_TRANSITIONS``；
- 重复 ``client_action_id`` 不产生第二条记录；
- 字段形状与 ``darkline_contract.SLIP_KEYS`` 一一对应，参与者之外看不到正文。

W8（额度与目标校验）：

- 四条发起额度（每人每全局轮 1 次 / 同对 1 条未完成 / 同对同条款 1 条未结 / 每局 24 条）
  各自可触发，统一报 ``SIDE_TALK_LIMIT`` + 错误体 ``limit``；
- 目标条款已冻结 / 已表决 / 已锁定时，**发起与接受**两处都被拒（``SLIP_TARGET_CLOSED``）。

W9（超时与谈崩，全部挂在事件上、不读墙钟）：

- 密使卡片在目标条款 ``ballot_open`` 时仍未回应 → ``rejected(timeout)``；
- 3 手谈崩：``hands`` 用满且跨过一个全局轮边界仍未接受 / 拒绝 → ``expired``；
- 终局兜底：会话进入 ``terminal`` 时仍未回应 → 同样 ``rejected(timeout)``；
- 三条出口都不扣信任、不记违约；``accepted`` 交易不因任何超时失效；
- ``fork`` 后两支账本互不影响（深拷贝，不回退）。

W11（结算写入，四写路径）：一手结束时 ``settlements`` / ``relationships`` /
``relationship_changes`` 与响应里的投影是同一份，并且能落库、刷新后不退回「还在谈」。

刻意不测（后续各条的验收对象）：

- 兑现 / 违约 / 解除的判定（W10）与 ``settlements`` / 信任 / AI 应答的落账口径（W11）
  → ``test_darkline_settle.py``（纯函数、不依赖 HTTP）；
- ``side_talk_links``、精度隔离、复盘块 → **W12–W13**；界面与 e2e → **W14–W15**。
"""

from __future__ import annotations

import copy
import itertools

import pytest
from fastapi.testclient import TestClient

import api
import clause_flow
import darkline_contract as dc
import offline_opponent

client = TestClient(api.app, raise_server_exceptions=False)
SIX = ["cn", "us", "kp", "kr", "jp", "ru"]
#: 票类义务：只承诺「投赞成」，不承诺条款通过（契约层已钉死 stance 只有 yes）。
VOTE_TERM = {"kind": "vote", "clause": "I1", "option": "O2", "stance": "yes"}
#: 提案类义务：六方的 I3（能源援助）是数值条款，选项按数值规范化成字符串。
PROPOSE_TERM = {"kind": "propose", "clause": "I3", "option": "40"}
#: 不作为类义务。
INACTION_TERM = {"kind": "inaction", "clause": "I4", "option": "O1"}


@pytest.fixture(autouse=True)
def clean_env(monkeypatch, tmp_path):
    monkeypatch.setenv("NEG_OFFLINE", "1")
    monkeypatch.delenv("DEEPSEEK_API_KEY", raising=False)
    monkeypatch.setenv("NEG_SESSION_STORE_DIR", str(tmp_path))
    # 事件卡会随机改指数，进而让离线 AI 的报价漂移；本条只测账本，固定关掉。
    monkeypatch.setenv("NEG_EVENT_PROB", "0")
    api.SESSIONS.clear()
    api.FORK_LEDGER.clear()
    yield
    api.SESSIONS.clear()
    api.FORK_LEDGER.clear()


# ---------------------------------------------------------------------------
# 夹具与短手
# ---------------------------------------------------------------------------
def create_case(case_id: str = "sixparty-2005", player: str = "cn", mode: str = "join") -> dict:
    response = client.post("/session", json={
        "case_id": case_id,
        "player_seat": player,
        "mode": mode,
        "ai_mode": "offline",
    })
    assert response.status_code == 200, response.text
    return response.json()


def terms(proposer_owes=None, counterparty_owes=None) -> dict:
    return {
        "proposer_owes": proposer_owes or VOTE_TERM,
        "counterparty_owes": counterparty_owes or PROPOSE_TERM,
    }


def talk(session_id: str, body: dict, viewer: str = "") -> object:
    suffix = f"?viewer={viewer}" if viewer else ""
    return client.post(f"/session/{session_id}/side_talk{suffix}", json=body)


def only_slip(session_id: str, viewer: str = "") -> dict:
    suffix = f"?viewer={viewer}" if viewer else ""
    state = client.get(f"/session/{session_id}/state{suffix}").json()
    assert len(state["side_talks"]) == 1, state["side_talks"]
    return state["side_talks"][0]


def propose_one(session_id: str, target: str = "kp") -> dict:
    response = talk(session_id, {"action": "propose", "target": target, "terms": terms()})
    assert response.status_code == 200, response.text
    return only_slip(session_id)


# ---------------------------------------------------------------------------
# 发起：字段形状
# ---------------------------------------------------------------------------
def test_propose_creates_a_slip_with_the_contracted_shape():
    """§7.1 的每一个字段都要在，且能过 W1 契约的 ``validate_slip``。"""
    state = create_case()
    sid = state["session_id"]
    slip = propose_one(sid)

    # 存储层字段集固定：SLIP_KEYS + expires_on + reject_reason（显式 null）。
    stored = api.SESSIONS[sid].side_talks[0]
    assert set(stored) == set(dc.SLIP_KEYS) | {"expires_on", "reject_reason"}
    assert dc.validate_slip(stored) == stored

    assert slip["id"] == "st-0001"
    # 投影层多一个派生的 participants（存储层不重复保存「谁能看到」）。
    assert slip["participants"] == ["cn", "kp"]
    assert slip["proposer"] == "cn" and slip["counterparty"] == "kp"
    assert slip["initiated_by"] == "player"
    assert slip["global_round_created"] == state["global_round"] == 1
    assert slip["clause_created"] == state["clause"]["states"][0]["clause_id"] == "I1"
    assert slip["status"] == "pending"
    assert slip["hands"] == 1
    assert slip["turn"] == "counterparty"
    assert slip["obligation_results"] == {"proposer": "pending", "counterparty": "pending"}
    assert slip["settlements"] == []
    assert slip["reject_reason"] is None
    # 结算锚点：两条义务里最早会冻结的那条条款（语义归 W9，形状本期钉死）。
    assert slip["expires_on"] == {"event": "ballot_open", "clause": "I1"}
    # 提案记进 history，且带当时的双向义务。
    assert len(slip["history"]) == 1
    entry = slip["history"][0]
    assert (entry["actor"], entry["action"], entry["global_round"]) == ("cn", "propose", 1)
    assert entry["terms"]["proposer_owes"]["stance"] == "yes"
    # 数值条款的选项按数值规范化：契约的 option 是字符串，引擎报价账本里是数字。
    assert slip["terms"]["counterparty_owes"]["option"] == "40"


def test_numeric_clause_option_is_normalized_to_the_contract_string():
    """契约的 ``option`` 是字符串，引擎报价账本里数值条款存的是数字——规范化只有一份。"""
    state = create_case()
    sid = state["session_id"]
    scenario = api.SESSIONS[sid].engine.scenario
    for raw, expected in ((40, "40"), ("40", "40"), (40.0, "40"), (55.5, "55.5")):
        checked = api.side_talk_terms(
            terms(counterparty_owes={"kind": "propose", "clause": "I3", "option": raw}),
            scenario,
        )
        assert checked["counterparty_owes"]["option"] == expected
    for bad in ("四成", True, None, float("inf")):
        with pytest.raises(api.ApiError) as excinfo:
            api.side_talk_terms(
                terms(counterparty_owes={"kind": "propose", "clause": "I3", "option": bad}),
                scenario,
            )
        assert excinfo.value.error == "INVALID_TERMS"


def test_ai_seat_initiated_slip_is_marked_ai():
    """``initiated_by`` 是发起那一刻的事实，密使卡片与 AI 软上限都读它。"""
    state = create_case()
    sid = state["session_id"]
    response = talk(sid, {"action": "propose", "target": "cn", "terms": terms()}, viewer="kp")
    assert response.status_code == 200, response.text
    # 响应按发起方视角投影：kp 是参与者，看得见自己刚递出去的单。
    assert [item["id"] for item in response.json()["side_talks"]] == ["st-0001"]
    stored = api.SESSIONS[sid].side_talks[0]
    assert stored["initiated_by"] == "ai"
    assert stored["proposer"] == "kp" and stored["counterparty"] == "cn"


def test_slip_is_visible_to_both_participants_and_nobody_else():
    create = create_case()
    sid = create["session_id"]
    slip = propose_one(sid)

    def seen(party: str) -> list[dict]:
        return client.get(f"/session/{sid}/state?viewer={party}").json()["side_talks"]

    assert [item["id"] for item in seen("cn")] == [slip["id"]]
    assert [item["id"] for item in seen("kp")] == [slip["id"]]
    for other in ("us", "kr", "jp", "ru"):
        assert seen(other) == [], other
    # 公开行动账本零痕迹：交易单不是行动，也不进 public_events。
    engine = api.SESSIONS[sid].engine
    assert not [event for event in engine.state.public_events if "st-0001" in str(event)]


# ---------------------------------------------------------------------------
# 还价：手数、轮次与朝向
# ---------------------------------------------------------------------------
def test_counter_moves_turn_and_counts_hands():
    state = create_case()
    sid = state["session_id"]
    slip = propose_one(sid)

    first = dict(slip["terms"])
    first["counterparty_owes"] = {"kind": "propose", "clause": "I3", "option": "60"}
    response = talk(sid, {"action": "counter", "slip_id": slip["id"], "terms": first}, viewer="kp")
    assert response.status_code == 200, response.text
    countered = only_slip(sid)
    assert countered["status"] == "countered"
    assert countered["hands"] == 2
    assert countered["turn"] == "proposer"  # 轮到最初发起的一方
    assert countered["terms"]["counterparty_owes"]["option"] == "60"
    assert [entry["action"] for entry in countered["history"]] == ["propose", "counter"]
    assert countered["history"][-1]["actor"] == "kp"

    second = dict(countered["terms"])
    second["proposer_owes"] = {"kind": "vote", "clause": "I1", "option": "O3", "stance": "yes"}
    response = talk(sid, {"action": "counter", "slip_id": slip["id"], "terms": second})
    assert response.status_code == 200, response.text
    third = only_slip(sid)
    assert third["hands"] == 3 == dc.MAX_HANDS
    assert third["turn"] == "counterparty"
    assert third["status"] == "countered"
    # 朝向不换：proposer 永远是 cn，还价不会让「谁欠谁」颠倒。
    assert (third["proposer"], third["counterparty"]) == ("cn", "kp")

    # 第 4 次还价（第 3 手之后只能接受 / 拒绝）
    fourth = dict(third["terms"])
    fourth["counterparty_owes"] = {"kind": "propose", "clause": "I3", "option": "80"}
    response = talk(sid, {"action": "counter", "slip_id": slip["id"], "terms": fourth}, viewer="kp")
    assert response.status_code == 409
    assert response.json()["error"] == "SLIP_HANDS_EXCEEDED"
    assert only_slip(sid)["hands"] == 3  # 被拒的还价不落账

    # 用满 3 手后仍然可以接受；第 3 手是 cn 还的，所以轮到 kp 表态。
    response = talk(sid, {"action": "accept", "slip_id": slip["id"]}, viewer="kp")
    assert response.status_code == 200, response.text
    assert only_slip(sid)["status"] == "accepted"


def test_counter_cannot_switch_currency():
    """PRD §3.3：还价只能改目标条款 / 选项，换币种等于新开一张单。"""
    state = create_case()
    sid = state["session_id"]
    slip = propose_one(sid)
    switched = terms(
        proposer_owes={"kind": "propose", "clause": "I1", "option": "O2"},
        counterparty_owes={"kind": "propose", "clause": "I3", "option": "60"},
    )
    response = talk(sid, {"action": "counter", "slip_id": slip["id"], "terms": switched}, viewer="kp")
    assert response.status_code == 400
    assert response.json()["error"] == "INVALID_TERMS"
    assert "不能换币种" in response.json()["detail"]
    assert only_slip(sid)["hands"] == 1


def test_counter_must_carry_new_terms():
    state = create_case()
    sid = state["session_id"]
    slip = propose_one(sid)
    response = talk(sid, {"action": "counter", "slip_id": slip["id"]}, viewer="kp")
    assert response.status_code == 400
    assert response.json()["error"] == "INVALID_TERMS"


# ---------------------------------------------------------------------------
# 接受 / 拒绝：终态不可复活
# ---------------------------------------------------------------------------
def test_accept_is_terminal_and_cannot_be_revived():
    state = create_case()
    sid = state["session_id"]
    slip = propose_one(sid)

    response = talk(sid, {"action": "accept", "slip_id": slip["id"]}, viewer="kp")
    assert response.status_code == 200, response.text
    accepted = only_slip(sid)
    assert accepted["status"] == "accepted"
    # 接受不等于结算：两项义务都还是 pending，兑现 / 违约归 W10。
    assert accepted["obligation_results"] == {"proposer": "pending", "counterparty": "pending"}
    assert accepted["settlements"] == []
    # 接受也不改签署：条款通过 ≠ 整份协议签署，交易单更不是。
    assert accepted["reject_reason"] is None

    for body in (
        {"action": "accept", "slip_id": slip["id"]},
        {"action": "counter", "slip_id": slip["id"], "terms": terms()},
        {"action": "reject", "slip_id": slip["id"]},
    ):
        viewer = "" if body["action"] == "accept" else "kp"
        response = talk(sid, body, viewer=viewer)
        assert response.status_code == 409, (body, response.text)
        assert response.json()["error"] == "SLIP_CLOSED"
    assert only_slip(sid)["status"] == "accepted"


def test_reject_records_the_reason_and_is_terminal():
    state = create_case()
    sid = state["session_id"]
    slip = propose_one(sid)
    response = talk(sid, {"action": "reject", "slip_id": slip["id"]}, viewer="kp")
    assert response.status_code == 200, response.text
    rejected = only_slip(sid)
    assert rejected["status"] == "rejected"
    assert rejected["reject_reason"] == "declined"
    assert rejected["hands"] == 1  # 拒绝不消耗手数
    assert rejected["history"][-1]["action"] == "reject"

    for action, viewer in (("accept", None), ("counter", "kp"), ("reject", "kp")):
        body = {"action": action, "slip_id": slip["id"]}
        if action == "counter":
            body["terms"] = terms()
        response = talk(sid, body, viewer=viewer or "")
        assert response.status_code == 409, (action, response.text)
        assert response.json()["error"] == "SLIP_CLOSED"
    assert only_slip(sid)["reject_reason"] == "declined"


def test_accept_and_reject_cannot_carry_new_terms():
    state = create_case()
    sid = state["session_id"]
    slip = propose_one(sid)
    for action in ("accept", "reject"):
        response = talk(
            sid,
            {"action": action, "slip_id": slip["id"], "terms": terms()},
            viewer="kp",
        )
        assert response.status_code == 400, response.text
        assert response.json()["error"] == "INVALID_TERMS"
    assert only_slip(sid)["status"] == "pending"


# ---------------------------------------------------------------------------
# 轮次与席位
# ---------------------------------------------------------------------------
def test_only_the_seat_on_turn_may_answer():
    state = create_case()
    sid = state["session_id"]
    slip = propose_one(sid)

    # 自己发起的单不能自己接受
    response = talk(sid, {"action": "accept", "slip_id": slip["id"]})
    assert response.status_code == 409
    assert response.json()["error"] == "SLIP_NOT_YOUR_TURN"

    response = talk(sid, {"action": "counter", "slip_id": slip["id"], "terms": terms()}, viewer="kp")
    assert response.status_code == 200, response.text
    # 还价之后轮到 cn；kp 不能接着自己答自己的还价
    response = talk(sid, {"action": "accept", "slip_id": slip["id"]}, viewer="kp")
    assert response.status_code == 409
    assert response.json()["error"] == "SLIP_NOT_YOUR_TURN"
    assert only_slip(sid)["status"] == "countered"


def test_a_seat_outside_the_slip_cannot_answer():
    state = create_case()
    sid = state["session_id"]
    slip = propose_one(sid)
    for body in (
        {"action": "accept", "slip_id": slip["id"]},
        {"action": "reject", "slip_id": slip["id"]},
        {"action": "counter", "slip_id": slip["id"], "terms": terms()},
    ):
        response = talk(sid, body, viewer="us")
        assert response.status_code == 400, (body, response.text)
        assert response.json()["error"] == "INVALID_PARTY"
    assert only_slip(sid)["status"] == "pending"


def test_unknown_slip_is_404():
    state = create_case()
    sid = state["session_id"]
    response = talk(sid, {"action": "accept", "slip_id": "st-9999"}, viewer="kp")
    assert response.status_code == 404
    assert response.json()["error"] == "SLIP_NOT_FOUND"
    response = talk(sid, {"action": "accept"}, viewer="kp")
    assert response.status_code == 400
    assert response.json()["error"] == "INVALID_REQUEST"


def test_propose_target_must_be_another_seat_in_this_session():
    state = create_case()
    sid = state["session_id"]
    for target in ("cn", "de", "", None):
        response = talk(sid, {"action": "propose", "target": target, "terms": terms()})
        assert response.status_code == 400, (target, response.text)
        assert response.json()["error"] == "INVALID_PARTY"
    response = talk(sid, {"action": "propose", "target": "kp", "terms": terms(), "slip_id": "st-1"})
    assert response.status_code == 400
    assert response.json()["error"] == "INVALID_REQUEST"
    assert api.SESSIONS[sid].side_talks == []


# ---------------------------------------------------------------------------
# 目标合法性（币种 / 条款 / 选项）
# ---------------------------------------------------------------------------
@pytest.mark.parametrize(
    "bad",
    [
        {"kind": "intel", "clause": "I1", "option": "O2"},                      # 情报类不可判定
        {"kind": "propose", "clause": "I9", "option": "O1"},                    # 条款不在本局
        {"kind": "propose", "clause": "I1", "option": "O9"},                    # 选项不在该条款
        {"kind": "vote", "clause": "I1", "option": "O2", "stance": "no"},       # 票类只能承诺 yes
        {"kind": "propose", "clause": "I1", "option": "O2", "amount": 3},       # 多余字段
    ],
)
def test_illegal_terms_are_rejected(bad):
    state = create_case()
    sid = state["session_id"]
    response = talk(sid, {
        "action": "propose",
        "target": "kp",
        "terms": terms(counterparty_owes=bad),
    })
    assert response.status_code == 400, response.text
    assert response.json()["error"] == "INVALID_TERMS"
    assert api.SESSIONS[sid].side_talks == []


def test_free_text_commitment_is_rejected_with_a_readable_reason():
    state = create_case()
    sid = state["session_id"]
    response = talk(sid, {
        "action": "propose",
        "target": "kp",
        "terms": {"proposer_owes": "我方保证支持 I1 通过", "counterparty_owes": PROPOSE_TERM},
    })
    assert response.status_code == 400, response.text
    assert response.json()["error"] == "INVALID_TERMS"
    assert "不可判定" in response.json()["detail"]


def test_all_three_currencies_are_accepted():
    """三类币种都能建单。三张单分属三对席位：W8 的额度（同对 1 条、每人每轮 1 次）不在本条范围内。"""
    state = create_case()
    sid = state["session_id"]
    for index, (viewer, target, currency) in enumerate(
        (("", "kp", VOTE_TERM), ("us", "jp", PROPOSE_TERM), ("kr", "ru", INACTION_TERM))
    ):
        response = talk(sid, {
            "action": "propose",
            "target": target,
            "terms": terms(proposer_owes=currency),
        }, viewer=viewer)
        assert response.status_code == 200, (currency, response.text)
        stored = api.SESSIONS[sid].side_talks[-1]
        assert stored["terms"]["proposer_owes"]["kind"] == currency["kind"]
        assert stored["id"] == f"st-{index + 1:04d}"


# ---------------------------------------------------------------------------
# 开关：双边局与纯自动推演局
# ---------------------------------------------------------------------------
def test_bilateral_session_disables_side_talk():
    """双边局没有「旁人」：场下接触等于公开对话（D8）。"""
    response = client.post("/session", json={
        "case_id": "chip-2025",
        "player_seat": "cn",
        "mode": "join",
        "ai_mode": "offline",
    })
    assert response.status_code == 200, response.text
    sid = response.json()["session_id"]
    response = talk(sid, {"action": "propose", "target": "us", "terms": terms()})
    assert response.status_code == 400, response.text
    assert response.json()["error"] == "SIDE_TALK_DISABLED"
    assert api.SESSIONS[sid].side_talks == []


def test_auto_play_session_disables_side_talk():
    """纯自动推演局没有玩家，也就没有「场下」。"""
    state = create_case(mode="auto")
    sid = state["session_id"]
    assert api.SESSIONS[sid].play_mode == "auto"
    response = talk(sid, {"action": "propose", "target": "kp", "terms": terms()})
    assert response.status_code == 400, response.text
    assert response.json()["error"] == "SIDE_TALK_DISABLED"


# ---------------------------------------------------------------------------
# 幂等
# ---------------------------------------------------------------------------
def test_repeated_client_action_id_does_not_create_a_second_record():
    state = create_case()
    sid = state["session_id"]
    body = {"action": "propose", "target": "kp", "terms": terms(), "client_action_id": "talk-1"}
    first = talk(sid, body)
    assert first.status_code == 200, first.text
    second = talk(sid, body)
    assert second.status_code == 200, second.text
    assert second.json() == first.json()
    assert len(api.SESSIONS[sid].side_talks) == 1

    # 新意图号 = 新单；两张单是两笔独立交易。第二张换一对席位：W8 起
    # 「每人每全局轮 1 次」「同一对 1 条未完成」都会挡住同一席位在同一轮再发起。
    third = talk(sid, {"action": "propose", "target": "jp", "terms": terms()}, viewer="us")
    assert third.status_code == 200, third.text
    assert [item["id"] for item in api.SESSIONS[sid].side_talks] == ["st-0001", "st-0002"]


def test_repeated_counter_action_id_does_not_use_a_second_hand():
    state = create_case()
    sid = state["session_id"]
    slip = propose_one(sid)
    counter = dict(slip["terms"], counterparty_owes={"kind": "propose", "clause": "I3", "option": "60"})
    body = {"action": "counter", "slip_id": slip["id"], "terms": counter, "client_action_id": "c-1"}
    first = talk(sid, body, viewer="kp")
    assert first.status_code == 200, first.text
    second = talk(sid, body, viewer="kp")
    assert second.status_code == 200, second.text
    assert second.json() == first.json()
    assert only_slip(sid)["hands"] == 2


# ---------------------------------------------------------------------------
# 迁移表：唯一真值
# ---------------------------------------------------------------------------
def _slip_with_status(status: str) -> dict:
    """造一张指定状态的单；结束态补上「至少一方已结算」，否则契约本身会拒。"""
    slip = dc.new_slip(
        slip_id="st-9999",
        proposer="cn",
        counterparty="kp",
        proposer_owes=VOTE_TERM,
        counterparty_owes=PROPOSE_TERM,
        global_round=1,
    )
    slip["reject_reason"] = None
    if status == "settled":
        slip["obligation_results"] = {"proposer": "honored", "counterparty": "honored"}
    elif status == "partially_settled":
        slip["obligation_results"] = {"proposer": "honored", "counterparty": "pending"}
    return dc.validate_slip(dict(slip, status=status))


def test_transition_table_is_the_only_source_of_truth():
    """每个（状态 × 回应动作）组合的结果必须与 ``SLIP_TRANSITIONS`` 一致。"""
    state = create_case()
    sid = state["session_id"]
    scenario = api.SESSIONS[sid].engine.scenario
    targets = {"counter": "countered", "accept": "accepted", "reject": "rejected"}
    for status in dc.SLIP_STATUSES:
        for action, target in targets.items():
            slip = _slip_with_status(status)
            legal = dc.can_transition(status, target)
            if legal:
                updated = api.apply_side_talk_action(
                    slip,
                    action=action,
                    party="kp",
                    terms=terms() if action == "counter" else None,
                    global_round=2,
                    scenario=scenario,
                )
                assert updated["status"] == target, (status, action)
                assert slip["status"] == status, "纯函数不能改入参"
                assert updated["history"][-1]["action"] == action
                assert updated["history"][-1]["global_round"] == 2
            else:
                with pytest.raises(api.ApiError) as excinfo:
                    api.apply_side_talk_action(
                        slip,
                        action=action,
                        party="kp",
                        terms=terms() if action == "counter" else None,
                        global_round=2,
                        scenario=scenario,
                    )
                assert excinfo.value.status_code == 409, (status, action)


def test_propose_only_produces_pending_slips():
    """``propose`` 不参与迁移表：它永远造新单，永远不会把旧单改成别的状态。"""
    state = create_case()
    sid = state["session_id"]
    slip = propose_one(sid)
    assert slip["status"] == "pending"
    assert dc.can_transition("pending", "countered") and dc.can_transition("pending", "accepted")


# ---------------------------------------------------------------------------
# 存档 / 恢复
# ---------------------------------------------------------------------------
def test_slip_survives_persistence_and_restore():
    state = create_case()
    sid = state["session_id"]
    slip = propose_one(sid)
    response = talk(sid, {
        "action": "counter",
        "slip_id": slip["id"],
        "terms": dict(slip["terms"], counterparty_owes={"kind": "propose", "clause": "I3", "option": "60"}),
    }, viewer="kp")
    assert response.status_code == 200, response.text

    api.SESSIONS.clear()
    restored = client.get(f"/session/{sid}/state?viewer=kp")
    assert restored.status_code == 200, restored.text
    entry = restored.json()["side_talks"][0]
    assert entry["status"] == "countered"
    assert entry["hands"] == 2
    assert entry["participants"] == ["cn", "kp"]
    # 读回来的还是同一份契约形状（存档校验与写入校验同源，不再各写一套）。
    reloaded = api.SESSIONS[sid].side_talks[0]
    assert set(reloaded) == set(dc.SLIP_KEYS) | {"expires_on", "reject_reason"}
    assert dc.validate_slip(reloaded) == reloaded


# ---------------------------------------------------------------------------
# 阶段八（W8）：四条额度与目标关闭
# ---------------------------------------------------------------------------
#: 推进一手用的意图号：全局递增，避免同一测试里两段循环撞上幂等账本。
_STEP_SEQ = itertools.count(1)


def _statement() -> dict:
    """玩家席位只表态的一手：不改任何条款取值，因此只会走到第 5 轮上限冻结。"""
    return {
        "client_action_id": f"w8-{next(_STEP_SEQ)}",
        "action_type": "statement",
        "card_id": "public_commitment",
        "card_payload": {"text": "我方愿继续对表。"},
        "offer_patch": {},
        "conditions": [],
        "expected_effect": "",
        "public_message": "我方注意到各方表态，愿继续在现有框架下磋商。",
    }


def advance_one(sid: str, player: str = "cn") -> dict:
    """推进一手：轮到玩家席位就表态，其余席位走 /auto_step（与 W3 用例同口径）。"""
    state = client.get(f"/session/{sid}/state?viewer={player}").json()
    current = state["turn"]["current"]
    assert current is not None, state["clause"]
    if current == player:
        body = _statement()
        body["base_version"] = state["version"]
        response = client.post(f"/session/{sid}/action", json=body)
    else:
        response = client.post(f"/session/{sid}/auto_step")
    assert response.status_code == 200, response.text
    return response.json()


def advance_round(sid: str, player: str = "cn", max_steps: int = 40) -> dict:
    """推到下一个全局轮边界：发起额度按 ``global_round`` 计，切条款不清零。"""
    start = client.get(f"/session/{sid}/state?viewer={player}").json()["global_round"]
    for _ in range(max_steps):
        state = advance_one(sid, player)
        if state["global_round"] > start:
            return state
    raise AssertionError(f"{max_steps} 手内没有跨过全局轮边界")


def freeze_clause(sid: str, player: str = "cn", max_steps: int = 80) -> dict:
    """一路推到当前条款冻结开票（玩家只表态，不开价，因此不会提前收敛）。"""
    state = client.get(f"/session/{sid}/state?viewer={player}").json()
    for _ in range(max_steps):
        if state["clause"]["clause_phase"] != "negotiating":
            return state
        state = advance_one(sid, player)
    raise AssertionError(f"{max_steps} 手内没有走到冻结：{state['clause']}")


def settle_clause(sid: str, value: str = "yes") -> dict:
    """六席各投一票把当前表决投完（结算即锁定），返回结算后的 ``/state``。"""
    state = client.get(f"/session/{sid}/state").json()
    index = state["clause"]["current_clause_index"]
    ballot_id = state["clause"]["states"][index]["ballot_id"]
    assert ballot_id, state["clause"]["states"][index]
    response = None
    for party in SIX:
        response = client.post(
            f"/session/{sid}/vote?viewer={party}",
            json={
                "party_id": party,
                "vote": value,
                "ballot_id": ballot_id,
                "client_action_id": f"w8-vote-{next(_STEP_SEQ)}",
            },
        )
        assert response.status_code == 200, (party, response.text)
    return response.json()


def test_one_proposal_per_seat_per_global_round():
    """额度 1：每人每全局轮只能发起 1 次；跨轮重置，幂等重放不算第二次。"""
    state = create_case()
    sid = state["session_id"]
    body = {"action": "propose", "target": "kp", "terms": terms(), "client_action_id": "w8-quota"}
    assert talk(sid, body).status_code == 200
    # 幂等重放读的是首次响应，不会因为额度已用满而变成拒绝。
    replay = talk(sid, body)
    assert replay.status_code == 200, replay.text
    assert len(api.SESSIONS[sid].side_talks) == 1

    response = talk(sid, {"action": "propose", "target": "us", "terms": terms()})
    assert response.status_code == 409, response.text
    error = response.json()
    assert error["error"] == "SIDE_TALK_LIMIT"
    assert error["limit"] == "seat_round"
    assert "全局第 1 轮" in error["detail"]
    assert len(api.SESSIONS[sid].side_talks) == 1  # 被拒的发起不落账

    # 跨过全局轮边界就重置（读 global_round，不读 clause_round）。
    advanced = advance_round(sid)
    assert advanced["global_round"] == 2
    response = talk(sid, {"action": "propose", "target": "us", "terms": terms()})
    assert response.status_code == 200, response.text
    assert [item["id"] for item in api.SESSIONS[sid].side_talks] == ["st-0001", "st-0002"]


def test_pair_can_only_have_one_open_negotiation():
    """额度 2：同一对席位的未完成还价谈判 1 条——反向发起、换条款都躲不开。"""
    state = create_case()
    sid = state["session_id"]
    first = propose_one(sid)  # cn → kp，I1 / I3
    other = terms(
        proposer_owes={"kind": "propose", "clause": "I2", "option": "O1"},
        counterparty_owes={"kind": "inaction", "clause": "I5", "option": "O1"},
    )
    response = talk(sid, {"action": "propose", "target": "cn", "terms": other}, viewer="kp")
    assert response.status_code == 409, response.text
    error = response.json()
    assert error["error"] == "SIDE_TALK_LIMIT"
    assert error["limit"] == "pair_open"
    assert first["id"] in error["detail"]
    assert len(api.SESSIONS[sid].side_talks) == 1


def test_pair_cannot_open_a_second_deal_on_the_same_clause():
    """额度 3：同一对、同一目标条款的未结交易 1 条（已接受但未结算也算未结）。"""
    state = create_case()
    sid = state["session_id"]
    first = propose_one(sid)  # I1（票类）+ I3（提案）
    accepted = talk(sid, {"action": "accept", "slip_id": first["id"]}, viewer="kp")
    assert accepted.status_code == 200, accepted.text

    same_clause = terms(
        proposer_owes={"kind": "propose", "clause": "I3", "option": "55"},
        counterparty_owes={"kind": "inaction", "clause": "I5", "option": "O1"},
    )
    response = talk(sid, {"action": "propose", "target": "cn", "terms": same_clause}, viewer="kp")
    assert response.status_code == 409, response.text
    error = response.json()
    assert error["error"] == "SIDE_TALK_LIMIT"
    assert error["limit"] == "pair_clause"
    assert "I3" in error["detail"]
    assert len(api.SESSIONS[sid].side_talks) == 1

    # 换一条不相干的条款就放行：这条额度只挡同一目标条款。
    unrelated = terms(
        proposer_owes={"kind": "propose", "clause": "I2", "option": "O1"},
        counterparty_owes={"kind": "inaction", "clause": "I5", "option": "O1"},
    )
    response = talk(sid, {"action": "propose", "target": "cn", "terms": unrelated}, viewer="kp")
    assert response.status_code == 200, response.text
    assert [item["id"] for item in api.SESSIONS[sid].side_talks] == ["st-0001", "st-0002"]


def test_a_rejected_slip_frees_the_pair_for_a_new_deal():
    """被拒绝的单算结清：同对、同条款都能重新谈（发起额度另算）。"""
    state = create_case()
    sid = state["session_id"]
    first = propose_one(sid)
    rejected = talk(sid, {"action": "reject", "slip_id": first["id"]}, viewer="kp")
    assert rejected.status_code == 200, rejected.text

    response = talk(sid, {"action": "propose", "target": "cn", "terms": terms()}, viewer="kp")
    assert response.status_code == 200, response.text
    assert [item["status"] for item in api.SESSIONS[sid].side_talks] == ["rejected", "pending"]


def _seed_slips(rec, count: int) -> list[dict]:
    """直接铺账本：us → kr 的合法 pending 单（不经 HTTP，省掉 24 次往返）。"""
    checked = api.side_talk_terms(terms(), rec.engine.scenario)
    return [
        api.new_side_talk_slip(
            rec,
            slip_id=f"st-{index + 1:04d}",
            proposer="us",
            counterparty="kr",
            terms=checked,
            global_round=1,
        )
        for index in range(count)
    ]


def test_session_slip_total_is_capped_at_24():
    """额度 4：每局交易单总数 24 条——只挡「新的发起」，已谈成的单照样能接受。"""
    state = create_case()
    sid = state["session_id"]
    rec = api.SESSIONS[sid]
    rec.side_talks = _seed_slips(rec, dc.SLIPS_TOTAL_PER_SESSION)

    response = talk(sid, {"action": "propose", "target": "kp", "terms": terms()})
    assert response.status_code == 409, response.text
    error = response.json()
    assert error["error"] == "SIDE_TALK_LIMIT"
    assert error["limit"] == "session_total"
    assert str(dc.SLIPS_TOTAL_PER_SESSION) in error["detail"]
    assert len(api.SESSIONS[sid].side_talks) == dc.SLIPS_TOTAL_PER_SESSION

    accepted = talk(sid, {"action": "accept", "slip_id": "st-0001"}, viewer="kr")
    assert accepted.status_code == 200, accepted.text
    assert api.SESSIONS[sid].side_talks[0]["status"] == "accepted"


def test_quota_is_checked_before_clause_legality():
    """额度是会话级不变量：条件写错时也先报额度（W7 移交的校验顺序）。"""
    state = create_case()
    sid = state["session_id"]
    assert talk(sid, {"action": "propose", "target": "kp", "terms": terms()}).status_code == 200
    bad = {
        "proposer_owes": {"kind": "intel", "clause": "I1", "option": "O2"},
        "counterparty_owes": PROPOSE_TERM,
    }
    response = talk(sid, {"action": "propose", "target": "us", "terms": bad})
    assert response.status_code == 409, response.text
    assert response.json()["error"] == "SIDE_TALK_LIMIT"
    assert response.json()["limit"] == "seat_round"

    # 额度按席位算，不按全局：同一轮别的席位照样能发起。
    response = talk(sid, {"action": "propose", "target": "jp", "terms": terms()}, viewer="us")
    assert response.status_code == 200, response.text


@pytest.mark.parametrize(
    "status,locked,closed",
    [
        ("pending", False, False),
        ("negotiating", False, False),
        ("voting", False, True),      # 冻结：开票中
        ("passed", True, True),       # 已表决通过
        ("not_passed", True, True),   # 已表决未通过
        ("negotiating", True, True),  # 锁定即关闭，与状态无关
    ],
)
def test_target_closed_statuses(status, locked, closed):
    clause = {"clause_id": "I1", "status": status, "locked": locked}
    assert api.side_talk_target_closed(clause) is closed
    assert bool(api.side_talk_closed_targets([clause], terms())) is closed


def test_target_check_covers_both_obligations_and_tolerates_missing_state():
    clauses = [
        {"clause_id": "I1", "status": "negotiating", "locked": False},
        {"clause_id": "I3", "status": "not_passed", "locked": True},
    ]
    # 只有 counterparty_owes 指向已表决的 I3：整单不合法（两条义务逐条判）。
    assert api.side_talk_closed_targets(clauses, terms()) == ["I3"]
    same = terms(
        proposer_owes={"kind": "propose", "clause": "I1", "option": "O2"},
        counterparty_owes={"kind": "propose", "clause": "I1", "option": "O4"},
    )
    assert api.side_talk_closed_targets(clauses, same) == []
    # 旧会话没有条款状态 / 认不出这条条款：一律当「还开着」，合法性交给 side_talk_terms。
    assert api.side_talk_closed_targets([], terms()) == []
    unknown = terms(counterparty_owes={"kind": "propose", "clause": "I9", "option": "O1"})
    assert api.side_talk_closed_targets(clauses, unknown) == []


def test_a_frozen_clause_cannot_be_the_target_of_a_new_slip():
    """目标关闭（发起）：条款冻结后不能再对它开新单，但只封这一条。"""
    state = create_case()
    sid = state["session_id"]
    frozen = freeze_clause(sid)
    assert frozen["clause"]["clause_phase"] == "voting"
    assert frozen["clause"]["states"][0]["status"] == "voting"

    response = talk(sid, {"action": "propose", "target": "kp", "terms": terms()})
    assert response.status_code == 409, response.text
    error = response.json()
    assert error["error"] == "SLIP_TARGET_CLOSED"
    assert "I1" in error["detail"]
    assert api.SESSIONS[sid].side_talks == []

    other = terms(
        proposer_owes={"kind": "propose", "clause": "I2", "option": "O1"},
        counterparty_owes={"kind": "inaction", "clause": "I5", "option": "O1"},
    )
    response = talk(sid, {"action": "propose", "target": "kp", "terms": other})
    assert response.status_code == 200, response.text
    assert len(api.SESSIONS[sid].side_talks) == 1


def test_accept_is_rejected_when_the_target_froze_meanwhile():
    """目标关闭（接受）：发起到接受之间条款冻结了，接受必须被拒且不改单。"""
    state = create_case()
    sid = state["session_id"]
    slip = propose_one(sid)
    frozen = freeze_clause(sid)
    assert frozen["clause"]["clause_phase"] == "voting"

    response = talk(sid, {"action": "accept", "slip_id": slip["id"]}, viewer="kp")
    assert response.status_code == 409, response.text
    error = response.json()
    assert error["error"] == "SLIP_TARGET_CLOSED"
    assert "I1" in error["detail"]
    stored = api.SESSIONS[sid].side_talks[0]
    assert stored["status"] == "pending"
    assert stored["obligation_results"] == {"proposer": "pending", "counterparty": "pending"}


def test_a_voted_clause_is_closed_to_new_slips_and_late_accepts():
    """已表决（``passed`` + ``locked``）与冻结同口径：发起与接受都被拒（PRD §3.2 末条）。"""
    state = create_case()
    sid = state["session_id"]
    slip = propose_one(sid)
    freeze_clause(sid)
    settled = settle_clause(sid)
    first = settled["clause"]["states"][0]
    assert (first["status"], first["locked"]) == ("passed", True)
    assert settled["clause"]["current_clause_index"] == 1

    # 换一个没有既有交易的席位发起，才能把「目标关闭」与两条按对额度区分开：
    # 对 cn ↔ kp 那对来说，本轮还开着 / 未结的单会先被额度挡住（额度先于目标校验）。
    response = talk(sid, {"action": "propose", "target": "us", "terms": terms()})
    assert response.status_code == 409, response.text
    assert response.json()["error"] == "SLIP_TARGET_CLOSED"
    assert "I1" in response.json()["detail"]

    response = talk(sid, {"action": "accept", "slip_id": slip["id"]}, viewer="kp")
    assert response.status_code == 409, response.text
    assert response.json()["error"] == "SLIP_TARGET_CLOSED"
    assert api.SESSIONS[sid].side_talks[0]["status"] == "pending"


# ---------------------------------------------------------------------------
# 阶段八（W9）：超时 / 谈崩 / fork 回溯
#
# 三条出口全部由事件驱动（开票 / 跨全局轮 / 终局），所以这一节的每个用例都只
# 「推状态」，不模拟时间；同一份输入在任何机器上都要得到同一份账本。
# ---------------------------------------------------------------------------
#: 晚于 I1 的目标条款：它的 ballot_open 只可能发生在第 5 条，快速收口的整局跑不到。
LATE_TERMS = {
    "proposer_owes": {"kind": "inaction", "clause": "I5", "option": "O1"},
    "counterparty_owes": {"kind": "propose", "clause": "I5", "option": "O1"},
}


def converge_clause(sid: str, player: str = "cn", max_steps: int = 8) -> dict:
    """让全员在第 1 轮对表到同一桥接值，把当前条款提前冻结（比逐轮表态快 5 倍）。

    每一手都换一个意图号：同一个意图号重放会命中幂等账本，第二条款就推不动了。
    """
    rec = api.SESSIONS[sid]
    index = rec.current_clause_index
    scenario = rec.engine.scenario
    name = clause_flow.clause_names(scenario)[index]
    bridge = offline_opponent.bridge_plan(
        scenario, len(scenario["clauses"])
    )[name]["option"]
    state = client.get(f"/session/{sid}/state?viewer={player}").json()
    for _ in range(max_steps):
        if state["status"] != "active" or state["clause"]["clause_phase"] != "negotiating":
            return state
        if state["turn"]["current"] == player:
            response = client.post(f"/session/{sid}/action", json={
                "client_action_id": f"w9-offer-{next(_STEP_SEQ)}",
                "base_version": state["version"],
                "action_type": "offer",
                "card_id": None,
                "offer_patch": {name: {"option": bridge, "note": "对表"}},
                "conditions": [],
                "expected_effect": "推进共同文本",
                "public_message": "我方就当前条款给出方案。",
            })
        else:
            response = client.post(f"/session/{sid}/auto_step")
        assert response.status_code == 200, response.text
        state = response.json()
    raise AssertionError(f"{max_steps} 手内没有把条款推到冻结：{state['clause']}")


def drive_to_terminal(sid: str, player: str = "cn") -> dict:
    """把这一局推到底：逐条款收敛 → 冻结 → 六席投票 → 最终确认 → 六席签署。

    离线 AI 可能在条款谈完之前直接 ``accept`` 收口（W5 记录的 legacy 旁路），所以
    每一步之后都要看 ``status``，不能假设一定走满全部条款。
    """
    last: dict | None = None
    for _ in range(len(api.SESSIONS[sid].clauses)):
        state = converge_clause(sid, player)
        if state["status"] == "ended":
            return state
        last = settle_clause(sid)
        if last["status"] == "ended":
            return last
    assert last is not None and last["clause"]["clause_phase"] in ("final_review", "signing"), last
    for party in SIX:
        response = client.post(
            f"/session/{sid}/sign?viewer={party}", json={"party_id": party, "agree": True}
        )
        assert response.status_code == 200, (party, response.text)
        last = response.json()
    assert last["status"] == "ended", last
    return last


def test_ballot_open_rejects_an_unanswered_ai_card_without_penalty():
    """密使超时：目标条款一开票，还没回应的 AI 卡片记 ``rejected(timeout)``。

    「不扣信任、不记违约」在这条账本上有三个可断言的面：没有 ``settlements``、
    双方义务仍是 ``pending``、成对信任一分未动。
    """
    state = create_case()
    sid = state["session_id"]
    relationships_before = copy.deepcopy(api.SESSIONS[sid].relationships)

    # ① 密使卡片：kp（AI）发起、等玩家 cn 回应，目标是本轮就会开票的 I1。
    assert talk(sid, {"action": "propose", "target": "cn", "terms": terms()}, viewer="kp").status_code == 200
    # ② 同样是 AI 发起，但等的是另一个 AI 席位 → 不是密使卡片，开票不收。
    assert talk(sid, {"action": "propose", "target": "jp", "terms": terms()}, viewer="us").status_code == 200
    # ③ 等玩家回应，但目标是第 5 条 → I1 开票不该收它（锚点只有 expires_on）。
    assert talk(sid, {"action": "propose", "target": "cn", "terms": LATE_TERMS}, viewer="kr").status_code == 200

    frozen = converge_clause(sid)
    assert frozen["clause"]["clause_phase"] == "voting"
    assert frozen["clause"]["states"][0]["ballot_id"]

    card = api.SESSIONS[sid].side_talks[0]
    assert (card["id"], card["initiated_by"]) == ("st-0001", "ai")
    assert (card["status"], card["reject_reason"]) == ("rejected", "timeout")
    assert card["hands"] == 1  # 超时不消耗手数
    assert card["settlements"] == []
    assert card["obligation_results"] == {"proposer": "pending", "counterparty": "pending"}
    assert card["history"][-1] == {"global_round": 1, "actor": "system", "action": "timeout"}
    # 收完仍然是契约形状；1 是 propose、2 是事件写的那条。
    assert dc.validate_slip(card) == card
    assert [entry["action"] for entry in card["history"]] == ["propose", "timeout"]

    # ②③ 一张都没被超时碰过：规则只收「目标开票 + 等玩家」的那一张。
    untouched = api.SESSIONS[sid].side_talks[1:]
    assert [(item["status"], item["reject_reason"]) for item in untouched] == [
        ("pending", None),
        ("pending", None),
    ]
    # 响应里的账本就是刚落库的那份（cn 参与 ①③，看不见 us → jp 的 ②）。
    assert [item["id"] for item in frozen["side_talks"]] == ["st-0001", "st-0003"]
    assert [item["status"] for item in frozen["side_talks"]] == ["rejected", "pending"]

    # 不扣信任、不记违约、不写流水。
    assert api.SESSIONS[sid].relationships == relationships_before
    assert api.SESSIONS[sid].relationship_changes == []

    # 谈崩 / 超时算结清：这一对在这一条款上可以重新谈（I1 已关闭，换 I3 / I4）。
    freed = terms(
        proposer_owes={"kind": "propose", "clause": "I3", "option": "55"},
        counterparty_owes={"kind": "inaction", "clause": "I4", "option": "O1"},
    )
    response = talk(sid, {"action": "propose", "target": "kp", "terms": freed})
    assert response.status_code == 200, response.text
    assert len(api.SESSIONS[sid].side_talks) == 4


def test_a_player_action_that_freezes_the_clause_also_times_the_card_out():
    """冻结发生在玩家自己那一手时同样收口：``/action`` 与 ``/auto_step`` 是同一条写路径。

    席位顺序是 cn…ru，玩家建局在 ru 时才可能「由自己这一手」谈满一轮并触发冻结
    （本轮最后一位行动完 → 第 5 轮上限 → 冻结开票）。
    """
    state = create_case(player="ru")
    sid = state["session_id"]
    assert talk(sid, {"action": "propose", "target": "ru", "terms": terms()}, viewer="kp").status_code == 200
    frozen = freeze_clause(sid, player="ru")
    assert frozen["clause"]["clause_phase"] == "voting"
    # 冻结确实由玩家自己那一手触发：本轮最后一位行动的是 ru。
    engine = api.SESSIONS[sid].engine
    last_action = [event for event in engine.state.public_events if event.get("type") == "action"][-1]
    assert (last_action["actor"], int(last_action["round"])) == ("ru", dc.MAX_ROUNDS_PER_CLAUSE)
    card = api.SESSIONS[sid].side_talks[0]
    assert (card["status"], card["reject_reason"]) == ("rejected", "timeout")


def test_a_card_survives_rounds_but_not_the_ballot_opening():
    """开票前一直挂着：密使超时只认「目标条款自己开票」，不是「过一轮就收」。

    目标取第 4 条：跨过全局轮、以及第 1 条开票，都不该收它；只有 I4 自己开票才收。
    """
    state = create_case()
    sid = state["session_id"]
    assert talk(sid, {
        "action": "propose",
        "target": "cn",
        "terms": {
            "proposer_owes": {"kind": "propose", "clause": "I4", "option": "O1"},
            "counterparty_owes": {"kind": "inaction", "clause": "I4", "option": "O2"},
        },
    }, viewer="kp").status_code == 200
    assert only_slip(sid, viewer="cn")["expires_on"] == {"event": "ballot_open", "clause": "I4"}

    advanced = advance_round(sid)
    assert advanced["global_round"] == 2
    card = api.SESSIONS[sid].side_talks[0]
    assert (card["status"], card["hands"]) == ("pending", 1)
    assert card["history"][-1]["action"] == "propose"

    # 第 1 条开票（另一个条款的 ballot_open）也不该碰它。
    frozen = converge_clause(sid)
    assert frozen["clause"]["clause_phase"] == "voting"
    assert api.SESSIONS[sid].side_talks[0]["status"] == "pending"


def test_three_hands_expire_after_a_global_round_boundary():
    """3 手谈崩：用满 3 手 + 跨过一个全局轮边界仍未接受 / 拒绝 → ``expired``。

    同一轮里不收（第 3 手刚打完，对方还有回应机会）；跨轮后收，且同样不扣信任、
    不记违约。已接受的单不参与（不在这里，见下一个用例）。
    """
    state = create_case()
    sid = state["session_id"]
    relationships_before = copy.deepcopy(api.SESSIONS[sid].relationships)

    dead = propose_one(sid)  # cn → kp
    countered = dict(
        dead["terms"], counterparty_owes={"kind": "propose", "clause": "I3", "option": "60"}
    )
    assert talk(sid, {"action": "counter", "slip_id": dead["id"], "terms": countered}, viewer="kp").status_code == 200
    final_terms = dict(
        countered, proposer_owes={"kind": "vote", "clause": "I1", "option": "O3", "stance": "yes"}
    )
    assert talk(sid, {"action": "counter", "slip_id": dead["id"], "terms": final_terms}).status_code == 200

    live = talk(sid, {"action": "propose", "target": "jp", "terms": terms()}, viewer="us")
    assert live.status_code == 200, live.text
    live_id = live.json()["side_talks"][-1]["id"]
    live_terms = dict(terms(), counterparty_owes={"kind": "propose", "clause": "I3", "option": "60"})
    assert talk(sid, {"action": "counter", "slip_id": live_id, "terms": live_terms}, viewer="jp").status_code == 200
    assert talk(sid, {"action": "counter", "slip_id": live_id, "terms": terms(
        proposer_owes={"kind": "vote", "clause": "I1", "option": "O3", "stance": "yes"},
        counterparty_owes={"kind": "propose", "clause": "I3", "option": "60"},
    )}, viewer="us").status_code == 200
    assert talk(sid, {"action": "accept", "slip_id": live_id}, viewer="jp").status_code == 200

    before = {item["id"]: item for item in api.SESSIONS[sid].side_talks}
    assert (before["st-0001"]["status"], before["st-0001"]["hands"]) == ("countered", 3)
    assert before["st-0001"]["reject_reason"] is None  # 同一轮里不收
    assert before["st-0002"]["status"] == "accepted"

    advanced = advance_round(sid)
    assert advanced["global_round"] == 2
    after = {item["id"]: item for item in api.SESSIONS[sid].side_talks}
    expired = after["st-0001"]
    assert (expired["status"], expired["reject_reason"]) == ("expired", "hands_exceeded")
    assert expired["history"][-1] == {"global_round": 2, "actor": "system", "action": "expire"}
    assert expired["settlements"] == []
    assert expired["obligation_results"] == {"proposer": "pending", "counterparty": "pending"}
    assert dc.validate_slip(expired) == expired
    # 响应里的账本同步收口（cn 只是这张单的发起方；us ↔ jp 那张不在 cn 的视图里）。
    assert [item["status"] for item in advanced["side_talks"]] == ["expired"]
    # 已接受的那张不因跨轮 / 3 手失效。
    assert after["st-0002"]["status"] == "accepted"
    assert after["st-0002"]["reject_reason"] is None
    assert api.SESSIONS[sid].relationships == relationships_before

    # 谈崩算结清：新一轮里同一对的同一目标条款可以重新谈。
    response = talk(sid, {"action": "propose", "target": "kp", "terms": terms()})
    assert response.status_code == 200, response.text
    assert [item["status"] for item in api.SESSIONS[sid].side_talks] == [
        "expired",
        "accepted",
        "pending",
    ]


def test_accepted_slip_never_times_out_even_at_terminal():
    """``accepted`` 之后没有超时路径：开票、跨轮、终局都扫不到它（PRD §4.1 末条）。"""
    state = create_case()
    sid = state["session_id"]
    assert talk(sid, {"action": "propose", "target": "cn", "terms": terms()}, viewer="kp").status_code == 200
    slip = only_slip(sid, viewer="cn")
    assert slip["initiated_by"] == "ai"
    assert talk(sid, {"action": "accept", "slip_id": slip["id"]}, viewer="cn").status_code == 200

    final = drive_to_terminal(sid)
    assert final["status"] == "ended"
    stored = api.SESSIONS[sid].side_talks[0]
    # W11 起：已接受的单在终局时被结算干净（不再是 ``accepted`` 挂着），但**不**可能
    # 走超时 / 谈崩那两条路——状态只会是 ``settled``，``reject_reason`` 永远是 None。
    assert stored["status"] == "settled"
    assert stored["reject_reason"] is None
    assert all(item["result"] != "pending" for item in stored["settlements"])
    assert stored["history"][-1]["action"] == "accept"


def test_terminal_rejects_a_card_that_is_still_waiting_for_an_answer():
    """终局兜底：会话进入 terminal 时仍未回应的单记 ``rejected(timeout)``。

    目标取最后一条条款：这一局在它开票之前就收口，所以这张单只可能被终局兜底收走，
    不可能被「开票超时」收走——用例最后一句把这点也钉住。
    """
    state = create_case()
    sid = state["session_id"]
    assert talk(sid, {"action": "propose", "target": "cn", "terms": LATE_TERMS}, viewer="kp").status_code == 200

    final = drive_to_terminal(sid)
    assert final["status"] == "ended"
    last_clause = final["clause"]["states"][-1]
    assert last_clause["clause_id"] == "I5"
    assert last_clause["ballot_id"] is None, "目标条款开过票就不再是「终局兜底」用例"

    card = api.SESSIONS[sid].side_talks[0]
    assert (card["status"], card["reject_reason"]) == ("rejected", "timeout")
    assert card["history"][-1]["action"] == "timeout"
    assert card["settlements"] == []


def test_timeout_verdict_is_pure_and_has_exactly_three_exits():
    """三条出口的纯函数口径：条件、优先级、以及「已接受一律不碰」。"""
    card = dc.new_slip(
        slip_id="st-9001",
        proposer="kp",
        counterparty="cn",
        proposer_owes=VOTE_TERM,
        counterparty_owes=PROPOSE_TERM,
        global_round=1,
        initiated_by="ai",
        expires_on={"event": "ballot_open", "clause": "I1"},
    )
    card["reject_reason"] = None
    opened = [{"clause_id": "I1", "status": "voting", "ballot_id": "ballot-I1-v0", "locked": False}]
    unopened = [{"clause_id": "I1", "status": "negotiating", "ballot_id": None, "locked": False}]

    # ① 开票 + 等玩家 → rejected(timeout)
    assert api.side_talk_timeout_verdict(
        card, clauses=opened, global_round=3, terminal=False, player="cn"
    ) == ("rejected", "timeout")
    # 目标条款还没开票 → 不收（超时锚点是事件，不是「过了几轮」）
    assert api.side_talk_timeout_verdict(
        card, clauses=unopened, global_round=3, terminal=False, player="cn"
    ) is None
    # 等的是别的席位 → 不是密使卡片，不收
    assert api.side_talk_timeout_verdict(
        card, clauses=opened, global_round=3, terminal=False, player="jp"
    ) is None
    # 玩家自己发起的单不归超时扫描改状态（W8 的 SLIP_TARGET_CLOSED + pending 口径）
    mine = dict(card, initiated_by="player")
    assert api.side_talk_timeout_verdict(
        mine, clauses=opened, global_round=3, terminal=False, player="cn"
    ) is None
    # ② 终局兜底：不看条款、也不看等谁
    assert api.side_talk_timeout_verdict(
        card, clauses=unopened, global_round=3, terminal=True, player=None
    ) == ("rejected", "timeout")
    # ③ 3 手谈崩：同一轮不收，跨过一个全局轮边界才收
    three = dict(card, hands=3, history=[{"global_round": 2, "actor": "cn", "action": "counter"}])
    assert api.side_talk_timeout_verdict(
        three, clauses=unopened, global_round=2, terminal=False, player=None
    ) is None
    assert api.side_talk_timeout_verdict(
        three, clauses=unopened, global_round=3, terminal=False, player=None
    ) == ("expired", "hands_exceeded")
    # 未满 3 手不因跨轮谈崩（那是「等回价」，不是谈崩）
    assert api.side_talk_timeout_verdict(
        dict(card, hands=2), clauses=unopened, global_round=9, terminal=False, player=None
    ) is None
    # 已接受：三条出口一律不碰
    accepted = dict(card, status="accepted")
    for terminal in (False, True):
        assert api.side_talk_timeout_verdict(
            accepted, clauses=opened, global_round=9, terminal=terminal, player="cn"
        ) is None
    # 纯函数：三条判定都不改入参
    assert (card["status"], card["reject_reason"], card["hands"]) == ("pending", None, 1)


def test_sweep_is_idempotent_and_never_rewrites_legacy_records():
    """扫描幂等、旧自由文本记录原样保留、只改「未接受」的那两张字段。"""
    state = create_case()
    sid = state["session_id"]
    propose_one(sid)
    rec = api.SESSIONS[sid]
    legacy = {"participants": ["us", "jp"], "text": "12/11 之前的自由文本暗线"}
    rec.side_talks = [copy.deepcopy(rec.side_talks[0]), copy.deepcopy(legacy)]

    engine = api.restore_engine(rec.engine)
    engine.finish("DEADLOCK")
    first = api.sweep_side_talks(rec, engine)
    assert first[0]["status"] == "rejected" and first[0]["reject_reason"] == "timeout"
    assert first[1] == legacy
    assert [entry["action"] for entry in first[0]["history"]] == ["propose", "timeout"]
    # 入参没被改
    assert rec.side_talks[0]["status"] == "pending"

    second = api.sweep_side_talks(rec, engine, side_talks=first)
    assert second == first
    assert [entry["action"] for entry in second[0]["history"]] == ["propose", "timeout"]
    # 没有条款状态表也照样能按终局兜底收（旧存档没有 clauses 的场景）
    third = api.sweep_side_talks(rec, engine, clauses=[], side_talks=first)
    assert third == first


def test_counter_reanchors_the_expiry_to_the_new_target_clause():
    """还价能改目标条款，结算锚点必须跟着改：否则会在不相干的条款上误判超时。"""
    state = create_case()
    sid = state["session_id"]
    slip = propose_one(sid)
    assert slip["expires_on"] == {"event": "ballot_open", "clause": "I1"}
    moved = terms(
        proposer_owes={"kind": "vote", "clause": "I4", "option": "O1", "stance": "yes"},
        counterparty_owes={"kind": "propose", "clause": "I5", "option": "O1"},
    )
    response = talk(sid, {"action": "counter", "slip_id": slip["id"], "terms": moved}, viewer="kp")
    assert response.status_code == 200, response.text
    assert only_slip(sid, viewer="cn")["expires_on"] == {"event": "ballot_open", "clause": "I4"}


def test_a_timed_out_slip_survives_persistence_and_restore():
    """收口结果必须落库：刷新 / 读档后不能退回「还在谈」。"""
    state = create_case()
    sid = state["session_id"]
    assert talk(sid, {"action": "propose", "target": "cn", "terms": terms()}, viewer="kp").status_code == 200
    converge_clause(sid)
    assert api.SESSIONS[sid].side_talks[0]["status"] == "rejected"

    api.SESSIONS.clear()
    restored = client.get(f"/session/{sid}/state?viewer=cn")
    assert restored.status_code == 200, restored.text
    entry = restored.json()["side_talks"][0]
    assert (entry["status"], entry["reject_reason"]) == ("rejected", "timeout")
    assert entry["history"][-1]["action"] == "timeout"
    reloaded = api.SESSIONS[sid].side_talks[0]
    assert set(reloaded) == set(dc.SLIP_KEYS) | {"expires_on", "reject_reason"}
    assert dc.validate_slip(reloaded) == reloaded


def test_fork_keeps_two_independent_ledgers():
    """``fork`` 的账本是深拷贝：子会话改一张单，父会话一分不动（反之亦然）。"""
    state = create_case()
    sid = state["session_id"]
    slip = propose_one(sid)
    forked = client.post(f"/session/{sid}/fork", json={"at_version": 0})
    assert forked.status_code == 200, forked.text
    child = forked.json()["session_id"]
    assert child != sid
    assert [item["id"] for item in api.SESSIONS[child].side_talks] == [slip["id"]]
    assert api.SESSIONS[child].side_talks is not api.SESSIONS[sid].side_talks

    # 子会话接受；父会话拒绝。两支各自收口，互不影响。
    assert talk(child, {"action": "accept", "slip_id": slip["id"]}, viewer="kp").status_code == 200
    assert talk(sid, {"action": "reject", "slip_id": slip["id"]}, viewer="kp").status_code == 200
    child_slip = api.SESSIONS[child].side_talks[0]
    parent_slip = api.SESSIONS[sid].side_talks[0]
    assert (child_slip["status"], child_slip["reject_reason"]) == ("accepted", None)
    assert (parent_slip["status"], parent_slip["reject_reason"]) == ("rejected", "declined")

    # 父会话的超时扫描也不会写到子会话：把父会话推到终局，子会话仍是 accepted。
    parent_engine = api.restore_engine(api.SESSIONS[sid].engine)
    parent_engine.finish("DEADLOCK")
    swept_parent = api.sweep_side_talks(api.SESSIONS[sid], parent_engine)
    assert [item["status"] for item in swept_parent] == ["rejected"]
    assert api.SESSIONS[child].side_talks[0]["status"] == "accepted"
    assert [item["status"] for item in api.SESSIONS[child].side_talks] == ["accepted"]


# ---------------------------------------------------------------------------
# 阶段九（W11）：结算写入与成对信任
#
# 判定器（W10）与落账口径（`test_darkline_settle.py`）都是纯函数；这一节验收
# **四写路径**：一手结束时 `settlements`、`relationships`、`relationship_changes`
# 与响应里的投影必须是同一份，并且能落库、刷新后不退回「还在谈」。
# ---------------------------------------------------------------------------
def test_settled_obligations_and_trust_land_in_the_same_response():
    """一方守约一方违约：结算结果与信任变化出现在同一手响应里，且只扣受害方一格。"""
    state = create_case()
    sid = state["session_id"]
    # cn 欠「正式提交 I1=O1」、kp 欠「正式提交 I1=O2」：收敛那一手会冻结 I1，
    # 两条义务在同一个 clause_freeze 上结算（cn 兑现、kp 违约）。
    deal = terms(
        proposer_owes={"kind": "propose", "clause": "I1", "option": "O1"},
        counterparty_owes={"kind": "propose", "clause": "I1", "option": "O2"},
    )
    assert talk(sid, {"action": "propose", "target": "kp", "terms": deal}).status_code == 200
    assert talk(sid, {"action": "accept", "slip_id": "st-0001"}, viewer="kp").status_code == 200
    rec = api.SESSIONS[sid]
    before = copy.deepcopy(rec.relationships)

    frozen = converge_clause(sid)
    assert frozen["clause"]["clause_phase"] == "voting"
    stored = rec.side_talks[0]
    assert stored["status"] == "settled"
    assert stored["obligation_results"] == {"proposer": "honored", "counterparty": "broken"}
    assert dc.validate_slip(stored) == stored
    entries = {entry["side"]: entry for entry in stored["settlements"]}
    assert (entries["proposer"]["observer"], entries["proposer"]["target"]) == ("kp", "cn")
    assert (entries["proposer"]["before"], entries["proposer"]["after"]) == (
        before["kp"]["cn"], before["kp"]["cn"] + 2
    )
    assert (entries["counterparty"]["observer"], entries["counterparty"]["target"]) == ("cn", "kp")
    assert (entries["counterparty"]["before"], entries["counterparty"]["after"]) == (
        before["cn"]["kp"], before["cn"]["kp"] - 20
    )
    assert (entries["proposer"]["trigger"], entries["counterparty"]["trigger"]) == (
        "obligor_action", "clause_freeze"
    )

    # 只扣受害方那一格：其余 28 格（含别的席位之间）一分未动。
    assert rec.relationships["kp"]["cn"] == before["kp"]["cn"] + 2
    assert rec.relationships["cn"]["kp"] == before["cn"]["kp"] - 20
    for observer, row in before.items():
        for target, value in row.items():
            if (observer, target) in {("kp", "cn"), ("cn", "kp")}:
                continue
            assert rec.relationships[observer][target] == value, (observer, target)
    assert [
        (change["observer"], change["target"], change["delta"], change["slip_id"])
        for change in rec.relationship_changes
    ] == [("kp", "cn", 2, "st-0001"), ("cn", "kp", -20, "st-0001")]
    assert {change["round"] for change in rec.relationship_changes} == {frozen["global_round"]}

    # 响应里的账本与关系矩阵就是刚落库的那份（观者 cn 的一行一列）。
    visible = frozen["side_talks"][0]
    assert [entry["result"] for entry in visible["settlements"]] == ["honored", "broken"]
    assert visible["obligation_results"] == {"proposer": "honored", "counterparty": "broken"}
    assert frozen["relationships"]["kp"] == rec.relationships["cn"]["kp"]
    assert frozen["relationships_incoming"]["kp"] == rec.relationships["kp"]["cn"]
    assert frozen["relationship_deltas"] == {"outgoing": {"kp": -20}, "incoming": {"kp": 2}}
    # 55 → 35 正好落在中性档的下边界（§5.2：34 = 冷淡，35 = 中性）。
    assert frozen["relationship_levels"]["cn"]["kp"] == "neutral"
    # 50 → 52 仍是中性档；等级只看分值，不附加「谁违约」这类归因。
    assert frozen["relationship_levels"]["kp"]["cn"] == "neutral"

    # 落库：清空内存后读回来仍是同一份结算与同一份信任。
    api.SESSIONS.clear()
    restored = client.get(f"/session/{sid}/state?viewer=cn")
    assert restored.status_code == 200, restored.text
    body = restored.json()
    assert [entry["result"] for entry in body["side_talks"][0]["settlements"]] == [
        "honored", "broken"
    ]
    assert body["relationships"]["kp"] == rec.relationships["cn"]["kp"]
    assert body["relationships_incoming"]["kp"] == rec.relationships["kp"]["cn"]
    reloaded = api.SESSIONS[sid].side_talks[0]
    assert dc.validate_slip(reloaded) == reloaded


def test_terminal_settles_every_accepted_obligation_cleanly():
    """终局必须结算干净：目标事件没发生的义务落 ``released``，不留在「谈判中」。"""
    state = create_case()
    sid = state["session_id"]
    assert talk(sid, {"action": "propose", "target": "cn", "terms": terms()}, viewer="kp").status_code == 200
    assert talk(sid, {"action": "accept", "slip_id": "st-0001"}, viewer="cn").status_code == 200
    rec = api.SESSIONS[sid]
    before = copy.deepcopy(rec.relationships)

    engine = api.restore_engine(rec.engine)
    engine.finish("DEADLOCK")
    settled = api.settle_side_talks(rec, engine)
    slip = settled["side_talks"][0]
    assert slip["status"] == "settled"
    assert slip["obligation_results"] == {"proposer": "released", "counterparty": "released"}
    assert [(entry["trigger"], entry["before"], entry["after"]) for entry in slip["settlements"]] == [
        ("terminal", before["cn"]["kp"], before["cn"]["kp"]),
        ("terminal", before["kp"]["cn"], before["kp"]["cn"]),
    ]
    # 解除不加不减：关系矩阵与流水都一分未动。
    assert settled["relationships"] == before
    assert settled["relationship_changes"] == []
    # 幂等：同一份账本再结算一次不追加条目、不改状态。
    again = api.settle_side_talks(rec, engine, side_talks=settled["side_talks"])
    assert again["side_talks"] == settled["side_talks"]
    assert again["relationship_changes"] == []


def test_settlement_does_not_rejudge_or_double_charge_across_writes():
    """同一张单只结算一次：后续任何一手都不会再扣一次信任（幂等靠判定器）。"""
    state = create_case()
    sid = state["session_id"]
    deal = terms(
        proposer_owes={"kind": "propose", "clause": "I1", "option": "O1"},
        counterparty_owes={"kind": "propose", "clause": "I1", "option": "O2"},
    )
    assert talk(sid, {"action": "propose", "target": "kp", "terms": deal}).status_code == 200
    assert talk(sid, {"action": "accept", "slip_id": "st-0001"}, viewer="kp").status_code == 200
    rec = api.SESSIONS[sid]
    converge_clause(sid)
    settled_relationships = copy.deepcopy(rec.relationships)
    changes = copy.deepcopy(rec.relationship_changes)
    assert len(changes) == 2

    # 再推几手（投完这一条 → 换条款继续谈），结算过的单不会产生第二条流水。
    settle_clause(sid)
    advance_one(sid)
    assert rec.relationship_changes == changes
    assert rec.side_talks[0]["status"] == "settled"
    assert len(rec.side_talks[0]["settlements"]) == 2
    assert {
        observer: dict(row) for observer, row in rec.relationships.items()
    } == settled_relationships


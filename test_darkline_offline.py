"""阶段十二（W16）：AI 主动发起 · 应答接线 · 读自身义务 · 离线 AI↔AI。

对应《暗线_阶段划分_1211.md》§3.6 的 W16 与《暗线_PRD_1211.md》
§4.2 末条 / §5.4 / §11.1 第 12 条 / D19 / D22。

W15 之前暗线只有「玩家能发起、AI 只能挂着」：``ai_side_talk_reply``（W11）没有
调用方，``initiated_by=ai`` 的单只能靠 e2e 用 API 代打。本条补三件事：

1. **AI 应答**：轮到一个 AI 席位出手时，先把「等它回应」的单逐张处置
   （门槛 35 / 红线 / 效用三步），再做公开行动——顺序不能反，否则刚接受的
   「正式提交 X=O」来不及进这一手的报价，条款一冻结就记违约。
2. **AI 主动发起**：跨过一个全局轮边界后的第一手，AI 席位按桥接价值排序各尝试
   一张（每轮前 N 张、每席每轮 1 张、每局 8 张、同对 2 张）；第一轮不触发。
3. **AI 读自身义务**：离线提案把「必须提交的取值」并进报价、把「承诺不作为的
   取值」剔出去；离线投票按义务投赞成；在线 prompt 注入「你的未结承诺」。

验收口径（W16 完成标志）：

- 离线整局至少产生 1 条 AI 发起的交易，且 AI↔AI 至少一条被真的谈成；
- AI 在提案与投票时不无意违约（构造一条已接受义务，验证它的选择）；
- AI 发起同样走 W8 的额度 / 目标校验与 W9 / W10 / W11 的判定，没有第二条结算路径。

运行开关：``NEG_AI_SIDE_TALK=1`` 显式打开。A 根 conftest 默认把它关掉——W7–W15 的
用例断言的是「自己造的那几张单」，AI 主动进场会把账本、关系矩阵与投票口径一起改写；
本文件在 autouse 夹具里打开，并断言开关确实生效。

W17 补第 ⑤ 段：``darkline_used`` → E01。朝美接受场下交易写 flag（由账本现推，
落库 / 恢复 / fork 读同一份）；六方局走「I1=O3 通过 + 朝美签文本 + 退场」可命中
E01「朝美密约」，其他席位组合与未接受的单都不写 flag、也打不出 E01。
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
import prompt_context

client = TestClient(api.app, raise_server_exceptions=False)
SIX = ["cn", "us", "kp", "kr", "jp", "ru"]
SEQ = itertools.count(1)


@pytest.fixture(autouse=True)
def clean_env(monkeypatch, tmp_path):
    monkeypatch.setenv("NEG_OFFLINE", "1")
    monkeypatch.delenv("DEEPSEEK_API_KEY", raising=False)
    monkeypatch.setenv("NEG_SESSION_STORE_DIR", str(tmp_path))
    # 事件卡会随机改指数，进而让离线 AI 的报价与桥接值漂移；本条要可复现的账本。
    monkeypatch.setenv("NEG_EVENT_PROB", "0")
    # conftest 默认关掉 AI 场下动作；本文件显式打开（`test_ai_side_talk_switch_*` 会断言）。
    monkeypatch.setenv("NEG_AI_SIDE_TALK", "1")
    api.SESSIONS.clear()
    api.FORK_LEDGER.clear()
    yield
    api.SESSIONS.clear()
    api.FORK_LEDGER.clear()


# ---------------------------------------------------------------------------
# 夹具与短手
# ---------------------------------------------------------------------------
def create_case(player: str = "kp", case_id: str = "sixparty-2005", mode: str = "join") -> dict:
    response = client.post("/session", json={
        "case_id": case_id,
        "player_seat": player,
        "mode": mode,
        "ai_mode": "offline",
    })
    assert response.status_code == 200, response.text
    return response.json()


def state_of(session_id: str, viewer: str = "") -> dict:
    suffix = f"?viewer={viewer}" if viewer else ""
    response = client.get(f"/session/{session_id}/state{suffix}")
    assert response.status_code == 200, response.text
    return response.json()


def talk(session_id: str, body: dict, viewer: str = "") -> object:
    suffix = f"?viewer={viewer}" if viewer else ""
    return client.post(f"/session/{session_id}/side_talk{suffix}", json=body)


def accepted_slip(
    rec,
    *,
    proposer: str = "kp",
    counterparty: str = "cn",
    proposer_owes: dict | None = None,
    counterparty_owes: dict | None = None,
    slip_id: str = "st-0001",
) -> dict:
    """在账本里放一张「已接受」的交易单（不经 HTTP：测读义务 / 应答时省掉往返）。

    契约形状与 ``/side_talk`` 落账的那一份同源（``new_side_talk_slip`` + ``validate_slip``），
    所以判定层看到的与真实对局里一模一样。
    """
    terms = api.side_talk_terms(
        {
            "proposer_owes": proposer_owes or {"kind": "propose", "clause": "I4", "option": "O1"},
            "counterparty_owes": counterparty_owes
            or {"kind": "propose", "clause": "I3", "option": "70"},
        },
        rec.engine.scenario,
    )
    slip = api.new_side_talk_slip(
        rec,
        slip_id=slip_id,
        proposer=proposer,
        counterparty=counterparty,
        terms=terms,
        global_round=1,
    )
    slip["status"] = "accepted"
    slip["history"] = list(slip["history"]) + [
        {"global_round": 1, "actor": counterparty, "action": "accept"}
    ]
    slip = dc.validate_slip(slip)
    rec.side_talks = list(rec.side_talks) + [slip]
    return slip


def player_statement() -> dict:
    return {
        "client_action_id": f"w16-{next(SEQ)}",
        "action_type": "statement",
        "card_id": "public_pledge",
        "card_payload": {"text": "我方愿继续对表。"},
        "offer_patch": {},
        "conditions": [],
        "expected_effect": "",
        "public_message": "我方注意到各方表态，愿继续在现有框架下磋商。",
    }


def advance_one(session_id: str, player: str = "kp") -> dict:
    """推进一手：谈判期轮到玩家就表态，否则走 ``/auto_step``；表决 / 签署期由服务端代打。

    本文件要的是「整局跑得完」，所以表决与签署两段直接让 ``/auto_step`` 处理；
    只剩玩家自己时替玩家投同意 / 签字——这里验的是暗线账本，不是界面上的两个按钮。
    """
    state = state_of(session_id, player)
    if state["clause"]["clause_phase"] in ("voting", "final_review", "signing"):
        response = client.post(f"/session/{session_id}/auto_step")
        if response.status_code == 409:
            payload = response.json()
            extra = payload.get("extra") if isinstance(payload.get("extra"), dict) else {}
            engine_error = extra.get("engine_error") or payload.get("engine_error")
            if engine_error == "CLAUSE_VOTE_PENDING":
                response = client.post(
                    f"/session/{session_id}/vote?viewer={player}",
                    json={
                        "party_id": player,
                        "vote": "yes",
                        "ballot_id": extra.get("ballot_id"),
                        "client_action_id": f"w16-vote-{next(SEQ)}",
                    },
                )
            elif engine_error == "SIGNING_PENDING":
                response = client.post(
                    f"/session/{session_id}/sign?viewer={player}",
                    json={
                        "party_id": player,
                        "agree": True,
                        "client_action_id": f"w16-sign-{next(SEQ)}",
                    },
                )
        assert response.status_code == 200, response.text
        return response.json()
    current = state["turn"]["current"]
    assert current is not None, state["clause"]
    if current == player:
        body = player_statement()
        body["base_version"] = state["version"]
        response = client.post(f"/session/{session_id}/action", json=body)
    else:
        response = client.post(f"/session/{session_id}/auto_step")
    assert response.status_code == 200, response.text
    return response.json()


def advance_round(session_id: str, player: str = "kp", max_steps: int = 40) -> dict:
    start = state_of(session_id, player)["global_round"]
    for _ in range(max_steps):
        state = advance_one(session_id, player)
        if state["global_round"] > start:
            return state
    raise AssertionError(f"{max_steps} 手内没有跨过全局轮边界")


def drive_to_terminal(session_id: str, player: str = "kp", max_steps: int = 260) -> dict:
    state = state_of(session_id, player)
    for _ in range(max_steps):
        if state["status"] != "active" or state["clause"]["clause_phase"] == "terminal":
            return state
        state = advance_one(session_id, player)
    raise AssertionError(f"{max_steps} 手内没有走到终局：{state['clause']}")


def ai_slips(session_id: str) -> list[dict]:
    return [item for item in api.SESSIONS[session_id].side_talks if item.get("initiated_by") == "ai"]


# ---------------------------------------------------------------------------
# ① 开关与候选：纯函数层
# ---------------------------------------------------------------------------
def test_ai_side_talk_switch_defaults_on_and_can_be_turned_off(monkeypatch):
    """运行开关默认开；关掉时回合边界一张都不发（旧用例靠这条保持确定性）。"""
    assert api.ai_side_talk_enabled()
    monkeypatch.setenv("NEG_AI_SIDE_TALK", "0")
    assert not api.ai_side_talk_enabled()

    created = create_case()
    sid = created["session_id"]
    rec = api.SESSIONS[sid]
    # 先造一张「本轮已用过额度」的假账本，证明不是「没有候选」才没发。
    assert api.side_talk_candidates(rec, rec.engine, "cn")
    before = copy.deepcopy(rec.side_talks)
    assert api.ai_side_talk_round(rec, rec.engine, rec.clauses, before) == before
    monkeypatch.setenv("NEG_AI_SIDE_TALK", "1")
    assert api.ai_side_talk_enabled()
    assert api.ai_side_talk_round(rec, rec.engine, rec.clauses, before) == before  # 第 1 轮不发


def test_candidates_are_deterministic_and_avoid_redlines_and_existing_obligations():
    """候选按桥接价值降序、可复现；取值不踩任一方红线；不在已欠义务的条款上叠加。"""
    created = create_case()
    sid = created["session_id"]
    rec = api.SESSIONS[sid]
    first = api.side_talk_candidates(rec, rec.engine, "cn")
    again = api.side_talk_candidates(rec, rec.engine, "cn")
    assert first and first == again
    values = [item["value"] for item in first]
    assert values == sorted(values, reverse=True)
    assert all(value > 0 for value in values)

    clauses = {clause.get("name"): clause for clause in rec.engine.scenario["clauses"]}
    labels = api.side_talk_clause_labels(rec.engine.scenario)
    for candidate in first[:40]:
        assert candidate["counterparty"] in SIX and candidate["counterparty"] != "cn"
        for side, obligor in (
            ("proposer_owes", "cn"),
            ("counterparty_owes", candidate["counterparty"]),
        ):
            term = candidate["terms"][side]
            clause = clauses[labels[term["clause"]]]
            option = api._clause_option_value(clause, term["option"])
            assert not api.is_redline_violation(clause, option, obligor)
            if term["kind"] == "vote":
                assert term["stance"] == "yes"

    # 已经欠了义务的条款不再叠加：cn ↔ us 在 I1 上都有未结义务，这一对的候选里
    # 不该再出现 I1（换一对席位仍可以谈 I1——义务只约束欠它的那两方）。
    accepted_slip(rec, proposer="cn", counterparty="us",
                  proposer_owes={"kind": "propose", "clause": "I1", "option": "O1"},
                  counterparty_owes={"kind": "propose", "clause": "I1", "option": "O1"})
    after = api.side_talk_candidates(rec, rec.engine, "cn")
    for_us = [item for item in after if item["counterparty"] == "us"]
    assert for_us
    assert all(
        item["my_clause"] != "I1" and item["their_clause"] != "I1" for item in for_us
    )


def test_ai_soft_caps_and_shared_quotas_are_enforced():
    """AI 发起同样过 W8 四条额度 + 契约软上限（每局 8 / 同对 2）。"""
    created = create_case()
    sid = created["session_id"]
    rec = api.SESSIONS[sid]
    terms = api.side_talk_terms(
        {
            "proposer_owes": {"kind": "propose", "clause": "I4", "option": "O1"},
            "counterparty_owes": {"kind": "propose", "clause": "I5", "option": "O3"},
        },
        rec.engine.scenario,
    )
    # 每局 8 条：8 张 AI 单之后第 9 张被软上限挡下。8 张必须落在不同的对上，
    # 否则先撞「同一对 1 条未完成」那条（校验顺序是 总额度 → 每席每轮 → 同对
    # 未完成 → 同对同条款），验不到软上限本身。
    pairs = [
        ("us", "kr"), ("kr", "jp"), ("jp", "ru"), ("ru", "us"),
        ("cn", "kr"), ("cn", "jp"), ("cn", "ru"), ("us", "jp"),
    ]
    assert len(pairs) == dc.AI_INITIATED_SOFT_CAP
    ledger = [
        api.new_side_talk_slip(
            rec, slip_id=f"st-{index + 1:04d}",
            proposer=proposer, counterparty=counterparty,
            terms=terms, global_round=1,
        )
        for index, (proposer, counterparty) in enumerate(pairs)
    ]
    assert api.ai_side_talk_limit(
        ledger, proposer="cn", counterparty="us", terms=terms, global_round=2
    ) == "ai_session_cap"
    # 同对 2 条：同一对已有 2 张 AI 单（都不是开着谈判的），就不再发第 3 张。
    pair_ledger = []
    for index in range(dc.AI_INITIATED_PER_PAIR_CAP):
        slip = api.new_side_talk_slip(
            rec, slip_id=f"st-{index + 1:04d}", proposer="cn", counterparty="us",
            terms=terms, global_round=index + 1,
        )
        pair_ledger.append(dict(slip, status="rejected", reject_reason="declined"))
    assert api.ai_side_talk_limit(
        pair_ledger, proposer="cn", counterparty="us", terms=terms, global_round=3
    ) == "ai_pair_cap"
    # 每席每全局轮 1 次：与玩家同额，跨轮才重置。
    single = [
        api.new_side_talk_slip(
            rec, slip_id="st-0001", proposer="cn", counterparty="kr",
            terms=terms, global_round=4,
        )
    ]
    assert api.ai_side_talk_limit(
        single, proposer="cn", counterparty="us", terms=terms, global_round=4
    ) == "seat_round"
    assert api.ai_side_talk_limit(
        single, proposer="cn", counterparty="us", terms=terms, global_round=5
    ) == ""


# ---------------------------------------------------------------------------
# ② 回合边界的主动发起
# ---------------------------------------------------------------------------
def test_ai_initiates_at_the_first_hand_of_a_new_global_round_only():
    """第一轮不触发；跨过边界那一手也不触发；新轮第一手才发，且每轮不超过 N 张。"""
    created = create_case()
    sid = created["session_id"]
    assert created["side_talks"] == []
    assert (created["global_round"], created["clause_round"]) == (1, 1)

    advanced = advance_round(sid)
    # 边界那一手（上一轮最后一手）只推进轮次，不在同一个响应里发单。
    assert advanced["global_round"] == 2
    assert api.SESSIONS[sid].side_talks == []

    triggered = advance_one(sid)
    slips = ai_slips(sid)
    assert 0 < len(slips) <= api.AI_INITIATED_PER_ROUND_CAP, slips
    assert all(item["global_round_created"] == 2 for item in slips)
    assert all(item["status"] == "pending" for item in slips)
    assert all(item["initiated_by"] == "ai" for item in slips)
    # 发起方是 AI 席位，不是玩家自己的席位。
    assert all(item["proposer"] != "kp" for item in slips)
    assert sorted(link["state"] for link in triggered["side_talk_links"]) == [
        "negotiating"
    ] * len(slips)


def test_ai_initiated_slip_is_answered_by_the_other_ai_seat():
    """AI↔AI 的单不会永远挂着：轮到对方那一手时按三步应答（W9 记的缺口）。"""
    created = create_case()
    sid = created["session_id"]
    advance_round(sid)
    advance_one(sid)
    ai_pair = [
        item
        for item in ai_slips(sid)
        if "kp" not in (item["proposer"], item["counterparty"])
    ]
    assert ai_pair, api.SESSIONS[sid].side_talks
    target = ai_pair[0]
    for _ in range(12):
        current = api.SESSIONS[sid].side_talks
        stored = next(item for item in current if item["id"] == target["id"])
        if stored["status"] != "pending":
            break
        advance_one(sid)
    stored = next(
        item for item in api.SESSIONS[sid].side_talks if item["id"] == target["id"]
    )
    # 「不再挂着」= 被对方处置过：接受 / 还价 / 拒绝，或接受后当场把义务结算掉。
    assert stored["status"] in (
        "accepted", "countered", "rejected", "partially_settled", "settled"
    ), stored
    assert stored["history"][-1]["actor"] == stored["counterparty"]
    assert stored["history"][-1]["action"] in ("accept", "counter", "reject")


def test_ai_answers_a_player_initiated_slip_on_its_turn():
    """玩家发起的单也不用等自己：轮到对方（AI）那一手就按三步处置。"""
    created = create_case()
    sid = created["session_id"]
    response = talk(
        sid,
        {
            "action": "propose",
            "target": "cn",
            "terms": {
                # 朝方（玩家）承诺「正式提交 I3=70」，换来中方提交 I4=O1——
                # 对中方的收益是 70 已经打到理想值上限（60）之上，三步会走到接受；
                # 中方自己欠的那项（I4=O1）不踩它的红线。
                "proposer_owes": {"kind": "propose", "clause": "I3", "option": "70"},
                "counterparty_owes": {"kind": "propose", "clause": "I4", "option": "O1"},
            },
        },
        viewer="kp",
    )
    assert response.status_code == 200, response.text
    slip = api.SESSIONS[sid].side_talks[0]
    assert (slip["status"], slip["initiated_by"]) == ("pending", "player")

    # 建局后第一位是 cn，它这一手之前会先应答。接受之后同一手就把「提交 I4=O1」
    # 兑现了（读义务），所以状态可能是 accepted，也可能已经 partially_settled——
    # 两种都说明它没把这张单挂在「pending」上等人。
    advance_one(sid)
    answered = api.SESSIONS[sid].side_talks[0]
    assert answered["status"] in ("accepted", "partially_settled"), answered
    assert answered["history"][-1]["actor"] == "cn"
    assert answered["history"][-1]["action"] == "accept"
    assert answered["obligation_results"]["counterparty"] == "honored"


def test_cold_trust_rejects_without_entering_a_counter_offer():
    """门槛：``relationships[AI][发起方] < 35`` → 直接拒绝，不进还价（PRD §5.4 第 1 步）。"""
    created = create_case()
    sid = created["session_id"]
    rec = api.SESSIONS[sid]
    slip = accepted_slip(rec, proposer="kp", counterparty="cn")
    # 同一张单先退回 pending：这里要测的是「未接受时怎么应答」。
    rec.side_talks = [
        dict(item, status="pending", history=item["history"][:1])
        for item in rec.side_talks
    ]
    rec.relationships["cn"]["kp"] = 15
    ledger = api.ai_side_talk_answer(rec, rec.engine, "cn")
    answered = ledger[0]
    assert (answered["status"], answered["reject_reason"]) == ("rejected", "declined")
    assert answered["hands"] == 1  # 没有还价手
    assert answered["history"][-1]["action"] == "reject"


def test_answer_picks_a_counter_offer_when_the_deal_is_not_worth_it():
    """效用不足 → 还价加码（不是拒绝），手数 +1、朝向不换。"""
    created = create_case()
    sid = created["session_id"]
    rec = api.SESSIONS[sid]
    accepted_slip(
        rec,
        proposer="kp",
        counterparty="cn",
        # 中方拿到的 I2=O5 与现状同分（0.0 vs 0.0）→ 第 3 步「不改善处境」→ 还价加码；
        # 自己欠的 I4=O1 不踩本方红线。
        proposer_owes={"kind": "propose", "clause": "I2", "option": "O5"},
        counterparty_owes={"kind": "propose", "clause": "I4", "option": "O1"},
    )
    rec.side_talks = [
        dict(item, status="pending", history=item["history"][:1]) for item in rec.side_talks
    ]
    ledger = api.ai_side_talk_answer(rec, rec.engine, "cn")
    answered = ledger[0]
    assert answered["status"] == "countered", answered
    assert answered["hands"] == 2
    assert answered["turn"] == "proposer"
    assert answered["history"][-1]["actor"] == "cn"
    assert answered["history"][-1]["action"] == "counter"
    # 加码只改「对方欠」那一项（向朝方要一个对我更好、又不踩朝方红线的取值）。
    old = answered["history"][0]["terms"]["proposer_owes"]
    new = answered["terms"]["proposer_owes"]
    assert old["clause"] == new["clause"] == "I2"
    assert new["option"] != old["option"]
    assert answered["terms"]["counterparty_owes"] == {
        "kind": "propose", "clause": "I4", "option": "O1"
    }


def test_answer_rejects_instead_of_accepting_a_closed_target(monkeypatch):
    """目标条款已开票 → 只能拒绝（PRD §3.3 末条：失效的交易不能接受）。"""
    created = create_case()
    sid = created["session_id"]
    rec = api.SESSIONS[sid]
    accepted_slip(
        rec,
        proposer="kp",
        counterparty="cn",
        proposer_owes={"kind": "propose", "clause": "I4", "option": "O1"},
        counterparty_owes={"kind": "propose", "clause": "I3", "option": "70"},
    )
    rec.side_talks = [
        dict(item, status="pending", history=item["history"][:1]) for item in rec.side_talks
    ]
    rec.clauses[2] = dict(rec.clauses[2], status="voting", ballot_id="ballot-I3-v0")
    # 用桩把三步固定成「接受」，单独验目标关闭那一道闸。
    monkeypatch.setattr(api, "ai_side_talk_reply", lambda *a, **k: {"action": "accept", "terms": None})
    ledger = api.ai_side_talk_answer(rec, rec.engine, "cn")
    answered = ledger[0]
    assert (answered["status"], answered["reject_reason"]) == ("rejected", "declined")


def test_answer_turns_a_counter_into_a_reject_when_three_hands_are_used(monkeypatch):
    """第 3 手后只能接受或拒绝：还价意愿落成拒绝，不把单子挂到谈崩。"""
    created = create_case()
    sid = created["session_id"]
    rec = api.SESSIONS[sid]
    accepted_slip(rec, proposer="kp", counterparty="cn")
    rec.side_talks = [
        dict(item, status="pending", hands=dc.MAX_HANDS, history=item["history"][:1])
        for item in rec.side_talks
    ]
    monkeypatch.setattr(
        api, "ai_side_talk_reply",
        lambda *a, **k: {"action": "counter", "terms": {"proposer_owes": {"kind": "vote", "clause": "I1", "option": "O2", "stance": "yes"}, "counterparty_owes": {"kind": "propose", "clause": "I3", "option": "50"}}},
    )
    ledger = api.ai_side_talk_answer(rec, rec.engine, "cn")
    assert (ledger[0]["status"], ledger[0]["reject_reason"]) == ("rejected", "declined")
    assert ledger[0]["hands"] == dc.MAX_HANDS


def test_answer_is_idempotent():
    """已处置过的单再扫一遍不改任何东西（AI 应答没有第二条写入路径）。"""
    created = create_case()
    sid = created["session_id"]
    rec = api.SESSIONS[sid]
    accepted_slip(rec, proposer="kp", counterparty="cn")
    rec.side_talks = [
        dict(item, status="pending", history=item["history"][:1]) for item in rec.side_talks
    ]
    once = api.ai_side_talk_answer(rec, rec.engine, "cn")
    twice = api.ai_side_talk_answer(rec, rec.engine, "cn", once)
    assert once == twice


# ---------------------------------------------------------------------------
# ③ 读自身义务：提案 / 投票 / prompt
# ---------------------------------------------------------------------------
def test_vote_obligation_turns_a_no_into_a_yes():
    """票类义务：冻结文本正是约定的取值 → 投赞成（即使它对本方不如现状）。"""
    created = create_case()
    sid = created["session_id"]
    rec = api.SESSIONS[sid]
    accepted_slip(
        rec,
        proposer="kp",
        counterparty="cn",
        proposer_owes={"kind": "propose", "clause": "I4", "option": "O1"},
        counterparty_owes={"kind": "vote", "clause": "I1", "option": "O1", "stance": "yes"},
    )
    obligations = api.side_talk_own_obligations(rec, "cn")
    assert [row["kind"] for row in obligations] == ["vote"]
    scenario = rec.engine.scenario
    # cn 对 I1=O1 的评价（0.75）高于现状 O5（0.25）→ 默认也赞成；换 kp 那种才看得出开关。
    assert api.ai_ballot_value(scenario, "I1", "O1", "cn") == "yes"
    # kp 对 I1=O1 是「比现状差」的一票 → 没有义务时反对。
    assert api.ai_ballot_value(scenario, "I1", "O1", "kp") == "no"
    kp_obligations = [{
        "kind": "vote", "clause": "I1", "option": "O1", "other": "cn", "slip_id": "st-0002",
    }]
    assert api.ai_ballot_value(scenario, "I1", "O1", "kp", obligations=kp_obligations) == "yes"
    # 表决稿不含约定取值 → 与义务无关，仍按本方偏好投（此义务会记 released，不扣分）。
    assert api.ai_ballot_value(scenario, "I1", "O5", "kp", obligations=kp_obligations) == "yes"
    # 红线优先：us 对 I1=O2 是硬红线，即使有义务也不投赞成。
    us_obligations = [{
        "kind": "vote", "clause": "I1", "option": "O2", "other": "cn", "slip_id": "st-0003",
    }]
    assert api.ai_ballot_value(scenario, "I1", "O2", "us", obligations=us_obligations) == "no"


def test_propose_obligation_is_tabled_in_the_next_offline_action():
    """提案义务：这一手的正式报价必须带上约定取值（否则条款冻结即违约）。"""
    created = create_case()
    sid = created["session_id"]
    rec = api.SESSIONS[sid]
    accepted_slip(
        rec,
        proposer="kp",
        counterparty="cn",
        proposer_owes={"kind": "propose", "clause": "I4", "option": "O1"},
        counterparty_owes={"kind": "propose", "clause": "I3", "option": "70"},
    )
    obligations = api.side_talk_own_obligations(rec, "cn")
    assert [(row["kind"], row["clause"]) for row in obligations] == [("propose", "I3")]
    engine = api.restore_engine(rec.engine)
    flat, _warns = api._submit_ai_offline(rec, engine, "cn", "act-w16-1", obligations=obligations)
    patch = flat["offer_patch"]
    assert patch["能源与经济援助"]["option"] == 70
    assert "场下协议" in patch["能源与经济援助"]["note"]
    # 提交之后不再重复补：公开行动账本已经记过这一笔。
    assert api.side_talk_submitted(engine, "cn") >= {("I3", "70")}
    required, _forbidden = api.side_talk_obligation_patch(
        rec.engine.scenario, obligations, submitted=api.side_talk_submitted(engine, "cn")
    )
    assert required == {}


def test_inaction_obligation_strips_the_forbidden_option_from_the_patch():
    """不作为义务：补丁里不能再出现约定不提交的取值（判定只认「提交过这个选项」）。"""
    created = create_case()
    sid = created["session_id"]
    rec = api.SESSIONS[sid]
    # us 对 I4 的桥接值就是 O1；让 kp 欠「不提交 I4=O1」，us 的补丁里就不该有 I4=O1。
    accepted_slip(
        rec,
        proposer="cn",
        counterparty="kp",
        proposer_owes={"kind": "propose", "clause": "I4", "option": "O2"},
        counterparty_owes={"kind": "inaction", "clause": "I4", "option": "O1"},
    )
    obligations = api.side_talk_own_obligations(rec, "kp")
    assert [row["kind"] for row in obligations] == ["inaction"]
    bridge = offline_opponent.bridge_plan(rec.engine.scenario, 3)
    assert "核查与履约" in bridge, bridge
    required, forbidden = api.side_talk_obligation_patch(rec.engine.scenario, obligations)
    assert required == {}
    assert forbidden == [("核查与履约", "O1")]
    merged = api.merge_obligation_patch(bridge, required=required, forbidden=forbidden)
    assert "核查与履约" not in merged


def test_unmet_proposal_blocks_accepting_the_agreement(monkeypatch):
    """还欠着没提交的提案时不许签收口：先兑现，再收口。"""
    created = create_case()
    sid = created["session_id"]
    rec = api.SESSIONS[sid]
    accepted_slip(
        rec,
        proposer="kp",
        counterparty="cn",
        proposer_owes={"kind": "propose", "clause": "I4", "option": "O1"},
        counterparty_owes={"kind": "propose", "clause": "I3", "option": "70"},
    )
    obligations = api.side_talk_own_obligations(rec, "cn")
    engine = api.restore_engine(rec.engine)

    def explode(*args, **kwargs):
        raise AssertionError("还欠着提案义务就不该走到 accept 分支")

    monkeypatch.setattr(api, "auto_accept_ready", lambda *a, **k: True)
    monkeypatch.setattr(api, "build_auto_action", explode)
    flat, _warns = api._submit_ai_offline(rec, engine, "cn", "act-w16-2", obligations=obligations)
    assert flat["action_type"] in ("offer", "counter_offer")
    # 没有义务时才会走 accept 分支（证明上面的差异是义务造成的，不是策略本身）。
    with pytest.raises(AssertionError):
        api._submit_ai_offline(rec, api.restore_engine(rec.engine), "cn", "act-w16-3")


def test_online_prompt_carries_only_my_unsettled_obligations():
    """在线 prompt：只注入本方未结义务；对方私牌、信任分、结算细节一个字都不进。"""
    created = create_case()
    sid = created["session_id"]
    rec = api.SESSIONS[sid]
    accepted_slip(
        rec,
        proposer="kp",
        counterparty="cn",
        proposer_owes={"kind": "propose", "clause": "I4", "option": "O1"},
        counterparty_owes={"kind": "propose", "clause": "I3", "option": "70"},
    )
    messages = api._ai_messages_for(
        rec, rec.engine, "cn", obligations=api.side_talk_own_obligations(rec, "cn")
    )
    system = messages[0]["content"]
    assert "你的未结场下承诺" in system
    assert "能源与经济援助" in system and "I3" in system and "70" in system
    # 这一节自己不带任何私牌：对方的底线 / 权重 / BATNA 与信任分都不进这一段
    # （场景 prompt 本身有本方的红线与 BATNA，那是本方视角，与交易无关）。
    section = prompt_context.obligations_section(
        api.side_talk_own_obligations(rec, "cn")
    )
    assert "红线" not in section and "BATNA" not in section and "batna" not in section
    assert "信任" not in section
    assert "I4" not in section  # 对方欠的那一项也没写进去：只写本方必须做到的
    # 非参与者 / 无义务席位：prompt 里没有这一节。
    for actor in ("us", "kr", "jp", "ru"):
        other = api._ai_messages_for(
            rec, rec.engine, actor, obligations=api.side_talk_own_obligations(rec, actor)
        )
        assert "你的未结场下承诺" not in other[0]["content"], actor


def test_multiparty_prompt_describes_the_trade_slip_not_free_text():
    """Prompt 里的暗线措辞：三类可判定行动 + 已接受就是硬约束（不再是自由文本私聊）。"""
    created = create_case()
    rec = api.SESSIONS[created["session_id"]]
    section = prompt_context.multiparty_section(rec.engine.scenario, "cn")
    assert "交易单" in section
    assert "投票 / 提案 / 不作为" in section
    assert "不得承诺条款结果" in section
    assert "已接受的交易单是硬约束" in section
    # 双边场景不加这一节：旧 prompt 一个字不变。
    bilateral = create_case(player="cn", case_id="chip-2025")
    brec = api.SESSIONS[bilateral["session_id"]]
    assert prompt_context.multiparty_section(brec.engine.scenario, "cn") == ""


# ---------------------------------------------------------------------------
# ④ 离线整局：AI↔AI 真的谈成，且不无意违约
# ---------------------------------------------------------------------------
def test_offline_full_game_produces_ai_trades_without_unintended_breach():
    """离线整局：至少 1 条 AI 发起的交易、至少 1 条 AI↔AI 谈成，且零「无意违约」。"""
    created = create_case()
    sid = created["session_id"]
    baseline = copy.deepcopy(api.SESSIONS[sid].relationships)
    final = drive_to_terminal(sid)
    assert final["status"] == "ended", final
    rec = api.SESSIONS[sid]
    ledger = rec.side_talks

    ai_ledger = [item for item in ledger if item.get("initiated_by") == "ai"]
    assert ai_ledger, ledger
    ai_pairs = [
        item
        for item in ai_ledger
        if item["status"] in api.SIDE_TALK_ACCEPTED_STATUSES
        and "kp" not in (item["proposer"], item["counterparty"])
    ]
    assert ai_pairs, "整局没有一条 AI↔AI 谈成的交易"
    # 走的是同一套判定：结果都在契约词表里，结算事件是四类事件之一或终局兜底。
    for slip in ledger:
        for entry in slip["settlements"]:
            assert entry["result"] in dc.OBLIGATION_RESULTS
            assert entry["trigger"] in api.darkline_rules.JUDGMENT_TRIGGERS
            assert entry["slip_id"] == slip["id"]
    assert all(
        item["obligation_results"]["proposer"] != "pending"
        and item["obligation_results"]["counterparty"] != "pending"
        for item in ledger
        if item["status"] == "settled"
    )

    debrief = client.post(f"/session/{sid}/debrief")
    assert debrief.status_code == 200, debrief.text
    stats = debrief.json()["debrief"]["side_talk_stats"]
    assert stats["initiated"] == len(ledger) >= 1
    # 「不无意违约」：AI 读了自身义务，整局没有一条 broken（玩家席位没有接受过单）。
    assert stats["broken"] == 0, debrief.json()["debrief"]["side_talk_ledger"]
    # 关系矩阵与结算流水同源：建局初值 + 每次 honored/broken 的实际增减。
    expected = copy.deepcopy(baseline)
    for slip in ledger:
        for entry in slip["settlements"]:
            expected[entry["observer"]][entry["target"]] += (
                0 if entry["result"] == "released" else entry["after"] - entry["before"]
            )
    # 行动卡 12·17：沉默解读（成对信任）与具体承诺违约也会写关系矩阵。
    # 用同一套派生口径把这两类增减补进 expected，再与复盘投影比对。
    actors = api.session_actors(rec)
    history = api.action_history_view(
        rec.engine.public_state(rec.my_actor),
        rec.runtime,
        rec.my_actor,
        actors=actors,
        relationships=copy.deepcopy(expected),
        ended=True,
    )
    for event in history:
        silence = event.get("silence_record")
        if isinstance(silence, dict):
            target = event.get("actor")
            for observer, info in (silence.get("interpretations") or {}).items():
                delta = int(info.get("trust_delta") or 0)
                if delta and observer in expected and target in expected[observer]:
                    expected[observer][target] = max(0, min(100, expected[observer][target] + delta))
        commitment = event.get("commitment")
        if (
            isinstance(commitment, dict)
            and commitment.get("kind") == "specific"
            and commitment.get("status") == "broken"
        ):
            party = commitment.get("party")
            for observer in actors:
                if observer == party:
                    continue
                expected[observer][party] = max(
                    0,
                    min(100, expected[observer][party] + api.PLEDGE_BREACH_TRUST_DELTA),
                )
    assert debrief.json()["debrief"]["relationships"] == expected


def test_ai_round_is_skipped_for_bilateral_and_pure_auto_sessions():
    """D8：双边局与纯自动推演局不启暗线——AI 也不主动发起。"""
    bilateral = create_case(player="cn", case_id="chip-2025")
    brec = api.SESSIONS[bilateral["session_id"]]
    assert len(api.session_actors(brec)) == 2
    assert api.ai_side_talk_round(brec, brec.engine, brec.clauses, []) == []

    auto = create_case(player="cn", mode="auto")
    arec = api.SESSIONS[auto["session_id"]]
    assert arec.play_mode == "auto"
    assert api.ai_side_talk_round(arec, arec.engine, arec.clauses, []) == []


def test_ai_initiated_slips_survive_restore_and_fork():
    """账本落库与 fork 都带着 AI 发起的那几张（与玩家的单同一份形状）。"""
    created = create_case()
    sid = created["session_id"]
    advance_round(sid)
    advance_one(sid)
    slips = ai_slips(sid)
    assert slips
    api.SESSIONS.clear()
    restored = state_of(sid)
    assert [item["id"] for item in api.SESSIONS[sid].side_talks] == [
        item["id"] for item in slips
    ]
    assert all(item["initiated_by"] == "ai" for item in api.SESSIONS[sid].side_talks)
    fork = client.post(f"/session/{sid}/fork", json={"at_version": restored["version"]})
    assert fork.status_code == 200, fork.text
    child = api.SESSIONS[fork.json()["session_id"]]
    assert [item["id"] for item in child.side_talks] == [item["id"] for item in slips]


# ---------------------------------------------------------------------------
# ⑤ W17：darkline_used → E01
# ---------------------------------------------------------------------------
# 六方 2005 的 I1「弃核范围与时限」是 E01「朝美密约」唯一点名的条款：
#   · us / jp 的硬红线是 O2–O5，cn / kr / ru 的硬红线是 O4–O5，只有 O1 全员可接受；
#   · 但 O3「先冻结核计划」可以获得 cn + kp + kr + ru 四票（4/6 达标），
#     us / jp 投反对也不影响通过——这正是「朝美背着其他四方先冻结核计划」的形态。
# 所以 E01 的可达路径是：I1 冻结文本 = O3 → 表决通过 → 朝美各自签当前文本
# → 朝美接受一张场下交易 → 有人退场（WITHDRAWAL）。四条同时成立才命中 E01。
CLAUSE_I1 = "弃核范围与时限"


@pytest.fixture
def scripted_clause_offers(monkeypatch):
    """AI 席位每手对**当前条款**报桥接值：条款流程可复现，也不会提前 accept 收口。

    与 ``test_clause_mode.py`` 的同名夹具同一做法；本文件只在「要跑完一整条条款」
    的两条结局用例里用它，其余用例仍跑真实离线策略。
    """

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
        flat = api.ensure_offer_change(flat, engine, actor)
        api.submit_engine_action(engine, flat)
        return flat, [], False

    monkeypatch.setattr(api, "_run_ai_seat", run)


def offer_i1(state: dict, option: str = "O3") -> dict:
    """玩家席位对 I1 的正式报价（E01 要的冻结文本就靠它）。"""
    return {
        "client_action_id": f"w17-offer-{next(SEQ)}",
        "action_type": "offer",
        "offer_patch": {CLAUSE_I1: {"option": option, "note": "W17 结局用例报价"}},
        "conditions": [],
        "expected_effect": "",
        "public_message": "我方就弃核范围与时限给出方案。",
        "base_version": state["version"],
    }


def drive_i1_to_ballot(session_id: str, player: str = "ru", option: str = "O3") -> dict:
    """玩家每手对 I1 报 ``option``、其余席位自动推进，直到 I1 冻结开票。

    玩家必须是**最后一个行动**的席位（ru），最后一手报价才会成为冻结文本：
    ``/state.clause`` 的 ``draft_value`` 就是它。
    """
    for step in range(80):
        state = state_of(session_id, player)
        if state["clause"]["clause_phase"] != "negotiating":
            return state
        if state["turn"]["current"] == player:
            clause_round = int(state.get("clause_round") or 1)
            offered = option
            if clause_round % 2 == 0:
                # 偶数轮换一个合法且不同的声明；最后一轮（第 5 轮）仍报目标 O3，
                # 因为相对上一轮的立场确实是变化，会真正产生新版本。
                offered = "O1" if option != "O1" else "O2"
            response = client.post(
                f"/session/{session_id}/action", json=offer_i1(state, offered)
            )
        else:
            response = client.post(f"/session/{session_id}/auto_step")
        assert response.status_code == 200, response.text
    raise AssertionError(f"80 手内没有走到冻结：{state['clause']}")


def cast_ballot(session_id: str, votes: dict[str, str]) -> None:
    """逐席投票（一席一票、票绑 ballot），最后一票触发结算。"""
    state = state_of(session_id)
    ballot_id = state["clause"]["states"][0]["ballot_id"]
    for party, value in votes.items():
        response = client.post(
            f"/session/{session_id}/vote?viewer={party}",
            json={
                "party_id": party,
                "vote": value,
                "ballot_id": ballot_id,
                "client_action_id": f"w17-vote-{party}-{next(SEQ)}",
            },
        )
        assert response.status_code == 200, (party, response.text)


def advance_to_player_turn(session_id: str, player: str = "ru", max_steps: int = 10) -> dict:
    state = state_of(session_id, player)
    for _ in range(max_steps):
        if state["turn"]["current"] == player:
            return state
        response = client.post(f"/session/{session_id}/auto_step")
        assert response.status_code == 200, response.text
        state = state_of(session_id, player)
    raise AssertionError(f"{max_steps} 手内没有轮到玩家：{state['turn']}")


def sign_current_text(session_id: str, parties: tuple[str, ...]) -> None:
    """谈判期签署当前文本（旧语义）：只记版本，不终局。"""
    for party in parties:
        response = client.post(
            f"/session/{session_id}/sign?viewer={party}",
            json={
                "party_id": party,
                "agree": True,
                "client_action_id": f"w17-sign-{party}-{next(SEQ)}",
            },
        )
        assert response.status_code == 200, (party, response.text)


def propose_deal(
    session_id: str,
    proposer: str,
    counterparty: str,
    proposer_owes: dict | None = None,
    counterparty_owes: dict | None = None,
) -> dict:
    response = talk(
        session_id,
        {
            "action": "propose",
            "target": counterparty,
            "terms": {
                "proposer_owes": proposer_owes
                or {"kind": "propose", "clause": "I4", "option": "O1"},
                "counterparty_owes": counterparty_owes
                or {"kind": "propose", "clause": "I3", "option": "70"},
            },
            "client_action_id": f"w17-deal-{next(SEQ)}",
        },
        viewer=proposer,
    )
    assert response.status_code == 200, response.text
    return api.SESSIONS[session_id].side_talks[-1]


def accept_deal(session_id: str, party: str, slip_id: str) -> dict:
    response = talk(
        session_id,
        {
            "action": "accept",
            "slip_id": slip_id,
            "client_action_id": f"w17-accept-{next(SEQ)}",
        },
        viewer=party,
    )
    assert response.status_code == 200, response.text
    return response.json()


def walk_away(session_id: str, player: str = "ru") -> dict:
    state = state_of(session_id, player)
    assert state["turn"]["current"] == player, state["turn"]
    response = client.post(
        f"/session/{session_id}/action",
        json={
            "client_action_id": f"w17-walk-{next(SEQ)}",
            "action_type": "walk_away",
            "offer_patch": {},
            "conditions": [],
            "expected_effect": "",
            "public_message": "我方宣布退出本轮谈判。",
            "base_version": state["version"],
        },
    )
    assert response.status_code == 200, response.text
    return response.json()


def drive_to_e01(
    monkeypatch,
    *,
    proposer: str = "cn",
    counterparty: str = "us",
) -> tuple[str, dict]:
    """把六方局推到「I1=O3 已通过 + 双方已签文本 + 退场」的那一刻。

    返回（session_id，退场响应）。``proposer`` / ``counterparty`` 换成别的席位组合
    时，同一条路径只差「朝美接受过交易」这一个事实——用来验 E01 不误触发。
    """
    monkeypatch.setenv("NEG_AI_SIDE_TALK", "0")  # 账本只留本用例造的那一张单
    created = create_case(player="ru")
    sid = created["session_id"]

    frozen = drive_i1_to_ballot(sid)
    clause = frozen["clause"]["states"][0]
    assert clause["clause_id"] == "I1"
    assert clause["draft_value"] == "O3", clause
    # 4/6 通过：朝美日反对也够票——这是「先冻结核计划」的史实形态。
    cast_ballot(sid, {"cn": "yes", "kp": "yes", "kr": "yes", "ru": "yes",
                      "us": "no", "jp": "no"})
    settled = state_of(sid, "ru")
    assert settled["clause"]["states"][0]["status"] == "passed"
    assert settled["clause"]["states"][0]["final_value"] == "O3"
    assert settled["clause"]["current_clause_index"] == 1

    # 签名必须在「最后一次报价之后、退场之前」：报价会推进 current_version，
    # 而有效签署 = signatures[party] == current_version。
    advance_to_player_turn(sid, "ru")
    sign_current_text(sid, ("cn", "us"))
    slip = propose_deal(sid, proposer, counterparty)
    accepted = accept_deal(sid, counterparty, slip["id"])
    assert accepted["side_talks"][0]["status"] == "accepted"

    final = walk_away(sid, "ru")
    return sid, final


def test_cn_us_acceptance_writes_darkline_used_and_hits_e01(
    monkeypatch, scripted_clause_offers
):
    """朝美接受交易 → `darkline_used` 落库 → 退场 → E01「朝美密约」。

    同时钉住三件事：
    1. flag 在**接受那一刻**就写（不用等下一次结算 / 终局）；
    2. 它跟着存档走（清空内存重读仍在）；
    3. flag 不是结局开关——把 flag 去掉，同样一份终局状态只会落回 WALK_AWAY。
    """
    sid, final = drive_to_e01(monkeypatch)
    rec = api.SESSIONS[sid]

    assert rec.flags == ["darkline_used"]
    assert final["status"] == "ended"
    assert final["ending_id"] == "E01"
    assert rec.engine.state.terminal["type"] == "WITHDRAWAL"
    # 终局协议只含已锁定的 I1：条款没谈完也能读「本局到底约定了什么」。
    assert rec.engine.state.agreement is not None
    assert rec.engine.state.agreement.clauses == {
        CLAUSE_I1: {"option": "O3", "note": "本次表决通过，采用新文本"}
    }
    # 两条有效签署（cn / us）+ flag + I1=O3 + 退场 → 四条缺一不可。
    assert rec.signatures.get("cn") == rec.engine.state.current_version
    assert rec.signatures.get("us") == rec.engine.state.current_version

    # 存档：清空内存后重新读回，flag 与结局都还在。
    api.SESSIONS.clear()
    restored = state_of(sid)
    assert restored["ending_id"] == "E01"
    assert api.SESSIONS[sid].flags == ["darkline_used"]

    # flag 只是四个条件之一：去掉它，同一条终局只能落回 WALK_AWAY。
    bare = api.restore_engine(api.SESSIONS[sid].engine)
    bare.state.flags = [
        flag for flag in bare.state.flags if flag != api.DARKLINE_USED_FLAG
    ]
    fallback = api.resolve_ending(bare.state, bare.scenario, "WITHDRAWAL")
    assert fallback["id"] == "WALK_AWAY"


def test_other_pairs_do_not_write_the_flag_or_unlock_e01(
    monkeypatch, scripted_clause_offers
):
    """朝美之外任意两席接受交易：不写 flag，同一条退场路径仍然是 WALK_AWAY。"""
    sid, final = drive_to_e01(monkeypatch, proposer="cn", counterparty="jp")
    rec = api.SESSIONS[sid]
    assert api.DARKLINE_USED_FLAG not in rec.flags
    assert final["ending_id"] == "WALK_AWAY"
    assert rec.engine.state.terminal["type"] == "WITHDRAWAL"
    # 条款与签署条件其实都满足（I1=O3 + 两签），唯一缺的就是朝美那一笔：
    # 这正是「非朝美组合不得仅凭条款 / 签署误触发 E01」。
    assert rec.engine.state.agreement is not None
    assert rec.signatures.get("cn") == rec.engine.state.current_version


def test_darkline_used_requires_an_accepted_cn_us_deal():
    """flag 的判定只认「朝美 + 已接受」：被拒 / 谈崩 / 未回应 / 其他组合都不算。"""
    created = create_case()
    rec = api.SESSIONS[created["session_id"]]

    def slip(proposer, counterparty, status, results=None):
        terms = api.side_talk_terms(
            {
                "proposer_owes": {"kind": "propose", "clause": "I4", "option": "O1"},
                "counterparty_owes": {"kind": "propose", "clause": "I3", "option": "70"},
            },
            rec.engine.scenario,
        )
        entry = api.new_side_talk_slip(
            rec,
            slip_id=f"st-{next(SEQ):04d}",
            proposer=proposer,
            counterparty=counterparty,
            terms=terms,
            global_round=1,
        )
        entry["status"] = status
        entry["obligation_results"] = results or {
            "proposer": "pending",
            "counterparty": "pending",
        }
        return entry

    assert api.side_talk_darkline_used(slip("cn", "us", "accepted"))
    assert api.side_talk_darkline_used(slip("us", "cn", "partially_settled"))
    # 违约不撤销 flag：它表示「用过暗线」，不表示「守约」。
    assert api.side_talk_darkline_used(
        slip("cn", "us", "settled", {"proposer": "broken", "counterparty": "honored"})
    )
    for status in ("pending", "countered", "rejected", "expired"):
        assert not api.side_talk_darkline_used(slip("cn", "us", status)), status
    for other in ("kp", "kr", "jp", "ru"):
        assert not api.side_talk_darkline_used(slip("cn", other, "accepted")), other
        assert not api.side_talk_darkline_used(slip("us", other, "accepted")), other

    ledger = [
        slip("cn", "us", "rejected"),
        slip("cn", "us", "accepted"),
        slip("us", "kr", "accepted"),
    ]
    assert api.side_talk_used_flags([], ledger) == ["darkline_used"]
    assert api.side_talk_used_flags(["darkline_used"], []) == ["darkline_used"]
    # 只有「被拒的朝美单 + 别的组合」时不算用过暗线。
    assert api.side_talk_used_flags(["x"], [ledger[0], ledger[2]]) == ["x"]
    assert api.side_talk_used_flags(["x"], ledger) == ["x", "darkline_used"]


def test_ai_acceptance_writes_the_flag_on_its_own_turn(monkeypatch):
    """AI 席位在自己回合接受朝美单，flag 与账本同一次事务落库（不是只有 HTTP 路径）。"""
    created = create_case(player="ru")
    sid = created["session_id"]
    slip = propose_deal(sid, "cn", "us")
    assert api.SESSIONS[sid].flags == []

    # 三步判定换成确定性的「接受」：这里验的是接线，不是 AI 的三步。
    monkeypatch.setattr(
        api, "ai_side_talk_reply", lambda *a, **k: {"action": "accept", "terms": None}
    )
    for _ in range(6):
        if api.SESSIONS[sid].side_talks[0]["status"] != "pending":
            break
        response = client.post(f"/session/{sid}/auto_step")
        assert response.status_code == 200, response.text
    rec = api.SESSIONS[sid]
    # 同一手里 AI 既接受了单、又立刻把「提交 I3=70」兑现了，所以状态可能是
    # accepted 或 partially_settled——两种都说明账本与 flag 都已落地上。
    assert rec.side_talks[0]["status"] in ("accepted", "partially_settled"), rec.side_talks[0]
    assert rec.side_talks[0]["history"][-1] == {
        "global_round": 1,
        "actor": "us",
        "action": "accept",
    }
    assert rec.flags == ["darkline_used"]
    assert api.side_talk_used_flags([], rec.side_talks) == ["darkline_used"]

    api.SESSIONS.clear()
    restored = state_of(sid)
    assert api.SESSIONS[sid].flags == ["darkline_used"]
    # fork 带走的是同一本账与同一个 flag：两支不会一支算「用过」一支不算。
    fork = client.post(f"/session/{sid}/fork", json={"at_version": restored["version"]})
    assert fork.status_code == 200, fork.text
    child = api.SESSIONS[fork.json()["session_id"]]
    assert child.flags == ["darkline_used"]

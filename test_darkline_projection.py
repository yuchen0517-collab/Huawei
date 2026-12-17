"""阶段十（W12 / W13）：``/state.side_talk_links`` 投影、精度隔离与复盘账本。

对应《暗线_阶段划分_1211.md》§3.4 / §10 W12–W13 与《暗线_PRD_1211.md》
§7.3 / §9.1 / §9.2 / §9.5 / §11.2「隔离 4 + 回归 2」。本文件只测**投影层**：

契约（3 条里的 2 条，第 1 条 ``/side_talk`` 错误码已在 ``test_darkline_state.py``）：

- ``side_talk_links`` 形状 = ``[{a, b, state}]``，六席拿到的数组完全相同；
- 两档 ``negotiating`` / ``closed``，同对多单取 ``negotiating`` 优先；
- 只含当前 ``global_round``：按 ``global_round_created`` 过滤，跨条款不清空、
  跨轮清空，序号取自 ``actors`` 的下标（与谁先发起无关，稳定可断言）；
- 条目里没有任何交易内容（没有 id / terms / clause / option / 结果 / 拒因）。

隔离（4 条）：

- 交易内容不进非参与者 ``/state``（只有 links 那一行公开）；
- 不进非参与者 prompt（复用 ``test_isolation.py`` 的私牌哨兵方式）；
- 不进公开日志 / 公开行动账本（``public_events`` / ``action_history``）；
- 其他主体之间只有 ``cold/neutral/warm``，不出现精确分值、变化量或 ``null``，
  且「自己一行 = 我方信任谁 / 自己一列 = 谁信任我方」不得取反。

回归（2 条）：

- ``fork`` 后两支账本各自投影（子会话拒单不影响父会话的线）；
- 跨条款后 ``global_round`` 连续递增、关系图不串轮（旧轮的线不会跟着新条款复活）。

复盘（W13，PRD §9.5 / S-8）：

- ``debrief.side_talk_ledger`` 是全量账本（含被拒绝 / 谈崩的单，含玩家没参加的
  每一笔），每笔带双方义务、各自结果、判定事件与信任变化；
- ``debrief.side_talk_stats`` 三个数全部从账本现算：发起数（含被拒）、转化率
  （accepted ÷ 发起数）、违约数（``obligation_results`` 里 ``broken`` 的义务数）；
- ``debrief.relationships`` 是终局后的完整 N×N 精确矩阵（不再按 viewer 裁剪），
  与 ``/state`` 的自己一行一列同源、与逐笔结算的 ``before / after`` 对得上；
- 旧自由文本记录不进账本、不计数（没有状态机，与 W12 的 links 同口径）。

刻意不测：界面与浏览器 e2e（W14–W15）、AI 主动发起（W16）。
"""

from __future__ import annotations

import copy
import itertools
import json

import pytest
from fastapi.testclient import TestClient

import api
import clause_flow
import darkline_contract as dc
import offline_opponent

client = TestClient(api.app, raise_server_exceptions=False)
SIX = ["cn", "us", "kp", "kr", "jp", "ru"]
VOTE_TERM = {"kind": "vote", "clause": "I1", "option": "O2", "stance": "yes"}
PROPOSE_TERM = {"kind": "propose", "clause": "I3", "option": "40"}
#: 只存在于交易单里的哨兵：用来证明「它确实在参与者的投影里」，
#: 同时证明非参与者 / prompt / 公开账本里一个字节都没有。
SENTINEL = "DARKLINE_SIDE_TALK_SENTINEL"


@pytest.fixture(autouse=True)
def clean_env(monkeypatch, tmp_path):
    monkeypatch.setenv("NEG_OFFLINE", "1")
    monkeypatch.delenv("DEEPSEEK_API_KEY", raising=False)
    monkeypatch.setenv("NEG_SESSION_STORE_DIR", str(tmp_path))
    # 事件卡会随机改指数，进而让离线 AI 的报价漂移；本条只测投影，固定关掉。
    monkeypatch.setenv("NEG_EVENT_PROB", "0")
    api.SESSIONS.clear()
    api.FORK_LEDGER.clear()
    yield
    api.SESSIONS.clear()
    api.FORK_LEDGER.clear()


# ---------------------------------------------------------------------------
# 夹具与短手
# ---------------------------------------------------------------------------
#: 推进一手用的意图号：全局递增，避免同一测试里两段循环撞上幂等账本。
_STEP_SEQ = itertools.count(1)


def create_case(player: str = "cn", case_id: str = "sixparty-2005") -> dict:
    response = client.post("/session", json={
        "case_id": case_id,
        "player_seat": player,
        "mode": "join",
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


def state_of(session_id: str, viewer: str = "") -> dict:
    suffix = f"?viewer={viewer}" if viewer else ""
    response = client.get(f"/session/{session_id}/state{suffix}")
    assert response.status_code == 200, response.text
    return response.json()


def links_of(session_id: str, viewer: str = "") -> list[dict]:
    return state_of(session_id, viewer)["side_talk_links"]


def propose_one(session_id: str, target: str = "kp", viewer: str = "") -> dict:
    response = talk(
        session_id, {"action": "propose", "target": target, "terms": terms()}, viewer=viewer
    )
    assert response.status_code == 200, response.text
    return response.json()["side_talks"][-1]


def _statement() -> dict:
    """玩家席位只表态的一手：不改任何条款取值，因此只会走到第 5 轮上限冻结。"""
    return {
        "client_action_id": f"w12-{next(_STEP_SEQ)}",
        "action_type": "statement",
        "card_id": "public_pledge",
        "card_payload": {"text": "我方愿继续对表。"},
        "offer_patch": {},
        "conditions": [],
        "expected_effect": "",
        "public_message": "我方注意到各方表态，愿继续在现有框架下磋商。",
    }


def advance_one(session_id: str, player: str = "cn") -> dict:
    """推进一手：轮到玩家席位就表态，其余席位走 ``/auto_step``。"""
    state = state_of(session_id, player)
    current = state["turn"]["current"]
    assert current is not None, state["clause"]
    if current == player:
        body = _statement()
        body["base_version"] = state["version"]
        response = client.post(f"/session/{session_id}/action", json=body)
    else:
        response = client.post(f"/session/{session_id}/auto_step")
    assert response.status_code == 200, response.text
    return response.json()


def advance_round(session_id: str, player: str = "cn", max_steps: int = 40) -> dict:
    """推到下一个全局轮边界（切条款不清零，读 ``global_round``）。"""
    start = state_of(session_id, player)["global_round"]
    for _ in range(max_steps):
        state = advance_one(session_id, player)
        if state["global_round"] > start:
            return state
    raise AssertionError(f"{max_steps} 手内没有跨过全局轮边界")


def converge_clause(session_id: str, player: str = "cn", max_steps: int = 8) -> dict:
    """全员对表到桥接值，把当前条款提前冻结（比逐轮表态快 5 倍）。"""
    rec = api.SESSIONS[session_id]
    index = rec.current_clause_index
    name = clause_flow.clause_names(rec.engine.scenario)[index]
    bridge = offline_opponent.bridge_plan(
        rec.engine.scenario, len(rec.engine.scenario["clauses"])
    )[name]["option"]
    state = state_of(session_id, player)
    for _ in range(max_steps):
        if state["status"] != "active" or state["clause"]["clause_phase"] != "negotiating":
            return state
        if state["turn"]["current"] == player:
            response = client.post(f"/session/{session_id}/action", json={
                "client_action_id": f"w12-offer-{next(_STEP_SEQ)}",
                "base_version": state["version"],
                "action_type": "offer",
                "card_id": None,
                "offer_patch": {name: {"option": bridge, "note": "对表"}},
                "conditions": [],
                "expected_effect": "推进共同文本",
                "public_message": "我方就当前条款给出方案。",
            })
        else:
            response = client.post(f"/session/{session_id}/auto_step")
        assert response.status_code == 200, response.text
        state = response.json()
    raise AssertionError(f"{max_steps} 手内没有把条款推到冻结：{state['clause']}")


def settle_clause(session_id: str, value: str = "yes") -> dict:
    """六席各投一票把当前表决投完（结算即锁定），返回结算后的 ``/state``。"""
    state = state_of(session_id)
    index = state["clause"]["current_clause_index"]
    ballot_id = state["clause"]["states"][index]["ballot_id"]
    assert ballot_id, state["clause"]["states"][index]
    response = None
    for party in SIX:
        response = client.post(
            f"/session/{session_id}/vote?viewer={party}",
            json={
                "party_id": party,
                "vote": value,
                "ballot_id": ballot_id,
                "client_action_id": f"w12-vote-{next(_STEP_SEQ)}",
            },
        )
        assert response.status_code == 200, (party, response.text)
    return response.json()


# ---------------------------------------------------------------------------
# 复盘（W13）：终局闸门、全量账本、三统计、完整矩阵
# ---------------------------------------------------------------------------
def debrief_of(session_id: str) -> dict:
    """终局后的复盘体（只返回 ``debrief`` 那一层）。"""
    response = client.post(f"/session/{session_id}/debrief")
    assert response.status_code == 200, response.text
    return response.json()["debrief"]


def start_deal(session_id: str, proposer: str, target: str, deal: dict) -> dict:
    """以 ``proposer`` 视角发起一张单，返回刚落账的那一笔（存储形状）。"""
    response = talk(
        session_id,
        {"action": "propose", "target": target, "terms": deal},
        viewer=proposer,
    )
    assert response.status_code == 200, response.text
    return response.json()["side_talks"][-1]


def drive_to_terminal(session_id: str, player: str = "cn", max_steps: int = 400) -> dict:
    """把一局推到底：逐条款「收敛 → 冻结 → 全席投票」→ 最终确认 → 全席签署。

    每一手都是真实的 ``/action`` / ``/auto_step`` / ``/vote`` / ``/sign``，双边与
    六方共用：双边没有 ``turn`` 投影，一次 ``/action`` 就把双方各一手都提交了。
    离线 AI 可能在条款谈完之前直接 ``accept`` 收口（W5 记录的 legacy 旁路），
    所以每一步之后都看 ``status``，不假设一定走满全部条款。
    """
    rec = api.SESSIONS[session_id]
    actors = api.session_actors(rec)
    scenario = rec.engine.scenario
    names = clause_flow.clause_names(scenario)
    bridge = offline_opponent.bridge_plan(scenario, len(scenario["clauses"]))
    state = state_of(session_id, player)
    toggle = {"n": 0}
    for _ in range(max_steps):
        if state["status"] != "active":
            return state
        phase = state["clause"]["clause_phase"]
        if phase == "negotiating":
            name = names[state["clause"]["current_clause_index"]]
            turn = (state.get("turn") or {}).get("current")
            if turn is not None and turn != player:
                response = client.post(f"/session/{session_id}/auto_step")
            else:
                value = bridge[name]["option"]
                if toggle["n"] % 2 == 1:
                    clause_def = next(
                        (clause for clause in scenario.get("clauses") or [] if clause.get("name") == name),
                        {},
                    )
                    if clause_def.get("type") == "numeric":
                        low, high = clause_def.get("range") or [0, 0]
                        step = clause_def.get("step") or 1
                        for candidate in (value + step, value - step):
                            if (
                                low <= candidate <= high
                                and not api.is_redline_violation(clause_def, candidate, player)
                            ):
                                value = candidate
                                break
                    else:
                        ids = [
                            option.get("id")
                            for option in clause_def.get("options") or []
                            if isinstance(option, dict) and option.get("id") is not None
                        ]
                        if value in ids:
                            index = ids.index(value)
                            ordered = ids[index + 1 :] + ids[: index + 1]
                            for candidate in ordered:
                                if candidate != value and not api.is_redline_violation(
                                    clause_def, candidate, player
                                ):
                                    value = candidate
                                    break
                toggle["n"] += 1
                response = client.post(f"/session/{session_id}/action", json={
                    "client_action_id": f"w13-offer-{next(_STEP_SEQ)}",
                    "base_version": state["version"],
                    "action_type": "offer",
                    "card_id": None,
                    "offer_patch": {name: {"option": value, "note": "对表"}},
                    "conditions": [],
                    "expected_effect": "推进共同文本",
                    "public_message": "我方就当前条款给出方案。",
                })
        elif phase == "voting":
            index = state["clause"]["current_clause_index"]
            ballot_id = state["clause"]["states"][index]["ballot_id"]
            assert ballot_id, state["clause"]["states"][index]
            response = None
            for party in actors:
                response = client.post(
                    f"/session/{session_id}/vote?viewer={party}",
                    json={
                        "party_id": party,
                        "vote": "yes",
                        "ballot_id": ballot_id,
                        "client_action_id": f"w13-vote-{next(_STEP_SEQ)}",
                    },
                )
                assert response.status_code == 200, (party, response.text)
        else:  # final_review / signing：全席签署（同一表态重复提交是幂等的）
            response = None
            for party in actors:
                response = client.post(
                    f"/session/{session_id}/sign?viewer={party}",
                    json={"party_id": party, "agree": True},
                )
                assert response.status_code == 200, (party, response.text)
        assert response.status_code == 200, response.text
        state = response.json()
    raise AssertionError(f"{max_steps} 手内没有走到终局：{state['clause']}")


# ---------------------------------------------------------------------------
# 契约：形状、两档、只亮当前轮
# ---------------------------------------------------------------------------
def test_links_are_identical_for_all_six_seats_and_carry_no_content():
    """六席各拿一份**完全相同**的 ``side_talk_links``，且只有 a / b / state 三个键。"""
    created = create_case()
    sid = created["session_id"]
    assert created["side_talk_links"] == []

    slip = propose_one(sid)
    expected = [{"a": "cn", "b": "kp", "state": "negotiating"}]
    for viewer in SIX:
        assert links_of(sid, viewer) == expected, viewer
        # 参与者与非参与者的图完全一致：图是公开的，内容不是。
        assert state_of(sid, viewer)["side_talk_links"] == links_of(sid)
        # 两档状态是词表里的取值（前端不新增第三档）。
        assert {link["state"] for link in expected} <= set(api.SIDE_TALK_LINK_STATES)

    serialized = json.dumps(expected, ensure_ascii=False)
    for hidden in (
        slip["id"],
        "terms",
        "clause",
        "option",
        "vote",
        "propose",
        "inaction",
        "I1",
        "I3",
        "O2",
        "40",
        "reject_reason",
        "obligation_results",
        "settlements",
    ):
        assert hidden not in serialized, hidden


def test_links_take_pair_order_from_actors_and_prefer_negotiating():
    """朝向取 ``actors`` 下标（谁先发起不影响 a/b），同对多单时 ``negotiating`` 优先。"""
    created = create_case()
    sid = created["session_id"]

    # kp 反向发起：参与者是 [kp, cn]，图上仍按 actors 顺序写成 cn → kp。
    response = talk(
        sid, {"action": "propose", "target": "cn", "terms": terms()}, viewer="kp"
    )
    assert response.status_code == 200, response.text
    slip = response.json()["side_talks"][-1]
    assert slip["proposer"] == "kp" and slip["counterparty"] == "cn"
    assert links_of(sid, "us") == [{"a": "cn", "b": "kp", "state": "negotiating"}]

    # 拒掉 → 同一对变 closed（本轮还有这张已结束的单）。
    response = talk(sid, {"action": "reject", "slip_id": slip["id"]}, viewer="cn")
    assert response.status_code == 200, response.text
    assert links_of(sid, "us") == [{"a": "cn", "b": "kp", "state": "closed"}]

    # 同一对再来一张（同轮 kp 的发起额度已用完，换 cn 发起）：同对多单只出一条线，
    # 且 negotiating 压过 closed——否则刚谈崩一张就会把还在谈的那条提前熄灭。
    response = talk(
        sid, {"action": "propose", "target": "kp", "terms": terms()}, viewer="cn"
    )
    assert response.status_code == 200, response.text
    assert len(api.SESSIONS[sid].side_talks) == 2
    assert links_of(sid, "us") == [{"a": "cn", "b": "kp", "state": "negotiating"}]

    # 再开一对：按 (min, max) 下标稳定排序，cn-kp 在 us-ru 之前。
    response = talk(
        sid, {"action": "propose", "target": "ru", "terms": terms()}, viewer="us"
    )
    assert response.status_code == 200, response.text
    assert links_of(sid, "jp") == [
        {"a": "cn", "b": "kp", "state": "negotiating"},
        {"a": "us", "b": "ru", "state": "negotiating"},
    ]


def test_links_only_light_the_current_global_round():
    """跨轮清空、下一轮重新发起再亮——过滤键是 ``global_round_created``。"""
    created = create_case()
    sid = created["session_id"]
    slip = propose_one(sid)
    assert links_of(sid, "us") == [{"a": "cn", "b": "kp", "state": "negotiating"}]

    response = talk(sid, {"action": "reject", "slip_id": slip["id"]}, viewer="kp")
    assert response.status_code == 200, response.text
    assert links_of(sid, "us")[0]["state"] == "closed"

    advanced = advance_round(sid)
    assert advanced["global_round"] == 2
    # 上一轮的单还在账本里（closed），但图上必须清空——否则线会永远亮着。
    assert [item["status"] for item in api.SESSIONS[sid].side_talks] == ["rejected"]
    assert advanced["side_talk_links"] == []
    assert links_of(sid, "us") == []

    # 新轮重新发起：额度按轮重置，图上重新亮。
    fresh = propose_one(sid)
    assert fresh["global_round_created"] == 2
    assert links_of(sid, "us") == [{"a": "cn", "b": "kp", "state": "negotiating"}]


def test_links_depend_on_the_global_round_not_the_clause():
    """切条款但全局轮未推进时不得误判为新轮：投影只吃 global_round。

    W2 起 ``clause_round`` / ``current_clause_index`` 与会话一起下发；关系图若拿它们
    当锚点，切条款（``clause_round`` 归 1）就会把「第 2 轮谈的线」算成第 1 轮。
    这里直接喂纯函数：条款维度全变、全局轮不变，线必须还在。
    """
    slip = {
        "id": "st-0001",
        "proposer": "cn",
        "counterparty": "kp",
        "status": "countered",
        "global_round_created": 3,
        "clause_created": "I1",
        "clause_round": 5,
        "current_clause_index": 0,
        "terms": terms(),
        "obligation_results": {"proposer": "pending", "counterparty": "pending"},
        "hands": 2,
        "turn": "counterparty",
        "history": [],
        "settlements": [],
    }
    assert api.side_talk_links(SIX, [slip], 3) == [
        {"a": "cn", "b": "kp", "state": "negotiating"}
    ]
    # 条款维度整体翻页，全局轮还停在 3：线不灭。
    moved = dict(slip, clause_created="I2", clause_round=1, current_clause_index=3)
    assert api.side_talk_links(SIX, [moved], 3) == [
        {"a": "cn", "b": "kp", "state": "negotiating"}
    ]
    # 全局轮一变，任何条款维度都救不回来。
    assert api.side_talk_links(SIX, [moved], 4) == []


def test_links_ignore_legacy_and_unknown_records():
    """旧自由文本记录 / 认不出状态的记录不进场下关系图（没有轮次锚点）。"""
    legacy = {"participants": ["cn", "kp"], "text": "旧自由文本暗线"}
    unknown = {
        "proposer": "cn",
        "counterparty": "kp",
        "status": "whatever",
        "global_round_created": 1,
    }
    assert api.side_talk_links(SIX, [legacy, unknown], 1) == []
    assert api.side_talk_links(SIX, [], 1) == []
    assert api.side_talk_links(SIX, None, 1) == []


def test_history_keeps_all_global_rounds_while_links_only_show_current():
    """暗线历史页要回看整局：换轮后关系图清空，历史不能跟着丢旧轮。"""
    created = create_case()
    sid = created["session_id"]
    slip = propose_one(sid)
    assert talk(sid, {"action": "reject", "slip_id": slip["id"]}, viewer="kp").status_code == 200
    advanced = advance_round(sid)
    assert advanced["global_round"] == 2
    # 第 2 轮重新发起一张：历史里第 1 轮那张必须还在。
    fresh = propose_one(sid)
    assert fresh["global_round_created"] == 2

    for viewer in ("us", "kr", "jp", "ru"):
        payload = state_of(sid, viewer)
        assert payload["side_talk_links"] == [
            {"a": "cn", "b": "kp", "state": "negotiating"}
        ], viewer
        assert payload["side_talk_history"] == [
            {"a": "cn", "b": "kp", "round": 1, "state": "closed"},
            {"a": "cn", "b": "kp", "round": 2, "state": "negotiating"},
        ], viewer
        # 历史条目仍然只有「谁 / 哪轮 / 什么状态」：没有交易单 id 与正文。
        for entry in payload["side_talk_history"]:
            assert set(entry) == {"a", "b", "round", "state"}
        serialized = json.dumps(payload["side_talk_history"], ensure_ascii=False)
        assert fresh["id"] not in serialized


def test_history_projection_ignores_legacy_and_unknown_records():
    legacy = {"participants": ["cn", "kp"], "text": "旧自由文本暗线"}
    unknown = {
        "proposer": "cn",
        "counterparty": "kp",
        "status": "whatever",
        "global_round_created": 1,
    }
    assert api.side_talk_history(SIX, [legacy, unknown]) == []
    assert api.side_talk_history(SIX, []) == []
    assert api.side_talk_history(SIX, None) == []


# ---------------------------------------------------------------------------
# 隔离（1 / 3 / 4）：内容、日志、精度
# ---------------------------------------------------------------------------
def test_non_participant_state_has_links_but_no_trade_content():
    """非参与者只拿到图，拿不到任何交易内容；参与双方才看得见全文。"""
    created = create_case()
    sid = created["session_id"]
    slip = propose_one(sid)
    # 哨兵写进 history 的自由字段（validate_slip 只校验对象数组，不限制内部键）：
    # 参与者看得见，才能证明下面「看不见」不是因为它压根没进投影。
    rec = api.SESSIONS[sid]
    rec.side_talks[0]["history"][0]["note"] = SENTINEL
    assert dc.validate_slip(rec.side_talks[0]) == rec.side_talks[0]

    for viewer in ("cn", "kp"):
        payload = state_of(sid, viewer)
        assert [item["id"] for item in payload["side_talks"]] == [slip["id"]]
        assert SENTINEL in json.dumps(payload, ensure_ascii=False), viewer

    expected_links = [{"a": "cn", "b": "kp", "state": "negotiating"}]
    for viewer in ("us", "kr", "jp", "ru"):
        payload = state_of(sid, viewer)
        assert payload["side_talks"] == [], viewer
        assert payload["side_talk_links"] == expected_links, viewer
        serialized = json.dumps(payload, ensure_ascii=False)
        assert SENTINEL not in serialized, viewer
        assert slip["id"] not in serialized, viewer
        # 交易正文的三个必填字段不会以「这条单」的身份出现：条款定义本身是公开的，
        # 但投影里不该有任何一处把「cn 欠 kp 什么」写出来。
        assert '"terms"' not in serialized, viewer
        assert '"obligation_results"' not in serialized, viewer
        assert '"settlements"' not in serialized, viewer


def test_public_log_and_action_history_leave_no_trace(caplog):
    """公开行动账本、公开事件与日志里不写「谁和谁在场下谈了什么」。"""
    caplog.set_level("DEBUG")
    created = create_case()
    sid = created["session_id"]
    slip = propose_one(sid)
    api.SESSIONS[sid].side_talks[0]["history"][0]["note"] = SENTINEL
    # 再走一手真实行动，让日志 / 序列化路径都被跑过一遍。
    advance_one(sid)

    engine = api.SESSIONS[sid].engine
    public = json.dumps(engine.state.public_events, ensure_ascii=False)
    assert slip["id"] not in public
    assert SENTINEL not in public
    assert "场下" not in public and "side_talk" not in public

    state = state_of(sid, "us")
    serialized = json.dumps(state, ensure_ascii=False)
    assert slip["id"] not in serialized
    assert SENTINEL not in serialized
    for entry in state["action_history"]:
        assert "场下" not in json.dumps(entry, ensure_ascii=False)
    assert SENTINEL not in caplog.text


def test_prompt_for_other_seats_never_contains_the_deal():
    """非参与者的 prompt 里不出现交易内容（复用私牌隔离的哨兵断言方式）。"""
    created = create_case()
    sid = created["session_id"]
    propose_one(sid)
    rec = api.SESSIONS[sid]
    rec.side_talks[0]["history"][0]["note"] = SENTINEL

    for actor in ("us", "kr", "jp", "ru"):
        messages = api._ai_messages_for(rec, rec.engine, actor)
        serialized = json.dumps(messages, ensure_ascii=False)
        assert SENTINEL not in serialized, actor
        assert rec.side_talks[0]["id"] not in serialized, actor
        for message in messages:
            assert message["role"] in ("system", "user")
            assert message["content"]
    # 参与者的 prompt 本期也不注入交易内容（W16 才注入「未结义务摘要」），
    # 但这里只钉「非参与者不许有」，避免提前把 W16 的口径写死。
    assert SENTINEL not in json.dumps(
        api._ai_messages_for(rec, rec.engine, "cn"), ensure_ascii=False
    )


def test_own_row_and_column_are_exact_while_other_pairs_show_only_levels():
    """自己一行 / 一列精确、不取反；其他主体之间只有定性等级，且不泄露分值。"""
    created = create_case()
    sid = created["session_id"]
    rec = api.SESSIONS[sid]
    baseline = api.initial_relationships(SIX, rec.relationships)
    # 案例自带初始值：cn→kp 55、kp→cn 50。改完是 75 / 10 —— 朝向不同、等级不同，
    # 才能验「自己一行 = 我方信任谁、自己一列 = 谁信任我方」没有取反。
    api.change_relationship(rec, "kp", "cn", -40)
    api.change_relationship(rec, "cn", "kp", +20)
    cn_kp = baseline["cn"]["kp"] + 20
    kp_cn = baseline["kp"]["cn"] - 40
    assert (cn_kp, kp_cn) == (75, 10)

    cn_view = state_of(sid, "cn")
    assert cn_view["relationships"]["kp"] == cn_kp  # 我方信任谁
    assert cn_view["relationships_incoming"]["kp"] == kp_cn  # 谁信任我方
    kp_view = state_of(sid, "kp")
    assert kp_view["relationships"]["cn"] == kp_cn
    assert kp_view["relationships_incoming"]["cn"] == cn_kp

    us_view = state_of(sid, "us")
    # 第三方那一行 / 一列仍是它自己的精确值（案例初始值），绝不能混入 cn↔kp 的分值。
    assert us_view["relationships"] == baseline["us"]
    assert us_view["relationships_incoming"] == {
        observer: baseline[observer]["us"] for observer in SIX if observer != "us"
    }
    # 其他主体之间只有等级；等级矩阵是完整 N×N（对角当「—」）。
    levels = us_view["relationship_levels"]
    assert set(levels) == set(SIX)
    for observer in SIX:
        assert set(levels[observer]) == set(SIX)
        for target in SIX:
            if observer == target:
                assert levels[observer][target] is None
            else:
                assert levels[observer][target] in ("cold", "neutral", "warm")
    assert levels["cn"]["kp"] == "warm"
    assert levels["kp"]["cn"] == "cold"
    # 变化量只属于自己那一行 / 一列：第三方的 deltas 里没有 cn↔kp 的增减。
    assert us_view["relationship_deltas"] == {"outgoing": {}, "incoming": {}}


@pytest.mark.parametrize(
    "value, level",
    [(0, "cold"), (34, "cold"), (35, "neutral"), (64, "neutral"), (65, "warm"), (100, "warm")],
)
def test_level_boundaries_show_up_in_the_public_matrix(value, level):
    """34 / 35 / 64 / 65 的边界归入较高一档，且对第三方只以等级出现。"""
    created = create_case()
    sid = created["session_id"]
    rec = api.SESSIONS[sid]
    rec.relationships["cn"]["kp"] = value
    levels = state_of(sid, "us")["relationship_levels"]
    assert levels["cn"]["kp"] == level
    # 反方向（kp→cn）仍是默认 50 → neutral，不因 cn→kp 的高分被带偏。
    assert levels["kp"]["cn"] == "neutral"


# ---------------------------------------------------------------------------
# 回归：fork 两支独立、跨条款不串轮
# ---------------------------------------------------------------------------
def test_fork_keeps_two_independent_links():
    """子会话拒单 → 子会话的线 closed；父会话仍 negotiating（深拷贝不回退）。"""
    created = create_case()
    sid = created["session_id"]
    slip = propose_one(sid)
    parent_state = state_of(sid)
    fork = client.post(
        f"/session/{sid}/fork", json={"at_version": parent_state["version"]}
    )
    assert fork.status_code == 200, fork.text
    child_id = fork.json()["session_id"]
    assert fork.json()["side_talk_links"] == [
        {"a": "cn", "b": "kp", "state": "negotiating"}
    ]

    response = talk(child_id, {"action": "reject", "slip_id": slip["id"]}, viewer="kp")
    assert response.status_code == 200, response.text
    assert response.json()["side_talk_links"] == [{"a": "cn", "b": "kp", "state": "closed"}]
    # 父会话的账本与图都不受子会话影响。
    assert api.SESSIONS[sid].side_talks[0]["status"] == "pending"
    assert links_of(sid, "us") == [{"a": "cn", "b": "kp", "state": "negotiating"}]


def test_links_do_not_carry_over_across_a_clause_settlement():
    """跨条款：``global_round`` 连续 +1（不重置），上一轮的线不会跟着新条款复活。"""
    created = create_case()
    sid = created["session_id"]
    slip = propose_one(sid)
    assert slip["global_round_created"] == 1
    assert links_of(sid, "us") == [{"a": "cn", "b": "kp", "state": "negotiating"}]

    converge_clause(sid)
    settled = settle_clause(sid)
    # 结算推进：下一条第 1 轮、全局轮 +1（连续，不是回到 1）。
    assert settled["clause"]["current_clause_index"] == 1
    assert settled["clause_round"] == 1
    assert settled["global_round"] == 2
    # 单据仍是 pending（玩家发起、等 AI 回应），但图上不再亮：只认当前全局轮。
    assert api.SESSIONS[sid].side_talks[0]["status"] == "pending"
    assert settled["side_talk_links"] == []
    assert links_of(sid, "us") == []

    # 下一条款另开一对：图上只出现新轮的那条，旧轮的 cn-kp 不会跟着回来
    # （旧单还在 pair_open 额度上，这里换一对，避免把额度与投影两件事混在一条断言里）。
    late_terms = {
        "proposer_owes": {"kind": "inaction", "clause": "I5", "option": "O1"},
        "counterparty_owes": {"kind": "propose", "clause": "I4", "option": "O1"},
    }
    response = talk(
        sid, {"action": "propose", "target": "ru", "terms": late_terms}, viewer="us"
    )
    assert response.status_code == 200, response.text
    assert response.json()["global_round"] == 2
    # 整组只有新轮这一条：旧轮的 cn-kp 不回来，也不与新条目共用同一份 state。
    assert links_of(sid, "jp") == [{"a": "us", "b": "ru", "state": "negotiating"}]


# ---------------------------------------------------------------------------
# 复盘（W13）：全量账本、三统计、完整矩阵
# ---------------------------------------------------------------------------
def _stats_slip(slip_id: str, status: str, results: dict | None = None) -> dict:
    """``side_talk_stats`` 只读三个字段：统计是纯函数，不必构造完整契约。"""
    return {
        "id": slip_id,
        "status": status,
        "obligation_results": results or {
            "proposer": "pending",
            "counterparty": "pending",
        },
    }


def test_side_talk_stats_are_computed_from_the_ledger_including_rejected_ones():
    """三统计只读账本：发起数含被拒 / 转化率 accepted ÷ 发起 / 违约按义务数。"""
    empty = {"initiated": 0, "accepted": 0, "conversion_rate": 0.0, "broken": 0}
    assert api.side_talk_stats([]) == empty
    assert api.side_talk_stats(None) == empty
    # 旧自由文本记录没有状态机：不进统计，否则三个数与账本条目对不上。
    legacy = [{"participants": ["cn", "us"], "text": "旧自由文本暗线"}]
    assert api.side_talk_stats(legacy) == empty

    ledger = [
        _stats_slip("st-0001", "pending"),
        _stats_slip("st-0002", "countered"),
        _stats_slip("st-0003", "rejected"),
        _stats_slip(
            "st-0004", "expired", {"proposer": "released", "counterparty": "released"}
        ),
        _stats_slip(
            "st-0005", "accepted", {"proposer": "honored", "counterparty": "pending"}
        ),
        _stats_slip(
            "st-0006", "partially_settled", {"proposer": "honored", "counterparty": "pending"}
        ),
        _stats_slip(
            "st-0007", "settled", {"proposer": "broken", "counterparty": "broken"}
        ),
    ]
    stats = api.side_talk_stats(ledger)
    # 被拒 / 谈崩都算「发起」：分母不因没谈成而缩小；accepted 及之后都算谈成。
    assert stats == {"initiated": 7, "accepted": 3, "conversion_rate": 3 / 7, "broken": 2}
    # 违约按「义务」数：最后一张双方都违约 = 2，不是 1 张单。
    assert stats["broken"] == sum(
        1
        for item in ledger
        for value in item["obligation_results"].values()
        if value == "broken"
    )
    # 旧记录混进账本也不改三个数。
    assert api.side_talk_stats(ledger + legacy) == stats


def test_debrief_reports_the_full_ledger_stats_and_complete_matrix():
    """终局复盘：全量账本（含被拒 / 谈崩 / 玩家没参加的单）+ 三统计 + 完整矩阵。"""
    created = create_case()
    sid = created["session_id"]
    rec = api.SESSIONS[sid]
    baseline = copy.deepcopy(rec.relationships)

    # ① 谈成的单：cn 欠「正式提交 I1=O1」、kp 欠「正式提交 I1=O2」。
    #    kp 是桥接值的正式提交方（收敛那一手）→ 提案兑现；cn 从未提交 O1 → 违约。
    slip_a = start_deal(sid, "cn", "kp", {
        "proposer_owes": {"kind": "propose", "clause": "I1", "option": "O1"},
        "counterparty_owes": {"kind": "propose", "clause": "I1", "option": "O2"},
    })
    accepted = talk(sid, {"action": "accept", "slip_id": slip_a["id"]}, viewer="kp")
    assert accepted.status_code == 200, accepted.text
    # ② 被拒绝的单（us → kr）。
    slip_b = start_deal(sid, "us", "kr", terms(
        proposer_owes={"kind": "vote", "clause": "I2", "option": "O1", "stance": "yes"},
        counterparty_owes={"kind": "propose", "clause": "I4", "option": "O3"},
    ))
    rejected = talk(sid, {"action": "reject", "slip_id": slip_b["id"]}, viewer="kr")
    assert rejected.status_code == 200, rejected.text
    # ③ 一直没人回应的单（jp → ru）：终局兜底收成 rejected(timeout)。
    slip_c = start_deal(sid, "jp", "ru", terms(
        proposer_owes={"kind": "inaction", "clause": "I5", "option": "O1"},
        counterparty_owes={"kind": "propose", "clause": "I3", "option": "50"},
    ))
    # ④ 旧自由文本记录：读档能恢复，但不进复盘账本、不计数。
    rec.side_talks.append(
        {"participants": ["us", "jp"], "text": "12/11 之前的自由文本暗线"}
    )

    # 终局前没有复盘：409 且响应体里没有账本（正文只在终局后公开）。
    early = client.post(f"/session/{sid}/debrief")
    assert early.status_code == 409
    assert "side_talk_ledger" not in early.text

    final = drive_to_terminal(sid)
    assert final["status"] == "ended", final

    body = debrief_of(sid)
    ledger = body["side_talk_ledger"]
    assert [item["id"] for item in ledger] == [slip_a["id"], slip_b["id"], slip_c["id"]]
    assert [item["status"] for item in ledger] == ["settled", "rejected", "rejected"]
    assert [item["reject_reason"] for item in ledger] == [None, "declined", "timeout"]
    # 旧记录没有 id / status：既不进账本，也不让三统计多出一条。
    assert all("text" not in item for item in ledger)

    # 每笔都是契约同形的交易单 + 派生 participants（存储层不保存两份「谁在单上」）。
    for item in ledger:
        assert item["participants"] == dc.slip_participants(item)
        assert set(dc.SLIP_KEYS) <= set(item)
        assert dc.validate_slip(item) == item

    settled, declined, timed_out = ledger
    assert settled["obligation_results"] == {"proposer": "honored", "counterparty": "broken"}
    judgments = {entry["side"]: entry for entry in settled["settlements"]}
    assert (judgments["proposer"]["result"], judgments["proposer"]["trigger"]) == (
        "honored", "obligor_action",
    )
    assert (judgments["counterparty"]["result"], judgments["counterparty"]["trigger"]) == (
        "broken", "clause_freeze",
    )
    # 双方独立结算、只扣受害方一格：朝方对中方 +2、中方对朝方 −20。
    assert (judgments["proposer"]["observer"], judgments["proposer"]["target"]) == ("kp", "cn")
    assert (judgments["proposer"]["before"], judgments["proposer"]["after"]) == (
        baseline["kp"]["cn"], baseline["kp"]["cn"] + 2,
    )
    assert (judgments["counterparty"]["observer"], judgments["counterparty"]["target"]) == (
        "cn", "kp",
    )
    assert (judgments["counterparty"]["before"], judgments["counterparty"]["after"]) == (
        baseline["cn"]["kp"], baseline["cn"]["kp"] - 20,
    )
    # 被拒 / 谈崩的单没有义务要结算，但仍在账本里（D18「含被拒绝的」）。
    assert declined["settlements"] == [] and timed_out["settlements"] == []
    assert declined["obligation_results"] == {"proposer": "pending", "counterparty": "pending"}
    assert timed_out["history"][-1]["actor"] == "system"
    assert timed_out["history"][-1]["action"] == "timeout"

    # 三统计与账本一致（含被拒单）。
    stats = body["side_talk_stats"]
    assert stats == {"initiated": 3, "accepted": 1, "conversion_rate": 1 / 3, "broken": 1}
    assert stats["initiated"] == len(ledger)
    assert stats["accepted"] == sum(
        1 for item in ledger if item["status"] in api.SIDE_TALK_ACCEPTED_STATUSES
    )
    assert stats["conversion_rate"] == stats["accepted"] / stats["initiated"]
    assert stats["broken"] == sum(
        1
        for item in ledger
        for value in item["obligation_results"].values()
        if value == "broken"
    )

    # 完整矩阵：终局后不再按 viewer 裁剪，每对席位都有精确值（无对角）。
    matrix = body["relationships"]
    assert set(matrix) == set(SIX)
    expected = copy.deepcopy(baseline)
    expected["kp"]["cn"] += 2
    expected["cn"]["kp"] -= 20
    assert matrix == expected
    for observer in SIX:
        assert set(matrix[observer]) == set(SIX) - {observer}
        for value in matrix[observer].values():
            assert isinstance(value, int) and not isinstance(value, bool)
            assert 0 <= value <= 100
    # 逐笔结算的 after 就是矩阵里的那一格（不用「终局矩阵 − 初始矩阵」反推）。
    for entry in (judgments["proposer"], judgments["counterparty"]):
        assert matrix[entry["observer"]][entry["target"]] == entry["after"]
        assert entry["after"] - entry["before"] in (
            api.TRUST_HONORED_DELTA,
            api.TRUST_BROKEN_DELTA,
        )

    # 同一份真值：/state 的自己一行一列与复盘矩阵同源，方向不取反。
    cn_state = state_of(sid, "cn")
    assert cn_state["relationships"]["kp"] == matrix["cn"]["kp"]
    assert cn_state["relationships_incoming"]["kp"] == matrix["kp"]["cn"]
    kp_state = state_of(sid, "kp")
    assert kp_state["relationships"]["cn"] == matrix["kp"]["cn"]
    assert kp_state["relationships_incoming"]["cn"] == matrix["cn"]["kp"]

    # 复盘全量、/state 仍只给参与者：中方看不到 us→kr / jp→ru 这两笔。
    assert [item["id"] for item in cn_state["side_talks"] if "id" in item] == [slip_a["id"]]
    assert {item["proposer"] for item in ledger} == {"cn", "us", "jp"}

    # 落库同一份：清空内存后重新读档，账本 / 三统计 / 矩阵都不变。
    api.SESSIONS.clear()
    restored = debrief_of(sid)
    assert restored["side_talk_ledger"] == ledger
    assert restored["side_talk_stats"] == stats
    assert restored["relationships"] == matrix


def test_debrief_matrix_is_complete_for_a_bilateral_session():
    """双边局不启暗线（D8），但复盘仍给完整 2×2 精确矩阵，账本为空、统计归零。"""
    created = create_case(player="cn", case_id="chip-2025")
    sid = created["session_id"]
    rec = api.SESSIONS[sid]
    assert created["actors"] == ["cn", "us"]
    baseline = copy.deepcopy(rec.relationships)

    final = drive_to_terminal(sid)
    assert final["status"] == "ended", final

    body = debrief_of(sid)
    assert body["side_talk_ledger"] == []
    assert body["side_talk_stats"] == {
        "initiated": 0,
        "accepted": 0,
        "conversion_rate": 0.0,
        "broken": 0,
    }
    matrix = body["relationships"]
    assert matrix == baseline
    assert set(matrix) == {"cn", "us"}
    assert set(matrix["cn"]) == {"us"} and set(matrix["us"]) == {"cn"}
    for value in (matrix["cn"]["us"], matrix["us"]["cn"]):
        assert isinstance(value, int) and not isinstance(value, bool)
        assert 0 <= value <= 100

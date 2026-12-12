"""阶段九（W10 / W11）：判定器纯函数 + 结算写入与成对信任。

对应《暗线_阶段划分_1211.md》W10 / W11 与《暗线_PRD_1211.md》
§3.2 / §4.1 / §4.3 / §4.4 / §5.4 / §7.1 / §11.2。

本文件的前两节（W10）不起 FastAPI、不发任何 HTTP 请求：判定器只吃
「交易单 dict + 事件 dict」。三条验收口径：

- **九组组合**（票 / 提案 / 不作为 × 兑现 / 违约 / 解除）各一条用例；
- **双方独立结算**：一方已结束一方仍 ``pending``，不同时点、不同结果；
- **第三方行为隔离**：第三方提交同选项，既不能代兑现提案，也不能制造违约。

W11 那一节的落账口径同样是纯函数（``api.apply_settlement_trust`` /
``api.ai_side_talk_reply``），因此整个文件仍然零 HTTP：

- ``settlements`` 流水（含 ``observer / target / before / after``）；
- 信任 ``honored`` +2 / ``broken`` −20、截断 0–100、**只扣受害方一格**、不互相抵消；
- ``released`` 只留痕、不加不减；
- AI 应答三步：门槛 35 / 红线 / 效用。

四写路径（``/action`` 两条、``/vote``、``/sign``）把这三份东西一起投影与落库，
由 ``test_darkline_state.py`` 的 W11 段验收（那里有现成的会话夹具）。

刻意不测（后续各条的验收对象）：

- ``side_talk_links``、精度隔离与复盘三统计 → **W12–W13**；
- 关系图、密使卡片与 e2e → **W14–W15**。

事件一律用 ``darkline_contract.make_event`` 构造：判定器的输入必须是 §5 冻结的
事件形状，若测试自己拼 dict，形状漂了也看不出来。
"""

from __future__ import annotations

import copy

import pytest

import api
import darkline_contract as dc
import darkline_rules as dr

SIX = ["cn", "us", "kp", "kr", "jp", "ru"]

#: 票类义务：只承诺「投赞成」，不承诺条款通过（契约层 stance 只有 yes）。
VOTE = {"kind": "vote", "clause": "I1", "option": "O2", "stance": "yes"}
#: 提案类义务：六方的 I3（能源援助）是数值条款，选项在契约里是字符串。
PROPOSE = {"kind": "propose", "clause": "I3", "option": "40"}
#: 不作为类义务。
INACTION = {"kind": "inaction", "clause": "I4", "option": "O1"}
#: 另一侧「什么都还没发生」的义务：指向一条从不出现事件的条款，因此永远 pending。
IDLE = {"kind": "propose", "clause": "I5", "option": "O9"}


# ---------------------------------------------------------------------------
# 夹具：一张交易单 + 三种事件序列
# ---------------------------------------------------------------------------
def two_sided(
    proposer_owes: dict,
    counterparty_owes: dict,
    *,
    status: str = "accepted",
    slip_id: str = "st-0001",
) -> dict:
    """cn 发起、kp 接受的交易单（``status`` 默认已接受，义务可判）。"""
    slip = dc.new_slip(
        slip_id=slip_id,
        proposer="cn",
        counterparty="kp",
        proposer_owes=proposer_owes,
        counterparty_owes=counterparty_owes,
        global_round=1,
        initiated_by="player",
    )
    slip["reject_reason"] = None
    slip["status"] = status
    return dc.validate_slip(slip)


def one_sided(side: str, term: dict) -> dict:
    """只让 ``side`` 那一侧有意义：另一侧指向从不出现的条款，保持 pending。

    这样九组组合的用例可以只断言目标那一项义务，不必为了「另一侧也结束」而
    再编一套无关的事件。
    """
    if side == "proposer":
        return two_sided(term, IDLE)
    return two_sided(IDLE, term)


def submission(actor: str, clause_id: str, option: str, *, global_round: int = 2) -> dict:
    """义务方（或第三方）的一次正式提交。"""
    return dc.make_event(
        "obligor_action",
        actor=actor,
        clause_id=clause_id,
        option=option,
        global_round=global_round,
    )


def frozen(clause_id: str = "I1", *, value: object = "O2", version: int = 2,
           global_round: int = 3) -> list[dict]:
    """冻结 + 开票：条款已进入唯一表决，但还没结算。"""
    return [
        dc.make_event(
            "clause_freeze",
            clause_id=clause_id,
            proposal_version=version,
            draft_value=value,
            global_round=global_round,
        ),
        dc.make_event(
            "ballot_open",
            clause_id=clause_id,
            ballot_id=dc.make_ballot_id(clause_id, version),
            proposal_version=version,
            global_round=global_round,
        ),
    ]


def settled(
    clause_id: str = "I1",
    *,
    value: object = "O2",
    votes: dict | None = None,
    passed: bool = False,
    version: int = 2,
    global_round: int = 3,
) -> list[dict]:
    """冻结 + 开票 + 结算：该条款唯一一次表决已经出结果。"""
    events = frozen(clause_id, value=value, version=version, global_round=global_round)
    tally = {party: "yes" for party in SIX}
    tally.update(votes or {})
    events.append(
        dc.make_event(
            "ballot_settle",
            clause_id=clause_id,
            ballot_id=dc.make_ballot_id(clause_id, version),
            proposal_version=version,
            votes=tally,
            draft_value=value,
            passed=passed,
            global_round=global_round + 1,
        )
    )
    return events


def verdict(side: str, term: dict, events: list[dict], *, terminal: bool = False,
            global_round: int | None = None) -> dict | None:
    return dr.obligation_verdict(
        one_sided(side, term), side, events=events, terminal=terminal, global_round=global_round
    )


# ---------------------------------------------------------------------------
# 九组组合 · 票类
# ---------------------------------------------------------------------------
def test_vote_is_honored_even_when_the_clause_fails():
    """§3.2：表决稿含约定选项 + 义务方投 yes → ``honored``，条款未通过不改判。"""
    found = verdict("proposer", VOTE, settled(votes={"cn": "yes"}, passed=False))
    assert found["result"] == "honored"
    assert found["trigger"] == "ballot_settle"
    assert (found["obligor"], found["other"]) == ("cn", "kp")
    assert (found["ballot_id"], found["proposal_version"]) == ("ballot-I1-v2", 2)
    assert found["global_round"] == 4  # 取自结算事件
    assert "未通过" in found["note"] and "不影响" in found["note"]

    # 数值条款：契约里选项是 "40"，冻结文本是数字 40，判定必须认成同一个选项。
    numeric = {"kind": "vote", "clause": "I3", "option": "40", "stance": "yes"}
    found = verdict("proposer", numeric, settled("I3", value=40, votes={"cn": "yes"}))
    assert found["result"] == "honored"


@pytest.mark.parametrize("stance", ["no", "abstain"])
def test_vote_is_broken_when_the_obligor_votes_no_or_abstains(stance):
    """§3.2：表决稿含约定选项，但义务方投 no / 弃权 → ``broken``。"""
    found = verdict("proposer", VOTE, settled(votes={"cn": stance}))
    assert found["result"] == "broken"
    assert found["trigger"] == "ballot_settle"
    assert stance in found["note"]


def test_vote_is_released_when_the_ballot_leaves_out_the_option():
    """§3.2：表决稿不含约定选项 → ``released``，无惩罚、该义务永久关闭。"""
    found = verdict("proposer", VOTE, settled(value="O4", votes={"cn": "yes"}, passed=True))
    assert found["result"] == "released"
    assert found["trigger"] == "ballot_settle"
    assert "表决稿不含 I1=O2" in found["note"] and "不扣分" in found["note"]


def test_vote_waits_for_the_ballot_then_releases_at_terminal():
    """冻结但未结算 = 还没到判定时点；终局前始终未表决 → ``released``。"""
    assert verdict("proposer", VOTE, frozen()) is None

    released = verdict("proposer", VOTE, frozen(), terminal=True, global_round=9)
    assert released["result"] == "released"
    assert released["trigger"] == "terminal"
    assert released["global_round"] == 9
    assert "终局前 I1 未表决" in released["note"]

    # 结算发生在别的条款上：这张票类义务仍然等它自己那条，不被串条款带跑。
    assert verdict("proposer", VOTE, settled("I2", value="O1")) is None


def test_vote_reads_only_the_ballot_it_was_frozen_with():
    """只认与该条款 ``ballot_open`` 配对的那一张结算（PRD §4.2 / §16 风险表 1）。"""
    stray = dc.make_event(
        "ballot_settle",
        clause_id="I1",
        ballot_id=dc.make_ballot_id("I1", 3),  # 与冻结版本的 ballot 不配对
        proposal_version=3,
        votes={party: "yes" for party in SIX},
        draft_value="O2",
        passed=True,
        global_round=4,
    )
    assert verdict("proposer", VOTE, frozen(version=2) + [stray]) is None

    paired = verdict("proposer", VOTE, frozen(version=2) + [stray, *settled(version=2)[-1:]])
    assert paired["result"] == "honored"
    assert paired["ballot_id"] == dc.make_ballot_id("I1", 2)


# ---------------------------------------------------------------------------
# 九组组合 · 提案
# ---------------------------------------------------------------------------
def test_propose_is_honored_on_the_obligors_formal_submission():
    """§3.2：义务方本人正式提交 ``条款=选项`` 即兑现，不等冻结、不等表决。"""
    events = [submission("kp", "I3", "40", global_round=2)]
    found = verdict("counterparty", PROPOSE, events)
    assert found["result"] == "honored"
    assert found["trigger"] == "obligor_action"
    assert (found["obligor"], found["other"]) == ("kp", "cn")
    assert found["global_round"] == 2
    assert "正式提交了 I3=40" in found["note"]


def test_propose_is_broken_at_freeze_without_a_submission():
    """§3.2：有过机会但直到冻结仍未提交 → ``broken``（冻结时点结算）。"""
    found = verdict("counterparty", PROPOSE, frozen("I3", value="55", version=1))
    assert found["result"] == "broken"
    assert found["trigger"] == "clause_freeze"
    assert "始终未正式提交 I3=40" in found["note"]


def test_propose_is_released_when_the_clause_never_opened():
    """§3.2 / §4.1：终局前条款未开放（没有合法提交机会）→ ``released``。"""
    assert verdict("counterparty", PROPOSE, []) is None
    released = verdict("counterparty", PROPOSE, [], terminal=True, global_round=9)
    assert released["result"] == "released"
    assert released["trigger"] == "terminal"
    assert "未开放" in released["note"]


# ---------------------------------------------------------------------------
# 九组组合 · 不作为
# ---------------------------------------------------------------------------
def test_inaction_is_honored_at_freeze_when_the_obligor_stays_silent():
    """§3.2：直到冻结义务方都没提交约定选项 → ``honored``。"""
    found = verdict("proposer", INACTION, frozen("I4", value="O3", version=1))
    assert found["result"] == "honored"
    assert found["trigger"] == "clause_freeze"
    assert "始终未正式提交 I4=O1" in found["note"]


def test_inaction_is_broken_on_the_obligors_submission():
    """§3.2：义务方本人提交了约定选项 → 立即 ``broken``（与提案镜像）。"""
    found = verdict("proposer", INACTION, [submission("cn", "I4", "O1", global_round=2)])
    assert found["result"] == "broken"
    assert found["trigger"] == "obligor_action"
    assert found["global_round"] == 2


def test_inaction_is_released_when_the_clause_never_opened():
    """§3.2 / §4.1：终局前条款未开放 → ``released``（不据退出意图推断违约）。"""
    released = verdict("proposer", INACTION, [], terminal=True, global_round=9)
    assert released["result"] == "released"
    assert released["trigger"] == "terminal"


# ---------------------------------------------------------------------------
# 第三方行为隔离
# ---------------------------------------------------------------------------
def test_third_party_submission_neither_fulfils_a_proposal_nor_breaches_inaction():
    """§3.2 补充规则：只认义务方本人，第三方提交同选项一律不算。"""
    # 第三方 us 提交了 kp 该提的 I3=40：kp 的提案义务到冻结仍是违约。
    propose_events = [
        submission("us", "I3", "40"),
        *frozen("I3", value="40", version=1),
    ]
    found = verdict("counterparty", PROPOSE, propose_events)
    assert found["result"] == "broken"

    # 第三方 us 提交了 cn 承诺「不作为」的 I4=O1：cn 的不作为义务仍是兑现。
    inaction_events = [
        submission("us", "I4", "O1"),
        *frozen("I4", value="O3", version=1),
    ]
    found = verdict("proposer", INACTION, inaction_events)
    assert found["result"] == "honored"


def test_a_submission_after_the_freeze_does_not_count():
    """冻结之后的提交不属于该条款窗口（防御坏重放 / 旧存档），两条义务都不改判。"""
    late = frozen("I3", value="55", version=1) + [submission("kp", "I3", "40", global_round=9)]
    assert verdict("counterparty", PROPOSE, late)["result"] == "broken"

    late = frozen("I4", value="O3", version=1) + [submission("cn", "I4", "O1", global_round=9)]
    assert verdict("proposer", INACTION, late)["result"] == "honored"


# ---------------------------------------------------------------------------
# 双方独立结算
# ---------------------------------------------------------------------------
def test_one_side_finishes_while_the_other_is_still_pending():
    """§4.3：一方已结束一方仍 pending，整体先记 ``partially_settled``。"""
    item = two_sided(VOTE, PROPOSE)
    first, judgments = dr.settle_slip(item, events=[submission("kp", "I3", "40")])
    assert first["obligation_results"] == {"proposer": "pending", "counterparty": "honored"}
    assert first["status"] == "partially_settled"
    assert [(entry["side"], entry["result"]) for entry in judgments] == [
        ("counterparty", "honored")
    ]

    # 票类义务稍后结算：双方都结束，整体才 ``settled``。
    done, later = dr.settle_slip(
        first,
        events=[submission("kp", "I3", "40"), *settled(votes={"cn": "no"})],
    )
    assert done["obligation_results"] == {"proposer": "broken", "counterparty": "honored"}
    assert done["status"] == "settled"
    # 只追加新结算的那一项，没有把已结束的提案义务再判一遍。
    assert [(entry["side"], entry["result"]) for entry in later] == [("proposer", "broken")]


def test_one_honored_one_broken_keeps_each_result_and_its_direction():
    """§4.3 / §16 风险表 2：一方守约一方违约时，两个结果与两个朝向各写各的。"""
    item = two_sided(VOTE, PROPOSE)
    done, judgments = dr.settle_slip(
        item, events=[submission("kp", "I3", "40"), *settled(votes={"cn": "no"})]
    )
    assert done["obligation_results"] == {"proposer": "broken", "counterparty": "honored"}
    assert done["status"] == "settled"
    by_side = {entry["side"]: entry for entry in judgments}
    assert set(by_side) == {"proposer", "counterparty"}
    # 违约方是 cn、受害方是 kp；守约方是 kp、加分方（对方）是 cn。朝向不得取反。
    assert (by_side["proposer"]["obligor"], by_side["proposer"]["other"]) == ("cn", "kp")
    assert (by_side["proposer"]["result"]) == "broken"
    assert (by_side["counterparty"]["obligor"], by_side["counterparty"]["other"]) == ("kp", "cn")
    assert (by_side["counterparty"]["result"]) == "honored"


# ---------------------------------------------------------------------------
# 结算的不可逆：不重开、不重投、不重复结算
# ---------------------------------------------------------------------------
def test_a_settled_obligation_is_never_rejudged():
    """§4.2：已结束的义务永久关闭，重投 / 补交都不能改判（判定层无 reopen 路径）。"""
    item = two_sided(VOTE, PROPOSE)
    done, _ = dr.settle_slip(
        item, events=[submission("kp", "I3", "40"), *settled(votes={"cn": "no"})]
    )
    assert done["obligation_results"]["proposer"] == "broken"

    # 假想「重投」：同一条款的第二个 ballot、冻结文本含约定选项、cn 这次投 yes。
    revote = frozen(version=5, value="O2") + settled(version=5, value="O2", votes={"cn": "yes"})[-1:]
    again, judgments = dr.settle_slip(done, events=revote, terminal=True, global_round=9)
    assert again == done
    assert judgments == []

    # ``released`` 同样永久关闭：第二次表决把约定选项写进文本，也不会「复活」成 honored。
    released_slip, _ = dr.settle_slip(two_sided(VOTE, PROPOSE), events=settled(value="O4"))
    assert released_slip["obligation_results"]["proposer"] == "released"
    revived, more = dr.settle_slip(
        released_slip,
        events=settled(version=5, value="O2", votes={"cn": "yes"}, passed=True),
    )
    assert revived["obligation_results"]["proposer"] == "released"
    assert more == []

    # 交易单的动作词表里根本没有 reopen：重开不是一个可以请求的动作。
    assert "reopen" not in dc.SIDE_TALK_ACTIONS


def test_settle_is_idempotent_and_does_not_mutate_the_input():
    """重复结算不追加流水；入参不被修改（纯函数）。"""
    item = two_sided(VOTE, PROPOSE)
    before = copy.deepcopy(item)
    first, judgments = dr.settle_slip(item, events=[submission("kp", "I3", "40")])
    assert item == before
    assert judgments

    second, again = dr.settle_slip(first, events=[submission("kp", "I3", "40")])
    assert second == first
    assert again == []


@pytest.mark.parametrize("status", ["pending", "countered", "rejected", "expired"])
def test_unaccepted_slips_are_not_judged(status):
    """未接受的交易没有义务可判：原样返回，连终局扫描也碰不到它。"""
    item = two_sided(VOTE, PROPOSE, status=status)
    if status in ("rejected", "expired"):
        item["reject_reason"] = "declined" if status == "rejected" else "hands_exceeded"
        item = dc.validate_slip(item)
    out, judgments = dr.settle_slip(
        item,
        events=[submission("kp", "I3", "40"), *settled(votes={"cn": "yes"})],
        terminal=True,
        global_round=9,
    )
    assert out == item
    assert judgments == []


# ---------------------------------------------------------------------------
# 账本级结算（W11 写入层的入口）
# ---------------------------------------------------------------------------
def test_settle_ledger_keeps_legacy_records_and_tags_every_judgment_with_its_slip():
    """逐张结算；旧自由文本记录原样保留；流水带 ``slip_id`` 供 W11 回写。"""
    accepted = two_sided(VOTE, PROPOSE)
    legacy = {"participants": ["us", "jp"], "text": "12/11 之前的自由文本暗线"}
    ledger, judgments = dr.settle_ledger(
        [accepted, legacy], events=[submission("kp", "I3", "40")]
    )
    assert ledger[1] == legacy
    assert set(ledger[1]) == {"participants", "text"}  # 不补字段、不判超时
    assert ledger[0]["status"] == "partially_settled"
    assert [entry["slip_id"] for entry in judgments] == [accepted["id"]]
    # 流水字段与 PRD §7.1 的 settlements 条目对齐，W11 直接照它写账。
    assert set(judgments[0]) == {
        "slip_id", "side", "obligor", "other", "clause_id", "option",
        "result", "trigger", "global_round", "ballot_id", "proposal_version", "note",
    }


# ---------------------------------------------------------------------------
# 与写入层共用的口径
# ---------------------------------------------------------------------------
def test_option_key_matches_the_api_normalization():
    """选项规范化只有一份：``api.side_talk_option`` 在 W10 改为调用本函数。"""
    numeric = {"options": []}
    for raw in (40, 40.0, "40", "40.0", 55.5, "55.5"):
        assert dr.option_key(raw) == api.side_talk_option("I3", numeric, raw)
    enum = {"options": ["O2"]}
    assert dr.option_key("O2") == api.side_talk_option("I1", enum, "O2")
    with pytest.raises(api.ApiError):
        api.side_talk_option("I3", numeric, float("inf"))


def test_formal_offer_events_bridge_the_action_ledger_into_obligor_actions():
    """「正式提交」只有一份定义：报价动作的 patch 才算，草稿 / 表态 / 接受不算。"""
    mapping = {"弃核范围与时限": "I1", "能源援助": "I3"}
    actions = [
        {"type": "action", "action_type": "offer", "actor": "kp", "round": 2,
         "version": 3, "offer_patch": {"能源援助": {"option": 40, "note": ""}}},
        {"type": "action", "action_type": "statement", "actor": "cn", "round": 2,
         "offer_patch": {"能源援助": {"option": 60}}},
        {"type": "action", "action_type": "conditional_exchange", "actor": "cn", "round": 3,
         "version": 4, "offer_patch": {"弃核范围与时限": {"option": "O2"}}},
        {"type": "action", "action_type": "accept", "actor": "cn", "round": 3,
         "offer_patch": {}},
        {"type": "action", "action_type": "final_offer", "actor": "jp", "round": 4,
         "version": 5, "offer_patch": {"不在本局": {"option": "O1"}}},
    ]
    events = dr.formal_offer_events(actions, mapping)
    assert [
        (entry["event"], entry["actor"], entry["clause_id"], entry["option"])
        for entry in events
    ] == [
        ("obligor_action", "kp", "I3", "40"),
        ("obligor_action", "cn", "I1", "O2"),
    ]
    assert events[0]["global_round"] == 2
    assert events[0]["proposal_version"] == 3
    for entry in events:
        dc.validate_event(entry)  # 形状必须过 W1 契约

    # 桥接后直接喂判定器：kp 的提案义务兑现，cn 的 I1 票类义务还等表决。
    proposal = dr.obligation_verdict(one_sided("counterparty", PROPOSE), "counterparty",
                                     events=events)
    assert proposal["result"] == "honored"
    assert dr.obligation_verdict(one_sided("proposer", VOTE), "proposer", events=events) is None


def test_event_stream_keeps_a_submission_before_the_freeze_it_precedes():
    """派生事件必须留在行动自己那一笔的位置：顺序是判定的输入，不是展示细节。"""
    mapping = {"能源援助": "I3"}
    ledger = [
        {"type": "action", "action_type": "offer", "actor": "kp", "round": 2,
         "version": 3, "offer_patch": {"能源援助": {"option": 40}}},
        {"type": "index_change", "round": 2},
        *frozen("I3", value="40", version=3, global_round=3),
    ]
    stream = dr.event_stream(ledger, mapping)
    assert [entry["event"] for entry in stream] == [
        "obligor_action", "clause_freeze", "ballot_open",
    ]
    found = dr.obligation_verdict(
        one_sided("counterparty", PROPOSE), "counterparty", events=stream
    )
    assert found["result"] == "honored"

    # 反例：结算时一次性把派生事件接到账本末尾（错误拼法），同一笔提交会被判成冻结之后。
    naive = frozen("I3", value="40", version=3) + dr.formal_offer_events(ledger, mapping)
    assert dr.obligation_verdict(
        one_sided("counterparty", PROPOSE), "counterparty", events=naive
    )["result"] == "broken"


def test_contract_offer_action_list_matches_the_engine():
    """``FORMAL_OFFER_ACTIONS`` 与引擎的 ``OFFER_ACTIONS`` 同源，漂了要当场红。"""
    assert set(dr.FORMAL_OFFER_ACTIONS) == set(api.OFFER_ACTIONS)


# ---------------------------------------------------------------------------
# 阶段九（W11）：settlements 流水与成对信任
#
# 判定器（W10）只回答「这项义务是什么结果」；这一节验收「结果怎么落账」：
# 一条判定 → 一条 ``settlements``；``honored`` +2 / ``broken`` −20；截断 0–100；
# 只扣受害方一格、不互相抵消；``released`` 只留痕。全部是纯函数，不起 HTTP。
# ---------------------------------------------------------------------------
def settle_with_trust(
    slips: list[dict],
    events: list[dict],
    *,
    relationships: dict | None = None,
    changes: list | None = None,
    actors: list[str] | None = None,
    global_round: int = 5,
    terminal: bool = False,
) -> dict:
    """判定（W10）→ 落账（W11），返回 ``{side_talks, relationships, relationship_changes}``。"""
    ledger, judgments = dr.settle_ledger(
        slips, events=events, terminal=terminal, global_round=global_round
    )
    return api.apply_settlement_trust(
        ledger,
        judgments,
        relationships=relationships or {},
        relationship_changes=changes or [],
        actors=list(actors or ["cn", "kp"]),
        global_round=global_round,
    )


def test_settlements_record_each_obligation_and_only_the_victim_is_deducted():
    """一方守约一方违约：两笔结果各自落账，信任只扣受害方那一格（PRD §4.4 / §11.1.6）。"""
    # cn 欠票（I1=O2 投 yes），kp 欠提案（I3=40）。cn 投了 no、kp 如期提交。
    item = two_sided(VOTE, PROPOSE)
    out = settle_with_trust([item], [submission("kp", "I3", "40"), *settled(votes={"cn": "no"})])

    slip = out["side_talks"][0]
    assert slip["status"] == "settled"
    assert slip["obligation_results"] == {"proposer": "broken", "counterparty": "honored"}
    assert len(slip["settlements"]) == 2
    by_side = {entry["side"]: entry for entry in slip["settlements"]}

    broken = by_side["proposer"]
    assert (broken["obligor"], broken["other"]) == ("cn", "kp")
    assert (broken["observer"], broken["target"]) == ("kp", "cn")  # 受害方看违约方
    assert (broken["result"], broken["trigger"]) == ("broken", "ballot_settle")
    assert (broken["before"], broken["after"]) == (50, 30)
    # 判定器的 note 原样保留（「条款未通过不影响判定」等口径只写一份）。
    assert "表决稿含 I1=O2" in broken["note"]

    honored = by_side["counterparty"]
    assert (honored["obligor"], honored["other"]) == ("kp", "cn")
    assert (honored["observer"], honored["target"]) == ("cn", "kp")
    assert (honored["result"], honored["trigger"]) == ("honored", "obligor_action")
    assert (honored["before"], honored["after"]) == (50, 52)

    # 只扣受害方那一格：kp→cn 掉 20、cn→kp 涨 2，其余格一分不动。
    assert out["relationships"]["kp"]["cn"] == 30
    assert out["relationships"]["cn"]["kp"] == 52
    assert "cn" not in out["relationships"]["cn"]
    assert set(out["relationships"]) == {"cn", "kp"}

    assert [
        (change["observer"], change["target"], change["delta"], change["round"], change["slip_id"])
        for change in out["relationship_changes"]
    ] == [("kp", "cn", -20, 5, "st-0001"), ("cn", "kp", 2, 5, "st-0001")]


def test_settlement_entry_matches_the_contract_and_keeps_the_ledger_valid():
    """写入后的账本必须仍然过 W1 契约（``settlements`` 只能往数组里追加对象）。"""
    item = two_sided(VOTE, PROPOSE)
    out = settle_with_trust([item], [submission("kp", "I3", "40"), *settled(votes={"cn": "no"})])
    slip = out["side_talks"][0]
    assert dc.validate_slip(slip) == slip
    # 判定流水的全部字段都在，另加 observer/target/before/after。
    assert set(slip["settlements"][0]) == {
        "slip_id", "side", "obligor", "other", "clause_id", "option",
        "result", "trigger", "global_round", "ballot_id", "proposal_version",
        "note", "observer", "target", "before", "after",
    }


def test_trust_is_clamped_to_zero_and_one_hundred():
    """§5.2：每次变化后 ``max(0, min(100, ·))``；相邻的 34/35、64/65 是等级边界。"""
    assert [api.relationship_level(value) for value in (0, 34, 35, 64, 65, 100)] == [
        "cold", "cold", "neutral", "neutral", "warm", "warm"
    ]
    # 违约扣到 0 为止：before 10 只掉 10（流水记的是真实变化 -10，不是 -20）。
    low = settle_with_trust(
        [two_sided(VOTE, PROPOSE)],
        [submission("kp", "I3", "40"), *settled(votes={"cn": "no"})],
        relationships={"kp": {"cn": 10}},
    )
    assert low["relationships"]["kp"]["cn"] == 0
    assert [change["delta"] for change in low["relationship_changes"]] == [-10, 2]
    # 兑现加到 100 为止：before 99 只涨 1（同一张单两侧都兑现，另一格照常 +2）。
    high = settle_with_trust(
        [two_sided(VOTE, PROPOSE)],
        [submission("kp", "I3", "40"), *settled(votes={"cn": "yes"})],
        relationships={"cn": {"kp": 99}},
    )
    assert high["relationships"]["cn"]["kp"] == 100
    assert high["relationships"]["kp"]["cn"] == 52
    outgoing = [
        change for change in high["relationship_changes"]
        if (change["observer"], change["target"]) == ("cn", "kp")
    ]
    assert [(change["before"], change["after"]) for change in outgoing] == [(99, 100)]
    # 手动入口与结算走同一个截断实现（不是第二条写入路径）。
    relationships: dict = {}
    changes: list = []
    api.trust_change(relationships, changes, ["cn", "kp"], "kp", "cn", -80, global_round=2)
    api.trust_change(relationships, changes, ["cn", "kp"], "kp", "cn", 200, global_round=3)
    assert relationships["kp"]["cn"] == 100
    assert [(change["before"], change["after"]) for change in changes] == [(50, 0), (0, 100)]

    # 已经在 0 分时再违约：结果照记（settlements 里 before == after），但不再留一条
    # 「0 变化」的信任流水——流水记的是发生过的变化，不是想改多少。
    floored = settle_with_trust(
        [two_sided(VOTE, PROPOSE)],
        [submission("kp", "I3", "40"), *settled(votes={"cn": "no"})],
        relationships={"kp": {"cn": 0}},
    )
    assert floored["relationships"]["kp"]["cn"] == 0
    assert [
        (change["observer"], change["target"])
        for change in floored["relationship_changes"]
    ] == [("cn", "kp")]
    broken = {entry["side"]: entry for entry in floored["side_talks"][0]["settlements"]}
    assert (broken["proposer"]["before"], broken["proposer"]["after"]) == (0, 0)


def test_trust_changes_do_not_net_out_against_each_other():
    """§4.4：先守约后违约不互相抵消——同一格两条流水，先后可还原。"""
    # 第一次事务：cn 投 yes（兑现），kp 提交 I3=40（兑现）。
    first = settle_with_trust(
        [two_sided(VOTE, PROPOSE, slip_id="st-0001")],
        [submission("kp", "I3", "40"), *settled(votes={"cn": "yes"})],
    )
    # 第二次事务：同一对席位又谈成一单，cn 这次投 no（违约）。
    second = settle_with_trust(
        first["side_talks"] + [two_sided(VOTE, PROPOSE, slip_id="st-0002")],
        [submission("kp", "I3", "40"), *settled(votes={"cn": "no"})],
        relationships=first["relationships"],
        changes=first["relationship_changes"],
    )

    # kp→cn 这一格：50 →（守约 +2）52 →（违约 −20）32，两笔各留一条流水。
    chain = [
        (change["before"], change["after"], change["delta"], change["slip_id"])
        for change in second["relationship_changes"]
        if (change["observer"], change["target"]) == ("kp", "cn")
    ]
    assert chain == [(50, 52, 2, "st-0001"), (52, 32, -20, "st-0002")]
    assert second["relationships"]["kp"]["cn"] == 32
    # 已经结算过的第一张单不会被第二笔事件再判一次。
    assert {slip["id"]: slip["status"] for slip in second["side_talks"]} == {
        "st-0001": "settled",
        "st-0002": "settled",
    }
    assert [len(slip["settlements"]) for slip in second["side_talks"]] == [2, 2]


def test_released_obligations_leave_a_trace_but_do_not_move_trust():
    """§4.4：``released`` 无惩罚，只留痕——条目里 ``before == after``，不写信任流水。"""
    out = settle_with_trust([two_sided(VOTE, IDLE)], [], terminal=True, global_round=9)
    slip = out["side_talks"][0]
    assert slip["status"] == "settled"
    assert slip["obligation_results"] == {"proposer": "released", "counterparty": "released"}
    assert [
        (entry["result"], entry["trigger"], entry["before"], entry["after"])
        for entry in slip["settlements"]
    ] == [("released", "terminal", 50, 50), ("released", "terminal", 50, 50)]
    assert out["relationships"] == {}
    assert out["relationship_changes"] == []


def test_settlement_trust_is_pure_and_idempotent():
    """落账不改入参；同一份判定重复落账不追加第二条流水（幂等靠判定器只判一次）。"""
    item = two_sided(VOTE, PROPOSE)
    before = copy.deepcopy(item)
    relationships = {"cn": {"kp": 60}}
    changes: list = []
    events = [submission("kp", "I3", "40"), *settled(votes={"cn": "no"})]
    out = settle_with_trust([item], events, relationships=relationships, changes=changes)
    assert item == before
    assert relationships == {"cn": {"kp": 60}} and changes == []

    again = settle_with_trust(out["side_talks"], events, relationships=out["relationships"],
                              changes=out["relationship_changes"])
    assert again["side_talks"] == out["side_talks"]
    assert again["relationship_changes"] == out["relationship_changes"]


# ---------------------------------------------------------------------------
# 阶段九（W11）：AI 应答三步（PRD §5.4，确定性、不掷骰）
# ---------------------------------------------------------------------------
def sixparty_scenario() -> dict:
    case = api.load_case("sixparty-2005")
    return api.scenario_from_case(case, "cn", "us", list(SIX))


def ai_slip(
    proposer: str,
    counterparty: str,
    proposer_owes: dict,
    counterparty_owes: dict,
    *,
    slip_id: str = "st-0100",
) -> dict:
    slip = dc.new_slip(
        slip_id=slip_id,
        proposer=proposer,
        counterparty=counterparty,
        proposer_owes=proposer_owes,
        counterparty_owes=counterparty_owes,
        global_round=2,
        initiated_by="player",
    )
    slip["reject_reason"] = None
    return dc.validate_slip(slip)


def test_ai_reply_rejects_a_low_trust_proposal_without_entering_a_counter():
    """§5.4 第 1 步：朝方对美方的信任 15（案例初始值）→ 直接拒绝，不进还价。

    15 既是六方案例 ``relationships_initial.kp.us``，也是「冷淡」区间内的值。
    """
    scenario = sixparty_scenario()
    slip = ai_slip(
        "us", "kp",
        {"kind": "propose", "clause": "I3", "option": "60"},
        {"kind": "inaction", "clause": "I4", "option": "O1"},
    )
    cold = api.ai_side_talk_reply(scenario, slip, "kp", relationships={"kp": {"us": 15}})
    assert cold["action"] == "reject"
    assert cold["terms"] is None
    assert cold["reason"] == "trust_gate"
    assert (cold["trust"], cold["level"]) == (15, "cold")
    # 门槛是 35：34 仍冷淡、35 起才进红线 / 效用判断。
    assert api.ai_side_talk_reply(
        scenario, slip, "kp", relationships={"kp": {"us": 34}}
    )["reason"] == "trust_gate"
    assert api.ai_side_talk_reply(
        scenario, slip, "kp", relationships={"kp": {"us": 35}}
    )["action"] != "reject"


def test_ai_reply_counters_when_its_own_obligation_hits_its_redline():
    """§5.4 第 2 步：自己欠的那项踩本方红线 → 还价（换成本方还能接受的取值）。"""
    scenario = sixparty_scenario()
    # 朝方在 I2 的硬红线是「关系正常化 / 无正式安排」（O4 / O5）。
    slip = ai_slip(
        "us", "kp",
        {"kind": "propose", "clause": "I3", "option": "60"},
        {"kind": "propose", "clause": "I2", "option": "O4"},
    )
    answer = api.ai_side_talk_reply(scenario, slip, "kp", relationships={"kp": {"us": 50}})
    assert answer["action"] == "counter"
    assert answer["reason"] == "redline_counter"
    assert answer["terms"]["counterparty_owes"] == {"kind": "propose", "clause": "I2", "option": "O3"}
    # 对方那侧不动：还价只改自己那项，不擅自替对方加码。
    assert answer["terms"]["proposer_owes"] == slip["terms"]["proposer_owes"]
    # 还价条件必须能过写入层的校验（否则 W16 接上时会被 INVALID_TERMS 拒）。
    assert api.side_talk_terms(answer["terms"], scenario) == answer["terms"]

    # 数值条款同理：朝方 I3 的红线是「不得低于 10」，欠 5 就要换到红线以内。
    numeric = ai_slip(
        "us", "kp",
        {"kind": "propose", "clause": "I3", "option": "60"},
        {"kind": "propose", "clause": "I3", "option": "5"},
    )
    answer = api.ai_side_talk_reply(scenario, numeric, "kp", relationships={"kp": {"us": 50}})
    assert answer["action"] == "counter"
    assert answer["reason"] == "redline_counter"
    assert float(answer["terms"]["counterparty_owes"]["option"]) >= 10


def test_ai_reply_accepts_when_what_it_gets_improves_its_position():
    """§5.4 第 3 步：自己得到的那项能改善处境 → 接受。"""
    scenario = sixparty_scenario()
    # 美方承诺把能源援助写到 60：对朝方是实打实的改善（红线 10 以上才有分）。
    slip = ai_slip(
        "us", "kp",
        {"kind": "propose", "clause": "I3", "option": "60"},
        {"kind": "inaction", "clause": "I4", "option": "O1"},
    )
    answer = api.ai_side_talk_reply(scenario, slip, "kp", relationships={"kp": {"us": 50}})
    assert answer["action"] == "accept"
    assert answer["terms"] is None
    assert answer["reason"] == "utility_accept"
    assert answer["level"] == "neutral"


def test_ai_reply_counters_for_more_when_the_offer_is_a_wash():
    """§5.4 第 3 步后半：改善不了就还价加码；加码不提对方必然拒绝的取值。"""
    scenario = sixparty_scenario()
    # 10 正好是朝方的红线值（得 0 分）→ 与现状持平，中性信任下要加码。
    wash = ai_slip(
        "us", "kp",
        {"kind": "propose", "clause": "I3", "option": "10"},
        {"kind": "inaction", "clause": "I4", "option": "O1"},
    )
    answer = api.ai_side_talk_reply(scenario, wash, "kp", relationships={"kp": {"us": 50}})
    assert answer["action"] == "counter"
    assert answer["reason"] == "utility_counter"
    assert float(answer["terms"]["proposer_owes"]["option"]) > 10
    assert api.side_talk_terms(answer["terms"], scenario) == answer["terms"]

    # 65 起是「热络」：与现状持平就可以接受（PRD §5.4 末段）。
    warm = api.ai_side_talk_reply(scenario, wash, "kp", relationships={"kp": {"us": 65}})
    assert (warm["action"], warm["level"]) == ("accept", "warm")


def test_ai_reply_is_pure_and_mirrors_for_the_other_side():
    """不改入参；同一条款两侧各自算各自的「欠什么 / 得到什么」，朝向不得取反。"""
    scenario = sixparty_scenario()
    slip = ai_slip(
        "us", "kp",
        {"kind": "propose", "clause": "I3", "option": "60"},
        {"kind": "inaction", "clause": "I4", "option": "O1"},
    )
    before = copy.deepcopy(slip)
    # 美方那一侧欠的是 I3=60（对它自己没好处，是让步），得到的是朝方「不动核查」。
    answer = api.ai_side_talk_reply(scenario, slip, "us", relationships={"us": {"kp": 15}})
    assert answer["reason"] == "trust_gate"
    assert slip == before
    with pytest.raises(api.ApiError):
        api.ai_side_talk_reply(scenario, slip, "jp", relationships={"jp": {"us": 50}})


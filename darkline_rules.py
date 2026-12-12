"""暗线判定（W10）：三类币种 × 兑现 / 违约 / 解除的纯函数判定器。

本模块只吃两样东西：**交易单 dict** 与 **条款事件 dict**（``clause_freeze`` /
``ballot_open`` / ``ballot_settle`` / ``obligor_action``，形状由
:mod:`darkline_contract` 冻结）。它不读会话、不碰 HTTP、不判信任、不写
``settlements`` —— 信任 ±2 / −20 与流水写入是 W11 的事。本模块只回答一个问题：

    这项义务现在是什么结果，因为哪一件事？

判定表（PRD §3.2，直接就是单测矩阵）
-----------------------------------
==========  ==========================  ===========================  ==========================
币种        兑现 ``honored``             违约 ``broken``               解除 ``released``
==========  ==========================  ===========================  ==========================
**票**      表决稿含约定选项且投 yes     表决稿含约定选项但投 no/弃权  表决稿不含约定选项，或终局前未表决
**提案**    义务方正式提交过该选项       有过机会但直到冻结仍未提交     终局前条款未开放
**不作为**  直到冻结义务方均未提交       义务方正式提交过该选项         终局前条款未开放
==========  ==========================  ===========================  ==========================

判定时点（PRD §4.1）
--------------------
- **票**：目标条款唯一一次表决结算（``ballot_settle``）。只认与该条款
  ``ballot_open`` 配对的那一张，**不等后续任何表决**。
- **提案**：义务方正式提交时立即 ``honored``；否则 ``clause_freeze`` 时 ``broken``。
- **不作为**：义务方正式提交时立即 ``broken``；否则 ``clause_freeze`` 时 ``honored``。
- 终局前目标事件始终未发生 → ``released``。**不根据退出意图推断违约**。

三条不可协商的口径
------------------
1. **只认义务方本人的行为**。第三方提交同一选项，既不能替义务方兑现提案，
   也不能把承诺不作为的一方变成违约方（第三方行为隔离）。
2. **双方义务独立结算**。两项义务可以不同时点、不同结果；整体状态
   ``accepted → partially_settled → settled``，只有双方都进入结束态才 ``settled``。
3. **已结束的义务不再改判**。一次结算即永久关闭：后续再冒出的事件（重复结算、
   错配 ballot、补交提案）都不会把 ``honored`` 改成 ``broken``，也不存在
   ``reopen`` 这类动作——「已锁定条款不能因暗线请求重开」在判定层表现为
   「结算函数只往前走」。

一处口径选择
------------
提案 / 不作为的判定窗口是**目标条款的谈判窗口**（冻结之前），不区分提交发生在
接受这张单之前还是之后。PRD §3.2 的锚点就是条款窗口本身（「目标条款谈判窗口内，
义务方本人正式提交约定选项」）；接受时目标条款必须还开着（W8 已拦），所以这个
窗口总是覆盖接受的时点。若产品之后要改成「接受之后才算」，只需给
:func:`_submitted_at` 再补一道接受轮次的下界，其余判定不变。

为什么单独成模块
----------------
``darkline_contract`` 定形状、``api.py`` 做写入，判定若也塞进 ``api.py``，
19 条单测就得先起一个 FastAPI 会话；而「九组组合」本身只是「两个 dict 进、
一个结果出」。因此判定全部落在本模块的纯函数里，``api.py`` 只负责调用与持久化
（W11）。这也是 ``negotiation_rules.py`` / ``neg_events.py`` 的既有分工。

刻意不放在这里
--------------
- 信任加减分与等级阈值：阈值只有一份，在 ``api.relationship_level``；
  ``honored`` → +2、``broken`` → −20 的落法是 W11 的写入层。
- ``settlements`` 流水：本模块返回「判定流水」，写不写、写哪些字段由 W11 定。
- 超时 / 谈崩：未接受交易的三种收尾在 W9 的 ``sweep_side_talks``，事件驱动、
  不扣信任；判定器只处理 ``accepted`` 及之后的义务。
"""
from __future__ import annotations

import copy
import math
from typing import Any, Iterable, Mapping

import darkline_contract as dc

__all__ = [
    "FINAL_RESULTS",
    "FORMAL_OFFER_ACTIONS",
    "JUDGMENT_TRIGGERS",
    "SETTLED_STATUSES",
    "option_key",
    "clause_events",
    "event_stream",
    "formal_offer_events",
    "obligation_verdict",
    "settle_slip",
    "settle_ledger",
]

#: 一项义务的结束态（``pending`` 之外的全部结果）。
FINAL_RESULTS: tuple[str, ...] = ("honored", "broken", "released")
#: 判定所依据的事件：四个契约事件 + 终局兜底（终局不是条款事件，是会话状态）。
JUDGMENT_TRIGGERS: tuple[str, ...] = dc.EVENTS + ("terminal",)
#: 会参与结算的交易单状态：只有「已接受」及之后才有义务可判。
SETTLED_STATUSES: tuple[str, ...] = ("accepted", "partially_settled")
#: 引擎里算「正式提交条款取值」的行动类型。
#:
#: 与 ``engine.validator.OFFER_ACTIONS`` / ``negotiation_rules.OFFER_ACTIONS``
#: 同源：``offer`` / ``counter_offer`` / ``conditional_exchange`` / ``final_offer``。
#: 这里不 import 引擎（判定器要能脱开引擎单独跑），所以照 ``negotiation_rules``
#: 的既有做法留一份常量；漂移由测试对着引擎常量断言。
FORMAL_OFFER_ACTIONS: tuple[str, ...] = (
    "offer",
    "counter_offer",
    "conditional_exchange",
    "final_offer",
)


# ---------------------------------------------------------------------------
# 选项比较口径（与 api.side_talk_option 同一份规范化，不另写一套）
# ---------------------------------------------------------------------------
def option_key(value: Any) -> str:
    """把条款取值规范成可比较的字符串。

    交易单里的 ``option`` 按契约是**字符串**（``"40"``），而引擎的冻结文本
    ``draft_value`` / 报价账本里数值条款存的是**数字**（``40``）。若两边直接比，
    ``40 == "40"`` 会判成两个选项，票类义务就永远落在 ``released``。所以比较前
    统一走这一份规范化：数字统一成契约字符串（整数不带小数点）。

    这正是 ``api.side_talk_option`` 的数值分支所用的规则；后者在 W10 改为调用
    本函数，保证「选项规范化只有一份」（W7 冻结口径第 4 条）。
    """
    if isinstance(value, bool):
        raise dc.ContractError(f"条款取值不能是布尔值：{value!r}")
    if isinstance(value, str):
        number = _as_number(value)
        return value if number is None else _number_key(number)
    if isinstance(value, (int, float)):
        number = float(value)
        if not math.isfinite(number):
            raise dc.ContractError(f"条款取值必须是有限数值：{value!r}")
        return _number_key(number)
    raise dc.ContractError(f"条款取值必须是字符串或数值，收到 {type(value).__name__}")


def _as_number(text: str) -> float | None:
    """可解析成有限数值的字符串返回数值；否则 ``None``（``"O2"`` 走这条）。"""
    try:
        number = float(text)
    except (TypeError, ValueError):
        return None
    return number if math.isfinite(number) else None


def _number_key(number: float) -> str:
    """数值的契约字符串：整数不带小数点，其余用 ``repr``（与 W7 实现一致）。"""
    return str(int(number)) if number == int(number) else repr(number)


# ---------------------------------------------------------------------------
# 事件源：只认契约冻结的四类条款事件，按账本顺序
# ---------------------------------------------------------------------------
def clause_events(events: Iterable[Mapping[str, Any]] | None) -> list[dict]:
    """从公开事件账本里筛出条款事件，保持原顺序。

    与 ``clause_flow.clause_events`` 同一口径（按 ``event`` 键筛，不假设有
    ``type`` 信封）。顺序在这里有语义：判定要用「事件先后」区分「冻结前提交」
    与「冻结后补交」，所以不能排序、不能去重。
    """
    out: list[dict] = []
    for event in events or []:
        if isinstance(event, Mapping) and event.get("event") in dc.EVENTS:
            out.append(dict(event))
    return out


def formal_offer_events(
    actions: Iterable[Mapping[str, Any]] | None,
    clause_ids_by_name: Mapping[str, str],
) -> list[dict]:
    """把引擎公开行动账本里的正式报价，转成契约形状的 ``obligor_action`` 事件。

    「正式提交」指 ``offer`` / ``counter_offer`` / ``conditional_exchange`` /
    ``final_offer`` 四种报价动作里的 ``offer_patch[条款名].option``——草稿不算、
    公开表态（``statement`` / ``probe``）不算、``accept`` / ``reject`` 不算。
    每条 patch 产生一条事件，条款名按 ``clause_ids_by_name`` 换成条款 id
    （与 ``/state.clause.states[].clause_id``、交易单 ``terms.*.clause`` 同源）。

    为什么不在这里发事件：发事件要写 ``engine.state.public_events``，那是 ``api.py``
    的写事务（W11）。本函数只做**纯转换**，既可用来在正式报价路径上补发事件，
    也可在结算时从行动账本现推——两条路都指向同一份「谁在什么时候正式提交了什么」。
    """
    table = dict(clause_ids_by_name or {})
    out: list[dict] = []
    for action in actions or []:
        if not isinstance(action, Mapping):
            continue
        if action.get("type") != "action":
            continue
        if action.get("action_type") not in FORMAL_OFFER_ACTIONS:
            continue
        actor = action.get("actor")
        patch = action.get("offer_patch")
        global_round = action.get("round")
        if not isinstance(actor, str) or not actor or not isinstance(patch, Mapping):
            continue
        if isinstance(global_round, bool) or not isinstance(global_round, int):
            continue
        if global_round < 1:
            continue
        version = action.get("version")
        optional = (
            {"proposal_version": version}
            if isinstance(version, int) and not isinstance(version, bool) and version >= 0
            else {}
        )
        for name, entry in patch.items():
            clause_id = table.get(name)
            if not isinstance(clause_id, str) or not clause_id:
                continue
            option = entry.get("option") if isinstance(entry, Mapping) else entry
            if option is None:
                continue
            try:
                key = option_key(option)
            except dc.ContractError:
                continue
            if not key:
                continue
            out.append(
                dc.make_event(
                    "obligor_action",
                    actor=actor,
                    clause_id=clause_id,
                    option=key,
                    global_round=global_round,
                    **optional,
                )
            )
    return out


def event_stream(
    ledger: Iterable[Mapping[str, Any]] | None,
    clause_ids_by_name: Mapping[str, str],
) -> list[dict]:
    """把公开事件账本展开成判定器要的**按时序**事件流。

    - 已经落账的条款事件（``clause_freeze`` / ``ballot_open`` / ``ballot_settle`` /
      已发出的 ``obligor_action``）按原顺序保留；
    - ``type=action`` 的正式报价在**它自己那一笔的位置**派生成 ``obligor_action``。

    为什么不能直接 ``formal_offer_events(public_events, …)``：派生出的事件会全部落在
    账本末尾，:func:`_submitted_at` 会以为每一次提交都发生在冻结之后，提案义务于是
    永远判成 ``broken``。顺序是判定的输入，不是展示细节——同一个函数，换一种拼法就
    是两条真值。
    """
    out: list[dict] = []
    for event in ledger or []:
        if not isinstance(event, Mapping):
            continue
        if event.get("event") in dc.EVENTS:
            out.append(dict(event))
            continue
        if event.get("type") == "action":
            out.extend(formal_offer_events([event], clause_ids_by_name))
    return out


# ---------------------------------------------------------------------------
# 单条义务的判定
# ---------------------------------------------------------------------------
def obligation_verdict(
    slip: Mapping[str, Any],
    side: str,
    *,
    events: Iterable[Mapping[str, Any]] | None,
    terminal: bool = False,
    global_round: int | None = None,
) -> dict | None:
    """一项义务此刻的判定；还没到判定时点返回 ``None``（= ``pending``）。

    返回的 dict 是「判定流水」的一条，字段与 PRD §7.1 的 ``settlements`` 条目
    对齐，W11 直接照它写账：``side / obligor / other / clause_id / option /
    result / trigger / global_round / ballot_id / proposal_version / note``。

    - ``other``：另一方席位。``honored`` 时它是信任加分的那一方，``broken`` 时
      是受害方——W11 的「只扣受害方一格」读这一个字段，不自己再推一遍朝向。
    - ``trigger``：判定所依据的事件名（``ballot_settle`` / ``clause_freeze`` /
      ``obligor_action``），终局兜底记 ``terminal``。
    """
    if side not in ("proposer", "counterparty"):
        raise dc.ContractError(f"side 只能是 proposer/counterparty，收到 {side!r}")
    current = dc.validate_slip(slip)
    if current["status"] not in SETTLED_STATUSES:
        return None
    if current["obligation_results"][side] != "pending":
        # 已结算的义务不再改判（也自然幂等）：这是「已锁定不重开」的判定层形态。
        return None
    term = current["terms"][f"{side}_owes"]
    obligor = current[side]
    other = current["counterparty" if side == "proposer" else "proposer"]
    return _verdict(
        term=term,
        obligor=obligor,
        other=other,
        side=side,
        ordered=clause_events(events),
        terminal=bool(terminal),
        global_round=global_round,
    )


def _verdict(
    *,
    term: Mapping[str, Any],
    obligor: str,
    other: str,
    side: str,
    ordered: list[dict],
    terminal: bool,
    global_round: int | None,
) -> dict | None:
    """按币种分派；``ordered`` 必须是已按账本顺序筛好的条款事件。"""
    kind = term["kind"]
    clause_id = term["clause"]
    option = str(term["option"])
    if kind == "vote":
        return _vote_verdict(
            obligor=obligor,
            other=other,
            side=side,
            ordered=ordered,
            clause_id=clause_id,
            option=option,
            terminal=terminal,
            global_round=global_round,
        )
    freeze_at, freeze = _freeze_of(ordered, clause_id)
    submitted = _submitted_at(ordered, clause_id, obligor, option, before=freeze_at)
    if kind == "propose":
        if submitted is not None:
            action = submitted[1]
            return _record(
                side=side, obligor=obligor, other=other, clause_id=clause_id,
                option=option, result="honored", trigger="obligor_action",
                global_round=_round_of(action, global_round),
                note=f"义务方在条款窗口内正式提交了 {clause_id}={option}。",
            )
        if freeze is not None:
            return _record(
                side=side, obligor=obligor, other=other, clause_id=clause_id,
                option=option, result="broken", trigger="clause_freeze",
                global_round=_round_of(freeze, global_round),
                note=f"{clause_id} 已冻结，义务方始终未正式提交 {clause_id}={option}。",
            )
        if terminal:
            return _released(
                side=side, obligor=obligor, other=other, clause_id=clause_id,
                option=option, global_round=global_round,
                note=f"终局前 {clause_id} 未开放，义务方没有合法提交机会。",
            )
        return None
    # inaction：与提案镜像——「提交过」是违约，「到冻结都没提交」才兑现。
    if submitted is not None:
        action = submitted[1]
        return _record(
            side=side, obligor=obligor, other=other, clause_id=clause_id,
            option=option, result="broken", trigger="obligor_action",
            global_round=_round_of(action, global_round),
            note=f"义务方正式提交了 {clause_id}={option}，与「不作为」承诺相反。",
        )
    if freeze is not None:
        return _record(
            side=side, obligor=obligor, other=other, clause_id=clause_id,
            option=option, result="honored", trigger="clause_freeze",
            global_round=_round_of(freeze, global_round),
            note=f"{clause_id} 已冻结，义务方始终未正式提交 {clause_id}={option}。",
        )
    if terminal:
        return _released(
            side=side, obligor=obligor, other=other, clause_id=clause_id,
            option=option, global_round=global_round,
            note=f"终局前 {clause_id} 未开放，本项解除。",
        )
    return None


def _vote_verdict(
    *,
    obligor: str,
    other: str,
    side: str,
    ordered: list[dict],
    clause_id: str,
    option: str,
    terminal: bool,
    global_round: int | None,
) -> dict | None:
    """票类：只读该条款唯一一次表决的冻结快照，不等后续任何表决。"""
    settle = _ballot_of(ordered, clause_id)
    if settle is not None:
        draft = settle["draft_value"]
        ballot = {
            "ballot_id": settle["ballot_id"],
            "proposal_version": settle["proposal_version"],
        }
        if option_key(draft) != option_key(option):
            return _record(
                side=side, obligor=obligor, other=other, clause_id=clause_id,
                option=option, result="released", trigger="ballot_settle",
                global_round=_round_of(settle, global_round),
                note=(
                    f"表决稿不含 {clause_id}={option}（冻结文本为 "
                    f"{draft if draft != '' else '空文本'}），本项解除、不扣分。"
                ),
                **ballot,
            )
        stance = (settle.get("votes") or {}).get(obligor)
        passed = "通过" if settle.get("passed") else "未通过"
        if stance == "yes":
            return _record(
                side=side, obligor=obligor, other=other, clause_id=clause_id,
                option=option, result="honored", trigger="ballot_settle",
                global_round=_round_of(settle, global_round),
                note=(
                    f"表决稿含 {clause_id}={option}，义务方投了 yes；"
                    f"条款{passed}不影响本次守约判定。"
                ),
                **ballot,
            )
        return _record(
            side=side, obligor=obligor, other=other, clause_id=clause_id,
            option=option, result="broken", trigger="ballot_settle",
            global_round=_round_of(settle, global_round),
            note=(
                f"表决稿含 {clause_id}={option}，但义务方投了 "
                f"{stance if stance in dc.VOTE_VALUES else '（缺票）'}。"
            ),
            **ballot,
        )
    if terminal:
        return _released(
            side=side, obligor=obligor, other=other, clause_id=clause_id,
            option=option, global_round=global_round,
            note=f"终局前 {clause_id} 未表决，本项解除、不扣分。",
        )
    return None


# ---------------------------------------------------------------------------
# 整张交易单的结算
# ---------------------------------------------------------------------------
def settle_slip(
    slip: Mapping[str, Any],
    *,
    events: Iterable[Mapping[str, Any]] | None,
    terminal: bool = False,
    global_round: int | None = None,
) -> tuple[dict, list[dict]]:
    """结算一张交易单，返回（新副本，本次新产生的判定流水）。

    - 只处理 ``accepted`` / ``partially_settled``：未接受（``pending`` /
      ``countered`` / ``rejected`` / ``expired``）与已 ``settled`` 的单原样返回，
      超时归 W9、账本读取归 W8，都不在本函数里。
    - 双方义务独立判定，**可以不同时点、不同结果**：一方结束时整体进
      ``partially_settled``，双方都结束才 ``settled``（PRD §4.3）。
    - 幂等：已结束的义务不再判定，重复调用不追加流水、不改状态。
    """
    current = dc.validate_slip(slip)
    ordered = clause_events(events)
    if current["status"] not in SETTLED_STATUSES:
        return current, []
    updated = copy.deepcopy(current)
    judgments: list[dict] = []
    for side in ("proposer", "counterparty"):
        if updated["obligation_results"][side] != "pending":
            continue
        term = updated["terms"][f"{side}_owes"]
        verdict = _verdict(
            term=term,
            obligor=updated[side],
            other=updated["counterparty" if side == "proposer" else "proposer"],
            side=side,
            ordered=ordered,
            terminal=bool(terminal),
            global_round=global_round,
        )
        if verdict is None:
            continue
        updated["obligation_results"][side] = verdict["result"]
        judgments.append(verdict)
    results = list(updated["obligation_results"].values())
    if all(result in FINAL_RESULTS for result in results):
        target = "settled"
    elif any(result in FINAL_RESULTS for result in results):
        target = "partially_settled"
    else:
        target = updated["status"]
    if target != updated["status"]:
        dc.require_transition(updated["status"], target)
        updated["status"] = target
    return dc.validate_slip(updated), judgments


def settle_ledger(
    side_talks: Iterable[Mapping[str, Any]] | None,
    *,
    events: Iterable[Mapping[str, Any]] | None,
    terminal: bool = False,
    global_round: int | None = None,
) -> tuple[list[dict], list[dict]]:
    """结算整本账，返回（新账本，本次新产生的判定流水）。

    12/11 之前的自由文本暗线记录（没有 ``status``）原样进出，不判定、不补字段——
    读旧局不能因为一条没有状态机的记录而 500（与 W9 的扫描同一口径）。

    流水里补一个 ``slip_id``：W11 要照它写 ``settlements`` 并据此改成对信任，
    没有单据 id 就无法把「谁守约 / 谁违约」挂回具体那张单。
    """
    ordered = clause_events(events)
    ledger: list[dict] = []
    judgments: list[dict] = []
    for item in side_talks or []:
        if not isinstance(item, Mapping) or "status" not in item:
            ledger.append(copy.deepcopy(item))
            continue
        updated, new = settle_slip(
            item, events=ordered, terminal=terminal, global_round=global_round
        )
        ledger.append(updated)
        for verdict in new:
            entry = dict(verdict)
            entry["slip_id"] = updated["id"]
            judgments.append(entry)
    return ledger, judgments


# ---------------------------------------------------------------------------
# 判定流水
# ---------------------------------------------------------------------------
def _record(
    *,
    side: str,
    obligor: str,
    other: str,
    clause_id: str,
    option: str,
    result: str,
    trigger: str,
    global_round: int | None,
    note: str,
    ballot_id: str | None = None,
    proposal_version: int | None = None,
) -> dict:
    """一条判定流水（字段与 PRD §7.1 的 ``settlements`` 条目对齐）。"""
    if result not in FINAL_RESULTS:
        raise dc.ContractError(f"判定结果只能是 {'/'.join(FINAL_RESULTS)}，收到 {result!r}")
    if trigger not in JUDGMENT_TRIGGERS:
        raise dc.ContractError(
            f"判定事件只能是 {'/'.join(JUDGMENT_TRIGGERS)}，收到 {trigger!r}"
        )
    return {
        "side": side,
        "obligor": obligor,
        "other": other,
        "clause_id": clause_id,
        "option": option,
        "result": result,
        "trigger": trigger,
        "global_round": global_round,
        "ballot_id": ballot_id,
        "proposal_version": proposal_version,
        "note": note,
    }


def _released(
    *,
    side: str,
    obligor: str,
    other: str,
    clause_id: str,
    option: str,
    global_round: int | None,
    note: str,
) -> dict:
    """终局兜底：目标事件始终没发生 → ``released``（无惩罚，只留痕）。"""
    return _record(
        side=side, obligor=obligor, other=other, clause_id=clause_id,
        option=option, result="released", trigger="terminal",
        global_round=global_round, note=note,
    )


# ---------------------------------------------------------------------------
# 事件索引（按条款 + 顺序）
# ---------------------------------------------------------------------------
def _round_of(event: Mapping[str, Any], fallback: int | None) -> int | None:
    value = event.get("global_round")
    if isinstance(value, int) and not isinstance(value, bool) and value >= 1:
        return value
    return fallback


def _freeze_of(ordered: list[dict], clause_id: str) -> tuple[int | None, dict | None]:
    """该条款的冻结事件与它在账本里的下标（同一事件只可能有一条）。"""
    for index, event in enumerate(ordered):
        if event["event"] == "clause_freeze" and event["clause_id"] == clause_id:
            return index, event
    return None, None


def _ballot_of(ordered: list[dict], clause_id: str) -> dict | None:
    """该条款唯一一次表决的结算事件；只认与 ``ballot_open`` 配对的那一张。

    每条款只表决一次（W4 在状态层钉死），所以正常情况下只有一条。这里仍按
    ``ballot_id`` 配对取第一条：万一账本里混进一条错配的结算事件（旧存档、
    坏重放），宁可当「还没表决」等终局兜底，也不要拿错文本判票类义务。
    """
    opened: dict | None = None
    settles: list[dict] = []
    for event in ordered:
        if event["event"] not in ("ballot_open", "ballot_settle"):
            continue
        if event["clause_id"] != clause_id:
            continue
        if event["event"] == "ballot_open":
            if opened is None:
                opened = event
            continue
        settles.append(event)
    if opened is not None:
        for settle in settles:
            if settle["ballot_id"] == opened["ballot_id"]:
                return settle
        return None
    return settles[0] if settles else None


def _submitted_at(
    ordered: list[dict],
    clause_id: str,
    obligor: str,
    option: str,
    *,
    before: int | None,
) -> tuple[int, dict] | None:
    """义务方本人在**冻结之前**正式提交过该选项的第一次（下标，事件）。

    - 只认 ``actor == obligor``：第三方提交同选项既不能代兑现提案，也不能把
      承诺不作为的一方变成违约方（PRD §3.2 补充规则）。
    - 只认 ``before`` 之前：冻结之后再出现的提交不属于本条款的谈判窗口。
    """
    key = option_key(option)
    for index, event in enumerate(ordered):
        if event["event"] != "obligor_action":
            continue
        if before is not None and index >= before:
            break
        if event["clause_id"] != clause_id or event["actor"] != obligor:
            continue
        if option_key(event["option"]) == key:
            return index, event
    return None

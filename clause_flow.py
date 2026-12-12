"""逐条款流程（阶段七）：条款状态初始化、双时间轴、结束判定与开票。

本模块只做六件事，全部是纯函数或被显式调用的状态推进：

1. **初始化**：建局时把场景条款（``scenario["clauses"]``）转成「条款状态」，
   形状直接用 W1 契约 ``darkline_contract.empty_clause_state``，不另造一套字段；
2. **双时间轴**：``global_round`` 整局递增，``clause_round`` / ``current_clause_index``
   由会话记录持有——每条款不再固定 5 轮，这两个值**不能**再从 ``global_round``
   用整除推出来（见下）；
3. **结束判定**（12/12 起）：一轮结束后判断当前条款是否「谈完」——
   全员正式表态且取值一致（converged）、2/3 支持结束动议（motion），
   或已经到第 5 轮上限（cap）；
4. **冻结与开票**：结束即冻结当前条款的提案版本，产出 ``clause_freeze`` /
   ``ballot_open`` 两个 §5 事件，并把条款推进到 ``voting``；
5. **表决与结算**（W4）：一席一票、票绑在 ``ballot_id`` 上、重复投票直接拒绝；
   全部席位投完才 ``ballot_settle``，据票数把条款定为 ``passed`` / ``not_passed``
   并永久锁定，随后推进到下一条款（或进入 ``final_review``）；
6. **最终协议**（W5）：全部条款锁定后按 PRD §9.1 组协议文本——通过采用新文本、
   未通过有原条款维持现状、无原条款不纳入——并给出「修改 X / 维持 Y / 未采用 Z」
   三个计数。这一份口径同时供签署门、结局求值与复盘使用，只写一次；
7. **事件重放**：按公开事件重建条款状态与当前条款/轮次。``fork`` 回溯到旧版本时，
   条款状态与计数器必须跟着快照回退——引擎存档里带着事件，重放即可。

12/12 口径变更（覆盖《逐条款 PRD》v1.1 的「固定 5 轮」）
---------------------------------------------------------
- 一轮 = 所有有效席位各行动一次；
- 每条款**最多** 5 轮（每席最多 5 次表态），但不是固定长度：任一轮末满足
  ``converged`` / ``motion`` 就提前冻结开票；到第 5 轮末仍未结束则 ``cap`` 强制开票。
- 所以「第 5 轮」是上限，不是排期；``clause_round`` 必须显式存，不能再整除推。

刻意不做
--------
- 不改引擎 ``state.phase``：那是旧双边语义，换掉会让现有 300+ 条回归一起红；
- 不碰暗线：交易单、成对信任另在 ``darkline_contract`` 与阶段八的账本里。

为什么结算也要写成纯函数
------------------------
``settle_ballot`` 与 :func:`rebuild` 必须给出**同一份**条款状态：``fork`` 用事件
重放，现场推进用写入方，两处只要有一处口径不同，子会话就会拿着「通过」的条款
做「未通过」的后续判定。所以定值规则（通过采用新文本 / 未通过维持现状 / 无原
条款不纳入）只写一份，在 :func:`final_value_for` 里；结算与重放都调它。

表决推进的时点
--------------
``ballot_settle`` 记的是**冻结那一轮**的 ``global_round``（表决本身不占轮次），
推进由 :func:`advance` 给出「下一条款从第 1 轮开始」；引擎 ``next_round`` 由
API 层调用，本模块不引引擎。``final_review`` 时轮次固定为
``MAX_ROUNDS_PER_CLAUSE``，与 :func:`rebuild` 的推导保持一字不差。

为什么事件进 ``engine.state.public_events``
-------------------------------------------
事件是跨阶段唯一接口（§5）。放进公开事件账本有三个直接好处：

1. 引擎存档 / 按手快照 / ``fork`` 天然带上事件源，不用给会话记录再加一张事件表；
2. ``fork`` 回溯到冻结之前时，按子会话的事件重放就能回到「未冻结」；
3. 阶段九的判定器只读「账本 + 事件」，事件与账本同源，不会出现两份真值。

``public_events`` 里已有的消费者都按 ``type`` 过滤（行动账本只看 ``action``，
事件卡只看 ``index_change``），所以新增的条款事件不会污染它们。

为什么 ``timeline`` 还留着
--------------------------
:func:`timeline` 是 W2 的实现（每条款固定 5 轮、由 ``global_round`` 整除推出）。
12/12 起主流程不再用它，只保留两处用途：旧存档没有计数器时按旧口径迁移，
以及历史用例对「旧布局」的回归。新代码一律读 ``clause_round`` /
``current_clause_index``。

``clause_phase`` 不由本模块推导：它是条款流程自己的阶段（negotiating / voting /
final_review / signing / terminal），由状态推进写入；引擎终局映射成 ``terminal``
是投影规则，见 :func:`phase_for`。
"""
from __future__ import annotations

import copy
from dataclasses import dataclass
from typing import Any, Iterable, Mapping

import darkline_contract as dc

__all__ = [
    "BLOCKED_PHASES",
    "CLAUSE_MODE",
    "CLAUSE_PHASES",
    "CLOSE_REASONS",
    "MAX_ROUNDS_PER_CLAUSE",
    "PROTOCOL_RESULTS",
    "RESULT_MAINTAINED",
    "RESULT_MODIFIED",
    "RESULT_REJECTED",
    "SIGNING_PHASES",
    "Timeline",
    "activate",
    "actions_blocked",
    "advance",
    "all_locked",
    "cast_vote",
    "clause_events",
    "clause_ids",
    "clause_names",
    "clause_result",
    "close_reason",
    "final_protocol",
    "final_value_for",
    "freeze_and_open",
    "initialize",
    "phase_for",
    "proposal_versions",
    "protocol_summary",
    "rebuild",
    "settle_ballot",
    "states_view",
    "timeline",
    "total_rounds",
    "validate_states",
    "voting_index",
]

#: 逐条款模式的会话标识（逐条款 PRD §11 的 ``negotiation_mode``）。
CLAUSE_MODE = "clause_by_clause"
#: 条款流程阶段（形状只由 W1 契约定义一份）。
CLAUSE_PHASES = dc.CLAUSE_PHASES
#: 每条条款**最多** 5 轮；到顶只强制进入表决，不结束整局。
MAX_ROUNDS_PER_CLAUSE = dc.MAX_ROUNDS_PER_CLAUSE
#: 条款结束的三种原因（顺序即优先级）。
CLOSE_REASONS = ("converged", "motion", "cap")
#: 冻结之后不允许再提交行动的条款阶段。``terminal`` 在这里是兜底：
#: 引擎终局本来就会被 /action 的终局锁拦住，多一道判断只为了避免顺序差异。
BLOCKED_PHASES = ("voting", "final_review", "signing", "terminal")
#: 允许「整份协议签署」的条款阶段（W5 的签署门）。``voting`` 仍只认条款表决，
#: ``negotiating`` 还没谈完，都不在这张表里。
SIGNING_PHASES = ("final_review", "signing")
#: 条款在最终协议里的三种归属（PRD §9.1）。顺序即「修改 / 维持 / 未采用」的展示顺序。
RESULT_MODIFIED = "modified"
RESULT_MAINTAINED = "maintained"
RESULT_REJECTED = "rejected"
PROTOCOL_RESULTS = (RESULT_MODIFIED, RESULT_MAINTAINED, RESULT_REJECTED)
#: 最终协议的文本来源说明（写进 ``agreement.clauses[].note``，供复盘展示）。
_NOTE_BY_RESULT = {
    RESULT_MODIFIED: "本次表决通过，采用新文本",
    RESULT_MAINTAINED: "本次表决未通过，维持原条款",
}


@dataclass(frozen=True)
class Timeline:
    """当前进度：第 ``index`` 条条款（0 基）的第 ``round_in_clause`` 轮（1 基）。"""

    index: int
    round_in_clause: int
    total: int


def _clause_name(clause: Mapping[str, Any]) -> str | None:
    name = clause.get("name")
    return name if isinstance(name, str) and name.strip() else None


def _clause_id(clause: Mapping[str, Any], name: str) -> str:
    """条款 id 优先取案例议题号（I1…I5），没有就退回条款名。

    暗线交易单的 ``terms.clause`` 写的就是这个 id（PRD §7.1 用 ``"I1"``），
    所以这里必须与案例包的 ``issue_id`` 对齐，不能用数组下标。
    """
    issue_id = clause.get("issue_id")
    if isinstance(issue_id, str) and issue_id.strip():
        return issue_id
    return name


def clause_ids(scenario: Mapping[str, Any]) -> list[str]:
    """按场景顺序返回条款 id；无名条款跳过（与 ``project_clause_defs`` 同口径）。"""
    ids: list[str] = []
    for clause in scenario.get("clauses") or []:
        if not isinstance(clause, Mapping):
            continue
        name = _clause_name(clause)
        if name is None:
            continue
        ids.append(_clause_id(clause, name))
    return ids


def clause_names(scenario: Mapping[str, Any]) -> list[str]:
    """按场景顺序返回条款名；与 :func:`clause_ids` 一一对应。

    引擎的报价 / 方案按条款名索引（``scenario["clauses"][].name``），而条款状态
    与暗线交易单按 id 索引（``I1``…），两者靠这份同序表对齐。
    """
    names: list[str] = []
    for clause in scenario.get("clauses") or []:
        if not isinstance(clause, Mapping):
            continue
        name = _clause_name(clause)
        if name is not None:
            names.append(name)
    return names


def total_rounds(clause_count: int) -> int:
    """逐条款主流程的总谈判轮次：条款数 × 5（表决不占轮次）。"""
    if isinstance(clause_count, bool) or not isinstance(clause_count, int):
        raise dc.ContractError(f"clause_count 必须是整数，收到 {clause_count!r}")
    if clause_count < 0:
        raise dc.ContractError(f"clause_count 不能为负，收到 {clause_count}")
    return clause_count * MAX_ROUNDS_PER_CLAUSE


def initialize(scenario: Mapping[str, Any]) -> list[dict]:
    """建局初始化：每个场景条款一份 ``pending`` 条款状态。

    ``has_baseline`` / ``baseline_value`` 直接取场景条款的 ``initial``：
    案例包的 ``initial`` 就是「原条款 / 现状」，缺 ``initial`` 的条款视为
    「本局没有原条款」，未通过时新提案不纳入最终协议（逐条款 PRD §7.4）。
    """
    states: list[dict] = []
    for clause in scenario.get("clauses") or []:
        if not isinstance(clause, Mapping):
            continue
        name = _clause_name(clause)
        if name is None:
            continue
        clause_id = _clause_id(clause, name)
        baseline = clause.get("initial")
        has_baseline = baseline is not None
        states.append(
            dc.empty_clause_state(
                clause_id,
                len(states),
                has_baseline=has_baseline,
                baseline_value=baseline if has_baseline else None,
            )
        )
    return states


def activate(states: list[dict], index: int) -> list[dict]:
    """把第 ``index`` 条条款从 ``pending`` 推进到 ``negotiating``（原地、幂等）。

    只在「该条款还没开始谈」时生效：已进入 ``voting`` / 已锁定的条款不会被
    改回谈判中。建局与旧存档恢复都走这里，因此同一份存档读两次结果一致。
    """
    if isinstance(index, bool) or not isinstance(index, int):
        raise dc.ContractError(f"index 必须是整数，收到 {index!r}")
    if 0 <= index < len(states) and states[index].get("status") == "pending":
        states[index]["status"] = "negotiating"
    return states


def validate_states(states: Any, scenario: Mapping[str, Any]) -> list[dict]:
    """校验存档里的条款状态与场景条款一一对应，返回规范化副本。

    旧存档没有 ``clauses`` 时由调用方走 :func:`initialize`；这里只处理
    「有这份数据但不合法」——宁可让会话恢复失败并报 500，也不要把错位的
    条款状态读进来（错位后 ``ballot_id`` 会记到别的条款上）。
    """
    expected = clause_ids(scenario)
    if not isinstance(states, list):
        raise dc.ContractError(f"clauses 必须是数组，收到 {type(states).__name__}")
    if len(states) != len(expected):
        raise dc.ContractError(
            f"clauses 必须与场景条款一一对应：期望 {len(expected)} 条，收到 {len(states)} 条"
        )
    out: list[dict] = []
    for position, state in enumerate(states):
        checked = dc.validate_clause_state(state)
        if checked["index"] != position:
            raise dc.ContractError(
                f"clauses[{position}].index 应为 {position}，收到 {checked['index']}"
            )
        if checked["clause_id"] != expected[position]:
            raise dc.ContractError(
                f"clauses[{position}].clause_id 应为 {expected[position]!r}，"
                f"收到 {checked['clause_id']!r}"
            )
        out.append(checked)
    return out


def proposal_versions(
    scenario: Mapping[str, Any], offers: Iterable[Mapping[str, Any]]
) -> dict[str, int]:
    """每个条款最近一次被正式报价的版本号（``clause_id -> version``）。

    ``offers`` 是引擎报价账本的按时间顺序副本（``Offer.to_dict()``）。报价版本
    全局递增，所以后出现的报价覆盖先出现的；从未被报价的条款记 0（等于「只有
    场景初始值」）。这份映射同时供冻结（写 ``proposal_version``）与投影
    （未冻结条款显示当前提案版本）使用，避免两处口径分叉。
    """
    by_name = dict(zip(clause_names(scenario), clause_ids(scenario)))
    versions = {clause_id: 0 for clause_id in clause_ids(scenario)}
    for offer in offers or []:
        if not isinstance(offer, Mapping):
            continue
        clauses = offer.get("clauses")
        version = offer.get("version")
        if not isinstance(clauses, Mapping) or isinstance(version, bool) or not isinstance(version, int):
            continue
        for name in clauses:
            clause_id = by_name.get(name)
            if clause_id is not None:
                versions[clause_id] = version
    return versions


def clause_events(events: Iterable[Mapping[str, Any]]) -> list[dict]:
    """从公开事件账本里筛出条款事件（按 ``event`` 键，不假设有 ``type`` 信封）。

    条款事件与引擎自身的事件（action / index_change / terminal…）共用
    ``engine.state.public_events``；它们只保证有 ``event`` 键，没有 ``type``。
    任何消费者都必须用 ``.get`` 过滤，不能写 ``event["type"]``——这个入口就是
    给 W4 / W10 用的唯一筛法。
    """
    return [
        dict(event)
        for event in events or []
        if isinstance(event, Mapping) and event.get("event") in dc.EVENTS
    ]


def close_reason(
    clause_round: int,
    *,
    converged: bool = False,
    motion_passed: bool = False,
) -> str | None:
    """本轮结束后当前条款是否该结束；返回 ``converged`` / ``motion`` / ``cap`` / ``None``。

    优先级：收敛 > 动议 > 轮次上限。是否「全员已行动」由调用方判断——本模块
    不引引擎，也不猜轮次是否真的走完。已 ``voting`` / 已锁定的条款是否还能
    冻结由 :func:`freeze_and_open` 兜底（每条款只表决一次）。
    """
    if isinstance(clause_round, bool) or not isinstance(clause_round, int) or clause_round < 1:
        raise dc.ContractError(f"clause_round 必须是 >=1 的整数，收到 {clause_round!r}")
    if converged:
        return "converged"
    if motion_passed:
        return "motion"
    if clause_round >= MAX_ROUNDS_PER_CLAUSE:
        return "cap"
    return None


def freeze_and_open(
    states: list[dict],
    scenario: Mapping[str, Any],
    index: int,
    *,
    draft_value: Any,
    proposal_version: int,
    global_round: int,
    clause_round: int,
    reason: str,
) -> tuple[list[dict], list[dict]]:
    """冻结第 ``index`` 条条款并开启唯一表决，返回（新状态，§5 两个事件）。

    - ``clause_freeze``：本轮结束（收敛 / 动议 / 上限），冻结提案版本；
    - ``ballot_open``：生成唯一 ``ballot_id``（``(clause_id, proposal_version)``
      派生，确定性 id 让 fork 后的两支拿到同一个 ballot）。

    冻结后条款进入 ``voting``，``draft_value`` 就是这一次表决的唯一文本快照。
    没有原条款且无人提案时 ``draft_value`` 为空串：表决的是「无新文本」，
    W4 结算时按未通过 / 不纳入处理；事件契约只接受字符串或数值，不塞 ``None``。

    幂等：已经开过票 / 已锁定的条款再调用一次不产出事件、不改状态。
    "每项条款只表决一次"（PRD §7.1）在状态层就钉死，不靠调用方自觉。
    """
    if isinstance(index, bool) or not isinstance(index, int) or not 0 <= index < len(states):
        raise dc.ContractError(f"条款序号越界：{index!r}")
    if isinstance(proposal_version, bool) or not isinstance(proposal_version, int):
        raise dc.ContractError(f"proposal_version 必须是整数，收到 {proposal_version!r}")
    if proposal_version < 0:
        # 负数不是「没有提案」（那是 0）；吞成 0 会与「从未报价」的 ballot 混淆。
        raise dc.ContractError(f"proposal_version 不能为负，收到 {proposal_version}")
    if isinstance(global_round, bool) or not isinstance(global_round, int) or global_round < 1:
        raise dc.ContractError(f"global_round 必须是 >=1 的整数，收到 {global_round!r}")
    if isinstance(clause_round, bool) or not isinstance(clause_round, int) or clause_round < 1:
        raise dc.ContractError(f"clause_round 必须是 >=1 的整数，收到 {clause_round!r}")
    if reason not in CLOSE_REASONS:
        raise dc.ContractError(f"reason 只能是 {'/'.join(CLOSE_REASONS)}，收到 {reason!r}")
    current = states[index]
    if current.get("locked") is True or current.get("ballot_id") is not None:
        return copy.deepcopy(states), []
    # 场景与条款状态必须在此刻仍然对齐：冻结会写下 ballot_id，写错条款的代价
    # 是整条判定链都投在别的文本上，宁可当场报错。
    expected = clause_ids(scenario)
    found = expected[index] if index < len(expected) else None
    if found != current["clause_id"]:
        raise dc.ContractError(
            f"条款状态与场景错位：第 {index} 条应为 {found!r}，收到 {current['clause_id']!r}"
        )
    result = copy.deepcopy(states)
    clause = result[index]
    clause_id = clause["clause_id"]
    version = proposal_version
    draft = "" if draft_value is None else draft_value
    events = [
        dc.make_event(
            "clause_freeze",
            clause_id=clause_id,
            proposal_version=version,
            draft_value=draft,
            global_round=int(global_round),
            clause_index=index,
            clause_round=clause_round,
            reason=reason,
        ),
        dc.make_event(
            "ballot_open",
            clause_id=clause_id,
            ballot_id=dc.make_ballot_id(clause_id, version),
            proposal_version=version,
            global_round=int(global_round),
            clause_index=index,
            clause_round=clause_round,
        ),
    ]
    ballot_id = events[1]["ballot_id"]
    clause["status"] = "voting"
    clause["ballot_id"] = ballot_id
    clause["draft_value"] = draft
    clause["proposal_version"] = version
    # history 直接留事件本体：重放（fork）与现场推进因此得到同一份记录，
    # 不需要再维护第二套历史字段。
    clause["history"] = list(clause.get("history") or []) + [
        copy.deepcopy(events[0]),
        copy.deepcopy(events[1]),
    ]
    result[index] = dc.validate_clause_state(clause)
    return result, events


def voting_index(states: Iterable[Mapping[str, Any]]) -> int | None:
    """当前处于 ``voting`` 的条款序号；没有则 ``None``。

    「每条款只表决一次」由状态层保证，所以至多一条；真出现两条（坏存档）时
    取第一条——调用方拿它当唯一结算目标，不再另找一遍。
    """
    for position, state in enumerate(states or []):
        if isinstance(state, Mapping) and state.get("status") == "voting":
            return position
    return None


def final_value_for(clause: Mapping[str, Any], passed: bool) -> Any:
    """条款结算后的最终取值（PRD §7.4，只此一份口径）。

    - 通过 → 采用冻结的新文本；
    - 未通过且有原条款 → 维持 ``baseline_value``；
    - 未通过且无原条款 → ``None``（不纳入最终协议）。
    """
    if passed:
        return clause["draft_value"]
    return clause["baseline_value"] if clause["has_baseline"] else None


def all_locked(states: Iterable[Mapping[str, Any]]) -> bool:
    """全部条款都已表决并锁定 = 该进最终确认与整体签署了。

    空条款表**不算**谈完：没有条款（旧双边 / 无议题场景）走的是引擎原有
    终局路径，不能让这里返回 True 把会话误推进 ``final_review``。
    """
    items = list(states or [])
    if not items:
        return False
    return all(state.get("locked") is True for state in items)


def _usable_value(value: Any) -> bool:
    """最终取值是否真的是一段「文本」。空串与 ``None`` 都表示没有可采纳的文本。

    冻结时如果没有原条款也无人提案，``draft_value`` 记的是空串（事件契约不塞
    ``None``）。表决通过只会把空串带进协议，等于「没有约定」——按未采用处理，
    不能让空字符串进最终协议、更不能用它去比结局条件。
    """
    if value is None:
        return False
    if isinstance(value, str) and not value.strip():
        return False
    return True


def clause_result(clause: Mapping[str, Any]) -> str:
    """一条已结算条款在最终协议里的归属：``modified`` / ``maintained`` / ``rejected``。"""
    if not _usable_value(clause.get("final_value")):
        return RESULT_REJECTED
    return RESULT_MODIFIED if clause.get("status") == "passed" else RESULT_MAINTAINED


def protocol_summary(states: Iterable[Mapping[str, Any]]) -> dict:
    """「修改 X / 维持现状 Y / 新提案未采用 Z」三个计数（PRD §9.1 / §13.3.5）。

    只数**已锁定**的条款：谈判中 / 表决中的条款还不能算进最终总结，否则界面
    会在中途显示一半的「维持现状」。``total`` 是条款总数，``settled`` 是已结算数；
    两者相等才说明这份总结是完整的（``complete``）。
    """
    items = list(states or [])
    counts = {RESULT_MODIFIED: 0, RESULT_MAINTAINED: 0, RESULT_REJECTED: 0}
    settled = 0
    for state in items:
        if not isinstance(state, Mapping) or state.get("locked") is not True:
            continue
        settled += 1
        counts[clause_result(state)] += 1
    return {
        **counts,
        "total": len(items),
        "settled": settled,
        "complete": bool(items) and settled == len(items),
    }


def final_protocol(
    states: list[dict], scenario: Mapping[str, Any], *, settled_only: bool = False
) -> dict:
    """全部条款锁定后组最终协议（PRD §9.1，只此一份口径）。

    返回 ``{clauses, rows, summary}``：

    - ``clauses``：可直接写进引擎 ``state.agreement.clauses`` 的文本，键是条款名
      （引擎按条款名索引），值是 ``{"option": 最终取值, "note": 归属说明}``；
    - ``rows``：逐条款的表决结果 / 归属 / 最终文本，供最终协议页与复盘直接渲染；
    - ``summary``：三个计数（见 :func:`protocol_summary`）。

    三条口径与 :func:`final_value_for` 严格同源：通过采用冻结文本、未通过且有
    原条款维持现状、无原条款（或没有可采纳文本）不纳入。**不读引擎报价账本**——
    报价账本里可能还留着未通过的新方案，照它写会把「未通过」写成「已通过」。

    ``settled_only=True``（W17）：终局可能早于「全部条款谈完」（退场 / 轮次耗尽 /
    僵局）。这时只取**已锁定**的条款组协议，不报「尚未全部结算」——已锁定的条款
    不会回滚，它们就是本局实际形成的文本；结局表里「退场 + 条款组合」的条件
    （六方 E01 朝美密约）读的正是这份文本。未锁定的条款不进 ``clauses``、
    也不进 ``summary`` 的分子分母。
    """
    items = list(states or [])
    if not settled_only and not all_locked(items):
        pending = [state.get("clause_id") for state in items if state.get("locked") is not True]
        raise dc.ContractError(
            f"条款尚未全部结算，不能组最终协议（未锁定：{pending}）"
        )
    names = clause_names(scenario)
    clauses: dict[str, dict] = {}
    rows: list[dict] = []
    counted: list[dict] = []
    for position, state in enumerate(items):
        if settled_only and state.get("locked") is not True:
            continue
        name = names[position] if position < len(names) else None
        result = clause_result(state)
        final = state.get("final_value") if result != RESULT_REJECTED else None
        if result != RESULT_REJECTED and name:
            clauses[name] = {
                "option": final,
                "note": _NOTE_BY_RESULT.get(result, ""),
            }
        counted.append(state)
        rows.append(
            {
                "clause_id": state["clause_id"],
                "index": position,
                "name": name,
                "status": state.get("status"),
                "result": result,
                "vote_result": copy.deepcopy(state.get("vote_result")),
                "baseline_value": state.get("baseline_value"),
                "final_value": final,
            }
        )
    return {"clauses": clauses, "rows": rows, "summary": protocol_summary(counted)}


def cast_vote(
    states: list[dict], index: int, party: str, value: str
) -> list[dict]:
    """把第 ``index`` 条条款的一票记进 ``votes``，返回新状态（不改入参）。

    三条拒绝写在状态层，不靠调用方自觉（逐条款 PRD §7.2）：

    1. 条款没开票（``status`` 不是 ``voting`` / 没有 ``ballot_id``）→ 拒；
    2. 条款已锁定（已结算）→ 拒，票不能事后补记；
    3. 该席位已经投过 → 拒，**一席一票、提交后不可修改**（不是覆盖）。
    """
    if isinstance(index, bool) or not isinstance(index, int) or not 0 <= index < len(states):
        raise dc.ContractError(f"条款序号越界：{index!r}")
    if not isinstance(party, str) or not party.strip():
        raise dc.ContractError(f"party 必须是非空字符串，收到 {party!r}")
    if value not in dc.VOTE_VALUES:
        raise dc.ContractError(
            f"选票只能是 {'/'.join(dc.VOTE_VALUES)}，收到 {value!r}"
        )
    clause = states[index]
    if clause.get("locked") is True:
        raise dc.ContractError(
            f"条款 {clause['clause_id']} 已结算并锁定，不能再投票"
        )
    if clause.get("status") != "voting" or clause.get("ballot_id") is None:
        raise dc.ContractError(
            f"条款 {clause['clause_id']} 尚未开票（status={clause.get('status')!r}）"
        )
    votes = dict(clause.get("votes") or {})
    if party in votes:
        raise dc.ContractError(
            f"席位 {party} 已经对 {clause['clause_id']} 投过票，条款表决不可改票"
        )
    votes[party] = value
    result = copy.deepcopy(states)
    updated = copy.deepcopy(clause)
    updated["votes"] = votes
    result[index] = dc.validate_clause_state(updated)
    return result


def settle_ballot(
    states: list[dict],
    scenario: Mapping[str, Any],
    index: int,
    *,
    result: Mapping[str, Any],
    global_round: int,
) -> tuple[list[dict], dict]:
    """结算第 ``index`` 条条款的表决，返回（新状态，``ballot_settle`` 事件）。

    ``result`` 是 ``api.tally_vote`` 的输出再叠上否决权修正后的完整统计
    （``yes/no/abstain/cast/total/threshold/passed`` + ``vetoed/unanimous``）：
    本模块只做「按结果定性 + 锁定 + 落定值」，不自己算票数——票数口径只有一份。

    结算后条款永久锁定（PRD §8.2）：不提供重开、重投、回滚；``locked=True``
    之后 :func:`cast_vote` 与再次 :func:`settle_ballot` 都会拒。
    """
    if isinstance(index, bool) or not isinstance(index, int) or not 0 <= index < len(states):
        raise dc.ContractError(f"条款序号越界：{index!r}")
    if isinstance(global_round, bool) or not isinstance(global_round, int) or global_round < 1:
        raise dc.ContractError(f"global_round 必须是 >=1 的整数，收到 {global_round!r}")
    if not isinstance(result, Mapping):
        raise dc.ContractError(f"result 必须是对象，收到 {type(result).__name__}")
    if not isinstance(result.get("passed"), bool):
        raise dc.ContractError("result.passed 必须是布尔值")
    clause = states[index]
    if clause.get("locked") is True:
        raise dc.ContractError(
            f"条款 {clause['clause_id']} 已结算并锁定，不能重复结算"
        )
    if clause.get("status") != "voting" or clause.get("ballot_id") is None:
        raise dc.ContractError(
            f"条款 {clause['clause_id']} 尚未开票（status={clause.get('status')!r}）"
        )
    # 场景与条款状态必须此刻仍然对齐：ballot_id 是 (clause_id, proposal_version)
    # 派生出来的，写错条款就等于把票记到别的文本上。
    expected = clause_ids(scenario)
    found = expected[index] if index < len(expected) else None
    if found != clause["clause_id"]:
        raise dc.ContractError(
            f"条款状态与场景错位：第 {index} 条应为 {found!r}，收到 {clause['clause_id']!r}"
        )
    votes = dict(clause.get("votes") or {})
    cast = result.get("cast")
    if isinstance(cast, int) and not isinstance(cast, bool) and cast != len(votes):
        raise dc.ContractError(
            f"结算票数与已投席位不一致：tally.cast={cast}，实际 {len(votes)} 票"
        )
    expected_ballot = dc.make_ballot_id(clause["clause_id"], clause["proposal_version"])
    if clause["ballot_id"] != expected_ballot:
        raise dc.ContractError(
            f"ballot_id 与条款版本不一致：{clause['ballot_id']!r} != {expected_ballot!r}"
        )
    passed = bool(result["passed"])
    event = dc.make_event(
        "ballot_settle",
        clause_id=clause["clause_id"],
        ballot_id=clause["ballot_id"],
        proposal_version=clause["proposal_version"],
        votes=votes,
        draft_value=clause["draft_value"],
        passed=passed,
        global_round=int(global_round),
        clause_index=index,
        tally=dict(result),
    )
    out = copy.deepcopy(states)
    settled = copy.deepcopy(clause)
    settled["status"] = "passed" if passed else "not_passed"
    settled["locked"] = True
    settled["votes"] = votes
    settled["vote_result"] = dict(result)
    settled["final_value"] = final_value_for(settled, passed)
    settled["history"] = list(settled.get("history") or []) + [copy.deepcopy(event)]
    out[index] = dc.validate_clause_state(settled)
    return out, event


def advance(states: list[dict], index: int) -> tuple[list[dict], str, int, int]:
    """结算后推进：返回（条款状态，条款阶段，当前条款序号，条款内轮次）。

    - 还有下一条 → 下一条 ``activate``，``clause_round`` 回到 1（PRD §13.1.6）；
    - 全部锁定 → ``final_review``，轮次固定为上限（与 :func:`rebuild` 一致）。

    ``global_round`` 的推进（引擎 ``next_round``）由 API 层做：本模块不引引擎。
    已锁定的条款一律不再 ``activate``——重放与现场推进都不能把结论读回谈判中。
    """
    if isinstance(index, bool) or not isinstance(index, int) or not 0 <= index < len(states):
        raise dc.ContractError(f"条款序号越界：{index!r}")
    result = copy.deepcopy(states)
    following = index + 1
    if following < len(result):
        activate(result, following)
        return result, "negotiating", following, 1
    return result, "final_review", index, MAX_ROUNDS_PER_CLAUSE


def rebuild(
    scenario: Mapping[str, Any],
    events: Iterable[Mapping[str, Any]],
    *,
    global_round: int,
) -> tuple[list[dict], str, int, int]:
    """按公开事件重放条款状态，返回（条款状态，条款阶段，当前条款序号，条款内轮次）。

    ``fork`` 回溯到旧版本时用它：子会话的引擎存档带着那个时点之前的全部事件，
    重放得到的条款状态与当时的会话一致，不会把「已经冻结」带回到冻结之前。

    计数器也由事件推导（每条款不再固定 5 轮，不能再整除）：

    - 有条款在 ``voting`` → 当前就是它，轮次 = ``global_round`` −（上一条结算轮 + 1）+ 1；
    - 没有投票条款 → 当前条款 = 已结算条款数（下一条），轮次同理；
    - 全部锁定 → ``final_review``，轮次停在 ``MAX_ROUNDS_PER_CLAUSE``。

    同时兼容旧存档：没有条款事件时重放结果就是 :func:`initialize` + 当前条款
    ``negotiating``，轮次按旧口径取 ``global_round``。
    """
    states = initialize(scenario)
    by_id = {state["clause_id"]: state for state in states}
    settle_rounds: list[int] = []
    opened_rounds: dict[str, int] = {}
    for event in clause_events(events):
        kind = event.get("event")
        # obligor_action 只服务阶段九的提案 / 不作为判定，不改条款状态，
        # 也不在这里校验（它的 option 可能是数值，属 W10 的口径）。
        if kind not in ("clause_freeze", "ballot_open", "ballot_settle"):
            continue
        checked = dc.validate_event(event)
        clause = by_id.get(checked["clause_id"])
        if clause is None:
            continue
        if kind == "clause_freeze":
            clause["draft_value"] = checked["draft_value"]
            clause["proposal_version"] = checked["proposal_version"]
            clause["history"].append(copy.deepcopy(checked))
        elif kind == "ballot_open":
            # 每条款至多一次开票；ballot_id 必须与冻结版本派生的一致，
            # 否则 fork 出来的子会话会拿着对不上的票去结算。
            if clause.get("ballot_id") is not None or clause["status"] in (
                "voting",
                "passed",
                "not_passed",
            ):
                raise dc.ContractError(
                    f"条款 {clause['clause_id']} 重复开票或开票顺序错误"
                )
            expected = dc.make_ballot_id(clause["clause_id"], clause["proposal_version"])
            if checked["ballot_id"] != expected:
                raise dc.ContractError(
                    f"ballot_id 与冻结版本不一致：{checked['ballot_id']!r} != {expected!r}"
                )
            clause["status"] = "voting"
            clause["ballot_id"] = checked["ballot_id"]
            frozen_round = checked.get("clause_round")
            if isinstance(frozen_round, int) and not isinstance(frozen_round, bool):
                opened_rounds[clause["clause_id"]] = frozen_round
            clause["history"].append(copy.deepcopy(checked))
        else:  # ballot_settle
            if clause["status"] != "voting" or clause.get("ballot_id") is None:
                raise dc.ContractError(
                    f"条款 {clause['clause_id']} 未开票就结算"
                )
            if checked["ballot_id"] != clause["ballot_id"]:
                raise dc.ContractError(
                    f"结算 ballot_id 与开票不一致：{checked['ballot_id']!r}"
                )
            # W4 才是唯一的写入口；这里只为 fork / 重放保留同一条判定口径
            # （PRD §7.4）：通过采用新文本，未通过有原条款维持现状、无原条款不纳入。
            passed = bool(checked["passed"])
            clause["status"] = "passed" if passed else "not_passed"
            clause["locked"] = True
            clause["votes"] = dict(checked["votes"])
            # 结成定值用的「新文本」以事件里冻结的那一版为准（表决的就是它）。
            clause["draft_value"] = checked["draft_value"]
            # vote_result 与现场结算写的是同一份统计：事件里的 tally 是可选字段，
            # W4 起一定带；旧事件没有就退回最小形状（passed + votes）。
            tally = checked.get("tally")
            if isinstance(tally, Mapping):
                cast = tally.get("cast")
                if (
                    isinstance(cast, int)
                    and not isinstance(cast, bool)
                    and cast != len(clause["votes"])
                ):
                    raise dc.ContractError(
                        f"结算票数与选票不一致：tally.cast={cast}，"
                        f"实际 {len(clause['votes'])} 票"
                    )
                clause["vote_result"] = copy.deepcopy(dict(tally))
            else:
                clause["vote_result"] = {
                    "passed": passed,
                    "votes": dict(checked["votes"]),
                }
            clause["final_value"] = final_value_for(clause, passed)
            clause["history"].append(copy.deepcopy(checked))
            if isinstance(checked.get("global_round"), int):
                settle_rounds.append(checked["global_round"])
    states = [dc.validate_clause_state(state) for state in states]
    # 当前条款与轮次由事件推导（W4 的 ballot_settle 必须带 global_round，
    # 否则下一条款的起始轮算不出来）。
    settled_count = len(settle_rounds)
    start_round = (max(settle_rounds) + 1) if settle_rounds else 1
    voting = [state for state in states if state["status"] == "voting"]
    if voting:
        index = voting[0]["index"]
    elif settled_count >= len(states) and states:
        index = len(states) - 1
    else:
        index = min(settled_count, max(0, len(states) - 1))
    clause_round = max(1, int(global_round) - start_round + 1)
    if voting or (settled_count < len(states)):
        clause_round = min(clause_round, MAX_ROUNDS_PER_CLAUSE)
    else:
        clause_round = MAX_ROUNDS_PER_CLAUSE
    # 冻结事件上记的 clause_round 比「从整局轮次反推」更权威：跨条切换时
    # global_round 里还混着上一条已谈的轮次，只有事件知道自己是在第几轮冻结的。
    if voting:
        clause_round = opened_rounds.get(voting[0]["clause_id"], clause_round)
    if 0 <= index < len(states) and states[index]["status"] == "pending":
        states[index]["status"] = "negotiating"
    # 全部条款都已结算 → 进入最终确认（W5 会接上签署门；fork 至少不能把
    # 已锁定的局推回「谈判中」）。签署阶段需要 W5 自己的标记，不由事件推导。
    if voting:
        phase = "voting"
    elif states and all(state["locked"] for state in states):
        phase = "final_review"
    else:
        phase = "negotiating"
    return states, phase, index, clause_round


def states_view(
    states: list[dict],
    scenario: Mapping[str, Any],
    plan: Mapping[str, Any] | None = None,
    versions: Mapping[str, int] | None = None,
) -> list[dict]:
    """投影用副本：契约字段 + 条款名，未冻结条款显示当前桌面文本。

    ``plan`` 是引擎的当前全局方案（``effective_plan``），``versions`` 是
    :func:`proposal_versions`。条款还处于 ``pending`` / ``negotiating`` 时，
    ``draft_value`` 取桌面当前方案、``proposal_version`` 取最近一次正式报价版本；
    一旦冻结，就改用自己的文本快照——冻结就是冻结，不再跟随后续报价。

    实时草稿**不落库**：它本来就是引擎报价账本的投影，存第二份只会在 fork 与
    恢复时多一次对账。落库的 ``draft_value`` 只在冻结那一刻写入并从此不变。
    """
    names = clause_names(scenario)
    versions = versions or {}
    plan = plan if isinstance(plan, Mapping) else {}
    view: list[dict] = []
    for position, state in enumerate(states):
        item = copy.deepcopy(state)
        item["name"] = names[position] if position < len(names) else None
        if item["status"] in ("pending", "negotiating"):
            item["proposal_version"] = int(versions.get(item["clause_id"], 0))
            entry = plan.get(item["name"]) if item["name"] else None
            option = entry.get("option") if isinstance(entry, Mapping) else entry
            if option is not None:
                item["draft_value"] = option
        view.append(item)
    return view


def timeline(global_round: int, clause_count: int) -> Timeline:
    """旧口径：整局轮次 →（条款序号，条款内轮次），每条款固定 5 轮。

    12/12 起主流程**不再使用**这个映射（条款可提前结束，计数器由会话记录持有）；
    只保留两处用途：① 旧存档没有 ``clause_round`` / ``current_clause_index`` 时
    按旧口径迁移；② 历史用例对旧布局的回归。
    """
    if isinstance(global_round, bool) or not isinstance(global_round, int):
        raise dc.ContractError(f"global_round 必须是整数，收到 {global_round!r}")
    if isinstance(clause_count, bool) or not isinstance(clause_count, int):
        raise dc.ContractError(f"clause_count 必须是整数，收到 {clause_count!r}")
    rounds = dc.MAX_ROUNDS_PER_CLAUSE
    if clause_count <= 0:
        return Timeline(index=0, round_in_clause=1, total=0)
    offset = max(0, global_round - 1)
    index = offset // rounds
    round_in_clause = offset % rounds + 1
    if index >= clause_count:
        index = clause_count - 1
        round_in_clause = rounds
    return Timeline(index=index, round_in_clause=round_in_clause, total=clause_count)


def phase_for(status: Any, stored: str | None) -> str:
    """条款流程阶段：引擎终局一律 ``terminal``，其余读会话记录。

    ``status`` 是引擎的 ``state.status``（active / ended）。引擎一旦终局，
    无论记录里停在哪个阶段，对外的条款流程都必须显示 ``terminal``，
    否则会出现「协议已结束但界面还在第 2 轮」。
    """
    if status == "ended":
        return "terminal"
    if isinstance(stored, str) and stored in dc.CLAUSE_PHASES and stored != "terminal":
        return stored
    return "negotiating"


def actions_blocked(phase: Any) -> bool:
    """该条款阶段是否禁止再提交行动（§13.1「冻结后不能继续修改」）。"""
    return phase in BLOCKED_PHASES

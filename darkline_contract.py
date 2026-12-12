"""暗线契约（W1）：交易单、义务结果、状态迁移、三个条款事件与额度常量。

本模块只定「形状与合法性」，不含任何判定逻辑：

- 判定（三类币种 × 兑现/违约/解除）在阶段九的 ``darkline_rules.py``；
- 状态迁移与持久化在阶段八的 ``api.py``；
- 事件由阶段七的条款状态机产出，形状以本模块的 ``EVENT_REQUIRED`` 为准。

为什么单独成模块
----------------
交易单、事件和额度常量会被 ``api.py``、判定器、离线策略、四组测试同时读写。
如果各写一套字符串，先出错的永远是拼写（``inaction`` / ``inactive`` / ``不作为``），
而这类错误在 e2e 里表现为「交易莫名不结算」，极难定位。所以这里只放一份常量
与校验，其余模块 import。

三条约定
--------
1. 校验失败抛 :class:`ContractError`，消息里带字段路径（``terms.proposer_owes.clause``），
   便于从一条失败用例直接定位是哪一侧漂了。
2. 事件与交易单都是可 JSON 化的 dict，不用自定义对象 —— 它们要直接进快照、
   ``/state`` 投影和幂等账本。
3. 事件名发布后不再改名。新增字段只能加在 ``EVENT_OPTIONAL`` 里。

刻意不放在这里
--------------
成对信任的加减分与等级阈值不属契约：阈值只有一份，在 ``api.relationship_level``；
这里再放一份就会在调阈值时出现两份真值。
"""
from __future__ import annotations

from typing import Any, Mapping

__all__ = [
    "CONTRACT_VERSION",
    "ContractError",
    "SLIP_STATUSES",
    "OPEN_STATUSES",
    "CLOSED_STATUSES",
    "OBLIGATION_RESULTS",
    "CURRENCY_KINDS",
    "SIDE_TALK_ACTIONS",
    "VOTE_VALUES",
    "VOTE_STANCES",
    "CLAUSE_PHASES",
    "CLAUSE_STATUSES",
    "SLIP_TRANSITIONS",
    "MAX_HANDS",
    "MAX_ROUNDS_PER_CLAUSE",
    "SLIPS_PER_SEAT_PER_GLOBAL_ROUND",
    "OPEN_TALKS_PER_PAIR",
    "OPEN_SLIPS_PER_PAIR_PER_CLAUSE",
    "SLIPS_TOTAL_PER_SESSION",
    "AI_INITIATED_SOFT_CAP",
    "AI_INITIATED_PER_PAIR_CAP",
    "REJECT_REASONS",
    "EXPIRE_REASONS",
    "ERROR_CODES",
    "EVENTS",
    "EVENT_REQUIRED",
    "EVENT_OPTIONAL",
    "TERM_KEYS",
    "SLIP_KEYS",
    "can_transition",
    "require_transition",
    "is_open",
    "is_closed",
    "can_counter",
    "side_talk_enabled",
    "make_ballot_id",
    "make_event",
    "validate_event",
    "validate_terms",
    "validate_obligations",
    "new_slip",
    "validate_slip",
    "slip_participants",
    "empty_clause_state",
    "validate_clause_state",
    "new_ballot",
    "validate_ballot",
    "validate_expires_on",
]

CONTRACT_VERSION = "1.0"


class ContractError(ValueError):
    """暗线契约校验失败。消息里带字段路径。"""


# ---------------------------------------------------------------------------
# 状态与币种
# ---------------------------------------------------------------------------
#: PRD §7.1 的八种交易单状态。
SLIP_STATUSES: tuple[str, ...] = (
    "draft",
    "pending",
    "countered",
    "accepted",
    "partially_settled",
    "settled",
    "rejected",
    "expired",
)
#: 仍在谈判中（会亮关系图、占额度、可被还价）。
OPEN_STATUSES: tuple[str, ...] = ("draft", "pending", "countered")
#: 已经结束（不可复活；关系图记为 closed）。
CLOSED_STATUSES: tuple[str, ...] = ("settled", "rejected", "expired")

#: 单项义务的四种结果（PRD §4.3）。
OBLIGATION_RESULTS: tuple[str, ...] = ("pending", "honored", "broken", "released")
#: 三类可判定币种（PRD §3.2）。
CURRENCY_KINDS: tuple[str, ...] = ("vote", "propose", "inaction")
#: 交易单的四个动作（PRD §8 的 ``side_talk`` 请求体 ``action``）。
#: ``propose`` 建单，其余三个回应既有单；``expired`` 不是动作，是谈崩后的状态。
SIDE_TALK_ACTIONS: tuple[str, ...] = ("propose", "counter", "accept", "reject")
#: 选票取值（条款级表决）。
VOTE_VALUES: tuple[str, ...] = ("yes", "no", "abstain")
#: 票类义务只承诺“投赞成”，不承诺结果，所以 stance 只有 yes。
VOTE_STANCES: tuple[str, ...] = ("yes",)

#: 条款流程阶段（逐条款 PRD §11）。刻意独立于引擎 state.phase。
CLAUSE_PHASES: tuple[str, ...] = (
    "negotiating",
    "voting",
    "final_review",
    "signing",
    "terminal",
)
#: 单条条款的状态。
CLAUSE_STATUSES: tuple[str, ...] = (
    "pending",
    "negotiating",
    "voting",
    "passed",
    "not_passed",
)


# ---------------------------------------------------------------------------
# 状态迁移（阶段八 的状态机直接照这张表实现，测试照这张表断言）
# ---------------------------------------------------------------------------
SLIP_TRANSITIONS: dict[str, frozenset[str]] = {
    "draft": frozenset({"pending", "rejected"}),
    "pending": frozenset({"countered", "accepted", "rejected", "expired"}),
    # 还价可以连续发生（pending → countered → countered），最多 3 手。
    "countered": frozenset({"countered", "accepted", "rejected", "expired"}),
    # 已接受之后只能往结束走：不能回退、不能超时、不能拒绝。
    "accepted": frozenset({"partially_settled", "settled"}),
    "partially_settled": frozenset({"settled"}),
    "settled": frozenset(),
    "rejected": frozenset(),
    "expired": frozenset(),
}


def can_transition(source: str, target: str) -> bool:
    """``source → target`` 是否合法。未知状态一律 False。"""
    return target in SLIP_TRANSITIONS.get(source, frozenset())


def require_transition(source: str, target: str) -> None:
    """非法迁移直接抛错；合法则静默返回。"""
    if source not in SLIP_TRANSITIONS:
        raise ContractError(f"status 未知：{source!r}")
    if target not in SLIP_STATUSES:
        raise ContractError(f"status 未知：{target!r}")
    if not can_transition(source, target):
        raise ContractError(f"status 不能从 {source} 迁到 {target}")


def is_open(status: str) -> bool:
    return status in OPEN_STATUSES


def is_closed(status: str) -> bool:
    return status in CLOSED_STATUSES


# ---------------------------------------------------------------------------
# 手数与额度（PRD §3.3 / §3.4 / §12）
# ---------------------------------------------------------------------------
#: 提案 + 还价合计上限。第 3 手后只能接受或拒绝。
MAX_HANDS = 3
#: 每项条款固定谈判 5 轮，表决不计入第 5 轮。
MAX_ROUNDS_PER_CLAUSE = 5

SLIPS_PER_SEAT_PER_GLOBAL_ROUND = 1
OPEN_TALKS_PER_PAIR = 1
OPEN_SLIPS_PER_PAIR_PER_CLAUSE = 1
SLIPS_TOTAL_PER_SESSION = 24
#: AI 发起软上限（2026-12-11 定：与玩家同额，另有每局软上限）。
AI_INITIATED_SOFT_CAP = 8
AI_INITIATED_PER_PAIR_CAP = 2

#: 拒绝原因（PRD §9.4 与 2026-12-11 口径：密使卡片在表决开启前无反应即拒绝）。
REJECT_REASONS: tuple[str, ...] = ("timeout", "target_closed", "declined")
#: 谈崩原因（expired 只用于未接受交易）。
EXPIRE_REASONS: tuple[str, ...] = ("hands_exceeded", "response_timeout")


def can_counter(hands: int) -> bool:
    """``hands`` 是当前已用掉的手数；返回还能不能再还价。"""
    if isinstance(hands, bool) or not isinstance(hands, int):
        raise ContractError(f"hands 必须是整数，收到 {hands!r}")
    return 0 < hands < MAX_HANDS


def side_talk_enabled(actor_count: int, play_mode: str) -> bool:
    """暗线只在玩家参与的 ≥3 席多边局启用（D8）。

    双边局没有“旁人”，场下接触等于公开对话；纯自动推演局没有玩家。
    """
    if isinstance(actor_count, bool) or not isinstance(actor_count, int):
        raise ContractError(f"actor_count 必须是整数，收到 {actor_count!r}")
    if not isinstance(play_mode, str) or not play_mode:
        raise ContractError(f"play_mode 必须是非空字符串，收到 {play_mode!r}")
    return actor_count >= 3 and play_mode != "auto"


# ---------------------------------------------------------------------------
# 错误码
# ---------------------------------------------------------------------------
#: 错误码 → HTTP 状态。与现有 API 风格一致（PRD §8）。
#: 只增不改名：``SLIP_CLOSED`` 是阶段八（W7）补的——迁移表里所有「已结束不能
#: 复活」的拒绝都要有一个说得出口的码，挂在 ``SLIP_NOT_FOUND`` 上等于谎报单据不存在。
ERROR_CODES: dict[str, int] = {
    "INVALID_PARTY": 400,
    "SIDE_TALK_DISABLED": 400,
    "INVALID_TERMS": 400,
    "SLIP_NOT_FOUND": 404,
    "SIDE_TALK_LIMIT": 409,
    "SLIP_HANDS_EXCEEDED": 409,
    "SLIP_NOT_YOUR_TURN": 409,
    "SLIP_TARGET_CLOSED": 409,
    "SLIP_CLOSED": 409,
}


# ---------------------------------------------------------------------------
# 事件（跨阶段唯一接口，先冻结后实现）
# ---------------------------------------------------------------------------
EVENTS: tuple[str, ...] = (
    "clause_freeze",
    "ballot_open",
    "ballot_settle",
    "obligor_action",
)

EVENT_REQUIRED: dict[str, tuple[str, ...]] = {
    # 第 5 轮全员行动完成：冻结提案版本。
    "clause_freeze": ("clause_id", "proposal_version", "draft_value"),
    # 冻结后开启唯一一次表决。
    "ballot_open": ("clause_id", "ballot_id", "proposal_version"),
    # 全员投完（tally.cast >= tally.total）后结算。
    "ballot_settle": (
        "clause_id",
        "ballot_id",
        "proposal_version",
        "votes",
        "draft_value",
        "passed",
    ),
    # 义务方正式提交条款选项（提案 / 不作为的即时判定锚）。
    "obligor_action": ("actor", "clause_id", "option", "global_round"),
}

#: 允许出现但不作强校验的字段（只为演进留口，不参与判定）。
EVENT_OPTIONAL: dict[str, tuple[str, ...]] = {
    # clause_round / reason：12/12 起每条款不再固定 5 轮，冻结要能记录
    # 「在第几轮、因何结束」（converged / motion / cap），fork 重放才不会丢。
    "clause_freeze": ("global_round", "clause_index", "clause_round", "reason"),
    "ballot_open": ("global_round", "clause_index", "clause_round"),
    "ballot_settle": ("global_round", "clause_index", "tally"),
    "obligor_action": ("clause_index", "proposal_version"),
}


def make_ballot_id(clause_id: str, proposal_version: int) -> str:
    """唯一表决标识：同一条款的同一提案版本永远得到同一 id。

    确定性比“递增计数器”更重要：fork 后两支各自再投一次，不能出现两个 ballot。
    每项条款只表决一次，所以 ``(clause_id, proposal_version)`` 全局唯一。
    """
    clause = _require_str(clause_id, "clause_id")
    version = _require_int(proposal_version, "proposal_version", minimum=0)
    return f"ballot-{clause}-v{version}"


def validate_expires_on(value: Any, path: str = "expires_on") -> dict[str, Any]:
    """接受 ``{"event": "ballot_open", "clause": "I1"}`` 或 ``{"event": "terminal"}``。"""
    if not isinstance(value, Mapping):
        raise ContractError(f"{path} 必须是对象，收到 {type(value).__name__}")
    event = value.get("event")
    if event not in ("ballot_open", "terminal"):
        raise ContractError(f"{path}.event 只能是 ballot_open / terminal，收到 {event!r}")
    out: dict[str, Any] = {"event": event}
    if event == "ballot_open":
        out["clause"] = _require_str(value.get("clause"), f"{path}.clause")
    elif "clause" in value:
        raise ContractError(f"{path}.clause 只对 ballot_open 有意义")
    return out


def make_event(kind: str, **payload: Any) -> dict[str, Any]:
    """构造并校验一个条款事件。"""
    if kind not in EVENTS:
        raise ContractError(f"未知事件 {kind!r}；合法事件：{', '.join(EVENTS)}")
    event: dict[str, Any] = {"event": kind}
    event.update(payload)
    return validate_event(event)


def validate_event(event: Any) -> dict[str, Any]:
    """校验事件形状，返回规范化副本。"""
    if not isinstance(event, Mapping):
        raise ContractError(f"event 必须是对象，收到 {type(event).__name__}")
    kind = event.get("event")
    if kind not in EVENTS:
        raise ContractError(f"event.event 未知：{kind!r}")
    required = EVENT_REQUIRED[kind]
    allowed = set(required) | set(EVENT_OPTIONAL[kind]) | {"event"}
    for field in required:
        if field not in event:
            raise ContractError(f"{kind}.{field} 缺失")
    extra = set(event) - allowed
    if extra:
        first = sorted(extra)[0]
        raise ContractError(f"{kind}.{first} 不是已冻结字段（新增字段请先改 EVENT_OPTIONAL）")

    out: dict[str, Any] = {"event": kind}
    if kind == "clause_freeze":
        out["clause_id"] = _require_str(event["clause_id"], "clause_freeze.clause_id")
        out["proposal_version"] = _require_int(
            event["proposal_version"], "clause_freeze.proposal_version", minimum=0
        )
        out["draft_value"] = _require_scalar(event["draft_value"], "clause_freeze.draft_value")
    elif kind == "ballot_open":
        out["clause_id"] = _require_str(event["clause_id"], "ballot_open.clause_id")
        out["ballot_id"] = _require_str(event["ballot_id"], "ballot_open.ballot_id")
        out["proposal_version"] = _require_int(
            event["proposal_version"], "ballot_open.proposal_version", minimum=0
        )
    elif kind == "ballot_settle":
        out["clause_id"] = _require_str(event["clause_id"], "ballot_settle.clause_id")
        out["ballot_id"] = _require_str(event["ballot_id"], "ballot_settle.ballot_id")
        out["proposal_version"] = _require_int(
            event["proposal_version"], "ballot_settle.proposal_version", minimum=0
        )
        out["votes"] = _validate_votes(event["votes"], "ballot_settle.votes")
        out["draft_value"] = _require_scalar(event["draft_value"], "ballot_settle.draft_value")
        out["passed"] = _require_bool(event["passed"], "ballot_settle.passed")
    else:  # obligor_action
        out["actor"] = _require_str(event["actor"], "obligor_action.actor")
        out["clause_id"] = _require_str(event["clause_id"], "obligor_action.clause_id")
        out["option"] = _require_str(event["option"], "obligor_action.option")
        out["global_round"] = _require_int(
            event["global_round"], "obligor_action.global_round", minimum=1
        )

    for field in EVENT_OPTIONAL[kind]:
        if field in event:
            out[field] = event[field]
    return out


# ---------------------------------------------------------------------------
# 交易单
# ---------------------------------------------------------------------------
#: 各币种允许且必需的字段（顺序即“必需字段”）。
TERM_KEYS: dict[str, tuple[str, ...]] = {
    "vote": ("kind", "clause", "option", "stance"),
    "propose": ("kind", "clause", "option"),
    "inaction": ("kind", "clause", "option"),
}

SLIP_KEYS: tuple[str, ...] = (
    "id",
    "global_round_created",
    "clause_created",
    "proposer",
    "counterparty",
    "initiated_by",
    "terms",
    "status",
    "obligation_results",
    "hands",
    "turn",
    "history",
    "settlements",
)


def validate_terms(terms: Any, path: str = "terms") -> dict[str, Any]:
    """校验一项义务（票 / 提案 / 不作为），返回规范化副本。"""
    if not isinstance(terms, Mapping):
        if isinstance(terms, str):
            raise ContractError(
                f"{path} 必须是对象 {{kind, clause, option}}；"
                f"自由文本承诺不可判定，只会是暗线旧模型（PRD §3.2 已废）"
            )
        raise ContractError(f"{path} 必须是对象，收到 {type(terms).__name__}")
    kind = terms.get("kind")
    if kind not in CURRENCY_KINDS:
        raise ContractError(f"{path}.kind 只能是 {'/'.join(CURRENCY_KINDS)}，收到 {kind!r}")
    required = TERM_KEYS[kind]
    allowed = set(required)
    missing = [field for field in required if field not in terms]
    if missing:
        raise ContractError(f"{path}.{missing[0]} 缺失")
    extra = set(terms) - allowed
    if extra:
        first = sorted(extra)[0]
        raise ContractError(f"{path}.{first} 不是 {kind} 的合法字段")
    out: dict[str, Any] = {
        "kind": kind,
        "clause": _require_str(terms["clause"], f"{path}.clause"),
        "option": _require_str(terms["option"], f"{path}.option"),
    }
    if kind == "vote":
        stance = terms.get("stance")
        if stance not in VOTE_STANCES:
            raise ContractError(
                f"{path}.stance 只能是 {'/'.join(VOTE_STANCES)}，收到 {stance!r}"
                "（票类只承诺投赞成，不承诺条款通过）"
            )
        out["stance"] = stance
    return out


def validate_obligations(terms: Any, path: str = "terms") -> dict[str, Any]:
    """校验交易单的双向义务：两个键都必须在。"""
    if not isinstance(terms, Mapping):
        raise ContractError(f"{path} 必须是对象，收到 {type(terms).__name__}")
    required = ("proposer_owes", "counterparty_owes")
    for field in required:
        if field not in terms:
            raise ContractError(f"{path}.{field} 缺失")
    extra = set(terms) - set(required)
    if extra:
        first = sorted(extra)[0]
        raise ContractError(f"{path}.{first} 不是合法字段")
    return {
        "proposer_owes": validate_terms(terms["proposer_owes"], f"{path}.proposer_owes"),
        "counterparty_owes": validate_terms(
            terms["counterparty_owes"], f"{path}.counterparty_owes"
        ),
    }


def new_slip(
    *,
    slip_id: str,
    proposer: str,
    counterparty: str,
    proposer_owes: Mapping[str, Any],
    counterparty_owes: Mapping[str, Any],
    global_round: int,
    clause_created: str | None = None,
    initiated_by: str = "player",
    expires_on: Mapping[str, Any] | None = None,
) -> dict[str, Any]:
    """造一张合法的 ``pending`` 交易单（阶段八 用它建单，测试用它造数据）。"""
    terms = validate_obligations(
        {"proposer_owes": proposer_owes, "counterparty_owes": counterparty_owes}
    )
    slip: dict[str, Any] = {
        "id": slip_id,
        "global_round_created": global_round,
        "clause_created": clause_created,
        "proposer": proposer,
        "counterparty": counterparty,
        "initiated_by": initiated_by,
        "terms": terms,
        "status": "pending",
        "obligation_results": {"proposer": "pending", "counterparty": "pending"},
        "hands": 1,
        "turn": "counterparty",
        "history": [
            {"global_round": global_round, "actor": proposer, "action": "propose", "terms": terms}
        ],
        "settlements": [],
    }
    if expires_on is not None:
        slip["expires_on"] = validate_expires_on(expires_on)
    return validate_slip(slip)


def validate_slip(slip: Any) -> dict[str, Any]:
    """校验一张交易单的全部已冻结字段，返回规范化副本。"""
    if not isinstance(slip, Mapping):
        raise ContractError(f"slip 必须是对象，收到 {type(slip).__name__}")
    for field in SLIP_KEYS:
        if field not in slip:
            raise ContractError(f"slip.{field} 缺失")

    out: dict[str, Any] = dict(slip)
    out["id"] = _require_str(slip["id"], "slip.id")
    out["proposer"] = _require_str(slip["proposer"], "slip.proposer")
    out["counterparty"] = _require_str(slip["counterparty"], "slip.counterparty")
    if out["proposer"] == out["counterparty"]:
        raise ContractError("slip.proposer 与 slip.counterparty 不能是同一席位")
    out["global_round_created"] = _require_int(
        slip["global_round_created"], "slip.global_round_created", minimum=1
    )
    if slip["clause_created"] is not None:
        out["clause_created"] = _require_str(slip["clause_created"], "slip.clause_created")
    initiated_by = slip["initiated_by"]
    if initiated_by not in ("player", "ai"):
        raise ContractError(f"slip.initiated_by 只能是 player/ai，收到 {initiated_by!r}")
    out["terms"] = validate_obligations(slip["terms"], "slip.terms")

    status = slip["status"]
    if status not in SLIP_STATUSES:
        raise ContractError(f"slip.status 未知：{status!r}")
    out["status"] = status

    results = slip["obligation_results"]
    if not isinstance(results, Mapping):
        raise ContractError("slip.obligation_results 必须是对象")
    if set(results) != {"proposer", "counterparty"}:
        raise ContractError("slip.obligation_results 必须且只能有 proposer / counterparty")
    for side, value in results.items():
        if value not in OBLIGATION_RESULTS:
            raise ContractError(f"slip.obligation_results.{side} 未知结果：{value!r}")
    out["obligation_results"] = dict(results)

    hands = _require_int(slip["hands"], "slip.hands", minimum=1)
    if hands > MAX_HANDS:
        raise ContractError(f"slip.hands 不能超过 {MAX_HANDS}，收到 {hands}")
    out["hands"] = hands

    turn = slip["turn"]
    if turn not in ("proposer", "counterparty"):
        raise ContractError(f"slip.turn 只能是 proposer/counterparty，收到 {turn!r}")
    out["turn"] = turn

    for field in ("history", "settlements"):
        value = slip[field]
        if not isinstance(value, list) or any(not isinstance(item, Mapping) for item in value):
            raise ContractError(f"slip.{field} 必须是对象数组")
        out[field] = [dict(item) for item in value]

    if "expires_on" in slip:
        out["expires_on"] = validate_expires_on(slip["expires_on"], "slip.expires_on")
    if "reject_reason" in slip and slip["reject_reason"] is not None:
        reason = slip["reject_reason"]
        if reason not in REJECT_REASONS and reason not in EXPIRE_REASONS:
            raise ContractError(f"slip.reject_reason 未知：{reason!r}")
        out["reject_reason"] = reason

    # 结束态必须至少有一项义务已经结束，否则账本自相矛盾。
    if is_closed(status) and all(value == "pending" for value in out["obligation_results"].values()):
        if status != "rejected" and status != "expired":
            raise ContractError(
                f"slip.status={status} 时双方义务仍为 pending：结束态必须至少一方已结算"
            )
    return out


def slip_participants(slip: Mapping[str, Any]) -> list[str]:
    """交易单的参与双方（``[proposer, counterparty]``）。

    存取只认 ``proposer`` / ``counterparty`` 两个字段，投影时再派生 ``participants``——
    「谁能看到这张单」与「单上记的是谁」必须是同一份真值，各存一份迟早会漂。
    12/11 之前的自由文本暗线记录没有这两项，退回读它自己的 ``participants``，
    老存档照旧能恢复。
    """
    if not isinstance(slip, Mapping):
        return []
    proposer = slip.get("proposer")
    counterparty = slip.get("counterparty")
    if isinstance(proposer, str) and proposer and isinstance(counterparty, str) and counterparty:
        return [proposer, counterparty]
    legacy = slip.get("participants")
    if isinstance(legacy, list) and all(isinstance(item, str) and item for item in legacy):
        return list(legacy)
    return []


# ---------------------------------------------------------------------------
# 条款状态与表决
# ---------------------------------------------------------------------------
def empty_clause_state(
    clause_id: str,
    index: int,
    *,
    has_baseline: bool,
    baseline_value: Any,
    proposal_version: int = 0,
) -> dict[str, Any]:
    """新局初始化一条条款状态。``draft_value`` 从现状值起步。"""
    state = {
        "clause_id": _require_str(clause_id, "clause_id"),
        "index": _require_int(index, "index", minimum=0),
        "has_baseline": _require_bool(has_baseline, "has_baseline"),
        "baseline_value": baseline_value,
        "draft_value": baseline_value,
        "proposal_version": _require_int(proposal_version, "proposal_version", minimum=0),
        "ballot_id": None,
        "status": "pending",
        "locked": False,
        "votes": {},
        "vote_result": None,
        "final_value": None,
        "history": [],
    }
    return validate_clause_state(state)


def validate_clause_state(state: Any) -> dict[str, Any]:
    if not isinstance(state, Mapping):
        raise ContractError(f"clause 必须是对象，收到 {type(state).__name__}")
    required = (
        "clause_id",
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
    )
    for field in required:
        if field not in state:
            raise ContractError(f"clause.{field} 缺失")
    status = state["status"]
    if status not in CLAUSE_STATUSES:
        raise ContractError(f"clause.status 未知：{status!r}")
    locked = _require_bool(state["locked"], "clause.locked")
    ballot_id = state["ballot_id"]
    if ballot_id is not None:
        _require_str(ballot_id, "clause.ballot_id")
    if status == "voting" and ballot_id is None:
        raise ContractError("clause.status=voting 必须有 ballot_id")
    if locked and status not in ("passed", "not_passed"):
        raise ContractError("clause.locked=true 时 status 必须是 passed / not_passed")
    votes = _validate_votes(state["votes"], "clause.votes")
    return {
        "clause_id": _require_str(state["clause_id"], "clause.clause_id"),
        "index": _require_int(state["index"], "clause.index", minimum=0),
        "has_baseline": _require_bool(state["has_baseline"], "clause.has_baseline"),
        "baseline_value": state["baseline_value"],
        "draft_value": state["draft_value"],
        "proposal_version": _require_int(
            state["proposal_version"], "clause.proposal_version", minimum=0
        ),
        "ballot_id": ballot_id,
        "status": status,
        "locked": locked,
        "votes": votes,
        "vote_result": state["vote_result"],
        "final_value": state["final_value"],
        "history": list(state.get("history") or []),
    }


def new_ballot(
    clause_id: str, proposal_version: int, global_round: int
) -> dict[str, Any]:
    """创建一个尚未投票的表决对象。"""
    ballot = {
        "ballot_id": make_ballot_id(clause_id, proposal_version),
        "clause_id": _require_str(clause_id, "clause_id"),
        "proposal_version": _require_int(proposal_version, "proposal_version", minimum=0),
        "opened_global_round": _require_int(global_round, "global_round", minimum=1),
        "votes": {},
        "result": None,
        "settled_global_round": None,
    }
    return validate_ballot(ballot)


def validate_ballot(ballot: Any) -> dict[str, Any]:
    if not isinstance(ballot, Mapping):
        raise ContractError(f"ballot 必须是对象，收到 {type(ballot).__name__}")
    for field in (
        "ballot_id",
        "clause_id",
        "proposal_version",
        "opened_global_round",
        "votes",
        "result",
        "settled_global_round",
    ):
        if field not in ballot:
            raise ContractError(f"ballot.{field} 缺失")
    ballot_id = _require_str(ballot["ballot_id"], "ballot.ballot_id")
    clause_id = _require_str(ballot["clause_id"], "ballot.clause_id")
    version = _require_int(ballot["proposal_version"], "ballot.proposal_version", minimum=0)
    if ballot_id != make_ballot_id(clause_id, version):
        raise ContractError(
            f"ballot.ballot_id 与 (clause_id, proposal_version) 不一致：{ballot_id!r}"
        )
    result = ballot["result"]
    if result is not None and result not in ("passed", "not_passed"):
        raise ContractError(f"ballot.result 只能是 passed/not_passed，收到 {result!r}")
    settled = ballot["settled_global_round"]
    if settled is not None:
        _require_int(settled, "ballot.settled_global_round", minimum=1)
    return {
        "ballot_id": ballot_id,
        "clause_id": clause_id,
        "proposal_version": version,
        "opened_global_round": _require_int(
            ballot["opened_global_round"], "ballot.opened_global_round", minimum=1
        ),
        "votes": _validate_votes(ballot["votes"], "ballot.votes"),
        "result": result,
        "settled_global_round": settled,
    }


# ---------------------------------------------------------------------------
# 基本类型校验
# ---------------------------------------------------------------------------
def _require_str(value: Any, path: str) -> str:
    if not isinstance(value, str) or not value.strip():
        raise ContractError(f"{path} 必须是非空字符串，收到 {value!r}")
    return value


def _require_int(value: Any, path: str, minimum: int | None = None) -> int:
    if isinstance(value, bool) or not isinstance(value, int):
        raise ContractError(f"{path} 必须是整数，收到 {value!r}")
    if minimum is not None and value < minimum:
        raise ContractError(f"{path} 不能小于 {minimum}，收到 {value!r}")
    return value


def _require_bool(value: Any, path: str) -> bool:
    if not isinstance(value, bool):
        raise ContractError(f"{path} 必须是布尔值，收到 {value!r}")
    return value


def _require_scalar(value: Any, path: str) -> Any:
    """条款取值可以是枚举字符串或数值，但不接受对象 / 数组。"""
    if isinstance(value, (str, int, float)) and not isinstance(value, bool):
        return value
    raise ContractError(f"{path} 必须是字符串或数值，收到 {value!r}")


def _validate_votes(votes: Any, path: str) -> dict[str, str]:
    if not isinstance(votes, Mapping):
        raise ContractError(f"{path} 必须是对象，收到 {type(votes).__name__}")
    out: dict[str, str] = {}
    for party, value in votes.items():
        out[_require_str(party, f"{path}.<party>")] = (
            value if value in VOTE_VALUES else _raise_vote(path, party, value)
        )
    return out


def _raise_vote(path: str, party: Any, value: Any) -> str:
    raise ContractError(f"{path}.{party} 只能是 yes/no/abstain，收到 {value!r}")

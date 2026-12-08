"""终局结局求值器骨架（12/08）。

设计约束（逐条对应任务书）：
- 纯函数：不修改 state / scenario，不读环境变量，不依赖时间与随机源，可复现；
- 多边：有效签署 = ``signatures[party] == current_version``。一方 accept 不得封印
  整局，终局由签署阈值 / 全员判断；
- 表驱动：结局定义来自 ``scenario["endings"]``（B 后续按 case_id 查表回填），
  每条 condition 只允许 ``terminal / clauses / signatories_min / indices / flags``
  五个键，引擎不硬编码 B 的案例文案；
- 兼容：旧双边会话没有 ``signatures`` 字段时沿用 terminal_type 映射，不引入
  签署阈值，保证双边旧语义一字不动。

六方默认 ``2/3``：4/6 → COALITION_AGREEMENT，6/6 → FULL_AGREEMENT，<4 未通过。
"""

from __future__ import annotations

from typing import Any, Dict, List, Optional


# condition 只允许这五个键。测试会逐条断言 fixture 不越界。
ENDING_KEYS = frozenset(
    {"terminal", "clauses", "signatories_min", "indices", "flags"}
)

ENDING_IDS = (
    "FULL_AGREEMENT",
    "COALITION_AGREEMENT",
    "DEADLOCK",
    "WALK_AWAY",
    "TIMEOUT",
    "REDLINE_BREACH",
)

ENDING_TITLES = {
    "FULL_AGREEMENT": "完整协议",
    "COALITION_AGREEMENT": "联合协议",
    "DEADLOCK": "僵局",
    "WALK_AWAY": "退出谈判",
    "TIMEOUT": "轮次耗尽",
    "REDLINE_BREACH": "红线破例",
}

# 旧双边会话（无 signatures 字段）的 terminal_type → ending_id 映射。
# 只做翻译，不做签署阈值判定，避免改变既有双边终局语义。
LEGACY_TERMINAL_MAP = {
    "FULL_AGREEMENT": "FULL_AGREEMENT",
    "PARTIAL_AGREEMENT": "COALITION_AGREEMENT",
    "DEADLOCK": "DEADLOCK",
    "WITHDRAWAL": "WALK_AWAY",
    "ROUNDS_EXHAUSTED": "TIMEOUT",
    "REDLINE_BREACH": "REDLINE_BREACH",
}

# 12/08 占位表：仅在 scenario 未提供 endings 时兜底，保证 /debrief 有 ending 对象。
# B 给 endings.condition 后按 case_id 查表替换本表；禁止把案例文案写进引擎。
DEFAULT_ENDINGS: List[Dict[str, Any]] = [
    {
        "id": "FULL_AGREEMENT",
        "title": "完整协议",
        "condition": {
            "terminal": ["FULL_AGREEMENT"],
            "clauses": [],
            "signatories_min": 2,
            "indices": {},
            "flags": [],
        },
        "summary": "TODO: 完整协议摘要待 B 按 PRD 回填。",
    },
    {
        "id": "COALITION_AGREEMENT",
        "title": "联合协议",
        "condition": {
            "terminal": ["PARTIAL_AGREEMENT"],
            "clauses": [],
            "signatories_min": 2,
            "indices": {},
            "flags": [],
        },
        "summary": "TODO: 联合协议摘要待 B 按 PRD 回填。",
    },
    {
        "id": "DEADLOCK",
        "title": "僵局",
        "condition": {
            "terminal": ["DEADLOCK"],
            "clauses": [],
            "signatories_min": 0,
            "indices": {},
            "flags": [],
        },
        "summary": "TODO: 僵局摘要待 B 按 PRD 回填。",
    },
    {
        "id": "WALK_AWAY",
        "title": "退出谈判",
        "condition": {
            "terminal": ["WITHDRAWAL"],
            "clauses": [],
            "signatories_min": 0,
            "indices": {},
            "flags": [],
        },
        "summary": "TODO: 退出谈判摘要待 B 按 PRD 回填。",
    },
    {
        "id": "TIMEOUT",
        "title": "轮次耗尽",
        "condition": {
            "terminal": ["ROUNDS_EXHAUSTED"],
            "clauses": [],
            "signatories_min": 0,
            "indices": {},
            "flags": [],
        },
        "summary": "TODO: 轮次耗尽摘要待 B 按 PRD 回填。",
    },
    {
        "id": "REDLINE_BREACH",
        "title": "红线破例",
        "condition": {
            "terminal": ["REDLINE_BREACH"],
            "clauses": [],
            "signatories_min": 0,
            "indices": {},
            "flags": ["redline_breach"],
        },
        "summary": "TODO: 红线破例摘要待 B 按 PRD 回填。",
    },
]


def parties(scenario: dict) -> List[str]:
    """参与方 id 列表，保持 scenario 中的原始顺序（保证可复现）。"""
    result: List[str] = []
    for party in scenario.get("parties", []) or []:
        party_id = party.get("id") if isinstance(party, dict) else party
        if isinstance(party_id, str) and party_id:
            result.append(party_id)
    return result


def endings_table(scenario: dict) -> List[dict]:
    """取结局定义表：scenario["endings"] 优先，缺省用 12/08 占位表。"""
    table = scenario.get("endings")
    if isinstance(table, list) and table:
        return [entry for entry in table if isinstance(entry, dict)]
    return DEFAULT_ENDINGS


def threshold_signatories(scenario: dict, actor_count: int) -> int:
    """按 vote_rule.mode 算需要的最小签署方数。

    默认 ``2/3``：六方 4、三方 2、双边 2。mode 里带 ``/`` 时用整数上取整，
    避免 0.667*6 的浮点误差把 4 算成 5。
    """
    rule = scenario.get("vote_rule") or {}
    mode = rule.get("mode") or "2/3"
    if isinstance(mode, str) and "/" in mode:
        numerator, denominator = mode.split("/", 1)
        try:
            top, bottom = int(numerator), int(denominator)
        except ValueError:
            top, bottom = 2, 3
        if bottom > 0:
            return (actor_count * top + bottom - 1) // bottom
    try:
        ratio = float(rule.get("threshold", 2.0 / 3.0))
    except (TypeError, ValueError):
        ratio = 2.0 / 3.0
    product = actor_count * ratio
    rounded = int(product)
    return rounded if product == rounded else rounded + 1


def _agreement_clauses(state: Any) -> Dict[str, dict]:
    agreement = getattr(state, "agreement", None)
    clauses = getattr(agreement, "clauses", None) if agreement is not None else None
    return clauses if isinstance(clauses, dict) else {}


def _signed_parties(state: Any, actors: List[str]) -> List[str]:
    signatures = getattr(state, "signatures", {}) or {}
    version = int(getattr(state, "current_version", 0))
    return [
        party
        for party in actors
        if isinstance(signatures.get(party), int) and signatures.get(party) == version
    ]


def _clauses_covered(condition: dict, clauses: Dict[str, dict]) -> bool:
    required = condition.get("clauses") or []
    if not isinstance(required, list):
        return True
    return all(name in clauses for name in required)


def _indices_met(condition: dict, state: Any, actors: List[str]) -> bool:
    required = condition.get("indices") or {}
    if not isinstance(required, dict):
        return True
    indices = getattr(state, "indices", {}) or {}
    for party in actors:
        row = indices.get(party) or {}
        for name, minimum in required.items():
            if int(row.get(name, 0)) < int(minimum):
                return False
    return True


def _flags_met(condition: dict, state: Any) -> bool:
    required = condition.get("flags") or []
    if not isinstance(required, list):
        return True
    flags = getattr(state, "flags", []) or []
    return all(flag in flags for flag in required)



def _rule_by_id(table: List[dict], ending_id: str) -> dict:
    for entry in table:
        if entry.get("id") == ending_id:
            return entry
    return {"id": ending_id, "title": ENDING_TITLES.get(ending_id, ending_id), "summary": ""}


def _propose_ending_id(
    state: Any,
    scenario: dict,
    terminal_type: str,
    actors: List[str],
    signed: List[str],
) -> str:
    table = endings_table(scenario)
    threshold = threshold_signatories(scenario, len(actors))
    flags = getattr(state, "flags", []) or []

    if terminal_type == "REDLINE_BREACH" or "redline_breach" in flags:
        return "REDLINE_BREACH"

    full_condition = _rule_by_id(table, "FULL_AGREEMENT").get("condition") or {}
    if (
        actors
        and len(signed) == len(actors)
        and _clauses_covered(full_condition, _agreement_clauses(state))
        and _indices_met(full_condition, state, actors)
    ):
        return "FULL_AGREEMENT"

    coalition_condition = _rule_by_id(table, "COALITION_AGREEMENT").get("condition") or {}
    if (
        threshold > 0
        and len(signed) >= threshold
        and _clauses_covered(coalition_condition, _agreement_clauses(state))
        and _indices_met(coalition_condition, state, actors)
    ):
        return "COALITION_AGREEMENT"

    if terminal_type == "WITHDRAWAL":
        return "WALK_AWAY"
    if terminal_type == "ROUNDS_EXHAUSTED":
        return "TIMEOUT"
    # 终局却未达任何协议阈值：按未通过处理，落僵局。
    return "DEADLOCK"


def _materialize(
    scenario: dict,
    ending_id: Optional[str],
    terminal_type: Optional[str],
    actors: List[str],
    signed: List[str],
) -> dict:
    if ending_id is None:
        title = "未终局"
        summary = ""
        matched: List[str] = []
        rule: dict = {}
    else:
        rule = _rule_by_id(endings_table(scenario), ending_id)
        title = rule.get("title") or ENDING_TITLES.get(ending_id, ending_id)
        summary = rule.get("summary") or ""
        threshold = threshold_signatories(scenario, len(actors))
        matched = [
            f"terminal={terminal_type or ''}",
            f"signatories={len(signed)}/{len(actors)}",
            f"signatories_min={threshold}",
        ]
    return {
        "id": ending_id,
        "title": title,
        "matched": matched,
        "summary": summary,
    }


def resolve_ending(state: Any, scenario: dict, terminal_type: str) -> dict:
    """返回 ``{id, title, matched, summary}``；纯函数，可复现。

    - 旧双边会话（无 ``signatures`` 字段，或双边且尚无签署）走
      LEGACY_TERMINAL_MAP，不引入签署阈值，保证既有双边终局语义不变；
    - 多边会话只承认 ``signatures[party] == current_version`` 的签署；
    - 本函数不读文件、不读环境、不写 state，/debrief 与 /fork 共用同一入口。
    """
    actors = parties(scenario)

    signatures = getattr(state, "signatures", None)
    # 旧双边语义闸门：无 signatures 字段，或「双边 + 尚无任何签署」都按旧口径直译。
    # 这样 12/09 若给 NegotiationState 补默认空 dict，也不会误伤双边旧会话。
    legacy = not isinstance(signatures, dict) or (len(actors) <= 2 and not signatures)
    if legacy:
        ending_id = LEGACY_TERMINAL_MAP.get(terminal_type or "")
        return _materialize(scenario, ending_id, terminal_type, actors, [])

    signed = _signed_parties(state, actors)
    ending_id = _propose_ending_id(state, scenario, terminal_type, actors, signed)
    return _materialize(scenario, ending_id, terminal_type, actors, signed)
"""终局结局求值器（12/09 重写）。

设计约束（逐条对应任务书 §3）：
- 纯函数：``resolve_ending(state, scenario, terminal_type)`` 不修改 state / scenario，
  不读环境变量、不依赖时间与随机源，可复现；
- 多边：有效签署 = ``signatures[party] == current_version``。一方 accept 不得封印
  整局，终局由签署阈值 / 全员判断；
- 表驱动：按 ``scenario["endings"]`` 数组顺序，返回第一条命中的
  ``{id, title, matched, summary}``。``condition`` 只允许
  ``terminal / clauses / signatories_min / indices / flags`` 五键；
- clauses 两种写法并存：
  - ``list``：需要被协议覆盖的条款名（12/08 fixture 口径）；
  - ``dict``：``{条款: {"op", "value"}}``，op 仅 >= <= == in（12/09 B 口径）；
- 硬红线（``redline_breached`` / ``redline_breached__<party>`` / 旧 ``redline_breach``）
  优先于任何协议结论 → 退出（WALK_AWAY）；软红线 ``redline_soft_touched`` 不改结局；
- 无命中回落旧 ``2/3`` propose 逻辑（保证 3/6 → DEADLOCK 等旧口径不变）；
- 旧双边会话（无 ``signatures`` 字段，或「双边 + 尚无签署」）仍按 terminal_type 直译，
  不引入签署阈值，保证既有双边终局语义一字不动。

装载校验见 ``validate_endings``：五键越界 E_CONDITION_KEY、op 非法 E_CONDITION_OP、
signatories_min 非 int E_SIGNATORIES_TYPE、未知/运行时 flag E_FLAG，以及
ending_id 重复、collapse>1、无 fallback 报错；条件缺失（TODO）允许装载，求值时跳过并记 warning。
"""

from __future__ import annotations

from typing import Any, Dict, List, Optional

# condition 只允许这五个键。测试会逐条断言 fixture 不越界。
ENDING_KEYS = frozenset(
    {"terminal", "clauses", "signatories_min", "indices", "flags"}
)

# 数据兼容：B 的 case.json 用 ending_id / WALK_AWAY / TIMEOUT；
# 引擎内部用 id / WITHDRAWAL / ROUNDS_EXHAUSTED。只做比较前归一化，不改写数据。
TERMINAL_ALIASES = {"WALK_AWAY": "WITHDRAWAL", "TIMEOUT": "ROUNDS_EXHAUSTED"}


def _entry_id(entry: dict) -> Optional[str]:
    if not isinstance(entry, dict):
        return None
    return entry.get("id") or entry.get("ending_id")
# 枚举条款允许的比较器（数值条款只能用 >= <= ==；in 用数组）。
CLAUSE_OPS = frozenset({">=", "<=", "==", "in"})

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

# 硬 / 软红线运行时 flag。硬红线优先级最高，软红线只记录不改结局。
HARD_REDLINE_FLAGS = frozenset({"redline_breached", "redline_breach"})
HARD_REDLINE_PREFIX = "redline_breached__"
SOFT_REDLINE_FLAG = "redline_soft_touched"
# 场景数据里「禁止出现」的运行时 flag（出现即 E_FLAG）。
RUNTIME_FLAG_NAMES = frozenset(
    {"redline_breached", "redline_breached__", "redline_soft_touched"}
)
# 允许出现在 ending.condition.flags 的「数据态」flag（非运行时）。
KNOWN_DATA_FLAGS = frozenset({"redline_breach", "humanitarian_corridor"})

# 12/08 占位表：仅在 scenario 未提供 endings 时兜底，保证 /debrief 有 ending 对象。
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


class EndingsConfigError(ValueError):
    """结局装载校验失败。错误信息带 case_id / ending_id，便于定位到具体案例。"""

    def __init__(
        self,
        code: str,
        message: str = "",
        case_id: Optional[str] = None,
        ending_id: Optional[str] = None,
    ):
        self.code = code
        self.case_id = case_id
        self.ending_id = ending_id
        context = ""
        if case_id:
            context += f" case_id={case_id}"
        if ending_id:
            context += f" ending_id={ending_id}"
        super().__init__(f"{code}:{context} {message}".strip())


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

    默认 ``two_thirds``：六方 4、三方 2、双边 2。mode 里带 ``/`` 时用整数上取整，
    避免 0.667*6 的浮点误差把 4 算成 5。
    """
    rule = scenario.get("vote_rule") or {}
    mode = rule.get("mode") or "two_thirds"
    if not actor_count:
        return 0
    if mode in ("two_thirds", "2/3"):
        return (2 * actor_count + 2) // 3
    if isinstance(mode, str) and "/" in mode:
        numerator, denominator = mode.split("/", 1)
        try:
            top, bottom = int(numerator), int(denominator)
        except ValueError:
            top, bottom = 2, 3
        if bottom > 0:
            return (actor_count * top + bottom - 1) // bottom
    try:
        ratio = float(rule.get("threshold"))
    except (TypeError, ValueError):
        ratio = 2.0 / 3.0
    product = actor_count * ratio
    rounded = int(product)
    return rounded if product == rounded else rounded + 1


# ---------------------------------------------------------------------------
# 装载校验（fail fast）
# ---------------------------------------------------------------------------
def _flag_is_runtime(flag: str) -> bool:
    if flag in RUNTIME_FLAG_NAMES:
        return True
    return isinstance(flag, str) and flag.startswith(HARD_REDLINE_PREFIX)


def validate_endings(
    scenario: dict,
    warnings: Optional[List[dict]] = None,
    require_fallback: bool = True,
) -> List[dict]:
    """装载期校验 endings 表；非法即抛 EndingsConfigError，返回 warnings 列表。

    无 endings 的场景直接放过（双边旧场景无需结局表）。
    """
    table = scenario.get("endings")
    if not isinstance(table, list) or not table:
        return warnings if warnings is not None else []
    if warnings is None:
        warnings = []
    case_id = scenario.get("case_id") or scenario.get("scenario_id")
    allowed_flags = set(KNOWN_DATA_FLAGS) | {
        str(flag) for flag in (scenario.get("allowed_flags") or []) if isinstance(flag, str)
    }
    seen: set = set()
    collapse_count = 0
    has_fallback = False
    for entry in table:
        if not isinstance(entry, dict):
            raise EndingsConfigError("E_CONDITION_KEY", "endings 条目必须是对象", case_id=case_id)
        ending_id = _entry_id(entry)
        if isinstance(ending_id, str) and ending_id:
            if ending_id in seen:
                raise EndingsConfigError(
                    "E_ENDING_DUPLICATE", "ending_id 重复", case_id=case_id, ending_id=ending_id
                )
            seen.add(ending_id)
        if entry.get("collapse"):
            collapse_count += 1
        condition = entry.get("condition")
        if condition is None:
            # TODO：条件缺失允许装载，求值时跳过并记 warning。
            warnings.append(
                {"code": "ENDING_CONDITION_MISSING", "ending_id": ending_id, "case_id": case_id}
            )
            continue
        if not isinstance(condition, dict):
            raise EndingsConfigError(
                "E_CONDITION_KEY", "condition 必须是对象", case_id=case_id, ending_id=ending_id
            )
        extra = set(condition) - ENDING_KEYS
        if extra:
            raise EndingsConfigError(
                "E_CONDITION_KEY",
                f"condition 含非法键 {sorted(extra)}",
                case_id=case_id,
                ending_id=ending_id,
            )
        if not condition:
            has_fallback = True
        clauses = condition.get("clauses")
        if isinstance(clauses, dict):
            for clause_name, rule in clauses.items():
                if not isinstance(rule, dict) or rule.get("op") not in CLAUSE_OPS:
                    raise EndingsConfigError(
                        "E_CONDITION_OP",
                        f"clauses.{clause_name} 的 op 非法",
                        case_id=case_id,
                        ending_id=ending_id,
                    )
                if rule.get("op") == "in" and not isinstance(rule.get("value"), list):
                    raise EndingsConfigError(
                        "E_CONDITION_OP",
                        f"clauses.{clause_name} 的 in 需要数组 value",
                        case_id=case_id,
                        ending_id=ending_id,
                    )
        elif clauses is not None and not isinstance(clauses, list):
            raise EndingsConfigError(
                "E_CONDITION_KEY",
                "clauses 只能是数组或对象",
                case_id=case_id,
                ending_id=ending_id,
            )
        signatories_min = condition.get("signatories_min", 0)
        if isinstance(signatories_min, bool) or not isinstance(signatories_min, int):
            raise EndingsConfigError(
                "E_SIGNATORIES_TYPE",
                "signatories_min 必须是整数",
                case_id=case_id,
                ending_id=ending_id,
            )
        flags = condition.get("flags", [])
        if not isinstance(flags, list):
            raise EndingsConfigError(
                "E_FLAG", "flags 必须是数组", case_id=case_id, ending_id=ending_id
            )
        for flag in flags:
            if not isinstance(flag, str):
                raise EndingsConfigError(
                    "E_FLAG", "flags 元素必须是字符串", case_id=case_id, ending_id=ending_id
                )
            if _flag_is_runtime(flag):
                raise EndingsConfigError(
                    "E_FLAG",
                    f"数据里不得出现运行时 flag {flag!r}",
                    case_id=case_id,
                    ending_id=ending_id,
                )
            if flag not in allowed_flags:
                raise EndingsConfigError(
                    "E_FLAG", f"未知 flag {flag!r}", case_id=case_id, ending_id=ending_id
                )
    if collapse_count > 1:
        raise EndingsConfigError("E_COLLAPSE", "同一 case 的 collapse 类结局超过 1 条", case_id=case_id)
    if (
        require_fallback
        and scenario.get("endings_require_fallback", True) is not False
        and not has_fallback
    ):
        raise EndingsConfigError("E_NO_FALLBACK", "endings 末尾缺少 fallback 结局", case_id=case_id)
    return warnings


# ---------------------------------------------------------------------------
# 条件求值
# ---------------------------------------------------------------------------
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


def _flag_set(state: Any) -> set:
    return set(getattr(state, "flags", []) or [])


def _has_hard_redline(flags: set) -> bool:
    for flag in flags:
        if flag in HARD_REDLINE_FLAGS:
            return True
        if isinstance(flag, str) and flag.startswith(HARD_REDLINE_PREFIX):
            return True
    return False


def _option(entry: Any) -> Any:
    if isinstance(entry, dict):
        return entry.get("option")
    return entry


def _clauses_covered(condition: dict, clauses: Dict[str, dict]) -> bool:
    """list 口径：required 条款名必须都在协议里。dict 口径见 _clauses_rule_ok。"""
    required = condition.get("clauses") or []
    if isinstance(required, list):
        return all(name in clauses for name in required)
    return True


def _clauses_rule_ok(required: Any, clauses: Dict[str, dict]) -> bool:
    if not isinstance(required, dict):
        return True
    for name, rule in required.items():
        if not isinstance(rule, dict):
            return False
        if name not in clauses:
            return False
        actual = _option(clauses.get(name))
        op = rule.get("op")
        expected = rule.get("value")
        try:
            if op == ">=" and not (actual >= expected):
                return False
            if op == "<=" and not (actual <= expected):
                return False
            if op == "==" and not (actual == expected):
                return False
            if op == "in" and actual not in (expected or []):
                return False
            if op not in CLAUSE_OPS:
                return False
        except TypeError:
            return False
    return True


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
    flags = _flag_set(state)
    return all(flag in flags for flag in required)


def _terminal_met(condition: dict, terminal_type: Optional[str]) -> bool:
    terminals = condition.get("terminal")
    if terminals is None:
        return True
    if isinstance(terminals, str):
        terminals = [terminals]
    if not terminals:
        return True
    wanted = {TERMINAL_ALIASES.get(str(item), str(item)) for item in terminals}
    actual = TERMINAL_ALIASES.get(str(terminal_type), str(terminal_type))
    return actual in wanted


def _condition_matches(
    condition: dict,
    state: Any,
    terminal_type: Optional[str],
    actors: List[str],
    signed: List[str],
) -> bool:
    if not _terminal_met(condition, terminal_type):
        return False
    clauses = _agreement_clauses(state)
    if not _clauses_covered(condition, clauses):
        return False
    if not _clauses_rule_ok(condition.get("clauses"), clauses):
        return False
    signatories_min = condition.get("signatories_min", 0)
    if isinstance(signatories_min, int) and len(signed) < signatories_min:
        return False
    if not _indices_met(condition, state, actors):
        return False
    if not _flags_met(condition, state):
        return False
    return True


# ---------------------------------------------------------------------------
# 表达与回落
# ---------------------------------------------------------------------------
def _rule_by_id(table: List[dict], ending_id: str) -> dict:
    for entry in table:
        if _entry_id(entry) == ending_id:
            return entry
    return {"id": ending_id, "title": ENDING_TITLES.get(ending_id, ending_id), "summary": ""}


def _propose_ending_id(
    state: Any,
    scenario: dict,
    terminal_type: str,
    actors: List[str],
    signed: List[str],
) -> str:
    """旧口径回落：按签署阈值判 FULL / COALITION / WITHDRAWAL / TIMEOUT / DEADLOCK。"""
    table = endings_table(scenario)
    threshold = threshold_signatories(scenario, len(actors))

    full_condition = _rule_by_id(table, "FULL_AGREEMENT").get("condition") or {}
    full_clauses = _agreement_clauses(state)
    if (
        actors
        and len(signed) == len(actors)
        and _clauses_covered(full_condition, full_clauses)
        and _clauses_rule_ok(full_condition.get("clauses"), full_clauses)
        and _indices_met(full_condition, state, actors)
    ):
        return "FULL_AGREEMENT"

    coalition_condition = _rule_by_id(table, "COALITION_AGREEMENT").get("condition") or {}
    if (
        threshold > 0
        and len(signed) >= threshold
        and _clauses_covered(coalition_condition, full_clauses)
        and _clauses_rule_ok(coalition_condition.get("clauses"), full_clauses)
        and _indices_met(coalition_condition, state, actors)
    ):
        return "COALITION_AGREEMENT"

    if terminal_type == "WITHDRAWAL":
        return "WALK_AWAY"
    if terminal_type == "ROUNDS_EXHAUSTED":
        return "TIMEOUT"
    return "DEADLOCK"


def _materialize(
    scenario: dict,
    ending_id: Optional[str],
    terminal_type: Optional[str],
    actors: List[str],
    signed: List[str],
    entry: Optional[dict] = None,
) -> dict:
    if ending_id is None:
        return {"id": None, "title": "未终局", "matched": [], "summary": ""}
    rule = entry if isinstance(entry, dict) else _rule_by_id(endings_table(scenario), ending_id)
    title = rule.get("title") or ENDING_TITLES.get(ending_id, ending_id)
    summary = rule.get("summary") or ""
    threshold = threshold_signatories(scenario, len(actors))
    matched = [
        f"terminal={terminal_type or ''}",
        f"signatories={len(signed)}/{len(actors)}",
        f"signatories_min={threshold}",
    ]
    return {"id": ending_id, "title": title, "matched": matched, "summary": summary}


def resolve_ending(
    state: Any,
    scenario: dict,
    terminal_type: str,
    warnings: Optional[List[dict]] = None,
) -> dict:
    """返回 ``{id, title, matched, summary}``；纯函数，可复现。

    匹配顺序：旧双边直译 → 硬红线优先（WALK_AWAY）→ REDLINE_BREACH 直译 →
    ``endings[]`` 顺序第一条命中 → 旧 propose 逻辑回落。
    """
    actors = parties(scenario)
    signatures = getattr(state, "signatures", None)
    # 旧双边语义闸门：无 signatures 字段，或「双边 + 尚无任何签署」都按旧口径直译。
    legacy = not isinstance(signatures, dict) or (len(actors) <= 2 and not signatures)
    if legacy:
        ending_id = LEGACY_TERMINAL_MAP.get(terminal_type or "")
        return _materialize(scenario, ending_id, terminal_type, actors, [])

    flags = _flag_set(state)
    signed = _signed_parties(state, actors)
    if _has_hard_redline(flags):
        # 硬红线优先于协议：无论是否签署，终局按退出处理。
        return _materialize(scenario, "WALK_AWAY", "WITHDRAWAL", actors, signed)
    if terminal_type == "REDLINE_BREACH":
        return _materialize(scenario, "REDLINE_BREACH", terminal_type, actors, signed)

    table = endings_table(scenario)
    for entry in table:
        condition = entry.get("condition")
        if condition is None:
            if warnings is not None:
                warnings.append(
                    {"code": "ENDING_CONDITION_MISSING", "ending_id": _entry_id(entry)}
                )
            continue
        if not isinstance(condition, dict):
            continue
        if _condition_matches(condition, state, terminal_type, actors, signed):
            return _materialize(
                scenario, _entry_id(entry), terminal_type, actors, signed, entry=entry
            )

    ending_id = _propose_ending_id(state, scenario, terminal_type, actors, signed)
    return _materialize(scenario, ending_id, terminal_type, actors, signed)
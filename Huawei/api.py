from __future__ import annotations

import copy
import dataclasses
import json
import math
import os
import re
import sys
import threading
import traceback
import uuid
from dataclasses import dataclass, field
from datetime import datetime
from enum import Enum
from pathlib import Path
from types import SimpleNamespace
from typing import Any, Literal

import neg_cli as neg
import session_store
from fastapi import Body, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from jsonschema import Draft202012Validator
from pydantic import BaseModel, ConfigDict, Field
from starlette.concurrency import run_in_threadpool
from starlette.exceptions import HTTPException as StarletteHTTPException

BASE_DIR = Path(__file__).resolve().parent

# B→C 场景转换的唯一实现在成员C 的 load_scenario_bridge（委托 adapter/），
# 位于引擎目录内，需先把该目录加入 sys.path。
ENGINE_DIR = BASE_DIR / "C 11.12 三指数"
if str(ENGINE_DIR) not in sys.path:
    sys.path.insert(0, str(ENGINE_DIR))

from load_scenario_bridge import (
    ENGINE_ROOT,
    debrief_for,
    evaluate_for,
    load_scenario,
    make_scenario,
    submit_for,
)

from engine.core import IllegalDebriefAccess, RulesEngine
from engine.endings import resolve_ending
from engine.indices import initial_indices, score as clause_score, utility as package_utility
from engine.state import NegotiationState, Offer
from engine.terminal import TERMINAL_TYPES
from engine.validator import ERRORS as ENGINE_ERRORS
from engine.validator import OFFER_ACTIONS
from engine.validator import effective_plan as engine_effective_plan
from engine.validator import is_redline_violation, is_soft_redline_violation
from engine.validator import apply_patch as engine_apply_patch
from engine.validator import redline_violations, soft_redline_violations
from engine.validator import validate_action as validate_engine_action

import neg_events
import negotiation_rules
import offline_opponent
from prompt_context import build_scenario_prompt
from scenario_overrides import apply_overrides, role_clause

# 默认场景：芯片出口管制。原 `ai_governance` 手写场景已下线——它的条款
# （全球算力资源分配等）不在任何交付场景里，却霸占着「不传 scenario_path」
# 时的默认位置，导致演示与测试都在跑一套已经没有资料支撑的题材。
# 现在默认值指向 B 交付的真实场景，与 README 的演示脚本、smoke_online 同源。
DEFAULT_SCENARIO_PATH = (
    BASE_DIR / "scenario agent v2" / "data" / "scenarios" / "main_chip_controls.json"
)
# 交付里内置的场景都在这一个目录：/session 只拿到 scenario_id 时按 id 反查文件。
# 前端起手式的「议题 → 场景」映射就靠它（芯片 / 数字服务税 / 无 ZOPA 变体）。
SCENARIO_DIR = BASE_DIR / "scenario agent v2" / "data" / "scenarios"
_SCENARIO_PATH_CACHE: dict[str, "Path"] = {}


def scenario_path_for_id(scenario_id: str) -> "Path | None":
    """按 scenario_id 在交付场景目录里找文件；找不到返回 None。

    早先 /session 不认 scenario_id，只认 scenario_path，于是前端选「数字服务税」
    （cnyeur）时只传 id，后端却拿默认芯片场景比对，必然 400 —— 议题明明有数据，
    却只能落到本地演示。这里补上按 id 反查，前端不用再自己拼路径。
    """
    if not isinstance(scenario_id, str) or not scenario_id:
        return None
    if scenario_id in _SCENARIO_PATH_CACHE:
        return _SCENARIO_PATH_CACHE[scenario_id]
    try:
        candidates = sorted(SCENARIO_DIR.glob("*.json"))
    except OSError:
        return None
    for path in candidates:
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        if isinstance(data, dict) and data.get("scenario_id") == scenario_id:
            _SCENARIO_PATH_CACHE[scenario_id] = path
            return path
    return None


def default_scenario_id() -> "str | None":
    """默认场景的 scenario_id：/session/compile 失败时给前端的兜底 id。"""
    try:
        data = json.loads(DEFAULT_SCENARIO_PATH.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None
    value = data.get("scenario_id") if isinstance(data, dict) else None
    return value if isinstance(value, str) and value else None


MY_ACTOR = "cn"
IDENTITY_FIELDS = ("action_id", "actor", "card_id")
TRANSPORT_FIELDS = ("client_action_id", "base_version")
ACTION_FIELDS = ("action_type", "offer_patch", "conditions", "expected_effect")
OPTIONAL_ACTION_FIELDS = ("effect_labels", "card_payload")


def pick_action_fields(source: dict) -> dict:
    """提取行动字段：必填字段必取，可选字段有才带。"""
    picked = {k: source[k] for k in ACTION_FIELDS}
    picked["card_id"] = source.get("card_id")
    for key in OPTIONAL_ACTION_FIELDS:
        if source.get(key) is not None:
            picked[key] = source[key]
    return picked
PUBLIC_STATE_KEYS = (
    "session_id", "round", "phase", "my_offer", "opponent_offer",
    "open_issues", "action_history", "status", "mode",
    "clauses", "version", "action_points", "action_points_per_round",
    "action_points_left",
    "coach_advice", "available_cards", "pending_hint",
    "speaker_score",
    # 11/22：起手式选完场景后，谈判页要按场景标题/背景/轮数/席位渲染。
    # 幂等账本缓存的就是这份投影，键集必须同步扩，否则回放时被判非法。
    "scenario",
    # 11/22：三项指数（双方公开态势），谈判页两侧栏都要。
    "indices",
    # 11/23：突发事件卡。事件本身由 public_events 的 index_change 反推，
    # 这里只投影「已发生的卡 + 各方实际指数变化」，不另存事件表。
    "events",
    # 12/09：本会话 viewer 自己的指数变化流水（delta 之和 = 当前值 - 初始值）。
    "index_history",
)
# 12/09 多边字段：只在多边会话（len(actors) > 2）里追加到 /state。
# 双边会话仍只出上面 21 个字段（「双边视角与现在逐字段一致」），
# 保证既有契约测试的 21 字段快照不被打破。
MULTILATERAL_STATE_KEYS = (
    "case_id", "actors", "viewer", "seats", "signatures", "votes",
    "vote_rule", "ending_id", "side_talks", "ai_mode",
)
VOTE_VALUES = ("yes", "no", "abstain")
# 数据里禁止出现的运行时 flag（B 的场景数据出现即报错；由结局装载器使用）。
RUNTIME_FLAG_NAMES = frozenset({"redline_breached", "redline_soft_touched"})


def vote_threshold(actor_count: int, vote_rule: dict | None) -> int:
    """按投票规则算「通过」所需的最少 yes 票数。

    - ``two_thirds`` / ``2/3``：整数判定 ``ceil(2N/3)``，六方 4、三方 2、双边 2。
      与 ``yes*3 >= 2*N`` 完全等价，杜绝 0.6667*6=4.0002 被上取整成 5 的浮点坑。
    - ``majority``：``ceil(threshold*N)``，threshold 缺省按 2/3。
    """
    if actor_count <= 0:
        return 0
    rule = vote_rule or {}
    mode = rule.get("mode") or "two_thirds"
    if mode in ("two_thirds", "2/3"):
        return (2 * actor_count + 2) // 3
    try:
        ratio = float(rule.get("threshold"))
    except (TypeError, ValueError):
        ratio = 2.0 / 3.0
    product = actor_count * ratio
    rounded = int(product)
    return rounded if product == rounded else rounded + 1


def tally_vote(votes: dict, actors: list, vote_rule: dict | None) -> dict:
    """统计一轮投票。纯函数：不读不写 state。

    返回 ``yes/no/abstain/cast/total/threshold/passed/remaining``。
    ``passed`` 用 ``yes >= threshold``，与 two_thirds 的 ``yes*3 >= 2N`` 等价。
    """
    party_list = list(actors or [])
    n = len(party_list)
    counts = {"yes": 0, "no": 0, "abstain": 0}
    for party in party_list:
        value = (votes or {}).get(party)
        if value in counts:
            counts[value] += 1
    cast = counts["yes"] + counts["no"] + counts["abstain"]
    threshold = vote_threshold(n, vote_rule)
    # 12/11：veto 席投 no 时即使 yes 达阈值也否决本议案（任务 A veto 用例）。
    veto_parties = [
        party
        for party in ((vote_rule or {}).get("veto") or [])
        if (votes or {}).get(party) == "no"
    ]
    vetoed = bool(veto_parties)
    return {
        **counts,
        "cast": cast,
        "total": n,
        "threshold": threshold,
        "passed": n > 0 and counts["yes"] >= threshold and not vetoed,
        "remaining": n - cast,
        # 只增字段：vetoed / veto 供前端与审计读取，旧调用方忽略即可。
        "vetoed": vetoed,
        "veto": veto_parties,
    }
# 11/16 及以前的投影只有 9 个字段。旧幂等账本里的缓存投影无法按新契约回放，
# 加载时会被丢弃；旧意图号是前端已废弃的 `act-` 前缀，不会被再次提交。
IDEMPOTENCY_HEADER = "Idempotency-Key"

ACTION_SCHEMA = json.loads(
    (BASE_DIR / "action_schema.json").read_text(encoding="utf-8-sig")
)["schema"]
SCHEMA_VALIDATOR = Draft202012Validator(ACTION_SCHEMA)

PROMPT_MD = neg.load_prompt_markdown()
# 对手 System Prompt 一律由运行时场景生成（prompt_context.build_scenario_prompt）。
# 以前这里还缓存一份 agents.json._scenario 的手写 AI 治理 prompt，只服务默认场景；
# 默认场景换成芯片后，那条分支已删除，agent 键只用于校验与日志。
AGENTS = neg.load_agents()

MODEL_ERROR_DETAIL = "AI 对手暂时不可用或返回内容不合规，本轮未推进，请稍后重试。"
INTERNAL_ERROR_DETAIL = "服务内部错误，请稍后重试。"
SESSION_RECORD_ERROR_DETAIL = "会话记录无法恢复，自动推演已停止。"
AUTO_RECORD_INVALID_DETAIL = "自动推演会话记录不一致，已禁止自动推进。"
AUTO_INTERRUPTED_DETAIL = "上次自动推演在完成前中断，已恢复到最后已提交状态。"
AUTO_PAUSED_PERSISTENCE_DETAIL = "会话持久化失败，本轮未推进，可重试自动推演。"
AUTO_ERROR_PERSISTENCE_DETAIL = "会话持久化结果无法确认，已禁止自动推进。"
AUTO_STATUS_ERROR_DETAIL = "自动推演记录不可安全恢复，已禁止自动推进。"
PHASE_CLOSED_DETAIL = "谈判已结束，不能继续自动推进。"
AUTO_FIELDS = ("auto_status", "auto_terminal_type", "auto_last_error")
AutoStatus = Literal["running", "paused", "done", "error"]

# 按手快照：只落服务端磁盘，engine_state 是 god_view 存档。
SNAPSHOT_LIMIT = 20
SNAPSHOT_FIELDS = (
    "action_id", "version", "round", "engine_state",
    "messages_len", "action_seq", "auto_status",
)
# fork 幂等只记内存映射：写回原会话会破坏“原会话零改动”的承诺。
FORK_LEDGER: dict[tuple[str, str], str] = {}
FORK_LOCK = threading.Lock()

# ---------------------------------------------------------------------------
# 对外六码（11/17 契约）。引擎原来的 18 个码只放在 engine_error 里。
# 映射表以 C 侧 engine/validator.py 的 ERRORS 为准逐条核对；表里没覆盖到的
# 引擎码（如 DUPLICATE_ACTION，API 层用服务端 action_id 后已不可达）一律归
# INVALID_ACTION，不发明第七个对外码。
# ---------------------------------------------------------------------------
TIMEOUT_DETAIL = "对手模型响应超时，本次未提交，可原样重试。"
INVALID_ACTION_ENGINE_CODES = frozenset({
    "SCHEMA_VIOLATION",
    "UNKNOWN_ACTION_TYPE",
    "PATCH_NOT_ALLOWED",
    "UNKNOWN_CLAUSE",
    "UNKNOWN_OPTION",
    "VALUE_OUT_OF_RANGE",
    "REDLINE_VIOLATION",
    "AGREEMENT_HAS_OPEN_ISSUES",
    "NO_COUNTERPART_OFFER",
    "FINAL_OFFER_EMPTY",
    "WALK_AWAY_FORBIDDEN",
})
ROUND_LOCKED_ENGINE_CODES = frozenset({
    "PHASE_CLOSED",
    "ACTION_POINTS_INSUFFICIENT",
    "TERM_LOCKED",
    "FINAL_OFFER_ALREADY_DECLARED",
    "FINAL_OFFER_LOCKED",
})
ENGINE_ERROR_TO_API = {
    **{code: "INVALID_ACTION" for code in INVALID_ACTION_ENGINE_CODES},
    **{code: "ROUND_LOCKED" for code in ROUND_LOCKED_ENGINE_CODES},
    "VERSION_CONFLICT": "VERSION_CONFLICT",
}
API_ERROR_STATUS = {
    "INVALID_ACTION": 400,
    "ROUND_LOCKED": 409,
    "VERSION_CONFLICT": 409,
    "SESSION_BUSY": 409,
    "MODEL_UNAVAILABLE": 503,
    "TIMEOUT": 504,
}

# 教练禁用词（与前端 §1.5 同一张表；归一化后命中即整条不生成）。
FORBIDDEN_COACH_WORDS = (
    "对方红线", "对方真实", "对方BATNA", "真实底线", "私有", "net_gain", "隐藏底牌",
)
COACH_ACTION_LABELS = {
    "offer": "报价",
    "counter_offer": "反报价",
    "conditional_exchange": "条件交换",
    "final_offer": "最后报价",
    "statement": "发言",
    "accept": "接受",
    "walk_away": "退出",
}
COACH_MAX_ITEMS = 5
COACH_CACHE_LIMIT = 32


class ApiError(Exception):
    def __init__(self, status_code: int, error: str, detail: str, extra: dict | None = None):
        super().__init__(detail)
        self.status_code = status_code
        self.error = error
        self.detail = detail
        self.extra = extra


class ModelUnavailable(ApiError):
    def __init__(self, detail: str = MODEL_ERROR_DETAIL, engine_error: str | None = None):
        extra = {"engine_error": engine_error} if engine_error else None
        super().__init__(503, "MODEL_UNAVAILABLE", detail, extra)


@dataclass(frozen=True)
class AutoError:
    code: str
    detail: str


class AutoErrorResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")
    code: str
    detail: str


class AutoStatusResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")
    session_id: str
    status: AutoStatus
    current_round: int
    terminal_type: str | None
    last_error: AutoErrorResponse | None


# ---------------------------------------------------------------------------
# 对外投影模型：同时作为 openapi.json 的 schema 来源。
# 状态投影的 21 个字段必须与 PUBLIC_STATE_KEYS 一一对应。
# ---------------------------------------------------------------------------
class ClauseRange(BaseModel):
    model_config = ConfigDict(extra="forbid")
    min: int | float
    max: int | float
    step: int | float


class ClauseDef(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str
    type: Literal["enum", "numeric"]
    unit: str
    range: ClauseRange | None = None
    options: list[str] | None = None
    # 枚举选项的可读文案：{"O1": "逐案终端用户许可", ...}。
    # 旧字段 options（id 列表）语义一字不动，前端可以只认 id，也可以直接渲染 label。
    option_labels: dict[str, str] | None = None
    initial: int | float | str | None = None


class ScenarioParty(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str
    name: str
    role: str = ""
    public_position: str = ""
    # cn / us 这类会话角色；起手式与谈判页靠它把「我方/对手」对上座。
    actor: str


class ScenarioRedline(BaseModel):
    """我方硬红线的一条，已翻成人话，前端直接渲染。"""

    model_config = ConfigDict(extra="forbid")
    clause: str
    text: str


class ScenarioMeta(BaseModel):
    """场景元数据：谈判页与起手式展示用。

    只放公开信息。参与方的 private（底线、优先序）永不投影——那是私牌。
    """

    model_config = ConfigDict(extra="forbid")
    id: str
    title: str
    background: str = ""
    max_rounds: int
    parties: list[ScenarioParty]
    my_party: str
    opponent_party: str
    # 角色条款：{"condition": "协议退出与救济安排", ...}。条款控制类卡牌必须写到对应条款，
    # 前端据此提示「这张卡要先给哪条报价」，不用等后端 400。
    clause_roles: dict[str, str] = Field(default_factory=dict)
    # 我方自己的硬红线，已翻成人话；只给 viewer=我方，对方的红线一条都不出。
    redlines: list[ScenarioRedline] = Field(default_factory=list)


class OfferView(BaseModel):
    model_config = ConfigDict(extra="forbid")
    version: int
    offers: dict[str, dict]


class ActionHistoryItem(BaseModel):
    """行动账本项：action_id / round / actor / action_type 是前端证据索引的锚点。"""

    model_config = ConfigDict(extra="allow")
    action_id: str
    round: int
    actor: str
    action_type: str
    origin: str
    warnings: list[str]


class CoachEvidence(BaseModel):
    model_config = ConfigDict(extra="forbid")
    kind: Literal["action", "offer", "event"]
    round: int
    action_id: str | None = None
    clause: str | None = None
    label: str
    quote: str | None = None


class CoachItem(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str
    kind: Literal["risk", "opportunity", "next_move"]
    title: str
    text: str
    evidence: list[CoachEvidence]
    ap_cost: int | None
    apply_hint: str | None = None


class CoachAdvice(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: Literal["pending", "ready", "failed"]
    basis_round: int | None = None
    basis_version: int | None = None
    generated_at: str | None = None
    items: list[CoachItem]
    fail_reason: str | None = None


class AvailableCard(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str
    name: str
    family: str
    quote_board: bool
    available: bool
    # 前端置灰用的结构化状态：ready / cooldown / used。
    state: Literal["ready", "cooldown", "used"] = "ready"
    reason: str
    target_clause: str | None = None


class PendingHint(BaseModel):
    model_config = ConfigDict(extra="forbid")
    responder: str
    version: int
    deferrals_used: int
    deferrals_left: int
    must_resolve: bool
    text: str


class SpeakerScore(BaseModel):
    """D 回签的评分形状：键名、层级、取值范围一律不改。"""

    model_config = ConfigDict(extra="forbid")
    total: int
    position_clarity: int
    diplomatic_tact: int
    emotional_control: int
    substance_quality: int
    feedback: str
    source: Literal["rule"]


class EventImpact(BaseModel):
    """一张事件卡对某一组代表团的实际指数影响（取自引擎的 index_change）。"""

    model_config = ConfigDict(extra="forbid")
    keys: list[str]
    label: str
    role: str
    count: int
    deltas: dict[str, int]


class NegotiationEvent(BaseModel):
    """已发生的一张突发事件卡。

    字段与前端 `EventCardView` 的入参一一对应；服务端保持 snake_case，
    由 `serverMap` 翻成界面模型。
    """

    model_config = ConfigDict(extra="forbid")
    id: str
    kind: str
    title: str
    text: str
    flavor: str = ""
    round: int
    impacts: list[EventImpact] = Field(default_factory=list)
    no_effect: bool = False


class StateProjection(BaseModel):
    model_config = ConfigDict(extra="forbid")
    session_id: str
    round: int
    phase: str
    my_offer: OfferView
    opponent_offer: OfferView
    open_issues: list[str]
    action_history: list[ActionHistoryItem]
    status: str
    mode: str
    clauses: list[ClauseDef]
    version: int
    # action_points 语义由 D 回签锁定：恒等于每回合预算（上限），不做递减。
    # 真实剩余手数走 action_points_left，旧字段一个都不改。
    action_points: int = Field(description="每回合预算（上限）")
    action_points_per_round: int = Field(description="我方每回合可出手数")
    action_points_left: int = Field(description="本回合我方剩余手数；一手即一回合，每次提交后回满")
    coach_advice: CoachAdvice | None = None
    available_cards: list[AvailableCard]
    pending_hint: PendingHint | None = None
    # 未评分给 null，不补 0：0 是“算出来很差”，null 是“本轮未评分”。
    speaker_score: SpeakerScore | None = None
    # 起手式选完场景后，谈判页要靠这块渲染标题/背景/轮数/双方席位。
    scenario: ScenarioMeta
    # 三项指数（interest / image / trust），按会话角色分组：{"cn": {...}, "us": {...}}。
    # 谈判页左右两栏都要用；这是双方公开态势，不是私牌。
    indices: dict[str, dict[str, int | float]]
    # 已发生的突发事件卡（按轮次）。开局为空数组，不是 null——前端直接遍历。
    events: list[NegotiationEvent] = Field(default_factory=list)
    # 12/09：viewer 自己的指数变化流水，由 public_events 的 index_change 反推。
    index_history: list[dict] = Field(default_factory=list)
    # 12/09 多边字段。默认 None / 不赋值：端点用 response_model_exclude_unset=True
    # 序列化，双边会话里这些键「未被 set」→ 不出现在 /state，21 字段契约不变。
    # 多边会话才在 project_engine_state 里显式赋值，此时才随响应下发。
    case_id: str | None = None
    actors: list[str] | None = None
    viewer: str | None = None
    seats: list[dict] | None = None
    signatures: dict | None = None
    votes: dict | None = None
    vote_rule: dict | None = None
    ending_id: str | None = None
    side_talks: list[dict] | None = None
    ai_mode: str | None = None


class ApiErrorCode(str, Enum):
    """行动提交/模型调用对外只出这六个码。"""

    INVALID_ACTION = "INVALID_ACTION"
    ROUND_LOCKED = "ROUND_LOCKED"
    VERSION_CONFLICT = "VERSION_CONFLICT"
    SESSION_BUSY = "SESSION_BUSY"
    MODEL_UNAVAILABLE = "MODEL_UNAVAILABLE"
    TIMEOUT = "TIMEOUT"


class ActionErrorResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")
    error: ApiErrorCode
    detail: str
    engine_error: str | None = None
    retry_after: int | None = None
    version: int | None = None
    current_state: StateProjection | None = None


class ErrorEnvelope(BaseModel):
    """六码之外的通用错误（会话不存在、参数校验、复盘未开放等）。"""

    model_config = ConfigDict(extra="forbid")
    error: str
    detail: str
    engine_error: str | None = None
    retry_after: int | None = None
    version: int | None = None
    fail_reason: str | None = None


@dataclass(frozen=True)
class RuntimeMetadata:
    messages: tuple
    offline_cursor: int
    action_seq: int
    action_meta: tuple = field(default_factory=tuple)


@dataclass
class SessionRecord:
    session_id: str
    scenario_id: str
    my_actor: str
    opponent_actor: str
    mode: str
    system_prompt: str
    initial_indexes: dict
    model_options: SimpleNamespace
    mutation_lock: threading.Lock
    state_lock: threading.Lock
    engine: RulesEngine
    runtime: RuntimeMetadata
    idempotency_ledger: dict = field(default_factory=dict)
    auto_status: AutoStatus = "paused"
    auto_terminal_type: str | None = None
    auto_last_error: AutoError | None = None
    # coach_advice 按 (version, 行动账本指纹) 缓存：同一 basis_version 下
    # GET /state 与提交响应共用同一份，generated_at 不随请求时间漂移。
    coach_cache: dict = field(default_factory=dict)
    coach_lock: threading.Lock = field(default_factory=threading.Lock)
    # 本回合我方已经出手的次数，逐手 +1、回合结束归零。
    # 只用于投影 action_points_left，不参与任何已签字段的语义。
    my_hands_in_round: int = 0
    # 按手快照（服务端存档，含 god_view engine_state）。最多 SNAPSHOT_LIMIT 条。
    snapshots: list = field(default_factory=list)
    # 12/08 增量预留：多边签署 / 投票 / 私聊与离线策略降级字段。
    # 只占位，不参与 /state 投影、不进持久化 schema，等 12/09 与 A/D 对齐后接线。
    # 双边旧字段 my_actor / opponent_actor 一字不动，仍按「两方签」兼容。
    case_id: str = ""
    actors: list = field(default_factory=list)
    viewer: str = ""
    seats: list = field(default_factory=list)
    signatures: dict = field(default_factory=dict)
    votes: dict = field(default_factory=dict)
    vote_rule: dict = field(
        default_factory=lambda: {
            "mode": "two_thirds",
            "threshold": None,
            "veto": [],
            "on_fail": "continue",
        }
    )
    ending_id: str | None = None
    side_talks: list = field(default_factory=list)
    ai_mode: str = "offline"


SESSIONS: dict[str, SessionRecord] = {}
SESSIONS_LOCK = threading.Lock()


def detect_mode() -> str:
    if os.environ.get("NEG_OFFLINE", "").strip() == "1":
        return "offline"
    if not os.environ.get("DEEPSEEK_API_KEY", "").strip():
        return "offline"
    return "online"


def get_session_store() -> session_store.SessionStore:
    configured = os.environ.get("NEG_SESSION_STORE_DIR", "").strip()
    root = Path(configured) if configured else BASE_DIR / "runtime" / "sessions"
    return session_store.SessionStore(root)


def internal_api_error() -> ApiError:
    if os.environ.get("NEG_DEBUG_500"):
        traceback.print_stack()
    return ApiError(500, "INTERNAL_ERROR", INTERNAL_ERROR_DETAIL)


def get_session(session_id: str) -> SessionRecord:
    with SESSIONS_LOCK:
        rec = SESSIONS.get(session_id)
    if rec is not None:
        return rec
    with SESSIONS_LOCK:
        rec = SESSIONS.get(session_id)
        if rec is not None:
            return rec
        try:
            document = get_session_store().read(session_id)
        except (session_store.SessionStoreNotFound, session_store.InvalidSessionId):
            raise ApiError(404, "SESSION_NOT_FOUND", "会话不存在或服务已重启，请重新开局。")
        except session_store.SessionStoreError:
            raise internal_api_error()
        rec = decode_session_document(document)
        if rec.session_id != session_id:
            raise internal_api_error()
        if (
            document.get("auto_status") == "running"
            and rec.auto_status == "paused"
            and rec.auto_last_error is not None
            and rec.auto_last_error.code == "AUTO_INTERRUPTED"
        ):
            try:
                persist_session(
                    rec,
                    rec.engine,
                    rec.runtime,
                    rec.idempotency_ledger,
                    "paused",
                    None,
                    rec.auto_last_error,
                )
            except Exception:
                raise internal_api_error()
        SESSIONS[session_id] = rec
        return rec


def make_action_id(seq: int) -> str:
    return f"a{seq:06d}"


def restore_engine_from_archive(scenario: dict, session_id: str, archive: dict) -> RulesEngine:
    try:
        if not isinstance(scenario, dict) or not isinstance(archive, dict):
            raise ValueError()
        original = copy.deepcopy(archive)
        restored = copy.deepcopy(original)
        # to_archive_dict() 会带 `_visibility="god_view"` 等存档标记键，
        # 不是 NegotiationState 字段，重建前必须剔除（标记会在重新导出时再生成）。
        state_fields = {f.name for f in dataclasses.fields(NegotiationState)}
        restored = {k: v for k, v in restored.items() if k in state_fields}
        restored["offers"] = [Offer(**offer) for offer in restored["offers"]]
        restored["agreement"] = Offer(**restored["agreement"]) if restored["agreement"] else None
        candidate = RulesEngine(copy.deepcopy(scenario), session_id)
        candidate.state = NegotiationState(**restored)
        if candidate.state.to_archive_dict() != original:
            raise ValueError()
        if candidate.state.session_id != session_id:
            raise ValueError()
        if candidate.state.scenario_id != scenario.get("scenario_id"):
            raise ValueError()
        if (
            isinstance(candidate.state.round, bool)
            or not isinstance(candidate.state.round, int)
            or candidate.state.round < 1
        ):
            raise ValueError()
        return candidate
    except Exception:
        raise ApiError(500, "INTERNAL_ERROR", "规则引擎快照恢复失败，本轮未推进。")


def restore_engine(engine: RulesEngine) -> RulesEngine:
    return restore_engine_from_archive(
        engine.scenario,
        engine.session_id,
        engine.state.to_archive_dict(),
    )


def build_session_snapshot(
    engine: RulesEngine,
    runtime: RuntimeMetadata,
    auto_status: AutoStatus,
) -> dict:
    """构造一条按手快照。engine_state 是 god_view 存档，只允许落服务端磁盘。"""
    try:
        return {
            "action_id": make_action_id(runtime.action_seq) if runtime.action_seq else None,
            "version": runtime.action_seq,
            "round": engine.state.round,
            "engine_state": engine.state.to_archive_dict(),
            "messages_len": len(runtime.messages),
            "action_seq": runtime.action_seq,
            "auto_status": auto_status,
        }
    except Exception:
        raise internal_api_error()


def merge_snapshot(snapshots: list, snapshot: dict) -> list:
    """同版本覆盖、新版本追加，只保留最近 SNAPSHOT_LIMIT 条。"""
    result = copy.deepcopy(snapshots)
    if result and result[-1]["version"] == snapshot["version"]:
        result[-1] = snapshot
    elif result and result[-1]["version"] > snapshot["version"]:
        # 不回退到更旧的状态（例如失败回滚前的预写），保留已有快照。
        return result
    else:
        result.append(snapshot)
    return result[-SNAPSHOT_LIMIT:]


def validate_snapshots(data: Any) -> list:
    if data is None:
        return []
    if not isinstance(data, list):
        raise ValueError()
    result = []
    for item in data:
        if not isinstance(item, dict) or set(item) != set(SNAPSHOT_FIELDS):
            raise ValueError()
        action_id = item["action_id"]
        if action_id is not None and (not isinstance(action_id, str) or not action_id):
            raise ValueError()
        version = item["version"]
        round_no = item["round"]
        messages_len = item["messages_len"]
        action_seq = item["action_seq"]
        for value in (version, round_no, messages_len, action_seq):
            if isinstance(value, bool) or not isinstance(value, int) or value < 0:
                raise ValueError()
        if round_no < 1:
            raise ValueError()
        if not isinstance(item["engine_state"], dict):
            raise ValueError()
        if item["auto_status"] not in ("running", "paused", "done", "error"):
            raise ValueError()
        result.append({
            "action_id": action_id,
            "version": version,
            "round": round_no,
            "engine_state": copy.deepcopy(item["engine_state"]),
            "messages_len": messages_len,
            "action_seq": action_seq,
            "auto_status": item["auto_status"],
        })
    return result[-SNAPSHOT_LIMIT:]


def engine_record_facts(engine: RulesEngine) -> tuple[str, str | None, bool]:
    state = engine.state
    if state.status == "active" and state.phase != "ended" and state.terminal is None:
        return "active", None, True
    if state.status == "ended" and state.phase == "ended" and isinstance(state.terminal, dict):
        terminal_type = state.terminal.get("type")
        if isinstance(terminal_type, str) and terminal_type in TERMINAL_TYPES:
            return "ended", terminal_type, True
    return "invalid", None, False


def auto_error_dict(error: AutoError | dict | None) -> dict | None:
    if error is None:
        return None
    if isinstance(error, AutoError):
        code, detail = error.code, error.detail
    elif isinstance(error, dict) and set(error) == {"code", "detail"}:
        code, detail = error.get("code"), error.get("detail")
    else:
        raise ValueError()
    if not isinstance(code, str) or re.fullmatch(r"[A-Z][A-Z0-9_]*", code) is None:
        raise ValueError()
    if not isinstance(detail, str) or not detail.strip():
        raise ValueError()
    return {"code": code, "detail": detail}


def invalid_auto_error() -> AutoError:
    return AutoError("AUTO_RECORD_INVALID", AUTO_RECORD_INVALID_DETAIL)


def normalize_auto_fields(document: dict, engine: RulesEngine) -> tuple[AutoStatus, str | None, AutoError | None]:
    fact_status, fact_terminal, facts_valid = engine_record_facts(engine)
    if not facts_valid:
        return "error", None, invalid_auto_error()
    if not any(key in document for key in AUTO_FIELDS):
        if fact_status == "ended":
            return "done", fact_terminal, None
        return "paused", None, None
    try:
        status = document["auto_status"]
        terminal_type = document["auto_terminal_type"]
        error_data = auto_error_dict(document["auto_last_error"])
        error = AutoError(**error_data) if error_data is not None else None
        if status not in ("running", "paused", "done", "error"):
            raise ValueError()
        if terminal_type is not None and (
            not isinstance(terminal_type, str) or terminal_type not in TERMINAL_TYPES
        ):
            raise ValueError()
    except (KeyError, TypeError, ValueError):
        return "error", fact_terminal, invalid_auto_error()
    if status == "error":
        if error is None:
            return "error", fact_terminal, invalid_auto_error()
        if fact_status == "active" and terminal_type is None:
            return "error", None, error
        if fact_status == "ended" and terminal_type in (None, fact_terminal):
            return "error", fact_terminal, error
        return "error", fact_terminal, invalid_auto_error()
    if fact_status == "ended":
        if status == "done" and terminal_type == fact_terminal and error is None:
            return "done", fact_terminal, None
        return "error", fact_terminal, invalid_auto_error()
    if status == "paused" and terminal_type is None:
        return "paused", None, error
    if status == "running" and terminal_type is None and error is None:
        return "paused", None, AutoError("AUTO_INTERRUPTED", AUTO_INTERRUPTED_DETAIL)
    return "error", None, invalid_auto_error()


def validate_auto_combination(
    engine: RulesEngine,
    status: str,
    terminal_type: str | None,
    error: AutoError | dict | None,
) -> dict | None:
    error_data = auto_error_dict(error)
    fact_status, fact_terminal, facts_valid = engine_record_facts(engine)
    if not facts_valid:
        raise ValueError()
    if status == "done":
        valid = fact_status == "ended" and terminal_type == fact_terminal and error_data is None
    elif status == "paused":
        valid = fact_status == "active" and terminal_type is None
    elif status == "running":
        valid = fact_status == "active" and terminal_type is None and error_data is None
    elif status == "error":
        valid = error_data is not None and (
            (fact_status == "active" and terminal_type is None)
            or (fact_status == "ended" and terminal_type == fact_terminal)
        )
    else:
        valid = False
    if not valid:
        raise ValueError()
    return error_data


def validate_idempotency_ledger(ledger: dict, session_id: str, mode: str) -> dict:
    if not isinstance(ledger, dict):
        raise ValueError()
    validated = {}
    for client_action_id, state in ledger.items():
        if not isinstance(client_action_id, str) or not client_action_id:
            raise ValueError()
        if not isinstance(state, dict):
            raise ValueError()
        # 双边投影是 21 键；多边投影再多 10 键。两种键集都合法，其余一律拒绝。
        allowed_key_sets = (
            set(PUBLIC_STATE_KEYS),
            set(PUBLIC_STATE_KEYS) | set(MULTILATERAL_STATE_KEYS),
        )
        if set(state) not in allowed_key_sets:
            raise ValueError()
        if state.get("session_id") != session_id or state.get("mode") != mode:
            raise ValueError()
        validated[client_action_id] = copy.deepcopy(state)
    return validated


def drop_legacy_ledger_entries(ledger: Any) -> dict:
    """丢掉 9 字段时代的缓存投影。

    11/17 投影扩到 14 字段后，旧缓存既不能按新契约回放，也不该悄悄补字段
    （那会让幂等响应与首次响应不一致）。旧意图号是前端已废弃的 `act-` 前缀。
    """
    if not isinstance(ledger, dict):
        return ledger
    return {
        key: value
        for key, value in ledger.items()
        if isinstance(value, dict) and set(value) == set(PUBLIC_STATE_KEYS)
    }


def encode_coach_cache(rec: SessionRecord, engine: RulesEngine, runtime: RuntimeMetadata) -> dict:
    """落盘当前版本的教练建议，保证服务重启后同版本仍逐字节一致。"""
    state = project_engine_state(rec, engine, runtime)
    return {
        "version": state["version"],
        "fingerprint": [item.get("action_id") for item in state["action_history"]],
        "advice": copy.deepcopy(state["coach_advice"]),
    }


def decode_coach_cache(data: Any) -> tuple[int, tuple, dict] | None:
    if data is None:
        return None
    if not isinstance(data, dict) or set(data) != {"version", "fingerprint", "advice"}:
        raise ValueError()
    version = data["version"]
    fingerprint = data["fingerprint"]
    if isinstance(version, bool) or not isinstance(version, int) or version < 0:
        raise ValueError()
    if not isinstance(fingerprint, list) or any(not isinstance(item, str) for item in fingerprint):
        raise ValueError()
    advice = data["advice"]
    CoachAdvice.model_validate(advice)
    if advice.get("basis_version") != version:
        raise ValueError()
    return version, tuple(fingerprint), copy.deepcopy(advice)


def encode_session_document(
    rec: SessionRecord,
    engine: RulesEngine,
    runtime: RuntimeMetadata,
    idempotency_ledger: dict,
    auto_status: AutoStatus,
    auto_terminal_type: str | None,
    auto_last_error: AutoError | dict | None,
    my_hands_in_round: int | None = None,
    snapshots: list | None = None,
) -> dict:
    try:
        error_data = validate_auto_combination(
            engine,
            auto_status,
            auto_terminal_type,
            auto_last_error,
        )
        ledger = validate_idempotency_ledger(idempotency_ledger, rec.session_id, rec.mode)
        hands = rec.my_hands_in_round if my_hands_in_round is None else my_hands_in_round
        if isinstance(hands, bool) or not isinstance(hands, int) or hands < 0:
            raise ValueError()
        snapshot_data = validate_snapshots(
            rec.snapshots if snapshots is None else snapshots
        )
        return {
            "schema_version": 1,
            "session_id": rec.session_id,
            "scenario_id": rec.scenario_id,
            "my_actor": rec.my_actor,
            "opponent_actor": rec.opponent_actor,
            "mode": rec.mode,
            "system_prompt": rec.system_prompt,
            "initial_indexes": copy.deepcopy(rec.initial_indexes),
            "model_options": {
                "no_json_mode": rec.model_options.no_json_mode,
                "temperature": rec.model_options.temperature,
            },
            "scenario": copy.deepcopy(engine.scenario),
            "engine_state": engine.state.to_archive_dict(),
            "snapshots": snapshot_data,
            "runtime": {
                "messages": copy.deepcopy(list(runtime.messages)),
                "offline_cursor": runtime.offline_cursor,
                "action_seq": runtime.action_seq,
                "action_meta": [
                    [action_id, origin, list(warnings)]
                    for action_id, origin, warnings in runtime.action_meta
                ],
            },
            "idempotency_ledger": ledger,
            "my_hands_in_round": hands,
            "coach_cache": encode_coach_cache(rec, engine, runtime),
            "auto_status": auto_status,
            "auto_terminal_type": auto_terminal_type,
            "auto_last_error": error_data,
            # 12/09 多边运行时字段：签名/投票以引擎态为准；flags 含 vote_failed。
            "case_id": rec.case_id,
            "actors": copy.deepcopy(list(rec.actors or [])),
            "viewer": rec.viewer,
            "seats": copy.deepcopy(list(rec.seats or [])),
            "vote_rule": copy.deepcopy(dict(rec.vote_rule or {})),
            "signatures": copy.deepcopy(dict(getattr(engine.state, "signatures", {}) or {})),
            "votes": copy.deepcopy(dict(getattr(engine.state, "votes", {}) or {})),
            "flags": list(getattr(engine.state, "flags", []) or []),
            "ending_id": rec.ending_id,
            "side_talks": copy.deepcopy(list(rec.side_talks or [])),
            "ai_mode": rec.ai_mode or rec.mode,
        }
    except (AttributeError, KeyError, TypeError, ValueError):
        if os.environ.get("NEG_DEBUG_500"):
            traceback.print_exc()
        raise internal_api_error()


def decode_session_document(document: dict) -> SessionRecord:
    required = {
        "session_id",
        "scenario_id",
        "my_actor",
        "opponent_actor",
        "mode",
        "system_prompt",
        "initial_indexes",
        "model_options",
        "scenario",
        "engine_state",
        "runtime",
        "idempotency_ledger",
    }
    try:
        if not isinstance(document, dict) or not required.issubset(document):
            raise ValueError()
        if set(document) - required - set(AUTO_FIELDS) - {
            "schema_version", "coach_cache", "my_hands_in_round", "snapshots",
            "case_id", "actors", "viewer", "seats", "vote_rule", "signatures",
            "votes", "flags", "ending_id", "side_talks", "ai_mode",
        }:
            raise ValueError()
        if "schema_version" in document and (
            isinstance(document["schema_version"], bool) or document["schema_version"] != 1
        ):
            raise ValueError()
        session_id = document["session_id"]
        scenario_id = document["scenario_id"]
        my_actor = document["my_actor"]
        opponent_actor = document["opponent_actor"]
        mode = document["mode"]
        system_prompt = document["system_prompt"]
        if not all(isinstance(value, str) and value for value in (
            session_id, scenario_id, my_actor, opponent_actor
        )):
            raise ValueError()
        if my_actor == opponent_actor or mode not in ("offline", "online"):
            raise ValueError()
        if not isinstance(system_prompt, str):
            raise ValueError()
        initial_indexes = document["initial_indexes"]
        if not isinstance(initial_indexes, dict) or set(initial_indexes) != set(neg.INDEX_KEYS):
            raise ValueError()
        if any(isinstance(value, bool) or not isinstance(value, int) for value in initial_indexes.values()):
            raise ValueError()
        options = document["model_options"]
        if not isinstance(options, dict) or set(options) != {"no_json_mode", "temperature"}:
            raise ValueError()
        if not isinstance(options["no_json_mode"], bool):
            raise ValueError()
        temperature = options["temperature"]
        if isinstance(temperature, bool) or not isinstance(temperature, (int, float)):
            raise ValueError()
        if not math.isfinite(float(temperature)):
            raise ValueError()
        scenario = document["scenario"]
        if not isinstance(scenario, dict) or scenario.get("scenario_id") != scenario_id:
            raise ValueError()
        parties = scenario.get("parties")
        if not isinstance(parties, list):
            raise ValueError()
        party_ids = {party.get("id") for party in parties if isinstance(party, dict)}
        if my_actor not in party_ids or opponent_actor not in party_ids:
            raise ValueError()
        runtime_data = document["runtime"]
        if not isinstance(runtime_data, dict) or set(runtime_data) != {
            "messages", "offline_cursor", "action_seq", "action_meta"
        }:
            raise ValueError()
        messages = runtime_data["messages"]
        if not isinstance(messages, list):
            raise ValueError()
        for message in messages:
            if not isinstance(message, dict) or set(message) != {"role", "content"}:
                raise ValueError()
            if message["role"] not in ("system", "user", "assistant"):
                raise ValueError()
            if not isinstance(message["content"], str):
                raise ValueError()
        offline_cursor = runtime_data["offline_cursor"]
        action_seq = runtime_data["action_seq"]
        for value in (offline_cursor, action_seq):
            if isinstance(value, bool) or not isinstance(value, int) or value < 0:
                raise ValueError()
        action_meta = []
        for item in runtime_data["action_meta"]:
            if not isinstance(item, list) or len(item) != 3:
                raise ValueError()
            action_id, origin, warnings = item
            if not all(isinstance(value, str) and value for value in (action_id, origin)):
                raise ValueError()
            if not isinstance(warnings, list) or any(not isinstance(value, str) for value in warnings):
                raise ValueError()
            action_meta.append((action_id, origin, tuple(warnings)))
        runtime = RuntimeMetadata(
            messages=tuple(copy.deepcopy(messages)),
            offline_cursor=offline_cursor,
            action_seq=action_seq,
            action_meta=tuple(action_meta),
        )
        scenario = apply_overrides(scenario)
        engine = restore_engine_from_archive(scenario, session_id, document["engine_state"])
        if engine.state.scenario_id != scenario_id:
            raise ValueError()
        ledger = validate_idempotency_ledger(
            drop_legacy_ledger_entries(document["idempotency_ledger"]),
            session_id,
            mode,
        )
        # 旧会话记录没有 my_hands_in_round：按 0 处理，等同于旧口径
        # （每回合最多一次 /action），升级后继续可用。
        my_hands_in_round = document.get("my_hands_in_round", 0)
        if (
            isinstance(my_hands_in_round, bool)
            or not isinstance(my_hands_in_round, int)
            or my_hands_in_round < 0
        ):
            raise ValueError()
        rec = SessionRecord(
            session_id=session_id,
            scenario_id=scenario_id,
            my_actor=my_actor,
            opponent_actor=opponent_actor,
            mode=mode,
            system_prompt=system_prompt,
            initial_indexes=copy.deepcopy(initial_indexes),
            model_options=SimpleNamespace(
                no_json_mode=options["no_json_mode"],
                temperature=float(temperature),
            ),
            mutation_lock=threading.Lock(),
            state_lock=threading.Lock(),
            engine=engine,
            runtime=runtime,
            idempotency_ledger=ledger,
            my_hands_in_round=my_hands_in_round,
            snapshots=validate_snapshots(document.get("snapshots")),
        )
        # 12/09：多边字段优先从 document 恢复；旧记录缺省回落双边视图。
        rec.case_id = document.get("case_id") or rec.scenario_id
        rec.actors = list(document.get("actors") or [rec.my_actor, rec.opponent_actor])
        rec.viewer = document.get("viewer") or rec.my_actor
        rec.seats = copy.deepcopy(list(document.get("seats") or []))
        stored_rule = document.get("vote_rule")
        if isinstance(stored_rule, dict) and stored_rule:
            rec.vote_rule = copy.deepcopy(stored_rule)
        rec.signatures = copy.deepcopy(dict(document.get("signatures") or {}))
        rec.votes = copy.deepcopy(dict(document.get("votes") or {}))
        rec.ending_id = document.get("ending_id")
        rec.side_talks = copy.deepcopy(list(document.get("side_talks") or []))
        rec.ai_mode = document.get("ai_mode") or rec.mode
        # 把签名/投票/flag 回填引擎运行时态，供结局求值与投影读取。
        rec.engine.state.signatures = dict(rec.signatures)
        rec.engine.state.votes = dict(rec.votes)
        rec.engine.state.flags = list(document.get("flags") or [])
        coach_cache = decode_coach_cache(document.get("coach_cache"))
        if coach_cache is not None:
            coach_version, coach_fingerprint, coach_advice = coach_cache
            rec.coach_cache[coach_version] = (coach_fingerprint, coach_advice)
        status, terminal_type, error = normalize_auto_fields(document, engine)
        rec.auto_status = status
        rec.auto_terminal_type = terminal_type
        rec.auto_last_error = error
        return rec
    except ApiError:
        raise
    except (AttributeError, KeyError, TypeError, ValueError):
        raise ApiError(500, "INTERNAL_ERROR", SESSION_RECORD_ERROR_DETAIL)


def persist_session(
    rec: SessionRecord,
    engine: RulesEngine,
    runtime: RuntimeMetadata,
    idempotency_ledger: dict,
    auto_status: AutoStatus,
    auto_terminal_type: str | None,
    auto_last_error: AutoError | dict | None,
    my_hands_in_round: int | None = None,
) -> dict:
    snapshot = build_session_snapshot(engine, runtime, auto_status)
    merged = merge_snapshot(rec.snapshots, snapshot)
    document = encode_session_document(
        rec,
        engine,
        runtime,
        idempotency_ledger,
        auto_status,
        auto_terminal_type,
        auto_last_error,
        my_hands_in_round,
        snapshots=merged,
    )
    get_session_store().write(document)
    with rec.state_lock:
        rec.snapshots = merged
    return document


def project_auto_status(rec: SessionRecord) -> AutoStatusResponse:
    with rec.state_lock:
        fact_status, fact_terminal, facts_valid = engine_record_facts(rec.engine)
        status = rec.auto_status
        terminal_type = rec.auto_terminal_type
        error = rec.auto_last_error
        if not facts_valid:
            status, terminal_type, error = "error", None, invalid_auto_error()
        elif fact_status == "ended" and status != "error":
            if status == "done" and terminal_type == fact_terminal and error is None:
                terminal_type = fact_terminal
            else:
                status, terminal_type, error = "error", fact_terminal, invalid_auto_error()
        elif fact_status == "active" and status != "error":
            if status == "done" or terminal_type is not None:
                status, terminal_type, error = "error", None, invalid_auto_error()
            elif status == "running" and error is not None:
                status, terminal_type, error = "error", None, invalid_auto_error()
        error_data = auto_error_dict(error)
        return AutoStatusResponse(
            session_id=rec.session_id,
            status=status,
            current_round=rec.engine.state.round,
            terminal_type=terminal_type,
            last_error=AutoErrorResponse(**error_data) if error_data is not None else None,
        )


def latest_offer(public: dict, actor: str) -> dict:
    offers = [offer for offer in public["offers"] if offer.get("actor") == actor]
    if not offers:
        return {"version": 0, "offers": {}}
    latest = max(offers, key=lambda offer: offer["version"])
    return {"version": latest["version"], "offers": copy.deepcopy(latest["clauses"])}


def action_event_count(public_events: Any) -> int:
    """已提交行动数（我方 + 对手）：顶层 version 与 base_version 的唯一口径。"""
    if not isinstance(public_events, list):
        return 0
    return sum(
        1 for event in public_events
        if isinstance(event, dict) and event.get("type") == "action"
    )


def _is_number(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _clean_number(value: Any) -> int | float:
    """整数值的 float 归一成 int，避免投影里出现 800.0 这种噪声。"""
    if isinstance(value, float) and value.is_integer():
        return int(value)
    return value


DEFAULT_ACTION_POINTS_PER_ROUND = 4


def scenario_budget(scenario: dict) -> int:
    """action_points_per_round = **我方**每回合可出手数。

    口径（11/19 定死）：
    - 默认 4；子议题 >= 4 的场景 5。该值由场景覆盖层
      （scenario_overrides.apply_overrides）按条款数写入场景，
      这里只做兜底与校验，不再从引擎的共享计数反推。
    - 一次 /action = 我方一手 + 对手一手；本项目里"手"只数我方行动。
    - action_points 对外恒等于本函数返回值（D 回签：只显示上限、不递减），
      真实剩余手数由 action_points_left 表达。
    """
    raw = scenario.get("action_points_per_round", DEFAULT_ACTION_POINTS_PER_ROUND)
    if isinstance(raw, bool) or not isinstance(raw, int) or raw < 0:
        return DEFAULT_ACTION_POINTS_PER_ROUND
    return raw


def project_clause_defs(scenario: dict, my_offers: dict) -> list[dict]:
    """把我方场景条款投影成前端 defs。

    数量跟随场景（ai_governance 3 条、芯片场景 4 条），不硬凑 5 条。
    initial 取我方最新报价里该条款的取值；还没报价时回落到场景初始值。
    """
    defs: list[dict] = []
    for clause in scenario.get("clauses") or []:
        if not isinstance(clause, dict):
            continue
        name = clause.get("name")
        if not isinstance(name, str) or not name:
            continue
        entry = my_offers.get(name) if isinstance(my_offers, dict) else None
        offered = entry.get("option") if isinstance(entry, dict) else None
        unit = clause.get("unit") if isinstance(clause.get("unit"), str) else ""
        if clause.get("type") == "numeric":
            range_value = clause.get("range")
            low, high = 0, 0
            if isinstance(range_value, (list, tuple)) and len(range_value) == 2:
                low, high = range_value
            step = clause.get("step")
            if isinstance(step, bool) or not _is_number(step) or step <= 0:
                step = 1
            initial = offered if _is_number(offered) else clause.get("initial")
            if not _is_number(initial):
                initial = low
            defs.append({
                "name": name,
                "type": "numeric",
                "unit": unit,
                "range": {
                    "min": _clean_number(low),
                    "max": _clean_number(high),
                    "step": _clean_number(step),
                },
                "options": None,
                "option_labels": None,
                "initial": _clean_number(initial),
            })
            continue
        options = [
            option.get("id")
            for option in clause.get("options") or []
            if isinstance(option, dict) and isinstance(option.get("id"), str)
        ]
        labels = {
            option.get("id"): option["label"]
            for option in clause.get("options") or []
            if isinstance(option, dict)
            and isinstance(option.get("id"), str)
            and isinstance(option.get("label"), str)
            and option["label"].strip()
            and option["label"] != option.get("id")
        }
        initial = offered if isinstance(offered, str) and offered in options else clause.get("initial")
        if initial not in options:
            initial = options[0] if options else None
        defs.append({
            "name": name,
            "type": "enum",
            "unit": unit,
            "range": None,
            "options": options,
            "option_labels": labels or None,
            "initial": initial,
        })
    return defs


# ---------------------------------------------------------------------------
# speaker_score：D 11/17 选定方案 (b)，A 侧按规则启发式，source 固定 "rule"。
#
# 只读 action_history / public_state / 场景公开定义，不碰引擎状态、不算第二套
# 总分；前端只做展示与 S/A/B/C/D 映射。开关只有一处：
#   SPEAKER_SCORE_MODE = "rule"        规则启发式（当前默认）
#   SPEAKER_SCORE_MODE = "passthrough" D 改口选 (a)：服务端不造数，整块 null
#   SPEAKER_SCORE_MODE = "off"         选 (c)：本轮不上，整块 null
# 三种策略挂在同一张表里，主路径不做 if/elif 分支。
# ---------------------------------------------------------------------------
SPEAKER_SCORE_MODE = os.environ.get("SPEAKER_SCORE_MODE", "rule").strip().lower()
SPEAKER_SCORE_WEIGHTS = {
    "position_clarity": 0.25,
    "diplomatic_tact": 0.20,
    "emotional_control": 0.20,
    "substance_quality": 0.35,
}
SPEAKER_WARNING_IGNORES = frozenset({"缺少 mood", "缺少 round_summary"})
_MISSING = object()


def action_history_view(public: dict, runtime: RuntimeMetadata) -> list[dict]:
    """公开行动账本：与 project_engine_state 使用同一套 origin/warnings 口径。"""
    action_meta = {action_id: (origin, warnings) for action_id, origin, warnings in runtime.action_meta}
    history = []
    for event in public["public_events"]:
        if event.get("type") != "action":
            continue
        record = copy.deepcopy(event)
        default_origin = "human" if record.get("actor") == MY_ACTOR else "opponent_ai"
        origin, warnings = action_meta.get(record.get("action_id"), (default_origin, ()))
        record["origin"] = origin
        record["warnings"] = list(warnings)
        history.append(record)
    return history


def _score_int(value: float) -> int:
    return max(0, min(100, int(round(value))))


def _clause_defs(scenario: dict) -> dict[str, dict]:
    return {
        clause["name"]: clause
        for clause in scenario.get("clauses") or []
        if isinstance(clause, dict) and isinstance(clause.get("name"), str)
    }


def _option_of(entry: Any) -> Any:
    return entry.get("option") if isinstance(entry, dict) else entry


def _numeric_option(value: Any) -> float | None:
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return float(value)
    if isinstance(value, str):
        text = value.strip()
        if re.fullmatch(r"-?\d+(?:\.\d+)?", text):
            return float(text)
    return None


def _is_concession(clause: dict | None, previous: Any, current: Any, opponent: Any) -> bool:
    """让步 = 朝对方最新立场移动；没有对方锚点时，任何改动都按试探性让步计。"""
    if opponent is _MISSING or opponent is None:
        return True
    if previous == opponent:
        return current != opponent
    if current == opponent:
        return True
    if clause is not None and clause.get("type") == "numeric":
        before = _numeric_option(previous)
        after = _numeric_option(current)
        target = _numeric_option(opponent)
        if before is not None and after is not None and target is not None:
            return abs(after - target) < abs(before - target)
    return False


def _open_issues_before_accept(my_plan: dict, opponent_plan: dict, scenario: dict) -> list[str]:
    """复刻引擎口径：双方都未表态，或双方表态但取值冲突，才算未决。"""
    issues = []
    for clause in scenario.get("clauses") or []:
        name = clause.get("name")
        if not isinstance(name, str):
            continue
        mine = my_plan.get(name, _MISSING)
        theirs = opponent_plan.get(name, _MISSING)
        if mine is _MISSING and theirs is _MISSING:
            issues.append(name)
        elif mine is not _MISSING and theirs is not _MISSING and mine != theirs:
            issues.append(name)
    return issues


def _speaker_metrics(history: list[dict], public: dict, scenario: dict, me: str) -> dict:
    clauses = _clause_defs(scenario)
    my_plan: dict = {}
    opponent_plan: dict = {}
    metrics = {
        "my_actions": 0,
        "my_offers": 0,
        "my_inquiries": 0,
        "inquiry_yield": 0,
        "condition_actions": 0,
        "reciprocated_concessions": 0,
        "final_offer": False,
        "accept_no_open_issues": None,
        "walks": 0,
        "redline_hits": 0,
        "soft_redline_hits": 0,
        "meaningful_warnings": 0,
        "empty_messages": 0,
        "message_actions": 0,
    }
    statement_indexes = []

    for index, event in enumerate(history):
        actor = event.get("actor")
        action_type = event.get("action_type")
        patch = event.get("offer_patch") or {}
        if not isinstance(patch, dict):
            patch = {}

        if actor != me:
            if action_type in OFFER_ACTIONS:
                for name, entry in patch.items():
                    opponent_plan[name] = _option_of(entry)
            continue

        metrics["my_actions"] += 1
        message = event.get("public_message")
        if isinstance(message, str) and message.strip():
            metrics["message_actions"] += 1
        else:
            metrics["empty_messages"] += 1
        for warning in event.get("warnings") or []:
            if str(warning) not in SPEAKER_WARNING_IGNORES:
                metrics["meaningful_warnings"] += 1

        if action_type == "statement":
            metrics["my_inquiries"] += 1
            statement_indexes.append(index)
        elif action_type == "walk_away":
            metrics["walks"] += 1
        elif action_type == "accept":
            issues = _open_issues_before_accept(my_plan, opponent_plan, scenario)
            metrics["accept_no_open_issues"] = len(issues) == 0

        if action_type not in OFFER_ACTIONS:
            continue

        metrics["my_offers"] += 1
        if action_type == "final_offer":
            metrics["final_offer"] = True
        conditions = event.get("conditions") or []
        if conditions:
            metrics["condition_actions"] += 1

        changed = 0
        concessions = 0
        for name, entry in patch.items():
            value = _option_of(entry)
            previous = my_plan.get(name, _MISSING)
            clause = clauses.get(name)
            if clause is not None:
                if is_redline_violation(clause, value, me):
                    metrics["redline_hits"] += 1
                elif is_soft_redline_violation(clause, value, me):
                    metrics["soft_redline_hits"] += 1
            if previous is not _MISSING and value != previous:
                changed += 1
                if _is_concession(clause, previous, value, opponent_plan.get(name, _MISSING)):
                    concessions += 1
            my_plan[name] = value

        if changed and (conditions or action_type == "conditional_exchange"):
            metrics["reciprocated_concessions"] += 1

    for index in statement_indexes:
        if index + 1 >= len(history):
            continue
        following = history[index + 1]
        if (
            following.get("actor") != me
            and following.get("action_type") in OFFER_ACTIONS
        ):
            metrics["inquiry_yield"] += 1

    metrics["open_issues_now"] = len(public.get("open_issues") or [])
    return metrics


def _speaker_feedback(metrics: dict, terminal_type: str | None) -> str:
    if metrics["redline_hits"] or metrics["soft_redline_hits"]:
        return "红线附近动作偏多，先稳住立场，再用条件交换换取空间。"
    if metrics["walks"]:
        return "过早退出让可谈议题流失，下次先试探对方可接受的条件。"
    if terminal_type == "FULL_AGREEMENT":
        return "达成完整协议，报价清楚、对价也换到了，继续保持节奏。"
    if terminal_type == "PARTIAL_AGREEMENT":
        return "拿到部分协议，未决议题还差一轮收口，下次先清空待议项。"
    if terminal_type in ("DEADLOCK", "WITHDRAWAL", "ROUNDS_EXHAUSTED"):
        return "本轮未能收口，探询偏少；下一步先问清优先项再报价。"
    if not metrics["my_inquiries"]:
        return "报价清楚但探询偏少，先问清对方优先项再让步更有空间。"
    if metrics["my_offers"] > 1 and not metrics["reciprocated_concessions"]:
        return "让步没有换到明确对价，下次把条件写进交换里。"
    return "立场表达清楚，节奏稳；下一步把关键条件写实，推动对方回应。"


def _rule_speaker_score(rec: SessionRecord, engine: RulesEngine, public: dict, history: list[dict]) -> dict | None:
    metrics = _speaker_metrics(history, public, engine.scenario, rec.my_actor)
    if metrics["my_actions"] == 0:
        return None

    terminal_type = None
    coverage = 0.0
    terminal_round = int(public.get("round") or 1)
    if engine.state.status == "ended":
        evaluation = engine.evaluate(rec.my_actor)
        terminal_type = evaluation.get("terminal_type")
        quality = evaluation.get("agreement_quality") or {}
        coverage = quality.get("coverage") or 0.0
        terminal = engine.state.terminal or {}
        terminal_round = int(terminal.get("round") or terminal_round)

    max_rounds = max(1, int(engine.scenario.get("max_rounds") or 12))
    efficiency = 0
    if engine.state.status == "ended":
        efficiency = int(round(12 * max(0.0, 1 - (terminal_round - 1) / max_rounds)))

    position = 50
    position += min(24, 6 * metrics["my_offers"])
    position += 8 if metrics["final_offer"] else 0
    position += 5 if metrics["my_offers"] and metrics["condition_actions"] else 0
    position += 4 if metrics["message_actions"] and not metrics["empty_messages"] else 0
    position += efficiency // 2

    diplomatic = 50
    diplomatic += min(18, 6 * metrics["my_inquiries"])
    diplomatic += min(12, 4 * metrics["condition_actions"])
    diplomatic += 6 if metrics["reciprocated_concessions"] else 0
    diplomatic += 4 if metrics["inquiry_yield"] else 0
    diplomatic += 4 if not metrics["walks"] else -10
    diplomatic -= min(12, 4 * metrics["meaningful_warnings"])
    diplomatic -= min(9, 3 * metrics["soft_redline_hits"])
    diplomatic += efficiency // 4

    emotional = 72
    emotional -= 18 * metrics["redline_hits"]
    emotional -= 8 * metrics["walks"]
    emotional -= min(15, 5 * metrics["meaningful_warnings"])
    emotional -= min(9, 3 * metrics["soft_redline_hits"])
    emotional += 6 if not metrics["redline_hits"] and not metrics["walks"] else 0
    emotional += 6 if metrics["message_actions"] and not metrics["empty_messages"] else 0
    emotional += 4 if metrics["accept_no_open_issues"] else 0
    emotional += efficiency // 3

    substance = 44
    if terminal_type == "FULL_AGREEMENT":
        substance += 18
    elif terminal_type == "PARTIAL_AGREEMENT":
        substance += 10
    substance += int(round(16 * float(coverage)))
    substance += 7 if metrics["accept_no_open_issues"] else 0
    substance += min(10, 5 * metrics["reciprocated_concessions"])
    substance += efficiency
    if terminal_type is not None:
        substance -= 4 * metrics["open_issues_now"]
    if terminal_type in ("DEADLOCK", "WITHDRAWAL", "ROUNDS_EXHAUSTED"):
        substance -= 8
    if metrics["walks"]:
        substance -= 6

    scores = {
        "position_clarity": _score_int(position),
        "diplomatic_tact": _score_int(diplomatic),
        "emotional_control": _score_int(emotional),
        "substance_quality": _score_int(substance),
    }
    total = sum(scores[key] * weight for key, weight in SPEAKER_SCORE_WEIGHTS.items())
    return {
        "total": _score_int(total),
        **scores,
        "feedback": _speaker_feedback(metrics, terminal_type),
        "source": "rule",
    }


def _passthrough_speaker_score(rec: SessionRecord, engine: RulesEngine, public: dict, history: list[dict]) -> None:
    """D 选 (a)：分数由 D 端算，服务端不伪造，默认给 null。"""
    return None


def _off_speaker_score(rec: SessionRecord, engine: RulesEngine, public: dict, history: list[dict]) -> None:
    """D 选 (c)：本轮不上评分，恒为 null。"""
    return None


SPEAKER_SCORE_STRATEGIES = {
    "rule": _rule_speaker_score,
    "passthrough": _passthrough_speaker_score,
    "off": _off_speaker_score,
}


def speaker_score_for(
    rec: SessionRecord,
    engine: RulesEngine,
    public: dict | None = None,
    history: list[dict] | None = None,
) -> dict | None:
    strategy = SPEAKER_SCORE_STRATEGIES.get(SPEAKER_SCORE_MODE)
    if strategy is None:
        return None
    if public is None:
        public = engine.public_state(rec.my_actor)
    if history is None:
        history = action_history_view(public, rec.runtime)
    return strategy(rec, engine, public, history)


def apply_learning_performance(rec: SessionRecord, engine: RulesEngine, evaluation: dict) -> dict:
    """引擎的 learning_performance 恒为 None；在 A 侧就地覆盖，不改引擎。"""
    if isinstance(evaluation, dict) and evaluation.get("learning_performance") is None:
        evaluation["learning_performance"] = copy.deepcopy(speaker_score_for(rec, engine))
    return evaluation


def _coach_now() -> str:
    return datetime.now().astimezone().isoformat(timespec="seconds")


def _coach_normalize(text: str) -> str:
    return re.sub(r"\s+", "", text).lower()


def coach_text_ok(title: str, text: str) -> bool:
    """title + text 归一化后不得命中禁用词。"""
    blob = _coach_normalize(f"{title}{text}")
    return not any(_coach_normalize(word) in blob for word in FORBIDDEN_COACH_WORDS)


def _coach_clamp(text: str, limit: int) -> str:
    return text if len(text) <= limit else text[: limit - 1] + "…"


def coach_evidence_ok(
    evidence: dict,
    history_ids: set,
    basis_round: int,
    clause_names: set,
) -> bool:
    """§1.3 证据断言：round 在 1..basis_round、action_id 可查、clause 同名。"""
    if not isinstance(evidence, dict):
        return False
    if evidence.get("kind") not in ("action", "offer", "event"):
        return False
    round_no = evidence.get("round")
    if isinstance(round_no, bool) or not isinstance(round_no, int):
        return False
    if not 1 <= round_no <= basis_round:
        return False
    clause = evidence.get("clause")
    if clause is not None and clause not in clause_names:
        return False
    label = evidence.get("label")
    if not isinstance(label, str) or not label.strip() or len(label) > 20:
        return False
    if evidence.get("kind") == "action" and evidence.get("action_id") not in history_ids:
        return False
    return True


def build_coach_advice(
    version: int,
    round_no: int,
    clauses: list[dict],
    my_offers: dict,
    opponent_offers: dict,
    open_issues: list[str],
    history: list[dict],
    opponent_actor: str,
) -> dict:
    """规则启发式，不调模型；同输入必须同输出（generated_at 由缓存层固定）。"""
    advice = {
        "status": "pending",
        "basis_round": round_no,
        "basis_version": version,
        "generated_at": None,
        "items": [],
        "fail_reason": None,
    }
    if version == 0:
        return advice

    clause_names = [clause["name"] for clause in clauses]
    clause_set = set(clause_names)
    history_ids = {
        event.get("action_id") for event in history if isinstance(event, dict)
    }
    patches_by_clause: dict[str, list[dict]] = {}
    for event in history:
        if not isinstance(event, dict):
            continue
        patch = event.get("offer_patch")
        if not isinstance(patch, dict):
            continue
        for name in patch:
            if isinstance(name, str):
                patches_by_clause.setdefault(name, []).append(event)

    def latest_patch(name: str, actor: str | None = None) -> dict | None:
        events = patches_by_clause.get(name, [])
        if actor is not None:
            events = [event for event in events if event.get("actor") == actor]
        return events[-1] if events else None

    def evidence_for(event: dict | None, clause: str | None, side: str) -> dict | None:
        if not isinstance(event, dict):
            return None
        action_id = event.get("action_id")
        event_round = event.get("round")
        if not isinstance(action_id, str) or isinstance(event_round, bool) or not isinstance(event_round, int):
            return None
        verb = COACH_ACTION_LABELS.get(event.get("action_type"), "行动")
        return {
            "kind": "action",
            "round": event_round,
            "action_id": action_id,
            "clause": clause,
            "label": _coach_clamp(f"R{event_round} {side}{verb}", 20),
        }

    items: list[dict] = []

    def try_add(kind: str, title: str, text: str, evidence: list[dict]) -> None:
        if len(items) >= COACH_MAX_ITEMS:
            return
        if not evidence or not 30 <= len(text) <= 90:
            return
        if not coach_text_ok(title, text):
            return
        if any(
            not coach_evidence_ok(item, history_ids, round_no, clause_set)
            for item in evidence
        ):
            return
        items.append({
            "id": f"ca-{version}-{len(items) + 1}",
            "kind": kind,
            "title": _coach_clamp(title, 16),
            "text": text,
            "evidence": evidence,
            "ap_cost": 1 if kind == "next_move" else None,
            "apply_hint": None,
        })

    open_set = [name for name in open_issues if name in clause_set]
    for name in open_set:
        mine = my_offers.get(name) if isinstance(my_offers, dict) else None
        theirs = opponent_offers.get(name) if isinstance(opponent_offers, dict) else None
        if isinstance(mine, dict) and isinstance(theirs, dict):
            if mine.get("option") == theirs.get("option"):
                continue  # 已一致，交给下面的 opportunity 分支
            evidence = [
                item for item in (
                    evidence_for(latest_patch(name, MY_ACTOR), name, "我方"),
                    evidence_for(latest_patch(name, opponent_actor), name, "对手"),
                ) if item is not None
            ]
            latest_round = max((item["round"] for item in evidence), default=round_no)
            try_add(
                "risk",
                f"「{name}」仍未收敛",
                f"第{latest_round}轮双方对「{name}」的取值仍不一致，建议先确认该项口径再安排让步顺序，避免把分歧直接带进终局。",
                evidence,
            )
        elif not isinstance(mine, dict) and not isinstance(theirs, dict):
            anchor = latest_patch(name) or (history[-1] if history else None)
            anchor_patch = anchor.get("offer_patch") if isinstance(anchor, dict) else None
            anchor_clause = name if isinstance(anchor_patch, dict) and name in anchor_patch else None
            evidence = [
                item for item in (evidence_for(anchor, anchor_clause, "最近"),) if item is not None
            ]
            try_add(
                "next_move",
                f"下一手：{name}",
                f"下一手就「{name}」提出明确取值：该项目前双方都未表态，先锁定一个可交换条款，再推进其余议题。",
                evidence,
            )

    for name in clause_names:
        if name in open_set:
            continue
        mine = my_offers.get(name) if isinstance(my_offers, dict) else None
        theirs = opponent_offers.get(name) if isinstance(opponent_offers, dict) else None
        if not (isinstance(mine, dict) and isinstance(theirs, dict)):
            continue
        if mine.get("option") != theirs.get("option"):
            continue
        evidence = [
            item for item in (
                evidence_for(latest_patch(name, MY_ACTOR), name, "我方"),
                evidence_for(latest_patch(name, opponent_actor), name, "对手"),
            ) if item is not None
        ]
        try_add(
            "opportunity",
            f"「{name}」已见共识",
            f"「{name}」双方已给出相同取值，可作为本轮交换支点：建议公开确认该项共识，换取对方在未决议题上的让步。",
            evidence,
        )

    advice["status"] = "ready"
    advice["items"] = items
    advice["generated_at"] = _coach_now()
    return advice


def coach_advice_for(
    rec: SessionRecord,
    version: int,
    round_no: int,
    open_issues: list[str],
    history: list[dict],
    my_offers: dict,
    opponent_offers: dict,
    clauses: list[dict],
) -> dict:
    """get-or-create，按 (version, 行动账本指纹) 缓存，同一版本只算一次。"""
    fingerprint = tuple(
        event.get("action_id") for event in history if isinstance(event, dict)
    )
    with rec.coach_lock:
        cached = rec.coach_cache.get(version)
        if cached is not None and cached[0] == fingerprint:
            return copy.deepcopy(cached[1])
        try:
            advice = build_coach_advice(
                version=version,
                round_no=round_no,
                clauses=clauses,
                my_offers=my_offers,
                opponent_offers=opponent_offers,
                open_issues=open_issues,
                history=history,
                opponent_actor=rec.opponent_actor,
            )
        except Exception:
            # 生成失败一律降级为 failed，不许把 /state 打成 500。
            advice = {
                "status": "failed",
                "basis_round": round_no,
                "basis_version": version,
                "generated_at": None,
                "items": [],
                "fail_reason": "教练建议生成失败，可稍后重试",
            }
        rec.coach_cache[version] = (fingerprint, advice)
        if len(rec.coach_cache) > COACH_CACHE_LIMIT:
            for stale in sorted(rec.coach_cache)[: len(rec.coach_cache) - COACH_CACHE_LIMIT]:
                rec.coach_cache.pop(stale, None)
        return copy.deepcopy(advice)


def scenario_meta_for(rec: SessionRecord, engine: RulesEngine) -> dict:
    """把引擎场景投影成谈判页要的元数据。

    只取公开字段。participant.private（底线、优先序、BATNA 说明）一律不出去——
    那是私牌，泄露了后端就没法玩了。
    """
    scenario = engine.scenario if isinstance(engine.scenario, dict) else {}
    parties: list[dict] = []
    for index, party in enumerate(scenario.get("parties") or []):
        if not isinstance(party, dict):
            continue
        party_id = party.get("id") or f"P{index + 1}"
        role = party.get("role") if isinstance(party.get("role"), str) else ""
        # B 的 role_label 是「我方 / 对方」；缺省按顺序，第一个是我方。
        if role == "我方" or (not role and index == 0):
            actor = rec.my_actor
        elif role == "对方":
            actor = rec.opponent_actor
        else:
            actor = rec.my_actor if index == 0 else rec.opponent_actor
        parties.append({
            "id": str(party_id),
            "name": str(party.get("name") or party_id),
            "role": role,
            "public_position": (
                party.get("public_position")
                if isinstance(party.get("public_position"), str)
                else ""
            ),
            "actor": actor,
        })
    if not parties:
        parties = [
            {"id": "P1", "name": rec.my_actor, "role": "我方", "public_position": "", "actor": rec.my_actor},
            {"id": "P2", "name": rec.opponent_actor, "role": "对方", "public_position": "", "actor": rec.opponent_actor},
        ]
    my_party = next((p["id"] for p in parties if p["actor"] == rec.my_actor), parties[0]["id"])
    opponent_party = next(
        (p["id"] for p in parties if p["actor"] == rec.opponent_actor),
        parties[-1]["id"],
    )
    try:
        max_rounds = int(scenario.get("max_rounds") or 12)
    except (TypeError, ValueError):
        max_rounds = 12
    return {
        "id": str(scenario.get("scenario_id") or rec.scenario_id),
        "title": str(scenario.get("title") or rec.scenario_id),
        "background": scenario.get("background") if isinstance(scenario.get("background"), str) else "",
        "max_rounds": max_rounds,
        "parties": parties,
        "my_party": my_party,
        "opponent_party": opponent_party,
        "clause_roles": {
            str(role): str(name)
            for role, name in (scenario.get("clause_roles") or {}).items()
            if isinstance(role, str) and isinstance(name, str)
        },
        "redlines": my_redlines(rec.my_actor, scenario),
    }


def my_redlines(actor: str, scenario: dict) -> list[dict]:
    """把我方硬红线翻成人话。

    数值条款看 positions[actor] 的 redline / redline_direction；
    枚举条款看 redlines[actor]（里面列的是「禁止取值」）。软红线不列——
    软红线是倾向，不是底线，混在一起反而让人不敢谈。
    """
    out: list[dict] = []
    for clause in scenario.get("clauses") or []:
        if not isinstance(clause, dict):
            continue
        name = clause.get("name")
        if not isinstance(name, str) or not name:
            continue
        unit = clause.get("unit") if isinstance(clause.get("unit"), str) else ""
        suffix = f" {unit}" if unit else ""
        if clause.get("type") == "numeric":
            position = (clause.get("positions") or {}).get(actor) or {}
            redline = position.get("redline") if isinstance(position, dict) else None
            if not _is_number(redline):
                continue
            direction = position.get("redline_direction")
            if direction == "above_is_violation":
                out.append({"clause": name, "text": f"不得高于 {_clean_number(redline)}{suffix}"})
            else:
                out.append({"clause": name, "text": f"不得低于 {_clean_number(redline)}{suffix}"})
            continue
        banned = [item for item in ((clause.get("redlines") or {}).get(actor) or []) if isinstance(item, str)]
        labels = {
            option.get("id"): option.get("label")
            for option in clause.get("options") or []
            if isinstance(option, dict) and isinstance(option.get("id"), str)
        }
        for option in banned:
            label = labels.get(option) or option
            out.append({"clause": name, "text": f"不接受「{label}」"})
    return out


def indices_view(engine: RulesEngine) -> dict[str, dict[str, int | float]]:
    """三项指数投影（双方都出），只做数值清洗，不重算任何口径。"""
    raw = getattr(engine.state, "indices", None)
    if not isinstance(raw, dict):
        raw = getattr(engine.state, "init_indices", None)
    result: dict[str, dict[str, int | float]] = {}
    if not isinstance(raw, dict):
        return result
    for actor, values in raw.items():
        if not isinstance(actor, str) or not isinstance(values, dict):
            continue
        cleaned = {
            key: _clean_number(value)
            for key, value in values.items()
            if isinstance(key, str) and _is_number(value)
        }
        if cleaned:
            result[actor] = cleaned
    return result


def index_history_view(public: dict, viewer: str) -> list[dict]:
    """viewer 自己的指数变化流水（来自 public_events 的 index_change）。

    只给自己的 party；delta 取事件里的实际变化（已 clamp），
    因此 sum(delta) == 当前值 - 初始值。
    """
    rows: list[dict] = []
    for event in (public or {}).get("public_events") or []:
        if not isinstance(event, dict) or event.get("type") != "index_change":
            continue
        if event.get("party") != viewer:
            continue
        try:
            delta = int(event.get("delta", 0))
            total = int(event.get("after", 0))
            round_no = int(event.get("round", 0))
        except (TypeError, ValueError):
            continue
        rows.append(
            {
                "round": round_no,
                "party": viewer,
                "index": event.get("index"),
                "delta": delta,
                "total": total,
                "reason": event.get("reason") or "",
                "event_id": event.get("event_id"),
            }
        )
    return rows


def project_engine_state(
    rec: SessionRecord,
    engine: RulesEngine,
    runtime: RuntimeMetadata,
    hands_used: int | None = None,
) -> dict:
    # 视角用会话自身 my_actor（双边时 == MY_ACTOR == "cn"，旧行为不变；
    # 多边六方时才能取到 P1 的正确私牌与视图）。
    public = engine.public_state(rec.my_actor or MY_ACTOR)
    history = action_history_view(public, runtime)
    # 同一次遍历里得到 version：已提交行动数，不另建计数器、不落库。
    version = len(history)
    my_offer = latest_offer(public, rec.my_actor)
    opponent_offer = latest_offer(public, rec.opponent_actor)
    clauses = project_clause_defs(engine.scenario, my_offer["offers"])
    budget = scenario_budget(engine.scenario)
    open_issues = copy.deepcopy(public["open_issues"])
    coach_advice = coach_advice_for(
        rec,
        version,
        public["round"],
        open_issues,
        history,
        my_offer["offers"],
        opponent_offer["offers"],
        clauses,
    )
    registry = negotiation_rules.load_registry()
    card_specs = {card["id"]: card for card in registry.get("cards", [])}
    available_cards = negotiation_rules.available_cards(rec.my_actor or MY_ACTOR, engine.state, registry)
    for card in available_cards:
        role = (card_specs[card["id"]].get("payload") or {}).get("clause_role")
        card["target_clause"] = role_clause(engine.scenario, role) if role else None
    pending_hint = negotiation_rules.pending_hint(engine.state, engine.scenario, registry)
    used = rec.my_hands_in_round if hands_used is None else hands_used
    if isinstance(used, bool) or not isinstance(used, int):
        used = 0
    action_points_left = max(0, min(budget, budget - used))
    scenario_meta = scenario_meta_for(rec, engine)
    events = neg_events.events_view(
        public.get("public_events"),
        engine.scenario,
        rec.my_actor,
        scenario_meta.get("parties"),
    )
    result = {
        "session_id": rec.session_id,
        "round": public["round"],
        "phase": public["phase"],
        "my_offer": my_offer,
        "opponent_offer": opponent_offer,
        "open_issues": open_issues,
        "action_history": history,
        "status": public["status"],
        "mode": rec.mode,
        "clauses": clauses,
        "version": version,
        # 11/17 回签：action_points 恒等于预算（UI 只显示上限，不做递减）。
        # 直接从场景预算取值，不读引擎那个被 -=1 的共享计数。
        # 11/19：真实剩余手数另开 action_points_left，旧字段语义一字不动。
        "action_points": budget,
        "action_points_per_round": budget,
        "action_points_left": action_points_left,
        "coach_advice": coach_advice,
        "available_cards": available_cards,
        "pending_hint": pending_hint,
        "speaker_score": speaker_score_for(rec, engine, public, history),
        "scenario": scenario_meta,
        "indices": indices_view(engine),
        "events": events,
        # 12/09：viewer 自己的指数变化流水。
        "index_history": index_history_view(public, rec.viewer or rec.my_actor),
    }
    # 多边会话追加 10 个字段（按 viewer 裁剪）；双边保持上面的基础字段集不变。
    if is_multilateral(rec):
        result.update(project_multilateral(rec, engine))
    return result


def project_state(rec: SessionRecord) -> dict:
    with rec.state_lock:
        return project_engine_state(rec, rec.engine, rec.runtime)


def is_multilateral(rec: SessionRecord) -> bool:
    """是否多边会话：显式 actors 超过 2 方，或场景 parties 超过 2 方。"""
    if isinstance(rec.actors, list) and len(rec.actors) > 2:
        return True
    parties = rec.engine.scenario.get("parties")
    return isinstance(parties, list) and len(parties) > 2


def project_multilateral(rec: SessionRecord, engine: RulesEngine) -> dict:
    """多边专属字段投影，按 viewer 裁剪。

    - signatures：己方给具体 version；别方只给布尔（是否已签当前版本）；
    - votes：己方给具体表态；另给 ``counts`` 汇总（yes/no/abstain）；
    - side_talks：只保留 viewer 参与的私聊；
    - 其余（case_id/actors/viewer/seats/vote_rule/ending_id/ai_mode）为公开元数据。
    """
    actors = [str(p) for p in (rec.actors or [])]
    if not actors:
        actors = [
            str(p.get("id"))
            for p in (engine.scenario.get("parties") or [])
            if isinstance(p, dict) and isinstance(p.get("id"), str)
        ]
    viewer = rec.viewer or rec.my_actor
    state = engine.state
    version = int(getattr(state, "current_version", 0))
    raw_sigs = dict(getattr(state, "signatures", {}) or {})
    raw_votes = dict(getattr(state, "votes", {}) or {})

    signatures: dict = {}
    for party in actors:
        signed = raw_sigs.get(party)
        if party == viewer:
            signatures[party] = signed if isinstance(signed, int) else None
        else:
            signatures[party] = bool(isinstance(signed, int) and signed == version)

    votes: dict = {}
    for party in actors:
        if party == viewer:
            votes[party] = raw_votes.get(party)
    counts = {"yes": 0, "no": 0, "abstain": 0}
    for party in actors:
        value = raw_votes.get(party)
        if value in counts:
            counts[value] += 1
    votes["counts"] = counts

    side_talks = []
    for item in rec.side_talks or []:
        if not isinstance(item, dict):
            continue
        participants = item.get("participants") or item.get("parties") or []
        if isinstance(participants, list) and viewer in participants:
            side_talks.append(copy.deepcopy(item))

    return {
        "case_id": rec.case_id or rec.scenario_id,
        "actors": actors,
        "viewer": viewer,
        "seats": copy.deepcopy(rec.seats or []),
        "signatures": signatures,
        "votes": votes,
        "vote_rule": copy.deepcopy(rec.vote_rule),
        "ending_id": rec.ending_id,
        "side_talks": side_talks,
        "ai_mode": rec.ai_mode or rec.mode,
    }


def _actor_list(rec: SessionRecord, engine: RulesEngine) -> list[str]:
    actors = [str(p) for p in (rec.actors or [])]
    if not actors:
        actors = [
            str(p.get("id"))
            for p in (engine.scenario.get("parties") or [])
            if isinstance(p, dict) and isinstance(p.get("id"), str)
        ]
    return actors


def _sync_runtime_truth(candidate: RulesEngine, engine: RulesEngine) -> None:
    """把票/签名/flag 从当前引擎态搬到候选态（restore_engine 不含这三个字段）。"""
    candidate.state.signatures = dict(getattr(engine.state, "signatures", {}) or {})
    candidate.state.votes = dict(getattr(engine.state, "votes", {}) or {})
    candidate.state.flags = list(getattr(engine.state, "flags", []) or [])


def cast_vote(
    rec: SessionRecord,
    party: str,
    vote_value: str,
    client_action_id: str | None = None,
    base_version: int | None = None,
) -> dict:
    """多边投票：记录单方表态；全员投完后结算，按 vote_rule 决定通过/继续/终局。

    - 通过：yes 方记签名，全员 yes → FULL_AGREEMENT，否则 COALITION_AGREEMENT，直接终局；
    - 不通过：on_fail="deadlock" → DEADLOCK 终局；否则写 vote_failed，会话保持 active。
    - 幂等：client_action_id 重放直接回放上次投影。
    """
    if not rec.mutation_lock.acquire(blocking=False):
        raise ApiError(
            429, "SESSION_BUSY",
            "本会话有另一轮正在处理，请稍后重试；本次未投票。",
            extra={"retry_after": 1},
        )
    try:
        with rec.state_lock:
            engine = rec.engine
            runtime = rec.runtime
            ledger = copy.deepcopy(rec.idempotency_ledger)
        actors = _actor_list(rec, engine)
        if party not in actors:
            raise ApiError(400, "INVALID_PARTY", f"未知参与方 {party!r}，本局参与方为 {actors}。")
        if vote_value not in VOTE_VALUES:
            raise ApiError(400, "INVALID_VOTE", "vote 只能是 yes / no / abstain。")
        if engine.state.status != "active" or engine.state.phase == "ended":
            raise ApiError(
                409, "ROUND_LOCKED",
                ENGINE_ERRORS.get("PHASE_CLOSED", "谈判已结束，不能再投票。"),
                extra={"engine_error": "PHASE_CLOSED"},
            )
        current_state = project_engine_state(rec, engine, runtime)
        current_version = current_state["version"]
        if base_version is not None and base_version != current_version:
            # 12/11：VERSION_CONFLICT 与 /action 同口径带 current_state，
            # 前端可直接换基线，避免只看到裸 version 再发一次 GET /state。
            raise ApiError(
                409, "VERSION_CONFLICT",
                "客户端基线版本与服务端不一致，请按 current_state 刷新后重试。",
                extra={"version": current_version, "current_state": current_state},
            )
        if client_action_id:
            cached = ledger.get(client_action_id)
            if cached is not None:
                return copy.deepcopy(cached)
        candidate = restore_engine(engine)
        _sync_runtime_truth(candidate, engine)
        candidate.state.votes[party] = vote_value
        tally = tally_vote(candidate.state.votes, actors, rec.vote_rule)
        final_auto_status = rec.auto_status
        final_terminal_type = rec.auto_terminal_type
        final_auto_error = rec.auto_last_error
        if tally["cast"] >= tally["total"]:
            if tally["passed"]:
                version_now = int(candidate.state.current_version or 0)
                for voter in actors:
                    if candidate.state.votes.get(voter) == "yes":
                        candidate.state.signatures[voter] = version_now
                full = tally["yes"] == tally["total"]
                # 引擎闭集里只有 PARTIAL_AGREEMENT（联盟终局），ending_id 才是
                # COALITION_AGREEMENT；两者不能混用，否则 engine_record_facts 判无效。
                engine_terminal = "FULL_AGREEMENT" if full else "PARTIAL_AGREEMENT"
                candidate.finish(engine_terminal)
                rec.ending_id = "FULL_AGREEMENT" if full else "COALITION_AGREEMENT"
                final_auto_status, final_terminal_type, final_auto_error = "done", engine_terminal, None
            else:
                if "vote_failed" not in candidate.state.flags:
                    candidate.state.flags.append("vote_failed")
                on_fail = (rec.vote_rule or {}).get("on_fail") or "continue"
                if on_fail == "deadlock":
                    candidate.finish("DEADLOCK")
                    rec.ending_id = "DEADLOCK"
                    final_auto_status, final_terminal_type, final_auto_error = "done", "DEADLOCK", None
        rec.signatures = dict(candidate.state.signatures)
        rec.votes = dict(candidate.state.votes)
        state = project_engine_state(rec, candidate, runtime)
        new_ledger = copy.deepcopy(ledger)
        if client_action_id:
            new_ledger[client_action_id] = copy.deepcopy(state)
        try:
            persist_session(
                rec, candidate, runtime, new_ledger,
                final_auto_status, final_terminal_type, final_auto_error,
            )
        except session_store.SessionStoreCommitUnknown:
            raise internal_api_error()
        except Exception:
            raise internal_api_error()
        with rec.state_lock:
            rec.engine = candidate
            rec.idempotency_ledger = new_ledger
            rec.auto_status = final_auto_status
            rec.auto_terminal_type = final_terminal_type
            rec.auto_last_error = final_auto_error
        return state
    finally:
        rec.mutation_lock.release()


def sign_agreement(rec: SessionRecord, party: str, version: int) -> dict:
    """记录某一方对指定报价版本的签署；不触发终局（终局由投票/轮次决定）。"""
    if not rec.mutation_lock.acquire(blocking=False):
        raise ApiError(
            429, "SESSION_BUSY",
            "本会话有另一轮正在处理，请稍后重试；本次未签署。",
            extra={"retry_after": 1},
        )
    try:
        with rec.state_lock:
            engine = rec.engine
            runtime = rec.runtime
            ledger = copy.deepcopy(rec.idempotency_ledger)
        actors = _actor_list(rec, engine)
        if party not in actors:
            raise ApiError(400, "INVALID_PARTY", f"未知参与方 {party!r}，本局参与方为 {actors}。")
        if engine.state.status != "active" or engine.state.phase == "ended":
            raise ApiError(
                409, "ROUND_LOCKED",
                ENGINE_ERRORS.get("PHASE_CLOSED", "谈判已结束，不能签署。"),
                extra={"engine_error": "PHASE_CLOSED"},
            )
        current = int(engine.state.current_version or 0)
        if version != current:
            raise ApiError(
                409, "VERSION_CONFLICT",
                "签署版本必须是当前报价版本。",
                extra={"version": current},
            )
        existing = (getattr(engine.state, "signatures", {}) or {}).get(party)
        if isinstance(existing, int) and existing == version:
            raise ApiError(409, "ALREADY_SIGNED", f"{party} 已签署当前版本 {version}。", extra={"version": version})
        candidate = restore_engine(engine)
        _sync_runtime_truth(candidate, engine)
        candidate.state.signatures[party] = version
        rec.signatures = dict(candidate.state.signatures)
        rec.votes = dict(candidate.state.votes)
        state = project_engine_state(rec, candidate, runtime)
        try:
            persist_session(
                rec, candidate, runtime, ledger,
                rec.auto_status, rec.auto_terminal_type, rec.auto_last_error,
            )
        except session_store.SessionStoreCommitUnknown:
            raise internal_api_error()
        except Exception:
            raise internal_api_error()
        with rec.state_lock:
            rec.engine = candidate
        return state
    finally:
        rec.mutation_lock.release()


SIDE_TALK_KINDS = ("secret", "whisper")
SIDE_TALK_MAX_TEXT = 600
SIDE_TALK_MAX_TERMS = 5


def record_side_talk(rec: SessionRecord, req: SideTalkRequest) -> dict:
    """记录一条暗线 / 私下沟通。

    边界（与 PRD 的口径一致）：
    - from 必须是本会话席位（viewer），不允许替别方写；
    - 只写侧信道账本，不消耗行动点、不改条款、不改指数、不进公开账本；
    - text 只对参与方可见，第三人的 /state.side_talks 是空数组；
    - client_action_id 幂等，重放返回同一条记录。
    """
    if not rec.mutation_lock.acquire(blocking=False):
        raise ApiError(
            429, "SESSION_BUSY",
            "本会话有另一轮正在处理，请稍后重试；本次未记录暗线。",
            extra={"retry_after": 1},
        )
    try:
        with rec.state_lock:
            engine = rec.engine
            runtime = rec.runtime
            ledger = copy.deepcopy(rec.idempotency_ledger)
        actors = _actor_list(rec, engine)
        actor = rec.my_actor or MY_ACTOR
        if not req.from_ or req.from_ != actor:
            raise ApiError(
                403, "NOT_PARTICIPANT",
                f"只能以本会话席位 {actor!r} 发起私下沟通，收到 {req.from_!r}。",
            )
        if req.from_ not in actors or req.to not in actors or req.from_ == req.to:
            raise ApiError(
                400, "INVALID_PARTY",
                f"参与方不合法：from={req.from_!r} to={req.to!r}，本局席位为 {actors}。",
            )
        if req.kind not in SIDE_TALK_KINDS:
            raise ApiError(
                400, "INVALID_SIDE_TALK",
                f"kind 只能是 {list(SIDE_TALK_KINDS)}，收到 {req.kind!r}。",
            )
        text = (req.text or "").strip()
        if not text:
            raise ApiError(400, "EMPTY_TEXT", "暗线内容不能为空。")
        if len(text) > SIDE_TALK_MAX_TEXT:
            raise ApiError(
                400, "INVALID_SIDE_TALK",
                f"暗线内容最多 {SIDE_TALK_MAX_TEXT} 字，收到 {len(text)} 字。",
            )
        if engine.state.status != "active" or engine.state.phase == "ended":
            raise ApiError(
                409, "ROUND_LOCKED",
                ENGINE_ERRORS.get("PHASE_CLOSED", "谈判已结束，不能再发起私下沟通。"),
                extra={"engine_error": "PHASE_CLOSED"},
            )

        current_state = project_engine_state(rec, engine, runtime)
        current_version = current_state["version"]
        if req.base_version is not None and req.base_version != current_version:
            raise ApiError(
                409, "VERSION_CONFLICT",
                "客户端基线版本与服务端不一致，请按 current_state 刷新后重试。",
                extra={"version": current_version, "current_state": current_state},
            )
        if req.client_action_id:
            # 幂等账本只认 /action 的投影形状，暗线单独存在 side_talks 里按 client_action_id 查。
            for item in rec.side_talks or []:
                if isinstance(item, dict) and item.get("client_action_id") == req.client_action_id:
                    return {
                        "side_talk_id": item.get("id"),
                        "round": item.get("round"),
                        "participants": list(item.get("participants") or []),
                    }

        terms = req.terms or []
        if len(terms) > SIDE_TALK_MAX_TERMS:
            raise ApiError(
                400, "INVALID_SIDE_TALK",
                f"terms 最多 {SIDE_TALK_MAX_TERMS} 条，收到 {len(terms)} 条。",
            )
        clause_names = {
            clause.get("name")
            for clause in (engine.scenario.get("clauses") or [])
            if isinstance(clause, dict) and isinstance(clause.get("name"), str)
        }
        for term in terms:
            if not isinstance(term, dict):
                raise ApiError(400, "INVALID_SIDE_TALK", "terms 的每一项必须是对象。")
            clause = term.get("clause")
            if clause is not None and clause_names and clause not in clause_names:
                raise ApiError(
                    400, "INVALID_SIDE_TALK",
                    f"terms 里的条款 {clause!r} 不在本场景条款中。",
                )

        entry = {
            "id": f"st-{uuid.uuid4().hex[:8]}",
            "from": req.from_,
            "to": req.to,
            "participants": [req.from_, req.to],
            "round": int(engine.state.round),
            "kind": req.kind,
            "text": text,
            "terms": [copy.deepcopy(term) for term in terms],
            "revealed": False,
            "client_action_id": req.client_action_id,
            "created_at": datetime.now().astimezone().isoformat(timespec="seconds"),
        }
        result = {
            "side_talk_id": entry["id"],
            "round": entry["round"],
            "participants": list(entry["participants"]),
        }

        before = copy.deepcopy(list(rec.side_talks or []))
        rec.side_talks = before + [copy.deepcopy(entry)]
        try:
            persist_session(
                rec, engine, runtime, ledger,
                rec.auto_status, rec.auto_terminal_type, rec.auto_last_error,
            )
        except session_store.SessionStoreCommitUnknown:
            rec.side_talks = before
            raise internal_api_error()
        except Exception:
            rec.side_talks = before
            raise internal_api_error()
        return result
    finally:
        rec.mutation_lock.release()


def lookup_snapshot(rec: SessionRecord, at_version: int, at_action_id: str | None) -> dict | None:
    with rec.state_lock:
        snapshots = copy.deepcopy(rec.snapshots)
        current_version = rec.runtime.action_seq
    if at_version > current_version:
        return None
    target = at_version
    if at_action_id is not None:
        versions = sorted({
            item["version"] for item in snapshots if item["action_id"] == at_action_id
        })
        if not versions:
            return None
        if at_version not in versions:
            raise ApiError(
                400, "INVALID_REQUEST",
                "at_version 与 at_action_id 指向不同快照，二者必须一致或只提供一个。",
            )
        target = at_version
    candidates = [item for item in snapshots if item["version"] <= target]
    if not candidates:
        return None
    return max(candidates, key=lambda item: item["version"])


def fork_session(
    rec: SessionRecord,
    at_version: int | None = None,
    at_action_id: str | None = None,
    idempotency_key: str | None = None,
) -> dict:
    if at_version is None and at_action_id is None:
        raise ApiError(422, "INVALID_REQUEST", "需要提供 at_version 或 at_action_id。")
    if at_version is not None and (
        isinstance(at_version, bool) or not isinstance(at_version, int) or at_version < 0
    ):
        raise ApiError(422, "INVALID_REQUEST", "字段 at_version 必须是大于等于 0 的整数。")
    if at_action_id is not None and (
        not isinstance(at_action_id, str) or not at_action_id.strip()
    ):
        raise ApiError(422, "INVALID_REQUEST", "字段 at_action_id 必须是非空字符串。")
    key = idempotency_key.strip() if isinstance(idempotency_key, str) and idempotency_key.strip() else None
    with FORK_LOCK:
        ledger_key = (rec.session_id, key) if key else None
        if ledger_key is not None and ledger_key in FORK_LEDGER:
            return project_state(get_session(FORK_LEDGER[ledger_key]))
        if at_version is None:
            with rec.state_lock:
                snapshots = copy.deepcopy(rec.snapshots)
            versions = sorted({
                item["version"] for item in snapshots if item["action_id"] == at_action_id
            })
            if not versions:
                raise ApiError(
                    409, "VERSION_CONFLICT", "该版本没有可用快照。",
                    extra={"version": rec.runtime.action_seq},
                )
            at_version = versions[-1]
        snapshot = lookup_snapshot(rec, at_version, at_action_id)
        if snapshot is None:
            current_version = rec.runtime.action_seq
            raise ApiError(
                409, "VERSION_CONFLICT", "该版本没有可用快照。",
                extra={"version": current_version},
            )
        with rec.state_lock:
            messages = tuple(copy.deepcopy(list(rec.runtime.messages)))
            action_meta = tuple(copy.deepcopy(list(rec.runtime.action_meta)))
            offline_cursor = rec.runtime.offline_cursor
            scenario = copy.deepcopy(rec.engine.scenario)
        messages_len = snapshot["messages_len"]
        action_seq = snapshot["action_seq"]
        if messages_len > len(messages) or action_seq > len(action_meta):
            raise ApiError(
                409, "VERSION_CONFLICT", "该版本没有可用快照。",
                extra={"version": rec.runtime.action_seq},
            )
        try:
            child_scenario = apply_overrides(scenario)
        except ValueError:
            raise internal_api_error()
        with SESSIONS_LOCK:
            new_id = str(uuid.uuid4())
            while new_id in SESSIONS:
                new_id = str(uuid.uuid4())
        archive = copy.deepcopy(snapshot["engine_state"])
        archive["session_id"] = new_id
        try:
            engine = restore_engine_from_archive(child_scenario, new_id, archive)
        except ApiError:
            raise ApiError(
                409, "VERSION_CONFLICT", "该版本没有可用快照。",
                extra={"version": rec.runtime.action_seq},
            )
        child_meta = action_meta[:action_seq]
        if rec.mode == "offline":
            child_cursor = sum(1 for _, origin, _ in child_meta if origin == "opponent_ai")
        else:
            child_cursor = offline_cursor
        child_runtime = RuntimeMetadata(
            messages=messages[:messages_len],
            offline_cursor=child_cursor,
            action_seq=action_seq,
            action_meta=child_meta,
        )
        fact_status, fact_terminal, facts_valid = engine_record_facts(engine)
        if not facts_valid:
            raise internal_api_error()
        if fact_status == "ended":
            auto_status: AutoStatus = "done"
            terminal_type = fact_terminal
        else:
            auto_status = "paused"
            terminal_type = None
        public = engine.public_state("")
        hands_used = sum(
            1 for event in public["public_events"]
            if event.get("type") == "action"
            and event.get("actor") == rec.my_actor
            and event.get("round") == public["round"]
        )
        child = SessionRecord(
            session_id=new_id,
            scenario_id=rec.scenario_id,
            my_actor=rec.my_actor,
            opponent_actor=rec.opponent_actor,
            mode=rec.mode,
            system_prompt=rec.system_prompt,
            initial_indexes=copy.deepcopy(rec.initial_indexes),
            model_options=SimpleNamespace(
                no_json_mode=rec.model_options.no_json_mode,
                temperature=rec.model_options.temperature,
            ),
            mutation_lock=threading.Lock(),
            state_lock=threading.Lock(),
            engine=engine,
            runtime=child_runtime,
            idempotency_ledger={},
            auto_status=auto_status,
            auto_terminal_type=terminal_type,
            auto_last_error=None,
            my_hands_in_round=hands_used,
        )
        # 12/09：子会话继承父会话的多边视图与运行时态；终局用同一 resolve_ending
        # 求值（与 /debrief 共用唯一入口，禁止分叉各算一套）。
        child.case_id = rec.case_id
        child.actors = copy.deepcopy(list(rec.actors or []))
        child.viewer = rec.viewer
        child.seats = copy.deepcopy(list(rec.seats or []))
        child.vote_rule = copy.deepcopy(dict(rec.vote_rule or {}))
        child.side_talks = copy.deepcopy(list(rec.side_talks or []))
        child.ai_mode = rec.ai_mode or rec.mode
        child.signatures = copy.deepcopy(dict(getattr(engine.state, "signatures", {}) or {}))
        child.votes = copy.deepcopy(dict(getattr(engine.state, "votes", {}) or {}))
        if fact_status == "ended":
            ending = resolve_ending(engine.state, engine.scenario, terminal_type)
            child.ending_id = ending.get("id") if isinstance(ending, dict) else None
        engine.state.signatures = dict(child.signatures)
        engine.state.votes = dict(child.votes)
        try:
            persist_session(
                child,
                engine,
                child_runtime,
                {},
                auto_status,
                terminal_type,
                None,
                hands_used,
            )
        except session_store.SessionStoreCommitUnknown:
            raise internal_api_error()
        except Exception:
            raise internal_api_error()
        with SESSIONS_LOCK:
            SESSIONS[new_id] = child
        if ledger_key is not None:
            FORK_LEDGER[ledger_key] = new_id
        return project_state(child)


def _compare_side(rec: SessionRecord) -> dict:
    with rec.state_lock:
        engine = rec.engine
        public = engine.public_state(MY_ACTOR)
        fact_status, fact_terminal, facts_valid = engine_record_facts(engine)
        terminal_type = (
            fact_terminal if facts_valid and fact_status == "ended" else None
        )
        evaluation = apply_learning_performance(
            rec, engine, engine.evaluate(MY_ACTOR)
        )
        plan = engine_effective_plan(engine.state, engine.scenario)
        actions = [
            copy.deepcopy(event) for event in public["public_events"]
            if event.get("type") == "action"
        ]
        scenario = copy.deepcopy(engine.scenario)
    return {
        "view": {
            "session_id": rec.session_id,
            "terminal_type": terminal_type,
            "round": public["round"],
            "evaluation": evaluation,
        },
        "plan": plan,
        "actions": actions,
        "scenario": scenario,
    }


def _action_event_key(event: dict) -> str:
    return json.dumps(event, ensure_ascii=False, sort_keys=True, separators=(",", ":"))


def compare_sessions(left_rec: SessionRecord, right_rec: SessionRecord) -> dict:
    if left_rec.scenario_id != right_rec.scenario_id:
        raise ApiError(
            400, "INVALID_REQUEST",
            "两支会话必须同源（同一 scenario_id）才能对比。",
        )
    left = _compare_side(left_rec)
    right = _compare_side(right_rec)
    common = 0
    for left_event, right_event in zip(left["actions"], right["actions"]):
        if _action_event_key(left_event) != _action_event_key(right_event):
            break
        common += 1
    diverged_action = left["actions"][common - 1].get("action_id") if common else ""
    diff = []
    left_plan = left["plan"]
    right_plan = right["plan"]
    for clause in left["scenario"].get("clauses") or []:
        if not isinstance(clause, dict):
            continue
        name = clause.get("name")
        if not isinstance(name, str) or not name:
            continue
        left_value = (left_plan.get(name) or {}).get("option")
        right_value = (right_plan.get(name) or {}).get("option")
        if left_value != right_value:
            diff.append({
                "clause": name,
                "left": left_value,
                "right": right_value,
            })
    return {
        "left": left["view"],
        "right": right["view"],
        "diverged_at": {"version": common, "action_id": diverged_action},
        "diff": diff,
    }


def takeover_session(rec: SessionRecord) -> AutoStatusResponse:
    if not rec.mutation_lock.acquire(blocking=False):
        raise ApiError(
            409, "SESSION_BUSY",
            "本会话有另一轮正在处理，请稍后重试；本次未接管。",
            extra={"retry_after": 1},
        )
    try:
        with rec.state_lock:
            status = rec.auto_status
            terminal_type = rec.auto_terminal_type
            error = rec.auto_last_error
            engine = rec.engine
            runtime = rec.runtime
            ledger = copy.deepcopy(rec.idempotency_ledger)
        if status != "running":
            return project_auto_status(rec)
        try:
            persist_session(
                rec, engine, runtime, ledger, "paused", terminal_type, error,
            )
        except session_store.SessionStoreCommitUnknown:
            mark_auto_persistence_error(rec)
            raise internal_api_error()
        except Exception:
            raise internal_api_error()
        set_auto_fields(rec, "paused", terminal_type, error)
        return project_auto_status(rec)
    finally:
        rec.mutation_lock.release()


def create_session(req: "CreateSessionRequest") -> dict:
    # 不传 scenario_path 时先按 scenario_id 在交付场景里反查，再退回默认芯片场景。
    # 相对路径仍按进程 cwd 解析，与 README 的 curl 示例一致；默认值用绝对路径，
    # 避免从别的目录启动服务时找不到文件。
    scenario_path = req.scenario_path
    if not scenario_path:
        matched = scenario_path_for_id(req.scenario_id)
        scenario_path = str(matched) if matched is not None else str(DEFAULT_SCENARIO_PATH)
    try:
        scenario = apply_overrides(load_scenario(scenario_path))
    except (OSError, ValueError) as exc:
        raise ApiError(400, "INVALID_SCENARIO", f"场景文件加载失败：{exc}")
    scenario_id = scenario.get("scenario_id")
    if not scenario_id:
        raise ApiError(400, "INVALID_SCENARIO", "场景文件缺少 scenario_id。")
    if req.scenario_id != scenario_id:
        raise ApiError(
            400, "INVALID_SCENARIO",
            f"scenario_id 应为 {scenario_id!r}，收到 {req.scenario_id!r}。",
        )
    agent = req.agent
    if agent != "us" or agent not in AGENTS or not isinstance(AGENTS.get(agent), dict):
        raise ApiError(400, "INVALID_AGENT", f"临时场景仅支持对手国家代码 'us'，收到 {agent!r}。")
    cfg = AGENTS[agent]
    # 12/11：多边场景（parties > 2）直接建六方桌；双边路径保持原样，一字不改。
    # 六方没有 us 席时，以 parties[0] 作为 viewer（我方），seat 全部按场景 parties 生成。
    parties = [
        str(party.get("id"))
        for party in (scenario.get("parties") or [])
        if isinstance(party, dict) and party.get("id")
    ]
    multi = len(parties) > 2
    my_actor = parties[0] if multi else MY_ACTOR
    opponent_actor = parties[1] if multi and len(parties) > 1 else agent
    # prompt 与初始指数一律从场景派生：默认场景与自定义场景走同一条路径，
    # 不再有「默认场景用手写文案」的特例（BACKLOG #3 的收尾）。
    index_actor = my_actor if multi else agent
    indexes = initial_indices(scenario).get(index_actor) or {
        k: int(cfg.get(f"initial_{k}", 50)) for k in neg.INDEX_KEYS
    }
    prompt = build_scenario_prompt(PROMPT_MD, scenario, index_actor)
    with SESSIONS_LOCK:
        session_id = str(uuid.uuid4())
        while session_id in SESSIONS:
            session_id = str(uuid.uuid4())
        engine = RulesEngine(scenario, session_id)
        # 引擎 action_points 是双方共享、每手 -1；一次 /action 提交我方 + 对手
        # 两手，所以转换层给 2×我方手数，避免第四手被 ACTION_POINTS_INSUFFICIENT
        # 拒掉。对外 action_points 仍只取预算，不读这个共享计数。
        engine.state.action_points = 2 * scenario_budget(scenario)
        runtime = RuntimeMetadata(
            messages=({"role": "system", "content": prompt},),
            offline_cursor=0,
            action_seq=0,
        )
        rec = SessionRecord(
            session_id=session_id,
            scenario_id=scenario_id,
            my_actor=my_actor,
            opponent_actor=opponent_actor,
            mode=detect_mode(),
            system_prompt=prompt,
            initial_indexes=indexes,
            model_options=SimpleNamespace(no_json_mode=False, temperature=0.7),
            mutation_lock=threading.Lock(),
            state_lock=threading.Lock(),
            engine=engine,
            runtime=runtime,
            auto_status="paused",
            auto_terminal_type=None,
            auto_last_error=None,
        )
        # 12/08 增量：新会话的只读视图字段；不参与 /state 投影。
        rec.case_id = scenario_id
        rec.ai_mode = rec.mode
        if multi:
            # 六方桌：actors / seats / vote_rule 全部按场景 parties 生成。
            rec.actors = list(parties)
            rec.viewer = my_actor
            rec.seats = [
                {
                    "party": party.get("id"),
                    "name": party.get("name") or party.get("id"),
                    "role": party.get("role") or "",
                }
                for party in (scenario.get("parties") or [])
                if isinstance(party, dict) and party.get("id")
            ]
            rec.vote_rule = copy.deepcopy(scenario.get("vote_rule") or rec.vote_rule)
        else:
            rec.actors = [MY_ACTOR, agent]
            rec.viewer = MY_ACTOR
        initial_state = project_engine_state(rec, engine, runtime)
        json.dumps(initial_state, ensure_ascii=False)
        try:
            persist_session(
                rec,
                engine,
                runtime,
                rec.idempotency_ledger,
                "paused",
                None,
                None,
            )
        except Exception:
            raise internal_api_error()
        SESSIONS[session_id] = rec
    return initial_state


def schema_detail(err) -> str:
    path = ".".join(str(p) for p in err.absolute_path)
    where = f"字段 {path}" if path else "行动对象"
    validator = err.validator
    if validator == "required":
        match = re.search(r"'([^']+)'", err.message)
        return f"{where}缺少必填字段 {match.group(1) if match else ''}。"
    if validator == "additionalProperties":
        match = re.search(r"'([^']+)'", err.message)
        return f"{where}存在不允许的额外字段 {match.group(1) if match else ''}。"
    if validator == "enum":
        return f"{where}取值 {err.instance!r} 不在允许范围内。"
    if validator == "type":
        return f"{where}类型不正确，应为 {err.validator_value}。"
    if validator == "maxProperties":
        return "非报价类行动的 offer_patch 必须为空对象 {}。"
    if validator == "minLength":
        return f"{where}不能为空。"
    return f"{where}不符合要求：{err.message}"


def check_flat_schema(flat: dict, opponent: bool = False) -> None:
    err = next(SCHEMA_VALIDATOR.iter_errors(flat), None)
    if err is not None:
        if opponent:
            raise ModelUnavailable()
        raise ApiError(400, "INVALID_ACTION", schema_detail(err))


def run_validate_action(wrapped: dict, opponent: bool = False) -> list:
    try:
        _, warns = neg.validate_action(wrapped)
    except ValueError as e:
        if opponent:
            raise ModelUnavailable()
        raise ApiError(400, "INVALID_ACTION", str(e))
    return list(warns)


def extract_transport_fields(
    payload: Any,
    idempotency_key: str | None = None,
) -> tuple[dict, str, int]:
    """意图号可来自 body 的 client_action_id 或 Idempotency-Key 头，互为别名。

    两个都给且不相等 → 400 INVALID_REQUEST；都没给 → 422（保持必填语义）。
    意图号是不透明字符串，不校验格式（前端已把 act- 改成 req-）。
    """
    if not isinstance(payload, dict):
        raise ApiError(422, "INVALID_REQUEST", "请求体顶层必须是 JSON 对象。")
    body_id = payload.get("client_action_id")
    if body_id is not None and not isinstance(body_id, str):
        raise ApiError(422, "INVALID_REQUEST", "字段 client_action_id 必须是非空字符串。")
    header_id = idempotency_key if isinstance(idempotency_key, str) else None
    body_present = isinstance(body_id, str) and bool(body_id.strip())
    header_present = isinstance(header_id, str) and bool(header_id.strip())
    if body_present and header_present and body_id != header_id:
        raise ApiError(
            400, "INVALID_REQUEST",
            "Idempotency-Key 头与 body 的 client_action_id 不一致，二者必须相同或只提供一个。",
        )
    client_action_id = body_id if body_present else (header_id if header_present else None)
    if client_action_id is None:
        raise ApiError(422, "INVALID_REQUEST", "缺少必填字段 client_action_id（或 Idempotency-Key 头）。")
    if "base_version" not in payload:
        raise ApiError(422, "INVALID_REQUEST", "缺少必填字段 base_version。")
    base_version = payload["base_version"]
    if isinstance(base_version, bool) or not isinstance(base_version, int) or base_version < 0:
        raise ApiError(422, "INVALID_REQUEST", "字段 base_version 必须是大于等于 0 的整数。")
    action_payload = {k: v for k, v in payload.items() if k not in TRANSPORT_FIELDS}
    return action_payload, client_action_id, base_version


def adapt_client_action(payload: Any, rec: SessionRecord, action_id: str) -> tuple[dict, list]:
    if not isinstance(payload, dict):
        raise ApiError(422, "INVALID_REQUEST", "请求体顶层必须是 JSON 对象。")
    flat = {k: v for k, v in payload.items() if k not in ("action_id", "actor")}
    flat["action_id"] = action_id
    flat["actor"] = rec.my_actor
    flat.setdefault("card_id", None)
    check_flat_schema(flat)
    wrapped = {
        "action": pick_action_fields(flat),
        "public_message": flat["public_message"],
    }
    warns = run_validate_action(wrapped)
    flat["public_message"] = flat["public_message"].strip()
    return flat, warns


def auto_floor_package(engine: RulesEngine) -> dict:
    """自动推演的「中间包」：双方红线都能接受的折中方案，用来还价与设签字门槛。

    复用离线对手的 bridge_plan（它本来就是按双方红线取可接受值），避免自动推演
    再维护第二套折中口径。取满 cursor 即拿到覆盖全部条款的完整中间包。
    """
    clauses = engine.scenario.get("clauses") or []
    if not clauses:
        return {}
    try:
        return offline_opponent.bridge_plan(engine.scenario, len(clauses))
    except Exception:
        return {}


def auto_package_value(engine: RulesEngine, clauses: dict | None, actor: str) -> float:
    """按场景权重算一版方案对 actor 的效用（0~1）；算不出来按 0 处理。"""
    if not isinstance(clauses, dict) or not clauses:
        return 0.0
    try:
        return float(package_utility(clauses, actor, engine.scenario))
    except Exception:
        return 0.0


def auto_counter_package(engine: RulesEngine, rec: SessionRecord, their_offer) -> dict:
    """还价：逐条取「我方中间包 / 对方最新值」里对我方更有利的那个。

    既不会照抄对方的一揽子方案（等于一步投降），也不会死守理想值；
    对方改一条，我方的还价就跟着动一条，看起来才像在谈。
    """
    floor = auto_floor_package(engine)
    their_clauses = their_offer.clauses if their_offer is not None else {}
    counter = {}
    for clause in engine.scenario.get("clauses") or []:
        name = clause.get("name")
        mine = (floor.get(name) or {}).get("option")
        theirs = (their_clauses.get(name) or {}).get("option")
        if mine is None and theirs is None:
            continue
        if mine is None:
            value = theirs
        elif theirs is None:
            value = mine
        else:
            # score 已按各方红线锚定过，直接比大小即可，不用自己判断方向。
            mine_score = clause_score(clause, mine, rec.my_actor)
            theirs_score = clause_score(clause, theirs, rec.my_actor)
            value = mine if mine_score >= theirs_score else theirs
        counter[name] = {"option": value, "note": "我方还价：按中间包收口"}
    return counter


# 临近轮次上限还没谈拢就收口：留 3 个回合的余量，不再死磕，
# 接受对方当前方案，避免自动演示空手收场。上限本身来自场景（现在 20 轮）。
AUTO_SIGN_DEADLINE_RESERVE = 3


def auto_sign_deadline(engine: RulesEngine) -> int:
    """自动推演的收口回合 = 场景轮次上限 − 3（至少留到第 3 回合）。"""
    max_rounds = int(engine.scenario.get("max_rounds") or 12)
    return max(3, max_rounds - AUTO_SIGN_DEADLINE_RESERVE)


def auto_accept_ready(rec: SessionRecord, engine: RulesEngine) -> bool:
    """自动推演要不要签字。

    三条都满足才签：
      1) 引擎判定没有未决条款（双方取值一致或只有一方表态）；
      2) 我方已经提过自己的方案——不对自己没参与的一揽子方案签字；
      3) 对方最新方案对我方的效用不低于「双方都能接受的中间包」；
         但到了 auto_sign_deadline(engine) 之后降级为「能签就签」，别空手收场。
    """
    if engine.state.open_issues:
        return False
    if int(engine.state.round) >= auto_sign_deadline(engine):
        return True
    my_offer = next(
        (offer for offer in reversed(engine.state.offers) if offer.actor == rec.my_actor),
        None,
    )
    if my_offer is None:
        return False
    their_offer = next(
        (offer for offer in reversed(engine.state.offers) if offer.actor != rec.my_actor),
        None,
    )
    their_value = auto_package_value(
        engine, their_offer.clauses if their_offer is not None else None, rec.my_actor
    )
    floor_value = auto_package_value(engine, auto_floor_package(engine), rec.my_actor)
    return their_value + 1e-9 >= floor_value


def build_auto_action(rec: SessionRecord, engine: RulesEngine, action_id: str) -> tuple[dict, list]:
    their_offer = next(
        (offer for offer in reversed(engine.state.offers) if offer.actor != rec.my_actor),
        None,
    )
    accepting = auto_accept_ready(rec, engine)
    pending = negotiation_rules.pending_response(engine.state, engine.scenario)
    countering = bool(pending and pending["responder"] == rec.my_actor)
    offer_patch = {}
    card_payload = None
    if accepting:
        text = offline_opponent.ACCEPT_SPEECH
        action_type = "accept"
        card_id = None
    elif countering:
        # 还价用「中间包 ∩ 对方方案」，不再照抄对方：照抄等于一步到位投降，
        # 对方随便丢一个坏方案过来也会被自己复制成「双方一致」。
        text = offline_opponent.auto_speech(engine.scenario, engine.state.round)
        action_type = "counter_offer"
        card_id = None
        if int(engine.state.round) >= auto_sign_deadline(engine) and their_offer is not None:
            # 到截止回合还没谈拢：采纳对方已表态的取值，对方没谈的条款沿用我方还价，
            # 这样下一手就能无未决地签字收场。
            offer_patch = auto_counter_package(engine, rec, their_offer)
            offer_patch.update(copy.deepcopy(their_offer.clauses))
        else:
            offer_patch = auto_counter_package(engine, rec, their_offer)
        if not offer_patch and engine.state.offers:
            offer_patch = copy.deepcopy(engine.state.offers[-1].clauses)
    else:
        text = offline_opponent.auto_speech(engine.scenario, engine.state.round)
        # 过渡卡的选择与载荷构造和离线对手共用一份实现，避免两边挑卡口径漂移。
        turn = offline_opponent.transition_action(
            engine.scenario, engine.state, rec.my_actor, text, rec.opponent_actor
        )
        if turn is None:
            raise ApiError(
                400, "INVALID_ACTION", "当前没有可用的过渡卡，本轮未推进。",
                extra={"engine_error": "CARD_EXHAUSTED"},
            )
        action_type = turn["action_type"]
        card_id = turn["card_id"]
        card_payload = turn["card_payload"]
    flat = {
        "action_id": action_id,
        "actor": rec.my_actor,
        "card_id": card_id,
        "action_type": action_type,
        "offer_patch": offer_patch,
        "conditions": [],
        "expected_effect": "",
        "public_message": text,
    }
    if card_payload is not None:
        flat["card_payload"] = card_payload
    check_flat_schema(flat, opponent=True)
    wrapped = {
        "action": pick_action_fields(flat),
        "public_message": flat["public_message"],
    }
    warns = run_validate_action(wrapped, opponent=True)
    if accepting:
        ok, code, _ = validate_engine_action(
            copy.deepcopy(flat),
            engine.state,
            engine.scenario,
        )
        if not ok:
            raise engine_action_error(code)
    return flat, warns


def generate_opponent_turn(
    rec: SessionRecord,
    candidate_messages: list,
    runtime: RuntimeMetadata,
    engine: RulesEngine | None = None,
) -> dict:
    if rec.mode == "offline":
        # 离线对手按「场景 + 第几手 + 当前状态」推导行动，不再回放写死的 AI 治理
        # 台词。换场景（芯片 / DST / 之后新增）不需要改这里，也不需要联网。
        # 传 state 是为了遵守响应闭包：窗口不属于对手时只能走过渡卡。
        state = engine.state if engine is not None else rec.engine.state
        return offline_opponent.build_offline_turn(
            rec.engine.scenario, runtime.offline_cursor, state, rec.opponent_actor
        )
    try:
        obj, _, _ = neg.call_with_retry(
            list(candidate_messages), rec.system_prompt, rec.model_options
        )
    except neg.ModelTimeout:
        # 超时不是模型不可用：504 且明确告诉前端“本次未提交、可原样重试”。
        # 绝不能让它变成 SystemExit——那会把整个 uvicorn 进程带走。
        raise ApiError(504, "TIMEOUT", TIMEOUT_DETAIL, extra={"engine_error": "MODEL_TIMEOUT"})
    except SystemExit:
        raise ModelUnavailable()
    except Exception:
        raise ModelUnavailable()
    if obj is None:
        raise ModelUnavailable()
    return obj


def normalize_opponent_turn(raw_obj: Any, rec: SessionRecord, action_id: str) -> tuple[dict, list, dict]:
    if not isinstance(raw_obj, dict):
        raise ModelUnavailable()
    obj = copy.deepcopy(raw_obj)
    action = obj.get("action")
    if not isinstance(action, dict):
        raise ModelUnavailable()
    action["action_id"] = action_id
    action["actor"] = rec.opponent_actor
    action.setdefault("card_id", None)
    action.setdefault("conditions", [])
    action.setdefault("expected_effect", "")
    flat = {k: action.get(k) for k in IDENTITY_FIELDS + ACTION_FIELDS}
    for key in OPTIONAL_ACTION_FIELDS:
        if action.get(key) is not None:
            flat[key] = action[key]
    flat["public_message"] = obj.get("public_message")
    check_flat_schema(flat, opponent=True)
    try:
        checked, warns = neg.validate_action(obj)
    except ValueError:
        raise ModelUnavailable()
    checked_action = checked["action"]
    opp_flat = {
        "action_id": checked_action["action_id"],
        "actor": checked_action["actor"],
        "card_id": checked_action["card_id"],
        "action_type": checked_action["action_type"],
        "offer_patch": checked_action["offer_patch"],
        "conditions": checked_action["conditions"],
        "expected_effect": checked_action["expected_effect"],
        "public_message": checked["public_message"].strip(),
    }
    for key in OPTIONAL_ACTION_FIELDS:
        if checked_action.get(key) is not None:
            opp_flat[key] = checked_action[key]
    return opp_flat, list(warns), checked


def repair_opponent_action(
    flat: dict, engine: RulesEngine, actor: str
) -> dict:
    """把对手模型给的行动补成引擎可接受的形状。

    背景：模型 Prompt 的行动契约里没有 card_id（卡牌是前端概念），所以模型
    说「我方先核实」「本代表发表声明」时会给出 action_type=probe/statement
    但不带卡。`negotiation_rules` 会判 `EMPTY_TURN`（probe 必须挂靠一张策略
    卡），而这一手是跟玩家已经合法的行动一起提交的，整轮都会回滚——玩家
    看到的就是「我选了核查履约能力，却提示 probe 必须挂靠一张策略卡」。

    这里只补结构性缺陷，不改模型表达的内容：
      · probe / statement 没有卡 → 按 TRANSITION_PREFERENCE 挂一张；
      · 卡在冷却 / 用尽 / 行动类型不匹配 → 换一张当前可用的同类卡；
      · 卡对了但载荷缺 target / option / text → 用公开信息和对手席位补齐；
      · 报价 / 接受 / 拒绝 / 退出本身都是 card_free 的基础行动，模型若给了
        一张不匹配或已冷却的卡（如 anchor_offer + counter_offer），丢掉卡、
        保留条款，按基础行动提交，不能因此回滚整轮。
    """
    action_type = flat.get("action_type")
    registry = negotiation_rules.load_registry()
    specs = {
        str(card.get("id")): card
        for card in registry.get("cards", [])
        if isinstance(card, dict) and card.get("id")
    }
    rows = {
        str(row.get("id")): row
        for row in negotiation_rules.available_cards(actor, engine.state, registry)
    }
    party_ids = [
        str(party.get("id"))
        for party in engine.scenario.get("parties") or []
        if isinstance(party, dict) and party.get("id")
    ]
    target = next((pid for pid in party_ids if pid != actor), None)
    if target is None and party_ids:
        target = party_ids[0]
    message = str(flat.get("public_message") or "").strip()
    payload_in = flat.get("card_payload")
    payload_in = payload_in if isinstance(payload_in, dict) else {}

    def usable(card_id: str, action: str) -> bool:
        spec = specs.get(card_id)
        row = rows.get(card_id)
        if not spec or not row or not row.get("available"):
            return False
        return action in (spec.get("action_types") or [])

    # 非过渡行动（offer / counter_offer / accept / reject / walk_away）本身
    # 就是 card_free 的合法基础行动。模型如果从历史里学会了 card_id、又给了
    # 一张不匹配或已冷却的卡（例如 anchor_offer + counter_offer），最简单且
    # 不改变其条款意图的修复是——丢掉卡，按基础行动提交。
    if action_type not in ("probe", "statement"):
        current = flat.get("card_id")
        if isinstance(current, str) and current and not usable(current, action_type):
            fixed = copy.deepcopy(flat)
            fixed["card_id"] = None
            fixed.pop("card_payload", None)
            fixed["offer_patch"] = copy.deepcopy(flat.get("offer_patch") or {})
            return fixed
        return flat

    def payload_for(spec: dict) -> dict:
        kind = (spec.get("payload") or {}).get("kind")
        name = str(spec.get("name") or spec.get("id") or "")
        if kind == "probe":
            payload: dict = {"target": target or "cn"}
            clause = payload_in.get("clause")
            if isinstance(clause, str) and clause.strip():
                payload["clause"] = clause.strip()[:120]
            return payload
        if kind == "procedure":
            option = payload_in.get("option") or (
                f"{name}：{message[:40]}" if message else name
            )
            return {"option": str(option)[:200]}
        if kind == "commitment":
            text = payload_in.get("text") or message or f"{name}：我方就当前议题作出公开承诺。"
            payload = {"text": str(text)[:300]}
            condition = payload_in.get("condition")
            if isinstance(condition, str) and condition.strip():
                payload["condition"] = condition.strip()[:200]
            return payload
        return {}

    def rebuilt(card_id: str, next_type: str | None = None) -> dict:
        spec = specs[card_id]
        fixed = copy.deepcopy(flat)
        fixed["action_type"] = next_type or action_type
        fixed["card_id"] = card_id
        fixed["offer_patch"] = {}
        fixed["card_payload"] = payload_for(spec)
        return fixed

    # 1) 模型自己带了可用且类型匹配的卡：只修载荷。
    current = flat.get("card_id")
    if isinstance(current, str) and usable(current, action_type):
        return rebuilt(current)

    # 2) 换一张同类型的可用过渡卡。
    for card_id in offline_opponent.TRANSITION_PREFERENCE:
        if usable(card_id, action_type):
            return rebuilt(card_id)

    # 3) 同类卡全在冷却 / 用尽：保留表态语义，改用另一类过渡卡的行动类型。
    for card_id in offline_opponent.TRANSITION_PREFERENCE:
        spec = specs.get(card_id)
        row = rows.get(card_id)
        if spec and row and row.get("available"):
            fallback_type = (spec.get("action_types") or ["statement"])[0]
            return rebuilt(card_id, fallback_type)

    # 4) 一张过渡卡都不可用：原样交回引擎，让上层走重试 / 报错。
    return flat


def sync_opponent_checked(checked: dict, fixed: dict) -> None:
    """把修复后的行动同步回模型对话历史。

    只同步 action_type / offer_patch 这类模型自己也会输出的字段；card_id 与
    card_payload 是前端/规则层概念，Prompt 契约里没有，写回历史会让模型在
    下一轮模仿输出 card_id，反而制造「anchor_offer + counter_offer」这类
    卡牌与行动类型不匹配的脏数据。
    """
    action = checked.get("action") if isinstance(checked, dict) else None
    if not isinstance(action, dict):
        return
    if action.get("action_type") != fixed.get("action_type"):
        action["action_type"] = fixed.get("action_type")
    if (action.get("offer_patch") or {}) != (fixed.get("offer_patch") or {}):
        action["offer_patch"] = copy.deepcopy(fixed.get("offer_patch") or {})
    action.pop("card_id", None)
    action.pop("card_payload", None)


def engine_action_error(
    code: str | None,
    engine: RulesEngine | None = None,
    engine_detail: str | None = None,
) -> ApiError:
    """引擎码 → 对外六码；原始码一律放进 engine_error。

    映射表没覆盖到的引擎码归 INVALID_ACTION（不发明第七个对外码）。
    引擎自己的 detail 优先（例如「X 触碰 cn 红线」），否则退回码表文案——
    只说「方案触碰红线」等于让玩家自己猜是哪条，没法修。
    """
    if code is None:
        return ApiError(500, "INTERNAL_ERROR", SESSION_RECORD_ERROR_DETAIL)
    api_code = ENGINE_ERROR_TO_API.get(code, "INVALID_ACTION")
    status_code = API_ERROR_STATUS[api_code]
    detail = (engine_detail or "").strip() or ENGINE_ERRORS.get(
        code, "规则引擎拒绝了该行动，本轮未推进。"
    )
    extra: dict = {"engine_error": code}
    if api_code == "VERSION_CONFLICT" and engine is not None:
        # 六码契约要求 VERSION_CONFLICT 带顶层 version（行动数口径）。
        extra["version"] = action_event_count(engine.public_state(MY_ACTOR)["public_events"])
    return ApiError(status_code, api_code, detail, extra=extra)


def submit_engine_action(engine: RulesEngine, flat: dict) -> list:
    # 身份收口走 C 侧 submit_for（强制 actor=viewer，丢弃客户端自带 actor），
    # 与 adapt_client_action 的 flat["actor"] = rec.my_actor 同一口径。
    ok, code, engine_detail, events = submit_for(engine, flat["actor"], copy.deepcopy(flat))
    if ok:
        return events
    raise engine_action_error(code, engine, engine_detail)


def build_clause_board(engine: RulesEngine, viewer: str) -> list[dict]:
    """给对手模型看的条款板：合法取值范围 / 选项 + 当前取值。

    此前每轮 user 消息只有 round / indexes / 用户发言，模型不知道数值条款的范围，
    曾把展示字符串「800TFLOPS(FP16)」写进 option，被引擎判 VALUE_OUT_OF_RANGE。
    注意这里读的是引擎场景（`engine.scenario`），不是 `public_state`——
    引擎的公开状态里没有条款定义，条款投影是 API 层另外拼的。
    """
    plan = engine_effective_plan(engine.state, engine.scenario)
    board: list[dict] = []
    for clause in engine.scenario.get("clauses") or []:
        item: dict = {"name": clause.get("name"), "type": clause.get("type")}
        if clause.get("unit"):
            item["unit"] = clause["unit"]
        if clause.get("type") == "numeric":
            span = clause.get("range") or []
            item["range"] = {
                "min": span[0] if len(span) > 0 else None,
                "max": span[1] if len(span) > 1 else None,
                "step": clause.get("step"),
            }
        else:
            item["options"] = [
                option.get("id") for option in clause.get("options") or []
            ]
        current = (plan.get(clause.get("name")) or {}).get("option")
        if current is not None:
            item["current"] = current
        board.append(item)
    return board


def opponent_repair_hint(error: ApiError, board: list[dict]) -> str:
    """对手动作被引擎拒绝后追加的纠正提示（只用于重试，不写入会话历史）。"""
    engine_error = (error.extra or {}).get("engine_error") or "INVALID_ACTION"
    return json.dumps(
        {
            "correction": f"你上一次的 action 被规则引擎拒绝：{engine_error}（{error.detail}）",
            "rules": "数值型条款的 option 必须是数字，不能带单位或文字；"
            "枚举型必须是 option_id。条款名必须与下列完全一致。",
            "clauses": board,
            "instruction": "请据此重新输出一个合法的 JSON 行动，格式与之前一致。",
        },
        ensure_ascii=False,
    )


def set_auto_fields(
    rec: SessionRecord,
    status: AutoStatus,
    terminal_type: str | None,
    error: AutoError | None,
) -> None:
    with rec.state_lock:
        rec.auto_status = status
        rec.auto_terminal_type = terminal_type
        rec.auto_last_error = error


def mark_auto_persistence_error(rec: SessionRecord) -> None:
    fact_status, fact_terminal, facts_valid = engine_record_facts(rec.engine)
    terminal_type = fact_terminal if facts_valid and fact_status == "ended" else None
    set_auto_fields(
        rec,
        "error",
        terminal_type,
        AutoError("AUTO_PERSISTENCE_FAILED", AUTO_ERROR_PERSISTENCE_DETAIL),
    )


def pause_auto_or_error(
    rec: SessionRecord,
    engine: RulesEngine,
    runtime: RuntimeMetadata,
    ledger: dict,
    error: AutoError,
) -> None:
    try:
        persist_session(rec, engine, runtime, ledger, "paused", None, error)
    except Exception:
        mark_auto_persistence_error(rec)
        raise internal_api_error()
    set_auto_fields(rec, "paused", None, error)


def fail_auto_system(
    rec: SessionRecord,
    engine: RulesEngine,
    runtime: RuntimeMetadata,
    ledger: dict,
) -> None:
    error = invalid_auto_error()
    try:
        persist_session(rec, engine, runtime, ledger, "error", None, error)
    except Exception:
        mark_auto_persistence_error(rec)
    else:
        set_auto_fields(rec, "error", None, error)
    raise internal_api_error()


def check_auto_gate(rec: SessionRecord, engine: RulesEngine) -> None:
    fact_status, fact_terminal, facts_valid = engine_record_facts(engine)
    if rec.auto_status == "error":
        raise ApiError(409, "AUTO_STATUS_ERROR", AUTO_STATUS_ERROR_DETAIL)
    if facts_valid and fact_status == "ended":
        if (
            rec.auto_status == "done"
            and rec.auto_terminal_type == fact_terminal
            and rec.auto_last_error is None
        ):
            raise ApiError(
                409,
                "ROUND_LOCKED",
                PHASE_CLOSED_DETAIL,
                extra={
                    "engine_error": "PHASE_CLOSED",
                    "auto_status": "done",
                    "current_round": engine.state.round,
                    "terminal_type": fact_terminal,
                },
            )
        set_auto_fields(rec, "error", fact_terminal, invalid_auto_error())
        raise ApiError(409, "AUTO_STATUS_ERROR", AUTO_STATUS_ERROR_DETAIL)
    if not facts_valid or rec.auto_status == "done":
        set_auto_fields(rec, "error", None, invalid_auto_error())
        raise ApiError(409, "AUTO_STATUS_ERROR", AUTO_STATUS_ERROR_DETAIL)
    if rec.auto_status != "paused":
        set_auto_fields(rec, "error", None, invalid_auto_error())
        raise ApiError(409, "AUTO_STATUS_ERROR", AUTO_STATUS_ERROR_DETAIL)


def is_ordinary_auto_error(exc: ApiError) -> bool:
    # 业务性失败（含模型超时）→ pause；只有内部/持久化故障才标 error。
    return exc.status_code < 500 or exc.error in ("MODEL_UNAVAILABLE", "TIMEOUT")


def auto_error_for(exc: ApiError) -> AutoError:
    """auto_last_error 记底层原因：引擎码优先，其次才是对外码。"""
    code = exc.error
    if isinstance(exc.extra, dict) and isinstance(exc.extra.get("engine_error"), str):
        code = exc.extra["engine_error"]
    return AutoError(code, exc.detail)


def can_accept_now(engine: RulesEngine, actor: str) -> bool:
    """双方最新报价都已存在，且引擎的 accept 前置已通过。

    （13:xx 起回合粒度改为「一手一回合」，轮次推进不再调用这个判定；
    保留它作为规则查询工具，别再把它接回 run_turn 的推进条件。）

    这是回合结束条件 c) 的实现口径（11/19 D 确认）：真实引擎里报价
    version 全局递增，同一 version 只会挂一条 Offer，双方
    latest_offer.version 永远不同；能用真实状态表达的「可以 accept」
    只能是「引擎当前允许 accept」。
    """
    public = engine.public_state(actor)
    if public["status"] != "active":
        return False
    parties = {
        party.get("id")
        for party in engine.scenario.get("parties") or []
        if isinstance(party, dict) and isinstance(party.get("id"), str)
    }
    have_offer = {
        offer.get("actor")
        for offer in public["offers"]
        if isinstance(offer, dict)
    }
    if not parties or not parties <= have_offer:
        return False
    rules = engine.scenario.get("terminal_rules", {}) or {}
    partial_allowed = rules.get("partial_agreement_allowed", True) is not False
    allow_open = rules.get("allow_accept_with_open_issues") is True
    requires_full = not partial_allowed or (
        not allow_open and rules.get("accept_requires_no_open_issues", True)
    )
    return not requires_full or not public["open_issues"]


def run_turn(
    rec: SessionRecord,
    payload: Any = None,
    auto: bool = False,
    idempotency_key: str | None = None,
) -> dict:
    action_payload = payload
    client_action_id = None
    base_version = None
    if not auto:
        action_payload, client_action_id, base_version = extract_transport_fields(
            payload, idempotency_key
        )
    if not rec.mutation_lock.acquire(blocking=False):
        raise ApiError(
            409, "SESSION_BUSY",
            "本会话有另一轮正在处理，请稍后重试；本次未推进。",
            extra={"retry_after": 1},
        )
    auto_started = False
    business_active = False
    try:
        if not auto:
            cached = rec.idempotency_ledger.get(client_action_id)
            if cached is not None:
                return copy.deepcopy(cached)
        with rec.state_lock:
            engine = rec.engine
            runtime = rec.runtime
            ledger = copy.deepcopy(rec.idempotency_ledger)
            hands_used = rec.my_hands_in_round
        # 终局锁必须在卡牌/行动校验之前：否则卡牌层可能先返回
        # SELF_REVISION_LOCKED 等 400，终局后仍被当成“普通非法行动”。
        if not auto and (engine.state.status != "active" or engine.state.phase == "ended"):
            raise ApiError(
                409, "ROUND_LOCKED",
                ENGINE_ERRORS.get("PHASE_CLOSED", "谈判已结束，不能再提交行动。"),
                extra={"engine_error": "PHASE_CLOSED"},
            )
        if auto:
            check_auto_gate(rec, engine)
            try:
                persist_session(
                    rec,
                    engine,
                    runtime,
                    ledger,
                    "running",
                    None,
                    None,
                )
            except session_store.SessionStoreCommitUnknown:
                mark_auto_persistence_error(rec)
                raise internal_api_error()
            except Exception:
                pause_auto_or_error(
                    rec,
                    engine,
                    runtime,
                    ledger,
                    AutoError("AUTO_PERSISTENCE_FAILED", AUTO_PAUSED_PERSISTENCE_DETAIL),
                )
                raise internal_api_error()
            auto_started = True
            set_auto_fields(rec, "running", None, None)
            business_active = True
        candidate = restore_engine(engine)
        budget = scenario_budget(candidate.scenario)
        # 引擎侧不能被 AP 挡住：引擎 action_points 是双方共享、每手 -1，
        # 一次 /action 提交我方 + 对手两手，所以铺满到 2×我方手数。
        candidate.state.action_points = 2 * budget
        if not auto:
            # base_version 与顶层 version 同一口径：已提交行动数。
            # 报价版本（current_version）只在报价类行动时 +1，不能当基线。
            current_state = project_engine_state(rec, candidate, runtime)
            if base_version != current_state["version"]:
                raise ApiError(
                    409, "VERSION_CONFLICT",
                    "客户端基线版本与服务端当前版本不一致，请按 current_state 刷新后重试，本轮未推进。",
                    extra={
                        "current_state": current_state,
                        "version": current_state["version"],
                    },
                )
        current_round = candidate.public_state(MY_ACTOR)["round"]
        my_id = make_action_id(runtime.action_seq + 1)
        opp_id = make_action_id(runtime.action_seq + 2)
        if auto:
            my_flat, my_warns = build_auto_action(rec, candidate, my_id)
            origin = "auto_player"
        else:
            my_flat, my_warns = adapt_client_action(action_payload, rec, my_id)
            origin = "human"
        submit_engine_action(candidate, my_flat)
        candidate_meta = runtime.action_meta + ((my_id, origin, tuple(my_warns)),)
        candidate_seq = runtime.action_seq + 1
        candidate_cursor = runtime.offline_cursor
        # 条款板要在我方行动提交之后取，这样对手看到的是最新局面。
        clause_board = build_clause_board(candidate, MY_ACTOR)
        user_msg = neg.build_user_message(
            current_round,
            rec.initial_indexes,
            my_flat["public_message"],
            clause_board,
        )
        candidate_messages = list(runtime.messages) + [
            {"role": "user", "content": user_msg}
        ]
        if candidate.public_state(MY_ACTOR)["status"] != "ended":
            raw_opp = generate_opponent_turn(rec, candidate_messages, runtime, candidate)
            opp_flat, opp_warns, opp_checked = normalize_opponent_turn(raw_opp, rec, opp_id)
            repaired = repair_opponent_action(opp_flat, candidate, rec.opponent_actor)
            if repaired is not opp_flat:
                sync_opponent_checked(opp_checked, repaired)
                opp_flat = repaired
            try:
                submit_engine_action(candidate, opp_flat)
            except ApiError as first_error:
                # 对手（模型）给出了引擎不接受的动作：带纠正提示重试一次。
                # 仍失败则抛回原始错误，保留「engine_error 可见」的既有契约。
                repair_messages = list(candidate_messages) + [
                    {
                        "role": "user",
                        "content": opponent_repair_hint(first_error, clause_board),
                    }
                ]
                raw_opp = generate_opponent_turn(rec, repair_messages, runtime, candidate)
                opp_flat, opp_warns, opp_checked = normalize_opponent_turn(
                    raw_opp, rec, opp_id
                )
                repaired = repair_opponent_action(opp_flat, candidate, rec.opponent_actor)
                if repaired is not opp_flat:
                    sync_opponent_checked(opp_checked, repaired)
                    opp_flat = repaired
                try:
                    submit_engine_action(candidate, opp_flat)
                except ApiError:
                    raise first_error
            assistant_obj = {k: v for k, v in opp_checked.items() if not k.startswith("_")}
            candidate_messages.append(
                {"role": "assistant", "content": json.dumps(assistant_obj, ensure_ascii=False)}
            )
            candidate_meta += ((opp_id, "opponent_ai", tuple(opp_warns)),)
            candidate_seq += 1
            candidate_cursor += 1 if rec.mode == "offline" else 0
        # 一次 /action = 我方一手 + 对手一手 = 一个回合（演示口径，13:xx 起生效）：
        # 提交成功就 next_round，不再攒满 action_points 手数才换回合。
        # 终局时 next_round 自己不动轮次，所以这里只用它推进「还活着」的对局。
        # 副作用：一手即一回合，action_points_left 每手都回满（= 预算）。
        round_before = candidate.state.round
        candidate.next_round()
        if candidate.state.round != round_before:
            # next_round 把引擎 AP 重置回场景值；新回合仍须铺满 2×预算。
            candidate.state.action_points = 2 * budget
        # 11/23：突发事件卡。一手一回合，所以每回合只在这里抽一次。
        # 结算走 apply_index_changes（source=event:<id>），指数变化、回放、
        # 分叉全由引擎自己带出去，API 不另存事件表。
        # 抽不中 / 已到上限 / 谈判已结束时返回 None，对本轮零影响。
        neg_events.maybe_fire(candidate, rec.my_actor, rec.opponent_actor)
        hands_used = 0
        new_runtime = RuntimeMetadata(
            messages=tuple(candidate_messages),
            offline_cursor=candidate_cursor,
            action_seq=candidate_seq,
            action_meta=candidate_meta,
        )
        fact_status, fact_terminal, facts_valid = engine_record_facts(candidate)
        if not facts_valid:
            raise ApiError(500, "INTERNAL_ERROR", SESSION_RECORD_ERROR_DETAIL)
        if fact_status == "ended":
            final_auto_status = "done"
            final_terminal_type = fact_terminal
            final_auto_error = None
        elif auto:
            final_auto_status = "paused"
            final_terminal_type = None
            final_auto_error = None
        else:
            final_auto_status = rec.auto_status
            final_terminal_type = rec.auto_terminal_type
            final_auto_error = rec.auto_last_error
        state = project_engine_state(rec, candidate, new_runtime, hands_used)
        json.dumps(state, ensure_ascii=False)
        new_ledger = copy.deepcopy(ledger)
        if not auto:
            new_ledger[client_action_id] = copy.deepcopy(state)
        business_active = False
        try:
            persist_session(
                rec,
                candidate,
                new_runtime,
                new_ledger,
                final_auto_status,
                final_terminal_type,
                final_auto_error,
                hands_used,
            )
        except session_store.SessionStoreCommitUnknown:
            mark_auto_persistence_error(rec)
            raise internal_api_error()
        except Exception:
            if auto:
                pause_auto_or_error(
                    rec,
                    engine,
                    runtime,
                    ledger,
                    AutoError("AUTO_PERSISTENCE_FAILED", AUTO_PAUSED_PERSISTENCE_DETAIL),
                )
            raise internal_api_error()
        with rec.state_lock:
            rec.engine = candidate
            rec.runtime = new_runtime
            rec.idempotency_ledger = new_ledger
            rec.auto_status = final_auto_status
            rec.auto_terminal_type = final_terminal_type
            rec.auto_last_error = final_auto_error
            rec.my_hands_in_round = hands_used
        return state
    except ApiError as exc:
        if auto and business_active:
            business_active = False
            if is_ordinary_auto_error(exc):
                pause_auto_or_error(
                    rec,
                    engine,
                    runtime,
                    ledger,
                    auto_error_for(exc),
                )
                raise
            fail_auto_system(rec, engine, runtime, ledger)
        raise
    except Exception:
        if auto and business_active:
            business_active = False
            pause_auto_or_error(
                rec,
                engine,
                runtime,
                ledger,
                AutoError("INTERNAL_ERROR", INTERNAL_ERROR_DETAIL),
            )
            raise internal_api_error()
        if auto and auto_started:
            mark_auto_persistence_error(rec)
        raise internal_api_error()
    finally:
        rec.mutation_lock.release()


class CreateSessionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    scenario_id: str
    agent: str
    scenario_path: str | None = None


class ForkRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    at_version: int | None = None
    at_action_id: str | None = None


class VoteRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    party: str
    vote: Literal["yes", "no", "abstain"]
    client_action_id: str | None = None
    base_version: int | None = None


class SignRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    party: str
    version: int


class SideTalkRequest(BaseModel):
    """暗线 / 私下沟通。from 是 Python 关键字，用 alias 接收。"""

    model_config = ConfigDict(extra="forbid", populate_by_name=True)
    from_: str = Field(alias="from")
    to: str
    kind: Literal["secret", "whisper"] = "secret"
    text: str
    terms: list[dict] = Field(default_factory=list)
    client_action_id: str | None = None
    base_version: int | None = None


app = FastAPI(title="谈判 HTTP API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(ApiError)
async def api_error_handler(request: Request, exc: ApiError) -> JSONResponse:
    content = {"error": exc.error, "detail": exc.detail}
    if exc.extra:
        content.update(exc.extra)
    # VERSION_CONFLICT 的 current_state 与 GET /state 走同一个投影模型，
    # 否则错误体里会少掉响应模型补的可空字段（如 evidence.quote），
    # 前端换基线时会看到两份“看起来不一样”的状态。
    if isinstance(content.get("current_state"), dict):
        try:
            content["current_state"] = StateProjection.model_validate(
                content["current_state"]
            ).model_dump(mode="json", exclude_unset=True)
        except Exception:
            pass
    return JSONResponse(status_code=exc.status_code, content=content)


@app.exception_handler(RequestValidationError)
async def validation_error_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    errors = exc.errors()
    for err in errors:
        if err.get("type") == "json_invalid":
            return JSONResponse(
                status_code=400,
                content={"error": "INVALID_JSON", "detail": "请求体不是合法 JSON。"},
            )
    parts = []
    for err in errors[:3]:
        loc = ".".join(str(x) for x in err.get("loc", []) if x != "body") or "请求体"
        err_type = err.get("type", "")
        if err_type == "missing":
            parts.append(f"缺少字段 {loc}")
        elif err_type == "extra_forbidden":
            parts.append(f"存在不允许的额外字段 {loc}")
        elif err_type == "string_type":
            parts.append(f"字段 {loc} 必须是字符串")
        else:
            parts.append(f"字段 {loc} 不合法（{err.get('msg', '')}）")
    detail = "；".join(parts) if parts else "请求参数校验失败"
    return JSONResponse(
        status_code=422,
        content={"error": "INVALID_REQUEST", "detail": detail + "。"},
    )


@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request: Request, exc: StarletteHTTPException) -> JSONResponse:
    if exc.status_code == 404:
        return JSONResponse(
            status_code=404,
            content={"error": "NOT_FOUND", "detail": "请求的路径不存在。"},
        )
    if exc.status_code == 405:
        return JSONResponse(
            status_code=405,
            content={"error": "METHOD_NOT_ALLOWED", "detail": "该路径不支持此 HTTP 方法。"},
            headers=getattr(exc, "headers", None),
        )
    return JSONResponse(
        status_code=exc.status_code,
        content={"error": "HTTP_ERROR", "detail": str(exc.detail)},
        headers=getattr(exc, "headers", None),
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    # 对外只回笼统文案；栈打到 stderr，否则真机上一个 500 完全没法查。
    traceback.print_exception(type(exc), exc, exc.__traceback__)
    return JSONResponse(
        status_code=500,
        content={"error": "INTERNAL_ERROR", "detail": "服务内部错误，请稍后重试。"},
    )


@app.get("/")
def health() -> dict:
    # mode 让前端在建局前就能判断「有没有 Key」：起手式选「自动推演」时，
    # 没 Key 就改播引擎录制的一局（离线对手的 auto_step 也能跑，但没有报价板的
    # 导演脚本可看，评审看到的是一手一手的自动结算，不如回放清楚）。
    return {"status": "ok", "mode": detect_mode()}


@app.get("/tts")
def tts_status() -> dict:
    """AI 语音合成状态探针。

    前端启动时探测一次：只有明确返回 mode=ai 才切到通道 B；未配置凭证、
    请求失败等任何异常都静默使用浏览器系统音色，不阻断谈判主流程。
    """
    app_id = os.getenv("VOLC_TTS_APPID") or os.getenv("VOLCENGINE_TTS_APPID")
    token = os.getenv("VOLC_TTS_TOKEN") or os.getenv("VOLCENGINE_TTS_TOKEN")
    enabled = bool(app_id and token)
    return {
        "mode": "ai" if enabled else "system",
        "available": enabled,
        "provider": "volcengine-seed-tts",
        "reason": "" if enabled else "未配置 VOLC_TTS_APPID / VOLC_TTS_TOKEN，自动使用浏览器系统音色。",
    }


@app.post("/tts")
async def tts_synthesize() -> JSONResponse:
    """AI 语音合成代理（骨架）。

    endpoint、鉴权方式、音色 ID 与音频编码以火山引擎官方文档为准；当前只保证
    「未配置时明确降级」，前端收到非 2xx 会静默改用系统音色。
    """
    app_id = os.getenv("VOLC_TTS_APPID") or os.getenv("VOLCENGINE_TTS_APPID")
    token = os.getenv("VOLC_TTS_TOKEN") or os.getenv("VOLCENGINE_TTS_TOKEN")
    if not (app_id and token):
        return JSONResponse(
            status_code=503,
            content={
                "error": "TTS_NOT_CONFIGURED",
                "mode": "system",
                "detail": "未配置火山语音凭证，自动降级到系统音色。",
            },
        )
    return JSONResponse(
        status_code=501,
        content={
            "error": "TTS_NOT_IMPLEMENTED",
            "mode": "system",
            "detail": "火山鉴权与音色映射待按官方文档接入。",
        },
    )


@app.post(
    "/session",
    response_model=StateProjection,
    response_model_exclude_unset=True,
    responses={
        400: {"model": ErrorEnvelope, "description": "场景或对手不合法"},
        422: {"model": ErrorEnvelope, "description": "请求体校验失败"},
    },
)
def create_session_endpoint(req: CreateSessionRequest) -> dict:
    return create_session(req)


# ---------------------------------------------------------------------------
# 按议题现生成场景（起手式里没有现成场景数据的那几个议题）
#
# 编译器属于 B（scenario agent v2）。这里只做三件事：延迟导入、把生成的场景
# 落到 runtime/compiled/、用同一个 create_session 建会话。离线/无 Key 时
# compile_scenario 会抛 stage="llm" 的错，统一变成 503，前端据此提示改用固定场景。
# ---------------------------------------------------------------------------
SCENARIO_AGENT_DIR = BASE_DIR / "scenario agent v2"
COMPILED_DIR = BASE_DIR / "runtime" / "compiled"

COMPILE_ERRORS = {
    422: {"model": ErrorEnvelope, "description": "议题没有可谈区间（SCENARIO_NOT_NEGOTIABLE）"},
    503: {"model": ErrorEnvelope, "description": "场景编译器不可用或缺模型 Key（SCENARIO_COMPILE_FAILED）"},
}


class CompileSessionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    topic: str
    agent: str = "us"


def _ensure_scenario_agent_importable() -> None:
    """让 `agent.scenario` 能被导入。

    坑：引擎目录里也有一个 `agent` 包（`agent/audit`），而且它先被引擎导入，
    于是 `sys.modules['agent'].__path__` 被钉在引擎目录上，光加 sys.path 没用。
    这里把 B 的 `agent/` 目录追加进同一个包的 __path__，两个包共存。
    """
    extra = str(SCENARIO_AGENT_DIR / "agent")
    if str(SCENARIO_AGENT_DIR) not in sys.path:
        sys.path.insert(0, str(SCENARIO_AGENT_DIR))
    try:
        import agent as agent_pkg  # noqa: F401 - 只是为了拿到已加载的包对象
    except ImportError:
        return
    package_path = getattr(agent_pkg, "__path__", None)
    if package_path is not None and extra not in list(package_path):
        package_path.append(extra)


def _compile_fallback_extra() -> dict:
    """编译失败时随错误一起给前端一个可用的内置场景 id。

    前端拿到就退回默认芯片场景并把话说明白（「该议题暂无内置场景」），
    比直接甩一句「场景搭建失败」体面——评审点任何议题都还能继续演。
    """
    default_id = default_scenario_id()
    return {"fallback_scenario_id": default_id} if default_id else {}


def compile_scenario_for_topic(topic: str) -> dict:
    text = (topic or "").strip()
    if not text:
        raise ApiError(422, "INVALID_TOPIC", "topic 不能为空。")
    _ensure_scenario_agent_importable()
    try:
        from agent.scenario.compiler import ScenarioCompileError, compile_scenario
    except Exception as exc:  # 包缺失、依赖缺失都归到这里
        raise ApiError(
            503, "SCENARIO_AGENT_UNAVAILABLE",
            f"场景编译器不可用：{type(exc).__name__}。",
            extra=_compile_fallback_extra(),
        )
    try:
        result = compile_scenario(text, mode="auto")
    except ScenarioCompileError as exc:
        status = 503 if getattr(exc, "stage", "") == "llm" else 422
        extra = {"fail_reason": "场景生成失败，请改用固定议题"}
        if status == 503:
            extra.update(_compile_fallback_extra())
        raise ApiError(
            status, "SCENARIO_COMPILE_FAILED", str(exc),
            extra=extra,
        )
    if result.scenario is None:
        raise ApiError(
            422, "SCENARIO_NOT_NEGOTIABLE",
            "该议题算下来没有可谈区间，换一个更具体的说法再试。",
            extra={"fail_reason": "没有可谈区间"},
        )
    return result.scenario.to_dict()


@app.post(
    "/session/compile",
    response_model=StateProjection,
    response_model_exclude_unset=True,
    responses=COMPILE_ERRORS,
)
def compile_session_endpoint(req: CompileSessionRequest) -> dict:
    scenario = compile_scenario_for_topic(req.topic)
    scenario_id = scenario.get("scenario_id")
    if not isinstance(scenario_id, str) or not scenario_id:
        raise ApiError(422, "SCENARIO_COMPILE_FAILED", "生成的场景缺少 scenario_id。")
    COMPILED_DIR.mkdir(parents=True, exist_ok=True)
    path = COMPILED_DIR / f"{scenario_id}-{uuid.uuid4().hex[:8]}.json"
    try:
        path.write_text(json.dumps(scenario, ensure_ascii=False, indent=2), encoding="utf-8")
    except OSError as exc:
        raise ApiError(500, "INTERNAL_ERROR", f"场景落盘失败：{exc}")
    return create_session(
        CreateSessionRequest(
            scenario_id=scenario_id,
            agent=req.agent,
            scenario_path=str(path),
        )
    )


# B 的场景服务（列表 / 详情 / 自检 / 依据检索）挂在 /api 前缀下，编译走上面的
# /session/compile。挂不上只影响 /api/*，不影响主接口，所以吞掉异常只打日志。
def _mount_scenario_router() -> None:
    _ensure_scenario_agent_importable()
    try:
        from agent.scenario.api import create_router

        app.include_router(create_router())
    except Exception as exc:  # noqa: BLE001 - 场景服务是可选的
        print(f"[warn] 场景 API 未挂载：{type(exc).__name__}: {exc}", file=sys.stderr)


_mount_scenario_router()


@app.get(
    "/session/{session_id}/state",
    response_model=StateProjection,
    response_model_exclude_unset=True,
    responses={404: {"model": ErrorEnvelope, "description": "会话不存在"}},
)
def state_endpoint(session_id: str) -> dict:
    return project_state(get_session(session_id))


@app.post(
    "/session/{session_id}/vote",
    response_model=StateProjection,
    response_model_exclude_unset=True,
    responses={
        400: {"model": ErrorEnvelope, "description": "INVALID_PARTY / INVALID_VOTE"},
        404: {"model": ErrorEnvelope, "description": "SESSION_NOT_FOUND"},
        409: {"model": ErrorEnvelope, "description": "VERSION_CONFLICT / PHASE_CLOSED"},
        429: {"model": ErrorEnvelope, "description": "SESSION_BUSY"},
    },
)
def vote_endpoint(session_id: str, req: VoteRequest) -> dict:
    return cast_vote(
        get_session(session_id),
        req.party,
        req.vote,
        req.client_action_id,
        req.base_version,
    )


@app.post(
    "/session/{session_id}/sign",
    response_model=StateProjection,
    response_model_exclude_unset=True,
    responses={
        400: {"model": ErrorEnvelope, "description": "INVALID_PARTY"},
        404: {"model": ErrorEnvelope, "description": "SESSION_NOT_FOUND"},
        409: {"model": ErrorEnvelope, "description": "VERSION_CONFLICT / ALREADY_SIGNED / PHASE_CLOSED"},
        429: {"model": ErrorEnvelope, "description": "SESSION_BUSY"},
    },
)
def sign_endpoint(session_id: str, req: SignRequest) -> dict:
    return sign_agreement(get_session(session_id), req.party, req.version)


@app.post(
    "/session/{session_id}/side_talk",
    responses={
        400: {"model": ErrorEnvelope, "description": "INVALID_PARTY / INVALID_SIDE_TALK / EMPTY_TEXT"},
        403: {"model": ErrorEnvelope, "description": "NOT_PARTICIPANT"},
        404: {"model": ErrorEnvelope, "description": "SESSION_NOT_FOUND"},
        409: {"model": ErrorEnvelope, "description": "VERSION_CONFLICT / ROUND_LOCKED"},
        429: {"model": ErrorEnvelope, "description": "SESSION_BUSY"},
    },
)
def side_talk_endpoint(session_id: str, req: SideTalkRequest) -> dict:
    """记录一条暗线 / 私下沟通；只对参与方可见，不改指数与条款。"""
    return record_side_talk(get_session(session_id), req)


@app.post(
    "/session/{session_id}/fork",
    response_model=StateProjection,
    response_model_exclude_unset=True,
    responses={
        400: {"model": ErrorEnvelope, "description": "at_version / at_action_id 不一致"},
        404: {"model": ErrorEnvelope, "description": "SESSION_NOT_FOUND"},
        409: {"model": ErrorEnvelope, "description": "VERSION_CONFLICT（该版本没有可用快照）"},
        422: {"model": ErrorEnvelope, "description": "INVALID_REQUEST"},
    },
)
def fork_endpoint(session_id: str, req: ForkRequest, request: Request) -> dict:
    return fork_session(
        get_session(session_id),
        req.at_version,
        req.at_action_id,
        request.headers.get(IDEMPOTENCY_HEADER),
    )


@app.get(
    "/session/{session_id}/compare",
    responses={
        400: {"model": ErrorEnvelope, "description": "两支会话不同源"},
        404: {"model": ErrorEnvelope, "description": "SESSION_NOT_FOUND"},
    },
)
def compare_endpoint(session_id: str, other: str) -> dict:
    return compare_sessions(get_session(session_id), get_session(other))


@app.post(
    "/session/{session_id}/takeover",
    response_model=AutoStatusResponse,
    responses={
        404: {"model": ErrorEnvelope, "description": "SESSION_NOT_FOUND"},
        409: {"model": AutoStatusResponse, "description": "SESSION_BUSY"},
    },
)
def takeover_endpoint(session_id: str) -> AutoStatusResponse:
    return takeover_session(get_session(session_id))


@app.get("/session/{session_id}/auto_status")
def auto_status_endpoint(session_id: str) -> AutoStatusResponse:
    return project_auto_status(get_session(session_id))


@app.post(
    "/session/{session_id}/action",
    response_model=StateProjection,
    response_model_exclude_unset=True,
    responses={
        400: {"model": ActionErrorResponse, "description": "INVALID_ACTION / INVALID_REQUEST"},
        404: {"model": ErrorEnvelope, "description": "SESSION_NOT_FOUND"},
        409: {"model": ActionErrorResponse, "description": "ROUND_LOCKED / VERSION_CONFLICT / SESSION_BUSY"},
        422: {"model": ErrorEnvelope, "description": "INVALID_REQUEST"},
        503: {"model": ActionErrorResponse, "description": "MODEL_UNAVAILABLE"},
        504: {"model": ActionErrorResponse, "description": "TIMEOUT"},
    },
)
async def action_endpoint(session_id: str, request: Request) -> dict:
    rec = get_session(session_id)
    try:
        payload = await request.json()
    except json.JSONDecodeError:
        raise ApiError(400, "INVALID_JSON", "请求体不是合法 JSON。")
    idempotency_key = request.headers.get(IDEMPOTENCY_HEADER)
    return await run_in_threadpool(run_turn, rec, payload, False, idempotency_key)


@app.post(
    "/session/{session_id}/auto_step",
    response_model=StateProjection,
    response_model_exclude_unset=True,
    responses={
        404: {"model": ErrorEnvelope, "description": "SESSION_NOT_FOUND"},
        409: {"model": ErrorEnvelope, "description": "ROUND_LOCKED / AUTO_STATUS_ERROR / SESSION_BUSY"},
        503: {"model": ErrorEnvelope, "description": "MODEL_UNAVAILABLE"},
        504: {"model": ErrorEnvelope, "description": "TIMEOUT"},
    },
)
def auto_step_endpoint(session_id: str) -> dict:
    return run_turn(get_session(session_id), auto=True)


@app.post(
    "/session/{session_id}/debrief",
    responses={
        404: {"model": ErrorEnvelope, "description": "SESSION_NOT_FOUND"},
        409: {"model": ErrorEnvelope, "description": "DEBRIEF_NOT_AVAILABLE（带面向用户的 fail_reason）"},
        500: {"model": ErrorEnvelope, "description": "复盘生成失败（带 fail_reason）"},
    },
)
def debrief_endpoint(session_id: str) -> dict:
    rec = get_session(session_id)
    with rec.state_lock:
        engine = rec.engine
        try:
            debrief = debrief_for(engine, MY_ACTOR)
            # 对外评价唯一出口：evaluate_for 会把他方 batna / net_gain /
            # better_than_batna 置 None，禁止直出 engine.evaluate()。
            evaluation = apply_learning_performance(
                rec, engine, evaluate_for(engine, MY_ACTOR)
            )
        except IllegalDebriefAccess as exc:
            raise ApiError(
                409, "DEBRIEF_NOT_AVAILABLE", str(exc),
                extra={"fail_reason": "谈判尚未结束，复盘暂不可用"},
            )
        except Exception as exc:
            raise ApiError(
                500, "INTERNAL_ERROR", f"复盘生成失败：{type(exc).__name__}。",
                extra={"fail_reason": "复盘生成失败，请稍后重试"},
            )
    # 12/09：结局求值唯一出口已由 engine.debrief_state 写入 debrief["ending"]，
    # 这里再提到顶层，前端不必深挖。
    ending = debrief.get("ending") if isinstance(debrief, dict) else None
    result = {"debrief": debrief, "evaluation": evaluation, "ending": ending}
    json.dumps(result, ensure_ascii=False)
    return result


def _check_error(code, message, field: str | None = None, retry_round: int | None = None) -> dict:
    item = {
        "code": str(code or "INVALID_ACTION"),
        "field": field or "",
        "message": str(message or ""),
    }
    if retry_round is not None:
        item["retry_round"] = int(retry_round)
    return item


def _normalize_check_payload(payload: dict, viewer: str, action_id: str) -> dict:
    flat = {
        key: copy.deepcopy(value)
        for key, value in payload.items()
        if key not in TRANSPORT_FIELDS and key not in ("actor", "action_id")
    }
    flat["action_id"] = action_id
    flat["actor"] = viewer
    flat.setdefault("card_id", None)
    return flat


def _check_risk(flat: dict, state, scenario: dict, viewer: str) -> dict:
    action_type = flat.get("action_type")
    patch = flat.get("offer_patch") or {}
    hard: list = []
    soft: list = []
    try:
        if action_type in OFFER_ACTIONS and patch:
            plan = engine_apply_patch(engine_effective_plan(state, scenario), patch)
            touched = {name: plan[name] for name in patch if name in plan}
            hard = redline_violations(touched, scenario, parties=(viewer,))
            soft = soft_redline_violations(touched, scenario)
        elif action_type == "accept":
            plan = engine_effective_plan(state, scenario)
            hard = redline_violations(plan, scenario, parties=(viewer,))
            soft = soft_redline_violations(plan, scenario)
    except Exception:
        hard, soft = [], []
    clauses = sorted({name for name, _party in hard} | {name for name, _party in soft})
    level = "hard" if hard else ("soft" if soft else "none")
    return {"level": level, "redline": bool(hard), "clauses": clauses}


def _check_cost(flat: dict, state, viewer: str) -> dict:
    card_id = flat.get("card_id")
    cooldown = 0
    next_available = int(getattr(state, "round", 1) or 1)
    uses_left = None
    if card_id:
        card = None
        try:
            registry = negotiation_rules.load_registry()
            cards = {
                card.get("id"): card
                for card in (registry.get("cards") or [])
                if isinstance(card, dict)
            }
            card = cards.get(card_id)
        except Exception:
            card = None
        if card:
            cooldown = int(card.get("cooldown") or 0)
            last = None
            try:
                last = negotiation_rules._last_use_round(state, viewer, card_id)
            except Exception:
                last = None
            if cooldown > 0 and last is not None:
                next_available = int(last) + cooldown + 1
            limit = card.get("uses_per_game")
            if limit is not None:
                try:
                    used = negotiation_rules._use_count(state, viewer, card_id)
                except Exception:
                    used = 0
                uses_left = int(limit) - int(used)
    return {
        "action_points": 1,
        "cooldown_rounds": cooldown,
        "next_available_round": next_available,
        "uses_left": uses_left,
    }


def check_move(rec: SessionRecord, payload: dict) -> dict:
    """只读校验一次行动，和 /action 用同一套判定（schema + 卡规则 + 引擎条款）。

    不扣行动点、不推进版本、不写账本、不触发对手；错误全量返回不 fail-fast。
    """
    if not isinstance(payload, dict):
        raise ApiError(422, "INVALID_REQUEST", "请求体顶层必须是 JSON 对象。")
    viewer = rec.my_actor or rec.viewer
    supplied_actor = payload.get("actor")
    if isinstance(supplied_actor, str) and supplied_actor and supplied_actor != viewer:
        return {
            "ok": False,
            "errors": [_check_error("INVALID_ACTOR", f"只能校验自己的行动；viewer={viewer!r}。")],
            "normalized": None,
            "cost": {"action_points": 0, "cooldown_rounds": 0, "next_available_round": 0, "uses_left": None},
            "risk": {"level": "none", "redline": False, "clauses": []},
            "warnings": [],
        }
    with rec.state_lock:
        engine = rec.engine
        runtime = rec.runtime
    # 在一次性副本上判定，绝不触碰真实状态。
    candidate = restore_engine(engine)
    budget = scenario_budget(candidate.scenario)
    candidate.state.action_points = 2 * budget
    action_id = make_action_id(int(getattr(runtime, "action_seq", 0) or 0) + 900000)
    flat = _normalize_check_payload(payload, viewer, action_id)
    errors: list = []
    warnings: list = []

    # 1) 公开行动 schema：全量收集
    schema_errors = []
    try:
        for err in SCHEMA_VALIDATOR.iter_errors(flat):
            schema_errors.append(
                _check_error(
                    "INVALID_ACTION",
                    schema_detail(err),
                    field=".".join(str(part) for part in err.absolute_path),
                )
            )
    except Exception:
        schema_errors.append(_check_error("INVALID_ACTION", "行动对象无法校验。"))
    errors.extend(schema_errors)

    if not schema_errors:
        # 2) 模型输出契约（与 /action 的 run_validate_action 同源）
        try:
            wrapped = {
                "action": pick_action_fields(flat),
                "public_message": flat.get("public_message"),
            }
            warns = run_validate_action(wrapped)
            warnings.extend(list(warns))
        except ApiError as exc:
            errors.append(_check_error(exc.error, exc.detail, field="public_message"))
        # 3) 卡规则：仅当引擎自身也会走卡校验时（v2 / 有 clause_roles）才判定，
        #    与 /action 完全同源；否则 checker 会比 /action 更严（假阳性）。
        if (
            candidate.scenario.get("action_contract_version") == 2
            or candidate.scenario.get("clause_roles")
        ):
            try:
                ok_card, code, detail = negotiation_rules.check_card_action(
                    flat, candidate.state, candidate.scenario
                )
                if not ok_card:
                    retry_round = None
                    if code == "CARD_COOLING":
                        retry_round = _check_cost(flat, candidate.state, viewer)["next_available_round"]
                    errors.append(_check_error(code, detail, retry_round=retry_round))
            except ApiError as exc:
                errors.append(_check_error(exc.error, exc.detail))
        # 4) 引擎条款校验（含红线）
        try:
            ok_engine, code, detail = validate_engine_action(
                flat, candidate.state, candidate.scenario
            )
            if not ok_engine:
                message = detail or ENGINE_ERRORS.get(code, "")
                errors.append(_check_error(code, message))
        except Exception as exc:
            errors.append(_check_error("INVALID_ACTION", f"引擎校验异常：{type(exc).__name__}。"))

    return {
        "ok": not errors,
        "errors": errors,
        "normalized": copy.deepcopy(flat),
        "cost": _check_cost(flat, candidate.state, viewer),
        "risk": _check_risk(flat, candidate.state, candidate.scenario, viewer),
        "warnings": warnings,
    }


@app.post(
    "/session/{session_id}/check_move",
    responses={
        400: {"model": ErrorEnvelope, "description": "INVALID_REQUEST"},
        404: {"model": ErrorEnvelope, "description": "SESSION_NOT_FOUND"},
    },
)
def check_move_endpoint(session_id: str, payload: dict = Body(...)) -> dict:
    return check_move(get_session(session_id), payload)


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=8765)
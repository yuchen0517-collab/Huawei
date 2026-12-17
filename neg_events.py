"""突发事件（事件卡）· 选题 / 结算 / 投影。

数据源：正式案例局合并 `cases/events_common.json` 通用池与案例包 `events[]`
案例池；旧场景继续使用 `event_cards.json` 的议题池。案例事件按 party_id 结算，
通用会场事件允许无指数变化，但同样留下可回放的公开事件记录。

结算复用引擎的唯一写入口 `state.apply_index_changes`，并把事件 id 写在
`source` 上（`event:C01`）。这样做的三个好处：

1. 指数变化天然进 `public_events`，快照 / 回退 / 分叉（fork）不用另存事件表；
2. `/state` 只要扫 `index_change` 里 `source` 以 `event:` 开头的记录，就能反推
   「哪一轮发生了哪张卡、各方实际变了多少」——不需要给会话记录加字段；
3. clamp 仍在引擎里做，卡面展示的是实际 `delta`，不是文案里写的期望值。

触发参数全部走环境变量，方便复盘时调密度：

    NEG_EVENT_PROB        每回合触发概率（默认 0.30；0 = 关闭事件卡）
    NEG_EVENT_MIN_GAP     两次事件至少间隔几轮（默认 3）
    NEG_EVENT_GAP         连续几轮没事件就强制补一张（默认 5）
    NEG_EVENT_MAX         单局最多几张（0 = 不限；默认 3）
    NEG_EVENT_FIRST_ROUND 从第几轮开始可能触发（默认 2）
    NEG_EVENT_FIRST_AT    第一张卡固定在第几轮发生（默认 3；0 = 不固定）
"""

from __future__ import annotations

import json
import os
import random
import re
from pathlib import Path
from typing import Any

BASE_DIR = Path(__file__).resolve().parent
CARDS_FILE = BASE_DIR / "event_cards.json"
COMMON_CARDS_FILE = BASE_DIR / "cases" / "events_common.json"

# 事件在 public_events 里的来源前缀：source = "event:<卡 id>"
SOURCE_PREFIX = "event:"
INDEX_KEYS = ("interest", "image", "trust")
DEFAULT_POOL = "compute-chip"

# 只认三个 delta 键 → 对应 index 名；其它键一律 E_EFFECT_FIELD。
EFFECT_DELTA_KEYS = {
    "interest_delta": "interest",
    "image_delta": "image",
    "trust_delta": "trust",
}
# 入座 party 之外的「party_id」约定形如 P1…P6；匹配但未入座 → 静默跳过。
PARTY_ID_RE = re.compile(r"^P\d+$")
# 兼容别名只在双边解析；六方出现即歧义报错。
PARTY_ALIASES = ("player", "agent")


class EffectConfigError(ValueError):
    """事件 effects 数据非法（加载期 fail fast）。错误带码与定位信息。"""

    def __init__(self, code: str, message: str = "", party: str | None = None, field: str | None = None):
        self.code = code
        self.party = party
        self.field = field
        context = ""
        if party:
            context += f" party={party}"
        if field:
            context += f" field={field}"
        super().__init__(f"{code}:{context} {message}".strip())


def _actor_ids(scenario: dict | None, my_actor: str, opponent_actor: str) -> list[str]:
    """当前会话入座的 party_id 列表（保持场景顺序；缺失时退回两方）。"""
    ids: list[str] = []
    for party in (scenario or {}).get("parties") or []:
        party_id = party.get("id") if isinstance(party, dict) else party
        if isinstance(party_id, str) and party_id:
            ids.append(party_id)
    if not ids:
        ids = [actor for actor in (my_actor, opponent_actor) if actor]
    return ids


def resolve_effects(
    card: dict,
    actors: list[str],
    my_actor: str,
    opponent_actor: str,
) -> list[tuple[str, str, int]]:
    """把一张卡的 effects 解析成 [(party, index, delta)]。

    - 规范 key 是 party_id（P1…P6）；别名 player→my_actor、agent→opponent_actor
      只在 len(actors)==2 时生效，六方出现别名报 E_EFFECT_PARTY；
    - 只认 interest_delta / image_delta / trust_delta，其它键报 E_EFFECT_FIELD；
    - 未入座 party_id 静默跳过；其余未知 key 报 E_EFFECT_PARTY。
    """
    effects = card.get("effects") or {}
    if not isinstance(effects, dict):
        raise EffectConfigError("E_EFFECT_PARTY", "effects 必须是对象")
    seated = [actor for actor in (actors or []) if isinstance(actor, str) and actor]
    two_party = len(seated) == 2
    changes: list[tuple[str, str, int]] = []
    for key, spec in effects.items():
        if key in PARTY_ALIASES:
            if not two_party:
                raise EffectConfigError(
                    "E_EFFECT_PARTY", f"多边场景不允许 effects 别名 {key}", party=str(key)
                )
            party = my_actor if key == "player" else opponent_actor
            if not party:
                continue
        elif key in seated or (isinstance(key, str) and PARTY_ID_RE.match(key)):
            if key not in seated:
                # 未入座 party：同一张卡池复用到不同席位数时静默跳过。
                continue
            party = key
        else:
            raise EffectConfigError("E_EFFECT_PARTY", f"未知 effects key {key!r}", party=str(key))
        if not isinstance(spec, dict):
            raise EffectConfigError("E_EFFECT_FIELD", f"{party} 的 effect 必须是对象", party=party)
        for field, value in spec.items():
            if field not in EFFECT_DELTA_KEYS:
                raise EffectConfigError("E_EFFECT_FIELD", f"未知 delta 键 {field!r}", party=party, field=str(field))
            try:
                delta = int(value or 0)
            except (TypeError, ValueError):
                raise EffectConfigError("E_EFFECT_FIELD", f"{field} 必须是整数", party=party, field=str(field))
            if delta:
                changes.append((party, EFFECT_DELTA_KEYS[field], delta))
    return changes

# 议题 → 池键。compiled 出来的场景没有这些字样，就按默认池走。
POOL_HINTS = (
    ("dst", ("dst", "数字服务税", "平台征税", "跨境征税")),
    ("unclos", ("unclos", "海洋法", "公海", "海洋")),
    ("compute-chip", ("chip", "芯片", "算力", "半导体")),
)

_cache: dict[str, Any] = {"mtime": None, "pools": {}, "common_mtime": None, "common": []}


def _read_pools() -> dict[str, list[dict]]:
    """读全部池；文件不变就复用缓存（测试里改文件也能立刻生效）。"""
    try:
        mtime = CARDS_FILE.stat().st_mtime
    except OSError:
        return {}
    if _cache["mtime"] != mtime:
        try:
            raw = json.loads(CARDS_FILE.read_text(encoding="utf-8-sig"))
        except (OSError, UnicodeError, json.JSONDecodeError):
            return {}
        pools = {
            str(key): [card for card in value if isinstance(card, dict)]
            for key, value in raw.items()
            if isinstance(value, list)
        }
        _cache["mtime"] = mtime
        _cache["pools"] = pools
    return _cache["pools"]


def _common_event_cards() -> list[dict]:
    """读取通用会场池；空 effects 表示只推进剧情，不改变任何指数。"""
    try:
        mtime = COMMON_CARDS_FILE.stat().st_mtime
    except OSError:
        return []
    if _cache["common_mtime"] != mtime:
        try:
            raw = json.loads(COMMON_CARDS_FILE.read_text(encoding="utf-8-sig"))
        except (OSError, UnicodeError, json.JSONDecodeError):
            return []
        cards = []
        for entry in raw if isinstance(raw, list) else []:
            if not isinstance(entry, dict):
                continue
            event_id = entry.get("event_id") or entry.get("id")
            title = entry.get("title")
            if not isinstance(event_id, str) or not event_id or not isinstance(title, str) or not title:
                continue
            cards.append({
                "id": event_id,
                "kind": str(entry.get("kind") or "interlude"),
                "scope": "common",
                "title": title,
                "text": str(entry.get("text") or ""),
                "flavor": str(entry.get("flavor") or ""),
                "date": entry.get("date"),
                "actors": list(entry.get("actors") or []),
                "issue_ids": list(entry.get("issue_ids") or []),
                "source_id": entry.get("source_id"),
                "art": str(entry.get("art") or ""),
                "effects": {},
                "no_effect": True,
            })
        _cache["common_mtime"] = mtime
        _cache["common"] = cards
    return _cache["common"]


def pool_key(scenario: dict | None = None) -> str:
    """按场景挑事件池；没匹配上就用 compute-chip。"""
    override = os.environ.get("NEG_EVENT_POOL", "").strip()
    if override:
        return override
    scenario = scenario if isinstance(scenario, dict) else {}
    text = " ".join(
        str(scenario.get(key) or "")
        for key in ("scenario_id", "title", "background")
    ).lower()
    for key, hints in POOL_HINTS:
        if any(hint.lower() in text for hint in hints):
            return key
    return DEFAULT_POOL


def _case_event_cards(scenario: dict | None) -> list[dict]:
    """把正式案例包 `events[]` 转成事件卡形状。

    案例事件用 `{party_id: {interest: -5, trust: -2}}` 表达影响面，事件卡
    结算层统一读 `*_delta`；这里只翻译键名和 id，不改任何数值。没有
    `case_events` 的旧场景返回空表，继续走 event_cards.json。
    """
    scenario = scenario if isinstance(scenario, dict) else {}
    raw = scenario.get("case_events")
    if not isinstance(raw, list):
        return []
    cards: list[dict] = []
    for entry in raw:
        if not isinstance(entry, dict):
            continue
        event_id = entry.get("event_id") or entry.get("id")
        title = entry.get("title")
        if not isinstance(event_id, str) or not event_id:
            continue
        if not isinstance(title, str) or not title:
            continue
        effects: dict[str, dict[str, int]] = {}
        for party, spec in (entry.get("effects") or {}).items():
            if not isinstance(party, str) or not isinstance(spec, dict):
                continue
            row: dict[str, int] = {}
            for index in INDEX_KEYS:
                value = spec.get(index + "_delta", spec.get(index))
                if isinstance(value, bool) or not isinstance(value, (int, float)):
                    continue
                delta = int(value)
                if delta:
                    row[index + "_delta"] = delta
            if row:
                effects[party] = row
        cards.append(
            {
                "id": event_id,
                "kind": str(entry.get("kind") or "case"),
                "scope": "case",
                "title": title,
                "text": str(entry.get("text") or ""),
                "flavor": str(entry.get("flavor") or ""),
                "date": entry.get("date"),
                "actors": list(entry.get("actors") or []),
                "issue_ids": list(entry.get("issue_ids") or []),
                "source_id": entry.get("source_id"),
                "art": str(entry.get("art") or ""),
                "effects": effects,
            }
        )
    return cards


def _history_event_cards(scenario: dict | None) -> list[dict]:
    """历史复刻专用的时间线卡；不进入随机事件池，只供 ``events_view`` 展示。"""
    scenario = scenario if isinstance(scenario, dict) else {}
    raw = scenario.get("history_events")
    if not isinstance(raw, list):
        return []
    cards: list[dict] = []
    for entry in raw:
        if not isinstance(entry, dict):
            continue
        event_id = entry.get("event_id") or entry.get("id")
        title = entry.get("title")
        if not isinstance(event_id, str) or not event_id:
            continue
        if not isinstance(title, str) or not title:
            continue
        cards.append({
            "id": event_id,
            "kind": str(entry.get("kind") or "timeline"),
            "scope": "case",
            "title": title,
            "text": str(entry.get("text") or ""),
            "flavor": str(entry.get("flavor") or ""),
            "date": entry.get("date"),
            "actors": list(entry.get("actors") or []),
            "issue_ids": list(entry.get("issue_ids") or []),
            "source_id": entry.get("source_id"),
            "art": str(entry.get("art") or ""),
            "effects": {},
            "no_effect": True,
        })
    return cards


def history_cards(scenario: dict | None) -> list[dict]:
    """历史复刻脚本要用到的卡（时间线卡 + 案例事件卡），不依赖随机池。"""
    return _history_event_cards(scenario) + _case_event_cards(scenario)


def load_pool(scenario: dict | None = None) -> list[dict]:
    """取当前场景的事件卡；正式案例局合并通用池与案例池。"""
    case_cards = _case_event_cards(scenario)
    if case_cards:
        return _common_event_cards() + case_cards
    pools = _read_pools()
    key = pool_key(scenario)
    cards = pools.get(key) or pools.get(DEFAULT_POOL) or []
    return [
        card
        for card in cards
        if isinstance(card.get("id"), str)
        and card["id"]
        and isinstance(card.get("title"), str)
        and card["title"]
    ]


def _env_float(name: str, default: float) -> float:
    try:
        return float(os.environ.get(name, "") or default)
    except (TypeError, ValueError):
        return default


def _env_int(name: str, default: int) -> int:
    value = _env_float(name, default)
    try:
        return int(value)
    except (TypeError, ValueError):
        return default


def settings() -> dict[str, float | int]:
    """每次调用现读环境变量：测试与演示都能临时调密度。"""
    return {
        "prob": max(0.0, min(1.0, _env_float("NEG_EVENT_PROB", 0.30))),
        "min_gap": max(0, _env_int("NEG_EVENT_MIN_GAP", 3)),
        "gap": max(0, _env_int("NEG_EVENT_GAP", 5)),
        "max_events": max(0, _env_int("NEG_EVENT_MAX", 3)),
        "first_round": max(1, _env_int("NEG_EVENT_FIRST_ROUND", 2)),
        # 演示保底：第一张卡固定在这一轮发生，保证一局里一定看得到事件卡。
        "first_at": max(0, _env_int("NEG_EVENT_FIRST_AT", 3)),
    }


def _card_effects(card: dict, side: str) -> dict[str, int]:
    """把 `effects.player/agent` 的 xxx_delta 读成 {index: delta}。"""
    raw = ((card.get("effects") or {}).get(side) or {})
    out: dict[str, int] = {}
    for index in INDEX_KEYS:
        try:
            delta = int(raw.get(index + "_delta", 0) or 0)
        except (TypeError, ValueError):
            delta = 0
        if delta:
            out[index] = delta
    return out


def _party_labels(scenario: dict | None, my_actor: str, parties: list[dict] | None) -> dict[str, dict]:
    """actor / party_id → {name, role}；没有场景元数据时退回 id 本身。"""
    labels: dict[str, dict] = {}
    for party in parties or []:
        party_id = party.get("id")
        actor = party.get("actor")
        name = str(party.get("name") or party_id or actor or "")
        if isinstance(actor, str) and actor:
            labels[actor] = {
                "name": name or actor,
                "role": "我方" if actor == my_actor else "对方",
            }
        if isinstance(party_id, str) and party_id and party_id not in labels:
            labels[party_id] = {
                "name": name or party_id,
                "role": "我方" if party_id == my_actor else "对方",
            }
    if my_actor and my_actor not in labels:
        labels[my_actor] = {"name": my_actor, "role": "我方"}
    return labels


def copy_public_source(source: dict | None) -> dict | None:
    if not isinstance(source, dict):
        return None
    allowed = ("source_id", "name", "issuer", "published_at", "confidence", "url", "quote", "locator")
    return {key: source[key] for key in allowed if key in source}


def event_art_url(spec: dict | None, scenario: dict | None = None) -> str:
    """把案例包里的相对插画路径投影成前端可访问的 API 路径。

    案例事件：``assets/events/EV-01.jpg`` → ``/cases/<case_id>/assets/events/EV-01.jpg``；
    通用事件：``G-01.jpg`` → ``/common-assets/G-01.jpg``。
    已经是绝对 URL / 绝对路径的保持原样，旧场景（无 art）返回空串。
    """
    spec = spec if isinstance(spec, dict) else {}
    raw = spec.get("art")
    if not isinstance(raw, str) or not raw.strip():
        return ""
    art = raw.strip()
    if art.startswith(("http://", "https://", "/", "data:", "blob:")):
        return art
    scenario = scenario if isinstance(scenario, dict) else {}
    scope = spec.get("scope")
    if scope == "case":
        case_id = scenario.get("case_id")
        if not case_id:
            scenario_id = str(scenario.get("scenario_id") or "")
            if scenario_id.startswith("case-"):
                case_id = scenario_id[len("case-"):]
        if isinstance(case_id, str) and case_id:
            return f"/cases/{case_id}/{art.lstrip('/')}"
        return art
    if scope == "common":
        return f"/common-assets/{art.lstrip('/')}"
    return art


def events_view(
    public_events: list[dict] | None,
    scenario: dict | None = None,
    my_actor: str = "",
    parties: list[dict] | None = None,
) -> list[dict]:
    """从 public_events 反推已发生的事件卡（按发生轮次排序）。"""
    groups: dict[tuple[int, str], dict[str, dict[str, int]]] = {}
    order: list[tuple[int, str]] = []
    for event in public_events or []:
        if not isinstance(event, dict) or event.get("type") != "index_change":
            continue
        reason = event.get("reason")
        source = event.get("source")
        card_id = None
        if isinstance(reason, str) and reason.startswith(SOURCE_PREFIX):
            card_id = reason[len(SOURCE_PREFIX):]
        elif isinstance(source, str) and source.startswith(SOURCE_PREFIX):
            card_id = source[len(SOURCE_PREFIX):]
        if not card_id:
            continue
        try:
            round_no = int(event.get("round") or 0)
        except (TypeError, ValueError):
            round_no = 0
        index = event.get("index")
        if index not in INDEX_KEYS:
            continue
        try:
            delta = int(event.get("delta") or 0)
        except (TypeError, ValueError):
            delta = 0
        party = event.get("party")
        if not isinstance(party, str) or not party:
            continue
        key = (round_no, card_id)
        bucket = groups.get(key)
        if bucket is None:
            bucket = groups[key] = {}
            order.append(key)
        row = bucket.setdefault(party, {})
        row[index] = row.get(index, 0) + delta

    pool = {card["id"]: card for card in load_pool(scenario)}
    for card in _history_event_cards(scenario):
        pool.setdefault(card["id"], card)
    public_sources = (scenario or {}).get("case_sources") or {}
    labels = _party_labels(scenario, my_actor, parties)
    cards: list[dict] = []
    for key in order:
        round_no, card_id = key
        spec = pool.get(card_id) or {}
        impacts = []
        for party, deltas in groups[key].items():
            clean = {index: value for index, value in deltas.items() if value}
            if not clean:
                continue
            meta = labels.get(party) or {"name": party, "role": ""}
            impacts.append(
                {
                    "keys": [party],
                    "label": meta["name"],
                    "role": meta["role"],
                    "count": 1,
                    "deltas": clean,
                }
            )
        source_id = spec.get("source_id")
        cards.append(
            {
                "id": card_id,
                "kind": str(spec.get("kind") or "conflict"),
                "pool": str(spec.get("scope") or "legacy"),
                "title": str(spec.get("title") or f"突发事件 {card_id}"),
                "text": str(spec.get("text") or ""),
                "flavor": str(spec.get("flavor") or ""),
                "round": round_no,
                "impacts": impacts,
                "no_effect": bool(spec.get("no_effect")) or not impacts,
                "source_id": source_id,
                "source": copy_public_source(public_sources.get(source_id)),
                "art": event_art_url(spec, scenario),
            }
        )
    return cards


def maybe_fire(
    engine: Any,
    my_actor: str,
    opponent_actor: str,
    rng: Any = None,
) -> dict | None:
    """按轮次概率抽一张事件卡并结算；没抽中返回 None。

    只在「双方各出一手、回合刚推进」之后调用一次，保证一张卡对应一个回合。
    """
    state = getattr(engine, "state", None)
    if state is None or getattr(state, "status", "active") != "active":
        return None
    pool = load_pool(getattr(engine, "scenario", None))
    if not pool:
        return None
    round_no = int(getattr(state, "round", 0) or 0)
    conf = settings()
    if float(conf["prob"]) <= 0:
        return None
    if round_no < int(conf["first_round"]):
        return None
    fired = events_view(
        getattr(state, "public_events", None),
        getattr(engine, "scenario", None),
        my_actor,
    )
    if conf["max_events"] and len(fired) >= int(conf["max_events"]):
        return None
    last_round = max((card["round"] for card in fired), default=0)
    if fired and (round_no - last_round) < int(conf["min_gap"]):
        return None
    used = {card["id"] for card in fired}
    candidates = [card for card in pool if card["id"] not in used] or pool
    # 两张「保底」：第一张固定轮次（演示必看得到），之后连续 GAP 轮没事件再补。
    forced_first = not fired and int(conf["first_at"]) > 0 and round_no >= int(conf["first_at"])
    forced_gap = bool(conf["gap"]) and (round_no - last_round) >= int(conf["gap"])
    forced = forced_first or forced_gap
    chooser = rng if rng is not None else random
    if not forced and chooser.random() > float(conf["prob"]):
        return None
    card = chooser.choice(candidates)

    actors = _actor_ids(getattr(engine, "scenario", None), my_actor, opponent_actor)
    try:
        changes = resolve_effects(card, actors, my_actor, opponent_actor)
    except EffectConfigError as exc:
        # 单张卡的数据错误不应把整局打成 500；跳过这张并留下可定位的告警。
        print(f"[warn] 事件卡 {card.get('id')} effects 非法，已跳过：{exc}")
        return None
    if not changes:
        if card.get("scope") == "common":
            marker_party = my_actor if my_actor in actors else actors[0]
            state.apply_index_changes(
                [(marker_party, "interest", 0)],
                reason=SOURCE_PREFIX + str(card["id"]),
                source="event",
            )
            return card
        return None
    state.apply_index_changes(
        changes,
        reason=SOURCE_PREFIX + str(card["id"]),
        source="event",
    )
    return card

"""行动卡 12·17 的账本派生：asks / 承诺 / 试探 / 沉默解读。

这里全部是纯函数，输入是公开行动账本（action_history）。输出只往每条
行动记录里补可展示的派生字段，不改写模型原文，也不参与引擎状态写入：

· asks：条件交换产生的每条索取带稳定 ask_id，目标席位后续把该条款
  立场改到要求值时标 fulfilled；终局仍为 open 的标 expired。
· 公开承诺：记录当前讨论中条款的我方立场快照；终局时比较最终立场，
  不一致记 broken，否则 kept。
· 建设性模糊：记录范围与轮次，不参与守约判定。
· 试探：记录固定三问与已回答/未回答（这里按对方是否后续发言记录
  摘录，具体回答内容由发言文本承载）。
· 战略沉默：按连续沉默次数与立场距离给出确定性解读标签。

在线/离线共用同一套规则，不调用任何模型。
"""
from __future__ import annotations

import copy
from typing import Any, Dict, Iterable, List, Optional

PROBE_QUESTIONS = (
    "对方对各议题的优先级排序",
    "对方主张的依据/证据",
    "对方的履约能力/可信度",
)

OFFER_ACTIONS = {"offer", "counter_offer", "conditional_exchange", "final_offer"}

# 解读规则表（初始口径，幅度可配置）：条件 -> (标签, 成对信任 delta, 形象 delta)
SILENCE_RULES = {
    ("large", "low"): ("不满 / 强硬施压", -2, -2),
    ("large", "high"): ("克制 / 保留谈判空间", 0, 0),
    ("small", "low"): ("回避 / 防御", -1, -1),
    ("small", "high"): ("观望 / 等待对方先动", 0, 0),
}
TRUST_LOW = 50
CONSECUTIVE_PENALTY = ("拖延 / 僵局风险", -2, -2)


def _option_of(entry: Any) -> Any:
    return entry.get("option") if isinstance(entry, dict) else entry


def _apply_patch(positions: Dict[str, Dict[str, Any]], actor: str, patch: Any) -> None:
    if not isinstance(patch, dict):
        return
    bucket = positions.setdefault(actor, {})
    for name, entry in patch.items():
        option = _option_of(entry)
        if option is not None:
            bucket[name] = option


def _all_clauses(positions: Dict[str, Dict[str, Any]], history: List[dict]) -> List[str]:
    names: List[str] = []
    for bucket in positions.values():
        for name in bucket:
            if name not in names:
                names.append(name)
    for event in history:
        patch = event.get("offer_patch") or {}
        if isinstance(patch, dict):
            for name in patch:
                if name not in names:
                    names.append(name)
        for ask in event.get("asks") or []:
            if isinstance(ask, dict) and isinstance(ask.get("clause"), str):
                if ask["clause"] not in names:
                    names.append(ask["clause"])
    return names


def _discussion_clauses(
    positions: Dict[str, Dict[str, Any]], actors: List[str], history: List[dict]
) -> List[str]:
    open_names = []
    for name in _all_clauses(positions, history):
        stated = [positions.get(actor, {}).get(name) for actor in actors]
        answered = [value for value in stated if value is not None]
        if not answered:
            open_names.append(name)
        elif len(answered) == len(actors) and len(set(answered)) == 1:
            continue
        else:
            open_names.append(name)
    return open_names


def _table_plan(positions: Dict[str, Dict[str, Any]], actors: List[str]) -> Dict[str, Any]:
    """取桌上最新方案的近似：按 actors 顺序合并各自最新立场（后者覆盖前者）。"""
    plan: Dict[str, Any] = {}
    for actor in actors:
        plan.update(positions.get(actor, {}))
    return plan


def _distance(
    positions: Dict[str, Dict[str, Any]],
    actors: List[str],
    silencer: str,
) -> str:
    mine = positions.get(silencer, {})
    table = _table_plan(positions, actors)
    names = [name for name in table if name in mine] or list(table) or list(mine)
    if not names:
        return "small"
    changed = sum(1 for name in names if table.get(name) != mine.get(name))
    return "large" if changed / len(names) > 0.5 else "small"


def _silence_interpretation(
    positions: Dict[str, Dict[str, Any]],
    actors: List[str],
    silencer: str,
    consecutive: int,
    relationships: Optional[Dict[str, Dict[str, int]]],
) -> Dict[str, dict]:
    distance = _distance(positions, actors, silencer)
    result: Dict[str, dict] = {}
    for observer in actors:
        if observer == silencer:
            continue
        trust = 50
        if isinstance(relationships, dict):
            row = relationships.get(observer) or {}
            if isinstance(row.get(silencer), int):
                trust = row[silencer]
        trust_level = "low" if trust < TRUST_LOW else "high"
        label, trust_delta, image_delta = SILENCE_RULES[(distance, trust_level)]
        if consecutive >= 2:
            extra_label, extra_trust, extra_image = CONSECUTIVE_PENALTY
            label = f"{label}；{extra_label}"
            trust_delta += extra_trust
            image_delta += extra_image
        result[observer] = {
            "label": label,
            "distance": distance,
            "trust": trust,
            "consecutive": consecutive,
            "trust_delta": trust_delta,
            "image_delta": image_delta,
        }
    return result


def enrich_history(
    history: Iterable[dict],
    actors: Optional[Iterable[str]] = None,
    relationships: Optional[Dict[str, Dict[str, int]]] = None,
    ended: bool = False,
) -> List[dict]:
    """返回带行动卡派生记录的公开行动账本副本。"""
    rows = [copy.deepcopy(item) for item in (history or []) if isinstance(item, dict)]
    actor_list = [str(actor) for actor in (actors or []) if actor]
    if not actor_list:
        seen: List[str] = []
        for item in rows:
            actor = item.get("actor")
            if isinstance(actor, str) and actor and actor not in seen:
                seen.append(actor)
        actor_list = seen

    positions: Dict[str, Dict[str, Any]] = {}
    asks: List[dict] = []
    probes: List[tuple[dict, int]] = []
    commitments: List[dict] = []
    silence_counts: Dict[str, int] = {actor: 0 for actor in actor_list}

    for index, event in enumerate(rows):
        actor = event.get("actor")
        action_type = event.get("action_type")
        if not isinstance(actor, str):
            actor = ""
        # 承诺快照取「行动发生前」的当前讨论条款。
        discussion = _discussion_clauses(positions, actor_list, rows)
        commitment = None
        if event.get("card_id") == "public_pledge":
            mine = positions.get(actor, {})
            scope = [name for name in discussion if name in mine]
            commitment = {
                "kind": "specific",
                "party": actor,
                "scope": scope,
                "snapshot": {name: mine[name] for name in scope},
                "created_round": event.get("round"),
                "created_version": event.get("version"),
                "status": "active",
            }
        elif event.get("card_id") == "constructive_ambiguity":
            commitment = {
                "kind": "vague",
                "party": actor,
                "scope": list(discussion),
                "snapshot": None,
                "created_round": event.get("round"),
                "created_version": event.get("version"),
                "status": "active",
            }
        if commitment is not None:
            event["commitment"] = commitment
            commitments.append(commitment)

        if event.get("card_id") == "probe":
            payload = event.get("card_payload") if isinstance(event.get("card_payload"), dict) else {}
            target = payload.get("target") or event.get("target_party_id")
            # target 缺省 / null = 对全场试探：保留 null，不能回填成第一个其他席位。
            record = {
                "asker": actor,
                "target": target,
                "questions": list(PROBE_QUESTIONS),
                "answered": [],
                "unanswered": list(PROBE_QUESTIONS),
                "answer_excerpt": "",
                "status": "open",
                "round": event.get("round"),
                "action_id": event.get("action_id"),
            }
            event["probe_record"] = record
            probes.append((record, index))

        if action_type in OFFER_ACTIONS:
            _apply_patch(positions, actor, event.get("offer_patch"))
        elif action_type == "accept":
            # 接受不改变各方的公开立场文本；由终局协议决定。
            pass

        # 条件交换产生的索取：进入公开账本，初始 open。
        raw_asks = event.get("asks")
        if action_type == "conditional_exchange" and isinstance(raw_asks, list) and raw_asks:
            decorated = []
            for position, ask in enumerate(raw_asks):
                if not isinstance(ask, dict):
                    continue
                record = {
                    "ask_id": f"{event.get('action_id') or 'ask'}-{position + 1}",
                    "source_party": actor,
                    "action_id": event.get("action_id"),
                    "party": ask.get("party"),
                    "target": ask.get("party"),
                    "clause": ask.get("clause"),
                    "option": ask.get("option"),
                    "created_round": event.get("round"),
                    "created_version": event.get("version"),
                    "status": "open",
                    "fulfilled_round": None,
                }
                asks.append(record)
                decorated.append(record)
            event["asks"] = decorated

        # 目标席位把自己的条款立场改到要求值 → fulfilled。
        current = positions.get(actor, {})
        for ask in asks:
            if ask.get("status") != "open":
                continue
            if ask.get("target") != actor:
                continue
            clause = ask.get("clause")
            if clause in current and current[clause] == ask.get("option"):
                ask["status"] = "fulfilled"
                ask["fulfilled_round"] = event.get("round")
                ask["fulfilled_action_id"] = event.get("action_id")

        # 连续沉默计数：沉默 +1，任何非沉默行动清零。
        if action_type == "silence":
            silence_counts[actor] = silence_counts.get(actor, 0) + 1
            event["silence_record"] = {
                "consecutive": silence_counts[actor],
                "interpretations": _silence_interpretation(
                    positions, actor_list, actor, silence_counts[actor], relationships
                ),
            }
        else:
            silence_counts[actor] = 0

    # 试探记录：目标若后续有任何行动，记录一段回答摘录；否则保持未回答。
    for record, index in probes:
        target = record.get("target")
        asker = record.get("asker")
        follow = next(
            (
                item
                for item in rows[index + 1 :]
                if (
                    (item.get("actor") == target if target is not None else item.get("actor") != asker)
                )
                and str(item.get("action_type") or "") != "silence"
                and str(item.get("public_message") or "").strip()
            ),
            None,
        )
        if follow is not None:
            record["answer_excerpt"] = str(follow.get("public_message") or "")[:240]
            record["status"] = "responded"

    # 终局结算：剩余索取 expired；具体承诺比较最终立场。
    if ended:
        for ask in asks:
            if ask.get("status") == "open":
                ask["status"] = "expired"
    for commitment in commitments:
        if commitment.get("kind") != "specific":
            continue
        party = commitment.get("party")
        snapshot = commitment.get("snapshot") or {}
        final = positions.get(party, {})
        if not snapshot:
            commitment["status"] = "broken"
        elif all(final.get(name) == value for name, value in snapshot.items()):
            commitment["status"] = "kept"
        else:
            commitment["status"] = "broken"
    return rows

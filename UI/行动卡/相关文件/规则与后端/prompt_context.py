"""按运行时场景生成对手 Agent 的 System Prompt 与初始指数。

背景（BACKLOG #3）：`agents.json` 的 `_scenario` 与各方 `cfg` 都是《全球AI治理
框架公约》题材，`谈判对手Agent_prompt.md` 里的占位符也从那里取值。结果是加载
B 的芯片 / DST 场景时，对手仍以 AI 治理代表的口吻发言，初始三项指数也沿用
agents.json 的 50 / 70 / 65，与本场景在 `index_rules.initial` 里声明的数值不符。

本模块把 prompt 变量全部改为从**运行时场景**派生：
主题、议题、双方公开立场、目标权重排序、红线、BATNA、隐藏任务卡都取自场景本身，
并追加场景自带的事实与教学假设。默认场景（ai_governance）仍用原来的手写 prompt，
避免动到已经打磨过的演示文案。
"""
from __future__ import annotations

import re
from typing import Any, Optional

FACT_TYPE_ORDER = ("背景", "立场", "行动", "数据", "事件")
# 案例包可以带较多史料事实（例如 1962 联大资源主权案）；保留上一档上限会截断
# 各方在辩论时真正可引用的依据。默认场景若没有 public_facts，不受影响。
MAX_FACTS = 48

#: 事实 / 教学假设正文里偶尔会夹带来源编号（如 S05、S-BIS22）。这些编号对
#: 模型只意味着「可以照抄进发言」，因此在 prompt 里统一改写成自然语言。
_SOURCE_ID_TOKEN = r"S(?:-[A-Z]{2,6})?\d{1,4}"
_SOURCE_ID_LIST_RE = re.compile(
    _SOURCE_ID_TOKEN
    + r"(?:\s*[、,，/]\s*"
    + _SOURCE_ID_TOKEN
    + r")*"
)


def _plain_source_refs(text: Any) -> str:
    """把正文里的「S05」「S05、S13」换成「相关来源」，不改变事实含义。"""
    return _SOURCE_ID_LIST_RE.sub("相关来源", str(text or ""))


def _party(scenario: dict, party_id: str) -> Optional[dict]:
    for item in scenario.get("parties") or []:
        if isinstance(item, dict) and item.get("id") == party_id:
            return item
    return None


def _clause_names(scenario: dict) -> list[str]:
    return [
        clause.get("name", "")
        for clause in scenario.get("clauses") or []
        if clause.get("name")
    ]


def _enum_target(clause: dict, side: str) -> Optional[str]:
    """枚举题的「目标选项」：该方评分最高的选项（适配层把它记在 options[].score）。"""
    best_id, best_score = None, 0.0
    for option in clause.get("options") or []:
        score = float((option.get("score") or {}).get(side, 0.0))
        if score > best_score:
            best_id, best_score = option.get("id"), score
    return best_id


def _format_target(clause: dict, value: Any) -> str:
    if value is None:
        return "未设定"
    if clause.get("type") == "numeric":
        number = float(value)
        text = str(int(number)) if number.is_integer() else f"{number:g}"
        unit = clause.get("unit") or ""
        # 明确标注「数字」：模型曾把展示用的 "800TFLOPS(FP16)" 整串写进 option
        return f"{text}（数字，单位 {unit}）" if unit else f"{text}（数字）"
    for option in clause.get("options") or []:
        if option.get("id") == value:
            return f"{option.get('label') or value}（{value}）"
    return str(value)


def clause_rules_section(scenario: dict) -> str:
    """逐条款写清合法取值：数值填数字+范围步长，枚举填 option_id。

    这里列的是全场景的取值表，用于核对字段格式；本轮实际只提交
    ``current_clause`` 指向的那一条（见 :func:`current_clause_context`）。
    """
    lines = ["## 条款取值规则（提交行动时必须遵守）"]
    for clause in scenario.get("clauses") or []:
        name = clause.get("name")
        if clause.get("type") == "numeric":
            span = clause.get("range") or []
            piece = "填数字，不要带单位或文字"
            if isinstance(span, (list, tuple)) and len(span) == 2:
                piece += f"；取值范围 {float(span[0]):g}–{float(span[1]):g}"
            step = clause.get("step")
            if isinstance(step, (int, float)) and step:
                piece += f"，步长 {float(step):g}"
            unit = clause.get("unit")
            if unit:
                piece += f"，单位 {unit}"
        else:
            option_ids = [
                str(option.get("id"))
                for option in clause.get("options") or []
                if option.get("id")
            ]
            piece = "填 option_id，只能是 " + " / ".join(option_ids)
        lines.append(f"- 「{name}」：{piece}")
    lines.append('数值型写成 {"option": 1200}；枚举型写成 {"option": "O2"}。')
    lines.append("本手只填写当前条款；下表的其余条款只用于核对名称与合法取值范围。")
    return "\n".join(lines)


def current_clause_context(scenario: dict, clause_index: int) -> dict:
    """逐条款谈判时，每轮 user 消息里的「当前条款」焦点。

    12/15：模型此前看到整份议题总表和整张条款板，会在一条发言里把五条
    条款全部讲完。逐条款模式下必须把「本手只谈哪一条」变成每轮输入的一部分，
    而不是只在系统提示词里笼统地写「围绕议题」。

    返回的 ``instruction`` 同时约束发言与动作，避免模型在
    ``public_message`` 里总结全部议题、或把来源编号写成（S05）。
    """
    names = _clause_names(scenario)
    if not names:
        return {}
    index = max(0, min(int(clause_index), len(names) - 1))
    name = names[index]
    return {
        "index": index + 1,
        "total": len(names),
        "name": name,
        "instruction": (
            f"本回合只谈判第 {index + 1}/{len(names)} 条「{name}」。"
            "public_message 只围绕这一条：不要点出其他条款的名称，"
            "不要逐条总结全部议题，不要预告后续条款，也不要谈整体方案。"
            "offer_patch 只写这一条。引用事实时只陈述事实内容，"
            "不要输出任何来源编号、来源名或括号引用。"
        ),
    }


def _interest_lines(scenario: dict, side: str) -> str:
    ranked = []
    for clause in scenario.get("clauses") or []:
        weight = float((clause.get("weights") or {}).get(side, 0.0))
        if weight <= 0:
            continue
        ideal = (clause.get("positions") or {}).get(side, {}).get("ideal")
        if ideal is None and clause.get("type") != "numeric":
            ideal = _enum_target(clause, side)
        ranked.append((weight, clause, ideal))
    ranked.sort(key=lambda item: -item[0])
    if not ranked:
        return "（本场景未提供逐议题权重）"
    return "\n".join(
        f"{index}. 「{clause.get('name')}」权重 {weight:.2f}，目标 {_format_target(clause, ideal)}"
        for index, (weight, clause, ideal) in enumerate(ranked, start=1)
    )

def _redline_lines(scenario: dict, side: str) -> str:
    lines = []
    for clause in scenario.get("clauses") or []:
        position = (clause.get("positions") or {}).get(side) or {}
        redline = position.get("redline")
        if redline is not None:
            direction = position.get("redline_direction")
            bound = "不得低于" if direction == "below_is_violation" else "不得高于"
            unit = clause.get("unit") or ""
            number = float(redline)
            text = str(int(number)) if number.is_integer() else f"{number:g}"
            lines.append(f"- 「{clause.get('name')}」{bound} {text}{unit}")
        forbidden = (clause.get("redlines") or {}).get(side) or []
        if forbidden:
            labels = [
                _format_target(clause, option_id) for option_id in forbidden
            ]
            lines.append(
                f"- 「{clause.get('name')}」不得选择 {'、'.join(labels)}"
            )
    return "\n".join(lines) if lines else "（本场景未给该方设定硬红线）"


def scenario_prompt_vars(scenario: dict, side: str) -> dict[str, str]:
    """把运行时场景转成 prompt 占位符。所有值都是场景里的真实内容。"""
    me = _party(scenario, side) or {}
    others = [
        party
        for party in scenario.get("parties") or []
        if isinstance(party, dict) and party.get("id") != side
    ]
    opponent = others[0] if others else {}
    private = me.get("private") or {}
    scenario_type = scenario.get("scenario_type")
    multiparty = len(scenario.get("parties") or []) > 2
    venue = (
        "假设情境（教学模拟）的多边闭门磋商"
        if multiparty and scenario_type == "hypothesis"
        else "资料驱动的多边闭门磋商"
        if multiparty
        else "假设情境（教学模拟）的闭门双边磋商"
        if scenario_type == "hypothesis"
        else "资料驱动的闭门双边磋商"
    )
    if multiparty:
        player_entity = "其他 %d 方（%s）" % (
            len(others),
            "、".join(str(party.get("name") or party.get("id")) for party in others),
        )
        player_position = "其他各方代表团"
    else:
        player_entity = opponent.get("name") or "对方代表团"
        player_position = "谈判代表"
    batna_value = me.get("batna")
    batna_note = private.get("batna_note") or ""
    batna = (
        f"{batna_value} 分（0–100 标尺）"
        + (f"；{batna_note}" if batna_note else "")
        if batna_value is not None
        else batna_note or "（本场景未给出 BATNA）"
    )
    return {
        "negotiation_topic": scenario.get("title") or "",
        "negotiation_venue": venue,
        "negotiation_agenda": "、".join(_clause_names(scenario)),
        "agent_entity": me.get("name") or side.upper(),
        "agent_identity": f"{me.get('name') or side.upper()} 首席谈判代表",
        "agent_position": "首席谈判代表",
        "negotiation_style": "务实、克制，先确认条款口径再谈让步，不做无对价的表态。",
        "public_position": me.get("public_position") or "（本场景未给该方设置公开立场）",
        "core_interests_ranked": _interest_lines(scenario, side),
        "red_lines": _redline_lines(scenario, side),
        "batna": batna,
        "hidden_task_card": private.get("bottom_line") or "（本场景未给该方设置隐藏任务）",
        "player_entity": player_entity,
        "player_position": player_position,
    }


def facts_section(scenario: dict) -> str:
    """把场景的公开事实与教学假设拼成 prompt 附录（无事实时返回空串）。"""
    facts = [fact for fact in scenario.get("public_facts") or [] if isinstance(fact, dict)]
    assumptions = [
        item for item in scenario.get("assumptions") or [] if isinstance(item, str) and item.strip()
    ]
    if not facts and not assumptions:
        return ""
    facts.sort(
        key=lambda fact: FACT_TYPE_ORDER.index(fact.get("type"))
        if fact.get("type") in FACT_TYPE_ORDER
        else len(FACT_TYPE_ORDER)
    )
    lines = ["## 可引用的事实（唯一依据，不得编造；只陈述内容，不显示引用）"]
    for fact in facts[:MAX_FACTS]:
        label = fact.get("type") or "事实"
        # 不把 source_id / 来源名塞进事实行：模型会照着抄成（S05）。出处仍保留在
        # 场景与简报接口里，玩家需要时可查；谈判对话框里只陈述事实。
        lines.append(f"- 【{label}】{_plain_source_refs(fact.get('text', ''))}")
    if assumptions:
        lines += ["", "## 教学假设（不是事实，不得当作现实依据）"]
        lines += [f"- {_plain_source_refs(item)}" for item in assumptions]
    lines += [
        "",
        "### 引用规则",
        "1. 数字、机构名与条款必须与上文一致，不得四舍五入或自行编造。",
        "2. 标注为「教学假设」的内容只能作为推演前提，不得说成既成事实。",
        "3. 没有依据的事改用定性表述（「我方关切」「有待评估」），不要给具体数字。",
        "4. 事实只用于支撑论点，发言中只写事实内容，不要输出任何来源编号、"
        "来源名、'来源：'/'依据：'字样或括号引用；没有对应事实时，不得编造日期、票数或引文。",
    ]
    return "\n".join(lines)


def multiparty_section(scenario: dict, side: str) -> str:
    """多边会场的固定秩序说明；双边场景返回空串，不改变旧 Prompt。"""
    parties = [party for party in scenario.get("parties") or [] if isinstance(party, dict)]
    if len(parties) <= 2:
        return ""
    order = [str(party.get("id")) for party in parties if party.get("id")]
    names = {
        str(party.get("id")): str(party.get("name") or party.get("id"))
        for party in parties
        if party.get("id")
    }
    others = [name for pid, name in names.items() if pid != side]
    lines = [
        "## 多边会场与发言秩序",
        f"- 本局为 {len(parties)} 方多边磋商，固定发言顺序："
        + " → ".join(names.get(pid, pid) for pid in order)
        + "。",
        f"- 你的席位：{names.get(side, side)}（{side}）。其他各方：{'、'.join(others)}。",
        "- 每方每轮最多一手；轮到你时再发言，不插队、不跳过其他方、不额外触发回应。",
        "- 定向发言（target_party_id）只改变本条发言的称呼对象，仍是公开行动；"
        "被点名方轮到自己时再回应，其他方也按固定顺序行动。",
        # 12/12 阶段十二（W16）：暗线不再是「一段自由文本」，而是三类可判定行动的
        # 交易单。措辞必须跟着换：旧文案「私密交换只能走 side_talk」会让模型以为
        # 可以口头约定任何事（保证条款通过、承诺指数、交换情报），而那些恰好是
        # 契约层会拒掉、判定层永远判不出来的一类承诺。
        "- 场下接触只能通过交易单（side_talk）发生：只能承诺「投票 / 提案 / 不作为」"
        "三类行动，不得承诺条款结果、指数变化、情报或公开表态；交易内容只有参与"
        "双方可见，不得在公开发言里提及谁和谁在场下谈了什么。",
        "- 已接受的交易单是硬约束：轮到你提案或投票时，必须履行「你的未结承诺」，"
        "不得无意违约；违约只影响对方对你的信任，不会公开广播。",
    ]
    return "\n".join(lines)


# ---------------------------------------------------------------------------
# 12/12 阶段十二（W16）：本方未结的场下承诺
# ---------------------------------------------------------------------------
#: 三类币种的中文说法（与 PRD §3.2 同名，不另起一套词）。
OBLIGATION_KIND_LABELS = {"vote": "投票", "propose": "提案", "inaction": "不作为"}
#: 判定时点的一句话说明：让在线模型知道「什么时候必须做到」，不需要它读事件。
OBLIGATION_DUE_LABELS = {
    "vote": "该条款表决时投赞成",
    "propose": "在该条款冻结之前正式提交",
    "inaction": "在该条款冻结之前都不要正式提交",
}


def obligations_section(obligations: list[dict] | None) -> str:
    """「你的未结承诺」：本方已接受、尚未结算的暗线义务摘要（在线 prompt 用）。

    只写四样东西：和谁的单、欠哪一类行动、哪条条款的哪个取值、什么时候必须做到。
    **不写**对方的私牌（底线 / 权重 / BATNA / 隐藏任务）、不写信任分、不写对方欠了
    什么以外的任何推断——模型只需要知道自己必须做什么，知道得越多越容易在公开发言
    里把场下内容说漏（PRD §6 可见性矩阵）。

    空表返回空串：没有承诺时 prompt 一个字都不加，旧行为不变。
    """
    rows = [row for row in obligations or [] if isinstance(row, dict)]
    if not rows:
        return ""
    lines = ["## 你的未结场下承诺（必须在条款流程里履行）"]
    for row in rows:
        kind = row.get("kind")
        label = OBLIGATION_KIND_LABELS.get(kind, str(kind or "行动"))
        clause = row.get("clause_name") or row.get("clause") or "未命名条款"
        clause_id = row.get("clause")
        due = OBLIGATION_DUE_LABELS.get(kind)
        option = row.get("option")
        # 票类只承诺「投赞成」，不承诺条款通过；提案 / 不作为承诺的是「提交 / 不提交」。
        action = (
            f"对「{clause}」（{clause_id}）的取值 {option} 投赞成"
            if kind == "vote"
            else f"正式提交「{clause}」（{clause_id}）= {option}"
            if kind == "propose"
            else f"不要正式提交「{clause}」（{clause_id}）= {option}"
        )
        tail = f"；{due}" if due else ""
        lines.append(f"- 与 {row.get('other')} 的协议：{action}{tail}。")
    lines.append(
        "履行口径：只有「正式报价里的条款取值」算提交，公开表态与草稿都不算；"
        "条款冻结后不再接受新的提交，做不到即记违约。不要为了躲开承诺而提前退出谈判。"
    )
    return "\n".join(lines)



def build_scenario_prompt(md: str, scenario: dict, side: str) -> str:
    """用场景变量填充 System Prompt 模板，并附上本场景的事实与假设。"""
    import neg_cli as neg  # 延迟导入，避免与 api.py 的导入顺序耦合

    text = neg.extract_system_prompt(md)
    for key, value in scenario_prompt_vars(scenario, side).items():
        token = "{" + key + "}"
        if token in text:
            text = text.replace(token, str(value))

    rules = clause_rules_section(scenario)
    block = "\n\n".join(
        part
        for part in (
            multiparty_section(scenario, side),
            rules,
            cards_section(),
            facts_section(scenario),
        )
        if part
    )
    if block:
        marker = "## 输出格式"
        if marker in text:
            text = text.replace(marker, block + "\n\n" + marker, 1)
        else:
            text = text.rstrip() + "\n\n" + block
    return text


def cards_section() -> str:
    """行动卡 12·17：把 7 张卡池及口径写进 System Prompt。

    与在线/离线共用同一份 card_registry.json；这里只做可读投影，不发明规则。
    """
    import json
    from pathlib import Path

    path = Path(__file__).resolve().with_name("card_registry.json")
    try:
        registry = json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return ""
    cards = registry.get("cards") or []
    if not cards:
        return ""
    lines = [
        "## 行动卡（一手一张，除宣布退出外必须携带）",
        "可用行动卡如下（card_id：卡名｜可执行 action_type｜冷却/每局次数｜口径）：",
    ]
    for card in cards:
        actions = "/".join(card.get("action_types") or [])
        cooldown = card.get("cooldown") or 0
        uses = card.get("uses_per_game")
        limit = f"每局{uses}次" if uses else "不限次"
        lines.append(
            f"- {card.get('id')}：{card.get('name')}｜{actions}｜冷却{cooldown}/{limit}｜{card.get('desc')}"
        )
    lines.append(
        "口径：表明立场无变更时用 statement 且 offer_patch={}；条件交换必须同时给出 offer_patch（我方让步）"
        "与 asks（[{party,clause,option}] 索取）；战略沉默用 silence，public_message 必须为空串，"
        "不产生新版本，不占过渡次数，但双边最终方案回应阶段不可用。"
    )
    return "\n".join(lines)

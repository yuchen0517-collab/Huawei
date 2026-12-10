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

from typing import Any, Optional

FACT_TYPE_ORDER = ("背景", "立场", "行动", "数据", "事件")
MAX_FACTS = 12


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
    """逐条款写清合法取值：数值填数字+范围步长，枚举填 option_id。"""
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
    return "\n".join(lines)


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
    lines = ["## 可引用的事实（唯一依据，不得编造）"]
    for fact in facts[:MAX_FACTS]:
        source = (fact.get("source") or {}).get("name") or "未标注来源"
        label = fact.get("type") or "事实"
        lines.append(f"- 【{label}】{fact.get('text', '')}（来源：{source}）")
    if assumptions:
        lines += ["", "## 教学假设（不是事实，不得当作现实依据）"]
        lines += [f"- {item}" for item in assumptions]
    lines += [
        "",
        "### 引用规则",
        "1. 数字、机构名与条款必须与上文一致，不得四舍五入或自行编造。",
        "2. 标注为「教学假设」的内容只能作为推演前提，不得说成既成事实。",
        "3. 没有依据的事改用定性表述（「我方关切」「有待评估」），不要给具体数字。",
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
        "- 私密交换、密约与隐藏日志只能走 side_talk，不得在公开发言里冒充私聊。",
    ]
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
        for part in (multiparty_section(scenario, side), rules, facts_section(scenario))
        if part
    )
    if block:
        marker = "## 输出格式"
        if marker in text:
            text = text.replace(marker, block + "\n\n" + marker, 1)
        else:
            text = text.rstrip() + "\n\n" + block
    return text

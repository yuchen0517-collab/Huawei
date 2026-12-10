# -*- coding: utf-8 -*-
"""从 case.json 重新生成 briefing.md（人读简报）。

用法：
    python scripts/gen_briefing.py                # 重建全部案例
    python scripts/gen_briefing.py sixparty-2005  # 只重建指定案例

约定（见 cases/README.md）：先改 case.json，再跑本脚本；手改 md 不会回写 JSON。
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CASES_DIR = ROOT / "cases"


def fmt_num(value):
    """0.25 -> '0.25'；0.4 -> '0.4'；整数 -> '60'。"""
    if isinstance(value, float) and value.is_integer():
        return str(int(value))
    return str(value)


def fmt_goals(goals):
    parts = []
    for g in goals:
        parts.append(f"{g['issue_id']}→{fmt_num(g['target'])}（权重{fmt_num(g['weight'])}）")
    return "；".join(parts) if parts else "—"


def fmt_redlines(redlines):
    parts = []
    for r in redlines:
        value = r["value"]
        if isinstance(value, list):
            value = json.dumps(value, ensure_ascii=False, separators=(",", ":"))
        hard = "（硬）" if r.get("hard") else ""
        parts.append(f"{r['issue_id']} {r['op']} {value}{hard}")
    return "；".join(parts) if parts else "—"


def fmt_constraints(constraints):
    return "；".join(constraints) if constraints else "—"


def fmt_quotes(quotes):
    if not quotes:
        return "—"
    return "；".join(
        f"{q['text']}（{q['source_id']}）" if q.get("source_id") else q["text"]
        for q in quotes
    )


def public_section(party):
    pub = party.get("public", {})
    position = pub.get("position", "—")
    for phrase in pub.get("position_highlights", []):
        position = position.replace(phrase, f"<mark>{phrase}</mark>")
    lines = [
        f"### {party['name']}（{party['party_id']}）",
        "",
        f"- 机构：{pub.get('institution', '—')}",
        f"- 公开立场：{position}",
        f"- 风格：{pub.get('style', '—')}",
        f"- 公开约束：{fmt_constraints(pub.get('public_constraints', []))}",
        f"- 关键表态：{fmt_quotes(pub.get('key_quotes', []))}",
    ]
    return "\n".join(lines)


def private_section(party):
    priv = party.get("private", {})
    batna = priv.get("batna") or {}
    batna_text = batna.get("description", "—")
    if batna.get("utility") is not None:
        batna_text += f"（效用 {fmt_num(batna['utility'])}）"
    lines = [
        f"### {party['name']}（{party['party_id']}）",
        "",
        f"- 目标：{fmt_goals(priv.get('goals', []))}",
        f"- 红线：{fmt_redlines(priv.get('redlines', []))}",
        f"- BATNA：{batna_text}",
        f"- 隐藏任务：{priv.get('hidden_task', '—')}",
        f"- 胜负条件：{priv.get('win_condition', '—')}",
    ]
    return "\n".join(lines)


def render(data):
    meta = data["meta"]
    parts = [
        f"# {meta['title']} · 谈判前简报",
        "",
        f"> 类型：{meta.get('case_type_label', '')}｜时间：{meta['timeframe']}｜决策点：{meta['decision_point']}",
        "",
        "## 背景",
        "",
        data.get("background", "").strip(),
        "",
        "## 时间线",
        "",
        *[
            f"- {t['date']}：{t['event']}（{t['source_id']}）"
            for t in data.get("timeline", [])
        ],
        "",
        "## 各方公开档案",
        "",
        "\n\n".join(public_section(p) for p in data["parties"]),
        "",
        "## 各方机密页（UI 按 viewer 裁剪）",
        "",
        "\n\n".join(private_section(p) for p in data["parties"]),
        "",
    ]
    return "\n".join(parts)


def main():
    wanted = sys.argv[1:]
    case_dirs = sorted(p for p in CASES_DIR.iterdir() if p.is_dir())
    count = 0
    for case_dir in case_dirs:
        if wanted and case_dir.name not in wanted:
            continue
        case_path = case_dir / "case.json"
        if not case_path.exists():
            continue
        data = json.loads(case_path.read_text(encoding="utf-8"))
        if data.get("meta", {}).get("case_id") != case_dir.name:
            raise SystemExit(f"{case_path} 的 meta.case_id 与目录名不一致。")
        out = case_dir / "briefing.md"
        out.write_text(render(data), encoding="utf-8", newline="\n")
        print(f"已生成 {out.relative_to(ROOT)}")
        count += 1
    if not count:
        raise SystemExit("没有匹配的案例。")


if __name__ == "__main__":
    main()

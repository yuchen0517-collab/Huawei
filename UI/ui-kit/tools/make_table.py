# -*- coding: utf-8 -*-
"""从 manifest.json 生成组件清单 markdown 表（贴进 README.md 用）。"""
import json
from pathlib import Path

KIT = Path(__file__).resolve().parents[1]
m = json.loads((KIT / "manifest.json").read_text(encoding="utf-8"))

rows = ["| # | 组件 | 分组 | 选择器 | 状态 | 来源 |", "|---|---|---|---|---|---|"]
for c in m["components"]:
    sel = c["selector"].replace("|", "／")
    rows.append("| `%s` | %s | %s | `%s` | %s | %s |" % (
        c["id"].split("-")[0], c["name"], c["group"], sel,
        " · ".join(c["states"]), c["owner"]))

un = m.get("unused") or []
if un:
    rows.append("")
    rows.append("未上屏（放在 `unused/`，页面不加载）：")
    for u in un:
        rows.append("- `%s` — %s" % (u["css"], u["why"]))

out = "\n".join(rows)
print(out)
(KIT / "_table.md").write_text(out + "\n", encoding="utf-8")

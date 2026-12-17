#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""把 B 组的 5 个正式选题卡接入案例库。

数据来源：
- cases/B/选题卡_*.md（议题、席位、来源、事实、事件）
- cases/B/position_highlights.json（公开立场高亮）
- cases/B/illustrations/<case_id>/（事件插画）

运行：
    python scripts/build_b_cases.py
"""

from __future__ import annotations

import json
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CASES_DIR = ROOT / "cases"
B_DIR = CASES_DIR / "B"

sys.path.insert(0, str(ROOT / "scripts"))
import gen_briefing  # noqa: E402


CARD_FILES = {
    "us-japan-trade-2019": "选题卡_us-japan-trade-2019.md",
    "us-australia-fta-2004": "选题卡_us-australia-fta-2004.md",
    "us-mexico-minute-323": "选题卡_us-mexico-minute-323.md",
    "un-china-representation-1971": "选题卡_un-china-representation-1971.md",
    "uniting-for-peace-1950": "选题卡_uniting-for-peace-1950.md",
}


def G(issue_id, target, weight, direction="ranked"):
    return {
        "issue_id": issue_id,
        "target": target,
        "weight": weight,
        "direction": direction,
    }


def R(issue_id, op, value, hard, reason):
    return {
        "issue_id": issue_id,
        "op": op,
        "value": value,
        "hard": hard,
        "reason": reason,
    }


def Q(source_id, text):
    return {"source_id": source_id, "text": text}


def A(assumption_id, text, reason, affects):
    return {
        "assumption_id": assumption_id,
        "text": text,
        "reason": reason,
        "affects": affects,
    }


def standard_endings(
    *,
    signatories_min,
    deadlock_title,
    deadlock_summary,
    deadlock_epilogue,
    collapse_title,
    collapse_summary,
    collapse_epilogue,
    timeout_title,
    timeout_summary,
    timeout_epilogue,
):
    return [
        {
            "ending_id": "E04",
            "title": deadlock_title,
            "type": "deadlock",
            "condition": {
                "terminal": ["DEADLOCK"],
                "clauses": {},
                "signatories_min": 0,
                "indices": {},
                "flags": [],
            },
            "summary": deadlock_summary,
            "epilogue": deadlock_epilogue,
            "unlock_hint": "谈判陷入僵局",
            "rarity": "common",
        },
        {
            "ending_id": "E05",
            "title": collapse_title,
            "type": "collapse",
            "condition": {
                "terminal": ["WITHDRAWAL"],
                "clauses": {},
                "signatories_min": 0,
                "indices": {},
                "flags": [],
            },
            "summary": collapse_summary,
            "epilogue": collapse_epilogue,
            "unlock_hint": "一方退出或谈判破裂",
            "rarity": "rare",
        },
        {
            "ending_id": "E06",
            "title": timeout_title,
            "type": "deadlock",
            "condition": {
                "terminal": ["TIMEOUT"],
                "clauses": {},
                "signatories_min": 0,
                "indices": {},
                "flags": [],
            },
            "summary": timeout_summary,
            "epilogue": timeout_epilogue,
            "unlock_hint": "拖到轮次用尽",
            "rarity": "common",
        },
        {
            "ending_id": "E07",
            "title": "维持现状",
            "type": "deadlock",
            "condition": {
                "terminal": ["FULL_AGREEMENT", "PARTIAL_AGREEMENT"],
                "clauses": {},
                "signatories_min": signatories_min,
                "indices": {},
                "flags": ["clauses_all_maintained"],
            },
            "summary": "全部条款维持现状，未形成新约定。",
            "epilogue": "这一轮没有形成新的约定，各方退回原有立场。旧文本与旧安排继续有效，但问题本身没有被解决，下一轮还需要重新排议程。",
            "unlock_hint": "一条新约定都没形成",
            "rarity": "common",
        },
        {
            "ending_id": "E08",
            "title": "部分条款通过",
            "type": "partial",
            "condition": {
                "terminal": ["FULL_AGREEMENT", "PARTIAL_AGREEMENT"],
                "clauses": {},
                "signatories_min": signatories_min,
                "indices": {},
                "flags": ["clauses_partially_passed"],
            },
            "summary": "部分条款形成新约定，其余维持现状。",
            "epilogue": "部分条款写进了新文本，其余保持原有安排。协议在执行上留下缺口，但已通过的条款为下一轮提供了起点。",
            "unlock_hint": "只谈成一部分条款",
            "rarity": "common",
        },
    ]


CASE_SPECS = {
    "us-japan-trade-2019": {
        "card": CARD_FILES["us-japan-trade-2019"],
        "title": "2019·美日贸易协定：农产品准入与汽车关税的交换",
        "case_type_label": "史料局·双边",
        "timeframe": "2018-10-16 至 2020-01-01",
        "decision_point": "2019-10-07 美日贸易协定签署前夜",
        "summary": "美国用「不加征汽车关税」换日本开放农产品市场；日本用农产品让步换汽车与工业品的确定性。",
        "seat_labels": {
            "us": "美国（USTR）",
            "jp": "日本（外务省/经产省/农林水产省）",
        },
        "role_labels": {"us": "美方", "jp": "日方"},
        "vote_rule": {"mode": "unanimity", "threshold": 1, "veto": []},
        "max_rounds": None,
        "decision_nodes": [
            {"round": 3, "label": "先谈农产品还是先谈数字规则", "options": ["先农产品", "先数字", "同步"]},
            {"round": 6, "label": "汽车 232 关税是否写入文本", "options": ["写入协定", "仅联合声明", "不承诺"]},
            {"round": 9, "label": "农产品开放是否到 CP-TPP 水平", "options": ["到 CP-TPP", "分阶段配额", "仅小幅下调"]},
        ],
        "briefing_source_ids": ["S01", "S02", "S06", "S07", "S12"],
        "relationships_initial": {
            "us": {"jp": 55},
            "jp": {"us": 50},
        },
        "background": "2018 年 10 月，美国正式通知国会拟启动对日贸易谈判。2019 年 4 月起双方在华盛顿启动磋商，议题集中在日本农产品市场准入与美国对汽车及零部件的 232 关税选项。美方希望以日本开放牛肉、猪肉、小麦、乳制品等市场换取农业出口，日方则要求美方明确不加征汽车关税，并以 TPP11 已达成的水平为上限。2019 年 9 月 25 日双方发表联合声明宣布达成一致，10 月 7 日签署贸易协定与数字贸易协定。本轮为 2019-10-07 签署前夜的封闭式双边磋商；汽车关税属于联合声明/场外承诺，数字贸易规则与原产地标准同步谈判。",
        "assumptions": [
            A(
                "A1",
                "I2 汽车及零部件关税不在 2019 年协定文本内，本局把它作为 2019-09-25 联合声明/日本外务省记者会的场外承诺处理；历史回放按 O1 记录。",
                "选题卡已按 A 决定保留 I2，同时明确其不属于协定文本；本局需要把场外承诺写成可报价条款。",
                ["I2"],
            ),
            A(
                "A2",
                "日本农产品让步最终为分阶段削减并设国别配额（O2），低于 CP-TPP 全面开放（O1）；本局不逐项复刻牛肉、猪肉、小麦、乳制品税率。",
                "选题卡与 USTR 摘要只给方向与规模，未给逐项税率；O2 已能表达「分阶段 + 配额」的交换结构。",
                ["I1"],
            ),
            A(
                "A3",
                "各方目标权重、红线与成对信任为教学设定，不代表各方正式授权。",
                "公开来源没有公布谈判授权与内部权重；本局只保证方向与相对排序符合选题卡。",
                ["I1", "I2", "I3", "I4"],
            ),
        ],
        "timeline": [
            {"date": "2018-10-16", "event": "USTR 正式通知国会拟启动对日贸易谈判", "source_id": "S02"},
            {"date": "2019-04-15", "event": "USTR 与茂木在华盛顿会谈；S02 记谈判于 2019 年 4 月启动", "source_id": "S08"},
            {"date": "2019-09-25", "event": "美日发表联合声明，宣布就贸易协定达成一致", "source_id": "S02"},
            {"date": "2019-10-07", "event": "签署 U.S.-Japan Trade Agreement 与 Digital Trade Agreement", "source_id": "S02"},
            {"date": "2020-01-01", "event": "两项协定生效", "source_id": "S05"},
        ],
        "parties": {
            "us": {
                "style": "以关税筹码换农产品准入，把汽车保证留在文本外",
                "constraints": [
                    "农业州要求日本开放牛肉、猪肉、小麦、乳制品",
                    "不在协定文本中写入汽车 232 关税承诺",
                    "国会要求保留可随时恢复关税的选项",
                ],
                "quotes": [
                    Q("S01", "Japan will eliminate or lower tariffs for certain U.S. agricultural products."),
                    Q("S02", "On October 7, 2019, the United States and Japan signed the U.S.-Japan Trade Agreement"),
                ],
                "goals": [
                    G("I1", "O1", 0.35),
                    G("I2", "O2", 0.20),
                    G("I3", "O1", 0.25),
                    G("I4", "O1", 0.20),
                ],
                "redlines": [
                    R("I1", "in", ["O1", "O2", "O3"], True, "不接受维持农产品现状（O4）"),
                    R("I3", "in", ["O1", "O2"], True, "数字贸易至少要有有限条款（不接受 O3 不纳入）"),
                ],
                "batna": {
                    "utility": 45,
                    "description": "维持现有关税与 232 汽车关税选项，继续以关税施压。",
                    "basis": "美国保留 232 条款选项，农业州持续施压。",
                },
                "hidden_task": "在不把汽车关税承诺写成协定条款的前提下，拿到日本农产品降税表。",
                "priority_ranking": ["I1", "I3", "I2", "I4"],
                "win_condition": "日本在 I1 至少到 O2 且 I3 到 O1，美方保留 I2 的关税选项。",
            },
            "jp": {
                "style": "以 TPP11 水平为锚，先换汽车关税确定性",
                "constraints": [
                    "农产品让步不超过 TPP11 已达成的水平",
                    "汽车及零部件关税须获得美方明确保证",
                    "国内农业团体反对大幅开放敏感品",
                ],
                "quotes": [
                    Q("S07", "the both sides reached final agreement on the Japan-United States Trade Agreement"),
                    Q("S12", "measures such as quantitative restrictions and voluntary export restrictions will not be imposed"),
                ],
                "goals": [
                    G("I1", "O3", 0.35),
                    G("I2", "O1", 0.30),
                    G("I3", "O2", 0.15),
                    G("I4", "O1", 0.20),
                ],
                "redlines": [
                    R("I2", "in", ["O1"], True, "不接受美方保留加征 232 汽车关税的选项"),
                    R("I1", "in", ["O1", "O2", "O3"], True, "不能维持农产品市场现状（O4）"),
                ],
                "batna": {
                    "utility": 50,
                    "description": "继续按 TPP11 框架与中国、欧盟等谈判，同时承受美国 232 汽车关税威胁。",
                    "basis": "日本已加入 TPP11，具备替代市场。",
                },
                "hidden_task": "用有限农产品让步换取美方不新增汽车关税的明确承诺。",
                "priority_ranking": ["I2", "I1", "I4", "I3"],
                "win_condition": "I2 到 O1（书面或联合声明）且 I1 不高于 O2。",
            },
        },
        "endings": [
            {
                "ending_id": "E01",
                "title": "美日贸易与数字贸易协定签署",
                "type": "full",
                "condition": {
                    "terminal": ["FULL_AGREEMENT"],
                    "clauses": {
                        "I1": {"op": "in", "value": ["O1", "O2"]},
                        "I2": {"op": "in", "value": ["O1"]},
                        "I3": {"op": "in", "value": ["O1"]},
                        "I4": {"op": "in", "value": ["O1", "O2"]},
                    },
                    "signatories_min": 2,
                    "indices": {},
                    "flags": [],
                },
                "summary": "日本分阶段开放农产品，美日签署货物与数字贸易协定。",
                "epilogue": "2019-10-07 签署的两份协定把农产品降税表与数字贸易高标准规则固定下来；汽车 232 关税未写入文本，只以 2019-09-25 联合声明/外务省记者会的场外承诺处理。日本得到不新增的保证，美国保留随时恢复的选项，文本之外的汽车安排仍是下一轮摩擦的引信。",
                "unlock_hint": "农产品与数字规则同时落定",
                "rarity": "common",
            },
            {
                "ending_id": "E02",
                "title": "只签货物协定",
                "type": "partial",
                "condition": {
                    "terminal": ["PARTIAL_AGREEMENT"],
                    "clauses": {
                        "I1": {"op": "in", "value": ["O2", "O3"]},
                        "I2": {"op": "in", "value": ["O1"]},
                        "I4": {"op": "in", "value": ["O1", "O2"]},
                    },
                    "signatories_min": 2,
                    "indices": {},
                    "flags": [],
                },
                "summary": "货物协定先签，数字贸易规则留待后续。",
                "epilogue": "双方先把农产品降税与原产地规则写成文本，数字贸易规则因跨境数据流动与数字税条款未谈拢而留到下一轮。日本拿到汽车关税的场外保证，美国拿到部分农产品市场准入；谈判没有破裂，但数字规则的时间表被推后。",
                "unlock_hint": "货物先行，数字留白",
                "rarity": "common",
            },
            {
                "ending_id": "E03",
                "title": "数字贸易先行",
                "type": "framework",
                "condition": {
                    "terminal": ["PARTIAL_AGREEMENT"],
                    "clauses": {
                        "I1": {"op": "in", "value": ["O4"]},
                        "I2": {"op": "in", "value": ["O1"]},
                        "I3": {"op": "in", "value": ["O1"]},
                    },
                    "signatories_min": 2,
                    "indices": {},
                    "flags": [],
                },
                "summary": "数字贸易规则先落地，农产品市场准入未谈成。",
                "epilogue": "数字贸易协定先签署，跨境数据流动与禁止数据本地化写进高标准条款；农产品降税表因日本国内敏感品阻力未能落地。美方在汽车关税上给了场外保证，但货物市场准入的窗口被推迟。",
                "unlock_hint": "先把数字规则签下来",
                "rarity": "rare",
            },
        ] + standard_endings(
            signatories_min=2,
            deadlock_title="汽车关税挡住协议",
            deadlock_summary="美方拒绝写明不加征 232 关税，日方不签。",
            deadlock_epilogue="谈判在汽车关税上卡死：美方只肯说维持现有选项，日方要求明确不加征；双方都把这条视为不能退让的底线，最终没有形成可签署文本。",
            collapse_title="谈判破裂",
            collapse_summary="双方互相指责缺乏诚意，磋商中止。",
            collapse_epilogue="农产品与汽车两条线同时失控，代表各自回国请示后谈判中止。美日同盟仍在，但贸易协定的窗口被关闭，下一轮需要重新安排议程。",
            timeout_title="轮次耗尽",
            timeout_summary="磋商拖到轮次用尽，未形成最终文本。",
            timeout_epilogue="议程在数字规则与原产地条款间来回拉扯，轮次用完仍没有全套文本。双方同意继续工作层磋商，但本轮没有可签署的结果。",
        ),
        "coach_notes": [
            {
                "issue_id": "I1",
                "leverage": "美国农业州是谈判的真实需求方，日方愿意在 TPP11 水平内让步；用 I2 的汽车保证换 I1。",
                "common_mistake": "一上来要求日本全面开放敏感品，逼日本拿 TPP11 上限当挡箭牌。",
                "specific_advice": "先承诺 I2=O1（不加征 232），再要求 I1 从 O4 走到 O2。",
                "if_rejected": "改把 I1 降到 O3，换 I4=O1 的工业品安排。",
                "red_flag": "日本只说按 TPP11 水平却拒绝写具体降税表，说明它在拖。",
            },
            {
                "issue_id": "I2",
                "leverage": "汽车关税是日本的命门，也是美国最便宜的筹码。",
                "common_mistake": "把 I2 写成协定条款，日方会因国内程序不签；美方也失去筹码。",
                "specific_advice": "用联合声明/场外承诺处理 I2=O1，文本里保留美方维持现状的表述。",
                "if_rejected": "改给 I2=O2 并换 I1 到 O1，但日本可能拒绝签字。",
                "red_flag": "美方只肯给口头保证，日方就会在别的条款上加价。",
            },
            {
                "issue_id": "I3",
                "leverage": "日本需要数字贸易规则的市场确定性，但不愿被数字税约束绑死。",
                "common_mistake": "把数字税约束写得太满，日本把 I3 退回 O2。",
                "specific_advice": "先接受 O1 的跨境数据流动与禁本地化，数字税约束留到执行附件。",
                "if_rejected": "退到 O2 有限条款，换 I1 保持 O2。",
                "red_flag": "日方开始把数字贸易与汽车谈判分开，说明它怕被捆绑。",
            },
            {
                "issue_id": "I4",
                "leverage": "原产地与产品标准是美日产业界的共同利益，不是谁压谁。",
                "common_mistake": "单独设计美日规则，导致企业双层合规、国会反对。",
                "specific_advice": "把 I4 定在 O1（与 CP-TPP 对齐），用它换日本在 I1 上的具体降税表。",
                "if_rejected": "退到 O2 单独规则，但要求日方在 I2 让步。",
                "red_flag": "日方要求把原产地规则与数字贸易分开签，说明它想拆分打包。",
            },
        ],
        "historical": {
            "ending_id": "E01",
            "terminal_type": "FULL_AGREEMENT",
            "clause_values": {
                "农产品市场准入": "O2",
                "汽车及零部件关税": "O1",
                "数字贸易规则": "O1",
                "原产地与产品标准": "O1",
            },
            "passed_clauses": [
                "农产品市场准入",
                "汽车及零部件关税",
                "数字贸易规则",
                "原产地与产品标准",
            ],
            "signatories": ["us", "jp"],
        },
    },
    "us-australia-fta-2004": {
        "card": CARD_FILES["us-australia-fta-2004"],
        "title": "2004·美澳自由贸易协定：制造业关税、农业配额与规则让渡",
        "case_type_label": "史料局·双边",
        "timeframe": "2002-11-13 至 2005-01-01",
        "decision_point": "2004-05-18 美澳自由贸易协定签署前夜",
        "summary": "美国要澳大利亚在知识产权、投资审查上让步，澳大利亚要美国立即取消制造业关税并开放农业（糖、牛肉、乳品）。",
        "seat_labels": {
            "us": "美国（USTR）",
            "au": "澳大利亚（DFAT/贸易部）",
        },
        "role_labels": {"us": "美方", "au": "澳方"},
        "vote_rule": {"mode": "unanimity", "threshold": 1, "veto": []},
        "max_rounds": None,
        "decision_nodes": [
            {"round": 2, "label": "先谈制造业关税还是先谈知识产权与药品", "options": ["先关税", "先知识产权", "同步"]},
            {"round": 5, "label": "糖与乳品是否开放", "options": ["全面开放", "配额分阶段", "维持例外"]},
            {"round": 8, "label": "劳工与环境是否纳入可执行条款", "options": ["可执行条款", "仅合作机制", "不纳入"]},
        ],
        "briefing_source_ids": ["S01", "S02", "S03", "S07", "S09"],
        "relationships_initial": {
            "us": {"au": 65},
            "au": {"us": 65},
        },
        "background": "2002 年 11 月 13 日，USTR 通知国会并宣布启动美澳自由贸易协定谈判。双方在制造业关税、农产品准入、投资审查、知识产权与药品、劳工与环境等议题上展开磋商。美方要求澳大利亚在知识产权和投资规则上让步，同时保留糖与部分乳品的保护；澳方要求美国立即取消制造业关税并开放农业（糖、牛肉、乳品）。2004 年 2 月 8 日 USTR 发布协定摘要，5 月 18 日签署，2005 年 1 月 1 日生效。本轮为 2004-05-18 签署前夜的封闭式双边磋商，糖与乳品例外、劳工/环境章节和药品数据保护是最后争议。",
        "assumptions": [
            A(
                "A1",
                "I2 用 O2 表示配额 + 分阶段：糖维持既有配额，乳品超配额关税不变，牛肉与乳品按配额逐年扩大；本局不逐项复刻税率。",
                "选题卡已核糖与乳品的例外；逐项税率不在本局可报价粒度内。",
                ["I2"],
            ),
            A(
                "A2",
                "AUSFTA 第 18/19 章劳工与环境在本局按仅合作机制（O2）处理，没有提升为可诉争端解决条款。",
                "A 已决定保留 I5 并按 S09/S10 补来源；本局不逐条复刻章节条文。",
                ["I5"],
            ),
            A(
                "A3",
                "各方目标权重、红线与成对信任为教学设定，不代表各方正式授权。",
                "公开来源没有公布谈判授权与内部权重；本局只保证方向与相对排序符合选题卡。",
                ["I1", "I2", "I3", "I4", "I5"],
            ),
        ],
        "timeline": [
            {"date": "2002-11-13", "event": "USTR 通知国会并宣布启动美澳 FTA 谈判", "source_id": "S07"},
            {"date": "2003-05-19", "event": "美澳 FTA 第二轮谈判在夏威夷举行", "source_id": "S08"},
            {"date": "2003-10-27", "event": "美澳 FTA 第四轮谈判在堪培拉举行", "source_id": "S08"},
            {"date": "2004-02-08", "event": "USTR 发布协定摘要（Summary）", "source_id": "S02"},
            {"date": "2004-05-18", "event": "美澳签署自由贸易协定", "source_id": "S01"},
            {"date": "2005-01-01", "event": "美澳 FTA 生效", "source_id": "S03"},
        ],
        "parties": {
            "us": {
                "style": "以规则换市场，农业敏感品不让步",
                "constraints": [
                    "知识产权与药品数据保护不得弱化",
                    "糖与部分乳品维持配额/例外",
                    "国会与劳工团体要求劳工环境可执行条款",
                ],
                "quotes": [
                    Q("S01", "eliminate more than 99 percent of manufactured goods tariffs between the two countries from day one"),
                    Q("S02", "most significant immediate reduction of industrial tariffs ever achieved"),
                ],
                "goals": [
                    G("I1", "O1", 0.20),
                    G("I2", "O2", 0.25),
                    G("I3", "O1", 0.15),
                    G("I4", "O1", 0.25),
                    G("I5", "O2", 0.15),
                ],
                "redlines": [
                    R("I2", "in", ["O2", "O3", "O4"], True, "糖与乳品不能全面开放（不接受 O1）"),
                    R("I4", "in", ["O1", "O2"], True, "知识产权与药品条款不能弱化（不接受 O3）"),
                ],
                "batna": {
                    "utility": 45,
                    "description": "维持现有关税与投资审查，继续在 WTO/区域框架施压。",
                    "basis": "美国农产品与知识产权游说团体支持强硬。",
                },
                "hidden_task": "用制造业关税让步换取澳大利亚在知识产权与投资规则上的让步。",
                "priority_ranking": ["I4", "I2", "I1", "I3", "I5"],
                "win_condition": "I4=O1、I3 不收紧（O1/O2），且 I2 不全面开放。",
            },
            "au": {
                "style": "以农业与制造业市场准入为优先，愿在规则上让步",
                "constraints": [
                    "制造业要求首日零关税",
                    "农业要求糖、牛肉、乳品进入美国市场",
                    "投资审查与知识产权不能牺牲主权裁量",
                ],
                "quotes": [
                    Q("S06", "signed by the Minister for Trade, Mark Vaile and United States Trade Representative"),
                    Q("S01", "signed a landmark Free Trade Agreement"),
                ],
                "goals": [
                    G("I1", "O1", 0.30),
                    G("I2", "O2", 0.30),
                    G("I3", "O2", 0.15),
                    G("I4", "O2", 0.10),
                    G("I5", "O2", 0.15),
                ],
                "redlines": [
                    R("I1", "in", ["O1", "O2"], True, "必须取消或分阶段取消制造业关税（不接受 O3/O4）"),
                    R("I2", "in", ["O1", "O2"], True, "农业必须获得实质准入（不接受 O3/O4）"),
                ],
                "batna": {
                    "utility": 50,
                    "description": "继续在 CP-TPP/其他 FTA 框架下推进，制造业承担关税成本。",
                    "basis": "澳大利亚是农业出口国，需要美国市场准入。",
                },
                "hidden_task": "用投资审查与知识产权让步换取制造业与农业市场准入。",
                "priority_ranking": ["I1", "I2", "I3", "I5", "I4"],
                "win_condition": "I1=O1 且 I2 至少 O2。",
            },
        },
        "endings": [
            {
                "ending_id": "E01",
                "title": "美澳自由贸易协定签署",
                "type": "full",
                "condition": {
                    "terminal": ["FULL_AGREEMENT"],
                    "clauses": {
                        "I1": {"op": "in", "value": ["O1"]},
                        "I2": {"op": "in", "value": ["O1", "O2"]},
                        "I3": {"op": "in", "value": ["O1", "O2"]},
                        "I4": {"op": "in", "value": ["O1", "O2"]},
                        "I5": {"op": "in", "value": ["O1", "O2"]},
                    },
                    "signatories_min": 2,
                    "indices": {},
                    "flags": [],
                },
                "summary": "制造业关税首日取消，农业按配额开放，知识产权与投资规则同步。",
                "epilogue": "2004-05-18 签署的美澳 FTA 把 99% 以上制造业关税从第一天起取消，牛肉与乳品按配额逐年扩大，糖维持原有配额、不进一步开放；投资审查门槛与知识产权/药品数据保护按美方要求调整，劳工与环境以合作机制入章。双方都拿到核心利益，但糖与药品条款的争议被推到国内批准阶段。",
                "unlock_hint": "制造业、农业与规则同时成交",
                "rarity": "common",
            },
            {
                "ending_id": "E02",
                "title": "只签工业品与规则",
                "type": "partial",
                "condition": {
                    "terminal": ["PARTIAL_AGREEMENT"],
                    "clauses": {
                        "I1": {"op": "in", "value": ["O1", "O2"]},
                        "I2": {"op": "in", "value": ["O3", "O4"]},
                        "I4": {"op": "in", "value": ["O1", "O2"]},
                    },
                    "signatories_min": 2,
                    "indices": {},
                    "flags": [],
                },
                "summary": "制造业关税取消，但农业被排除。",
                "epilogue": "双方在制造业关税与知识产权上成交，但糖、乳品与牛肉准入未纳入文本。澳大利亚制造业获益，农业团体则指责政府在农业上让步不足；美方保住农业保护，却要面对澳方对协定平衡性的质疑。",
                "unlock_hint": "工业品先行，农业留白",
                "rarity": "common",
            },
            {
                "ending_id": "E03",
                "title": "劳工环境仅合作机制",
                "type": "partial",
                "condition": {
                    "terminal": ["FULL_AGREEMENT", "PARTIAL_AGREEMENT"],
                    "clauses": {"I5": {"op": "in", "value": ["O2"]}},
                    "signatories_min": 2,
                    "indices": {},
                    "flags": [],
                },
                "summary": "协定保留劳工与环境章节，但只设合作机制。",
                "epilogue": "劳工与环境被写入协定，但没有绑定争端解决；美方工会与国会批评其缺乏牙齿，澳方则认为合作机制更符合自身制度。协定得以签署，但批准阶段仍会围绕这两章反复拉扯。",
                "unlock_hint": "把劳工环境放进合作机制",
                "rarity": "rare",
            },
        ] + standard_endings(
            signatories_min=2,
            deadlock_title="糖与知识产权僵局",
            deadlock_summary="糖与乳品让步与药品数据保护谈不拢。",
            deadlock_epilogue="美方拒绝在糖与乳品上进一步开放，澳方拒绝在药品数据保护上让步；两边的国内利益集团都把这条视为红线，谈判停在签署前。",
            collapse_title="谈判破裂",
            collapse_summary="双方拒绝在核心议题上让步，谈判中止。",
            collapse_epilogue="制造业关税与农业准入的交换破裂，知识产权条款也没能单独成文。双方各自回国解释，协定窗口被推迟。",
            timeout_title="轮次耗尽",
            timeout_summary="磋商拖到轮次用尽，未形成最终文本。",
            timeout_epilogue="谈判在糖、乳品与药品条款间反复拉锯，轮次用完仍没有全套文本。双方同意继续工作层磋商，但本轮没有可签署的结果。",
        ),
        "coach_notes": [
            {
                "issue_id": "I1",
                "leverage": "澳大利亚制造业和农业都想要美国市场，美方可以首日零关税换规则。",
                "common_mistake": "把制造业关税和农业准入捆绑过紧，澳方以糖为借口整包拒绝。",
                "specific_advice": "先给 I1=O1（首日零关税），再要求 I4=O1 与 I3 不收紧。",
                "if_rejected": "退到 I1=O2 分阶段，但要求 I2=O2。",
                "red_flag": "澳方把糖与牛肉绑定说全有或全无，说明它在试探美方底线。",
            },
            {
                "issue_id": "I2",
                "leverage": "糖是美方最难让的，乳品与牛肉配额是可交换空间。",
                "common_mistake": "要求澳大利亚全面开放糖，直接触发美国糖业游说反弹。",
                "specific_advice": "用 I2=O2 配额+分阶段，牛肉/乳品给配额，糖维持现状。",
                "if_rejected": "退到 I2=O3 排除糖与乳品，换 I4=O1。",
                "red_flag": "美方只谈牛肉不讲乳品，说明糖已被排除。",
            },
            {
                "issue_id": "I3",
                "leverage": "投资审查门槛是澳大利亚可给的规则让步，换制造业关税。",
                "common_mistake": "把投资审查等同于取消审查，澳方国内政治不接受。",
                "specific_advice": "用 I3=O1 大幅提高门槛，不透支国家安全例外。",
                "if_rejected": "停在 O2，换 I1=O2 分阶段。",
                "red_flag": "澳方要求把投资审查与国家安全例外分开写，说明它要保留裁量。",
            },
            {
                "issue_id": "I4",
                "leverage": "药品数据保护与专利链接是美方药企核心利益。",
                "common_mistake": "只谈关税不碰 I4，美方国会不批。",
                "specific_advice": "用 I4=O1 换 I1=O1，同时对澳方药价做过渡安排。",
                "if_rejected": "I4=O2，换 I2=O2 或 I3=O1。",
                "red_flag": "澳方把药品条款与人道采购分开，说明它准备让 I4 停在 O2。",
            },
            {
                "issue_id": "I5",
                "leverage": "劳工与环境是美方国会和工会的附加条件，不是澳方核心利益。",
                "common_mistake": "把 I5 做成可执行争端解决条款，澳方直接拒签。",
                "specific_advice": "把 I5 停在 O2 合作机制，换取美方在糖/乳品上的让步。",
                "if_rejected": "I5=O3 不纳入，但要美方给议会一个交代。",
                "red_flag": "美方工会要求 I5 可执行，说明它在为国会投票加码。",
            },
        ],
        "historical": {
            "ending_id": "E01",
            "terminal_type": "FULL_AGREEMENT",
            "clause_values": {
                "制造业关税": "O1",
                "农产品准入": "O2",
                "投资审查": "O1",
                "知识产权与药品": "O1",
                "劳工与环境": "O2",
            },
            "passed_clauses": [
                "制造业关税",
                "农产品准入",
                "投资审查",
                "知识产权与药品",
                "劳工与环境",
            ],
            "signatories": ["us", "au"],
        },
    },
    "us-mexico-minute-323": {
        "card": CARD_FILES["us-mexico-minute-323"],
        "title": "2017·美墨科罗拉多河 323 号纪要：短缺削减、储水与海水淡化",
        "case_type_label": "史料局·双边",
        "timeframe": "2017-01-20 至 2017-09-21",
        "decision_point": "2017-09-21 美墨 323 号纪要签署前夜",
        "summary": "墨西哥在干旱年份少取水、把节余存在美国水库，换取美国对墨海水淡化项目与供水稳定的承诺。",
        "seat_labels": {
            "us": "美国（IBWC/内政部）",
            "mx": "墨西哥（CONAGUA/外交部）",
        },
        "role_labels": {"us": "美方", "mx": "墨方"},
        "vote_rule": {"mode": "unanimity", "threshold": 1, "veto": []},
        "max_rounds": None,
        "decision_nodes": [
            {"round": 2, "label": "短缺年份削减量如何定", "options": ["先定削减量", "先谈储水", "同步"]},
            {"round": 5, "label": "节余水是否存入美国水库", "options": ["扩大存水", "维持现状", "取消 ICMA"]},
            {"round": 8, "label": "海水淡化由谁买单", "options": ["双方分摊", "墨方出资", "美方出资"]},
        ],
        "briefing_source_ids": ["S01", "S02", "S05", "S06", "S07"],
        "relationships_initial": {
            "us": {"mx": 45},
            "mx": {"us": 40},
        },
        "background": "2017 年，美墨就科罗拉多河水资源管理展开新纪要谈判。319 号纪要的削减安排到期，流域干旱持续，美国要求墨西哥在短缺年份削减取水并将节余水存入美国水库；墨西哥要求确保 1944 年水条约执行，并换取美国对太平洋沿岸海水淡化与边境水基础设施的资金与承诺。2017 年 9 月 21 日，双方在 Ciudad Juarez 签署第 323 号纪要。本轮为 2017-09-21 签署前夜的封闭式双边磋商；事件卡所列日期与来源见正文。",
        "assumptions": [
            A(
                "A1",
                "I1 用单一数值表示短缺削减的第一档；Minute 323 实际包含 5/7/12.5 万英亩英尺/年三档，本局历史回放取 5 万（第一档），不逐档模拟。",
                "引擎数值议题只能取单一值；本局保留削减交换结构，不逐档模拟。",
                ["I1"],
            ),
            A(
                "A2",
                "I3 历史回放取 O2（先做可研与融资）：Minute 323 时海水淡化仍为研究/待具体协议阶段。",
                "S01/S03 只确认研究/待具体协议；本局不把可研写成投运。",
                ["I3"],
            ),
            A(
                "A3",
                "I4 历史回放取 O3（美方出资）：Minute 323 第 IX 节规定美国向墨西哥提供资金用于节水项目；本局不拆解双方投入比例。",
                "公开报告提到美方出资，但本局不逐项拆分资金；以 O3 表示美方出钱、墨方出水的交换。",
                ["I4"],
            ),
            A(
                "A4",
                "S05 使用本地归档 assets/sources/Press_Release_092717.pdf；case.json 中的 URL 指向原 Wayback 快照。",
                "B 组已把 S05 改为本地归档，避免依赖翻墙；公开链接仍保留原 URL 便于溯源。",
                ["I1", "I2", "I3", "I4"],
            ),
            A(
                "A5",
                "各方目标权重、红线与成对信任为教学设定。",
                "公开来源没有公布谈判授权与内部权重；本局只保证方向与相对排序符合选题卡。",
                ["I1", "I2", "I3", "I4"],
            ),
        ],
        "timeline": [
            {"date": "2017-06-08", "event": "CAWCD 董事会听取 Minute 323 国内协议与谈判进展", "source_id": "S07"},
            {"date": "2017-06-13", "event": "内华达州科罗拉多河委员会水文更新：Lake Mead 水位约 1,081 英尺", "source_id": "S09"},
            {"date": "2017-07-21", "event": "美墨审查 323 号纪要草案，准备 9 月中旬签署", "source_id": "S07"},
            {"date": "2017-08-03", "event": "亚利桑那州开会讨论实施 Minute 323 的国内协议", "source_id": "S07"},
            {"date": "2017-09-21", "event": "美墨签署第 323 号纪要", "source_id": "S01"},
            {"date": "2017-09-27", "event": "双方政府批准 Minute 323", "source_id": "S05"},
            {"date": "2019-07-11", "event": "IBWC 联合报告发布实施细节", "source_id": "S03"},
        ],
        "parties": {
            "us": {
                "style": "以干旱压力换取削减与储水，强调可核查",
                "constraints": [
                    "西部州要求短缺时削减取水",
                    "反对无上限额外供水",
                    "节余水应存入美国水库",
                ],
                "quotes": [
                    Q("S01", "The Commissioners met in Ciudad Juarez, Chihuahua on September 21, 2017"),
                    Q("S02", "Signed at Ciudad Juarez, September 21, 2017"),
                ],
                "goals": [
                    G("I1", 15, 0.40, "higher_better"),
                    G("I2", "O1", 0.25),
                    G("I3", "O2", 0.15),
                    G("I4", "O2", 0.20),
                ],
                "redlines": [
                    R("I1", "min", 5, True, "削减量不能低于 5 万英亩英尺/年"),
                    R("I2", "in", ["O1", "O2"], True, "不能取消 ICMA 与储水安排"),
                ],
                "batna": {
                    "utility": 45,
                    "description": "按 1944 年条约最低供水义务执行，短期供水不确定性上升。",
                    "basis": "美国西部州与水务局要求削减。",
                },
                "hidden_task": "在短缺年份锁定削减量，并让墨西哥把节余水存入美国水库。",
                "priority_ranking": ["I1", "I2", "I3", "I4"],
                "win_condition": "I1 至少 10 且 I2=O1。",
            },
            "mx": {
                "style": "以条约权利为底线，用储水与节水安排换投资",
                "constraints": [
                    "确保 1944 年水条约执行",
                    "要求美方对海水淡化与边境水基础设施提供资金与承诺",
                    "不接受无上限削减",
                ],
                "quotes": [
                    Q("S01", "a Revolving Account for Mexican waters in storage in the United States"),
                    Q("S06", "con este acuerdo se da certidumbre a las operaciones hidráulicas de ambos países"),
                ],
                "goals": [
                    G("I1", 5, 0.35, "lower_better"),
                    G("I2", "O1", 0.25),
                    G("I3", "O1", 0.25),
                    G("I4", "O1", 0.15),
                ],
                "redlines": [
                    R("I1", "max", 15, True, "削减量不能高于 15 万英亩英尺/年"),
                    R("I3", "in", ["O1", "O2"], True, "海水淡化不能推迟（不接受 O3）"),
                ],
                "batna": {
                    "utility": 50,
                    "description": "按 1944 年条约最低义务执行，缺少美国对海水淡化与边境水设施的资金承诺。",
                    "basis": "墨西哥需要年度水权确定性与基础设施投资。",
                },
                "hidden_task": "确保 1944 年条约执行，并换取美国对海水淡化与边境水基础设施的资金与承诺。",
                "priority_ranking": ["I2", "I3", "I1", "I4"],
                "win_condition": "I1 不高于 10 且 I2=O1、I3 不晚于可研。",
            },
        },
        "endings": [
            {
                "ending_id": "E01",
                "title": "323 号纪要续签",
                "type": "full",
                "condition": {
                    "terminal": ["FULL_AGREEMENT"],
                    "clauses": {
                        "I1": {"op": ">=", "value": 5},
                        "I2": {"op": "in", "value": ["O1"]},
                        "I3": {"op": "in", "value": ["O1", "O2"]},
                        "I4": {"op": "in", "value": ["O1", "O2", "O3"]},
                    },
                    "signatories_min": 2,
                    "indices": {},
                    "flags": [],
                },
                "summary": "短缺削减与节余储水写入新纪要，海水淡化继续推进。",
                "epilogue": "双方在 Ciudad Juarez 签署第 323 号纪要：短缺年份削减量被写入，墨西哥节余水可存入美国水库；海水淡化项目进入可研/实施安排，节水项目与资金支持按纪要安排推进。纪要延续 1944 年水条约框架，但削减触发与储水调取规则仍需两国国内程序跟进。",
                "unlock_hint": "削减与储水同步写入",
                "rarity": "common",
            },
            {
                "ending_id": "E02",
                "title": "只续期不扩储",
                "type": "partial",
                "condition": {
                    "terminal": ["PARTIAL_AGREEMENT"],
                    "clauses": {
                        "I1": {"op": "<=", "value": 5},
                        "I2": {"op": "in", "value": ["O2", "O3"]},
                        "I3": {"op": "in", "value": ["O2", "O3"]},
                    },
                    "signatories_min": 2,
                    "indices": {},
                    "flags": [],
                },
                "summary": "只延续 319 号纪要框架，未扩大储水安排。",
                "epilogue": "双方只续签了 319 号纪要的既有安排，削减量停在低位，墨西哥水储备与海水淡化没有实质推进。美国西部州不满削减力度，墨西哥则担心下一次干旱仍缺少新水源。",
                "unlock_hint": "只续期，不扩储",
                "rarity": "common",
            },
            {
                "ending_id": "E03",
                "title": "海水淡化换削减",
                "type": "partial",
                "condition": {
                    "terminal": ["FULL_AGREEMENT", "PARTIAL_AGREEMENT"],
                    "clauses": {
                        "I1": {"op": ">=", "value": 5},
                        "I3": {"op": "in", "value": ["O1"]},
                    },
                    "signatories_min": 2,
                    "indices": {},
                    "flags": [],
                },
                "summary": "美方支持海水淡化投运，墨西哥接受更明确的削减。",
                "epilogue": "海水淡化项目被推到投运，墨西哥接受短缺年份削减；储水与节水安排仍在工作层继续谈。新水源的消息缓解了墨方国内压力，但削减触发条件没有最终写死，下一轮仍要补条款。",
                "unlock_hint": "用海水淡化换削减",
                "rarity": "rare",
            },
        ] + standard_endings(
            signatories_min=2,
            deadlock_title="削减量谈不拢",
            deadlock_summary="墨西哥不接受更高削减，美国不接受无削减的续期。",
            deadlock_epilogue="美国要求明确的短缺削减，墨西哥坚持削减上限；储水与海水淡化也没能单独打包，谈判停在签署前。",
            collapse_title="纪要延期",
            collapse_summary="双方无法在签署前达成一致，323 号纪要延期。",
            collapse_epilogue="削减条款与海水淡化融资谈不拢，双方宣布纪要延期。319 号纪要到期后的安排出现空窗，边境水务部门被迫按 1944 年条约最低义务执行。",
            timeout_title="回到 1944 年条约",
            timeout_summary="谈判拖到轮次用尽，回到 1944 年条约最低义务。",
            timeout_epilogue="轮次用完仍未形成新纪要，双方只能回到 1944 年条约的最低供水义务。干旱年份的削减与储水问题被留到下一次谈判。",
        ),
        "coach_notes": [
            {
                "issue_id": "I1",
                "leverage": "美国要削减量，墨西哥怕无上限；用储水与海水淡化换削减。",
                "common_mistake": "一上来要 20 万，墨西哥直接封死谈判。",
                "specific_advice": "先把 I1 锚在 10 万，再给 I2=O1 储水扩大。",
                "if_rejected": "退到 5 万，换 I3 可研与 I4 分摊。",
                "red_flag": "墨西哥只谈 1944 年条约最低义务、不谈额外供水，说明它在守底线。",
            },
            {
                "issue_id": "I2",
                "leverage": "节余水存在美国水库，对美方是筹码、对墨方是水权保险。",
                "common_mistake": "只扩储不说蒸发损失与调取规则，墨方担心取不回水。",
                "specific_advice": "用 I2=O1 加周转账户与蒸发规则，换 I1 至少 10 万。",
                "if_rejected": "停在 O2，换 I3=O1 海水淡化。",
                "red_flag": "美方要求把储水与移民议题脱钩，说明它怕国内政治捆绑。",
            },
            {
                "issue_id": "I3",
                "leverage": "海水淡化是墨方要的新水源，美方要的是削减承诺。",
                "common_mistake": "把海水淡化写成已投运，美方不会为可研买单。",
                "specific_advice": "先做 O2 可研与融资，换 I1=10 万削减。",
                "if_rejected": "退到 O3 推迟，要求 I4=O1 双方分摊。",
                "red_flag": "墨方要求美方先承诺水价与融资，说明它要的是资金而非可研。",
            },
            {
                "issue_id": "I4",
                "leverage": "节水项目谁出钱，决定墨方是否愿意把节余存美国。",
                "common_mistake": "让墨方单独出资，墨方拿不到国内政治回报。",
                "specific_advice": "用 I4=O1 双方分摊，换 I1=10 万与 I2=O1。",
                "if_rejected": "停在 O2 仅墨方，换 I3=O2 可研。",
                "red_flag": "美方把节水与移民/边境脱钩，说明它不想用资金换边境议题。",
            },
        ],
        "historical": {
            "ending_id": "E01",
            "terminal_type": "FULL_AGREEMENT",
            "clause_values": {
                "短缺年份削减量": 5,
                "墨西哥水储备（ICMA/周转账户）": "O1",
                "海水淡化项目": "O2",
                "节水与效率项目": "O3",
            },
            "passed_clauses": [
                "短缺年份削减量",
                "墨西哥水储备（ICMA/周转账户）",
                "海水淡化项目",
                "节水与效率项目",
            ],
            "signatories": ["us", "mx"],
        },
        "source_overrides": {
            "S05": {
                "url": "https://web.archive.org/web/2023id_/https://www.ibwc.gov/Files/Press_Release_092717.pdf",
                "locator": "p.1 第1段；本地归档 assets/sources/Press_Release_092717.pdf",
            },
        },
        "extra_assets": [
            {
                "source": "sources/Press_Release_092717.pdf",
                "target": "assets/sources/Press_Release_092717.pdf",
            }
        ],
    },
    "un-china-representation-1971": {
        "card": CARD_FILES["un-china-representation-1971"],
        "title": "1971·联大第 2758 号：中国代表权与程序门槛",
        "case_type_label": "史料局·多边",
        "timeframe": "1971-09-21 至 1971-10-25",
        "decision_point": "1971-10-25 联大第 26 届会议第 1976 次全体会议",
        "summary": "美国推「双重代表权」；阿尔巴尼亚等 23 国推「恢复中华人民共和国合法权利、驱逐台湾当局」；双方都在计算 2/3 门槛。",
        "seat_labels": {
            "cn": "中华人民共和国",
            "us": "美国",
            "su": "苏联",
            "jp": "日本",
            "in": "印度",
            "mx": "墨西哥",
        },
        "role_labels": {
            "cn": "当事国",
            "us": "反对方",
            "su": "提案国",
            "jp": "反对方",
            "in": "摇摆席",
            "mx": "摇摆席",
        },
        "vote_rule": {"mode": "majority", "threshold": 0.5001, "veto": []},
        "max_rounds": None,
        "decision_nodes": [
            {"round": 2, "label": "先争表决门槛还是先争席位", "options": ["先争门槛", "先争席位", "同步"]},
            {"round": 4, "label": "是否接受双重代表权", "options": ["接受", "拒绝", "有条件"]},
            {"round": 7, "label": "是否把驱逐写入决议", "options": ["写入", "保留普通席位", "观察员"]},
        ],
        "briefing_source_ids": ["S01", "S02", "S03", "S04", "S06"],
        "relationships_initial": {
            "cn": {"us": 20, "su": 65, "jp": 25, "in": 55, "mx": 55},
            "us": {"cn": 20, "su": 15, "jp": 70, "in": 55, "mx": 60},
            "su": {"cn": 70, "us": 15, "jp": 25, "in": 60, "mx": 55},
            "jp": {"cn": 35, "us": 75, "su": 20, "in": 55, "mx": 55},
            "in": {"cn": 60, "us": 50, "su": 55, "jp": 50, "mx": 55},
            "mx": {"cn": 60, "us": 55, "su": 50, "jp": 50, "in": 55},
        },
        "background": "1971 年 9 月，联合国大会第 26 届会议将中国代表权问题列入议程。阿尔巴尼亚等 23 国提出恢复中华人民共和国合法权利、驱逐台湾当局代表的提案；美国提出「双重代表权」与把该问题列为《宪章》第 18 条重要问题（2/3）的草案。9 月 29 日美方提出 A/L.632；10 月 25 日全会先以 55 赞成、59 反对、15 弃权否决 2/3 草案，随后以 76-35-17 通过第 2758 号决议。本轮为 1971-10-25 第 1976 次全体会议前的封闭式多边磋商，6 席为关键行为体简化，真实规则为简单多数。",
        "assumptions": [
            A(
                "A1",
                "真实联大 1971 年有 131 个会员国，本局只取 6 席简化；历史票数 76-35-17 只作规则与史实背景，游戏内多数以 6 席模拟。",
                "引擎一桌最多 6 席；B 组选题卡已按关键行为体简化。",
                ["I1", "I2", "I3", "I4"],
            ),
            A(
                "A2",
                "台湾当局是 I2 的处理对象，不是本局席位；本局不设 tw/roc 席位，不做 tw 球皮。",
                "按 A 最新口径，1971 年前的中国代表权安排不作为可玩席位。",
                ["I2"],
            ),
            A(
                "A3",
                "本局按 A 决定采用 majority 0.5001 近似全体席位严格多数（6 席 4 票过）；若引擎增加 majority_present_voting，再改回 0.5。",
                "引擎按 ceil(threshold × N) 计算，0.5×6=3 会让 3 票通过；0.5001 保证 4 票。",
                ["I4"],
            ),
            A(
                "A4",
                "I4 的 O3「先处理程序动议，暂不表决」是本局为满足 3 选项下限而补充的选项；真实规则仍为 O2 简单多数。",
                "选题卡 I4 只有 O1/O2 两个选项，引擎枚举议题至少 3 个选项。",
                ["I4"],
            ),
            A(
                "A5",
                "各方红线在本局记为软红线，避免未签署席位的政治底线把联大多数通过自动改判退出。",
                "联大多数通过允许反对者不签署；引擎的硬红线扫描会把未签署方的硬红线命中改判 WITHDRAWAL，故只保留软红线。",
                ["I1", "I2", "I3", "I4"],
            ),
            A(
                "A6",
                "各方目标权重、红线与成对信任为教学设定。",
                "公开来源没有公布谈判授权与内部权重；本局只保证方向与相对排序符合选题卡。",
                ["I1", "I2", "I3", "I4"],
            ),
        ],
        "timeline": [
            {"date": "1971-09-21", "event": "联大第 26 届会议开幕", "source_id": "S01"},
            {"date": "1971-09-25", "event": "阿尔巴尼亚等 23 国提案列入第 93 项议程", "source_id": "S01"},
            {"date": "1971-09-29", "event": "美方提出 A/L.632 重要问题草案", "source_id": "S06"},
            {"date": "1971-10-25", "event": "美方 2/3 草案 A/L.632 以 55-59-15 被否决", "source_id": "S04"},
            {"date": "1971-10-25", "event": "A/RES/2758 以 76-35-17 通过", "source_id": "S04"},
        ],
        "parties": {
            "cn": {
                "style": "以合法权利与程序门槛为核心，拒绝双重代表权",
                "constraints": [
                    "恢复在联合国的一切合法权利",
                    "驱逐台湾当局代表",
                    "反对将代表权问题列为重要问题（2/3）",
                ],
                "quotes": [
                    Q("S04", "The draft resolution was adopted by 76 votes to 35 with 17 abstentions."),
                    Q("S05", "Decides to restore all its rights to the People's Republic of China"),
                ],
                "goals": [
                    G("I1", "O1", 0.40),
                    G("I2", "O1", 0.25),
                    G("I3", "O1", 0.20),
                    G("I4", "O2", 0.15),
                ],
                "redlines": [
                    R("I4", "in", ["O2"], True, "代表权问题必须适用简单多数，不接受按 2/3 处理"),
                    R("I1", "in", ["O1"], False, "中国坚持恢复合法权利，不接受双重代表权"),
                ],
                "batna": {
                    "utility": 35,
                    "description": "维持现状，中国继续被排除在联合国之外。",
                    "basis": "中国需要恢复联合国合法席位，但拒绝双重代表权。",
                },
                "hidden_task": "确保 2758 以简单多数通过，恢复中华人民共和国的一切合法权利并驱逐台湾当局代表。",
                "priority_ranking": ["I1", "I2", "I4", "I3"],
                "win_condition": "I1=O1 且 I2=O1、I4=O2。",
            },
            "us": {
                "style": "以双重代表权与程序门槛拖延，保住台湾当局席位",
                "constraints": [
                    "反对驱逐台湾当局",
                    "要求把代表权问题列为重要问题（2/3）",
                    "推动双重代表权方案",
                ],
                "quotes": [
                    Q("S06", "is an important question under Article 18 of the Charter"),
                    Q("S01", "A/RES/2758(XXVI) … 76-35-17"),
                ],
                "goals": [
                    G("I1", "O2", 0.35),
                    G("I2", "O2", 0.25),
                    G("I3", "O2", 0.15),
                    G("I4", "O1", 0.25),
                ],
                "redlines": [
                    R("I2", "in", ["O2", "O3"], False, "反对驱逐台湾当局"),
                    R("I1", "in", ["O2", "O3"], False, "反对恢复中华人民共和国全部合法权利"),
                ],
                "batna": {
                    "utility": 60,
                    "description": "维持台湾当局在联合国的席位，继续冷战遏制。",
                    "basis": "美国亚太盟友体系与国内反共压力。",
                },
                "hidden_task": "阻止驱逐台湾当局，推动双重代表权并争取把问题列为重要问题。",
                "priority_ranking": ["I1", "I4", "I2", "I3"],
                "win_condition": "I1=O2 或 O3，I2 不驱逐，I4=O1。",
            },
            "su": {
                "style": "以阵营立场推动立即驱逐，反对程序拖延",
                "constraints": [
                    "支持阿尔巴尼亚等 23 国提案",
                    "要求立即驱逐台湾当局",
                    "反对美方重要问题草案",
                ],
                "quotes": [
                    Q("S04", "The draft resolution was adopted by 76 votes to 35 with 17 abstentions."),
                    Q("S05", "Decides to restore all its rights to the People's Republic of China"),
                ],
                "goals": [
                    G("I1", "O1", 0.45),
                    G("I2", "O1", 0.30),
                    G("I3", "O1", 0.15),
                    G("I4", "O2", 0.10),
                ],
                "redlines": [
                    R("I1", "in", ["O1"], False, "坚持立即恢复中华人民共和国席位"),
                    R("I2", "in", ["O1"], False, "坚持立即驱逐台湾当局"),
                ],
                "batna": {
                    "utility": 40,
                    "description": "继续在安理会与联大否决/拖延亲西方方案。",
                    "basis": "苏联阵营支持阿尔巴尼亚提案。",
                },
                "hidden_task": "推动立即恢复中华人民共和国席位并驱逐台湾当局。",
                "priority_ranking": ["I1", "I2", "I4", "I3"],
                "win_condition": "I1=O1 且 I2=O1。",
            },
            "jp": {
                "style": "跟随美国方案，同时避免公开得罪北京",
                "constraints": [
                    "与美国共同提出双重代表权方案",
                    "避免台湾问题拖累对华关系",
                    "继续维持日美同盟",
                ],
                "quotes": [Q("S04", "The draft resolution was adopted by 76 votes to 35 with 17 abstentions.")],
                "goals": [
                    G("I1", "O2", 0.35),
                    G("I2", "O2", 0.30),
                    G("I3", "O2", 0.15),
                    G("I4", "O1", 0.20),
                ],
                "redlines": [
                    R("I2", "in", ["O2", "O3", "O4"], False, "反对驱逐台湾当局"),
                    R("I1", "in", ["O2", "O3"], False, "不想接受中华人民共和国全部恢复"),
                ],
                "batna": {
                    "utility": 55,
                    "description": "维持与美国的同盟，避免在联合国公开站到北京对立面。",
                    "basis": "日美同盟与对华关系平衡。",
                },
                "hidden_task": "配合美国提出双重代表权方案，避免台湾问题拖累对华关系。",
                "priority_ranking": ["I1", "I2", "I4", "I3"],
                "win_condition": "I2 不被驱逐，I1 不接受 O1。",
            },
            "in": {
                "style": "以亚非团结与程序正义为名，支持恢复席位",
                "constraints": [
                    "支持恢复中华人民共和国席位",
                    "在表决中争取不结盟国家支持",
                    "避免公开承诺阵营对抗",
                ],
                "quotes": [
                    Q("S04", "The draft resolution was adopted by 76 votes to 35 with 17 abstentions."),
                    Q("S01", "A/RES/2758(XXVI) … 76-35-17"),
                ],
                "goals": [
                    G("I1", "O1", 0.50),
                    G("I2", "O1", 0.25),
                    G("I3", "O1", 0.15),
                    G("I4", "O2", 0.10),
                ],
                "redlines": [
                    R("I1", "in", ["O1", "O2"], False, "倾向支持恢复中华人民共和国席位"),
                    R("I4", "in", ["O2"], False, "坚持简单多数程序"),
                ],
                "batna": {
                    "utility": 45,
                    "description": "在不结盟运动中保持平衡，避免公开支持任何一方。",
                    "basis": "印度不结盟与亚非团结立场。",
                },
                "hidden_task": "支持恢复中华人民共和国席位，但避免被卷入程序战争。",
                "priority_ranking": ["I1", "I4", "I2", "I3"],
                "win_condition": "I1=O1 且 I4=O2。",
            },
            "mx": {
                "style": "拉美协调者，支持恢复席位但强调程序与团结",
                "constraints": [
                    "支持恢复中华人民共和国席位",
                    "可作为摇摆席协调票数",
                    "避免联大议程长期僵持",
                ],
                "quotes": [
                    Q("S04", "The draft resolution was adopted by 76 votes to 35 with 17 abstentions."),
                    Q("S01", "A/RES/2758(XXVI) … 76-35-17"),
                ],
                "goals": [
                    G("I1", "O1", 0.45),
                    G("I2", "O1", 0.25),
                    G("I3", "O1", 0.15),
                    G("I4", "O2", 0.15),
                ],
                "redlines": [
                    R("I1", "in", ["O1", "O2"], False, "倾向支持恢复中华人民共和国席位"),
                    R("I4", "in", ["O2"], False, "倾向简单多数程序"),
                ],
                "batna": {
                    "utility": 50,
                    "description": "维持现状，继续在拉美集团内协调。",
                    "basis": "墨西哥与阿尔巴尼亚提案的拉美支持者。",
                },
                "hidden_task": "在阵营间协调，支持恢复中华人民共和国席位但不让程序战拖垮议程。",
                "priority_ranking": ["I1", "I2", "I4", "I3"],
                "win_condition": "I1=O1 且 I4=O2。",
            },
        },
        "endings": [
            {
                "ending_id": "E01",
                "title": "恢复中国合法权利",
                "type": "full",
                "condition": {
                    "terminal": ["FULL_AGREEMENT", "PARTIAL_AGREEMENT"],
                    "clauses": {
                        "I1": {"op": "in", "value": ["O1"]},
                        "I2": {"op": "in", "value": ["O1"]},
                        "I3": {"op": "in", "value": ["O1"]},
                        "I4": {"op": "in", "value": ["O2"]},
                    },
                    "signatories_min": 4,
                    "indices": {},
                    "flags": [],
                },
                "summary": "2758 通过：恢复中华人民共和国合法权利并驱逐台湾当局代表。",
                "epilogue": "联大以 76-35-17 通过第 2758 号决议：恢复中华人民共和国在联合国的一切合法权利，驱逐台湾当局代表；安理会席位随之由中华人民共和国取得。美方提出的 A/L.632 重要问题草案已先以 55 赞成、59 反对、15 弃权被否决，本案按简单多数通过。六席模拟中四票赞成，真实票数仍以大会议事录为准。",
                "unlock_hint": "简单多数通过 2758",
                "rarity": "common",
            },
            {
                "ending_id": "E02",
                "title": "双重代表权",
                "type": "partial",
                "condition": {
                    "terminal": ["FULL_AGREEMENT", "PARTIAL_AGREEMENT"],
                    "clauses": {
                        "I1": {"op": "in", "value": ["O2"]},
                        "I2": {"op": "in", "value": ["O2", "O3"]},
                        "I4": {"op": "in", "value": ["O2"]},
                    },
                    "signatories_min": 4,
                    "indices": {},
                    "flags": [],
                },
                "summary": "美国推动双重代表权，中华人民共和国席位问题被搁置。",
                "epilogue": "双重代表权方案以多数过关：中华人民共和国取得联大席位，台湾当局保留普通席位；但「恢复一切合法权利」与驱逐条款没有写入。中国拒绝承认这一安排，联合国秘书处面对两套中国代表，程序争议被推给下一届会议。",
                "unlock_hint": "双重代表权方案过关",
                "rarity": "rare",
            },
            {
                "ending_id": "E03",
                "title": "重要问题门槛生效",
                "type": "framework",
                "condition": {
                    "terminal": ["FULL_AGREEMENT", "PARTIAL_AGREEMENT"],
                    "clauses": {"I4": {"op": "in", "value": ["O1"]}},
                    "signatories_min": 4,
                    "indices": {},
                    "flags": [],
                },
                "summary": "代表权问题被列为重要问题，需 2/3 多数。",
                "epilogue": "美方 A/L.632 的重要问题草案获得通过，代表权问题被抬到 2/3 门槛；但中国与苏联阵营拒绝在 2/3 规则下继续谈判。程序门槛变成了实质障碍，下一轮必须先解决「怎么表决」再谈「谁代表中国」。",
                "unlock_hint": "先把门槛抬到 2/3",
                "rarity": "rare",
            },
        ] + standard_endings(
            signatories_min=4,
            deadlock_title="议程僵局",
            deadlock_summary="门槛与席位争议拖住议程，没有形成决议。",
            deadlock_epilogue="美方把门槛与席位捆绑，中国与苏联阵营拒绝在 2/3 规则下谈；摇摆席无法形成稳定的四票多数，议程停在程序阶段。",
            collapse_title="退出或破裂",
            collapse_summary="一方退出或拒绝继续磋商，联大程序中断。",
            collapse_epilogue="谈判在门槛与驱逐条款上破裂，一方宣布退出磋商。联大代表权问题仍未决，但会场内的对话窗口被关闭。",
            timeout_title="轮次耗尽",
            timeout_summary="程序战拖到轮次用尽，代表权问题未决。",
            timeout_epilogue="程序动议与反制动议不断消耗轮次，最终没有形成可表决文本。代表权问题被推到下一届联大。",
        ),
        "coach_notes": [
            {
                "issue_id": "I1",
                "leverage": "中国要完整恢复席位，美国要保台湾当局；真正的杠杆是多数票，不是双边让步。",
                "common_mistake": "把 I1 当成中美双边交易，忽视阿尔巴尼亚提案的 23 国联盟。",
                "specific_advice": "先用 I4=O2 锁简单多数，再推动 I1=O1；用 I2 的观察员安排换取摇摆席。",
                "if_rejected": "改推 I1=O2 双重代表权，但不能接受 I2=O1。",
                "red_flag": "美方把 I4 绑死在议程上，说明它想用程序拖住实质。",
            },
            {
                "issue_id": "I2",
                "leverage": "驱逐条款是中国的底线，也是日本最怕的附加成本。",
                "common_mistake": "只谈代表权不谈驱逐，最后文本卡在 I2。",
                "specific_advice": "用 I1=O1 换 I2=O1，给摇摆席 I3=O1 的安理会安排。",
                "if_rejected": "退到 I2=O3 观察员，换 I1=O2。",
                "red_flag": "美方开始引用双重代表权，说明它在找保台湾的替代方案。",
            },
            {
                "issue_id": "I3",
                "leverage": "安理会席位是中华人民共和国恢复代表权的自然结果，但美日想拖。",
                "common_mistake": "把 I3 留到最后，结果被当作筹码。",
                "specific_advice": "先确认 I3=O1 与 I1=O1 同步，换取墨西哥/印度支持。",
                "if_rejected": "退到 O3 秘书长核实，换 I2 不进 O1。",
                "red_flag": "日本要求把安理会席位与联大决议分开，说明它在拖。",
            },
            {
                "issue_id": "I4",
                "leverage": "门槛决定一切：美方要 2/3，中国与苏联要简单多数。",
                "common_mistake": "在 I4 上含糊，导致好不容易凑的多数被程序拖死。",
                "specific_advice": "用 I4=O2 简单多数锁定，先处理程序动议，再谈 I1/I2。",
                "if_rejected": "接受 I4=O1 2/3，但要求 I1=O2 作为交换。",
                "red_flag": "美方提出先表决门槛，说明它在测试摇摆席。",
            },
        ],
        "historical": {
            "ending_id": "E01",
            "terminal_type": "FULL_AGREEMENT",
            "clause_values": {
                "中国代表权归属": "O1",
                "台湾当局席位的处理": "O1",
                "安理会席位": "O1",
                "表决门槛（是否重要问题）": "O2",
            },
            "passed_clauses": [
                "中国代表权归属",
                "台湾当局席位的处理",
                "安理会席位",
                "表决门槛（是否重要问题）",
            ],
            "signatories": ["cn", "su", "in", "mx"],
        },
    },
    "uniting-for-peace-1950": {
        "card": CARD_FILES["uniting-for-peace-1950"],
        "title": "1950·联大第 377(V) 号：联合一致共策和平与安理会失灵",
        "case_type_label": "史料局·多边",
        "timeframe": "1950-06-25 至 1950-11-03",
        "decision_point": "1950-11-03 联大第 5 届会议第 302 次全体会议",
        "summary": "安理会因苏联缺席/否决而瘫痪时，美国要联大接管「维持和平」的机制；苏联阵营反对把联大变成「战争机器」。",
        "seat_labels": {
            "us": "美国",
            "su": "苏联",
            "fr": "法国",
            "in": "印度",
            "mx": "墨西哥",
            "au": "澳大利亚",
        },
        "role_labels": {
            "us": "提案国",
            "su": "反对方",
            "fr": "提案国",
            "in": "摇摆席",
            "mx": "摇摆席",
            "au": "提案国",
        },
        "vote_rule": {"mode": "two_thirds_present_voting", "threshold": 0.6667, "veto": []},
        "max_rounds": None,
        "decision_nodes": [
            {"round": 2, "label": "是否绕开安理会由联大接管", "options": ["联大立即审议", "等等安理会", "仅发声明"]},
            {"round": 4, "label": "集体措施是否包含会员国武装力量", "options": ["可用武装力量", "后勤设施", "不设军事条款"]},
            {"round": 6, "label": "常设机构权限到哪一步", "options": ["两个委员会", "临时工作组", "不设"]},
        ],
        "briefing_source_ids": ["S01", "S02", "S03", "S04", "S05"],
        "relationships_initial": {
            "us": {"su": 15, "fr": 65, "in": 45, "mx": 50, "au": 70},
            "su": {"us": 15, "fr": 30, "in": 50, "mx": 40, "au": 25},
            "fr": {"us": 60, "su": 30, "in": 50, "mx": 50, "au": 60},
            "in": {"us": 45, "su": 55, "fr": 50, "mx": 55, "au": 50},
            "mx": {"us": 50, "su": 40, "fr": 50, "in": 55, "au": 50},
            "au": {"us": 70, "su": 25, "fr": 55, "in": 50, "mx": 50},
        },
        "background": "1950 年 6 月朝鲜战争爆发后，安理会因苏联缺席/否决而难以采取行动。美国推动联大在安理会失灵时立即审议并作出建议，并主张会员国维持可用的武装力量；苏联反对绕开安理会，称 377(V) 是「战争机器」。1950 年 10 月 21 日第一委员会结束审议，11 月 3 日联大以 52-5-2 通过第 377(V) 号「联合一致共策和平」决议。本轮为 1950-11-03 第 302 次全体会议前的封闭式多边磋商，6 席为关键行为体简化；印度、墨西哥为摇摆席。",
        "assumptions": [
            A(
                "A1",
                "本局按 1950 朝鲜危机中的 377(V) 宽口径，event_window 从 1950-06-25 开始；EV-01/02/03 是外部冲击/前史，不全是第一委员会正式磋商。",
                "选题卡已按 A 的宽口径保留；若按严格口径，需另换事件。",
                ["I1", "I2", "I3"],
            ),
            A(
                "A2",
                "真实联大 1950 年有 60 个会员国，本局只取 6 席；省略英国及当时代表中国的中华民国政府等会员国，只作历史背景，不做席位/球皮。",
                "按 A 最新口径，1971 年前的中国代表权安排不做可玩席位；英国与 54 个会员国省略。",
                ["I1", "I2", "I3"],
            ),
            A(
                "A3",
                "I1 采用 O1「安理会 7 票即可召集」代表 377(V) 的联大接管机制；决议文本同时包含多数会员国可召集（O2），本局只取 O1 作历史回放值。",
                "引擎枚举议题只能选一个选项；本局保留 377(V) 的核心机制，不逐个复刻两种召集路径。",
                ["I1"],
            ),
            A(
                "A4",
                "各方红线在本局记为软红线，避免未签署席位的政治底线把联大多数通过自动改判退出。",
                "联大多数通过允许反对者不签署；引擎的硬红线扫描会把未签署方的硬红线命中改判 WITHDRAWAL。",
                ["I1", "I2", "I3"],
            ),
            A(
                "A5",
                "I4（朝鲜认定与援助）已移出议题表，降为背景/事件；本局只有 I1–I3。",
                "按 A 决定，377(V) 局只保留机制性议题。",
                ["I1", "I2", "I3"],
            ),
            A(
                "A6",
                "各方目标权重、红线与成对信任为教学设定。",
                "公开来源没有公布谈判授权与内部权重；本局只保证方向与相对排序符合选题卡。",
                ["I1", "I2", "I3"],
            ),
        ],
        "timeline": [
            {"date": "1950-06-25", "event": "朝鲜战争爆发；安理会通过第 82 号决议", "source_id": "S08"},
            {"date": "1950-07-07", "event": "安理会通过第 84 号决议", "source_id": "S06"},
            {"date": "1950-08-01", "event": "苏联代表重返安理会（第 480 次会议）", "source_id": "S09"},
            {"date": "1950-10-07", "event": "联大以 47-5-7 通过第 376(V) 号决议", "source_id": "S01"},
            {"date": "1950-10-21", "event": "第一委员会结束对 377(V) 的审议", "source_id": "S05"},
            {"date": "1950-11-03", "event": "联大第 377(V) 号通过", "source_id": "S01"},
        ],
        "parties": {
            "us": {
                "style": "以安理会失灵为由，推动联大接管集体安全",
                "constraints": [
                    "安理会失灵时由联大立即审议",
                    "会员国维持可用武装力量",
                    "建立常设机构处理集体措施",
                ],
                "quotes": [
                    Q("S04", "The draft resolutions as a whole were adopted by 52 votes to 5, with 2 abstentions."),
                    Q("S05", "Verbatim records of plenary meetings nos. 299 to 302 held from 1 to 3 November 1950"),
                ],
                "goals": [
                    G("I1", "O1", 0.30),
                    G("I2", "O1", 0.40),
                    G("I3", "O1", 0.30),
                ],
                "redlines": [
                    R("I1", "in", ["O1", "O2"], True, "必须让联大在安理会失灵时能够召集"),
                    R("I2", "in", ["O1", "O2"], True, "必须保留某种集体措施"),
                ],
                "batna": {
                    "utility": 50,
                    "description": "继续依靠安理会与联合国军，机制受苏联否决权牵制。",
                    "basis": "美国需要把集体行动从安理会搬到联大。",
                },
                "hidden_task": "把安理会失灵时的集体行动权交给联大。",
                "priority_ranking": ["I2", "I1", "I3"],
                "win_condition": "I1=O1、I2=O1、I3=O1。",
            },
            "su": {
                "style": "以安理会专属职责为底线，反对联大扩权",
                "constraints": [
                    "反对绕开安理会",
                    "要求维护安理会专属职责",
                    "称 377(V) 是「战争机器」",
                ],
                "quotes": [
                    Q("S04", "The draft resolutions as a whole were adopted by 52 votes to 5, with 2 abstentions."),
                    Q("S05", "Verbatim records of plenary meetings nos. 299 to 302 held from 1 to 3 November 1950"),
                ],
                "goals": [
                    G("I1", "O3", 0.40),
                    G("I2", "O3", 0.35),
                    G("I3", "O3", 0.25),
                ],
                "redlines": [
                    R("I1", "in", ["O3"], False, "必须维护安理会的排他权"),
                    R("I2", "in", ["O3"], False, "反对联大设军事条款"),
                ],
                "batna": {
                    "utility": 65,
                    "description": "继续利用安理会否决权阻止西方主导的集体行动。",
                    "basis": "苏联在安理会拥有否决权。",
                },
                "hidden_task": "保住安理会的排他权，阻止联大成为绕过否决权的常设机制。",
                "priority_ranking": ["I1", "I2", "I3"],
                "win_condition": "I1=O3 且 I2=O3。",
            },
            "fr": {
                "style": "支持集体安全但对自动军事承诺保持保留",
                "constraints": [
                    "支持集体安全",
                    "对自动军事承诺保持保留",
                    "重视联合国框架与区域组织",
                ],
                "quotes": [
                    Q("S04", "The draft resolutions as a whole were adopted by 52 votes to 5, with 2 abstentions."),
                    Q("S05", "Verbatim records of plenary meetings nos. 299 to 302 held from 1 to 3 November 1950"),
                ],
                "goals": [
                    G("I1", "O2", 0.30),
                    G("I2", "O2", 0.35),
                    G("I3", "O2", 0.35),
                ],
                "redlines": [
                    R("I3", "in", ["O1", "O2"], True, "必须保留某种常设机构"),
                    R("I2", "in", ["O2", "O3"], False, "对自动军事承诺保持保留"),
                ],
                "batna": {
                    "utility": 50,
                    "description": "在安理会与联大之间保持平衡，不支持自动军事承诺。",
                    "basis": "法国需要美国支持欧洲安全，但不愿被自动卷入。",
                },
                "hidden_task": "支持集体安全但限制自动军事承诺，保留法国在联合国框架内的裁量。",
                "priority_ranking": ["I2", "I3", "I1"],
                "win_condition": "I1=O2 且 I2 不设自动军事条款（O2/O3）。",
            },
            "in": {
                "style": "以不结盟与反军事化立场施压，倾向弃权",
                "constraints": [
                    "反对把联大变成军事工具",
                    "要求限定在联合国框架与地区组织内",
                    "历史上对 377(V) 投弃权票",
                ],
                "quotes": [
                    Q("S04", "The draft resolutions as a whole were adopted by 52 votes to 5, with 2 abstentions."),
                    Q("S01", "A/RES/377(V) … 52-5-2；A/RES/376(V) … 47-5-7"),
                ],
                "goals": [
                    G("I1", "O2", 0.30),
                    G("I2", "O3", 0.40),
                    G("I3", "O2", 0.30),
                ],
                "redlines": [
                    R("I2", "in", ["O2", "O3"], False, "反对联大设军事条款"),
                    R("I1", "in", ["O2", "O3"], False, "反对绕开安理会的排他权"),
                ],
                "batna": {
                    "utility": 55,
                    "description": "投弃权票，继续在不结盟运动中保持独立。",
                    "basis": "印度反对把联大变成军事工具。",
                },
                "hidden_task": "避免联大成为绕过安理会的军事机器，同时保留印度在亚非国家中的领导地位。",
                "priority_ranking": ["I2", "I3", "I1"],
                "win_condition": "I2=O3（不设军事条款）或至少 O2，I3=O2。",
            },
            "mx": {
                "style": "支持集体行动但要求联合国框架与地区组织约束",
                "constraints": [
                    "支持联合国集体行动",
                    "要求限定在联合国框架与地区组织内",
                    "可作为摇摆席",
                ],
                "quotes": [
                    Q("S04", "The draft resolutions as a whole were adopted by 52 votes to 5, with 2 abstentions."),
                    Q("S05", "Verbatim records of plenary meetings nos. 299 to 302 held from 1 to 3 November 1950"),
                ],
                "goals": [
                    G("I1", "O2", 0.30),
                    G("I2", "O2", 0.35),
                    G("I3", "O2", 0.35),
                ],
                "redlines": [
                    R("I3", "in", ["O2", "O3"], False, "不愿常设机构权限过大"),
                    R("I2", "in", ["O2", "O3"], False, "反对自动军事承诺"),
                ],
                "batna": {
                    "utility": 50,
                    "description": "投弃权票或要求把机制限制在联合国框架内。",
                    "basis": "墨西哥支持集体行动但担心大国把小国拖入战争。",
                },
                "hidden_task": "支持联合国集体行动，但要求限定在联合国框架与地区组织内。",
                "priority_ranking": ["I3", "I2", "I1"],
                "win_condition": "I1/I2 至少到 O2，I3 不设过大常设机构。",
            },
            "au": {
                "style": "支持 377(V)，愿参与集体措施",
                "constraints": [
                    "支持 377(V)",
                    "愿参与集体措施",
                    "与美国保持同盟协调",
                ],
                "quotes": [
                    Q("S04", "The draft resolutions as a whole were adopted by 52 votes to 5, with 2 abstentions."),
                    Q("S05", "Verbatim records of plenary meetings nos. 299 to 302 held from 1 to 3 November 1950"),
                ],
                "goals": [
                    G("I1", "O1", 0.30),
                    G("I2", "O1", 0.40),
                    G("I3", "O1", 0.30),
                ],
                "redlines": [
                    R("I1", "in", ["O1", "O2"], True, "必须让联大在安理会失灵时能够召集"),
                    R("I2", "in", ["O1", "O2"], False, "倾向保留集体措施"),
                ],
                "batna": {
                    "utility": 50,
                    "description": "作为美国盟友参与联合国军，接受既有安排。",
                    "basis": "澳大利亚支持 377(V) 并参战。",
                },
                "hidden_task": "支持 377(V) 通过，并争取参与集体措施。",
                "priority_ranking": ["I2", "I3", "I1"],
                "win_condition": "I1=O1、I2=O1。",
            },
        },
        "endings": [
            {
                "ending_id": "E01",
                "title": "联合一致共策和平通过",
                "type": "full",
                "condition": {
                    "terminal": ["FULL_AGREEMENT", "PARTIAL_AGREEMENT"],
                    "clauses": {
                        "I1": {"op": "in", "value": ["O1"]},
                        "I2": {"op": "in", "value": ["O1"]},
                        "I3": {"op": "in", "value": ["O1"]},
                    },
                    "signatories_min": 4,
                    "indices": {},
                    "flags": [],
                },
                "summary": "377(V) 通过：联大在安理会失灵时可开紧急特别会议并设常设机构。",
                "epilogue": "1950-11-03 联大以 52-5-2 通过第 377(V) 号决议：安理会因否决权失灵时，联大可召开紧急特别会议；会员国维持可用武装力量，并设集体措施委员会与和平观察委员会。六席模拟中四票赞成，印度弃权、苏联反对；真实票数仍以大会议事录为准。",
                "unlock_hint": "2/3 通过 377(V)",
                "rarity": "common",
            },
            {
                "ending_id": "E02",
                "title": "原则声明",
                "type": "partial",
                "condition": {
                    "terminal": ["FULL_AGREEMENT", "PARTIAL_AGREEMENT"],
                    "clauses": {
                        "I1": {"op": "in", "value": ["O1", "O2"]},
                        "I2": {"op": "in", "value": ["O2", "O3"]},
                        "I3": {"op": "in", "value": ["O2"]},
                    },
                    "signatories_min": 4,
                    "indices": {},
                    "flags": [],
                },
                "summary": "只通过原则声明，未设军事条款与常设机构。",
                "epilogue": "联大只通过了一份原则声明：安理会失灵时可以审议，但不设军事条款，常设机构也停在临时工作组。美国没拿到可用的集体措施，苏联保住了安理会排他权的实质，印度与墨西哥认为这是避免战争升级的底线。",
                "unlock_hint": "只发原则，不设机制",
                "rarity": "common",
            },
            {
                "ending_id": "E03",
                "title": "常设机构受限",
                "type": "coalition",
                "condition": {
                    "terminal": ["FULL_AGREEMENT", "PARTIAL_AGREEMENT"],
                    "clauses": {"I3": {"op": "in", "value": ["O2"]}},
                    "signatories_min": 4,
                    "indices": {},
                    "flags": [],
                },
                "summary": "常设机构被压成临时工作组，集体措施保留但权限受限。",
                "epilogue": "377(V) 保留了联大接管与集体措施，但常设机构只设临时工作组，没有两个委员会。美国拿到机制入口，苏联与印度则把机构权限压缩到观察与报告。",
                "unlock_hint": "把常设机构压成工作组",
                "rarity": "rare",
            },
        ] + standard_endings(
            signatories_min=4,
            deadlock_title="安理会排他权守住",
            deadlock_summary="苏联阵营拖住议程，未形成机制性决议。",
            deadlock_epilogue="苏联以安理会专属职责为底线，印度与墨西哥拒绝自动军事承诺；美国无法凑足 2/3，377(V) 的机制性条款没有形成。",
            collapse_title="退出或破裂",
            collapse_summary="一方退出或拒绝表决，磋商中止。",
            collapse_epilogue="谈判在军事条款与常设机构权限上破裂，一方拒绝继续磋商。联大未能形成 377(V) 式机制，安理会失灵的问题被留到下一年。",
            timeout_title="轮次耗尽",
            timeout_summary="程序战拖到轮次用尽，未形成 377(V) 机制。",
            timeout_epilogue="程序动议与修正案消耗了轮次，最终没有形成可表决的完整文本。紧急特别会议与常设机构的设想被推迟。",
        ),
        "coach_notes": [
            {
                "issue_id": "I1",
                "leverage": "安理会瘫痪是美国的理由，也是苏联的软肋；印度墨西哥要的是联大监督。",
                "common_mistake": "把 I1 写成联大完全取代安理会，印度墨西哥直接退场。",
                "specific_advice": "用 I1=O1/O2 + I3=O2 的观察机构换摇摆席。",
                "if_rejected": "退到 I2=O2 仅后勤，换 I1=O1。",
                "red_flag": "苏联把战争机器挂嘴边，说明它要的是安理会排他权。",
            },
            {
                "issue_id": "I2",
                "leverage": "武力条款是美国最想要的，也是印度最怕的；用常设机构的观察权换。",
                "common_mistake": "直接把 I2 推到 O1，印度、墨西哥以弃权抵制。",
                "specific_advice": "先给 I2=O1 + I3=O2 观察机构，再要求 I1=O1。",
                "if_rejected": "退到 I2=O2 后勤设施，换 I1=O2。",
                "red_flag": "印度开始谈不结盟，说明它准备弃权。",
            },
            {
                "issue_id": "I3",
                "leverage": "常设机构是功能性的，不设或过大都不利。",
                "common_mistake": "把 I3 直接写成 O1 两个委员会，墨西哥嫌权力过大。",
                "specific_advice": "用 I3=O2 临时工作组起步，换 I2=O1 与 I1=O1。",
                "if_rejected": "退到 I3=O3 不设，换 I1=O2。",
                "red_flag": "墨西哥要求委员会只报告不执行，说明它在压机构权限。",
            },
        ],
        "historical": {
            "ending_id": "E01",
            "terminal_type": "FULL_AGREEMENT",
            "clause_values": {
                "紧急特别会议召集": "O1",
                "集体措施与武力": "O1",
                "常设机构": "O1",
            },
            "passed_clauses": ["紧急特别会议召集", "集体措施与武力", "常设机构"],
            "signatories": ["us", "fr", "au", "mx"],
        },
    },
}


def _cells(line):
    return [cell.strip() for cell in line.strip().strip("|").split("|")]


def _parse_issue_ids(text):
    if not text:
        return []
    text = text.replace("–", "-").replace("—", "-")
    if text.strip() in ("[]", "背景", "—", "-"):
        return []
    found = []
    for match in re.finditer(r"I(\d+)(?:\s*-\s*I?(\d+))?", text):
        start = int(match.group(1))
        end = int(match.group(2)) if match.group(2) else start
        for number in range(start, end + 1):
            found.append(f"I{number}")
    return sorted(set(found), key=lambda item: int(item[1:]))


def _parse_options(cell):
    options = []
    for index, chunk in enumerate(cell.split("／")):
        chunk = chunk.strip()
        match = re.match(r"(O\d+)\s*(.*)", chunk)
        if not match:
            raise ValueError(f"无法解析选项：{chunk!r}")
        options.append(
            {
                "option_id": match.group(1),
                "label": match.group(2).strip(),
                "order": index + 1,
            }
        )
    return options


def parse_card(case_id):
    lines = (B_DIR / CARD_FILES[case_id]).read_text(encoding="utf-8").splitlines()
    issues = []
    sources = []
    facts = []
    events = []
    seats = []
    for line in lines:
        if not line.startswith("|"):
            continue
        cells = _cells(line)
        if len(cells) == 6 and cells[3] in ("是", "否"):
            seats.append(
                {
                    "party_id": cells[0],
                    "name": cells[1],
                    "institution": cells[2],
                    "player_selectable": cells[3] == "是",
                }
            )
            continue
        if re.match(r"^\| I\d+ \|", line) and len(cells) == 7:
            issue_id, name, issue_type, options_cell, initial_cell, dispute, _ = cells
            if issue_type == "numeric":
                if case_id == "us-mexico-minute-323" and issue_id == "I1":
                    issue = {
                        "issue_id": issue_id,
                        "name": name,
                        "type": "numeric",
                        "unit": "万英亩英尺/年",
                        "range": {"min": 0, "max": 25, "step": 5},
                        "initial": 0,
                        "description": dispute.replace("**", ""),
                    }
                else:
                    raise ValueError(f"{case_id}/{issue_id}: 未定义的数值议题")
            else:
                options = _parse_options(options_cell)
                if case_id == "un-china-representation-1971" and issue_id == "I4":
                    options.append(
                        {
                            "option_id": "O3",
                            "label": "先处理程序动议，暂不表决",
                            "order": 3,
                        }
                    )
                initial = re.search(r"O\d+", initial_cell)
                if not initial:
                    raise ValueError(f"{case_id}/{issue_id}: 无法解析 initial {initial_cell!r}")
                issue = {
                    "issue_id": issue_id,
                    "name": name,
                    "type": "enumerated",
                    "unit": "",
                    "options": options,
                    "initial": initial.group(0),
                    "description": dispute.replace("**", ""),
                }
            issues.append(issue)
            continue
        if re.match(r"^\| S\d+ \|", line) and len(cells) in (9, 10):
            if len(cells) == 10:
                locator = f"{cells[7]}；{cells[8]}".strip("；")
                level = cells[9]
            else:
                locator = cells[7]
                level = cells[8]
            source = {
                "source_id": cells[0],
                "name": cells[1],
                "issuer": cells[2] or "",
                "doc_no": "" if cells[3] in ("—", "-") else cells[3],
                "url": cells[5],
                "published_at": "" if cells[4] in ("—", "-") else cells[4],
                "confidence": level,
                "quote": cells[6],
                "locator": locator,
                "status": "verified",
            }
            sources.append(source)
            continue
        if re.match(r"^\| F\d+ \|", line) and len(cells) >= 5:
            source_match = re.search(r"S\d+", cells[2])
            if not source_match:
                raise ValueError(f"{case_id}/{cells[0]}: 无法解析来源 {cells[2]!r}")
            facts.append(
                {
                    "fact_id": cells[0],
                    "text": cells[1],
                    "type": "事实",
                    "source_id": source_match.group(0),
                    "quote": cells[3],
                    "applies_to": _parse_issue_ids(cells[-1]),
                    "usable_by": "all",
                }
            )
            continue
        if re.match(r"^\| EV-\d+ \|", line) and len(cells) == 11:
            actor_text = cells[3].strip()
            if actor_text == "all":
                actors = [seat["party_id"] for seat in seats]
            else:
                actors = [
                    item for item in re.split(r"[,\s、]+", actor_text) if item
                ]
            source_match = re.search(r"S\d+", cells[5])
            if not source_match:
                raise ValueError(f"{case_id}/{cells[0]}: 无法解析来源 {cells[5]!r}")
            events.append(
                {
                    "event_id": cells[0],
                    "title": cells[1],
                    "date": cells[2],
                    "actors": actors,
                    "issue_ids": _parse_issue_ids(cells[4]),
                    "source_id": source_match.group(0),
                    "effects": {},
                    "effect_suggestion": cells[7],
                    "text": cells[6],
                    "flavor": cells[9],
                    "art": f"assets/events/{cells[8]}",
                }
            )
    if not seats:
        raise ValueError(f"{case_id}: 未解析到席位")
    if not issues:
        raise ValueError(f"{case_id}: 未解析到议题")
    if not sources:
        raise ValueError(f"{case_id}: 未解析到来源")
    if not events:
        raise ValueError(f"{case_id}: 未解析到事件")
    return {"seats": seats, "issues": issues, "sources": sources, "facts": facts, "events": events}


def parse_effects(text, actors):
    name_map = {
        "美": "us",
        "日": "jp",
        "澳": "au",
        "墨": "mx",
        "中国": "cn",
        "苏": "su",
        "印度": "in",
        "法": "fr",
        "菲": "ph",
    }
    effects = {}
    for part in re.split(r"[；;]", text or ""):
        part = part.strip()
        if not part:
            continue
        match = re.search(r"(trust|interest|image)\s*([+-]\d+)", part)
        if not match:
            continue
        metric = match.group(1)
        delta = int(match.group(2))
        prefix = part[: match.start()].strip()
        if not prefix or "双方" in prefix:
            parties = list(actors)
        else:
            parties = []
            for token in re.split(r"[/／]", prefix):
                token = token.strip()
                if token in name_map:
                    parties.append(name_map[token])
                elif token in actors:
                    parties.append(token)
                else:
                    raise ValueError(f"无法解析事件影响主体：{prefix!r}")
        for party in parties:
            effects.setdefault(party, {})[metric] = delta
    return effects


def render_sources_md(case):
    meta = case["meta"]
    lines = [
        f"# {meta['title']} · 来源清单",
        "",
        f"> 类型：{meta.get('case_type_label', '')}｜时间：{meta['timeframe']}｜决策点：{meta['decision_point']}",
        f"> 来源共 {len(case['sources'])} 条；以 case.json 为准。A=官方一手文件/记录，B=权威二手文献。",
        "",
        "| 编号 | 资料名称 | 时间 | 发布方 | 文号 | URL | 置信 | 原文摘录 |",
        "|---|---|---|---|---|---|---|---|",
    ]
    for source in case["sources"]:
        quote = str(source.get("quote", "")).replace("\n", " ").replace("|", "｜")
        lines.append(
            f"| {source['source_id']} | {source['name']} | {source.get('published_at', '')} | "
            f"{source.get('issuer', '')} | {source.get('doc_no', '')} | {source['url']} | "
            f"{source.get('confidence', '')} | {quote} |"
        )
    lines += [
        "",
        "## 使用说明",
        "",
        "- 每条来源都带 `source_id`、URL 与原文摘录；`case.json` 的 `facts[].source_id` 与 `events[].source_id` 均引用这些编号。",
        "- `meta.briefing_source_ids` 只选 3–5 条作为简报材料卡；其余来源仍在 `sources.md` / `case.json` 中。",
        "- 本文件由 `scripts/build_b_cases.py` 从 `case.json` 生成；改动请先改 `case.json` 再重跑脚本。",
        "",
    ]
    return "\n".join(lines)


def build_case(case_id, spec):
    parsed = parse_card(case_id)
    highlight_data = json.loads(
        (B_DIR / "position_highlights.json").read_text(encoding="utf-8")
    )
    highlights = highlight_data["cases"][case_id]["parties"]

    events = parsed["events"]
    for event in events:
        event["effects"] = parse_effects(event.pop("effect_suggestion"), event["actors"])
        note = (spec.get("event_notes") or {}).get(event["event_id"])
        if note:
            event["note"] = note
    events.sort(key=lambda item: item["date"])

    issues = sorted(parsed["issues"], key=lambda item: int(item["issue_id"][1:]))
    sources = parsed["sources"]
    source_ids = [source["source_id"] for source in sources]
    for source_id, override in (spec.get("source_overrides") or {}).items():
        source = next((item for item in sources if item["source_id"] == source_id), None)
        if source is None:
            raise ValueError(f"{case_id}: source override 引用未知来源 {source_id}")
        source.update(override)
        if source.get("url") and not source.get("quote"):
            raise ValueError(f"{case_id}/{source_id}: verified 来源缺少 quote")

    seats = parsed["seats"]
    meta_seats = [
        {
            "party_id": seat["party_id"],
            "label": spec["seat_labels"].get(seat["party_id"], seat["name"]),
            "player_selectable": seat["player_selectable"],
        }
        for seat in seats
    ]
    seat_by_id = {seat["party_id"]: seat for seat in seats}
    if set(seat_by_id) != set(highlights):
        raise ValueError(f"{case_id}: 席位与高亮数据不一致")
    for seat_id, seat in seat_by_id.items():
        if seat["party_id"] not in highlights:
            raise ValueError(f"{case_id}/{seat_id}: 缺少高亮数据")

    parties = []
    issue_ids = [issue["issue_id"] for issue in issues]
    for seat_id in [seat["party_id"] for seat in seats]:
        seat = seat_by_id[seat_id]
        extra = spec["parties"][seat_id]
        goals = extra["goals"]
        if {goal["issue_id"] for goal in goals} != set(issue_ids):
            raise ValueError(f"{case_id}/{seat_id}: goals 未覆盖全部议题")
        if abs(sum(goal["weight"] for goal in goals) - 1.0) > 0.001:
            raise ValueError(f"{case_id}/{seat_id}: goals 权重之和不为 1")
        parties.append(
            {
                "party_id": seat_id,
                "name": seat["name"],
                "role_label": spec["role_labels"].get(seat_id, "代表"),
                "public": {
                    "institution": seat["institution"],
                    "position": highlights[seat_id]["position"],
                    "position_highlights": highlights[seat_id]["position_highlights"],
                    "style": extra["style"],
                    "public_constraints": extra["constraints"],
                    "key_quotes": extra["quotes"],
                },
                "private": {
                    "goals": goals,
                    "redlines": extra["redlines"],
                    "batna": extra["batna"],
                    "hidden_task": extra["hidden_task"],
                    "priority_ranking": extra["priority_ranking"],
                    "win_condition": extra["win_condition"],
                },
            }
        )

    max_rounds = spec.get("max_rounds")
    if spec.get("historical"):
        max_rounds = len(spec["timeline"]) + len(events)
    if not max_rounds:
        max_rounds = 10

    meta = {
        "case_id": case_id,
        "title": spec["title"],
        "type": "historical",
        "case_type_label": spec["case_type_label"],
        "timeframe": spec["timeframe"],
        "decision_point": spec["decision_point"],
        "max_rounds": max_rounds,
        "relationships_initial": spec["relationships_initial"],
        "seats": meta_seats,
        "vote_rule": spec["vote_rule"],
        "decision_nodes": spec["decision_nodes"],
        "briefing_source_ids": spec["briefing_source_ids"],
    }
    if spec.get("historical"):
        meta["historical"] = spec["historical"]

    case = {
        "meta": meta,
        "background": spec["background"],
        "assumptions": spec["assumptions"],
        "parties": parties,
        "issues": issues,
        "sources": sources,
        "facts": parsed["facts"],
        "timeline": spec["timeline"],
        "events": events,
        "endings": spec["endings"],
        "coach_notes": spec["coach_notes"],
    }
    return case


def copy_assets(case_id, events, spec):
    target = CASES_DIR / case_id / "assets" / "events"
    target.mkdir(parents=True, exist_ok=True)
    source_dir = B_DIR / "illustrations" / case_id
    for event in events:
        filename = Path(event["art"]).name
        source = source_dir / filename
        if not source.exists():
            raise FileNotFoundError(f"{case_id}: 缺少插画 {source}")
        shutil.copy2(source, target / filename)
    for extra in spec.get("extra_assets", []):
        source = B_DIR / extra["source"]
        dest = CASES_DIR / case_id / extra["target"]
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source, dest)


def update_index(cases):
    path = CASES_DIR / "index.json"
    index = json.loads(path.read_text(encoding="utf-8-sig"))
    existing = [
        entry for entry in index["cases"] if entry.get("case_id") not in cases
    ]
    new_entries = []
    order = 5
    for case_id in CARD_FILES:
        data = cases[case_id]
        meta = data["meta"]
        new_entries.append(
            {
                "case_id": case_id,
                "title": meta["title"],
                "type": meta["type"],
                "case_type_label": meta["case_type_label"],
                "timeframe": meta["timeframe"],
                "decision_point": meta["decision_point"],
                "seats": meta["seats"],
                "vote_rule": meta["vote_rule"],
                "source_count": len(data["sources"]),
                "ending_count": len(data["endings"]),
                "event_count": len(data["events"]),
                "issue_count": len(data["issues"]),
                "summary": CASE_SPECS[case_id]["summary"],
                "order": order,
            }
        )
        order += 1
    index["cases"] = existing + new_entries
    index["updated_at"] = "2026-12-17"
    path.write_text(
        json.dumps(index, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


def main():
    specs = CASE_SPECS
    cases = {}
    for case_id, spec in specs.items():
        case = build_case(case_id, spec)
        out = CASES_DIR / case_id
        out.mkdir(parents=True, exist_ok=True)
        cases[case_id] = case
        (out / "case.json").write_text(
            json.dumps(case, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
        (out / "sources.md").write_text(
            render_sources_md(case), encoding="utf-8", newline="\n"
        )
        (out / "briefing.md").write_text(
            gen_briefing.render(case), encoding="utf-8", newline="\n"
        )
        copy_assets(case_id, case["events"], spec)
        print(
            f"wrote {case_id}: {len(case['sources'])} sources, "
            f"{len(case['facts'])} facts, {len(case['events'])} events, "
            f"{len(case['endings'])} endings, max_rounds={case['meta']['max_rounds']}"
        )
    update_index(cases)
    print(f"updated {CASES_DIR / 'index.json'}")


if __name__ == "__main__":
    main()

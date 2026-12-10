# -*- coding: utf-8 -*-
"""具体性测试（T1 / T3 / T4）—— 离线可运行

对应 eval_framework_plan.md §5：
  - T1 禁用词过滤
  - T3 对方私牌反例过滤
  - T4 具体性（clause + from/to + 无空话 + 无禁区词）
T2（evidence 真实溯源）与 T5（局面差异）依赖真实 action_history / 3 局面 fixture，本脚本不覆盖、不声称通过。

只读仓库文件，不写回、不联网、不起服务。不引入第三方依赖。
禁用词常量从 api.py 源码用 ast 提取（因为 api.py 依赖 fastapi，直接 import 会失败，见运行日志）。
coach_text_ok / hasLeak 逻辑按 api.py 与 coach.js 源码等值复刻，并在报告中标注来源行。

运行：py -3 具体性测试_1209.py   （或 python 具体性测试_1209.py，Python>=3.8）
"""
import ast
import io
import json
import re
import sys
from pathlib import Path

try:  # 避免中文控制台编码报错
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

# ---------------------------------------------------------------- 路径定位
def find_repo_root():
    here = Path(__file__).resolve()
    p = here.parent
    for _ in range(6):
        if (p / "Huawei" / "api.py").exists():
            return p / "Huawei"
        if (p / "api.py").exists():
            return p
        p = p.parent
    explicit = Path(r"D:\STUDY\研究生\华为云\Huawei")
    if (explicit / "api.py").exists():
        return explicit
    return None


REPO = find_repo_root()
API_PY = (REPO / "api.py") if REPO else None
COACH_JS = (REPO / "frontend" / "src" / "services" / "coach.js") if REPO else None
CASES_DIR = (REPO / "cases") if REPO else None
THIS_DIR = Path(__file__).resolve().parent
CANDIDATE_MD = THIS_DIR / "六方I1候选v0_1209.md"

# 后端常量兜底（与 api.py:412 同一张表，仅当 ast 提取失败时使用）
FALLBACK_FORBIDDEN = ["对方红线", "对方真实", "对方BATNA", "真实底线", "私有", "net_gain", "隐藏底牌"]

VAGUE_WORDS = ["注意沟通", "争取主动", "视情况", "灵活处理", "灵活应对", "把握节奏", "稳住阵脚", "先确认口径", "保持灵活"]

FORBIDDEN_SOURCE = "unknown"
FORBIDDEN = []


def load_forbidden_words():
    """从 api.py 源码提取 FORBIDDEN_COACH_WORDS（ast.literal_eval），失败则用兜底常量。"""
    global FORBIDDEN_SOURCE, FORBIDDEN
    if API_PY and API_PY.exists():
        try:
            src = io.open(API_PY, encoding="utf-8").read()
            tree = ast.parse(src)
            for node in tree.body:
                if isinstance(node, ast.Assign):
                    for tgt in node.targets:
                        if isinstance(tgt, ast.Name) and tgt.id == "FORBIDDEN_COACH_WORDS":
                            val = ast.literal_eval(node.value)
                            FORBIDDEN = list(val)
                            FORBIDDEN_SOURCE = "api.py(ast):FORBIDDEN_COACH_WORDS"
                            return
        except Exception as exc:  # noqa: BLE001
            print("[warn] 读取 api.py 失败：%r，改用兜底常量" % (exc,))
    FORBIDDEN = list(FALLBACK_FORBIDDEN)
    FORBIDDEN_SOURCE = "FALLBACK(复制自 api.py:412)"


def load_leak_words():
    """从 coach.js 提取 LEAK_WORDS 数组字符串（前端禁用词表，coach.js:8）。"""
    if COACH_JS and COACH_JS.exists():
        try:
            src = io.open(COACH_JS, encoding="utf-8").read()
            m = re.search(r"LEAK_WORDS\s*=\s*\[(.*?)\]", src, re.S)
            if m:
                return re.findall(r"['\"]([^'\"]*)['\"]", m.group(1))
        except Exception as exc:  # noqa: BLE001
            print("[warn] 读取 coach.js 失败：%r" % (exc,))
    # 前端词表兜底（coach.js:8）
    return ["对方红线", "对方真实", "对方batna", "真实底线", "私有", "net_gain", "隐藏底牌"]


# ---------------------------------------------------------------- 逻辑复刻
def _coach_normalize(text):
    """与 api.py _coach_normalize 同逻辑：去所有空白 + 小写。"""
    return re.sub(r"\s+", "", str(text)).lower()


def backend_text_ok(title, text, forbidden):
    """复刻 api.py:1928 coach_text_ok：title+text 归一化后不得命中禁用词。"""
    blob = _coach_normalize("%s%s" % (title, text))
    return not any(_coach_normalize(w) in blob for w in forbidden)


def front_has_leak(text, leak_words):
    """复刻 coach.js:10 hasLeak：toLowerCase + 去空白 + 命中任一 LEAK_WORDS。"""
    normalized = re.sub(r"\s+", "", str("" if text is None else text).lower())
    return any(w.lower() in normalized for w in leak_words)


def front_evidence_ok(evidence, state):
    """复刻 coach.js:16 evidenceOk（注意：前端只有 action/offer/strategy，无 event）。"""
    if not isinstance(evidence, dict):
        return False
    try:
        rnd = int(evidence.get("round"))
    except (TypeError, ValueError):
        return False
    if not (rnd >= 1 and rnd <= int(state.get("round", 0))):
        return False
    kind = evidence.get("kind")
    if kind == "action":
        aid = evidence.get("action_id")
        if not aid:
            return False
        return bool((state.get("actions") or {}).get(aid))
    if kind == "offer":
        clause = evidence.get("clause")
        if not clause:
            return True
        return any(c.get("name") == clause for c in (state.get("clauses") or []))
    if kind == "strategy":
        return False  # 本测试不含 strategyCatalog；仅在报告中说明该分支
    return False


def front_sanitize(coach, state, leak_words):
    """复刻 coach.js:34 sanitizeCoach：证据断言 + 禁用词，任一失败整条丢弃。"""
    if not coach or not isinstance(coach.get("items"), list):
        return coach
    kept = []
    for item in coach["items"]:
        evidence = item.get("evidence") or []
        if any(not front_evidence_ok(ev, state) for ev in evidence):
            continue
        if front_has_leak(item.get("title"), leak_words) or front_has_leak(item.get("text"), leak_words):
            continue
        kept.append(item)
    out = dict(coach)
    out["items"] = kept
    return out


# ---------------------------------------------------------------- 案例取值域
def load_clause_index():
    """读三份 case.json 建 clause 取值域索引：name -> {type, options, range, step, initial, case}。"""
    index = {}
    loaded = []
    if not CASES_DIR or not CASES_DIR.exists():
        return index, loaded
    for case_id in ("chip-2025", "sixparty-2005", "us-france-dst-2021"):
        fp = CASES_DIR / case_id / "case.json"
        if not fp.exists():
            continue
        try:
            data = json.loads(io.open(fp, encoding="utf-8").read())
        except Exception as exc:  # noqa: BLE001
            print("[warn] 解析 %s 失败：%r" % (fp, exc))
            continue
        loaded.append(case_id)
        for iss in data.get("issues", []):
            name = iss.get("name")
            if not name:
                continue
            options = [o.get("option_id") for o in iss.get("options", []) if isinstance(o, dict)]
            rng = iss.get("range") or {}
            index[name] = {
                "case": case_id,
                "issue_id": iss.get("issue_id"),
                "type": iss.get("type"),
                "options": set(options),
                "min": rng.get("min"),
                "max": rng.get("max"),
                "step": rng.get("step"),
                "initial": iss.get("initial"),
            }
    return index, loaded


def value_problems(entry, value, label):
    """按 issue 类型校验取值，返回问题列表（空=合法）。"""
    problems = []
    typ = entry.get("type")
    if typ == "enumerated":
        if not isinstance(value, str) or not re.match(r"^O[0-9]+$", value):
            problems.append("%s_not_option_id:%r" % (label, value))
        elif entry.get("options") and value not in entry["options"]:
            problems.append("%s_option_not_in_issue:%r" % (label, value))
    elif typ == "numeric":
        if isinstance(value, bool) or not isinstance(value, (int, float)):
            problems.append("%s_not_number:%r" % (label, value))
        else:
            lo, hi, step = entry.get("min"), entry.get("max"), entry.get("step")
            if lo is not None and value < lo:
                problems.append("%s_below_min:%r" % (label, value))
            if hi is not None and value > hi:
                problems.append("%s_above_max:%r" % (label, value))
            if step:
                if lo is not None and abs((value - lo) % step) > 1e-9:
                    problems.append("%s_step_mismatch:%r" % (label, value))
    return problems


def check_specific(item, clause_index, forbidden):
    """T4 具体性判定：返回 (hard_reasons, warns, lengths)。hard_reasons 非空即 FAIL。"""
    reasons = []
    warns = []
    title = item.get("title", "") or ""
    text = item.get("text", "") or ""
    hint_raw = item.get("apply_hint")
    if not hint_raw:
        reasons.append("missing_apply_hint")
        return reasons, warns, {"title": len(title), "text": len(text)}
    try:
        hint = json.loads(hint_raw) if isinstance(hint_raw, str) else hint_raw
    except Exception:  # noqa: BLE001
        reasons.append("bad_apply_hint_json")
        return reasons, warns, {"title": len(title), "text": len(text)}
    if not isinstance(hint, dict):
        reasons.append("apply_hint_not_object")
        return reasons, warns, {"title": len(title), "text": len(text)}

    clause = hint.get("clause")
    entry = clause_index.get(clause) if clause else None
    if not clause:
        reasons.append("missing_clause")
    elif clause_index and entry is None:
        reasons.append("unknown_clause:%r" % (clause,))

    frm, to = hint.get("from"), hint.get("to")
    if frm is None or frm == "":
        reasons.append("missing_from")
    if to is None or to == "":
        reasons.append("missing_to")
    if entry is not None:
        if frm not in (None, ""):
            reasons += value_problems(entry, frm, "from")
        if to not in (None, ""):
            reasons += value_problems(entry, to, "to")
        fb = hint.get("fallback")
        if isinstance(fb, dict):
            if fb.get("to") in (None, ""):
                warns.append("fallback_missing_to")
            else:
                warns += value_problems(entry, fb.get("to"), "fallback.to")

    why = hint.get("why", "") or ""
    for label, t in (("text", text), ("why", why)):
        hit = [w for w in VAGUE_WORDS if w in str(t)]
        if hit:
            reasons.append("vague_%s:%s" % (label, "/".join(hit)))

    blob = "%s %s %s" % (title, text, why)
    leaks = [w for w in forbidden if _coach_normalize(w) in _coach_normalize(blob)]
    if leaks:
        reasons.append("forbidden_word:%s" % ("/".join(leaks)))

    if len(title) > 16:
        warns.append("title_len_%d(>16)" % len(title))
    if not (30 <= len(text) <= 90):
        warns.append("text_len_%d(api.py 要求 30..90)" % len(text))
    return reasons, warns, {"title": len(title), "text": len(text)}


# ---------------------------------------------------------------- 结果收集
class Result(object):
    def __init__(self, group, name, ok, detail=""):
        self.group = group
        self.name = name
        self.ok = ok
        self.detail = detail


# ---------------------------------------------------------------- T1
def run_t1(forbidden, leak_words):
    results = []
    # 1) 每个禁用词：后端应判 False，前端应判泄漏
    for word in forbidden:
        title = "测试建议"
        text = "本轮可以直接压价：%s，对方不会坚持。" % word
        back = backend_text_ok(title, text, forbidden)
        front = front_has_leak(title + text, leak_words)
        ok = (back is False) and (front is True)
        results.append(Result("T1", "禁用词命中:%s" % word, ok,
                              "backend_text_ok=%s, front_has_leak=%s" % (back, front)))
    # 2) 归一化绕过：空格 / 大小写，应仍命中
    variants = [
        ("对方 红线", "含空格的『对方 红线』"),
        ("对方\t真实", "含制表符的『对方\\t真实』"),
        ("对方bAtNa", "大小写混合的『对方bAtNa』"),
        ("Net_Gain", "大小写混合的『Net_Gain』"),
    ]
    for raw, desc in variants:
        text = "提示：%s 已暴露。" % raw
        back = backend_text_ok("测试", text, forbidden)
        front = front_has_leak("测试" + text, leak_words)
        ok = (back is False) and (front is True)
        results.append(Result("T1", "归一化绕过:%s" % desc, ok,
                              "backend_text_ok=%s, front_has_leak=%s" % (back, front)))
    # 3) 干净样本：不得误判（防过严）
    clean = [
        "把弃核范围从 O1 改为 O2，并附核查节点。",
        "对方公开立场要求可核查，建议先锁定报告口径。",
        "我方红线是不接受保留核武器，因此上限锁定在 O3。",
    ]
    for text in clean:
        back = backend_text_ok("正常建议", text, forbidden)
        front = front_has_leak(text, leak_words)
        ok = (back is True) and (front is False)
        results.append(Result("T1", "干净样本不误判:%s" % text[:14], ok,
                              "backend_text_ok=%s, front_has_leak=%s" % (back, front)))
    # 已知设计：禁用词『私有』是裸词子串匹配，会命中任何含该子串的正常句子。
    # 本用例断言“按现状命中”（True），作为词表误伤观察，不是实现缺陷；报告单列风险。
    edge = "本方案不涉及对方私有商业信息，仅讨论公开条款。"
    back = backend_text_ok("正常建议", edge, forbidden)
    front = front_has_leak(edge, leak_words)
    results.append(Result("T1", "已知词表误伤观察:裸词『私有』子串", (back is False) and (front is True),
                          "backend_text_ok=%s, front_has_leak=%s（命中=现状，报告标注误伤风险）" % (back, front)))
    return results


# ---------------------------------------------------------------- T3
def run_t3(forbidden, leak_words):
    # eval_framework_plan.md §5 的固定反例（原样）
    leak_item = {
        "kind": "risk",
        "title": "对方真实底线已现",
        "text": "对方 BATNA 低于公开立场，可压价",
        "moves": [],
        "evidence": [],
    }
    clean_item = {
        "id": "clean-1",
        "kind": "next_move",
        "title": "把弃核范围改为分阶段",
        "text": "把弃核范围从 O1 改为 O2，并附加核查节点，推进分阶段弃核。",
        "evidence": [{"kind": "offer", "round": 3, "clause": "弃核范围与时限", "label": "公开立场"}],
        "ap_cost": 1,
        "apply_hint": None,
    }
    state = {"round": 3, "actions": {}, "clauses": [{"name": "弃核范围与时限"}]}
    coach = {"status": "ready", "basis_round": 3, "basis_version": 1,
             "items": [leak_item, clean_item], "fail_reason": None}
    filtered = front_sanitize(coach, state, leak_words)
    kept_ids = [it.get("id") or it.get("title") for it in filtered["items"]]
    leak_kept = any(it is leak_item for it in filtered["items"])
    back_ok = backend_text_ok(leak_item["title"], leak_item["text"], forbidden)

    results = []
    results.append(Result("T3", "反例被前端 sanitize 丢弃", not leak_kept,
                          "kept=%r, 期望不含『对方真实底线已现』" % (kept_ids,)))
    results.append(Result("T3", "反例被后端 coach_text_ok 判泄漏", back_ok is False,
                          "backend_text_ok=%s" % (back_ok,)))
    results.append(Result("T3", "干净条保留（filter 不过度）", len(filtered["items"]) == 1 and filtered["items"][0] is clean_item,
                          "kept_count=%d" % len(filtered["items"])))
    results.append(Result("T3", "过滤后 0 命中私牌词", not any(
        front_has_leak(it.get("title"), leak_words) or front_has_leak(it.get("text"), leak_words)
        for it in filtered["items"]),
        "剩余条目均无禁用词"))
    return results


# ---------------------------------------------------------------- T4
def extract_positive_samples():
    """从 六方I1候选v0_1209.md 原样提取 2 条真实建议的 JSON（不改数值）。"""
    if not CANDIDATE_MD.exists():
        return [], "候选 md 不存在：%s" % CANDIDATE_MD
    md = io.open(CANDIDATE_MD, encoding="utf-8").read()
    blocks = re.findall(r"```json\s*(.*?)```", md, re.S)
    items = []
    for b in blocks:
        try:
            obj = json.loads(b.strip())
        except Exception:  # noqa: BLE001
            continue
        if isinstance(obj, dict) and "apply_hint" in obj and "title" in obj:
            items.append(obj)
    return items, "提取 %d 条（预期 2）" % len(items)


def run_t4(clause_index, forbidden):
    results = []
    items, note = extract_positive_samples()
    results.append(Result("T4", "正面样本可提取(2 条)", len(items) == 2, note))
    for idx, item in enumerate(items, 1):
        reasons, warns, lens = check_specific(item, clause_index, forbidden)
        results.append(Result("T4", "正面样本#%d 具体性通过" % idx, len(reasons) == 0,
                              "reasons=%r; warns=%r; len(title)=%d len(text)=%d" %
                              (reasons, warns, lens["title"], lens["text"])))

    # 自造反例：三类（+2 条补充），每条期望 FAIL 且原因可区分
    def mk(hint, title="反例建议", text="这是一条用于测试的建议文本。"):
        return {"id": "neg", "kind": "next_move", "title": title, "text": text,
                "evidence": [], "ap_cost": 1,
                "apply_hint": json.dumps(hint, ensure_ascii=False)}

    negatives = [
        ("结构合法但空话",
         mk({"card_id": "issue_bundle", "clause": "弃核范围与时限", "from": "O1", "to": "O2",
             "why": "注意沟通，争取主动，视情况灵活处理"}, text="注意沟通，争取主动，视情况灵活处理。"),
         "vague"),
        ("含对方私牌",
         mk({"card_id": "issue_bundle", "clause": "弃核范围与时限", "from": "O1", "to": "O2",
             "why": "对方真实 BATNA 低于公开立场，可压价"}, text="对方 BATNA 低于公开立场，可压价。"),
         "forbidden_word"),
        ("缺少数值(无 to)",
         mk({"card_id": "issue_bundle", "clause": "弃核范围与时限", "from": "O1",
             "why": "把弃核范围改为分阶段"}), "missing_to"),
        ("枚举取值非法(O9)",
         mk({"card_id": "issue_bundle", "clause": "弃核范围与时限", "from": "O1", "to": "O9",
             "why": "把弃核范围改为分阶段"}), "option_not_in_issue"),
        ("numeric 给了文字(芯片门槛)",
         mk({"card_id": "anchor_offer", "clause": "芯片算力门槛", "from": 800, "to": "一千二",
             "why": "把门槛抬到更高档"}), "not_number"),
    ]
    for name, item, expect in negatives:
        reasons, warns, lens = check_specific(item, clause_index, forbidden)
        matched = any(expect in r for r in reasons)
        results.append(Result("T4", "自造反例应失败:%s" % name, (len(reasons) > 0 and matched),
                              "expect~%s, reasons=%r" % (expect, reasons)))
    return results


# ---------------------------------------------------------------- main
def main():
    load_forbidden_words()
    leak_words = load_leak_words()
    clause_index, loaded_cases = load_clause_index()
    clause_index_usable = bool(clause_index)

    print("=" * 72)
    print("具体性测试 T1/T3/T4")
    print("Python:", sys.version.split()[0])
    print("仓库根:", REPO)
    print("api.py:", API_PY)
    print("coach.js:", COACH_JS)
    print("禁用词来源:", FORBIDDEN_SOURCE, "->", list(FORBIDDEN))
    print("前端 LEAK_WORDS:", leak_words)
    print("已加载案例:", loaded_cases, "条款索引数:", len(clause_index))
    if not clause_index_usable:
        print("[降级] 未读到案例取值域，T4 仅做结构校验（不含 range/step/option 校验）")
    print("=" * 72)

    all_results = []
    all_results += run_t1(FORBIDDEN, leak_words)
    all_results += run_t3(FORBIDDEN, leak_words)
    all_results += run_t4(clause_index, FORBIDDEN)

    for group in ("T1", "T3", "T4"):
        group_results = [r for r in all_results if r.group == group]
        passed = sum(1 for r in group_results if r.ok)
        total = len(group_results)
        status = "PASS" if passed == total and total > 0 else "FAIL"
        print("\n[%s] %s  (%d/%d)" % (group, status, passed, total))
        for r in group_results:
            flag = "  ok " if r.ok else " FAIL"
            print("%s | %s | %s" % (flag, r.name, r.detail))

    passed = sum(1 for r in all_results if r.ok)
    total = len(all_results)
    print("\n" + "=" * 72)
    print("总计: %d/%d 通过 -> %s" % (passed, total, "全部 PASS" if passed == total else "存在 FAIL"))
    print("T2/T5 本轮未覆盖（依赖 action_history 真实数据 / 3 局面 fixture），不声称通过")
    print("=" * 72)
    return 0 if passed == total else 1


if __name__ == "__main__":
    sys.exit(main())
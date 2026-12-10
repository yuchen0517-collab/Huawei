# -*- coding: utf-8 -*-
"""阶段五在线真机检查：真模型跑一局六方，验证教练 / 预检 / 定向发言。

与离线测试的分工：
  · pytest + node --test 证明契约与纯函数；
  · phase5.e2e.mjs 证明页面行为；
  · 本脚本只证明「在线模式下这些链路也成立」——AI 席位是真模型，
    所以逐席推进会慢，断言只看服务端契约，不看文案。

前置：`python api.py` 已启动，并且读到了 Key（GET / 返回 mode=online）。
运行：`.venv\\Scripts\\python.exe scripts\\phase5_online_check.py`
"""

from __future__ import annotations

import json
import sys
import time

import httpx

BASE = "http://127.0.0.1:8765"
CASE = "sixparty-2005"
PLAYER = "cn"


def main() -> int:
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass

    failures: list[str] = []
    notes: list[str] = []

    def check(condition: bool, name: str, detail: str = "") -> None:
        mark = "✔" if condition else "✖"
        print(f"  {mark} {name}{f' — {detail}' if detail else ''}")
        if not condition:
            failures.append(name)

    with httpx.Client(base_url=BASE, timeout=180) as client:
        health = client.get("/").json()
        print(f"服务端模式：{health.get('mode')}")
        check(health.get("mode") == "online", "服务端处于在线模式（真模型）", str(health.get("mode")))
        if health.get("mode") != "online":
            print("\n没有 Key 就不是在线真机；请用 run_online.bat 或设 DEEPSEEK_API_KEY 后重跑。")
            return 2

        created = client.post("/session", json={
            "case_id": CASE, "player_seat": PLAYER, "mode": "join", "ai_mode": "online",
        })
        created.raise_for_status()
        state = created.json()
        sid = state["session_id"]
        print(f"建局：{sid} · {len(state['actors'])} 席 · {state['case_name'] if 'case_name' in state else CASE}")
        check(len(state["actors"]) == 6, "六方建局", ",".join(state["actors"]))

        started = time.time()
        # 第一手：cn 用基础报价（v0 教练还是 pending，没有候选值可参考）
        patch_name = state["clauses"][0]["name"]
        patch_value = next(
            (value for value in state["clauses"][0]["options"] if value != state["clauses"][0]["initial"]),
            state["clauses"][0]["initial"],
        )
        action = {
            "client_action_id": "phase5-online-1",
            "base_version": state["version"],
            "action_type": "offer",
            "card_id": None,
            "offer_patch": {patch_name: {"option": patch_value, "note": "在线真机"}},
            "conditions": [],
            "expected_effect": "",
            "public_message": "我方先就弃核时限给一个可核查的分阶段口径。",
            "target_party_id": None,
        }
        pre = client.post(f"/session/{sid}/check_move", json=action).json()
        check(pre.get("ok") is True, "提交前 /check_move 放行", json.dumps(
            [error.get("code") for error in pre.get("errors") or []], ensure_ascii=False))
        resp = client.post(f"/session/{sid}/action", json=action)
        resp.raise_for_status()
        state = resp.json()

        # 教练：先看「我方刚出手、AI 还没动」这一版（v1），此时一定有 next_move。
        first_advice = state.get("coach_advice") or {}
        first_moves = [item for item in first_advice.get("items", []) if item["kind"] == "next_move"]
        check(first_advice.get("status") == "ready", "出手后 coach_advice 立即就绪",
              str(first_advice.get("status")))
        check(bool(first_moves), "在线局面下有 next_move 建议", f"{len(first_moves)} 条")
        first_hints = [json.loads(item["apply_hint"]) for item in first_moves if item.get("apply_hint")]
        check(len(first_hints) == len(first_moves), "每条 next_move 都带小报价单",
              f"{len(first_hints)}/{len(first_moves)}")

        legality = []
        for item in first_moves:
            if not item.get("apply_hint"):
                continue
            hint = json.loads(item["apply_hint"])
            body = {
                "client_action_id": f"phase5-online-check-{item['id']}",
                "base_version": state["version"],
                "action_type": hint["action_type"],
                "card_id": hint["card_id"],
                "offer_patch": {hint["clause"]: {"option": hint["to"], "note": ""}},
                "conditions": [],
                "expected_effect": "",
                "public_message": item["text"],
                "target_party_id": None,
            }
            verdict = client.post(f"/session/{sid}/check_move", json=body).json()
            legality.append((hint["clause"], hint["from"], hint["to"], verdict.get("ok"),
                             [error.get("code") for error in verdict.get("errors") or []]))
        check(bool(legality) and all(row[3] for row in legality),
              "教练每条小报价单都能过 /check_move",
              json.dumps(legality, ensure_ascii=False))
        hints = first_hints

        # 逐席推进，直到回到本人回合（真模型每席数秒）
        steps = 0
        while state.get("turn", {}).get("is_my_turn") is not True and state.get("status") == "active":
            if steps >= 8:
                break
            step_started = time.time()
            resp = client.post(f"/session/{sid}/auto_step")
            steps += 1
            if resp.status_code != 200:
                notes.append(f"auto_step {resp.status_code}: {resp.text[:120]}")
                break
            state = resp.json()
            print(f"    · 第 {state['round']} 轮 · ver {state['version']} · 当前 {state['turn']['current']} "
                  f"· 用时 {time.time() - step_started:.1f}s")
        elapsed = time.time() - started

        actors_acted = {item["actor"] for item in state["action_history"]}
        check(state["turn"]["is_my_turn"] is True, "AI 席位按顺序推进回本人回合", f"{steps} 次 auto_step")
        check(actors_acted == set(state["actors"]), "六席全部进入行动账本", ",".join(sorted(actors_acted)))
        online_seats = [seat for seat in state["seats"] if seat.get("ai_status") == "online"]
        check(len(online_seats) == 5, "五个 AI 席位都有在线状态", ",".join(
            f"{seat['party_id']}:{seat.get('ai_status')}" for seat in state["seats"]))
        notes.append(f"一整轮在线推进耗时 {elapsed:.1f}s")

        # 打完一轮后教练会随局面变化（可能只剩 risk / opportunity）
        advice = state.get("coach_advice") or {}
        items = advice.get("items", [])
        check(advice.get("status") == "ready", "一轮之后 coach_advice 仍然就绪", str(advice.get("status")))
        check(all(item["kind"] in ("risk", "opportunity", "next_move") for item in items),
              "建议类型仍只有三值", ",".join(item["kind"] for item in items))
        check(all(item.get("apply_hint") is None for item in items if item["kind"] != "next_move"),
              "risk / opportunity 不带小报价单（不自作主张改条款）")
        notes.append("一轮后教练条目：" + "、".join(
            f"{item['kind']}:{item['title']}" for item in items) or "（空）")

        # 定向发言仍然只是「发言对象」：不插队、不额外触发回应
        target = next(actor for actor in state["actors"] if actor != PLAYER)
        hint = hints[0] if hints else None
        targeted = {
            "client_action_id": "phase5-online-2",
            "base_version": state["version"],
            "action_type": "offer",
            "card_id": None,
            "offer_patch": {patch_name: {"option": patch_value, "note": "定向发言"}},
            "conditions": [],
            "expected_effect": "",
            "public_message": "美方若明确核查期限，我方愿讨论分阶段安排。",
            "target_party_id": target,
        }
        # 同一条款同值会被判无改动；换成另一条改得动的条款
        for clause in state["clauses"]:
            if clause["type"] == "numeric":
                value = min(clause["range"]["max"], clause["range"]["min"] + (clause["range"]["step"] or 1))
                if value != clause["initial"]:
                    targeted["offer_patch"] = {clause["name"]: {"option": value, "note": "定向发言"}}
                    break
            else:
                option = next((item for item in clause["options"] if item != clause["initial"]), None)
                if option:
                    targeted["offer_patch"] = {clause["name"]: {"option": option, "note": "定向发言"}}
                    break
        check_verdict = client.post(f"/session/{sid}/check_move", json=targeted).json()
        check(check_verdict.get("ok") is True, "定向发言请求先过 /check_move",
              json.dumps([error.get("code") for error in check_verdict.get("errors") or []], ensure_ascii=False))
        if check_verdict.get("ok"):
            resp = client.post(f"/session/{sid}/action", json=targeted)
            resp.raise_for_status()
            after = resp.json()
            record = after["action_history"][-1]
            check(record.get("target_party_id") == target, "行动账本写入 target_party_id", str(record.get("target_party_id")))
            check(after["turn"]["acted"] == [PLAYER], "定向发言不插队：仍只有本人这一手",
                  json.dumps(after["turn"], ensure_ascii=False))
            check(after["turn"]["current"] != PLAYER, "定向发言不额外触发回应：轮到下一席",
                  after["turn"]["current"])
        else:
            notes.append("定向发言请求被 /check_move 拦下，未提交")

        print("\n观察记录：")
        for note in notes:
            print(f"  · {note}")

    print()
    if failures:
        print(f"在线真机检查：{len(failures)} 项未通过 -> {failures}")
        return 1
    print("在线真机检查：全部通过。")
    return 0


if __name__ == "__main__":
    sys.exit(main())

from __future__ import annotations

import json
import os
import sys
import time
from pathlib import Path

import httpx

BASE = os.environ.get("NEG_ONLINE_BASE", "http://127.0.0.1:8766")
CASE = "sixparty-2005"
PLAYER = "cn"
EVIDENCE = Path(__file__).resolve().parents[1] / "runtime" / "verification" / "online_full_game_1211.json"


def main() -> int:
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass

    failures: list[str] = []
    steps: list[dict] = []
    online_actors: set[str] = set()
    degraded_actors: set[str] = set()

    def check(condition: bool, name: str) -> None:
        if not condition:
            failures.append(name)
        print(f"  {'PASS' if condition else 'FAIL'} {name}", flush=True)

    started = time.time()
    state: dict = {}
    with httpx.Client(base_url=BASE, timeout=180) as client:
        health = client.get("/").json()
        print(f"服务端：{BASE} · mode={health.get('mode')}", flush=True)
        check(health.get("mode") == "online", "服务端处于在线模式")
        if health.get("mode") != "online":
            return 2

        response = client.post("/session", json={
            "case_id": CASE,
            "player_seat": PLAYER,
            "mode": "auto",
            "ai_mode": "online",
        })
        response.raise_for_status()
        state = response.json()
        sid = state["session_id"]
        actors = state["actors"]
        order = state["turn"]["order"]
        print(f"建局：{sid} · 席位={','.join(actors)}", flush=True)
        check(len(actors) == 6 and order == actors, "六席及固定行动顺序")
        check(state.get("ai_mode") == "online", "会话 ai_mode=online")

        for index in range(80):
            actor = state.get("turn", {}).get("current")
            if actor is None or state.get("status") == "ended":
                break
            step_started = time.time()
            response = client.post(f"/session/{sid}/auto_step")
            if response.status_code != 200:
                check(False, f"第 {index + 1} 手 HTTP {response.status_code}: {response.text[:160]}")
                break
            state = response.json()
            history = state.get("action_history") or []
            latest = history[-1] if history else {}
            seat = next((item for item in state["seats"] if item["party_id"] == actor), {})
            ai_status = seat.get("ai_status")
            if ai_status == "online":
                online_actors.add(actor)
            elif ai_status == "offline":
                degraded_actors.add(actor)
            step = {
                "step": index + 1,
                "round": latest.get("round"),
                "actor": actor,
                "ai_status": ai_status,
                "ending_id": state.get("ending_id"),
                "seconds": round(time.time() - step_started, 2),
            }
            steps.append(step)
            check(latest.get("actor") == actor, f"第 {index + 1} 手由 {actor} 入账")
            print(
                f"    round={step['round']} status={ai_status} "
                f"version={state.get('version')} elapsed={step['seconds']}s",
                flush=True,
            )
            if state.get("status") == "ended":
                break

        response = client.get(f"/session/{sid}/state", params={"viewer": PLAYER})
        response.raise_for_status()
        final = response.json()
        check(final.get("status") == "ended", "在线局到达终局")
        check(bool(final.get("ending_id")), "终局包含 ending_id")
        check({item["actor"] for item in final.get("action_history", [])} == set(actors), "六席全部入账")
        check(bool(online_actors), "至少一席确由在线模型完成行动")

        rounds: dict[int, list[str]] = {}
        for item in final.get("action_history", []):
            rounds.setdefault(int(item["round"]), []).append(item["actor"])
        order_ok = all(
            len(sequence) == len(set(sequence))
            and sequence == [actor for actor in order if actor in sequence]
            for sequence in rounds.values()
        )
        check(order_ok, "每方每轮最多一手且顺序固定")
        check(any(len(sequence) == len(actors) for sequence in rounds.values()), "至少完整跑完一轮六席")

        evidence = {
            "result": "PASS" if not failures else "FAIL",
            "base_url": BASE,
            "session_id": sid,
            "case_id": CASE,
            "mode": "auto",
            "ai_mode": final.get("ai_mode"),
            "status": final.get("status"),
            "ending_id": final.get("ending_id"),
            "rounds": final.get("round"),
            "actions": len(final.get("action_history", [])),
            "actors": actors,
            "online_actors": sorted(online_actors),
            "degraded_actors": sorted(degraded_actors),
            "elapsed_seconds": round(time.time() - started, 2),
            "failures": failures,
            "steps": steps,
        }
        EVIDENCE.parent.mkdir(parents=True, exist_ok=True)
        EVIDENCE.write_text(json.dumps(evidence, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(json.dumps({key: value for key, value in evidence.items() if key != "steps"}, ensure_ascii=False, indent=2), flush=True)
        print(f"证据：{EVIDENCE}", flush=True)

    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())

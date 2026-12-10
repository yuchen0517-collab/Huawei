"""阶段五契约：教练建议的小报价单必须「落得到报价板」，且不踩自己的硬红线。

/api/state.coach_advice 的 next_move 带 apply_hint（冻结单 §2 的 JSON 字符串）。
本文件锁三件事：

1. `apply_hint` 字段齐全、类型对，`from → to` 落在本局条款取值域里；
2. 把 `apply_hint` 原样组装成一笔行动，`POST /check_move` 必须判 `ok=true`
   —— 也就是「每条教练能落到报价板」，不是一句摆设；
3. 建议里不出现对方私牌口径（禁用词 + 不用对方 redlines 挑值）。

前端（frontend/select/multipartyCoach.js）另有一层证据/禁用词过滤，见
frontend/select/multipartyCoach.test.mjs。
"""

import json

import pytest
from fastapi.testclient import TestClient

import api

client = TestClient(api.app, raise_server_exceptions=False)


@pytest.fixture(autouse=True)
def clean_env(monkeypatch, tmp_path):
    monkeypatch.setenv("NEG_OFFLINE", "1")
    monkeypatch.delenv("DEEPSEEK_API_KEY", raising=False)
    monkeypatch.setenv("NEG_SESSION_STORE_DIR", str(tmp_path))
    api.SESSIONS.clear()
    api.FORK_LEDGER.clear()
    yield
    api.SESSIONS.clear()
    api.FORK_LEDGER.clear()


def create(player="cn", case_id="sixparty-2005"):
    response = client.post("/session", json={
        "case_id": case_id, "player_seat": player, "mode": "join", "ai_mode": "offline",
    })
    assert response.status_code == 200, response.text
    return response.json()


def candidates_of(clause):
    if clause["type"] == "numeric":
        low = clause["range"]["min"]
        high = clause["range"]["max"]
        step = clause["range"]["step"] or 1
        value = low
        while value <= high:
            if value != clause["initial"]:
                yield value
            value += step
        return
    for option in clause["options"]:
        if option != clause["initial"]:
            yield option


def probe_body(state, clause_name, value, **overrides):
    body = {
        "client_action_id": f"phase5-check-{clause_name}-{value}",
        "base_version": state["version"],
        "action_type": "offer",
        "card_id": None,
        "offer_patch": {clause_name: {"option": value, "note": ""}},
        "conditions": [],
        "expected_effect": "",
        "public_message": "阶段五契约探针。",
        "target_party_id": None,
    }
    body.update(overrides)
    return body


def legal_patch(state):
    """找一条真能提交的改动：红线、步长、取值域都让 /check_move 判，不在测试里重写规则。"""
    for clause in state["clauses"]:
        for value in candidates_of(clause):
            verdict = client.post(
                f"/session/{state['session_id']}/check_move",
                json=probe_body(state, clause["name"], value),
            ).json()
            if verdict.get("ok"):
                return clause["name"], value
    raise AssertionError("这个案例没有可提交的条款改动")


def act(state, patch=None, card_id=None, action_type="offer"):
    if patch is None:
        patch = legal_patch(state)
    body = probe_body(state, patch[0], patch[1])
    body.update({
        "client_action_id": f"phase5-{state['version']}-{action_type}",
        "action_type": action_type,
        "card_id": card_id,
        "public_message": "我方按教练建议的方向先动一条条款。",
    })
    response = client.post(f"/session/{state['session_id']}/action", json=body)
    assert response.status_code == 200, response.text
    return response.json()


def next_moves(state):
    advice = state.get("coach_advice") or {}
    return [item for item in advice.get("items", []) if item["kind"] == "next_move"]


def test_next_move_carries_complete_apply_hint():
    state = create("cn")
    state = act(state)
    moves = next_moves(state)
    assert moves, json.dumps(state["coach_advice"], ensure_ascii=False)[:500]

    clause_by_name = {clause["name"]: clause for clause in state["clauses"]}
    card_ids = {card["id"] for card in state["available_cards"]}
    registry = api.negotiation_rules.load_registry()
    registry_ids = {card["id"] for card in registry["cards"]}

    for item in moves:
        assert isinstance(item["apply_hint"], str), f"{item['id']} 的 apply_hint 必须是 JSON 字符串"
        hint = json.loads(item["apply_hint"])
        assert set(hint) == {
            "card_id", "action_type", "clause", "from", "to",
            "why", "cost", "fallback", "expected",
        }, sorted(hint)
        assert hint["card_id"] is None or hint["card_id"] in registry_ids
        if hint["card_id"] is not None:
            assert hint["card_id"] in card_ids, "小报价单只能指向本回合真能出的卡"
        assert hint["action_type"] == "offer"
        clause = clause_by_name[hint["clause"]]
        assert hint["from"] != hint["to"], "from == to 等于没改动"
        if clause["type"] == "numeric":
            low, high, step = (
                clause["range"]["min"], clause["range"]["max"], clause["range"]["step"] or 1,
            )
            for value in (hint["from"], hint["to"], hint["fallback"]["to"]):
                assert isinstance(value, (int, float)) and not isinstance(value, bool)
                assert low <= value <= high
                assert abs((value - low) % step) < 1e-9
        else:
            for value in (hint["from"], hint["to"], hint["fallback"]["to"]):
                assert value in clause["options"]
        assert set(hint["cost"]) == {"ap", "concession"}
        assert hint["cost"]["ap"] == 1
        assert clause["name"] in hint["cost"]["concession"]
        assert set(hint["fallback"]) >= {"clause", "to"}
        assert hint["fallback"]["clause"] == clause["name"]
        assert hint["expected"] and "自动提交" in hint["expected"]
        assert hint["why"] == item["text"]


def test_apply_hint_passes_check_move():
    """每条小报价单原样提交，/check_move 必须判 ok —— 否则「定位报价板」就是死路。"""
    state = create("cn")
    state = act(state)
    moves = next_moves(state)
    assert moves

    checked = 0
    for item in moves:
        hint = json.loads(item["apply_hint"])
        body = {
            "client_action_id": f"phase5-check-{item['id']}",
            "base_version": state["version"],
            "action_type": hint["action_type"],
            "card_id": hint["card_id"],
            "offer_patch": {hint["clause"]: {"option": hint["to"], "note": ""}},
            "conditions": [],
            "expected_effect": "",
            "public_message": item["text"],
            "target_party_id": None,
        }
        response = client.post(f"/session/{state['session_id']}/check_move", json=body)
        assert response.status_code == 200, response.text
        verdict = response.json()
        assert verdict["ok"] is True, (
            item["id"], json.dumps(hint, ensure_ascii=False), verdict["errors"],
        )
        checked += 1
        # 顺便验证备选值也合法：换成 fallback.to 仍能过校验（可能因无改动被挡，
        # 只要不是 REDLINE_VIOLATION 就算备选值本身没踩线）。
        if hint["fallback"]["to"] != hint["from"]:
            alt = dict(body, offer_patch={hint["clause"]: {"option": hint["fallback"]["to"], "note": ""}})
            alt_verdict = client.post(f"/session/{state['session_id']}/check_move", json=alt).json()
            codes = {error["code"] for error in alt_verdict["errors"]}
            assert "REDLINE_VIOLATION" not in codes, (item["id"], codes)
            assert "ENUM_OPTION_INVALID" not in codes and "VALUE_OUT_OF_RANGE" not in codes
    assert checked == len(moves)


def test_apply_hint_never_crosses_own_redline():
    """本人硬红线是禁止取值时，教练不会建议那一条（也不读对方红线）。"""
    scenario = {
        "clauses": [
            {
                "name": "弃核范围与时限",
                "type": "enum",
                "options": [{"id": "O1"}, {"id": "O2"}, {"id": "O3"}, {"id": "O4"}, {"id": "O5"}],
                "initial": "O5",
                "redlines": {"cn": ["O1", "O2"], "us": ["O5"]},
            },
            {
                "name": "芯片算力门槛",
                "type": "numeric",
                "range": [0, 2000],
                "step": 100,
                "initial": 800,
                "positions": {"cn": {"redline": 1200, "redline_direction": "above_is_violation"}},
            },
        ]
    }
    bounds = api.coach_redline_bounds(scenario, "cn")
    assert bounds["弃核范围与时限"]["banned"] == ["O1", "O2"]
    assert bounds["芯片算力门槛"]["high"] == 1200.0
    # 只收本人红线：换成 us 视角读的是 us 的禁止取值。
    assert api.coach_redline_bounds(scenario, "us")["弃核范围与时限"]["banned"] == ["O5"]

    enum_clause = {
        "name": "弃核范围与时限",
        "type": "enum",
        "options": ["O2", "O1", "O3", "O4", "O5"],
        "initial": "O5",
        "option_labels": {"O1": "全面弃核", "O2": "冻结+分阶段"},
    }
    hint = json.loads(api.coach_apply_hint(enum_clause, None, None, None, "x" * 40, bounds["弃核范围与时限"]))
    assert hint["from"] == "O5" and hint["to"] in ("O4", "O3")
    assert hint["to"] not in ("O1", "O2")

    # 现价已经踩线时，先给一条拉回红线内的建议。
    burned = json.loads(api.coach_apply_hint(enum_clause, "O2", None, None, "x" * 40, bounds["弃核范围与时限"]))
    assert burned["from"] == "O2" and burned["to"] not in ("O1", "O2")

    numeric_clause = {
        "name": "芯片算力门槛",
        "type": "numeric",
        "range": {"min": 0, "max": 2000, "step": 100},
        "initial": 800,
        "unit": "TFLOPS",
    }
    numeric_hint = json.loads(
        api.coach_apply_hint(numeric_clause, 1200, 1800, None, "x" * 40, bounds["芯片算力门槛"])
    )
    assert numeric_hint["to"] <= 1200
    over = json.loads(
        api.coach_apply_hint(numeric_clause, 1600, 1800, None, "x" * 40, bounds["芯片算力门槛"])
    )
    assert over["to"] <= 1200, "越界现价应被拉回红线内"


def test_coach_advice_has_no_forbidden_words_and_no_opponent_private():
    state = create("cn")
    state = act(state)
    advice = state["coach_advice"]
    blob = json.dumps(advice, ensure_ascii=False)
    for word in api.FORBIDDEN_COACH_WORDS:
        assert word.lower() not in blob.replace(" ", "").lower()
    # 对方私牌字段不该出现在教练里。
    for key in ("batna", "private", "redlines", "priority", "net_gain"):
        assert key not in blob.lower()
    # 教练只给本人视角：切到其他席位拿不到内容，非本局席位直接拒。
    other = client.get(f"/session/{state['session_id']}/state?viewer=us")
    assert other.status_code == 200
    assert other.json()["coach_advice"] is None, "非本人视角不返回教练建议"
    invalid = client.get(f"/session/{state['session_id']}/state?viewer=fr")
    assert invalid.status_code == 400
    assert invalid.json()["error"] == "INVALID_VIEWER"


def test_bilateral_coach_also_gets_apply_hint():
    state = create("cn", "chip-2025")
    state = act(state)
    moves = next_moves(state)
    assert moves
    clause_by_name = {clause["name"]: clause for clause in state["clauses"]}
    for item in moves:
        hint = json.loads(item["apply_hint"])
        clause = clause_by_name[hint["clause"]]
        assert hint["from"] != hint["to"]
        if clause["type"] == "numeric":
            assert isinstance(hint["from"], int) and isinstance(hint["to"], int)
            low, high = clause["range"]["min"], clause["range"]["max"]
            assert low <= hint["to"] <= high
        else:
            assert hint["from"] in clause["options"] and hint["to"] in clause["options"]


def test_coach_hint_is_stable_for_same_version():
    state = create("cn")
    state = act(state)
    first = client.get(f"/session/{state['session_id']}/state")
    second = client.get(f"/session/{state['session_id']}/state")
    assert first.content == second.content
    hint_first = {item["id"]: item["apply_hint"] for item in first.json()["coach_advice"]["items"]}
    hint_second = {item["id"]: item["apply_hint"] for item in second.json()["coach_advice"]["items"]}
    assert hint_first == hint_second


def test_openapi_coach_item_apply_hint_is_optional_string():
    schema = api.app.openapi()["components"]["schemas"]["CoachItem"]
    assert "apply_hint" in schema["properties"]
    assert schema["properties"]["apply_hint"]["anyOf"] == [{"type": "string"}, {"type": "null"}]
    assert "apply_hint" not in schema.get("required", [])

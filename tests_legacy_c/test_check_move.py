"""12/09 三项接口补充回归：check_move / index_history / action 事件 card_payload。

全部走 api 层函数（不经 HTTP TestClient），在受限网络环境可稳定复现。
验收对应：
- checker 与 /action 同一批非法/合法样例判定一致；
- 调 checker 前后 GET /state 投影完全不变；
- index_history 每个 index 的 delta 之和 = 当前值 - 初始值；
- action 事件带 card_payload（报价/基础行动为 null）。
"""

import copy
import threading
import uuid
from types import SimpleNamespace

import api
from load_scenario import make_scenario

VALID_OFFER = {
    "action_type": "offer",
    "offer_patch": {
        "全球算力资源分配": {
            "option": "以既有联盟实践为蓝本设立高风险 AI 出口管制的可核查机制",
            "note": "以对称、可核查的安排回应各方关切。",
        }
    },
    "conditions": ["核查标准对所有参与方对称适用。"],
    "expected_effect": "推动各方形成可讨论的交换条件。",
    "public_message": "我方愿在全球算力资源分配议题上提出建设性方案。",
}

STATEMENT = {
    "action_type": "statement",
    "card_id": "public_commitment",
    "card_payload": {"text": "我方承诺继续在联合国框架下磋商。"},
    "offer_patch": {},
    "conditions": [],
    "expected_effect": "",
    "public_message": "我方主张在联合国框架下继续磋商，反对任何单边安排。",
}


def make_rec():
    sid = str(uuid.uuid4())
    scenario = make_scenario()
    engine = api.RulesEngine(scenario, sid)
    rec = api.SessionRecord(
        session_id=sid,
        scenario_id=scenario.get("scenario_id", "check-scn"),
        my_actor="cn",
        opponent_actor="us",
        mode="offline",
        system_prompt="",
        initial_indexes=copy.deepcopy(engine.state.indices.get("cn") or {}),
        model_options=SimpleNamespace(no_json_mode=False, temperature=0.7),
        mutation_lock=threading.Lock(),
        state_lock=threading.Lock(),
        engine=engine,
        runtime=api.RuntimeMetadata(messages=(), offline_cursor=0, action_seq=0),
        case_id=scenario.get("scenario_id", "check-scn"),
        actors=["cn", "us"],
        viewer="cn",
        seats=[],
        ai_mode="offline",
    )
    api.SESSIONS[sid] = rec
    return rec


def action_verdict(rec, payload):
    """等价 /action 的静态判定：adapt（schema+模型契约）+ 引擎提交（卡+条款）。"""
    try:
        flat, _warns = api.adapt_client_action(payload, rec, api.make_action_id(987654))
        candidate = api.restore_engine(rec.engine)
        candidate.state.action_points = 2 * api.scenario_budget(candidate.scenario)
        api.submit_engine_action(candidate, flat)
        return True, None
    except api.ApiError as exc:
        engine_code = ""
        if isinstance(exc.extra, dict):
            engine_code = str(exc.extra.get("engine_error") or "")
        return False, engine_code or exc.error


def error_codes(result):
    return {item["code"] for item in result["errors"]}


def test_valid_statement_passes():
    rec = make_rec()
    result = api.check_move(rec, STATEMENT)
    assert result["ok"] is True
    assert result["errors"] == []
    assert result["normalized"]["actor"] == "cn"
    assert result["cost"]["action_points"] == 1
    assert set(result["cost"]) == {"action_points", "cooldown_rounds", "next_available_round", "uses_left"}
    assert result["risk"]["level"] == "none"
    assert isinstance(result["warnings"], list)


def test_state_projection_unchanged_by_check():
    rec = make_rec()
    before = api.project_state(rec)
    api.check_move(rec, STATEMENT)
    api.check_move(rec, VALID_OFFER)
    api.check_move(rec, {"action_type": "offer", "offer_patch": {"全球算力资源分配": {"option": "不存在", "note": ""}}})
    after = api.project_state(rec)
    assert before == after


def test_consistent_on_valid_offer():
    rec = make_rec()
    result = api.check_move(rec, VALID_OFFER)
    ok, _code = action_verdict(rec, VALID_OFFER)
    assert result["ok"] == ok == True


def test_consistent_on_invalid_option():
    bad = copy.deepcopy(VALID_OFFER)
    bad["offer_patch"]["全球算力资源分配"]["option"] = "不存在的选项"
    rec = make_rec()
    result = api.check_move(rec, bad)
    ok, code = action_verdict(rec, bad)
    assert result["ok"] is False
    assert ok is False
    assert "UNKNOWN_OPTION" in error_codes(result)
    # checker 是全量返回，错误集合应包含 /action 的首错
    assert code in error_codes(result)


def test_consistent_on_missing_public_message():
    bad = copy.deepcopy(STATEMENT)
    bad.pop("public_message")
    rec = make_rec()
    result = api.check_move(rec, bad)
    ok, _code = action_verdict(rec, bad)
    assert result["ok"] is False
    assert ok is False
    assert result["errors"]  # 全量列表非空


def test_invalid_actor():
    rec = make_rec()
    payload = dict(STATEMENT, actor="us")
    result = api.check_move(rec, payload)
    assert result["ok"] is False
    assert error_codes(result) == {"INVALID_ACTOR"}


def test_index_history_delta_sum():
    rec = make_rec()
    state = rec.engine.state
    initial = copy.deepcopy(state.indices["cn"])
    state.apply_index_changes([("cn", "image", 5), ("cn", "trust", -2)], "t1", "s1")
    state.apply_index_changes([("cn", "image", 3), ("us", "image", -4)], "t2", "s2")
    projected = api.project_state(rec)
    history = projected["index_history"]
    # 只给自己的 party
    assert all(row["party"] == "cn" for row in history)
    for index in ("interest", "image", "trust"):
        delta_sum = sum(row["delta"] for row in history if row["index"] == index)
        assert delta_sum == state.indices["cn"][index] - initial[index], index


def test_action_event_has_card_payload():
    rec = make_rec()
    action = dict(STATEMENT)
    action.update({"action_id": "chk-a1", "actor": "cn", "card_id": "public_commitment"})
    ok, _code, _msg, _events = rec.engine.submit_action(action)
    assert ok
    last = [e for e in rec.engine.state.public_events if e.get("type") == "action"][-1]
    assert last["card_payload"] == {"text": "我方承诺继续在联合国框架下磋商。"}

    offer = dict(VALID_OFFER)
    offer.update({"action_id": "chk-a2", "actor": "cn", "card_id": None})
    ok2, _c2, _m2, _e2 = rec.engine.submit_action(offer)
    assert ok2
    last2 = [e for e in rec.engine.state.public_events if e.get("type") == "action"][-1]
    assert last2["card_payload"] is None
"""阶段二回归：六方逐席调度、多边投影、存档/fork、投票签署、定向发言。

覆盖《多边引擎与定向发言改造_1210.md》阶段二的验收口径：
- 六方每个固定席位都实际进入行动账本；
- 每方每轮最多一手，非本人回合不可提交；
- 六方存档/恢复/fork 不丢席位；
- /vote /sign /check_move /index_history /target_party_id 可用；
- 多边事件 effects 按 party_id 只影响目标方；
- 成对信任按 viewer 投影本人一行一列精确值及全场等级，存档 / fork 保留；
- 双边仍保持 39 键投影（12/11 起含成对信任 4 键 + 逐条款双时间轴 3 键，
  12/12 阶段十再补暗线场下关系图 1 键）。
"""

import copy
import os

import pytest
from fastapi.testclient import TestClient

import api
import clause_flow
import neg_events
import offline_opponent

SIX = ["cn", "us", "kp", "kr", "jp", "ru"]
BRIDGE_PATCH = {
    "弃核范围与时限": {"option": "O1", "note": "共同目标"},
    "安全保障形式": {"option": "O1", "note": "书面保证"},
    "能源与经济援助": {"option": 50, "note": "分阶段"},
    "核查与履约": {"option": "O1", "note": "IAEA"},
    "退出与重返": {"option": "O2", "note": "暂停"},
}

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


def create(player="kp", ai_mode="offline"):
    response = client.post("/session", json={
        "case_id": "sixparty-2005",
        "player_seat": player,
        "mode": "join",
        "ai_mode": ai_mode,
    })
    assert response.status_code == 200, response.text
    return response.json()


def state_of(sid, viewer="kp"):
    response = client.get(f"/session/{sid}/state?viewer={viewer}")
    assert response.status_code == 200, response.text
    return response.json()


def auto_step(sid):
    response = client.post(f"/session/{sid}/auto_step")
    assert response.status_code == 200, response.text
    return response.json()


def player_action(sid, payload):
    return client.post(f"/session/{sid}/action", json=payload)


def offer_payload(version, client_id="p-1", target="us"):
    return {
        "client_action_id": client_id,
        "base_version": version,
        "action_type": "offer",
        "target_party_id": target,
        "offer_patch": copy.deepcopy(BRIDGE_PATCH),
        "conditions": [],
        "expected_effect": "推进共同文本",
        "public_message": "我方提出分阶段交换方案，请各方对表。",
        "card_id": None,
    }


def test_sixparty_projection_has_multiparty_fields_and_fixed_order():
    state = create()
    assert set(state) == set(api.PUBLIC_STATE_KEYS) | set(api.MULTIPARTY_STATE_KEYS)
    assert state["actors"] == SIX
    assert state["turn"]["order"] == SIX
    assert state["turn"]["current"] == "cn"
    assert state["turn"]["acted"] == []
    assert state["turn"]["is_my_turn"] is False
    assert set(state["offers"]) == set(SIX)
    assert all(item["version"] == 0 for item in state["offers"].values())
    assert state["vote_tally"]["total"] == 6
    assert state["index_history"] == []
    assert [seat["party_id"] for seat in state["seats"]] == SIX
    assert state["seats"][0]["is_current"] is True
    assert state["seats"][2]["ai_status"] == "human"
    assert state["action_points"] == 1
    assert state["action_points_left"] == 1


def test_viewer_switch_crops_redlines_and_turn_state():
    state = create(player="kp")
    sid = state["session_id"]
    us_view = state_of(sid, viewer="us")
    assert us_view["viewer"] == "us"
    assert us_view["turn"]["is_my_turn"] is False
    assert us_view["turn"]["waiting_for"] == "cn"
    roles = {party["actor"]: party["role"] for party in us_view["scenario"]["parties"]}
    assert roles["us"] == "我方"
    assert roles["kp"] == "对方"
    assert us_view["scenario"]["redlines"] != state["scenario"]["redlines"]
    invalid = client.get(f"/session/{sid}/state?viewer=fr")
    assert invalid.status_code == 400
    assert invalid.json()["error"] == "INVALID_VIEWER"


def test_pairwise_trust_direction_and_level_visibility():
    state = create(player="kp")
    rec = api.SESSIONS[state["session_id"]]
    assert state["relationships"] == rec.relationships["kp"]
    assert state["relationships_incoming"] == {
        actor: rec.relationships[actor]["kp"] for actor in SIX if actor != "kp"
    }
    assert set(state["relationship_levels"]) == set(SIX)
    assert state["relationship_deltas"] == {"outgoing": {}, "incoming": {}}

    rec.relationships["us"]["kp"] = 17
    rec.relationships["kp"]["us"] = 72
    rec.relationships["us"]["cn"] = 34
    rec.relationships["cn"]["us"] = 65

    us_view = state_of(state["session_id"], viewer="us")
    assert us_view["relationships"]["kp"] == 17
    assert us_view["relationships_incoming"]["kp"] == 72
    kp_view = state_of(state["session_id"], viewer="kp")
    assert kp_view["relationships"]["us"] == 72
    assert kp_view["relationships_incoming"]["us"] == 17
    assert kp_view["relationship_levels"]["kp"]["us"] == "warm"
    assert kp_view["relationship_levels"]["us"]["kp"] == "cold"
    assert kp_view["relationship_levels"]["us"]["cn"] == "cold"
    assert kp_view["relationship_levels"]["cn"]["us"] == "warm"
    assert kp_view["relationship_levels"]["us"]["us"] is None
    assert set(kp_view["relationships"]) == set(SIX) - {"kp"}
    assert set(kp_view["relationships_incoming"]) == set(SIX) - {"kp"}


def test_pairwise_trust_level_boundaries():
    assert [api.relationship_level(value) for value in (0, 34, 35, 64, 65, 100)] == [
        "cold", "cold", "neutral", "neutral", "warm", "warm"
    ]


def test_pairwise_trust_changes_are_signed_clamped_and_viewer_scoped():
    state = create(player="kp")
    rec = api.SESSIONS[state["session_id"]]
    initial = rec.relationships["kp"]["us"]
    assert api.change_relationship(rec, "kp", "us", 20)["after"] == initial + 20
    assert api.change_relationship(rec, "kp", "us", -200)["delta"] == -(initial + 20)
    assert rec.relationships["kp"]["us"] == 0
    assert api.change_relationship(rec, "kp", "us", 200)["after"] == 100
    api.change_relationship(rec, "kp", "jp", -10)

    current = state_of(state["session_id"], viewer="kp")
    assert current["relationships"]["us"] == 100
    assert current["relationship_deltas"]["outgoing"] == {"us": 100, "jp": -10}
    jp_view = state_of(state["session_id"], viewer="jp")
    assert jp_view["relationship_deltas"]["incoming"]["kp"] == -10
    us_view = state_of(state["session_id"], viewer="us")
    assert us_view["relationship_deltas"]["incoming"]["kp"] == 100
    assert "us" not in current["relationship_deltas"]["incoming"]
    cn_view = state_of(state["session_id"], viewer="cn")
    assert cn_view["relationship_deltas"] == {"outgoing": {}, "incoming": {}}


def test_pairwise_trust_initial_overrides_and_validation():
    relationships = api.initial_relationships(
        ["cn", "us", "kp"], {"cn": {"us": 72}, "kp": {"cn": 34}}
    )
    assert relationships["cn"] == {"us": 72, "kp": 50}
    assert relationships["us"] == {"cn": 50, "kp": 50}
    assert relationships["kp"] == {"cn": 34, "us": 50}
    with pytest.raises(ValueError):
        api.initial_relationships(SIX, {"cn": {"cn": 50}})
    with pytest.raises(ValueError):
        api.initial_relationships(SIX, {"cn": {"us": 101}})


def test_bilateral_projection_stays_at_35_keys():
    response = client.post("/session", json={
        "case_id": "chip-2025", "player_seat": "cn",
        "mode": "join", "ai_mode": "offline",
    })
    assert response.status_code == 200, response.text
    state = response.json()
    assert set(state) == set(api.PUBLIC_STATE_KEYS)
    assert not (set(api.MULTIPARTY_STATE_KEYS) & set(state))
    assert state["seats"][0].keys() == {"party_id", "label", "player_selectable"}


def test_player_cannot_submit_out_of_turn():
    state = create()
    sid = state["session_id"]
    bad = offer_payload(state["version"])
    response = player_action(sid, bad)
    assert response.status_code == 409
    body = response.json()
    assert body["error"] == "ROUND_LOCKED"
    assert body["current_state"]["turn"]["current"] == "cn"
    # cn / us 两个 AI 席位依次行动后，才轮到 kp。
    auto_step(sid)
    auto_step(sid)
    assert state_of(sid)["turn"]["current"] == "kp"


def test_sixparty_offline_full_game_reaches_terminal_and_ledger_has_all_seats():
    state = create()
    sid = state["session_id"]
    actions = 0
    while actions < 80:
        current = state_of(sid)["turn"]["current"]
        if current is None:
            break
        if current == "kp":
            current_state = state_of(sid)
            if not any(h["actor"] == "kp" for h in current_state["action_history"]):
                response = player_action(sid, offer_payload(current_state["version"]))
            else:
                response = player_action(sid, {
                    "client_action_id": f"p-{actions}",
                    "base_version": current_state["version"],
                    "action_type": "statement",
                    "target_party_id": "us",
                    "offer_patch": {},
                    "conditions": [],
                    "expected_effect": "继续磋商",
                    "public_message": "我方注意到美方的表态，愿继续对表。",
                    "card_id": "public_pledge",
                    "card_payload": {"text": "愿继续对表。"},
                })
        else:
            response = client.post(f"/session/{sid}/auto_step")
        assert response.status_code == 200, response.text
        actions += 1
        final = response.json()
        if final["status"] == "ended":
            break
    final = state_of(sid)
    assert final["status"] == "ended", final
    # 案例结局表映射：六方全签 + 覆盖全部条款 → E03 完整共同声明。
    assert final["ending_id"] == "E03", final["ending_id"]
    assert {item["actor"] for item in final["action_history"]} == set(SIX)
    # 每方每轮最多一手
    per_round: dict[tuple[int, str], int] = {}
    for item in final["action_history"]:
        key = (item["round"], item["actor"])
        per_round[key] = per_round.get(key, 0) + 1
    assert all(count == 1 for count in per_round.values()), per_round
    debrief = client.post(f"/session/{sid}/debrief")
    assert debrief.status_code == 200, debrief.text
    assert debrief.json()["debrief"]["status"] == "ended"
    rec = api.SESSIONS[sid]
    rec.relationships["kp"]["us"] = 72
    rec.relationships["us"]["kp"] = 17
    debrief = client.post(f"/session/{sid}/debrief")
    matrix = debrief.json()["debrief"]["relationships"]
    assert set(matrix) == set(SIX)
    assert matrix["kp"]["us"] == 72
    assert matrix["us"]["kp"] == 17
    assert all(observer not in row for observer, row in matrix.items())


def test_multiparty_persist_and_fork_keep_all_seats():
    state = create()
    sid = state["session_id"]
    auto_step(sid)
    auto_step(sid)
    current = state_of(sid)
    rec = api.SESSIONS[sid]
    target = rec.relationships["kp"]["us"] + 18
    api.change_relationship(rec, "kp", "us", 18)
    api.persist_session(
        rec, rec.engine, rec.runtime, rec.idempotency_ledger, "paused", None, None
    )
    version = current["version"]
    fork = client.post(f"/session/{sid}/fork", json={"at_version": version})
    assert fork.status_code == 200, fork.text
    child = fork.json()
    assert child["actors"] == SIX
    assert set(child["offers"]) == set(SIX)
    assert child["turn"]["order"] == SIX
    assert child["relationships"] == rec.relationships["kp"]
    assert child["relationships"]["us"] == target
    assert child["relationships_incoming"]["us"] == rec.relationships["us"]["kp"]
    assert child["relationship_levels"]["kp"]["us"] == api.relationship_level(target)
    assert child["relationship_deltas"]["outgoing"]["us"] == 18
    assert set(child) == set(api.PUBLIC_STATE_KEYS) | set(api.MULTIPARTY_STATE_KEYS)

    api.SESSIONS.clear()
    restored = client.get(f"/session/{child['session_id']}/state?viewer=kp")
    assert restored.status_code == 200, restored.text
    assert restored.json()["actors"] == SIX
    assert restored.json()["turn"]["order"] == SIX
    assert restored.json()["relationships"]["us"] == target
    assert restored.json()["relationship_deltas"]["outgoing"]["us"] == 18
    us_view = state_of(child["session_id"], viewer="us")
    assert set(us_view["relationships"]) == set(SIX) - {"us"}
    assert us_view["relationships_incoming"]["kp"] == target


def cast_vote(sid, party, vote, client_id=None, ballot_id=None):
    body = {"party_id": party, "vote": vote, "client_action_id": client_id}
    if ballot_id is not None:
        body["ballot_id"] = ballot_id
    return client.post(f"/session/{sid}/vote?viewer={party}", json=body)


@pytest.fixture
def scripted_ai_offers(monkeypatch):
    """把 AI 席位固定成「每轮对当前条款报桥接值」，让第 1 轮就能收敛冻结。

    12/12 起条款要在冻结后才表决；直接调真实离线策略会让「走到表决」这一步
    的轮次随策略漂移，投票用例只需要一张确定的表决票。事件卡会随机改指数，
    一并在本夹具里关掉，否则表决断言会随抽卡漂移。
    """
    monkeypatch.setenv("NEG_EVENT_PROB", "0")

    def run(rec, engine, runtime, actor, action_id, **_kwargs):
        names = clause_flow.clause_names(engine.scenario)
        index = max(0, min(rec.current_clause_index, len(names) - 1))
        name = names[index]
        plan = offline_opponent.bridge_plan(
            engine.scenario, len(engine.scenario["clauses"])
        )
        flat = {
            "action_id": action_id,
            "actor": actor,
            "card_id": None,
            "action_type": "offer",
            "offer_patch": {name: {"option": plan[name]["option"], "note": "脚本报价"}},
            "conditions": [],
            "expected_effect": "按脚本对当前条款报价",
            "public_message": "我方就当前条款给出方案。",
        }
        api.submit_engine_action(engine, flat)
        return flat, [], False

    monkeypatch.setattr(api, "_run_ai_seat", run)


def drive_to_ballot(sid, player="kp"):
    """玩家也报桥接值 → 第 1 轮全员收敛 → 当前条款冻结开票。"""
    rec = api.SESSIONS[sid]
    name = clause_flow.clause_names(rec.engine.scenario)[0]
    bridge = offline_opponent.bridge_plan(
        rec.engine.scenario, len(rec.engine.scenario["clauses"])
    )[name]["option"]
    state = state_of(sid, viewer=player)
    for _ in range(len(SIX) + 1):
        if state["clause"]["clause_phase"] != "negotiating":
            break
        if state["turn"]["current"] == player:
            response = client.post(f"/session/{sid}/action", json={
                "client_action_id": "w4-ballot-offer",
                "base_version": state["version"],
                "action_type": "offer",
                "offer_patch": {name: {"option": bridge, "note": "对表"}},
                "conditions": [],
                "expected_effect": "推进共同文本",
                "public_message": "我方就当前条款给出方案。",
                "card_id": None,
            })
        else:
            response = client.post(f"/session/{sid}/auto_step")
        assert response.status_code == 200, response.text
        state = response.json()
    assert state["clause"]["clause_phase"] == "voting", state["clause"]
    return state


def test_vote_threshold_helper_matches_documented_caliber():
    assert api.vote_threshold(6, {"mode": "two_thirds"}) == 4
    assert api.vote_threshold(6, {"mode": "2/3"}) == 4
    assert api.vote_threshold(2, {"mode": "two_thirds"}) == 2
    assert api.vote_threshold(3, {"mode": "two_thirds"}) == 2
    assert api.vote_threshold(6, {"mode": "unanimity"}) == 6
    assert api.vote_threshold(6, {"mode": "consensus_minus_one"}) == 5
    assert api.vote_threshold(6, {"mode": "majority", "threshold": 0.5}) == 3
    # 六方案例必须走整数判定：majority + 0.6667 的浮点上取整会把 4 算成 5。
    assert api.vote_threshold(6, {"mode": "two_thirds", "threshold": 0.6667}) == 4


def test_case_vote_rule_is_two_thirds_and_four_of_six_passes(scripted_ai_offers):
    state = create()
    sid = state["session_id"]
    assert state["vote_rule"] == {"mode": "two_thirds", "threshold": 0.6667, "veto": []}
    assert state["vote_tally"]["threshold"] == 4
    frozen = drive_to_ballot(sid)
    ballot_id = frozen["clause"]["states"][0]["ballot_id"]

    last = None
    for party in SIX[:4]:
        last = cast_vote(sid, party, "yes", f"v4-{party}", ballot_id)
    for party in SIX[4:]:
        last = cast_vote(sid, party, "no", f"v4-{party}", ballot_id)
    assert last.status_code == 200, last.text
    body = last.json()
    # 12/12（W4）：4/6 通过的是**条款**，不是整份协议——不终局、不写签署。
    assert body["status"] == "active"
    assert body["ending_id"] is None
    clause = body["clause"]["states"][0]
    assert clause["status"] == "passed"
    assert clause["locked"] is True
    assert clause["vote_result"]["yes"] == 4
    assert clause["vote_result"]["threshold"] == 4
    assert clause["vote_result"]["passed"] is True
    assert clause["vote_result"]["unanimous"] is False
    assert body["signatures"] == {}

    response = client.post(f"/session/{sid}/vote?viewer=fr", json={"party_id": "fr", "vote": "yes"})
    assert response.status_code == 400
    assert response.json()["error"] == "INVALID_PARTY"


def test_vote_six_of_six_passes_the_clause_unanimously(scripted_ai_offers):
    state = create()
    sid = state["session_id"]
    frozen = drive_to_ballot(sid)
    ballot_id = frozen["clause"]["states"][0]["ballot_id"]
    last = None
    for party in SIX:
        last = cast_vote(sid, party, "yes", f"full-{party}", ballot_id)
    assert last.status_code == 200, last.text
    body = last.json()
    clause = body["clause"]["states"][0]
    assert clause["vote_result"]["yes"] == 6
    assert clause["vote_result"]["unanimous"] is True
    assert clause["status"] == "passed"
    # 一致通过 ≠ 整份协议签署：结局映射归 W5 的签署门。
    assert body["status"] == "active"
    assert body["signatures"] == {}
    assert body["ending_id"] is None


def test_vote_below_threshold_fails_the_clause_and_moves_on(scripted_ai_offers):
    state = create()
    sid = state["session_id"]
    frozen = drive_to_ballot(sid)
    ballot_id = frozen["clause"]["states"][0]["ballot_id"]
    last = None
    for index, party in enumerate(SIX):
        last = cast_vote(sid, party, "yes" if index < 3 else "no", ballot_id=ballot_id)
    assert last.status_code == 200, last.text
    body = last.json()
    # 3/6 未通过：条款锁定为 not_passed，整局继续，不写 vote_failed、不 DEADLOCK。
    clause = body["clause"]["states"][0]
    assert body["status"] == "active"
    assert clause["status"] == "not_passed"
    assert clause["vote_result"]["passed"] is False
    assert clause["vote_result"]["threshold"] == 4
    assert clause["final_value"] == frozen["clause"]["states"][0]["baseline_value"]
    assert "vote_failed" not in api.SESSIONS[sid].flags
    assert body["clause"]["current_clause_index"] == 1


def test_vote_unanimity_rule_requires_all_yes(scripted_ai_offers):
    state = create()
    sid = state["session_id"]
    api.SESSIONS[sid].vote_rule = {"mode": "unanimity", "threshold": 1.0, "veto": []}
    frozen = drive_to_ballot(sid)
    ballot_id = frozen["clause"]["states"][0]["ballot_id"]
    last = None
    for index, party in enumerate(SIX):
        last = cast_vote(sid, party, "yes" if index < 5 else "no", ballot_id=ballot_id)
    assert last.status_code == 200, last.text
    body = last.json()
    clause = body["clause"]["states"][0]
    assert body["status"] == "active"
    assert clause["vote_result"]["threshold"] == 6
    assert clause["vote_result"]["passed"] is False
    assert clause["status"] == "not_passed"
    assert "vote_failed" not in api.SESSIONS[sid].flags


def test_sign_is_idempotent_and_version_checked():
    state = create()
    sid = state["session_id"]
    first = client.post(f"/session/{sid}/sign", json={"party_id": "kp", "version": 0})
    assert first.status_code == 200, first.text
    assert first.json()["signatures"]["kp"] == 0
    again = client.post(f"/session/{sid}/sign", json={"party_id": "kp", "version": 0})
    assert again.status_code == 200, again.text
    assert again.json()["signatures"]["kp"] == 0
    conflict = client.post(f"/session/{sid}/sign", json={"party_id": "kp", "version": 99})
    assert conflict.status_code == 409
    assert conflict.json()["error"] == "VERSION_CONFLICT"


def test_target_party_id_round_trip_and_validation():
    def base_payload(target="us"):
        return {
            "client_action_id": "t-1",
            "base_version": 0,
            "action_type": "statement",
            "target_party_id": target,
            "offer_patch": {},
            "conditions": [],
            "expected_effect": "定向回应",
            "public_message": "美方若明确核查期限，我方愿讨论分阶段安排。",
            "card_id": "public_pledge",
            "card_payload": {"text": "愿讨论分阶段安排。"},
        }

    invalid_state = create(player="cn")
    response = player_action(invalid_state["session_id"], base_payload("fr"))
    assert response.status_code == 400
    assert response.json()["error"] == "INVALID_ACTION"

    self_state = create(player="cn")
    response = player_action(self_state["session_id"], base_payload("cn"))
    assert response.status_code == 400
    assert response.json()["error"] == "INVALID_ACTION"

    # 阶段六：不存在席位（zz）也必须拒绝（其他案例的 fr 见上），不能静默改全场。
    missing_state = create(player="cn")
    response = player_action(missing_state["session_id"], base_payload("zz"))
    assert response.status_code == 400
    assert response.json()["error"] == "INVALID_ACTION"

    targeted_state = create(player="cn")
    response = player_action(targeted_state["session_id"], base_payload("us"))
    assert response.status_code == 200, response.text
    history = response.json()["action_history"]
    assert history[-1]["target_party_id"] == "us"

    all_state = create(player="cn")
    payload = base_payload()
    payload.pop("target_party_id")
    response = player_action(all_state["session_id"], payload)
    assert response.status_code == 200, response.text
    assert response.json()["action_history"][-1]["target_party_id"] is None

    # 旧历史不被后续行动改写。
    sid = targeted_state["session_id"]
    auto_step(sid)  # us 的回合
    later = state_of(sid)["action_history"]
    assert later[0]["target_party_id"] == "us"


def test_auto_mode_can_run_all_six_seats_to_terminal(monkeypatch):
    """纯自动局无人工干预跑到终局（12/12 W5 起恢复，原临时 xfail 已删除）。

    条款流程里有两段「没有回合可推」：冻结后的表决、以及全部条款结算后的
    签署门。`/auto_step` 在这两段替 AI 席位投票 / 表态，所以整局能自己走完：
    六席各行动 → 条款逐条冻结+表决 → 最终确认 → 全员签署 → 终局。

    事件卡会随机改指数、进而让离线策略的报价与轮次漂移，而这条用例要断言
    「整局一定跑得完」，所以本用例内关掉抽卡（与 test_clause_mode 同一口径）。
    """
    monkeypatch.setenv("NEG_EVENT_PROB", "0")
    response = client.post("/session", json={
        "case_id": "sixparty-2005",
        "player_seat": "cn",
        "mode": "auto",
        "ai_mode": "offline",
    })
    assert response.status_code == 200, response.text
    sid = response.json()["session_id"]
    assert api.SESSIONS[sid].play_mode == "auto"
    # 逐条款局的最坏路径是「每条款都谈满 5 轮」：5 条 × 5 轮 × 6 席 = 150 手，
    # 再加 5 次表决与 1 次签署推进，共 156 步。留足余量而不是脚踩门槛。
    for _ in range(220):
        step = client.post(f"/session/{sid}/auto_step")
        assert step.status_code == 200, step.text
        if step.json()["status"] == "ended":
            break
    final = state_of(sid, viewer="cn")
    assert final["status"] == "ended"
    # 六方案例有历史复刻（history_replay），自动推演按历史时间线回放，
    # 公开行动账本可以为空；有行动账本时必须覆盖全部席位。
    if final["action_history"]:
        assert {item["actor"] for item in final["action_history"]} == set(SIX)
    # 终局来自签署门：全部条款已锁定、六席全部表态、结局按条款组合求值。
    assert final["clause"]["clause_phase"] == "terminal"
    assert all(clause["locked"] for clause in final["clause"]["states"])
    assert final["clause"]["summary"]["complete"] is True
    assert final["clause"]["signing"]["complete"] is True
    assert final["ending_id"] is not None


def test_index_history_is_viewer_only_and_sums_to_current():
    state = create()
    sid = state["session_id"]
    rec = api.SESSIONS[sid]
    before = state_of(sid)["indices"]["kp"]["trust"]
    rec.engine.state.apply_index_changes(
        [("kp", "trust", 2), ("cn", "trust", 1)], reason="测试事件", source="test"
    )
    body = state_of(sid)
    rows = body["index_history"]
    assert rows and all(row["party"] == "kp" for row in rows)
    assert sum(row["delta"] for row in rows if row["index"] == "trust") == 2
    assert body["indices"]["kp"]["trust"] == before + 2


def test_check_move_rejects_invalid_target_and_accepts_valid():
    state = create(player="cn")
    sid = state["session_id"]
    payload = {
        "base_version": state["version"],
        "action_type": "statement",
        "target_party_id": "fr",
        "offer_patch": {},
        "conditions": [],
        "expected_effect": "校验",
        "public_message": "这是一条用于校验的公开声明。",
        "card_id": "public_pledge",
        "card_payload": {"text": "用于校验。"},
    }
    invalid = client.post(f"/session/{sid}/check_move", json=payload)
    assert invalid.status_code == 200
    assert invalid.json()["ok"] is False
    payload["target_party_id"] = "cn"
    self_target = client.post(f"/session/{sid}/check_move", json=payload)
    assert self_target.json()["ok"] is False
    payload["target_party_id"] = "us"
    valid = client.post(f"/session/{sid}/check_move", json=payload)
    assert valid.status_code == 200
    assert valid.json()["ok"] is True


def test_multiparty_event_effects_only_hit_listed_parties():
    card = {
        "effects": {
            "cn": {"interest_delta": -5, "trust_delta": -2},
            "kp": {"image_delta": 3},
        }
    }
    changes = neg_events.resolve_effects(card, SIX, "cn", "us")
    assert {party for party, _index, _delta in changes} == {"cn", "kp"}
    with pytest.raises(neg_events.EffectConfigError):
        neg_events.resolve_effects(
            {"effects": {"player": {"interest_delta": 1}}}, SIX, "cn", "us"
        )


def test_online_failure_degrades_only_the_failing_seat(monkeypatch):
    state = create(player="kp", ai_mode="online")
    sid = state["session_id"]
    rec = api.SESSIONS[sid]
    assert rec.mode == "online"

    def boom(*args, **kwargs):
        raise api.ModelUnavailable()

    monkeypatch.setattr(api, "_submit_ai_online", boom)
    response = client.post(f"/session/{sid}/auto_step")
    assert response.status_code == 200, response.text
    body = response.json()
    assert rec.degraded_actors == ["cn"]
    seats = {seat["party_id"]: seat for seat in body["seats"]}
    assert seats["cn"]["ai_status"] == "offline"
    assert seats["us"]["ai_status"] == "online"
    assert body["turn"]["current"] == "us"
    assert body["action_history"][-1]["actor"] == "cn"

    api.SESSIONS.clear()
    restored = state_of(sid, viewer="kp")
    restored_seats = {seat["party_id"]: seat for seat in restored["seats"]}
    assert restored_seats["cn"]["ai_status"] == "offline"
    assert api.SESSIONS[sid].degraded_actors == ["cn"]
    assert api.SESSIONS[sid].play_mode == "join"

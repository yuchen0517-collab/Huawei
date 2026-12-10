"""阶段六联合验收：把 §5 验收清单里「跨阶段 / 组合」的条目锁成可重复回归。

对照《多边引擎与定向发言改造_1210.md》§4 阶段六与 §5 验收清单，本文件只补
「组合口径」——单个能力已由阶段二～五的用例覆盖（见各条注释），这里验证它们
装在同一局里仍然成立：

1. 六方离线完整局：六席全部入账、按 `actors` 固定顺序、每方每轮最多一手、终局 E03；
2. 定向发言不插队：点名最后一方后，下一手仍是 `actors` 顺序里的下一席；
   被点名方在提示词里能识别「这是对我方发言」，且定向不额外触发回应；
3. 三种表决结果：4/6 联合协议、6/6 完整协议、少于 4 票退回谈判；
   投票与签署是两条独立路径，单方投票不会自动记签；
4. 三种打法给出三个不同 `ending_id`：离线整局 E03 / 6/6 FULL_AGREEMENT /
   4/6 COALITION_AGREEMENT；
5. 定向公开发言只进公开行动账本，不会出现在 `side_talks` 暗线；
   暗线只对参与方可见，公开账本也不会冒出暗线文本；
6. 多边事件 `effects` 按 `party_id` 同时结算多方，未列出的席位不受影响。

在线单席降级（`test_multiparty_engine.py::test_online_failure_degrades_only_the_failing_seat`）、
私牌隔离（`test_isolation.py`）、教练泄露（`test_phase5_ui_contract.py`）、
存档 / fork（`test_multiparty_engine.py`、`test_fork.py`）沿用既有证据，不在本文件重复。
"""

import copy

import pytest
from fastapi.testclient import TestClient

import api
import neg_events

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


def create(player="kp", mode="join"):
    response = client.post("/session", json={
        "case_id": "sixparty-2005",
        "player_seat": player,
        "mode": mode,
        "ai_mode": "offline",
    })
    assert response.status_code == 200, response.text
    return response.json()


def state_of(sid, viewer="kp"):
    response = client.get(f"/session/{sid}/state?viewer={viewer}")
    assert response.status_code == 200, response.text
    return response.json()


def action(sid, body):
    return client.post(f"/session/{sid}/action", json=body)


def cast_vote(sid, party, value):
    response = client.post(
        f"/session/{sid}/vote?viewer={party}",
        json={"party_id": party, "vote": value},
    )
    assert response.status_code == 200, response.text
    return response.json()


def run_offline_full_game(player="kp"):
    """离线跑完一局六方：玩家席位按现有离线策略出牌，其余席 `/auto_step`。

    返回终局 `/state`；过程里任何一步失败都直接失败，不掩盖。
    """
    state = create(player=player)
    sid = state["session_id"]
    for step in range(80):
        current = state_of(sid, viewer=player)
        actor = current["turn"]["current"]
        if actor is None:
            break
        if actor == player:
            if not any(item["actor"] == player for item in current["action_history"]):
                response = action(sid, {
                    "client_action_id": "p6-offer",
                    "base_version": current["version"],
                    "action_type": "offer",
                    "target_party_id": "us",
                    "offer_patch": copy.deepcopy(BRIDGE_PATCH),
                    "conditions": [],
                    "expected_effect": "推进共同文本",
                    "public_message": "我方提出分阶段交换方案，请各方对表。",
                    "card_id": None,
                })
            else:
                response = action(sid, {
                    "client_action_id": f"p6-{step}",
                    "base_version": current["version"],
                    "action_type": "statement",
                    "target_party_id": "us",
                    "offer_patch": {},
                    "conditions": [],
                    "expected_effect": "继续磋商",
                    "public_message": "我方注意到美方的表态，愿继续对表。",
                    "card_id": "public_commitment",
                    "card_payload": {"text": "愿继续对表。"},
                })
        else:
            response = client.post(f"/session/{sid}/auto_step")
        assert response.status_code == 200, f"step={step} {response.text}"
        if response.json()["status"] == "ended":
            break
    final = state_of(sid, viewer=player)
    assert final["status"] == "ended", final
    return final


def test_offline_full_game_keeps_fixed_order_for_every_seat():
    final = run_offline_full_game(player="kp")

    # 覆盖清单「六方每个固定席位都实际出现在行动账本中」「按固定顺序、每方每轮最多一手」
    assert {item["actor"] for item in final["action_history"]} == set(SIX)
    assert final["ending_id"] == "E03"

    rounds: dict[int, list[str]] = {}
    for item in final["action_history"]:
        rounds.setdefault(int(item["round"]), []).append(item["actor"])
    for round_no, sequence in rounds.items():
        assert len(sequence) == len(set(sequence)), (round_no, sequence)
        assert sequence == [actor for actor in SIX if actor in sequence], (round_no, sequence)
    # 至少完整走完一轮六个席位，证明不是只有 cn/us 在动。
    assert any(len(sequence) == len(SIX) for sequence in rounds.values()), rounds


def test_targeted_speech_keeps_turn_order_and_triggers_no_extra_reply():
    state = create(player="cn")
    sid = state["session_id"]
    response = action(sid, {
        "client_action_id": "p6-target-last",
        "base_version": state["version"],
        "action_type": "statement",
        "target_party_id": "ru",
        "offer_patch": {},
        "conditions": [],
        "expected_effect": "定向请俄方说明立场",
        "public_message": "俄方请先说明对安全保障形式的立场。",
        "card_id": "public_commitment",
        "card_payload": {"text": "请先说明立场。"},
    })
    assert response.status_code == 200, response.text
    history = response.json()["action_history"]
    assert history[-1]["target_party_id"] == "ru"

    rec = api.SESSIONS[sid]
    # 被点名方识别：轮到它时，提示词里明确写着「上一条发言明确指向你」，
    # 离线策略也会优先回点发言方；未被点名的席位不受影响。
    brief = api._public_turn_brief(rec.engine, "ru")
    assert "明确指向你" in brief and "cn → ru" in brief, brief
    assert api._ai_target(rec.engine, "ru") == "cn"
    assert api._ai_target(rec.engine, "us") is None

    # 不插队、不跳过：点名最后一方后，仍按固定顺序由 us → kp → kr → jp → ru 依次行动。
    for expected in ["us", "kp", "kr", "jp", "ru"]:
        stepped = client.post(f"/session/{sid}/auto_step")
        assert stepped.status_code == 200, stepped.text
        assert stepped.json()["action_history"][-1]["actor"] == expected, (
            expected,
            stepped.json()["action_history"][-1],
        )
    # 一轮结束恰好六手（含玩家自己），ru 只在自己的位置出现一次。
    after = state_of(sid, viewer="cn")
    round_one = [item["actor"] for item in after["action_history"] if item["round"] == 1]
    assert round_one == SIX, round_one
    assert after["round"] == 2 and after["turn"]["current"] == "cn"


def test_vote_outcomes_and_sign_are_independent():
    # 单方投票：只记录票，不自动记签；签署走独立接口，也不影响票。
    single = create(player="kp")
    sid = single["session_id"]
    voted = cast_vote(sid, "kp", "yes")
    assert voted["status"] == "active"
    assert voted["votes"] == {"kp": "yes"}
    assert voted["signatures"] == {}
    assert voted["vote_tally"]["cast"] == 1 and voted["vote_tally"]["threshold"] == 4

    signed = client.post(f"/session/{sid}/sign", json={"party_id": "kp", "version": 0})
    assert signed.status_code == 200, signed.text
    assert signed.json()["signatures"] == {"kp": 0}
    assert signed.json()["votes"] == {"kp": "yes"}
    assert signed.json()["status"] == "active"

    # 4/6：过阈值 → 联合协议，只有赞成方记签。
    coalition = create(player="kp")
    sid = coalition["session_id"]
    last = None
    for party in SIX[:4]:
        last = cast_vote(sid, party, "yes")
    for party in SIX[4:]:
        last = cast_vote(sid, party, "no")
    assert last["status"] == "ended" and last["ending_id"] == "COALITION_AGREEMENT"
    assert last["vote_tally"]["yes"] == 4 and last["vote_tally"]["threshold"] == 4
    assert set(last["signatures"]) == set(SIX[:4])

    # 6/6：全员赞成 → 完整协议。
    full = create(player="kp")
    sid = full["session_id"]
    last = None
    for party in SIX:
        last = cast_vote(sid, party, "yes")
    assert last["status"] == "ended" and last["ending_id"] == "FULL_AGREEMENT"
    assert last["vote_tally"]["yes"] == 6 and set(last["signatures"]) == set(SIX)

    # 少于 4 票：不终局，写 vote_failed，继续谈。
    failed = create(player="kp")
    sid = failed["session_id"]
    last = None
    for index, party in enumerate(SIX):
        last = cast_vote(sid, party, "yes" if index < 3 else "no")
    assert last["status"] == "active" and last["ending_id"] is None
    assert last["vote_tally"]["passed"] is False
    assert set(last["signatures"]) == set()
    assert "vote_failed" in api.SESSIONS[sid].flags


def test_three_play_styles_yield_three_distinct_endings():
    """覆盖清单「不同打法可得到不同 ending_id」。"""
    offline = run_offline_full_game(player="kp")

    full = create(player="kp")
    sid = full["session_id"]
    for party in SIX:
        last = cast_vote(sid, party, "yes")
    full_ending = last["ending_id"]

    coalition = create(player="kp")
    sid = coalition["session_id"]
    for party in SIX[:4]:
        last = cast_vote(sid, party, "yes")
    for party in SIX[4:]:
        last = cast_vote(sid, party, "no")
    coalition_ending = last["ending_id"]

    endings = {offline["ending_id"], full_ending, coalition_ending}
    assert endings == {"E03", "FULL_AGREEMENT", "COALITION_AGREEMENT"}
    assert state_of(full["session_id"], viewer="kp")["status"] == "ended"
    assert state_of(coalition["session_id"], viewer="kp")["status"] == "ended"


def test_targeted_public_speech_is_not_side_talk_and_darkline_stays_participant_scoped():
    state = create(player="cn")
    sid = state["session_id"]
    response = action(sid, {
        "client_action_id": "p6-public-target",
        "base_version": state["version"],
        "action_type": "statement",
        "target_party_id": "us",
        "offer_patch": {},
        "conditions": [],
        "expected_effect": "公开定向",
        "public_message": "美方若明确核查期限，我方愿讨论分阶段安排。",
        "card_id": "public_commitment",
        "card_payload": {"text": "愿讨论分阶段安排。"},
    })
    assert response.status_code == 200, response.text
    public = response.json()
    assert public["action_history"][-1]["target_party_id"] == "us"
    # 定向发言不是私聊：只进公开行动账本，不产生暗线记录。
    assert public["side_talks"] == []

    rec = api.SESSIONS[sid]
    rec.side_talks = [
        {"id": "st-cn-us", "participants": ["cn", "us"], "text": "走廊沟通：交换核查口径。"},
        {"id": "st-us-ru", "participants": ["us", "ru"], "text": "第三方场下沟通。"},
        {"id": "st-invalid", "participants": "cn", "text": "非法记录不投影"},
    ]
    cn_view = state_of(sid, viewer="cn")
    us_view = state_of(sid, viewer="us")
    ru_view = state_of(sid, viewer="ru")
    jp_view = state_of(sid, viewer="jp")
    assert [item["id"] for item in cn_view["side_talks"]] == ["st-cn-us"]
    assert [item["id"] for item in us_view["side_talks"]] == ["st-cn-us", "st-us-ru"]
    assert [item["id"] for item in ru_view["side_talks"]] == ["st-us-ru"]
    # 完全没参与的席位一条都看不到。
    assert jp_view["side_talks"] == []
    # 公开账本不会出现暗线文本；暗线也不会把公开定向发言当成私聊。
    public_text = repr(cn_view["action_history"])
    assert "走廊沟通" not in public_text and "第三方场下沟通" not in public_text
    assert all(
        "target_party_id" not in item
        for item in cn_view["side_talks"] + us_view["side_talks"]
    )


def test_event_effects_settle_for_every_listed_party():
    state = create(player="cn")
    sid = state["session_id"]
    rec = api.SESSIONS[sid]
    before = copy.deepcopy(rec.engine.state.indices)
    card = {
        "id": "EV-P6-MULTI",
        "effects": {
            "cn": {"interest_delta": -5, "trust_delta": -2},
            "kp": {"image_delta": 3},
        },
    }
    changes = neg_events.resolve_effects(card, SIX, "cn", "us")
    assert {party for party, _index, _delta in changes} == {"cn", "kp"}
    rec.engine.state.apply_index_changes(changes, reason="event:EV-P6-MULTI", source="event")

    after = rec.engine.state.indices
    assert after["cn"]["interest"] == before["cn"]["interest"] - 5
    assert after["cn"]["trust"] == before["cn"]["trust"] - 2
    assert after["kp"]["image"] == before["kp"]["image"] + 3
    # 未被 effects 列出的席位不受影响。
    assert after["us"] == before["us"]
    assert after["ru"] == before["ru"]

    view = neg_events.events_view(
        rec.engine.state.public_events, rec.engine.scenario, "cn"
    )
    event = next(item for item in view if item["id"] == "EV-P6-MULTI")
    assert {impact["keys"][0] for impact in event["impacts"]} == {"cn", "kp"}
    assert all(impact["count"] == 1 for impact in event["impacts"])

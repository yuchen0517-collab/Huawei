"""阶段六联合验收：把 §5 验收清单里「跨阶段 / 组合」的条目锁成可重复回归。

对照《多边引擎与定向发言改造_1210.md》§4 阶段六与 §5 验收清单，本文件只补
「组合口径」——单个能力已由阶段二～五的用例覆盖（见各条注释），这里验证它们
装在同一局里仍然成立：

1. 六方离线完整局：六席全部入账、按 `actors` 固定顺序、每方每轮最多一手、终局 E03；
2. 定向发言不插队：点名最后一方后，下一手仍是 `actors` 顺序里的下一席；
   被点名方在提示词里能识别「这是对我方发言」，且定向不额外触发回应；
3. 三种表决结果落在**条款**上：4/6 条款通过、6/6 一致通过、少于 4 票未通过并继续下一项；
   投票与签署是两条独立路径——投票不写签署，冻结期也不能签（签署门归 W5）；
4. 三种打法给出三个不同 `ending_id`（离线整局 E03 仍成立；投票驱动的结局要等 W5
   的签署门接上，本文件用 xfail 标记，必须随 W5 删除）；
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


def cast_vote(sid, party, value, ballot_id=None):
    body = {"party_id": party, "vote": value}
    if ballot_id is not None:
        body["ballot_id"] = ballot_id
    response = client.post(f"/session/{sid}/vote?viewer={party}", json=body)
    assert response.status_code == 200, response.text
    return response.json()


@pytest.fixture
def scripted_ai_offers(monkeypatch):
    """返回一个「安装脚本化 AI」的函数：装上之后每席只对当前条款报桥接值。

    投票用例只关心冻结之后的表决；用真实离线策略会让「走到表决」的轮次随策略漂移。
    事件卡会随机改指数，一并在安装时关掉，否则表决断言会随抽卡漂移。
    做成工厂而不是自动安装，是为了让同一个用例里的不同打法用不同策略：
    「离线整局」要真实离线策略（会自己收口），「逐条款收口」要脚本策略（第 1 轮收敛）。
    """

    def install():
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
        return run

    return install


def drive_to_ballot(sid, player="kp", tag=""):
    """玩家报**当前条款**的桥接值 → 第 1 轮全员收敛 → 该条款冻结开票。

    ``tag`` 只用来区分每个条款的行动意图号：同一个意图号重放会命中幂等账本、
    返回第一次的响应，第二条款就推不动了。
    """
    rec = api.SESSIONS[sid]
    index = rec.current_clause_index
    name = clause_flow.clause_names(rec.engine.scenario)[index]
    bridge = offline_opponent.bridge_plan(
        rec.engine.scenario, len(rec.engine.scenario["clauses"])
    )[name]["option"]
    state = state_of(sid, viewer=player)
    for _ in range(len(SIX) + 1):
        if state["clause"]["clause_phase"] != "negotiating":
            break
        if state["turn"]["current"] == player:
            response = action(sid, {
                "client_action_id": f"p6-ballot-offer{tag}",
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


def drive_all_clauses_to_final_review(sid, player="kp", votes=None, tag="p6"):
    """逐条款「收敛 → 冻结 → 六席投票」，返回最后一手响应（``final_review``）。"""
    total = len(api.SESSIONS[sid].clauses)
    votes = votes or {}
    last = None
    for clause_no in range(total):
        drive_to_ballot(sid, player, tag=f"-{clause_no}")
        for party in SIX:
            last = cast_vote(sid, party, votes.get(party, "yes"))
    assert last["clause"]["clause_phase"] == "final_review", last["clause"]
    return last


def sign_all(sid, agree=None):
    """六席依次表态：``agree`` 里写 false 的席位明确拒签。"""
    agree = agree or {}
    last = None
    for party in SIX:
        response = client.post(
            f"/session/{sid}/sign?viewer={party}",
            json={"party_id": party, "agree": agree.get(party, True)},
        )
        assert response.status_code == 200, (party, response.text)
        last = response.json()
    return last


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


def test_vote_outcomes_and_sign_are_independent(scripted_ai_offers):
    scripted_ai_offers()
    # 投票与签署是两条独立路径：投票不写签署，签署也不改票。
    single = create(player="kp")
    sid = single["session_id"]
    signed = client.post(f"/session/{sid}/sign", json={"party_id": "kp", "version": 0})
    assert signed.status_code == 200, signed.text
    assert signed.json()["signatures"] == {"kp": 0}
    assert signed.json()["votes"] == {}

    drive_to_ballot(sid)
    voted = cast_vote(sid, "kp", "yes")
    assert voted["votes"] == {"kp": "yes"}
    assert voted["vote_tally"]["cast"] == 1 and voted["vote_tally"]["threshold"] == 4
    # 投票不改签署：之前那一签还在，但不会因为投票多出别人的签署。
    assert voted["signatures"] == {"kp": 0}
    # 冻结期不能补签（签署门归 W5，这里先锁住「条款通过 ≠ 签署」）。
    blocked = client.post(f"/session/{sid}/sign", json={"party_id": "kp", "version": 0})
    assert blocked.status_code == 409
    assert blocked.json()["engine_error"] == "CLAUSE_FROZEN"

    # 4/6：条款通过（不是整份协议），签署表仍然为空。
    coalition = create(player="kp")
    sid = coalition["session_id"]
    drive_to_ballot(sid)
    last = None
    for party in SIX[:4]:
        last = cast_vote(sid, party, "yes")
    for party in SIX[4:]:
        last = cast_vote(sid, party, "no")
    clause = last["clause"]["states"][0]
    assert clause["status"] == "passed"
    assert clause["vote_result"]["yes"] == 4 and clause["vote_result"]["threshold"] == 4
    assert last["status"] == "active"
    assert last["signatures"] == {}

    # 6/6：条款一致通过，同样不自动签署。
    full = create(player="kp")
    sid = full["session_id"]
    drive_to_ballot(sid)
    last = None
    for party in SIX:
        last = cast_vote(sid, party, "yes")
    clause = last["clause"]["states"][0]
    assert clause["vote_result"]["yes"] == 6
    assert clause["vote_result"]["unanimous"] is True
    assert last["status"] == "active"
    assert last["signatures"] == {}

    # 少于 4 票：条款未通过、维持现状，整局继续（不写 vote_failed、不 DEADLOCK）。
    failed = create(player="kp")
    sid = failed["session_id"]
    drive_to_ballot(sid)
    last = None
    for index, party in enumerate(SIX):
        last = cast_vote(sid, party, "yes" if index < 3 else "no")
    clause = last["clause"]["states"][0]
    assert clause["status"] == "not_passed"
    assert last["status"] == "active" and last["ending_id"] is None
    assert "vote_failed" not in api.SESSIONS[sid].flags


def test_three_play_styles_yield_three_distinct_endings(scripted_ai_offers):
    """覆盖清单「不同打法可得到不同 ending_id」。

    12/12 起结局由**条款组合 + 整体签署**决定，不再由一次整桌表决的票数决定，
    所以三种打法是按「谈成什么 + 谁签」区分的：

    1. 离线整局（AI 自己收口）→ E03 完整共同声明；
    2. 五项条款全部通过、但两方拒签 → COALITION_AGREEMENT 联合协议
       （条款通过 ≠ 整份签署，部分签署只算联合协议）；
    3. 五项条款全部未通过、六方仍签署 → E08 维持现状
       （不因为「没有新约定」判僵局，先输出维持现状再按签署求结局）。

    W4 留下的 `xfail(strict=True)` 在本条交付时删除——签署门接上后它必须真绿。
    """
    offline = run_offline_full_game(player="kp")
    assert offline["ending_id"] == "E03"
    # 后面的两种打法要「每条款第 1 轮就收敛」，否则一局要多走几百手。
    scripted_ai_offers()

    # 2. 全条款通过 + 两方拒签 → 联合协议（部分签署）。
    coalition = create(player="kp")
    sid = coalition["session_id"]
    passed = drive_all_clauses_to_final_review(sid, player="kp", tag="p6-full")
    assert passed["clause"]["summary"]["modified"] == len(passed["clause"]["states"])
    declined = sign_all(sid, agree={"jp": False, "ru": False})
    assert declined["status"] == "ended"
    assert api.SESSIONS[sid].engine.state.terminal["type"] == "PARTIAL_AGREEMENT"
    coalition_ending = declined["ending_id"]

    # 3. 全条款未通过 + 全员签署 → 维持现状。
    maintained = create(player="kp")
    sid = maintained["session_id"]
    votes = {party: ("yes" if index < 3 else "no") for index, party in enumerate(SIX)}
    failed = drive_all_clauses_to_final_review(
        sid, player="kp", votes=votes, tag="p6-maintained"
    )
    assert failed["clause"]["summary"]["modified"] == 0
    signed = sign_all(sid)
    assert signed["status"] == "ended"
    maintained_ending = signed["ending_id"]

    endings = {offline["ending_id"], coalition_ending, maintained_ending}
    assert endings == {"E03", "COALITION_AGREEMENT", "E08"}
    assert state_of(maintained["session_id"], viewer="kp")["status"] == "ended"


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

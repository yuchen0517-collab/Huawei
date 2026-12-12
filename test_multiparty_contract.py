import copy
import json

import pytest
from fastapi.testclient import TestClient

import api
import validate_cases
from _scenario_fixtures import chip_offer_patch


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


def create_case(player="cn", case_id="chip-2025"):
    response = client.post("/session", json={
        "case_id": case_id,
        "player_seat": player,
        "mode": "join",
        "ai_mode": "offline",
    })
    assert response.status_code == 200, response.text
    return response.json()


def test_state_has_39_keys_and_case_identity():
    state = create_case("us")
    assert len(api.PUBLIC_STATE_KEYS) == 39
    assert set(state) == set(api.PUBLIC_STATE_KEYS)
    assert state["case_id"] == "chip-2025"
    assert state["actors"] == ["cn", "us"]
    assert state["viewer"] == "us"
    assert {seat["party_id"] for seat in state["seats"]} == {"cn", "us"}
    assert state["signatures"] == {}
    assert state["votes"] == {}
    assert state["side_talks"] == []
    assert state["ending_id"] is None
    assert state["ai_mode"] == "offline"


def test_case_catalog_labels_sources_and_event_contract():
    expected = {
        "sixparty-2005": (
            "historical",
            "史料局·多边",
            ["S01", "S02", "S13", "S17", "S19"],
            ["弃核范围与时限", "安全保障形式", "能源与经济援助", "核查与履约", "退出与重返"],
        ),
        "chip-2025": (
            "historical",
            "史料局·推演",
            ["S-BIS22", "S-MOF23", "S-MOF24", "S61", "S-WP21"],
            ["芯片算力门槛", "许可审批时限", "第三国再出口限制", "关键矿产出口安排", "协议退出与救济安排"],
        ),
        "us-france-dst-2021": (
            "historical",
            "史料局·双边",
            ["S01", "S04", "S06", "S07"],
            ["DST 税率与门槛", "追溯期", "市场国征税权", "301 报复关税", "过渡期与多边衔接"],
        ),
    }
    catalog = {item["case_id"]: item for item in client.get("/cases").json()["cases"]}
    assert set(catalog) == set(expected)
    for case_id, (case_type, label, source_ids, issue_names) in expected.items():
        entry = catalog[case_id]
        assert entry["type"] == case_type
        assert entry["case_type_label"] == label
        data = api.load_case(case_id)
        meta = data["meta"]
        assert meta["type"] == case_type
        assert meta["case_type_label"] == label
        assert meta["briefing_source_ids"] == source_ids
        assert [issue["name"] for issue in data["issues"]] == issue_names
        # /cases 案例卡与 case.json 同一口径：席位命名、议题命名与数量都不许漂移。
        assert entry["title"] == meta["title"]
        assert entry["timeframe"] == meta["timeframe"]
        assert entry["decision_point"] == meta["decision_point"]
        assert entry["seats"] == meta["seats"]
        assert entry["vote_rule"] == meta["vote_rule"]
        assert entry["source_count"] == len(data["sources"])
        assert entry["ending_count"] == len(data["endings"])
        assert entry["event_count"] == len(data["events"])
        assert entry["issue_count"] == len(data["issues"])
        viewer = meta["seats"][0]["party_id"]
        briefing = client.get(f"/cases/{case_id}/briefing?viewer={viewer}")
        assert briefing.status_code == 200
        assert [source["source_id"] for source in briefing.json()["sources"]] == source_ids
        assert [issue["name"] for issue in briefing.json()["issues"]] == issue_names
        gallery = client.get(f"/cases/{case_id}/gallery")
        assert gallery.status_code == 200
        assert gallery.json()["meta"]["case_type_label"] == label
        dates = [event["date"] for event in data["events"]]
        assert dates == sorted(dates)
        party_ids = {party["party_id"] for party in data["parties"]}
        assert all(set(event.get("effects") or {}) <= party_ids for event in data["events"])


def test_sixparty_actors_follow_frozen_seat_order_for_every_viewer():
    state = create_case("kp", "sixparty-2005")
    assert state["actors"] == ["cn", "us", "kp", "kr", "jp", "ru"]
    assert [seat["label"] for seat in state["seats"]] == [
        "中国（主席国）", "美国", "朝鲜", "韩国", "日本", "俄罗斯",
    ]


def test_every_briefing_viewer_receives_only_their_own_private_card():
    for case_id in ("sixparty-2005", "chip-2025", "us-france-dst-2021"):
        data = api.load_case(case_id)
        for party in data["parties"]:
            viewer = party["party_id"]
            response = client.get(f"/cases/{case_id}/briefing?viewer={viewer}")
            assert response.status_code == 200
            payload = response.json()
            assert "assumptions" not in payload
            assert [item["party_id"] for item in payload["parties"] if "private" in item] == [viewer]


def _write_case_copy(tmp_path, monkeypatch, case_id, mutate):
    """把案例复制到临时目录并改一处，用真实 check_case 跑校验。"""
    data = copy.deepcopy(api.load_case(case_id))
    mutate(data)
    case_dir = tmp_path / case_id
    case_dir.mkdir()
    (case_dir / "case.json").write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    monkeypatch.setattr(validate_cases, "BASE", tmp_path)
    return validate_cases.check_case(case_id, strict=True)


def test_case_validator_rejects_unknown_event_effect_party(tmp_path, monkeypatch):
    errors = _write_case_copy(
        tmp_path,
        monkeypatch,
        "sixparty-2005",
        lambda data: data["events"][0]["effects"].update({"unknown": {"trust": 1}}),
    )
    assert any("effects 未知 party_id unknown" in error for error in errors)


def test_case_validator_rejects_alias_effect_party_in_multiparty(tmp_path, monkeypatch):
    errors = _write_case_copy(
        tmp_path,
        monkeypatch,
        "sixparty-2005",
        lambda data: data["events"][0]["effects"].update({"player": {"trust": 1}}),
    )
    assert any("effects 未知 party_id player" in error for error in errors)


def test_case_validator_rejects_briefing_source_outside_case(tmp_path, monkeypatch):
    def mutate(data):
        data["meta"]["briefing_source_ids"] = data["meta"]["briefing_source_ids"] + ["S99"]

    errors = _write_case_copy(tmp_path, monkeypatch, "sixparty-2005", mutate)
    assert any("meta.briefing_source_ids 引用未知来源 S99" in error for error in errors)


def test_case_validator_rejects_unknown_ending_clause(tmp_path, monkeypatch):
    def mutate(data):
        data["endings"][0]["condition"]["clauses"]["I9"] = {"op": "in", "value": ["O1"]}

    errors = _write_case_copy(tmp_path, monkeypatch, "sixparty-2005", mutate)
    assert any("condition.clauses 引用未知 issue I9" in error for error in errors)


def test_case_index_and_case_packs_share_one_caliber():
    index = json.loads((api.CASES_DIR / "index.json").read_text(encoding="utf-8-sig"))
    assert validate_cases.check_index(index) == []

    drifted = copy.deepcopy(index)
    entry = next(item for item in drifted["cases"] if item["case_id"] == "sixparty-2005")
    entry["vote_rule"]["mode"] = "unanimity"
    entry["source_count"] -= 1
    errors = validate_cases.check_index(drifted)
    assert any("vote_rule" in error and "sixparty-2005" in error for error in errors)
    assert any("source_count" in error for error in errors)


def test_cases_briefing_and_gallery_are_public_projections():
    response = client.get("/cases")
    assert response.status_code == 200
    cases = response.json()["cases"]
    assert {item["case_id"] for item in cases} == {
        "sixparty-2005", "chip-2025", "us-france-dst-2021",
    }

    public = client.get("/cases/chip-2025/briefing")
    assert public.status_code == 200
    assert all("private" not in party for party in public.json()["parties"])
    assert "assumptions" not in public.json()

    own = client.get("/cases/chip-2025/briefing?viewer=cn")
    assert own.status_code == 200
    parties = {party["party_id"]: party for party in own.json()["parties"]}
    assert parties["cn"]["private"]["goals"]
    assert "private" not in parties["us"]
    assert len(own.json()["sources"]) == 5
    allowed = {"issue_id", "name", "type", "unit", "options", "range", "initial", "description"}
    assert all(set(issue) <= allowed for issue in own.json()["issues"])

    invalid = client.get("/cases/chip-2025/briefing?viewer=kp")
    assert invalid.status_code == 400
    assert invalid.json()["error"] == "INVALID_VIEWER"

    gallery = client.get("/cases/chip-2025/gallery")
    assert gallery.status_code == 200
    # 12/12（W5）起每案多两条：E07 维持现状 / E08 部分条款通过（PRD §13.3.7）。
    assert len(gallery.json()["endings"]) == 8
    assert all("condition" not in ending for ending in gallery.json()["endings"])


def test_all_cases_create_their_own_session_without_chip_fallback():
    expected_clauses = {
        "sixparty-2005": {"弃核范围与时限", "安全保障形式", "能源与经济援助"},
        "chip-2025": {"芯片算力门槛", "第三国再出口限制", "关键矿产出口安排"},
        "us-france-dst-2021": {"DST 税率与门槛", "市场国征税权", "301 报复关税"},
    }
    for case_id, seat in (("sixparty-2005", "cn"), ("chip-2025", "us"), ("us-france-dst-2021", "fr")):
        response = client.post("/session", json={
            "case_id": case_id, "player_seat": seat, "mode": "join", "ai_mode": "offline",
        })
        assert response.status_code == 200, response.text
        state = response.json()
        assert state["case_id"] == case_id
        assert state["viewer"] == seat
        assert expected_clauses[case_id] <= {clause["name"] for clause in state["clauses"]}
        assert state["scenario"]["title"] == api.load_case(case_id)["meta"]["title"]
        assert "fallback_scenario_id" not in state
        if case_id == "sixparty-2005":
            assert len(state["actors"]) == 6
            assert len(state["seats"]) == 6


def test_viewer_switches_offers_redlines_and_private_coach():
    state = create_case("cn")
    sid = state["session_id"]
    action = {
        "client_action_id": "viewer-offer-1",
        "base_version": 0,
        "action_type": "offer",
        "offer_patch": chip_offer_patch(),
        "conditions": [],
        "expected_effect": "推进交换。",
        "public_message": "我方提出一揽子交换方案。",
        "card_id": None,
    }
    response = client.post(f"/session/{sid}/action", json=action)
    assert response.status_code == 200, response.text
    cn = client.get(f"/session/{sid}/state?viewer=cn").json()
    us = client.get(f"/session/{sid}/state?viewer=us").json()
    assert cn["my_offer"] == us["opponent_offer"]
    assert cn["opponent_offer"] == us["my_offer"]
    assert cn["scenario"]["redlines"] != us["scenario"]["redlines"]
    assert next(p for p in cn["scenario"]["parties"] if p["actor"] == "cn")["role"] == "我方"
    assert next(p for p in us["scenario"]["parties"] if p["actor"] == "us")["role"] == "我方"
    assert us["coach_advice"] is None
    assert us["speaker_score"] is None
    invalid = client.get(f"/session/{sid}/state?viewer=kp")
    assert invalid.status_code == 400
    assert invalid.json()["error"] == "INVALID_VIEWER"


def test_side_talks_are_participant_scoped():
    state = create_case("cn")
    sid = state["session_id"]
    rec = api.SESSIONS[sid]
    rec.side_talks = [
        {"id": "st-cn-us", "participants": ["cn", "us"], "text": "双边沟通"},
        {"id": "st-us-fr", "participants": ["us", "fr"], "text": "第三方沟通"},
        {"id": "st-invalid", "participants": "cn", "text": "不合法记录不投影"},
    ]
    cn = client.get(f"/session/{sid}/state?viewer=cn").json()
    us = client.get(f"/session/{sid}/state?viewer=us").json()
    assert [item["id"] for item in cn["side_talks"]] == ["st-cn-us"]
    assert [item["id"] for item in us["side_talks"]] == ["st-cn-us", "st-us-fr"]


def test_fork_and_persistence_keep_multiparty_fields():
    state = create_case("us")
    sid = state["session_id"]
    rec = api.SESSIONS[sid]
    rec.signatures = {"us": 0}
    # 12/12（W4）：顶层 votes 不再是「整桌票」的存储，而是当前条款表决的投影
    # （见 test_clause_mode.py 的 W4 段）。这里只留记录层字段，投影必须是空票。
    rec.votes = {"us": "yes"}
    rec.ending_id = "E_TEST"
    rec.side_talks = [{"id": "st-1", "participants": ["us", "cn"], "text": "密谈"}]
    api.persist_session(rec, rec.engine, rec.runtime, rec.idempotency_ledger, "paused", None, None)
    assert client.get(f"/session/{sid}/state?viewer=us").json()["votes"] == {}

    fork = client.post(f"/session/{sid}/fork", json={"at_version": 0})
    assert fork.status_code == 200, fork.text
    child_id = fork.json()["session_id"]
    assert fork.json()["case_id"] == "chip-2025"
    assert fork.json()["actors"] == ["cn", "us"]
    assert fork.json()["signatures"] == {"us": 0}
    # 子会话回溯到 version 0（未冻结、更没有表决），所以一定没有票。
    assert fork.json()["votes"] == {}
    assert fork.json()["clause"]["states"][0]["votes"] == {}
    assert fork.json()["ending_id"] == "E_TEST"

    api.SESSIONS.clear()
    restored = client.get(f"/session/{child_id}/state?viewer=us")
    assert restored.status_code == 200, restored.text
    assert restored.json()["viewer"] == "us"
    assert restored.json()["side_talks"][0]["id"] == "st-1"
    assert restored.json()["vote_rule"] == state["vote_rule"]

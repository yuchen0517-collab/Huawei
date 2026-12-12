"""阶段十一 W14 / W15 前端契约：场下关系图、发起入口、密使卡片与复盘块。

W14–W15 只改前端（`frontend/select/multiparty.{html,js}` + `multipartyCore.js` +
`multiparty-phase4.css`，以及 `frontend/src/components/SituationPanel.js`），但它能画
什么、能发什么完全取决于服务端投影与 `/side_talk` 的请求体。本文件锁住这份契约：

1. 页面结构：谈判桌上的关系图层、行动区的「场下接触」入口、两档样式与减动效分支；
   W15 另加**非模态**的密使卡片容器（不在弹窗里）；
2. 纯函数层：关系图两档 / 双向箭头坐标、对象难度、币种结算事件、发起草案与待回应
   都由 `multipartyCore.js` 计算（可被 node --test 覆盖），W15 的密使卡片 / 复盘
   账本 / 三统计 / 关系图全貌同样在 core，页面不再自己推一份；
3. 请求形状：用「界面会怎么发」的请求体直接打正式端点（propose → counter → accept），
   断言账本状态与 `/state.side_talk_links` 的两档；
4. 精度隔离：六席 links 相同、非参与者拿不到正文——W14 的图不能把交易内容带出来；
5. W15 复盘：`/debrief` 的账本与三统计带齐复盘块要渲染的字段（双方义务、双方结果、
   判定事件、信任变化前后值），且关系矩阵在拿到完整 N×N 时切换为精确数值。

刻意不做：不测浏览器渲染（那是 `phase11.e2e.mjs`），不重复 `test_darkline_*`
已覆盖的判定细则。
"""

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

import api
import clause_flow

client = TestClient(api.app, raise_server_exceptions=False)
SIX = ["cn", "us", "kp", "kr", "jp", "ru"]
ROOT = Path(__file__).resolve().parent
SELECT = ROOT / "frontend" / "select"
COMPONENTS = ROOT / "frontend" / "src" / "components"
#: 界面原样展示的那句话（PRD §9.3），只允许有一份定义。
DISCLAIMER = "交易只约束双方行动，不保证目标条款通过，也不会使后续条款自动生效或失效。"


@pytest.fixture(autouse=True)
def clean_env(monkeypatch, tmp_path):
    monkeypatch.setenv("NEG_OFFLINE", "1")
    monkeypatch.delenv("DEEPSEEK_API_KEY", raising=False)
    monkeypatch.setenv("NEG_SESSION_STORE_DIR", str(tmp_path))
    # 事件卡会随机改指数、把离线 AI 推到提前 accept；本文件只锁形状。
    monkeypatch.setenv("NEG_EVENT_PROB", "0")
    api.SESSIONS.clear()
    api.FORK_LEDGER.clear()
    yield
    api.SESSIONS.clear()
    api.FORK_LEDGER.clear()


def create(player="kp"):
    response = client.post("/session", json={
        "case_id": "sixparty-2005",
        "player_seat": player,
        "mode": "join",
        "ai_mode": "offline",
    })
    assert response.status_code == 200, response.text
    return response.json()


def state_of(sid, viewer="kp"):
    response = client.get(f"/session/{sid}/state?viewer={viewer}")
    assert response.status_code == 200, response.text
    return response.json()


def side_talk(sid, body, viewer="kp"):
    """界面 `api.sideTalk` 发出的请求：一份请求体 + viewer 查询参数。"""
    return client.post(f"/session/{sid}/side_talk?viewer={viewer}", json=body)


def ui_terms(proposer_kind, proposer_clause, proposer_option,
             counterparty_kind, counterparty_clause, counterparty_option):
    """`sideTalkTermsFromDraft` 的输出形状：票类自动带 `stance=yes`。"""
    def term(kind, clause, option):
        out = {"kind": kind, "clause": clause, "option": str(option)}
        if kind == "vote":
            out["stance"] = "yes"
        return out

    return {
        "proposer_owes": term(proposer_kind, proposer_clause, proposer_option),
        "counterparty_owes": term(counterparty_kind, counterparty_clause, counterparty_option),
    }


# ---------------------------------------------------------------------------
# 1. 页面结构：关系图层 + 入口 + 两档样式
# ---------------------------------------------------------------------------
def test_page_has_the_side_talk_graph_layer_and_entry_point():
    html = (SELECT / "multiparty.html").read_text(encoding="utf-8")
    for element in (
        'id="sideTalkGraph"',
        'id="sideTalkEntry"',
        'id="sideTalkHint"',
        'data-action="open-side-talk"',
        'aria-label="场下关系图：当前轮没有场下接触"',
    ):
        assert element in html, element
    # 关系图是谈判桌里的一层，不新开页面：必须落在 #tableStage 里、#seats 之后。
    stage = html.index('id="tableStage"')
    seats = html.index('id="seats"')
    graph = html.index('id="sideTalkGraph"')
    shared = html.index('class="shared-text"')
    assert stage < seats < graph < shared
    # 底部定向选择器仍只服务公开定向发言，不兼作私聊入口（D27）。
    target_bar = html[html.index('id="targetBar"'):]
    assert "open-side-talk" not in target_bar
    assert "sideTalk" not in target_bar


def test_stylesheet_has_two_gears_and_a_reduced_motion_branch():
    css = (SELECT / "multiparty-phase4.css").read_text(encoding="utf-8")
    for selector in (
        ".side-talk-graph",
        ".side-talk-line",
        ".side-talk-arrow",
        ".side-talk-link.is-negotiating",
        ".side-talk-link.is-closed",
        ".side-talk-target",
        ".side-talk-difficulty.is-cold",
        ".side-talk-difficulty.is-warm",
        ".side-talk-disclaimer",
        ".side-talk-waiting",
    ):
        assert selector in css, selector
    assert "@keyframes side-talk-breath" in css
    # 减动效：不呼吸、改静态描边（两档靠线宽/虚线区分，而不是靠动画）。
    tail = css[css.index("@media (prefers-reduced-motion: reduce)", css.index("阶段十一 W14")):]
    assert "animation: none" in tail
    assert "stroke-width" in tail
    # 关系图在席位卡片下面：#seats 的层级必须高于图。
    assert "#seats {\n  z-index: 2;" in css


# ---------------------------------------------------------------------------
# 2. 纯函数层：图的坐标、难度、结算事件、草案与待回应都在 core
# ---------------------------------------------------------------------------
def test_core_exposes_the_w14_helpers():
    source = (SELECT / "multipartyCore.js").read_text(encoding="utf-8")
    for name in (
        "sideTalkLevel",
        "sideTalkTargetView",
        "sideTalkTargetRows",
        "sideTalkSegment",
        "sideTalkGraphView",
        "sideTalkClauseChoices",
        "sideTalkSettlementText",
        "sideTalkAnchorText",
        "sideTalkDraftProblem",
        "sideTalkDraftSummary",
        "sideTalkTermsFromDraft",
        "sideTalkSlipView",
        "sideTalkSlips",
        "sideTalkEnabled",
        "sideTalkCanPropose",
        "buildSideTalkBody",
    ):
        assert f"export function {name}" in source, name
    for constant in (
        "SIDE_TALK_DISCLAIMER",
        "SIDE_TALK_KIND_LABELS",
        "SIDE_TALK_KIND_NOTES",
        "SIDE_TALK_LINK_MODES",
        "SIDE_TALK_DIFFICULTY",
        "SIDE_TALK_STATUS_LABELS",
        "SIDE_TALK_MAX_HANDS",
    ):
        assert f"export const {constant}" in source, constant
    assert DISCLAIMER in source
    # 两档只有两个取值，前端不新增第三档。
    assert "negotiating: { key: 'negotiating', label: '磋商中'" in source
    assert "closed: { key: 'closed', label: '已结束'" in source
    # 难度只给定性，不给概率：三句都在，且没有百分号。
    for label in ("倾向拒绝", "可能还价", "容易接受"):
        assert label in source
    assert "%" not in source[source.index("SIDE_TALK_DIFFICULTY"):source.index("SIDE_TALK_STATUS_LABELS")]


def test_controller_wires_the_graph_and_the_three_step_modal():
    source = (SELECT / "multiparty.js").read_text(encoding="utf-8")
    # 关系图：按席位实际位置算坐标，两档 + 双向箭头，没有内容可取。
    assert "function paintSideTalkGraph" in source
    assert "getBoundingClientRect" in source
    assert "viewBox" in source
    assert "data-pair=" in source
    assert "is-${esc(row.mode)}" in source
    # 三步：对象 → 币种 → 条款 / 选项，币种选定即显示结算事件与锚点。
    for action in (
        "open-side-talk",
        "side-talk-next",
        "side-talk-prev",
        "side-talk-target",
        "side-talk-kind",
        "side-talk-submit",
        "side-talk-accept",
        "side-talk-reject",
        "side-talk-counter",
    ):
        assert f"'{action}'" in source, action
    assert "sideTalkSettlementText(kind, group.who)" in source
    assert "sideTalkAnchorText(app.state, draft)" in source
    # 免责声明必须渲染在**页脚**（正文会滚动，按钮上方才叫「确认前展示」）。
    assert 'id="sideTalkDisclaimer"' in source
    assert "SIDE_TALK_DISCLAIMER" in source
    foot = source.index("function sideTalkFootHTML")
    disclaimer = source.index('id="sideTalkDisclaimer"')
    assert foot < disclaimer < source.index("function paintSideTalkModal"), "免责声明应落在页脚"
    assert "side-talk-foot-actions" in source
    # 请求只走 /side_talk，重复意图号由服务端幂等账本兜底。
    assert "/side_talk?viewer=" in source
    assert "buildSideTalkBody(draft" in source
    assert "client_action_id" in source


# ---------------------------------------------------------------------------
# 3. 请求形状：界面形状的请求体直接打正式端点
# ---------------------------------------------------------------------------
def test_ui_shaped_propose_counter_accept_lands_on_the_board_and_the_graph():
    state = create()
    sid = state["session_id"]
    assert state["side_talk_links"] == [] and state["side_talks"] == []
    # 界面默认：我方（票）↔ 对方（提案），两项义务各指向一条条款。
    terms = ui_terms("vote", "I1", "O2", "propose", "I4", "O2")
    proposed = side_talk(sid, {
        "action": "propose",
        "target": "cn",
        "terms": terms,
        "client_action_id": "w14-propose-1",
        "base_version": state["version"],
    })
    assert proposed.status_code == 200, proposed.text
    body = proposed.json()
    slip = body["side_talks"][0]
    assert slip["status"] == "pending"
    assert slip["participants"] == ["kp", "cn"]
    assert slip["terms"]["proposer_owes"] == {
        "kind": "vote", "clause": "I1", "option": "O2", "stance": "yes",
    }
    # 图上是正在接触（第一档），六席逐字节相同。
    assert body["side_talk_links"] == [{"a": "cn", "b": "kp", "state": "negotiating"}]
    for viewer in SIX:
        assert state_of(sid, viewer)["side_talk_links"] == body["side_talk_links"]
    # 非参与者拿不到正文，但看得见图。
    outsider = state_of(sid, "kr")
    assert outsider["side_talks"] == []
    assert outsider["side_talk_links"] == body["side_talk_links"]
    assert "st-" not in str(outsider)

    # 幂等：同一个意图号重放，不产生第二张单、也不加手数。
    replay = side_talk(sid, {
        "action": "propose",
        "target": "cn",
        "terms": terms,
        "client_action_id": "w14-propose-1",
    })
    assert replay.status_code == 200
    assert len(replay.json()["side_talks"]) == 1
    assert replay.json()["side_talks"][0]["hands"] == 1

    # 对方还价（界面把原单条件装回第三步，只能改条款 / 选项）。
    countered = side_talk(sid, {
        "action": "counter",
        "slip_id": slip["id"],
        "terms": ui_terms("vote", "I1", "O3", "propose", "I4", "O1"),
        "client_action_id": "w14-counter-1",
    }, viewer="cn")
    assert countered.status_code == 200, countered.text
    countered_slip = countered.json()["side_talks"][0]
    assert countered_slip["status"] == "countered"
    assert countered_slip["hands"] == 2
    assert countered_slip["turn"] == "proposer"
    assert countered.json()["side_talk_links"] == [{"a": "cn", "b": "kp", "state": "negotiating"}]

    # 我方接受 → 图上转常亮（第二档），义务仍待结算（判定不在这里）。
    accepted = side_talk(sid, {
        "action": "accept",
        "slip_id": slip["id"],
        "client_action_id": "w14-accept-1",
    })
    assert accepted.status_code == 200, accepted.text
    accepted_slip = accepted.json()["side_talks"][0]
    assert accepted_slip["status"] == "accepted"
    assert accepted_slip["obligation_results"] == {"proposer": "pending", "counterparty": "pending"}
    assert accepted.json()["side_talk_links"] == [{"a": "cn", "b": "kp", "state": "closed"}]
    # 界面不会撤销已接受的单：再拒绝 / 再还价一律 SLIP_CLOSED。
    closed = side_talk(sid, {"action": "reject", "slip_id": slip["id"]})
    assert closed.status_code == 409
    assert closed.json()["error"] == "SLIP_CLOSED"


def test_ui_surfaces_the_quota_and_target_errors_verbatim():
    state = create()
    sid = state["session_id"]
    terms = ui_terms("vote", "I1", "O2", "propose", "I4", "O2")
    first = side_talk(sid, {"action": "propose", "target": "cn", "terms": terms})
    assert first.status_code == 200, first.text

    # 额度一：同一席位同一全局轮第二次发起 → SIDE_TALK_LIMIT + limit。
    again = side_talk(sid, {"action": "propose", "target": "us", "terms": terms})
    assert again.status_code == 409
    limit = again.json()
    assert limit["error"] == "SIDE_TALK_LIMIT"
    assert limit["limit"] == "seat_round"
    assert limit["detail"]

    # 目标关闭：把 I1 冻结后，界面拿到的就是这条（发起侧）。
    # 这里直接调用本轮末的同一个写入函数（等价于「第 5 轮上限」冻结），
    # 不走 30 手真实行动，避免把接口契约测试变成整局回归。
    rec = api.SESSIONS[sid]
    states, phase, events = api.freeze_current_clause(rec, rec.engine, "cap")
    rec.clauses = states
    rec.clause_phase = phase
    rec.engine.state.public_events.extend(events)
    frozen = side_talk(sid, {
        "action": "propose",
        "target": "kp",
        "terms": ui_terms("vote", "I1", "O2", "propose", "I4", "O2"),
    }, viewer="us")
    assert frozen.status_code == 409
    assert frozen.json()["error"] == "SLIP_TARGET_CLOSED"


# ---------------------------------------------------------------------------
# 4. 投影与 openapi：界面读的字段一个都不少
# ---------------------------------------------------------------------------
def test_openapi_and_state_lock_the_fields_the_ui_reads():
    schema = api.app.openapi()
    request_props = schema["components"]["schemas"]["SideTalkRequest"]["properties"]
    assert set(request_props) == {
        "action", "target", "slip_id", "terms", "party_id", "party",
        "base_version", "client_action_id",
    }
    link_props = schema["components"]["schemas"]["SideTalkLinkProjection"]["properties"]
    assert set(link_props) == {"a", "b", "state"}

    state = create()
    assert set(state["side_talk_links"]) == set()
    assert {"side_talk_links", "side_talks", "relationships", "relationships_incoming",
            "relationship_levels", "relationship_deltas", "clause"} <= set(state)
    # 图上的两档来自契约词表，前端不新增第三档。
    assert api.SIDE_TALK_LINK_STATES == ("negotiating", "closed")
    # 条款 id 与交易单的 terms.clause 同源：界面用 clause.states[].clause_id 填表单。
    ids = [item["clause_id"] for item in state["clause"]["states"]]
    assert ids == clause_flow.clause_ids(api.SESSIONS[state["session_id"]].engine.scenario)


# ---------------------------------------------------------------------------
# 5. W15：密使卡片（非模态）+ 复盘块 + 矩阵收口
# ---------------------------------------------------------------------------
def test_page_has_a_non_modal_envoy_card_outside_the_modal():
    html = (SELECT / "multiparty.html").read_text(encoding="utf-8")
    assert 'id="sideTalkEnvoy"' in html
    assert 'aria-label="密使卡片"' in html
    # 密使卡片必须**不在**弹窗里：它是页面级的非模态 aside，弹窗一开
    # `shouldDrive()` 就会停 AI，卡在弹窗里等于阻塞回合推进（PRD §9.4）。
    envoy = html.index('id="sideTalkEnvoy"')
    assert envoy < html.index('id="modalOverlay"'), "密使卡片不能画进弹窗"
    assert envoy > html.index('class="handoff-note"'), "密使卡片是页面级卡片，不是行动区里的按钮"
    # 底部定向选择器仍只服务公开定向发言（D27）。
    target_bar = html[html.index('id="targetBar"'):]
    assert "sideTalk" not in target_bar


def test_styles_cover_the_envoy_card_and_the_debrief_block():
    css = (SELECT / "multiparty-phase4.css").read_text(encoding="utf-8")
    for selector in (
        ".side-talk-envoy",
        ".side-talk-envoy-card",
        ".side-talk-envoy-note",
        ".side-talk-ignore",
        ".side-talk-debrief",
        ".side-talk-stats",
        ".side-talk-stat",
        ".side-talk-db-slip",
        ".side-talk-db-results",
        ".side-talk-result.is-honored",
        ".side-talk-result.is-broken",
        "#debriefMatrix .is-trust-flash",
    ):
        assert selector in css, selector
    # 非模态：固定定位的小卡片，层级高于底部目标条、低于 toast，不占满屏。
    envoy = css[css.index(".side-talk-envoy {"):css.index(".side-talk-envoy-card {")]
    assert "position: fixed" in envoy
    assert "z-index: 46" in envoy
    assert "inset: 0" not in envoy
    # 减动效下卡片不做入场动画（信息不变，只去掉动效）。
    tail = css[css.index("@media (prefers-reduced-motion: reduce)", css.index("阶段十一 W15")):]
    assert ".side-talk-envoy-card" in tail
    assert "animation: none" in tail


def test_core_exposes_the_w15_helpers():
    source = (SELECT / "multipartyCore.js").read_text(encoding="utf-8")
    for name in (
        "sideTalkEnvoys",
        "sideTalkDebriefView",
        "sideTalkStatsView",
        "sideTalkDebriefPairs",
    ):
        assert f"export function {name}" in source, name
    for constant in ("SIDE_TALK_RESULT_LABELS", "SIDE_TALK_TRIGGER_LABELS"):
        assert f"export const {constant}" in source, constant
    # 三统计只有一份算法在服务端；前端只格式化这四个数，不新增计数器。
    assert "conversion_rate" in source
    # 密使卡片只认服务端的 initiated_by，不在前端猜「是不是 AI 发起」。
    assert "initiatedBy === 'ai'" in source
    # 「不理」的后果写在卡片文案里，且没有倒计时（不读墙钟）。
    assert "不理 = 默认拒绝" in source
    assert "不阻塞回合推进" in source


def test_controller_wires_the_envoy_card_and_the_debrief_block():
    source = (SELECT / "multiparty.js").read_text(encoding="utf-8")
    # 卡片：在 paint() 里画；「不理」只记本地号，不发请求、不扣信任。
    assert "function paintSideTalkEnvoy" in source
    paint = source[source.index("function paint()"):source.index("function paintSession()")]
    assert "paintSideTalkEnvoy()" in paint
    ignore_start = source.index("function ignoreSideTalk")
    ignore = source[ignore_start:source.index("\n}", ignore_start)]
    for forbidden in ("api.sideTalk", "client_action_id", "base_version"):
        assert forbidden not in ignore, f"「不理」不能发请求：{forbidden}"
    assert "dismissed" in ignore
    # 非模态：画卡片的过程里不 openModal、不 stopDriver。
    card = source[source.index("function paintSideTalkEnvoy"):source.index("function ignoreSideTalk")]
    for modal in ("openModal(", "stopDriver("):
        assert modal not in card, f"密使卡片不能夺走弹窗 / 停掉推进：{modal}"
    # 四种处置：接受 / 还价 / 拒绝 / 不理。
    for action in ("side-talk-accept", "side-talk-counter", "side-talk-reject", "side-talk-ignore"):
        assert f'"{action}"' in card or f'"{action}"' in source, action
    # 复盘块：条款收口之后、完整矩阵之前；三统计 + 双方结果 + 信任定位都在。
    debrief = source[source.index("function paintDebrief()"):source.index("async function openGallery()")]
    assert "sideTalkDebriefHTML(payload)" in debrief
    assert debrief.index("clauseDebriefHTML") < debrief.index("sideTalkDebriefHTML") < debrief.index("fullRelationshipMatrixHTML")
    assert 'id="debriefSideTalk"' in source
    assert 'data-action="locate-trust"' in source
    assert 'id="debriefMatrix"' in source
    assert "sideTalkStatsView" in source and "sideTalkDebriefPairs" in source


def test_debrief_ledger_and_stats_carry_what_the_block_renders():
    """复盘块读的每个字段都能从 `/debrief` 的投影里拿到，且判定流水形状够用。"""
    state = create()
    sid = state["session_id"]
    terms = ui_terms("vote", "I1", "O2", "propose", "I4", "O2")
    proposed = side_talk(sid, {"action": "propose", "target": "cn", "terms": terms})
    assert proposed.status_code == 200, proposed.text
    slip = proposed.json()["side_talks"][0]
    # 接受后再由 cn 拒绝不可能（终态），这里用「接受」那张单演示复盘行需要的字段。
    accepted = side_talk(sid, {"action": "accept", "slip_id": slip["id"]}, viewer="cn")
    assert accepted.status_code == 200, accepted.text

    rec = api.SESSIONS[sid]
    ledger = api.side_talk_ledger(rec)
    assert len(ledger) == 1
    entry = ledger[0]
    # 复盘行要渲染的东西：双方是谁、谁发起、建单轮次、双方义务、双方结果、判定流水。
    for key in (
        "id", "status", "initiated_by", "proposer", "counterparty", "global_round_created",
        "terms", "obligation_results", "settlements", "reject_reason",
    ):
        assert key in entry, key
    assert entry["status"] == "accepted"
    assert set(entry["terms"]) == {"proposer_owes", "counterparty_owes"}
    assert set(entry["obligation_results"]) == {"proposer", "counterparty"}

    # 一条判定流水：UI 分别展示双方结果、判定事件与信任变化前后值。
    judgment = {
        "slip_id": entry["id"],
        "side": "proposer",
        "obligor": entry["proposer"],
        "other": entry["counterparty"],
        "clause_id": "I1",
        "option": "O2",
        "result": "honored",
        "trigger": "ballot_settle",
        "global_round": 3,
        "ballot_id": "ballot-I1-v1",
        "proposal_version": 1,
        "note": "按约投赞成，条款未通过不影响判定",
    }
    settled = api.apply_settlement_trust(
        [entry],
        [judgment],
        relationships=api.initial_relationships(SIX, {}),
        relationship_changes=[],
        actors=SIX,
        global_round=3,
    )
    settlement = settled["side_talks"][0]["settlements"][0]
    assert settlement["observer"] == "cn" and settlement["target"] == "kp"
    assert settlement["before"] == 50 and settlement["after"] == 52
    assert settlement["trigger"] == "ballot_settle"
    assert settlement["result"] == "honored"
    assert settlement["global_round"] == 3

    stats = api.side_talk_stats(rec.side_talks)
    assert set(stats) == {"initiated", "accepted", "conversion_rate", "broken"}
    assert stats == {"initiated": 1, "accepted": 1, "conversion_rate": 1.0, "broken": 0}


def test_relation_matrix_switches_to_the_complete_matrix_at_terminal():
    """SituationPanel 的矩阵三点：无「未观测」、其他格无精确值、终局切完整矩阵。"""
    source = (COMPONENTS / "SituationPanel.js").read_text(encoding="utf-8")
    # 界面字面量里没有「未观测」，也没有「暂无等级」这种伪等级（注释里提到不算）。
    assert "'未观测'" not in source
    assert "'暂无等级'" not in source
    # 终局完整矩阵：显式 `complete` 或「值全是对象」的 N×N 都能切换。
    assert "function isCompleteMatrix" in source
    assert "complete = null" in source
    assert "rel-complete" in source
    assert "终局复盘：完整精确数值矩阵" in source
    # 其他主体之间只读 levels 派生的 levelLabel（不读 relationships / incoming，也不写数值）。
    other_branch = source[source.index("if (!related)"):source.index("const value = row.party_id === viewer")]
    assert "levelLabel" in other_branch
    assert "relationships" not in other_branch and "incoming" not in other_branch
    assert "rel-value" not in other_branch
    assert "无等级数据" in other_branch
    # 自己一行 / 一列：精确值 + 本次增减，方向不取反。
    assert "row.party_id === viewer ? relationships?.[col.party_id] : incoming?.[row.party_id]" in source
    # 矩阵格带 observer→target，复盘块能据此定位信任变化。
    assert 'data-rel-from="' in source and 'data-rel-to="' in source

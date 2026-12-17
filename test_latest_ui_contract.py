from pathlib import Path


ROOT = Path(__file__).resolve().parent
UI = ROOT / "UI" / "Diplomat-多边谈判"


def test_latest_ui_preserves_original_file_open_bundle():
    html = (UI / "index.html").read_text(encoding="utf-8")
    # 允许带 ?v= 缓存版本号（静态服务下 app.js 会缓存，index 会跟着 bump）。
    assert '<script src="js/app.js' in html
    assert 'src="js/index-object.js"' in html
    assert '<script type="module"' not in html
    assert "36-server-integration.css" not in html


def test_latest_ui_keeps_original_renderer_and_assets():
    source = (UI / "js" / "app.js").read_text(encoding="utf-8")
    assert "window.__diplomat" in source
    assert "renderTargetBar" in source
    assert (UI / "assets" / "favicon.png").is_file()
    assert (UI / "js" / "index-object.js").is_file()
    assert (UI / "js" / "topbar-tools.js").is_file()


def test_latest_ui_target_bar_only_shown_for_probe():
    """发言对象只对试探卡有规则意义：其余行动卡选中时不应常驻桌下。"""
    source = (UI / "js" / "index-object.js").read_text(encoding="utf-8")
    assert "function syncVisibility" in source
    assert 'ids[0] === "probe"' in source
    assert "bar.style.display" in source


def test_latest_ui_probe_all_does_not_fill_first_other():
    """试探发言对象 = 全场时不传 target，不能私自回填成第一个其他席位。"""
    bridge = (UI / "js" / "engine-bridge.js").read_text(encoding="utf-8")
    assert "if (target) payload.target = target;" in bridge
    assert "var probeTarget = target ||" not in bridge
    assert "delete body.card_payload;" in bridge


def test_latest_ui_total_rounds_follow_clause_count_times_cap():
    """顶栏分母 / 终局轮次：逐条款局用「条款数 × 每条款上限」，不再用案例包旧值 8。"""
    bridge = (UI / "js" / "engine-bridge.js").read_text(encoding="utf-8")
    assert "function clauseTotalRounds" in bridge
    assert "st.scenario.max_rounds = totalRounds" in bridge

    source = (ROOT / "frontend" / "src" / "domain" / "rounds.js").read_text(encoding="utf-8")
    assert "clauses * perClause" in source
    mapper = (ROOT / "frontend" / "src" / "domain" / "serverMap.js").read_text(encoding="utf-8")
    assert "totalRoundsOf" in mapper


def test_latest_ui_pauses_ai_progress_for_intro_briefing_and_event_cards():
    """开场简报 / 角色卡、突发事件卡出现时 AI 不抢跑，关掉后自动续推。"""
    bridge = (UI / "js" / "engine-bridge.js").read_text(encoding="utf-8")
    assert "function progressionBlocked" in bridge
    assert 'document.getElementById("diplomat-intro")' in bridge
    assert 'document.querySelector(".ec-overlay")' in bridge
    assert "function hasUnshownEvents" in bridge
    assert 'window.addEventListener("diplomat:intro-done"' in bridge
    assert "blocked: progressionBlocked" in bridge

    multi_app = (UI / "js" / "app.js").read_text(encoding="utf-8")
    assert "applyState:(s)=>{c.applyServerState(s),da(),de()}" in multi_app
    assert 'if(Ce.isOpen()||document.getElementById("diplomat-intro")){tt();return}' in multi_app

    single_app = (ROOT / "UI" / "Diplomat-单文件版" / "js" / "app.js").read_text(encoding="utf-8")
    assert 'if(Ce.isOpen()||document.getElementById("diplomat-intro")){tt();return}' in single_app

    controls = (UI / "js" / "engine-controls.js").read_text(encoding="utf-8")
    assert "bridge.blocked()" in controls


def test_latest_ui_relationship_matrix_uses_server_pairwise_trust():
    source = (UI / "js" / "app.js").read_text(encoding="utf-8")
    assert "relationships:c.relationships,incoming:c.relationships_incoming" in source
    assert "levels:c.relationship_levels,deltas:c.relationship_deltas" in source
    assert 'delta>0?`+${delta}`:delta' in source
    assert "--rel-count:${e.length}" in source
    assert "rel-related" in source
    assert "is-positive" in source and "is-negative" in source
    assert '<span class="rel-pill">成对信任</span>' not in source
    assert "rel-unobserved" not in source
    assert "function Ko(" not in source
    assert 'new URLSearchParams(location.search).get("api")' in source
    assert "server:c.state.server" in source

    stable = (ROOT / "frontend" / "select" / "multiparty.js").read_text(encoding="utf-8")
    assert "state?.relationships" in stable
    assert "state?.relationships_incoming" in stable
    assert "state?.relationship_levels" in stable
    assert "state?.relationship_deltas" in stable
    assert "relationship-delta" in stable
    assert "row.party_id === viewer || col.party_id === viewer" in stable
    assert "不使用公开指数代替双方信任" in stable
    assert "fullRelationshipMatrixHTML(detail.relationships)" in stable

    component = (ROOT / "frontend" / "src" / "components" / "SituationPanel.js").read_text(encoding="utf-8")
    assert "parties: server.seats || []" in component
    assert "relationships: server.relationships" in component
    assert "incoming: server.relationships_incoming" in component
    assert "levels: server.relationship_levels" in component
    assert "deltas: server.relationship_deltas" in component
    assert "rel-delta" in component
    assert "function relationMatrix(" not in component
    main = (ROOT / "frontend" / "src" / "main.js").read_text(encoding="utf-8")
    assert "server: store.state.server" in main
    assert "base: sessionParams.get('api') || DEFAULT_BASE" in main
    assert "relationships: detail.relationships || null" in main

    for report in (
        ROOT / "frontend" / "loading page" / "index.html",
        ROOT / "UI" / "loading page" / "index.html",
    ):
        if report.is_file():
            page = report.read_text(encoding="utf-8")
            assert "applyRelationships(data)" in page
            assert "data.relationships" in page


def test_single_file_table_is_wired_to_engine():
    """双边牌桌（目录版与单文件产物）走同一套 3.1 引擎桥接。"""
    single_dir = ROOT / "UI" / "Diplomat-单文件版"
    multi_dir = ROOT / "UI" / "Diplomat-多边谈判"
    html = (single_dir / "index.html").read_text(encoding="utf-8")
    for name in ("engine-bridge.js", "engine-controls.js", "exchange-mode.js"):
        assert 'src="js/%s' % name in html
        assert (single_dir / "js" / name).read_text(encoding="utf-8") == (
            multi_dir / "js" / name
        ).read_text(encoding="utf-8")

    app = (single_dir / "js" / "app.js").read_text(encoding="utf-8")
    assert "applyState:(s)=>{c.applyServerState(s),da(),de()}" in app
    assert "finalize:()=>to()" in app
    assert "fe[a]=" in app  # 席位按 actor 注入，非 cn/us 双边局也不缺席位
    assert 'new URLSearchParams(location.search).get("api")' in app

    bundle = (ROOT / "UI" / "Diplomat-单文件版.html").read_text(encoding="utf-8")
    assert "window.__engineBridge" in bundle
    assert "window.__engineControls" in bundle
    assert "EXCHANGE_ID" in bundle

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

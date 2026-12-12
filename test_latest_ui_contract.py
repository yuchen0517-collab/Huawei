from pathlib import Path


ROOT = Path(__file__).resolve().parent
UI = ROOT / "UI" / "Diplomat-多边谈判"


def test_latest_ui_preserves_original_file_open_bundle():
    html = (UI / "index.html").read_text(encoding="utf-8")
    assert '<script src="js/app.js"></script>' in html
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

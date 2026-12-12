const params = new URLSearchParams(location.search);
const caseId = params.get('case') || '';
const viewer = params.get('player') || '';
const apiBase = params.get('api') || 'http://127.0.0.1:8765';
const root = document.getElementById('briefing');
const enterButtons = [document.getElementById('enterButton'), document.getElementById('enterButtonTop')];

const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const list = items => (items || []).map(item => `<li>${escapeHTML(item)}</li>`).join('');

function highlightHTML(text, phrases) {
  const value = String(text || '');
  const ranges = [];
  (phrases || []).forEach(phrase => {
    if (!phrase) return;
    let from = 0;
    for (;;) {
      const at = value.indexOf(phrase, from);
      if (at < 0) break;
      ranges.push([at, at + phrase.length]);
      from = at + phrase.length;
    }
  });
  ranges.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  let cursor = 0;
  let html = '';
  ranges.forEach(([start, end]) => {
    if (start < cursor) return;
    html += escapeHTML(value.slice(cursor, start));
    html += `<mark>${escapeHTML(value.slice(start, end))}</mark>`;
    cursor = end;
  });
  return html + escapeHTML(value.slice(cursor));
}

function sourceHTML(source) {
  const id = escapeHTML(source.source_id || '');
  return `<div class="source"><button class="source-button" type="button" aria-expanded="false">${id} · ${escapeHTML(source.name || '未命名材料')}<br><small>${escapeHTML(source.issuer || '')} · ${escapeHTML(source.published_at || '')} · ${escapeHTML(source.confidence || '')} 级</small></button><div class="source-detail"><p>${escapeHTML(source.quote || '无摘录')}</p><p>${escapeHTML(source.locator || '')}</p><a href="${escapeHTML(source.url || '#')}" target="_blank" rel="noreferrer">查看一手来源 ↗</a></div></div>`;
}

function issuesHTML(issues) {
  return (issues || []).map(issue => `<div class="issue-row"><span>${escapeHTML(issue.name || issue.issue_id)}</span><b>${escapeHTML(issue.type === 'numeric' ? `${issue.initial ?? '—'} ${issue.unit || ''}` : (issue.options || []).find(option => option.option_id === issue.initial)?.label || issue.initial || '—')}</b><small>${escapeHTML(issue.description || '')}</small></div>`).join('') || '<p>条款资料待补充。</p>';
}

function partyHTML(party) {
  const own = party.party_id === viewer;
  const pub = party.public || {};
  const quotes = (pub.key_quotes || []).map(quote => `<p class="quote">“${escapeHTML(quote.text || quote)}”</p>`).join('');
  return `<article class="card party-card${own ? ' is-viewer' : ''}">${own ? '<span class="party-tag">你的席位</span>' : ''}<h3>${escapeHTML(party.name || party.party_id)}</h3><p>${escapeHTML(pub.institution || '')}</p><p>${highlightHTML(pub.position, pub.position_highlights)}</p><p><strong>风格：</strong>${escapeHTML(pub.style || '—')}</p>${pub.public_constraints?.length ? `<ul class="public-constraints">${list(pub.public_constraints)}</ul>` : ''}${quotes}</article>`;
}

function privateHTML(party) {
  const secret = party?.private;
  if (!secret) return '';
  const goals = (secret.goals || []).map(goal => `${goal.issue_id} → ${goal.target}（权重 ${goal.weight}）`).join('\n');
  const redlines = (secret.redlines || []).map(line => `${line.issue_id} ${line.op} ${Array.isArray(line.value) ? line.value.join('/') : line.value}${line.hard ? '（硬）' : '（软）'}：${line.reason || ''}`).join('\n');
  return `<section class="card private-card"><h3>我方机密页 · 仅 ${escapeHTML(viewer.toUpperCase())} 可见</h3><dl><dt>目标 / 权重</dt><dd><pre>${escapeHTML(goals || '—')}</pre></dd><dt>优先顺序</dt><dd>${escapeHTML((secret.priority_ranking || []).join(' → ') || '—')}</dd><dt>红线</dt><dd><pre>${escapeHTML(redlines || '—')}</pre></dd><dt>BATNA</dt><dd>${escapeHTML(secret.batna?.description || '—')}</dd><dt>隐藏任务</dt><dd>${escapeHTML(secret.hidden_task || '—')}</dd><dt>胜负条件</dt><dd>${escapeHTML(secret.win_condition || '—')}</dd></dl></section>`;
}

function enterTable() {
  const request = JSON.parse(localStorage.getItem('neg-request') || '{}');
  const query = new URLSearchParams({
    case: caseId,
    player: viewer,
    topic: caseId,
    topicTitle: request.topic || '',
    mode: params.get('mode') || request.joinMode || 'join',
    ai: params.get('ai') || request.aiMode || 'auto'
  });
  if (params.has('api')) query.set('api', apiBase);
  query.set('intro', '0');
  const latestTable = '../../UI/Diplomat-多边谈判/index.html';
  const sessionId = params.get('session');
  if (sessionId) {
    query.set('session', sessionId);
    location.href = `${latestTable}?${query}`;
    return;
  }
  query.set('next', latestTable);
  location.href = `../loading%20page/scenario%20loading.html?${query}`;
}

async function loadBriefing() {
  if (!caseId || !viewer) {
    root.innerHTML = '<div class="error"><strong>缺少案例或席位</strong><span>请返回案例库重新选择。</span></div>';
    return;
  }
  try {
    const response = await fetch(`${apiBase}/cases/${encodeURIComponent(caseId)}/briefing?viewer=${encodeURIComponent(viewer)}`);
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.detail || '简报读取失败');
    const ownParty = (data.parties || []).find(party => party.party_id === viewer);
    root.innerHTML = `<section class="hero"><div><div class="eyebrow">PRE-NEGOTIATION BRIEFING</div><h1>${escapeHTML(data.meta?.title || caseId)}</h1><div class="decision">${escapeHTML(data.meta?.decision_point || '')} · ${escapeHTML(data.meta?.timeframe || '')}</div></div><div class="seat-badge">当前视角：${escapeHTML(ownParty?.name || viewer)}</div></section>
      <h2 class="section-title">背景资料 <span>THREE CARDS</span></h2>
      <section class="background-grid"><article class="card"><h3>01 · 事件</h3><p>${escapeHTML(data.background || '')}</p><div class="timeline">${(data.timeline || []).map(item => `<div class="timeline-row"><time>${escapeHTML(item.date)}</time><span>${escapeHTML(item.event)} · ${escapeHTML(item.source_id || '')}</span></div>`).join('')}</div></article><article class="card"><h3>02 · 棋盘</h3>${issuesHTML(data.issues)}<p>表决规则：${escapeHTML(data.meta?.vote_rule?.mode || '—')} · 阈值 ${escapeHTML(data.meta?.vote_rule?.threshold ?? '—')}</p></article><article class="card"><h3>03 · 材料</h3>${(data.sources || []).map(sourceHTML).join('') || '<p>暂无精选材料。</p>'}</article></section>
      <h2 class="section-title">各方公开档案 <span>${(data.parties || []).length} SEATS</span></h2><section class="party-grid">${(data.parties || []).map(partyHTML).join('')}</section>${privateHTML(ownParty)}`;
    root.querySelectorAll('.source-button').forEach(button => button.addEventListener('click', () => button.setAttribute('aria-expanded', String(button.getAttribute('aria-expanded') !== 'true'))));
    document.getElementById('enterButton').disabled = false;
    document.getElementById('enterButtonTop').textContent = '进入谈判桌 →';
  } catch (error) {
    root.innerHTML = `<div class="error"><strong>简报不可用</strong><span>${escapeHTML(error.message)}</span><button id="retryBriefing" class="primary-button">重新读取</button></div>`;
    document.getElementById('retryBriefing').addEventListener('click', loadBriefing);
  }
}

document.getElementById('backButton').addEventListener('click', () => history.back());
enterButtons.forEach(button => button.addEventListener('click', enterTable));
loadBriefing();

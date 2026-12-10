const params = new URLSearchParams(location.search);
const apiBase = params.get('api') || 'http://127.0.0.1:8765';
const sessionId = params.get('session') || '';
const viewer = params.get('player') || '';
const caseId = params.get('case') || '';
const runMode = params.get('mode') === 'auto' ? 'auto' : 'join';
const $ = id => document.getElementById(id);

const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const optionOf = value => value && typeof value === 'object' ? value.option : value;

function reviewUrl() {
  const query = new URLSearchParams({ case: caseId, player: viewer, session: sessionId, mode: runMode });
  if (params.has('api')) query.set('api', apiBase);
  return `./briefing.html?${query}`;
}

function seatLabel(state, partyId) {
  return (state.seats || []).find(seat => seat.party_id === partyId)?.label || partyId;
}

function renderOrder(state) {
  const acted = new Set((state.action_history || []).filter(item => item.round === state.round).map(item => item.actor));
  $('speakerOrder').dataset.count = String((state.actors || []).length);
  $('speakerOrder').style.setProperty('--actor-count', Math.max(1, (state.actors || []).length));
  $('speakerOrder').innerHTML = (state.actors || []).map(actor => {
    const status = acted.has(actor) ? '已行动' : '等待';
    return `<li class="${acted.has(actor) ? 'done' : ''}"><span>${escapeHTML(seatLabel(state, actor))}</span><small>${actor === viewer ? '你 · ' : ''}${status}</small></li>`;
  }).join('') || '<li class="empty-row">服务端未返回发言顺序。</li>';
}

function renderSeats(state) {
  $('tableStage').dataset.seatCount = String((state.seats || []).length);
  $('seats').innerHTML = (state.seats || []).map((seat, index) => {
    const own = seat.party_id === viewer;
    const signed = Object.prototype.hasOwnProperty.call(state.signatures || {}, seat.party_id);
    const identity = own ? (runMode === 'auto' ? '自动席' : '你') : 'AI';
    return `<article class="seat seat-position-${index}${own ? ' is-player' : ''}" data-party="${escapeHTML(seat.party_id)}"><span>${String(index + 1).padStart(2, '0')}</span><strong>${escapeHTML(seat.label)}</strong><small>${identity} · ${signed ? `已签署 v${escapeHTML(state.signatures[seat.party_id])}` : '未签署'}</small></article>`;
  }).join('');
}

function renderSignatures(state) {
  const seats = state.seats || [];
  const signedCount = seats.filter(seat => Object.prototype.hasOwnProperty.call(state.signatures || {}, seat.party_id)).length;
  $('signatureCount').textContent = `${signedCount} / ${seats.length}`;
  $('signatureProgress').style.width = seats.length ? `${signedCount / seats.length * 100}%` : '0%';
  $('signatureList').innerHTML = seats.map(seat => {
    const signed = Object.prototype.hasOwnProperty.call(state.signatures || {}, seat.party_id);
    const vote = (state.votes || {})[seat.party_id];
    const voteLabel = { yes: '赞成', no: '反对', abstain: '弃权' }[vote] || '未表决';
    return `<li><span>${escapeHTML(seat.label)}</span><b>${signed ? `v${escapeHTML(state.signatures[seat.party_id])}` : '未签署'} · ${voteLabel}</b></li>`;
  }).join('') || '<li>暂无席位数据</li>';
  const rule = state.vote_rule || {};
  $('voteRule').textContent = `表决规则：${rule.mode || '—'} · 阈值 ${rule.threshold ?? '—'} · 结果以服务端为准`;
}

function impactHTML(impact) {
  const deltas = Object.entries(impact.deltas || {}).map(([key, value]) => `${key} ${Number(value) > 0 ? '+' : ''}${value}`).join(' · ');
  return `<span class="impact-line">${escapeHTML(impact.label || impact.role || '')}${deltas ? ` · ${escapeHTML(deltas)}` : ''}</span>`;
}

function renderEvents(state) {
  $('eventList').innerHTML = (state.events || []).map(event => `<li><time>R${String(event.round || 1).padStart(2, '0')}</time><div><strong>${escapeHTML(event.title || event.id)}</strong><p>${escapeHTML(event.text || '')}</p>${(event.impacts || []).map(impactHTML).join('')}</div></li>`).join('') || '<li class="empty-row"><span>暂无已结算事件。</span></li>';
}

function clauseLabel(clause, raw) {
  const value = optionOf(raw);
  if (value === undefined || value === null || value === '') return '未报价';
  if (clause.type === 'numeric') return `${value}${clause.unit ? ` ${clause.unit}` : ''}`;
  return clause.option_labels?.[value] || String(value);
}

function renderClauses(state) {
  const mine = state.my_offer?.offers || {};
  const theirs = state.opponent_offer?.offers || {};
  $('quoteVersion').textContent = `clauses · version ${state.version ?? 0}`;
  $('quoteRows').innerHTML = (state.clauses || []).map(clause => `<div class="quote-row"><strong>${escapeHTML(clause.name)}</strong><span>${escapeHTML(clauseLabel(clause, clause.initial))}</span><span>${escapeHTML(clauseLabel(clause, mine[clause.name]))}</span><span>${escapeHTML(clauseLabel(clause, theirs[clause.name]))}</span></div>`).join('') || '<p class="empty-note">服务端未返回条款。</p>';
}

function renderState(state) {
  $('tableError').hidden = true;
  $('caseTitle').textContent = state.scenario?.title || state.case_id || caseId;
  $('roundValue').textContent = `${state.round ?? '—'} / ${state.scenario?.max_rounds ?? '—'}`;
  $('phaseValue').textContent = `${state.phase || '—'} · ${state.status || '—'}`;
  $('aiModeValue').textContent = `${state.ai_mode || '—'} · ${state.mode || '—'}`;
  $('viewerValue').textContent = `seats · viewer=${state.viewer || viewer}`;
  $('textVersion').textContent = `状态版本 v${state.version ?? 0} · ${(state.clauses || []).length} 项条款`;
  $('openIssues').textContent = `待议条款 ${(state.open_issues || []).length} 项；共同文本、投票与结局只采用服务端结论。`;
  $('actionStatus').textContent = state.ending_id ? `终局 · ${state.ending_id}` : `剩余 ${state.action_points_left ?? '—'} 手`;
  $('actionHint').textContent = state.status === 'active' ? `当前视角 ${state.viewer || viewer}；行动接口在下一步接入。` : '本会话当前不可行动，请查看服务端状态或事件流。';
  $('matrixStatus').className = 'matrix-placeholder';
  $('matrixStatus').textContent = '当前 state 未提供 N×N 关系矩阵；等待 C 提供字段，前端不伪造关系值。';
  renderOrder(state);
  renderSeats(state);
  renderSignatures(state);
  renderEvents(state);
  renderClauses(state);
  document.title = `${state.scenario?.title || 'Diplomat'} · 多边谈判桌`;
}

async function loadState() {
  if (!sessionId || !viewer) {
    $('tableError').innerHTML = '缺少会话或席位，请从案例库重新建局。 <a href="./start.html">返回案例库</a>';
    $('tableError').hidden = false;
    return;
  }
  $('refreshButton').disabled = true;
  try {
    const response = await fetch(`${apiBase}/session/${encodeURIComponent(sessionId)}/state?viewer=${encodeURIComponent(viewer)}`);
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.detail || `状态读取失败（HTTP ${response.status}）`);
    renderState(data);
  } catch (error) {
    $('tableError').innerHTML = `${escapeHTML(error.message)} <button id="retryState" type="button">重新读取</button>`;
    $('tableError').hidden = false;
    $('retryState').addEventListener('click', loadState);
  } finally {
    $('refreshButton').disabled = false;
  }
}

$('reviewLink').href = reviewUrl();
$('refreshButton').addEventListener('click', loadState);
loadState();

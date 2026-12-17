const API_BASE = new URLSearchParams(location.search).get('api') || 'http://127.0.0.1:8765';
const HOME_PAGE = '../first%20page/first%20page%202.0.html';

window.goBack = () => {
  if (document.referrer && history.length > 1) history.back();
  else location.href = HOME_PAGE;
};

const $ = id => document.getElementById(id);
const state = { cases: [], selectedCase: null, playerSeat: null, joinMode: 'join', aiMode: 'auto' };
let toastTimer;

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

function toast(message) {
  const el = $('toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}

function selectableSeats(item) {
  return (item?.seats || []).filter(seat => seat.player_selectable);
}

function renderCases() {
  $('caseCount').textContent = `Cases · ${state.cases.length}`;
  $('topicList').innerHTML = state.cases.map(item => {
    const selected = state.selectedCase?.case_id === item.case_id;
    const seats = item.seats?.length || 0;
    const caseType = item.case_type_label || (item.type === 'open' ? '史料局·推演' : '史料局');
    const inferenceNote = caseType.includes('推演') ? '<span>基于真实史料的推演</span>' : '';
    return `<button class="topic-card${selected ? ' on' : ''}" data-id="${escapeHTML(item.case_id)}" aria-pressed="${selected}">
      <span class="tc-top"><span class="tc-title">${escapeHTML(item.title)}</span><span class="tc-tag">${seats} 席</span></span>
      <span class="tc-focus">${escapeHTML(item.summary || item.decision_point || '')}</span>
      <span class="case-meta"><b>${escapeHTML(caseType)}</b><span>${escapeHTML(item.timeframe || '')}</span><span>${Number(item.source_count) || 0} 条来源</span>${inferenceNote}</span>
    </button>`;
  }).join('');
}

function renderSeats() {
  const item = state.selectedCase;
  const seats = selectableSeats(item);
  $('seatScale').textContent = item ? `${item.seats?.length || 0} 个固定席位` : 'Fixed seats';
  $('rhCount').textContent = item ? `${state.playerSeat ? 1 : 0} / 1 已选择` : '等待选择案例';
  $('tiles').innerHTML = item ? seats.map(seat => {
    const selected = state.playerSeat === seat.party_id;
    return `<button class="tile${selected ? ' you' : ''}" data-code="${escapeHTML(seat.party_id)}" aria-pressed="${selected}">
      <span class="tile-names"><span class="tile-name">${escapeHTML(seat.label)}</span><span class="tile-code">${escapeHTML(seat.party_id.toUpperCase())}</span></span>
      <span class="tile-badge">${selected ? '你' : ''}</span>
    </button>`;
  }).join('') : '<p class="empty-note">案例席位将在这里显示。</p>';
  renderFoot();
}

function renderFoot() {
  const ready = Boolean(state.selectedCase && state.playerSeat);
  $('confirmBtn').disabled = !ready;
  if (!state.selectedCase) {
    $('sideHint').textContent = '先选案例，再从 case.seats 中选择你的席位';
    $('footHint').textContent = '先选择案例与席位，再查看谈判前简报';
  } else if (!state.playerSeat) {
    $('sideHint').textContent = `「${state.selectedCase.title}」有 ${state.selectedCase.seats?.length || 0} 个固定席位`;
    $('footHint').textContent = '案例已锁定 — 请选择一个席位';
  } else {
    const seat = selectableSeats(state.selectedCase).find(item => item.party_id === state.playerSeat);
    $('sideHint').textContent = `你代表：${seat?.label || state.playerSeat}；其余席位由 AI 扮演`;
    $('footHint').textContent = `${state.joinMode === 'auto' ? '自动推演' : '参与谈判'} · AI ${state.aiMode === 'auto' ? '自动检测' : state.aiMode === 'online' ? '在线' : '离线'}`;
  }
}

function selectCase(caseId) {
  const item = state.cases.find(entry => entry.case_id === caseId);
  if (!item) return;
  state.selectedCase = item;
  if (!selectableSeats(item).some(seat => seat.party_id === state.playerSeat)) state.playerSeat = null;
  renderCases();
  renderSeats();
}

async function loadCases() {
  $('confirmBtn').disabled = true;
  $('topicList').innerHTML = '<p class="empty-note">正在读取案例库…</p>';
  try {
    const response = await fetch(`${API_BASE}/cases`);
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.detail || '案例库未就绪');
    state.cases = (payload.cases || []).filter(item => item && item.case_id && Array.isArray(item.seats));
    if (!state.cases.length) throw new Error('案例库为空，未使用内置议题替代');
    renderCases();
    renderSeats();
  } catch (error) {
    state.cases = [];
    state.selectedCase = null;
    state.playerSeat = null;
    $('topicList').innerHTML = `<div class="case-error" role="alert"><strong>案例库未就绪</strong><span>${escapeHTML(error.message)}</span><button id="retryCases">重新读取</button></div>`;
    $('retryCases').addEventListener('click', loadCases);
    renderSeats();
  }
}

$('topicList').addEventListener('click', event => {
  const button = event.target.closest('.topic-card');
  if (button) selectCase(button.dataset.id);
});

$('tiles').addEventListener('click', event => {
  const button = event.target.closest('.tile');
  if (!button) return;
  state.playerSeat = button.dataset.code;
  renderSeats();
});

$('randomBtn').addEventListener('click', () => {
  const seats = selectableSeats(state.selectedCase);
  if (!seats.length) { toast('请先选择案例'); return; }
  state.playerSeat = seats[Math.floor(Math.random() * seats.length)].party_id;
  renderSeats();
});

$('clearBtn').addEventListener('click', () => {
  state.selectedCase = null;
  state.playerSeat = null;
  renderCases();
  renderSeats();
});

$('joinSelect').addEventListener('click', event => {
  const option = event.target.closest('.glide-select__option');
  if (!option) return;
  state.joinMode = option.dataset.value === 'auto' ? 'auto' : 'join';
  $('joinSelect').querySelectorAll('.glide-select__option').forEach(item => item.setAttribute('aria-selected', String(item === option)));
  $('joinValue').hidden = false;
  $('joinValue').textContent = state.joinMode === 'auto' ? '自动推演' : '参与谈判';
  $('joinSelect').querySelector('.glide-select__label').hidden = true;
  $('joinSelect').removeAttribute('data-empty');
  $('joinSelect').removeAttribute('data-open');
  $('joinMenu').dataset.state = 'closed';
  $('joinMenu').setAttribute('aria-hidden', 'true');
  $('joinTrigger').setAttribute('aria-expanded', 'false');
  renderFoot();
});

$('joinTrigger').addEventListener('click', () => {
  const open = $('joinSelect').hasAttribute('data-open');
  $('joinSelect').toggleAttribute('data-open', !open);
  $('joinTrigger').setAttribute('aria-expanded', String(!open));
  $('joinMenu').dataset.state = open ? 'closed' : 'open';
  $('joinMenu').setAttribute('aria-hidden', String(open));
});

$('aiMode').addEventListener('change', event => {
  state.aiMode = event.target.value;
  renderFoot();
});

$('confirmBtn').addEventListener('click', () => {
  if (!state.selectedCase || !state.playerSeat) return;
  const request = {
    caseId: state.selectedCase.case_id,
    playerSeat: state.playerSeat,
    topicId: state.selectedCase.case_id,
    topic: state.selectedCase.title,
    joinMode: state.joinMode,
    aiMode: state.aiMode,
    mode: state.joinMode
  };
  localStorage.setItem('neg-request', JSON.stringify(request));
  const query = new URLSearchParams({
    case: request.caseId,
    player: request.playerSeat,
    mode: request.joinMode,
    ai: request.aiMode,
    topicTitle: request.topic
  });
  if (new URLSearchParams(location.search).has('api')) query.set('api', API_BASE);
  location.href = `./briefing.html?${query}`;
});

loadCases();

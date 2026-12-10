/**
 * 多边桌 · 页面控制器（12/10 阶段四）
 * ============================================================
 * 负责：拉 /state、按 actors 顺序串行推进 AI 席、行动区提交 /action、
 * 定向发言选择器、表决 / 签署弹窗、终局 / 复盘 / 图鉴入口。
 *
 * 几条硬口径（来自改造说明 §3 / 阶段四）：
 *   · 定向发言只改下一条发言的接收对象；旧历史按每条的 target_party_id 渲染；
 *   · 每方每轮最多一手；AI 严格按 actors 顺序逐席推进，不并发写；
 *   · 投票 / 签署只调 /vote、/sign，结论、阈值、ending_id 全部读服务端；
 *   · 席位名、目标名、投票规则都从 /state.seats、/state.vote_rule 取名。
 */

import {
  ACTION_TYPE_LABELS,
  ALL_TARGET,
  actionHistoryRows,
  actionSignature,
  buildActionBody,
  clausePartyOffers,
  commonText,
  draftsFromClauses,
  driveDecision,
  indexRows,
  latestOffer,
  matchSeatOrder,
  myIndexDeltas,
  proposeRoleClause,
  seatLabel,
  seatStateLabel,
  shortLabel,
  signatureStats,
  targetLabel,
  targetPhrase,
  targetProblem,
  turnStatus,
  voteLabel,
  voteResultText,
  voteRuleText
} from './multipartyCore.js';
import { FlagAvatar } from './multipartyParties.js';
import {
  coachView,
  locateTarget
} from './multipartyCoach.js';
import {
  createVoiceService,
  eventSpeechText,
  eventVoiceId,
  lineForEnding,
  VOICE_LINE_TEXT,
  VOICE_LINES
} from './multipartyVoice.js';

const params = new URLSearchParams(location.search);
const apiBase = params.get('api') || 'http://127.0.0.1:8765';
const sessionId = params.get('session') || '';
const viewer = params.get('player') || '';
const caseId = params.get('case') || '';
const runMode = params.get('mode') === 'auto' ? 'auto' : 'join';

const $ = id => document.getElementById(id);
const esc = value => String(value ?? '').replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
})[character]);

const FAMILY_LABELS = {
  shaping: '报价塑造',
  clause_control: '条款控制',
  closing: '终局',
  info: '信息试探',
  procedure: '进程控制',
  stance: '立场表态'
};
const INDEX_LABELS = { interest: '利益', image: '形象', trust: '信任' };
const PHASE_LABELS = {
  bargaining: '磋商中',
  negotiating: '谈判中',
  active: '谈判中',
  opening: '开场',
  ended: '已终局'
};
/** 引擎通用终局类型：案例 endings[] 里可能没有对应条目，只影响展示名。 */
const ENDING_TYPE_LABELS = {
  FULL_AGREEMENT: '完整协议',
  PARTIAL_AGREEMENT: '部分协议',
  COALITION_AGREEMENT: '联合协议',
  DEADLOCK: '僵局',
  TIMEOUT: '超时',
  WALK_AWAY: '退出'
};
const ERROR_TEXT = {
  NETWORK_ERROR: '连不上后端；请确认 api.py 已启动，再点「刷新状态」。',
  TIMEOUT: '请求超时，服务端可能仍在处理；请刷新状态确认结果。',
  INVALID_ACTION: '行动被服务端拒绝。',
  INVALID_REQUEST: '请求字段不合法。',
  ROUND_LOCKED: '当前不是你可以行动的时刻。',
  VERSION_CONFLICT: '局面版本已变化，已按服务端最新状态刷新。',
  SESSION_BUSY: '会话正忙，请稍后重试。',
  MODEL_UNAVAILABLE: 'AI 模型暂不可用；服务端只会降级单个席位。',
  INVALID_PARTY: '席位不属于本局。',
  INVALID_VOTE: '投票值不合法。',
  AUTO_STATUS_ERROR: '自动推演状态异常，已停止推进。',
  PHASE_CLOSED: '本场谈判已结束。'
};

const app = {
  state: null,
  target: null,
  selectedCardId: null,
  drafts: {},
  dirty: new Set(),
  statement: '',
  busy: false,
  message: { text: '', tone: '' },
  voteFeedback: { text: '', tone: '' },
  driver: {
    paused: false,
    takenOver: false,
    inFlight: false,
    error: '',
    timer: null
  },
  modal: { open: false, kind: '', lastFocus: null },
  keys: { seats: '', clauses: '', cards: '', targets: '' },
  clauseKey: '',
  gallery: null,
  galleryPromise: null,
  debrief: null,
  debriefPromise: null,
  toastTimer: null,
  // 阶段五：教练 / 语音 / 预检
  coach: { collapsed: false, view: null, lastVersion: null },
  check: { blocked: false, body: null, errors: [], force: false },
  voice: { service: null, state: null, spokenEventIds: new Set(), bootLine: false },
  locateTimer: null
};

// ---------------------------------------------------------------------------
// 小工具
// ---------------------------------------------------------------------------

const seats = () => app.state?.seats || [];
const clauses = () => app.state?.clauses || [];
const clauseByName = name => clauses().find(clause => clause.name === name) || null;
const availableCards = () => app.state?.available_cards || [];
const selectedCard = () => availableCards().find(card => card.id === app.selectedCardId) || null;
const scenarioMeta = () => app.state?.scenario || {};
const myActor = () => app.state?.viewer || viewer;

function playerIdentity(seat) {
  if (!seat) return '';
  if (seat.ai_status === 'human' || seat.party_id === myActor()) return '你';
  if (seat.ai_status === 'offline') return 'AI 离线';
  if (seat.ai_status === 'online') return 'AI 在线';
  return 'AI';
}

function canActNow() {
  const state = app.state;
  if (!state || state.status !== 'active' || app.busy) return false;
  // 自动推演时只有「接管本席」之后才由玩家出牌；否则 AI 会同时抢同一手。
  if (runMode === 'auto' && !app.driver.takenOver) return false;
  if (!state.turn) return true;
  if (!state.turn.is_my_turn) return false;
  return true;
}

function canVoteNow() {
  const state = app.state;
  return Boolean(state && state.status === 'active' && !app.busy);
}

function showTableError(message) {
  const node = $('tableError');
  if (!node) return;
  node.innerHTML = `${esc(message)} <button type="button" data-action="retry-load">重新读取</button>`;
  node.hidden = false;
}

function hideTableError() {
  const node = $('tableError');
  if (node) node.hidden = true;
}

function showToast(message, ms = 2800) {
  const node = $('toast');
  if (!node) return;
  node.textContent = message;
  node.classList.add('show');
  clearTimeout(app.toastTimer);
  app.toastTimer = setTimeout(() => node.classList.remove('show'), ms);
}

function announce(message) {
  const node = $('liveStatus');
  if (node) node.textContent = message;
}

function setMessage(text, tone = '') {
  app.message = { text: text || '', tone };
  const node = $('actionMessage');
  if (!node) return;
  node.textContent = app.message.text;
  node.classList.toggle('is-error', tone === 'error');
  node.classList.toggle('is-ok', tone === 'ok');
}

function setVoteFeedback(text, tone = '') {
  app.voteFeedback = { text: text || '', tone };
}

function describeError(result) {
  const data = result?.data || {};
  if (data.detail) return data.detail;
  if (data.error && ERROR_TEXT[data.error]) return ERROR_TEXT[data.error];
  if (result?.status) return `请求失败（HTTP ${result.status}）。`;
  return '请求失败。';
}

function isBlank(value) {
  return value === undefined || value === null || value === '';
}

function commonValueLabel(clause, value) {
  if (isBlank(value)) return '未报价';
  if (clause.type === 'numeric') {
    return `${value}${clause.unit ? ` ${clause.unit}` : ''}`;
  }
  const label = clause.option_labels?.[value];
  return label ? `${value} · ${label}` : String(value);
}

// ---------------------------------------------------------------------------
// HTTP
// ---------------------------------------------------------------------------

async function request(path, { method = 'GET', body, idempotencyKey, timeout = 25000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const headers = { 'Content-Type': 'application/json' };
    if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
    const response = await fetch(`${apiBase}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal
    });
    const data = await response.json().catch(() => ({}));
    return { ok: response.ok, status: response.status, data };
  } catch (error) {
    const aborted = error && error.name === 'AbortError';
    return {
      ok: false,
      status: 0,
      data: {
        error: aborted ? 'TIMEOUT' : 'NETWORK_ERROR',
        detail: aborted
          ? `请求超时（${apiBase}）。`
          : `连不上后端（${apiBase}），请确认 api.py 已启动。`
      }
    };
  } finally {
    clearTimeout(timer);
  }
}

const api = {
  state: () => request(`/session/${encodeURIComponent(sessionId)}/state?viewer=${encodeURIComponent(viewer)}`),
  action: (body, key) => request(`/session/${encodeURIComponent(sessionId)}/action`, {
    method: 'POST', body, idempotencyKey: key, timeout: 45000
  }),
  autoStep: () => request(`/session/${encodeURIComponent(sessionId)}/auto_step`, { method: 'POST', timeout: 90000 }),
  vote: vote => request(`/session/${encodeURIComponent(sessionId)}/vote?viewer=${encodeURIComponent(viewer)}`, {
    method: 'POST',
    body: { party_id: myActor(), vote, base_version: app.state?.version }
  }),
  sign: () => request(`/session/${encodeURIComponent(sessionId)}/sign?viewer=${encodeURIComponent(viewer)}`, {
    method: 'POST',
    body: { party_id: myActor(), base_version: app.state?.version }
  }),
  debrief: () => request(`/session/${encodeURIComponent(sessionId)}/debrief`, { method: 'POST', timeout: 60000 }),
  gallery: () => request(`/cases/${encodeURIComponent(caseId || app.state?.case_id || '')}/gallery`),
  // 只读合法行动检查：不扣点、不推进版本、不写账本，与 /action 同一套判定。
  checkMove: body => request(`/session/${encodeURIComponent(sessionId)}/check_move`, {
    method: 'POST', body, timeout: 20000
  })
};

// ---------------------------------------------------------------------------
// 本地持久化：发言对象 / 幂等号 / 图鉴解锁
// ---------------------------------------------------------------------------

const targetKey = () => `mp-target:${sessionId}`;

function readTarget() {
  try {
    const raw = sessionStorage.getItem(targetKey());
    return raw && raw !== ALL_TARGET ? raw : null;
  } catch (_) {
    return null;
  }
}

function saveTarget() {
  try {
    if (app.target) sessionStorage.setItem(targetKey(), app.target);
    else sessionStorage.removeItem(targetKey());
  } catch (_) {}
}

function actionIdFor(signature) {
  const key = `mp-pending:${sessionId}`;
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) || 'null');
    if (saved && saved.signature === signature && saved.id) return saved.id;
  } catch (_) {}
  const id = `mp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  try {
    sessionStorage.setItem(key, JSON.stringify({ signature, id }));
  } catch (_) {}
  return id;
}

function clearActionId() {
  try {
    sessionStorage.removeItem(`mp-pending:${sessionId}`);
  } catch (_) {}
}

function galleryKey() {
  return `diplomat-gallery:${caseId || app.state?.case_id || ''}`;
}

function unlockedEndings() {
  try {
    const list = JSON.parse(localStorage.getItem(galleryKey()) || '[]');
    return new Set(Array.isArray(list) ? list.filter(item => typeof item === 'string') : []);
  } catch (_) {
    return new Set();
  }
}

function unlockEnding(endingId) {
  if (!endingId) return;
  try {
    const list = unlockedEndings();
    if (list.has(endingId)) return;
    list.add(endingId);
    localStorage.setItem(galleryKey(), JSON.stringify([...list]));
  } catch (_) {}
}

// ---------------------------------------------------------------------------
// 状态应用
// ---------------------------------------------------------------------------

function applyState(next, { initial = false } = {}) {
  if (!next || typeof next !== 'object') return;
  const previous = app.state;
  app.state = next;
  // 局面一推进，之前被 /check_move 拦下的那笔就过期了：不要拿旧结论吓玩家。
  if (previous && previous.version !== next.version) {
    app.check = { blocked: false, body: null, errors: [], detail: '', degraded: false };
  }

  const clauseNames = (next.clauses || []).map(clause => clause.name).join('|');
  if (!app.clauseKey || app.clauseKey !== clauseNames) {
    app.clauseKey = clauseNames;
    app.drafts = draftsFromClauses(next.clauses || []);
    app.dirty = new Set();
    app.statement = '';
    app.selectedCardId = null;
  }

  // 席位没变时不要重画目标条；目标失效就退回全场。
  if (targetProblem(next.seats || [], myActor(), app.target)) {
    app.target = null;
    saveTarget();
  }
  if (app.selectedCardId && !availableCards().some(card => card.id === app.selectedCardId)) {
    app.selectedCardId = null;
  }

  hideTableError();
  ensureLayout();
  paint();
  if (app.modal.open && app.modal.kind === 'vote') paintVoteModal();
  talkForState(previous, next, { initial });

  if (next.status === 'ended') {
    stopDriver();
    unlockEnding(next.ending_id);
    loadGallery().then(() => {
      paintEndingBanner();
      refreshEndingModal();
    });
    if (!initial && previous && previous.status !== 'ended') {
      openEndingModal();
    }
  }
}

// ---------------------------------------------------------------------------
// 布局骨架：只在席位 / 条款 / 卡池变化时重建，避免打字被整块重绘打断
// ---------------------------------------------------------------------------

function ensureLayout() {
  ensureSeats();
  ensureTargets();
  ensureQuoteRows();
  ensureCards();
}

function ensureSeats() {
  const key = seats().map(seat => `${seat.party_id}:${seat.label}`).join('|');
  if (key === app.keys.seats) return;
  app.keys.seats = key;
  const stage = $('tableStage');
  if (stage) stage.dataset.seatCount = String(seats().length);
  $('seats').innerHTML = seats().map((seat, index) => {
    const position = index % 6;
    const own = seat.party_id === myActor();
    const current = Boolean(seat.is_current);
    return `<article class="seat seat-position-${position}${own ? ' is-player' : ''}${current ? ' is-current' : ''}" data-party="${esc(seat.party_id)}">
      <span>${String(index + 1).padStart(2, '0')}</span>
      <strong>${esc(seat.label)}</strong>
      <small data-seat-status="${esc(seat.party_id)}">—</small>
    </article>`;
  }).join('');
}

function ensureTargets() {
  const key = seats().map(seat => `${seat.party_id}:${seat.label}`).join('|');
  if (key === app.keys.targets) return;
  app.keys.targets = key;
  const host = $('targetTabs');
  if (!host) return;
  const options = [{ id: ALL_TARGET, name: '全场' }].concat(
    seats()
      .filter(seat => seat.party_id !== myActor())
      .map(seat => ({ id: seat.party_id, name: shortLabel(seat.label) || seat.party_id }))
  );
  host.innerHTML = options.map(option => `<button type="button" class="target-tab" data-action="select-target" data-target="${esc(option.id)}" aria-pressed="false" title="${option.id === ALL_TARGET ? '对全场发言' : `对 ${esc(seatLabel(seats(), option.id))} 发言`}">
      ${FlagAvatar({ party: { id: option.id, name: option.name } })}
      <span class="target-tab-name">${esc(option.name)}</span>
    </button>`).join('');
}

function ensureQuoteRows() {
  const key = clauses().map(clause => [
    clause.name,
    clause.type,
    (clause.options || []).join(','),
    clause.unit || ''
  ].join(':')).join('|');
  if (key === app.keys.clauses) return;
  app.keys.clauses = key;
  const host = $('quoteRows');
  if (!host) return;
  if (!clauses().length) {
    host.innerHTML = '<p class="empty-note">服务端未返回条款。</p>';
    return;
  }
  host.innerHTML = clauses().map((clause, index) => {
    const draft = app.drafts[clause.name];
    const control = clause.type === 'numeric'
      ? `<input type="number" inputmode="numeric" data-clause-input="${esc(clause.name)}"
           min="${clause.range?.min ?? 0}" max="${clause.range?.max ?? 100}" step="${clause.range?.step ?? 1}"
           value="${esc(String(draft ?? clause.initial ?? ''))}" aria-label="${esc(clause.name)} 我方报价">
         <span class="offer-unit">${esc(clause.unit || '')}</span>`
      : `<select data-clause-input="${esc(clause.name)}" aria-label="${esc(clause.name)} 我方报价">
           ${(clause.options || []).map(option => `<option value="${esc(option)}"${String(draft ?? clause.initial) === String(option) ? ' selected' : ''}>${esc(clause.option_labels?.[option] || option)}</option>`).join('')}
         </select>`;
    return `<div class="quote-row" data-clause-row="${esc(clause.name)}">
      <span class="clause-name"><b>${esc(clause.name)}</b><small>第 ${String(index + 1).padStart(2, '0')} 项 · ${clause.type === 'numeric' ? '数值' : '枚举'}</small></span>
      <span class="common-value" data-clause-common="${esc(clause.name)}">—</span>
      <label class="offer-input">${control}</label>
      <div class="party-offers" data-party-offers="${esc(clause.name)}"></div>
    </div>`;
  }).join('');
}

function ensureCards() {
  const key = availableCards().map(card => card.id).join('|');
  if (key === app.keys.cards) return;
  app.keys.cards = key;
  const host = $('actionCards');
  if (!host) return;
  if (!availableCards().length) {
    host.innerHTML = '<p class="empty-note">服务端未返回可用卡牌。</p>';
    return;
  }
  host.innerHTML = availableCards().map(card => `<button type="button" class="card-chip" data-action="select-card" data-card-id="${esc(card.id)}" data-family="${esc(card.family || '')}" aria-pressed="false" title="${esc(card.name)}">
      <strong>${esc(card.name)}</strong>
      <small data-card-note="${esc(card.id)}">${esc(FAMILY_LABELS[card.family] || card.family || '')}</small>
    </button>`).join('');
}

// ---------------------------------------------------------------------------
// 绘制
// ---------------------------------------------------------------------------

function paint() {
  const state = app.state;
  if (!state) return;
  paintSession();
  paintTurnBanner();
  paintOrder();
  paintSeats();
  paintSharedText();
  paintSignatures();
  paintCoach();
  paintHistory();
  paintIndices();
  paintEvents();
  paintQuote();
  paintCards();
  paintTargets();
  paintMatrix();
  paintActionArea();
  paintAutoControls();
  paintVoiceControls();
}

function paintSession() {
  const state = app.state;
  const meta = scenarioMeta();
  $('caseTitle').textContent = meta.title || state.case_id || caseId || '—';
  $('roundValue').textContent = `${state.round} / ${meta.max_rounds ?? '—'}`;
  const phase = state.status === 'ended'
    ? '已终局'
    : PHASE_LABELS[state.phase] || state.phase || '—';
  $('phaseValue').textContent = `${phase} · ${state.status || '—'}`;
  const ai = state.mode === 'online' ? '在线' : state.mode === 'offline' ? '离线' : (state.mode || '—');
  $('aiModeValue').textContent = `${ai} · ${runMode === 'auto' ? '自动推演' : '参与谈判'}`;
  const status = turnStatus(state, seats());
  if (runMode === 'auto' && !app.driver.takenOver && state.status === 'active') {
    $('turnValue').textContent = 'AI 自动推演';
  } else {
    $('turnValue').textContent = status.phase === 'ended'
      ? '已终局'
      : status.phase === 'my-turn' ? '轮到你' : status.text.replace(/ · 第 \d+ 轮$/, '');
  }
}

function paintTurnBanner() {
  const state = app.state;
  const banner = $('turnBanner');
  if (!banner) return;
  const status = turnStatus(state, seats());
  banner.dataset.phase = status.phase;
  const title = $('turnBannerTitle');
  const note = $('turnBannerNote');
  const action = $('turnBannerAction');
  const ending = endingInfo();

  if (status.phase === 'ended') {
    title.textContent = `终局 · ${ending?.title || state.ending_id || '已结束'}`;
    note.textContent = state.ending_id ? `ending_id ${state.ending_id} · 复盘与图鉴可在下方打开` : '服务端已结束本场谈判。';
    if (action) {
      action.hidden = false;
      action.textContent = '查看复盘';
      action.dataset.action = 'open-debrief';
    }
    return;
  }
  if (status.phase === 'my-turn') {
    if (runMode === 'auto' && !app.driver.takenOver) {
      title.textContent = '自动推演中 · 轮到你这一席';
      note.textContent = `第 ${state.round} 轮 · AI 会替你出手；点「接管本席」可自己出牌。`;
      if (action) {
        action.hidden = false;
        action.textContent = '接管本席';
        action.dataset.action = 'toggle-takeover';
      }
      return;
    }
    title.textContent = state.turn ? '轮到你发言' : '双边谈判';
    note.textContent = `第 ${state.round} 轮 · 本次发言：${targetPhrase(seats(), app.target)} · 剩余行动点 ${state.action_points_left ?? 0}/${state.action_points ?? 1}`;
    if (action) action.hidden = true;
    return;
  }
  title.textContent = status.text;
  note.textContent = status.step
    ? `${status.step} · AI 按固定顺序串行推进，你可以先选好策略卡与发言对象`
    : 'AI 按发言顺序串行推进';
  if (action) {
    action.hidden = runMode === 'auto' && app.driver.takenOver;
    action.textContent = app.driver.paused ? '继续 AI 推进' : '暂停 AI 推进';
    action.dataset.action = 'toggle-auto';
  }
}

function paintOrder() {
  const host = $('speakerOrder');
  if (!host) return;
  const multipart = Boolean(app.state?.turn);
  const ordered = matchSeatOrder(seats(), app.state?.turn?.order || []);
  host.dataset.count = String(ordered.length);
  host.style.setProperty('--actor-count', String(Math.max(1, ordered.length)));
  host.innerHTML = ordered.map(seat => {
    const current = Boolean(seat.is_current);
    const done = Boolean(seat.has_acted);
    const status = multipart ? (current ? '当前' : done ? '已行动' : '等待') : '席位';
    return `<li class="${current ? 'current' : done ? 'done' : ''}"><span>${esc(seat.label)}</span><small>${playerIdentity(seat)} · ${status}</small></li>`;
  }).join('') || '<li class="empty-row">服务端未返回发言顺序。</li>';
}

function paintSeats() {
  const multipart = Boolean(app.state?.turn);
  seats().forEach(seat => {
    const node = document.querySelector(`[data-seat-status="${CSS.escape(seat.party_id)}"]`);
    if (!node) return;
    const parts = [playerIdentity(seat)];
    if (multipart) {
      parts.push(seatStateLabel(seat));
      if (seat.offer_version) parts.push(`报价 v${seat.offer_version}`);
    } else {
      parts.push(seat.signed ? '已签署' : '未签署');
      if (seat.vote) parts.push(voteLabel(seat.vote));
    }
    node.textContent = parts.filter(Boolean).join(' · ');
    const article = node.closest('.seat');
    if (article) {
      article.classList.toggle('is-current', Boolean(seat.is_current));
      article.classList.toggle('is-player', seat.party_id === myActor());
    }
  });
}

function paintSharedText() {
  const state = app.state;
  const latest = latestOffer(state, seats());
  const meta = scenarioMeta();
  $('viewerValue').textContent = `seats · viewer=${state.viewer || viewer}`;
  $('textVersion').textContent = latest
    ? `文本 v${latest.version} · 由 ${seatLabel(seats(), latest.party)} 最新提案 · ${(state.clauses || []).length} 项条款`
    : `尚无报价版本 · 状态 v${state.version ?? 0} · ${(state.clauses || []).length} 项条款`;
  const open = state.open_issues || [];
  $('openIssues').textContent = open.length
    ? `待议 ${open.length} 项：${open.join('、')}`
    : '服务端未列出待议条款；协议结论仍以 /state 与表决结果为准。';
  if (meta.title) document.title = `${meta.title} · 多边谈判桌`;
}

function paintSignatures() {
  const state = app.state;
  const stats = signatureStats(state, seats());
  $('signatureCount').textContent = `${stats.signed} / ${stats.total}`;
  const bar = $('signatureProgress');
  if (bar) bar.style.width = `${stats.percent}%`;
  $('signatureList').innerHTML = stats.rows.map(row => `<li><span>${esc(row.label)}</span><b>${row.signed ? `已签署 v${esc(row.version)}` : '未签署'} · ${voteLabel(row.vote)}</b></li>`).join('') || '<li>暂无席位数据</li>';
  $('voteRule').textContent = voteRuleText(state.vote_rule, state.vote_tally);
  const status = $('voteStatus');
  if (status) {
    status.textContent = voteResultText(state);
    status.classList.toggle('is-ok', state.status === 'active' && Boolean(state.vote_tally?.remaining === 0 && state.vote_tally?.passed));
    status.classList.toggle('is-error', Boolean(state.vote_tally && state.vote_tally.cast === state.vote_tally.total && !state.vote_tally.passed));
  }
  const entry = $('voteEntry');
  if (entry) {
    entry.disabled = false;
    entry.textContent = state.status === 'ended' ? '查看表决结果' : '发起表决 / 查看表决';
  }
}

function paintHistory() {
  const host = $('actionHistory');
  if (!host) return;
  const rows = actionHistoryRows(app.state, seats(), myActor());
  const nearBottom = host.scrollTop + host.clientHeight >= host.scrollHeight - 24;
  host.innerHTML = rows.length ? rows.map((row, index) => `<li class="history-row${row.self ? ' is-self' : ''}">
      <div class="history-head">
        <span class="history-speaker">${esc(row.actorShort)}</span>
        ${row.self ? '<span class="history-badge">我方</span>' : ''}
        <span class="history-target">${esc(row.targetText)}</span>
        <span class="history-meta">第 ${String(row.round).padStart(2, '0')} 轮 · ${esc(row.actionLabel)}</span>
        <button type="button" class="speech-tts" data-action="speak-row" data-kind="history" data-index="${index}" title="朗读这条发言" aria-label="朗读第 ${row.round} 轮 ${esc(row.actorShort)} 的发言">🔊</button>
      </div>
      <p class="history-text">${esc(row.message || '（未填写公开声明）')}</p>
    </li>`).join('') : '<li class="empty-row">本场还没有公开行动。</li>';
  if (nearBottom) host.scrollTop = host.scrollHeight;
}

function paintIndices() {
  const host = $('indexSummary');
  if (!host) return;
  const mine = app.state?.indices?.[myActor()] || {};
  const deltas = myIndexDeltas(app.state);
  const cells = ['interest', 'image', 'trust'].map(key => {
    const row = deltas[key];
    const delta = row && Number.isFinite(Number(row.delta)) ? Number(row.delta) : null;
    const deltaText = delta === null ? '' : `本轮 ${delta > 0 ? '+' : ''}${delta}`;
    return `<div class="index-cell"><span>${INDEX_LABELS[key]}</span><strong>${Math.round(Number(mine[key]) || 0)}</strong><small>${esc(deltaText)}</small></div>`;
  }).join('');
  host.innerHTML = cells;
}

function paintEvents() {
  const host = $('eventList');
  if (!host) return;
  const events = app.state?.events || [];
  host.innerHTML = events.length ? events.map((event, index) => {
    const impacts = (event.impacts || []).map(impact => {
      const deltas = Object.entries(impact.deltas || {})
        .map(([key, value]) => `${INDEX_LABELS[key] || key} ${Number(value) > 0 ? '+' : ''}${value}`)
        .join(' · ');
      return `<span class="impact-line">${esc(impact.label || impact.role || '')}${deltas ? ` · ${esc(deltas)}` : ''}</span>`;
    }).join('');
    return `<li><time>R${String(event.round || 1).padStart(2, '0')}</time><div><strong>${esc(event.title || event.id)}</strong><p>${esc(event.text || '')}</p>${impacts}</div>
      <button type="button" class="speech-tts event-speech" data-action="speak-row" data-kind="event" data-index="${index}" title="朗读这张事件卡" aria-label="朗读事件 ${esc(event.title || event.id)}">🔊</button></li>`;
  }).join('') : '<li class="empty-row"><span>暂无已结算事件。</span></li>';
}

function paintQuote() {
  const state = app.state;
  const common = commonText(state, seats());
  const selected = selectedCard();
  const rows = state ? clauses() : [];
  rows.forEach(clause => {
    const row = document.querySelector(`[data-clause-row="${CSS.escape(clause.name)}"]`);
    if (!row) return;
    const commonNode = row.querySelector('[data-clause-common]');
    if (commonNode) commonNode.textContent = commonValueLabel(clause, common.values[clause.name]);
    const chips = clausePartyOffers(state, clause.name, seats(), myActor());
    const chipHost = row.querySelector('[data-party-offers]');
    if (chipHost) {
      chipHost.innerHTML = chips.map(chip => `<span class="party-chip" title="${esc(seatLabel(seats(), chip.party))} · 版本 v${chip.version}"><b>${esc(shortLabel(seatLabel(seats(), chip.party)))}</b>${esc(commonValueLabel(clause, chip.value))}<i>v${chip.version}</i></span>`).join('');
    }
    row.classList.toggle('is-dirty', app.dirty.has(clause.name));
    row.classList.toggle('needs-clause', Boolean(selected?.target_clause === clause.name && !app.dirty.has(clause.name)));
  });
  $('quoteVersion').textContent = `clauses · 状态 v${state?.version ?? 0}${common.version ? ` · 文本 v${common.version}` : ''}`;
  $('quoteCommon').textContent = common.party
    ? `共同文本：v${common.version} · 由 ${seatLabel(seats(), common.party)} 最新提案（服务端 /state.offers）`
    : '共同文本：尚无任何一方报价，下表显示场景初始值。';
  $('quoteFoot').textContent = `已改 ${app.dirty.size} 条 · 只提交你改动过的条款；未改动的不会写进报价。`;
}

function paintCards() {
  availableCards().forEach(card => {
    const button = document.querySelector(`[data-card-id="${CSS.escape(card.id)}"]`);
    if (!button) return;
    button.disabled = !card.available || !canActNow();
    button.setAttribute('aria-pressed', String(card.id === app.selectedCardId));
    const note = button.querySelector('[data-card-note]');
    if (note) {
      const types = (card.action_types || []).map(type => ACTION_TYPE_LABELS[type] || type).join(' / ');
      note.textContent = card.available
        ? [FAMILY_LABELS[card.family] || card.family, types].filter(Boolean).join(' · ')
        : card.reason || '不可用';
    }
    button.title = card.available
      ? `${card.name}${card.target_clause ? ` · 必须写入「${card.target_clause}」` : ''}`
      : `${card.name} · ${card.reason || '不可用'}`;
  });
}

function paintTargets() {
  const host = $('targetTabs');
  if (!host) return;
  [...host.querySelectorAll('[data-target]')].forEach(button => {
    const value = button.dataset.target;
    const active = value === ALL_TARGET ? !app.target : app.target === value;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
    button.disabled = app.state?.status === 'ended';
  });
  const hint = $('targetHint');
  if (hint) hint.textContent = targetPhrase(seats(), app.target);
}

function paintMatrix() {
  const host = $('matrixBody');
  if (!host) return;
  const state = app.state;
  const rows = indexRows(state, seats());
  $('matrixStatus').textContent = `${rows.length} 席 · 只读 /state.indices`;
  const rel = state?.relationships || state?.relation_matrix;
  const hasPairs = rel && typeof rel === 'object' && !Array.isArray(rel)
    && Object.values(rel).some(value => value && typeof value === 'object' && Object.keys(value).length);

  if (hasPairs) {
    const labels = seats();
    const head = labels.map(seat => `<th>${esc(shortLabel(seat.label))}</th>`).join('');
    const body = labels.map(row => `<tr><th>${esc(shortLabel(row.label))}</th>${labels.map(col => {
      if (row.party_id === col.party_id) return '<td>—</td>';
      const value = Number(rel[row.party_id]?.[col.party_id]);
      return `<td>${Number.isFinite(value) ? value : '—'}</td>`;
    }).join('')}</tr>`).join('');
    host.innerHTML = `<table class="matrix-table"><thead><tr><th>关系</th>${head}</tr></thead><tbody>${body}</tbody></table>`;
    return;
  }

  host.innerHTML = `<p class="matrix-note">服务端 state 未提供成对关系字段；下表是各方公开指数（只读），不在前端推算关系值。</p>
    <table class="matrix-table"><thead><tr><th>席位</th><th>利益</th><th>形象</th><th>信任</th></tr></thead><tbody>
      ${rows.map(row => `<tr><th>${esc(shortLabel(row.label))}</th>
        <td class="${row.party === myActor() ? 'is-self' : ''}">${row.interest}</td>
        <td class="${row.party === myActor() ? 'is-self' : ''}">${row.image}</td>
        <td class="${row.party === myActor() ? 'is-self' : ''}">${row.trust}<span class="matrix-bar" aria-hidden="true"><i style="width:${Math.max(0, Math.min(100, row.trust))}%"></i></span></td>
      </tr>`).join('')}
    </tbody></table>`;
}

function paintActionArea() {
  const state = app.state;
  const status = turnStatus(state, seats());
  const statusNode = $('actionStatus');
  if (statusNode) statusNode.textContent = state?.status === 'ended' ? '已终局' : status.phase === 'my-turn' ? '轮到你' : status.text.replace(/ · 第 \d+ 轮$/, '');

  const hint = $('actionHint');
  const card = selectedCard();
  if (hint) {
    if (!state) hint.textContent = '正在读取局面…';
    else if (state.status === 'ended') hint.textContent = '本场已结束；可以查看复盘与结局图鉴。';
    else if (state.turn && !state.turn.is_my_turn) hint.textContent = `当前是 ${seatLabel(seats(), state.turn.current)} 的回合；轮到你再提交。定向选择只影响下一条发言，不插队。`;
    else if (runMode === 'auto' && !app.driver.takenOver && state.turn?.is_my_turn) hint.textContent = '自动推演中：点「接管本席」后由你出牌；否则 AI 会替你在本人回合行动。';
    else if (card) hint.textContent = card.target_clause
      ? `「${card.name}」必须写入「${card.target_clause}」条款；选中时已替你填入一个可改的报价。`
      : `「${card.name}」可执行 ${(card.action_types || []).map(type => ACTION_TYPE_LABELS[type] || type).join(' / ')}。报价在左侧报价板填写。`;
    else hint.textContent = '选一张策略卡，或直接填写左侧报价后提交；公开声明会一起写入行动历史。';
  }

  const input = $('speechInput');
  if (input) {
    if (document.activeElement !== input && input.value !== app.statement) input.value = app.statement;
    input.disabled = !canActNow();
    const count = $('composerCount');
    if (count) count.textContent = `${(input.value || '').length} / 600`;
  }

  ['submitAction'].forEach(id => {
    const node = $(id);
    if (node) node.disabled = !canActNow() || app.busy;
  });
  const submit = $('submitAction');
  if (submit) submit.textContent = app.busy ? '提交中…' : '提交本轮';
  ['base-accept', 'base-reject', 'base-exit'].forEach(action => {
    const button = document.querySelector(`[data-action="${action}"]`);
    if (button) button.disabled = !canActNow();
  });

  paintTargets();
  paintCards();
  paintCheckState();
}

function paintAutoControls() {
  const host = $('autoControls');
  if (!host) return;
  const multipart = Boolean(app.state?.turn);
  const show = multipart || runMode === 'auto';
  host.hidden = !show;
  if (!show) return;
  const status = $('autoStatus');
  const toggle = $('autoToggle');
  const takeover = $('takeoverButton');
  const ended = app.state?.status !== 'active';
  let text = '';
  if (ended) text = '本场已终局，AI 推进已停止。';
  else if (app.driver.inFlight) text = 'AI 正在行动…';
  else if (app.driver.error) text = `AI 推进中断：${app.driver.error}`;
  else if (app.driver.paused) text = 'AI 推进已暂停。';
  else if (app.driver.takenOver) text = '已接管本席：轮到你时等待你出牌，其他席位照常推进。';
  else if (!multipart) text = '自动推演中：AI 推进双方（一手含双方回应）；可点「接管本席」自己出牌。';
  else if (app.state.turn.is_my_turn) text = runMode === 'auto' ? 'AI 将替你在本人回合行动；可点「接管本席」自己出牌。' : '轮到你出牌；AI 在你提交后继续推进。';
  else text = 'AI 正在按固定顺序串行推进。';
  if (status) status.textContent = text;
  if (toggle) {
    toggle.hidden = ended;
    toggle.disabled = app.driver.inFlight;
    toggle.textContent = app.driver.paused ? '继续 AI 推进' : '暂停 AI 推进';
  }
  if (takeover) {
    takeover.hidden = runMode !== 'auto' || ended;
    takeover.textContent = app.driver.takenOver ? '交还 AI' : '接管本席';
    takeover.disabled = app.busy || app.driver.inFlight;
  }
}

function paintEndingBanner() {
  paintTurnBanner();
}

// ---------------------------------------------------------------------------
// 教练建议（阶段五）：只渲染 /state.coach_advice，只可定位报价板
// ---------------------------------------------------------------------------

function coachEmptyHTML(view) {
  if (view.status === 'absent') {
    return '<p class="coach-empty">服务端未下发教练建议<span>只有本人席位视角才返回 coach_advice；本页不自行生成</span></p>';
  }
  if (view.status === 'pending') {
    return '<p class="coach-empty"><span><i class="coach-breath" aria-hidden="true"></i>本轮提交后异步生成</span><span>不占行动点、不改报价</span></p>';
  }
  if (view.status === 'failed') {
    return `<p class="coach-empty">${esc(view.meta)}<span>生成失败不影响谈判；可点「刷新建议」重试</span></p>`;
  }
  return '<p class="coach-empty">本轮暂无建议<span>服务端返回空数组，本页不编造建议</span></p>';
}

function coachItemHTML(item, index) {
  const hint = item.hintText;
  const rows = hint
    ? `<div class="coach-hint">
        <div class="coach-hint-row"><span>卡</span><b>${esc(hint.card)}</b></div>
        <div class="coach-hint-row"><span>条款</span><b>${esc(hint.clause)}</b></div>
        <div class="coach-hint-row"><span>从→到</span><b>${esc(hint.from)} → ${esc(hint.to)}</b></div>
        ${hint.cost ? `<div class="coach-hint-row"><span>代价</span><b>${esc(hint.cost)}</b></div>` : ''}
      </div>
      <div class="coach-hint-foot">
        <button type="button" class="ghost-button coach-locate" data-action="locate-coach" data-coach-id="${esc(item.id)}">定位报价板</button>
        <small>只滚动并高亮该行，不填草稿、不提交</small>
      </div>`
    : '';
  const whyRows = [
    hint?.why && hint.why !== item.text ? `<p><b>理由</b>${esc(hint.why)}</p>` : '',
    hint?.fallback ? `<p><b>备选</b>${esc(hint.fallback)}</p>` : '',
    hint?.expected ? `<p><b>预期</b>${esc(hint.expected)}</p>` : ''
  ].join('');
  const evidence = item.evidence.length
    ? `<div class="coach-evidence">${item.evidence.map(row => `<span class="coach-ev" title="${esc(row.clause || '')}">${esc(row.text)}</span>`).join('')}</div>`
    : '';
  return `<article class="coach-item" data-coach-id="${esc(item.id)}" data-kind="${esc(item.kind)}">
    <header class="coach-item-head">
      <em class="coach-kind ${esc(item.kind)}">${esc(item.kindLabel)}</em>
      <strong>${esc(item.title)}</strong>
      ${item.apCost == null ? '' : `<span class="coach-ap">${esc(String(item.apCost))} 行动点</span>`}
      <button type="button" class="speech-tts coach-speech" data-action="speak-row" data-kind="coach" data-index="${index}" title="朗读这条建议" aria-label="朗读教练建议：${esc(item.title)}">🔊</button>
    </header>
    <p class="coach-text">${esc(item.text)}</p>
    ${rows}
    <details class="coach-why"${hint?.fallback ? '' : ''}>
      <summary>为什么 / 备选 / 证据</summary>
      <div class="coach-why-body">${whyRows || '<p>服务端没有给额外说明。</p>'}${evidence}</div>
    </details>
  </article>`;
}

function paintCoach() {
  const host = $('coachBody');
  const meta = $('coachMeta');
  const toggle = $('coachToggle');
  if (!host) return;
  const view = coachView(app.state?.coach_advice, app.state || {});
  app.coach.view = view;
  if (meta) {
    meta.textContent = `/state.coach_advice · ${view.meta}`;
    meta.classList.toggle('stale', Boolean(view.stale));
  }
  if (toggle) {
    toggle.setAttribute('aria-expanded', String(!app.coach.collapsed));
    toggle.textContent = app.coach.collapsed ? '展开' : '收起';
  }
  const module = $('coachModule');
  if (module) {
    module.classList.toggle('is-collapsed', app.coach.collapsed);
    // 新一版建议到达时闪一次边框；只在版本变化时触发，重绘不会反复播。
    if (view.basisVersion !== null && app.coach.lastVersion !== view.basisVersion) {
      app.coach.lastVersion = view.basisVersion;
      if (!app.coach.collapsed) {
        module.classList.remove('is-updated');
        void module.offsetWidth;
        module.classList.add('is-updated');
      }
    }
  }
  if (app.coach.collapsed) {
    host.innerHTML = '';
    return;
  }
  const filtered = view.dropped.length
    ? `<p class="coach-filter">已按证据与私牌口径过滤 ${view.dropped.length} 条：${esc(
      [...new Set(view.dropped.map(row => row.reason))].join('、')
    )}</p>`
    : '';
  const body = view.items.length
    ? view.items.map((item, index) => coachItemHTML(item, index)).join('')
    : coachEmptyHTML(view);
  host.innerHTML = `<div class="coach-items">${body}</div>${filtered}`;
}

async function refreshCoach() {
  const result = await api.state();
  if (!result.ok) {
    showTableError(describeError(result));
    return;
  }
  applyState(result.data);
  showToast('已按服务端最新局面刷新教练建议');
  announce('已刷新教练建议');
}

/** 教练条目的「定位报价板」：先过一遍纯逻辑层的校验，再落到具体条款行。 */
function locateCoachItem(itemId) {
  const item = (app.coach.view?.items || []).find(entry => entry.id === itemId);
  const target = item ? locateTarget(item, app.state || {}) : null;
  if (!target) {
    showToast('这条建议没有可定位的条款。');
    return;
  }
  locateClause(target.clause, target.valueText);
}

function locateClause(clauseName, valueText) {
  const row = clauseName
    ? document.querySelector(`[data-clause-row="${CSS.escape(clauseName)}"]`)
    : null;
  if (!row) {
    showToast('本局报价板没有这条条款。');
    return;
  }
  clearTimeout(app.locateTimer);
  row.classList.add('is-coach-target');
  row.scrollIntoView({ block: 'center', behavior: 'smooth' });
  const input = row.querySelector('[data-clause-input]');
  if (input) input.focus({ preventScroll: true });
  app.locateTimer = setTimeout(() => row.classList.remove('is-coach-target'), 2600);
  setMessage(
    `已定位到「${clauseName}」${valueText ? `（教练建议 ${valueText}）` : ''}——报价板草稿没有被改写，确认后再提交。`,
    'ok'
  );
  announce(`已定位到条款 ${clauseName}`);
}

// ---------------------------------------------------------------------------
// 语音（阶段五）：总开关 / 播放 / 停止 / 队列 / 字幕
// ---------------------------------------------------------------------------

function initVoice() {
  if (app.voice.service) return app.voice.service;
  app.voice.service = createVoiceService({
    onChange: state => {
      app.voice.state = state;
      paintVoiceControls();
    }
  });
  app.voice.service.probe().then(() => paintVoiceControls());
  return app.voice.service;
}

function voicePlanNow() {
  return app.voice.service ? app.voice.service.status().plan : 'off';
}

function paintVoiceControls() {
  const service = app.voice.service;
  const status = service ? service.status() : { plan: 'off', modeLabel: '语音关闭', enabled: false };
  const toggle = $('voiceToggle');
  if (toggle) {
    toggle.setAttribute('aria-pressed', String(status.enabled));
    toggle.classList.toggle('is-on', status.enabled);
    const label = $('voiceToggleText');
    if (label) label.textContent = status.enabled ? '语音开启' : '语音关闭';
  }
  const mode = $('voiceMode');
  if (mode) {
    // 模式标签只认语音服务的结论：本地语音包 / 浏览器朗读 / 未开启。
    mode.textContent = status.modeLabel;
    mode.classList.toggle('is-browser', status.enabled && status.plan === 'browser');
    mode.classList.toggle('is-off', !status.enabled);
  }
  const strip = $('voiceSubtitle');
  const text = $('voiceSubtitleText');
  if (strip && text) {
    const state = app.voice.state;
    const speaking = Boolean(state && state.phase === 'playing' && state.spoken);
    strip.hidden = !speaking;
    if (speaking) text.textContent = state.spoken;
  }
  const stopButton = $('voiceStop');
  if (stopButton) stopButton.disabled = !status.enabled || (!status.busy && !status.queued);
}

/** 自动播报：总开关关着就静默，不打断主流程。 */
function voiceAuto(text, opts = {}) {
  const service = app.voice.service;
  if (!service || !text) return;
  if (service.status().plan === 'off') return;
  service.speak(text, opts);
}

function speakLine(lineId, opts = {}) {
  if (!lineId) return;
  voiceAuto(VOICE_LINE_TEXT[lineId] || '', { id: lineId, priority: true, ...opts });
}

/** 手动点喇叭：先打开总开关（用户手势），再朗读这一条。 */
function speakRow(kind, index) {
  const service = initVoice();
  if (!service) return;
  if (service.status().plan === 'off') {
    if (!service.status().browserSupported && !service.status().packOnline) {
      showToast('当前环境不支持语音播放。');
      return;
    }
    service.setEnabled(true);
  }
  let text = '';
  let id = null;
  const n = Number(index);
  if (kind === 'event') {
    const event = (app.state?.events || [])[n];
    text = eventSpeechText(event);
    id = eventVoiceId(event);
  } else if (kind === 'history') {
    const row = actionHistoryRows(app.state, seats(), myActor())[n];
    if (row) text = `${row.actorShort}${row.targetText}：${row.message || '未填写公开声明'}`;
  } else if (kind === 'coach') {
    const item = app.coach.view?.items?.[n];
    if (item) text = `教练建议：${item.title}。${item.text}`;
  }
  if (!text) return;
  service.speak(text, { id, interrupt: true });
}

function talkForState(previous, next, { initial = false } = {}) {
  const service = app.voice.service;
  if (!service) return;
  const enabled = service.status().enabled;
  const events = Array.isArray(next?.events) ? next.events : [];
  if (!initial) {
    events.forEach(event => {
      const key = String(event.id || `${event.round || 0}:${event.title || ''}`);
      if (app.voice.spokenEventIds.has(key)) return;
      app.voice.spokenEventIds.add(key);
      if (enabled) voiceAuto(eventSpeechText(event), { id: eventVoiceId(event) });
    });
  } else {
    events.forEach(event => {
      app.voice.spokenEventIds.add(String(event.id || `${event.round || 0}:${event.title || ''}`));
    });
  }
  if (!enabled) return;
  if (initial) {
    if (!app.voice.bootLine) {
      app.voice.bootLine = true;
      speakLine(VOICE_LINES.open);
    }
    return;
  }
  const becameMine = Boolean(next?.turn?.is_my_turn) && !Boolean(previous?.turn?.is_my_turn);
  if (becameMine && canActNow()) speakLine(VOICE_LINES.yourTurn);
  if (previous?.status === 'active' && next?.status === 'ended') {
    speakLine(lineForEnding(next.ending_id));
  }
}

// ---------------------------------------------------------------------------
// AI 逐席推进（串行）
// ---------------------------------------------------------------------------

function stopDriver() {
  clearTimeout(app.driver.timer);
  app.driver.timer = null;
}

function shouldDrive() {
  if (!app.state || app.state.status !== 'active') return false;
  if (app.busy || app.driver.paused || app.driver.error) return false;
  if (app.modal.open || document.hidden) return false;
  return driveDecision(app.state, runMode, app.driver.takenOver) === 'advance';
}

function schedulePump(delay = 750) {
  stopDriver();
  if (!shouldDrive()) return;
  app.driver.timer = setTimeout(pump, delay);
}

async function pump() {
  if (!shouldDrive() || app.driver.inFlight) return;
  app.driver.inFlight = true;
  paintAutoControls();
  const result = await api.autoStep();
  app.driver.inFlight = false;
  if (!result.ok) {
    const data = result.data || {};
    if (data.error === 'SESSION_BUSY') {
      schedulePump(1300);
      return;
    }
    if (data.current_state) applyState(data.current_state);
    if (data.error === 'ROUND_LOCKED' || data.error === 'PHASE_CLOSED') {
      // 轮到本人 / 已终局：不是故障，停在这里等玩家。
      paint();
      return;
    }
    app.driver.error = describeError(result);
    app.driver.paused = true;
    setMessage(app.driver.error, 'error');
    paintAutoControls();
    showToast(app.driver.error);
    return;
  }
  app.driver.error = '';
  applyState(result.data);
  paintEndingBanner();
  if (app.state.status === 'active') schedulePump(700);
}

function toggleAuto() {
  if (app.driver.inFlight) return;
  if (app.driver.error) {
    app.driver.error = '';
    app.driver.paused = false;
    setMessage('已清除自动推进错误，继续尝试。', 'ok');
    schedulePump(200);
    paintAutoControls();
    return;
  }
  app.driver.paused = !app.driver.paused;
  if (app.driver.paused) {
    stopDriver();
    announce('已暂停 AI 推进。');
    showToast('已暂停 AI 推进');
  } else {
    schedulePump(200);
    announce('已继续 AI 推进。');
    showToast('已继续 AI 推进');
  }
  paintAutoControls();
  paintTurnBanner();
}

function toggleTakeover() {
  app.driver.takenOver = !app.driver.takenOver;
  if (app.driver.takenOver) {
    showToast('已接管本席：轮到你时等你出牌');
  } else {
    showToast('已交还 AI：本人回合同样由 AI 接手');
  }
  // 接管只停「替本人出手」，其他席位仍要按顺序推进；轮到本人时
  // driveDecision 会返回 wait，自然停住。
  schedulePump(200);
  paintAutoControls();
  paintActionArea();
  paintTurnBanner();
}

// ---------------------------------------------------------------------------
// 定向发言
// ---------------------------------------------------------------------------

function selectTarget(targetId) {
  const requested = targetId === ALL_TARGET || !targetId ? null : targetId;
  const problem = targetProblem(seats(), myActor(), requested);
  if (problem) {
    showToast(problem);
    return;
  }
  app.target = app.target === requested && requested ? null : requested;
  saveTarget();
  paintTargets();
  paintActionArea();
  paintTurnBanner();
  const text = app.target ? `下一条发言定向给${targetLabel(seats(), app.target)}（全场仍可见）` : '已恢复对全场发言';
  setMessage(text, 'ok');
  announce(text);
}

// ---------------------------------------------------------------------------
// 行动区
// ---------------------------------------------------------------------------

function selectCard(cardId) {
  if (!canActNow()) {
    showToast('当前不是你的回合。');
    return;
  }
  const card = availableCards().find(item => item.id === cardId);
  if (!card || !card.available) {
    showToast(card?.reason || '这张卡当前不可用。');
    return;
  }
  app.selectedCardId = app.selectedCardId === cardId ? null : cardId;
  const chosen = selectedCard();
  if (chosen?.target_clause) ensureRoleDraft(chosen);
  paintCards();
  paintQuote();
  paintActionArea();
}

function ensureRoleDraft(card) {
  const clause = clauseByName(card.target_clause);
  if (!clause || app.dirty.has(clause.name)) return;
  const theirs = clausePartyOffers(app.state, clause.name, seats(), myActor())
    .slice()
    .sort((left, right) => right.version - left.version)
    .map(row => row.value)[0];
  const proposal = proposeRoleClause(clause, app.drafts[clause.name], theirs);
  if (proposal === null || proposal === undefined) return;
  app.drafts[clause.name] = proposal;
  app.dirty.add(clause.name);
  syncQuoteInput(clause.name);
  paintQuote();
  setMessage(`已把「${clause.name}」写入本次报价：${commonValueLabel(clause, proposal)}（可继续调整）。`, 'ok');
}

function syncQuoteInput(name) {
  const row = document.querySelector(`[data-clause-row="${CSS.escape(name)}"]`);
  if (!row) return;
  const input = row.querySelector('[data-clause-input]');
  if (!input) return;
  input.value = String(app.drafts[name] ?? '');
}

function syncAllQuoteInputs() {
  clauses().forEach(clause => syncQuoteInput(clause.name));
  paintQuote();
}

function onQuoteInput(event) {
  const input = event.target.closest('[data-clause-input]');
  if (!input) return;
  const name = input.dataset.clauseInput;
  const clause = clauseByName(name);
  if (!clause) return;
  const raw = input.value;
  if (clause.type === 'numeric') {
    const value = Number(raw);
    app.drafts[name] = raw === '' ? '' : Number.isFinite(value) ? value : raw;
    const same = raw === '' || (Number.isFinite(value) && Number(value) === Number(clause.initial));
    if (same) app.dirty.delete(name);
    else app.dirty.add(name);
  } else {
    app.drafts[name] = raw;
    if (raw === '' || String(raw) === String(clause.initial)) app.dirty.delete(name);
    else app.dirty.add(name);
  }
  const row = input.closest('.quote-row');
  if (row) row.classList.toggle('is-dirty', app.dirty.has(name));
  $('quoteFoot').textContent = `已改 ${app.dirty.size} 条 · 只提交你改动过的条款；未改动的不会写进报价。`;
  paintActionArea();
}

/**
 * 只读合法行动检查（/check_move）：与 /action 同一套判定，不扣点、不推进版本。
 * 三种结果：
 *   ok            —— 放行；
 *   blocked       —— 服务端明确判不合法，拦下并列出原因（可「仍然提交」）；
 *   degraded      —— 检查服务本身不可用，放行但如实说明（服务端仍会校验）。
 */
async function precheckAction(body) {
  const result = await api.checkMove(body);
  if (!result.ok) {
    return {
      decision: 'degraded',
      errors: [],
      detail: result.data?.error && ERROR_TEXT[result.data.error]
        ? `合法行动检查不可用（${ERROR_TEXT[result.data.error]}），已直接提交；服务端仍会校验。`
        : '合法行动检查不可用，已直接提交；服务端仍会校验。'
    };
  }
  const data = result.data || {};
  if (data.ok === false) {
    const errors = (Array.isArray(data.errors) ? data.errors : [])
      .filter(error => error && (error.message || error.code))
      .map(error => ({
        code: error.code || 'INVALID_ACTION',
        field: error.field || '',
        message: error.message || error.code || '不合法'
      }));
    return {
      decision: 'blocked',
      errors,
      detail: errors.length ? errors[0].message : '服务端判这条行动不合法。'
    };
  }
  const warnings = (Array.isArray(data.warnings) ? data.warnings : []).filter(Boolean);
  return {
    decision: 'ok',
    errors: [],
    warnings,
    risk: data.risk || null,
    detail: warnings.length ? `合法行动检查通过（${warnings.length} 条提醒）。` : '合法行动检查通过。'
  };
}

function paintCheckState() {
  const force = $('forceSubmit');
  if (force) force.hidden = !app.check.blocked;
  const note = $('checkNote');
  if (!note) return;
  if (app.check.blocked) {
    note.hidden = false;
    note.textContent = `未提交：/check_move 判为不合法（${app.check.errors.length} 项）。改好再提交，或点「仍然提交」由服务端复核。`;
    note.className = 'check-note is-error';
    return;
  }
  if (app.check.degraded) {
    note.hidden = false;
    note.textContent = app.check.detail || '合法行动检查不可用，已直接提交。';
    note.className = 'check-note is-warn';
    return;
  }
  note.hidden = true;
  note.textContent = '';
}

async function submitAction(kind = 'card', opts = {}) {
  if (app.busy) return;
  const state = app.state;
  if (!state || state.status !== 'active') {
    showToast('本场谈判已结束。');
    return;
  }
  if (!canActNow()) {
    showToast(state.turn ? `当前是 ${seatLabel(seats(), state.turn.current)} 的回合。` : '当前不能提交。');
    return;
  }
  const card = kind === 'card' ? selectedCard() : null;
  const built = buildActionBody({
    state,
    viewer: myActor(),
    targetPartyId: app.target,
    card,
    kind,
    drafts: app.drafts,
    dirty: app.dirty,
    statement: app.statement
  });
  if (!built.ok) {
    setMessage(built.detail, 'error');
    if (built.code === 'NEED_CLAUSE' && built.clause) {
      const row = document.querySelector(`[data-clause-row="${CSS.escape(built.clause)}"]`);
      row?.querySelector('[data-clause-input]')?.focus({ preventScroll: false });
      row?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
    return;
  }

  app.busy = true;
  stopDriver();
  paintActionArea();
  paintAutoControls();

  if (!opts.force) {
    setMessage('正在做合法行动检查…');
    const verdict = await precheckAction(built.body);
    if (verdict.decision === 'blocked') {
      app.check = { blocked: true, body: built.body, errors: verdict.errors, detail: verdict.detail, degraded: false };
      app.busy = false;
      setMessage(
        `未提交：${verdict.errors.slice(0, 2).map(error => error.message).join('；')}`,
        'error'
      );
      paint();
      schedulePump(600);
      return;
    }
    app.check = { blocked: false, body: built.body, errors: [], detail: verdict.detail, degraded: verdict.decision === 'degraded' };
    if (verdict.decision === 'degraded') showToast(verdict.detail);
  } else {
    app.check = { blocked: false, body: built.body, errors: [], detail: '', degraded: false };
  }
  paintCheckState();

  setMessage(opts.force ? '已跳过预检，正在提交行动…' : '正在提交行动…');
  paintActionArea();

  const signature = actionSignature({
    targetPartyId: app.target,
    cardId: card?.id || null,
    drafts: app.drafts,
    dirty: app.dirty,
    statement: app.statement,
    kind
  });
  const actionId = actionIdFor(signature);
  const result = await api.action({
    client_action_id: actionId,
    base_version: state.version,
    ...built.body
  }, actionId);
  app.busy = false;

  if (!result.ok) {
    if (result.data?.current_state) applyState(result.data.current_state);
    const message = describeError(result);
    setMessage(message, 'error');
    paint();
    if (result.data?.error !== 'NETWORK_ERROR' && result.data?.error !== 'TIMEOUT') clearActionId();
    schedulePump(1200);
    return;
  }

  clearActionId();
  app.statement = '';
  app.selectedCardId = null;
  app.check = { blocked: false, body: null, errors: [], detail: '', degraded: false };
  const input = $('speechInput');
  if (input) input.value = '';
  resetDrafts(result.data);
  setMessage(`已提交：${ACTION_TYPE_LABELS[built.body.action_type] || built.body.action_type} ${app.target ? `→ ${targetLabel(seats(), app.target)}` : '→ 全场'}`, 'ok');
  applyState(result.data);
  paintEndingBanner();
  if (app.state.status === 'active') schedulePump(650);
}

function resetDrafts(next) {
  app.drafts = draftsFromClauses(next?.clauses || []);
  app.dirty.clear();
  syncAllQuoteInputs();
}

function submitBaseAction(kind) {
  if (kind === 'exit') {
    openModal({
      kind: 'confirm',
      title: '确认退出谈判？',
      kicker: 'WALK AWAY',
      body: `<p>退出会记为「主动退出」终局，本场不再接受新的行动、投票或签署。</p>`,
      foot: `<button type="button" class="ghost-button" data-action="close-modal">继续谈判</button>
        <button type="button" class="primary-button" data-action="confirm-exit" data-autofocus>确认退出</button>`
    });
    return;
  }
  submitAction(kind);
}

// ---------------------------------------------------------------------------
// 弹窗
// ---------------------------------------------------------------------------

function openModal({ kind = '', title = '', kicker = '', body = '', foot = '' } = {}) {
  const overlay = $('modalOverlay');
  if (!overlay) return;
  if (!app.modal.open) {
    // 记下触发弹窗的那个按钮：Esc/返回后焦点要回到原处。
    const trigger = lastClickedAction;
    app.modal.lastFocus = trigger && trigger.isConnected ? trigger : document.activeElement;
    lastClickedAction = null;
  }
  app.modal.open = true;
  app.modal.kind = kind;
  stopDriver();
  const kickerNode = $('modalKicker');
  kickerNode.textContent = kicker;
  kickerNode.hidden = !kicker;
  $('modalTitle').textContent = title;
  $('modalBody').innerHTML = body;
  $('modalFoot').innerHTML = foot;
  overlay.classList.add('open');
  overlay.setAttribute('aria-hidden', 'false');
  document.body.classList.add('modal-open');
  requestAnimationFrame(() => {
    const focusTarget = $('modalBody').querySelector('[data-autofocus]')
      || $('modalFoot').querySelector('button:not([disabled])')
      || overlay.querySelector('[data-action="close-modal"]');
    focusTarget?.focus({ preventScroll: true });
  });
  paintAutoControls();
}

function closeModal() {
  const overlay = $('modalOverlay');
  if (!overlay || !app.modal.open) return;
  overlay.classList.remove('open');
  overlay.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('modal-open');
  app.modal.kind = '';
  app.modal.open = false;
  const last = app.modal.lastFocus;
  app.modal.lastFocus = null;
  if (last && last.isConnected) last.focus({ preventScroll: true });
  paintAutoControls();
  schedulePump(350);
}

function trapFocus(event) {
  const card = $('modalOverlay').querySelector('.modal-card');
  if (!card) return;
  const focusable = [...card.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
    .filter(element => element.offsetParent !== null);
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

// ---------------------------------------------------------------------------
// 表决 / 签署
// ---------------------------------------------------------------------------

function openVote() {
  openModal({
    kind: 'vote',
    title: '表决与签署',
    kicker: 'VOTE / SIGN',
    body: '<p class="vote-note">正在读取表决状态…</p>',
    foot: '<button type="button" class="ghost-button" data-action="close-modal">返回会场</button>'
  });
  paintVoteModal();
  speakLine(VOICE_LINES.vote);
}

function paintVoteModal() {
  if (app.modal.kind !== 'vote') return;
  const state = app.state;
  if (!state) return;
  const stats = signatureStats(state, seats());
  const tally = state.vote_tally;
  const votes = state.votes || {};
  const ended = state.status !== 'active';
  const mine = votes[myActor()] || null;
  const mySign = state.signatures?.[myActor()];
  const latest = latestOffer(state, seats());
  const count = { yes: 0, no: 0, abstain: 0 };
  Object.values(votes).forEach(value => {
    if (value in count) count[value] += 1;
  });
  const shown = tally || {
    ...count,
    cast: count.yes + count.no + count.abstain,
    total: seats().length,
    threshold: null,
    passed: false,
    remaining: Math.max(0, seats().length - (count.yes + count.no + count.abstain))
  };
  const canVote = canVoteNow();
  const note = ended
    ? '本场已终局：投票与签署均由服务端关闭。'
    : mine
      ? `你已投「${voteLabel(mine)}」；全员投完才由服务端结算，未结算前可改投。`
      : '每位席位各一票；全员投完服务端才结算，前端不推算结论。';
  const rows = stats.rows.map(row => `<tr class="${row.party === myActor() ? 'is-me' : ''}">
      <td>${esc(row.label)}</td>
      <td>${row.signed ? `已签署 v${esc(row.version)}` : '未签署'}</td>
      <td>${voteLabel(row.vote)}</td>
    </tr>`).join('');
  const turnNote = !ended && state.turn && !state.turn.is_my_turn
    ? `当前是 ${seatLabel(seats(), state.turn.current)} 的回合；表决不受回合限制，可以先投，行动要等轮到你。`
    : '';
  const thresholdNote = tally
    ? `<p class="vote-note">通过线 ${tally.threshold} / ${tally.total}（服务端 vote_rule 计算）：全员赞成 → 完整协议；达到通过线但未全员 → 联合/部分协议；未达通过线 → 按服务端 on_fail 退回谈判或僵局。结局以 <code>ending_id</code> 为准。</p>`
    : `<p class="vote-note">服务端未返回 vote_tally，本页只显示逐席票面；是否通过由服务端判定。</p>`;
  const feedback = app.voteFeedback.text
    ? `<p class="vote-feedback ${app.voteFeedback.tone === 'error' ? 'is-error' : 'is-ok'}" role="status">${esc(app.voteFeedback.text)}</p>`
    : '<p class="vote-feedback" role="status"></p>';

  $('modalBody').innerHTML = `
    <p class="vote-rule-line">${esc(voteRuleText(state.vote_rule, tally))}</p>
    <div class="vote-summary">
      <span class="vote-pill yes">赞成 ${shown.yes}</span>
      <span class="vote-pill no">反对 ${shown.no}</span>
      <span class="vote-pill abstain">弃权 ${shown.abstain}</span>
      <span class="vote-pill">已投 ${shown.cast} / ${shown.total}</span>
      ${shown.remaining ? `<span class="vote-pill">未表决 ${shown.remaining}</span>` : ''}
      ${tally?.passed ? '<span class="vote-pill yes">已达通过线</span>' : ''}
    </div>
    <table class="vote-table">
      <thead><tr><th>席位</th><th>签署</th><th>表决</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="vote-choice" role="group" aria-label="我的表决">
      ${['yes', 'no', 'abstain'].map(value => `<button type="button" data-action="vote" data-vote="${value}" aria-pressed="${mine === value}"${canVote ? '' : ' disabled'}>${voteLabel(value)}</button>`).join('')}
    </div>
    <p class="vote-note">${esc(note)}</p>
    ${turnNote ? `<p class="vote-note">${esc(turnNote)}</p>` : ''}
    ${thresholdNote}
    <div class="sign-row">
      <span>当前文本：${latest ? `v${latest.version}` : '尚无报价版本'} · 已签署 ${stats.signed} / ${stats.total}</span>
      <button type="button" class="ghost-button" data-action="sign-current"${!ended && !app.busy ? '' : ' disabled'}>${mySign !== undefined && mySign !== null ? `已签署 v${mySign}` : '签署当前文本'}</button>
    </div>
    ${feedback}
  `;
  $('modalFoot').innerHTML = '<button type="button" class="ghost-button" data-action="close-modal">返回会场</button>';
}

async function castVote(vote) {
  if (app.busy) return;
  if (!canVoteNow()) {
    setVoteFeedback('本场已终局，不能投票。', 'error');
    paintVoteModal();
    return;
  }
  app.busy = true;
  setVoteFeedback('正在提交表决…');
  paintVoteModal();
  const result = await api.vote(vote);
  app.busy = false;
  if (!result.ok) {
    if (result.data?.error === 'VERSION_CONFLICT') {
      // 投票接口的 409 只回 version、不回 current_state；主动拉一次最新局面，
      // 让玩家在最新版本上重投，而不是拿着旧 base_version 反复失败。
      const fresh = await api.state();
      if (fresh.ok) applyState(fresh.data);
      setVoteFeedback('局面已更新，已刷新为服务端最新状态；请确认后再投。', 'error');
      paintVoteModal();
      return;
    }
    if (result.data?.current_state) applyState(result.data.current_state);
    setVoteFeedback(describeError(result), 'error');
    paintVoteModal();
    return;
  }
  const ended = result.data.status !== 'active';
  setVoteFeedback(`已提交：${voteLabel(vote)}。`, 'ok');
  if (ended) closeModal();
  applyState(result.data);
  if (!ended) {
    paintVoteModal();
  }
  announce(`已投票：${voteLabel(vote)}`);
}

async function signCurrent() {
  if (app.busy) return;
  if (app.state?.status !== 'active') {
    setVoteFeedback('本场已终局，不能签署。', 'error');
    paintVoteModal();
    return;
  }
  app.busy = true;
  setVoteFeedback('正在签署当前文本…');
  paintVoteModal();
  const result = await api.sign();
  app.busy = false;
  if (!result.ok) {
    if (result.data?.error === 'VERSION_CONFLICT') {
      const fresh = await api.state();
      if (fresh.ok) applyState(fresh.data);
      setVoteFeedback('局面已更新，已刷新为服务端最新状态；请确认后再签署。', 'error');
      paintVoteModal();
      return;
    }
    if (result.data?.current_state) applyState(result.data.current_state);
    setVoteFeedback(describeError(result), 'error');
    paintVoteModal();
    return;
  }
  setVoteFeedback(`已签署当前文本${result.data.signatures?.[myActor()] !== undefined ? `（v${result.data.signatures[myActor()]}）` : ''}。`, 'ok');
  applyState(result.data);
  paintVoteModal();
  announce('已签署当前文本');
  speakLine(VOICE_LINES.sign);
}

// ---------------------------------------------------------------------------
// 终局 / 复盘 / 图鉴
// ---------------------------------------------------------------------------

function endingInfo() {
  const state = app.state;
  const endingId = state?.ending_id;
  if (!endingId) return null;
  const entry = (app.gallery?.endings || []).find(item => item.ending_id === endingId);
  return {
    id: endingId,
    title: entry?.title || ENDING_TYPE_LABELS[endingId] || endingId,
    summary: entry?.summary || (ENDING_TYPE_LABELS[endingId]
      ? `服务端以「${ENDING_TYPE_LABELS[endingId]}」结束本场（本案例结局表没有更具体的条目）。`
      : '服务端已给出终局判定。'),
    type: entry?.type || 'engine',
    rarity: entry?.rarity || ''
  };
}

async function loadGallery() {
  if (app.gallery) return app.gallery;
  if (app.galleryPromise) return app.galleryPromise;
  app.galleryPromise = api.gallery().then(result => {
    if (result.ok) app.gallery = result.data;
    app.galleryPromise = null;
    return app.gallery;
  });
  return app.galleryPromise;
}

function endingBodyHTML() {
  const state = app.state;
  const info = endingInfo();
  return `<div class="ending-line">
      <span>ENDING · ${esc(info?.type || '')}</span>
      <strong>${esc(info?.title || state.ending_id || '终局')}</strong>
      <span>ending_id ${esc(state.ending_id || '—')} · 第 ${esc(state.round)} 轮</span>
      <p>${esc(info?.summary || '服务端已给出终局判定。')}</p>
    </div>
    <p>结论、票数与签署均来自服务端；复盘用规则引擎的评分口径，图鉴按案例结局表展示。</p>`;
}

function refreshEndingModal() {
  if (app.modal.kind !== 'ending') return;
  $('modalBody').innerHTML = endingBodyHTML();
}

function openEndingModal() {
  const state = app.state;
  if (!state || state.status !== 'ended') return;
  if (app.modal.kind === 'ending') {
    refreshEndingModal();
    return;
  }
  openModal({
    kind: 'ending',
    title: '本场谈判结束',
    kicker: 'SESSION CLOSED',
    body: endingBodyHTML(),
    foot: `<button type="button" class="ghost-button" data-action="open-gallery">结局图鉴</button>
      <button type="button" class="primary-button" data-action="open-debrief" data-autofocus>查看复盘</button>
      <button type="button" class="ghost-button" data-action="close-modal">留在会场</button>`
  });
}

async function openDebrief() {
  openModal({
    kind: 'debrief',
    title: '本场复盘',
    kicker: 'DEBRIEF',
    body: '<p>正在读取服务端复盘…</p>',
    foot: '<button type="button" class="ghost-button" data-action="close-modal">返回会场</button>'
  });
  if (app.debrief) {
    paintDebrief();
    return;
  }
  if (!app.debriefPromise) {
    app.debriefPromise = api.debrief().then(result => {
      if (result.ok) app.debrief = result.data;
      app.debriefPromise = null;
      return result;
    });
  }
  const result = await app.debriefPromise;
  if (!result.ok) {
    $('modalBody').innerHTML = `<p>${esc(describeError(result))}</p>
      <p class="vote-note">复盘由服务端在终局后生成；若刚刚才结束，服务端可能还在结算。</p>`;
    $('modalFoot').innerHTML = `<button type="button" class="ghost-button" data-action="open-debrief">重试</button>
      <button type="button" class="ghost-button" data-action="close-modal">返回会场</button>`;
    return;
  }
  paintDebrief();
}

function paintDebrief() {
  if (app.modal.kind !== 'debrief') return;
  const payload = app.debrief || {};
  const detail = payload.debrief || {};
  const evaluation = payload.evaluation || {};
  const perf = evaluation.learning_performance || {};
  const quality = evaluation.agreement_quality || {};
  const terminal = detail.terminal || {};
  const batna = evaluation.batna_comparison || {};
  const mine = batna[myActor()] || {};
  const coverage = Number.isFinite(Number(quality.coverage)) ? Math.round(Number(quality.coverage) * 100) : null;
  const endingId = app.state?.ending_id || terminal.type || '';
  $('modalBody').innerHTML = `
    <div class="debrief-grid">
      <div class="debrief-cell"><span>终局</span><strong>${esc(terminal.label || terminal.type || '—')}</strong><small>${esc(endingId)}</small></div>
      <div class="debrief-cell"><span>协议覆盖</span><strong>${coverage === null ? '—' : `${coverage}%`}</strong><small>已谈成 ${(quality.covered || []).length} 项 · 缺 ${(quality.missing || []).length} 项</small></div>
      <div class="debrief-cell"><span>规则评分</span><strong>${perf.total ?? '—'}</strong><small>${esc(perf.feedback || '')}</small></div>
      <div class="debrief-cell"><span>相对 BATNA</span><strong>${mine.net_gain ?? '—'}</strong><small>${mine.better_than_batna === true ? '高于底线' : mine.better_than_batna === false ? '低于底线' : '未提供对比'}</small></div>
    </div>
    ${(quality.missing || []).length ? `<h3>未谈成议题</h3><p>${esc((quality.missing || []).join('、'))}</p>` : ''}
    ${(quality.covered || []).length ? `<h3>已谈成议题</h3><p>${esc((quality.covered || []).join('、'))}</p>` : ''}
    <p class="vote-note">评分与结论文本由服务端 /debrief 返回，本页不重新加权。</p>`;
  $('modalFoot').innerHTML = `<button type="button" class="ghost-button" data-action="open-gallery">结局图鉴</button>
    <button type="button" class="primary-button" data-action="close-modal">返回会场</button>`;
}

async function openGallery() {
  openModal({
    kind: 'gallery',
    title: '结局图鉴',
    kicker: 'ENDING GALLERY',
    body: '<p>正在读取案例结局表…</p>',
    foot: '<button type="button" class="ghost-button" data-action="close-modal">返回会场</button>'
  });
  const gallery = await loadGallery();
  if (!gallery) {
    $('modalBody').innerHTML = '<p>结局图鉴读取失败；请确认案例 id 正确，或稍后重试。</p>';
    $('modalFoot').innerHTML = `<button type="button" class="ghost-button" data-action="open-gallery">重试</button>
      <button type="button" class="ghost-button" data-action="close-modal">返回会场</button>`;
    return;
  }
  const unlocked = unlockedEndings();
  const current = app.state?.ending_id;
  const endings = gallery.endings || [];
  const isCaseEnding = endings.some(entry => entry.ending_id === current);
  const unlockedCount = [...unlocked].filter(id => endings.some(entry => entry.ending_id === id)).length;
  const engineLine = current && !isCaseEnding
    ? `<div class="ending-line"><span>本局达成 · 引擎终局</span><strong>${esc(ENDING_TYPE_LABELS[current] || current)}</strong><span>${esc(current)}</span><p>该结局不在本案例 endings[] 表中；图鉴按案例结局表展示，不替服务端补映射。</p></div>`
    : '';
  $('modalBody').innerHTML = `<p class="vote-rule-line">${esc(gallery.meta?.title || '')} · 案例结局解锁 ${unlockedCount} / ${endings.length}</p>
    ${engineLine}
    <div class="gallery-grid">${endings.map(entry => {
      const open = unlocked.has(entry.ending_id) || entry.ending_id === current;
      return `<article class="gallery-card ${open ? 'is-unlocked' : 'is-locked'}">
        <header><strong>${open ? esc(entry.title || entry.ending_id) : '未解锁结局'}</strong><em>${esc(entry.ending_id || '')} · ${esc(entry.type || '')}${entry.rarity ? ` · ${esc(entry.rarity)}` : ''}</em>${entry.ending_id === current ? '<em>· 本局达成</em>' : ''}</header>
        ${open ? `<p>${esc(entry.summary || '')}</p>${entry.epilogue ? `<p class="gallery-hint">${esc(entry.epilogue)}</p>` : ''}` : `<p class="gallery-hint">${esc(entry.unlock_hint || '继续谈判以解锁。')}</p>`}
      </article>`;
    }).join('')}</div>`;
}

// ---------------------------------------------------------------------------
// 事件
// ---------------------------------------------------------------------------

const actions = {
  'select-target': button => selectTarget(button.dataset.target),
  'select-card': button => selectCard(button.dataset.cardId),
  'submit-action': () => submitAction('card'),
  'submit-force': () => submitAction('card', { force: true }),
  'base-accept': () => submitBaseAction('accept'),
  'base-reject': () => submitBaseAction('reject'),
  'base-exit': () => submitBaseAction('walk_away'),
  'confirm-exit': () => {
    closeModal();
    submitAction('walk_away');
  },
  'open-vote': () => openVote(),
  vote: button => castVote(button.dataset.vote),
  'sign-current': () => signCurrent(),
  'open-debrief': () => openDebrief(),
  'open-gallery': () => openGallery(),
  'close-modal': () => closeModal(),
  'toggle-auto': () => toggleAuto(),
  'toggle-takeover': () => toggleTakeover(),
  'retry-load': () => boot(),
  // 阶段五：教练面板与语音
  'toggle-coach': () => {
    app.coach.collapsed = !app.coach.collapsed;
    paintCoach();
  },
  'retry-coach': () => refreshCoach(),
  'locate-coach': button => locateCoachItem(button.dataset.coachId),
  'toggle-voice': () => {
    const service = initVoice();
    if (!service) return;
    const enabled = service.toggle();
    paintVoiceControls();
    if (enabled && service.status().plan === 'off') showToast('当前环境不支持语音播放。');
    else showToast(enabled ? `语音已开启（${service.status().modeLabel}）` : '语音已关闭');
    announce(enabled ? '语音已开启' : '语音已关闭');
  },
  'stop-voice': () => {
    app.voice.service?.stop();
    paintVoiceControls();
    showToast('已停止朗读');
  },
  'speak-row': button => speakRow(button.dataset.kind, button.dataset.index)
};

let lastClickedAction = null;

document.addEventListener('click', event => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  lastClickedAction = button;
  const handler = actions[button.dataset.action];
  if (handler) handler(button, event);
});

document.addEventListener('input', event => {
  if (event.target.id === 'speechInput') {
    app.statement = event.target.value;
    const count = $('composerCount');
    if (count) count.textContent = `${app.statement.length} / 600`;
    return;
  }
  if (event.target.closest('[data-clause-input]')) onQuoteInput(event);
});

document.addEventListener('change', event => {
  if (event.target.closest('[data-clause-input]')) onQuoteInput(event);
});

document.addEventListener('keydown', event => {
  const overlay = $('modalOverlay');
  if (app.modal.open) {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeModal();
      return;
    }
    if (event.key === 'Tab') {
      trapFocus(event);
      return;
    }
  }
  if (event.target && event.target.id === 'speechInput' && (event.ctrlKey || event.metaKey) && event.key === 'Enter') {
    event.preventDefault();
    submitAction('card');
    return;
  }
  const targetButton = event.target.closest && event.target.closest('.target-tab');
  if (targetButton && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
    const buttons = [...document.querySelectorAll('.target-tab')];
    const index = buttons.indexOf(targetButton);
    if (index < 0) return;
    event.preventDefault();
    const next = event.key === 'Home'
      ? 0
      : event.key === 'End'
        ? buttons.length - 1
        : event.key === 'ArrowLeft'
          ? (index - 1 + buttons.length) % buttons.length
          : (index + 1) % buttons.length;
    buttons[next]?.focus({ preventScroll: true });
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    stopDriver();
    app.voice.service?.stop();
  } else {
    schedulePump(300);
    paintVoiceControls();
  }
});

// 切页 / 关闭页面一律停：不留继续朗读的尾巴（阶段五验收项）。
window.addEventListener('pagehide', () => {
  stopDriver();
  app.voice.service?.stop();
});

window.addEventListener('beforeunload', () => {
  stopDriver();
  app.voice.service?.stop();
});

// ---------------------------------------------------------------------------
// 启动
// ---------------------------------------------------------------------------

async function boot() {
  if (!sessionId || !viewer) {
    showTableError('缺少会话或席位，请从案例库重新建局。');
    return;
  }
  app.target = readTarget();
  initVoice();
  paintVoiceControls();
  const result = await api.state();
  if (!result.ok) {
    showTableError(describeError(result));
    return;
  }
  applyState(result.data, { initial: true });
  if (app.state.status === 'active') schedulePump(250);
}

// 联调探针：验收脚本用，不影响界面逻辑。
window.__multiparty = {
  app,
  api,
  applyState,
  paint,
  submitAction,
  selectTarget,
  openVote,
  castVote,
  signCurrent,
  openGallery,
  openDebrief,
  pump,
  stopDriver,
  schedulePump,
  driveDecision: () => driveDecision(app.state, runMode, app.driver.takenOver),
  // 阶段五探针
  paintCoach,
  refreshCoach,
  locateClause,
  precheckAction,
  coachView: () => coachView(app.state?.coach_advice, app.state || {}),
  voice: () => app.voice.service,
  speakRow,
  checkState: () => ({ ...app.check })
};

$('reviewLink').href = `./briefing.html?${new URLSearchParams({ case: caseId, player: viewer, session: sessionId, mode: runMode, ...(params.has('api') ? { api: apiBase } : {}) })}`;
$('refreshButton').addEventListener('click', async () => {
  if (app.busy) return;
  const result = await api.state();
  if (!result.ok) {
    showTableError(describeError(result));
    return;
  }
  applyState(result.data);
  if (app.state.status === 'active') schedulePump(300);
});

boot();

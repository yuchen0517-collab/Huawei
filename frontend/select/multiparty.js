/**
 * 多边桌 · 页面控制器（12/10 阶段四；12/12 阶段十一 W14–W15）
 * ============================================================
 * 负责：拉 /state、按 actors 顺序串行推进 AI 席、行动区提交 /action、
 * 定向发言选择器、表决 / 签署弹窗、终局 / 复盘 / 图鉴入口、
 * 场下接触（关系图 / 发起三步 / 待回应 / 密使卡片 / 复盘块）。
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
  CLAUSE_RESULT_LABELS,
  SIDE_TALK_DISCLAIMER,
  SIDE_TALK_KIND_LABELS,
  actionHistoryRows,
  actionSignature,
  ballotView,
  buildActionBody,
  buildSideTalkBody,
  clauseFlowView,
  clausePartyOffers,
  clauseStatusText,
  commonText,
  draftsFromClauses,
  driveDecision,
  indexRows,
  latestOffer,
  matchSeatOrder,
  motionText,
  myIndexDeltas,
  proposeRoleClause,
  protocolView,
  seatLabel,
  seatStateLabel,
  shortLabel,
  sideTalkAnchorText,
  sideTalkCanPropose,
  sideTalkClauseChoices,
  sideTalkDebriefPairs,
  sideTalkDebriefView,
  sideTalkDraftProblem,
  sideTalkDraftSummary,
  sideTalkEnabled,
  sideTalkEnvoys,
  sideTalkGraphView,
  sideTalkOptionLabel,
  sideTalkSettlementText,
  sideTalkSlips,
  sideTalkStatsView,
  sideTalkTargetRows,
  signatureStats,
  signingProgress,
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
  PHASE_CLOSED: '本场谈判已结束。',
  // 暗线（W14）：错误码与文案都由服务端下发，这里只在没有 detail 时兜底。
  SIDE_TALK_DISABLED: '本局不启用场下接触：双边局没有旁人，纯自动推演局没有场下。',
  SIDE_TALK_LIMIT: '场下接触的额度已经用完，本轮或这一对暂时不能再发起。',
  SLIP_TARGET_CLOSED: '目标条款已冻结 / 已表决，不能再作为交易目标。',
  SLIP_CLOSED: '这张交易单已经结束，不能再改。',
  SLIP_HANDS_EXCEEDED: '已经用满 3 手，只能接受或拒绝。',
  SLIP_NOT_YOUR_TURN: '现在轮到对方回应这张单。',
  INVALID_TERMS: '交易条件不合法：币种 / 条款 / 选项必须是本局能谈的那三类义务之一。'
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
  clauseView: null,
  // 逐条款流程（W6）：动议只在服务端响应里出现一次，前端按「本轮 + 本条」缓存；
  // 换一轮 / 换一条 / 已开票就作废（服务端 /state 不投影 clause_motion）。
  motion: { pending: null, feedback: { text: '', tone: '' } },
  // 场下接触（W14）：三步草案 + 回应列表。草案只在前端存在，提交后服务端才是真值。
  // W15 增 `dismissed`（「不理」过的密使卡片号，只影响本页显示）与 `envoy`（当前卡片视图）。
  sideTalk: {
    step: 1,
    mode: 'propose',      // propose | counter
    slipId: null,
    target: null,
    orientation: 'proposer',  // 我方在这张单上是 proposer 还是 counterparty（还价不换朝向）
    kinds: { mine: 'vote', theirs: 'propose' },
    terms: {
      mine: { clauseId: '', option: '' },
      theirs: { clauseId: '', option: '' }
    },
    feedback: { text: '', tone: '' },
    busy: false,
    client: null,
    view: null,
    slips: { all: [], waiting: [], waitingOnOther: [], closed: [] },
    dismissed: [],
    envoy: { rows: [], count: 0, empty: true, ids: [] },
    envoySeen: []
  },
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
  // 条款冻结 / 最终确认 / 签署期没有「行动」可提交：服务端一律 409 CLAUSE_FROZEN，
  // 前端先把行动区关掉，别让玩家点了才看到拒绝。
  const clausePhase = state.clause?.clause_phase;
  if (clausePhase && clausePhase !== 'negotiating') return false;
  // 自动推演时只有「接管本席」之后才由玩家出牌；否则 AI 会同时抢同一手。
  if (runMode === 'auto' && !app.driver.takenOver) return false;
  if (!state.turn) return true;
  if (!state.turn.is_my_turn) return false;
  return true;
}

function canVoteNow() {
  const state = app.state;
  if (!state || state.status !== 'active' || app.busy) return false;
  return true;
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

/** 动议提示：与表决反馈分开，动议操作发生在谈判桌上，不在弹窗里。 */
function setMotionFeedback(text, tone = '') {
  app.motion.feedback = { text: text || '', tone };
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
  // W6：票绑当前条款的那一张表决。ballot_id 从 /state.clause.states[i].ballot_id 取；
  // 客户端拿的是旧文本时服务端回 409 BALLOT_MISMATCH 并带上真正的 ballot_id。
  vote: (vote, ballotId, clientActionId) => request(`/session/${encodeURIComponent(sessionId)}/vote?viewer=${encodeURIComponent(viewer)}`, {
    method: 'POST',
    body: {
      party_id: myActor(),
      vote,
      ballot_id: ballotId ?? null,
      base_version: app.state?.version,
      ...(clientActionId ? { client_action_id: clientActionId } : {})
    }
  }),
  // 结束本条款谈判的动议：本轮末按 2/3 支持结算（同一轮只能提一条）。
  motion: () => request(`/session/${encodeURIComponent(sessionId)}/clause/motion?viewer=${encodeURIComponent(viewer)}`, {
    method: 'POST',
    body: { party_id: myActor() }
  }),
  // agree=false = 拒签最终协议（不回滚已锁定条款，只按部分签署求结局）。
  sign: agree => request(`/session/${encodeURIComponent(sessionId)}/sign?viewer=${encodeURIComponent(viewer)}`, {
    method: 'POST',
    body: { party_id: myActor(), base_version: app.state?.version, agree: agree !== false }
  }),
  debrief: () => request(`/session/${encodeURIComponent(sessionId)}/debrief`, { method: 'POST', timeout: 60000 }),
  // 场下接触（W14）：一份请求体走四个动作（propose / counter / accept / reject），
  // 形状由 openapi 的 SideTalkRequest 固定；重复 client_action_id 返回首次响应。
  sideTalk: body => request(`/session/${encodeURIComponent(sessionId)}/side_talk?viewer=${encodeURIComponent(viewer)}`, {
    method: 'POST', body, timeout: 30000
  }),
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

  // 动议只在「本轮 + 本条 + 仍在谈判」时有效：换了轮 / 换了条款 / 已经开票，
  // 缓存的动议与提示都要清掉，否则界面会替服务端记着一条早就作废的动议。
  const motion = app.motion.pending;
  const motionStale = Boolean(motion) && (
    motion.global_round !== next.global_round
    || motion.clause_index !== next.clause?.current_clause_index
    || (next.clause?.clause_phase || 'negotiating') !== 'negotiating'
    || next.status !== 'active'
  );
  if (motionStale) {
    app.motion.pending = null;
    // 换轮 / 换条款时把提示也清掉；只是本条款冻结时保留一句「动议已达门槛」。
    if (previous && (
      previous.global_round !== next.global_round
      || previous.clause?.current_clause_index !== next.clause?.current_clause_index
    )) {
      app.motion.feedback = { text: '', tone: '' };
    }
  }
  if (next.status === 'ended') {
    app.motion.pending = null;
    app.motion.feedback = { text: '', tone: '' };
  }

  hideTableError();
  ensureLayout();
  paint();
  if (app.modal.open && app.modal.kind === 'vote') paintVoteModal();
  if (app.modal.open && app.modal.kind === 'side-talk') paintSideTalkModal();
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
  paintClauseNav();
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
  // 场下关系图要读席位的实际位置，放在最后画（布局骨架刚重建过）。
  paintSideTalkGraph();
  // 密使卡片（W15）：非模态、不 stopDriver——卡片在的时候 AI 照常推进。
  paintSideTalkEnvoy();
}

function paintSession() {
  const state = app.state;
  const meta = scenarioMeta();
  $('caseTitle').textContent = meta.title || state.case_id || caseId || '—';
  // 逐条款局的整局上限是「条款数 × 5」，scenario.max_rounds 只是案例原值：
  // 拿它当分母会把「第 9/8 轮」显示成异常，所以有条款流程时只报全局轮次。
  const hasClauseFlow = Boolean(state.clause?.states?.length);
  $('roundValue').textContent = hasClauseFlow
    ? `全局第 ${state.round} 轮`
    : `${state.round} / ${meta.max_rounds ?? '—'}`;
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
      : status.phase === 'my-turn' ? '轮到你' : status.text.replace(/ · 第 \d+ 轮$/, '').replace(/ · 全局第 \d+ 轮$/, '');
  }
}

/**
 * 逐条款导航（W6）：谈判桌上那行「当前条款 X/N · 第 Y 轮（上限 5）」+ 三种结束
 * 原因 + 动议入口。所有数字来自 /state.clause 与 /state.clause_round，前端不推算。
 */
function paintClauseNav() {
  const section = $('clauseNav');
  if (!section) return;
  const view = clauseFlowView(app.state, { motion: app.motion.pending });
  app.clauseView = view;
  section.hidden = !view.present;
  if (!view.present) return;

  const headline = $('clauseNavHeadline');
  if (headline) headline.textContent = view.headline;

  const phase = $('clauseNavPhase');
  if (phase) {
    phase.textContent = view.phaseLabel;
    phase.dataset.phase = view.phase;
    phase.classList.toggle('is-live', view.phase === 'voting');
  }

  const reason = $('clauseNavReason');
  if (reason) {
    const show = Boolean(view.reasonLabel);
    reason.hidden = !show;
    reason.textContent = show ? `结束原因：${view.reasonLabel}` : '';
    reason.dataset.reason = view.reason || '';
    reason.title = view.reasonText;
  }

  const track = $('clauseTrack');
  if (track) {
    track.innerHTML = view.rows.map(row => {
      const detail = [
        row.statusLabel,
        row.reasonLabel,
        row.tallyText
      ].filter(Boolean).join(' · ');
      return `<li class="clause-step is-${esc(row.status)}${row.current ? ' is-current' : ''}${row.locked ? ' is-locked' : ''}"
        data-clause-index="${row.index}" data-clause-id="${esc(row.clauseId)}"${row.current ? ' aria-current="step"' : ''}
        title="${esc(`${row.ordinal}. ${row.name} · ${detail}${row.finalLabel ? ` · 最终文本 ${row.finalLabel}` : ''}`)}">
        <span class="clause-step-index">${String(row.ordinal).padStart(2, '0')}</span>
        <strong class="clause-step-name">${esc(row.name)}</strong>
        <small class="clause-step-state">${esc(detail)}</small>
      </li>`;
    }).join('');
  }

  const note = $('clauseNavNote');
  if (note) note.textContent = view.note;

  const motionButton = $('clauseMotionButton');
  if (motionButton) {
    motionButton.disabled = !view.canMotion || app.busy;
    motionButton.textContent = view.motionPending ? '动议待本轮末结算' : '发起结束动议';
    motionButton.title = view.motionPending
      ? view.motionText
      : `提议提前结束本条款：本轮末按 2/3 支持结算（门槛 ${view.motionThreshold} 席）`;
  }

  const motionNote = $('clauseMotionNote');
  if (motionNote) {
    const text = app.motion.feedback.text || view.motionText;
    motionNote.hidden = !text;
    motionNote.textContent = text;
    motionNote.classList.toggle('is-error', app.motion.feedback.tone === 'error');
    motionNote.classList.toggle('is-ok', app.motion.feedback.tone === 'ok');
  }

  const voteButton = $('clauseVoteButton');
  if (voteButton) {
    voteButton.textContent = view.phase === 'voting'
      ? '给本条款投票'
      : (view.phase === 'final_review' || view.phase === 'signing') ? '最终协议与签署' : '条款表决 / 最终确认';
    voteButton.classList.toggle('is-attention', view.phase === 'voting' || view.phase === 'final_review');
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
  // 逐条款流程的表决 / 最终确认期：没有回合可推，也没有行动可提交。
  if (status.phase === 'clause') {
    const view = app.clauseView || clauseFlowView(state, { motion: app.motion.pending });
    const ballot = ballotView(state);
    const protocol = protocolView(state);
    title.textContent = view.phase === 'voting'
      ? `条款表决中 · ${view.current?.name || view.headline}`
      : '最终协议待各席位表态';
    if (view.phase === 'voting') {
      note.textContent = `${view.headline} · 已投 ${ballot.cast} / ${ballot.total}${ballot.remaining ? ` · 还有 ${ballot.remaining} 席` : ''} · 一席一票不可改`;
    } else {
      note.textContent = `${protocol.countsText || '全部条款已结算'} · ${protocol.ready ? `待 ${protocol.pendingCount} 席表态（签或拒签）` : '等待条款收口'}`;
    }
    if (action) {
      action.hidden = false;
      action.textContent = view.phase === 'voting' ? '去投票' : '去签署';
      action.dataset.action = 'open-vote';
    }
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
  const flow = clauseFlowView(state, { motion: app.motion.pending });
  // 有逐条款投影时，「签署进度」= 最终协议的逐席表态（W5 移交第 1 条：
  // 已签 / 拒签 / 待表态一律读 clause.signing，不在前端数一遍）。
  const progress = flow.present ? signingProgress(state, seats()) : null;
  const stats = progress ? null : signatureStats(state, seats());
  $('signatureCount').textContent = progress
    ? progress.label
    : `${stats.signed} / ${stats.total}`;
  const bar = $('signatureProgress');
  if (bar) bar.style.width = `${progress ? progress.percent : stats.percent}%`;
  const rows = progress
    ? progress.rows.map(row => `<li><span>${esc(row.label)}</span><b>${row.decisionLabel}${row.clauseVote ? ` · 条款票 ${row.clauseVoteLabel}` : ''}</b></li>`)
    : stats.rows.map(row => `<li><span>${esc(row.label)}</span><b>${row.signed ? `已签署 v${esc(row.version)}` : '未签署'} · ${voteLabel(row.vote)}</b></li>`);
  $('signatureList').innerHTML = rows.join('') || '<li>暂无席位数据</li>';
  $('voteRule').textContent = voteRuleText(state.vote_rule, state.vote_tally);
  const status = $('voteStatus');
  if (status) {
    const text = progress ? clauseStatusText(state) : voteResultText(state);
    status.textContent = text;
    const ballot = flow.present ? ballotView(state) : null;
    status.classList.toggle('is-ok', Boolean(
      state.status === 'active' && ballot && ballot.open && ballot.cast > 0 && ballot.remaining === 0 && ballot.passed
    ));
    status.classList.toggle('is-error', Boolean(
      state.status === 'active' && ballot && ballot.open && ballot.remaining === 0 && !ballot.passed
    ));
  }
  const entry = $('voteEntry');
  if (entry) {
    entry.disabled = false;
    entry.textContent = state.status === 'ended'
      ? '查看表决与协议'
      : flow.phase === 'voting' ? '给本条款投票'
        : (flow.phase === 'final_review' || flow.phase === 'signing') ? '最终协议与签署'
          : '条款表决 / 最终确认';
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

const RELATIONSHIP_LEVEL_LABELS = { cold: '冷淡', neutral: '中性', warm: '热络' };

function relationshipLevelClass(level) {
  return level === 'warm' ? 'lv3' : level === 'neutral' ? 'lv2' : 'lv1';
}

function paintMatrix() {
  const host = $('matrixBody');
  if (!host) return;
  const state = app.state;
  const labels = seats();
  const outgoing = state?.relationships;
  const incoming = state?.relationships_incoming;
  const levels = state?.relationship_levels;
  const deltas = state?.relationship_deltas || { outgoing: {}, incoming: {} };
  const viewer = state?.viewer;
  $('matrixStatus').textContent = `${labels.length}×${labels.length} · 成对信任`;

  if (!outgoing || !incoming || !levels || !viewer) {
    host.innerHTML = '<p class="matrix-note">本局暂无成对信任投影；不使用公开指数代替双方信任。</p>';
    return;
  }

  const head = labels.map(seat => `<th scope="col">${esc(shortLabel(seat.label))}</th>`).join('');
  const body = labels.map(row => `<tr><th scope="row">${esc(shortLabel(row.label))}</th>${labels.map(col => {
    const label = `${row.label} 对 ${col.label}`;
    if (row.party_id === col.party_id) return `<td class="matrix-diagonal" aria-label="${esc(label)} 自身">—</td>`;
    const level = levels[row.party_id]?.[col.party_id];
    const levelLabel = RELATIONSHIP_LEVEL_LABELS[level] || '暂无等级';
    const related = row.party_id === viewer || col.party_id === viewer;
    if (!related) {
      return `<td class="${relationshipLevelClass(level)}" aria-label="${esc(label)} ${levelLabel}">${levelLabel}</td>`;
    }
    const value = row.party_id === viewer ? outgoing[col.party_id] : incoming[row.party_id];
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      return `<td class="is-related" aria-label="${esc(label)} 无数据">—</td>`;
    }
    const delta = row.party_id === viewer
      ? deltas.outgoing?.[col.party_id]
      : deltas.incoming?.[row.party_id];
    const deltaHTML = typeof delta === 'number' && delta !== 0
      ? `<small class="relationship-delta ${delta > 0 ? 'is-positive' : 'is-negative'}">${delta > 0 ? `+${delta}` : delta}</small>`
      : '';
    return `<td class="is-related ${relationshipLevelClass(level)}" aria-label="${esc(label)} 成对信任 ${value}，${levelLabel}${delta ? `，本次增减 ${delta}` : ''}"><span>${value}</span>${deltaHTML}</td>`;
  }).join('')}</tr>`).join('');
  host.innerHTML = `<p class="matrix-note">我方一行是“我方信任谁”，我方一列是“谁信任我方”；这两处显示数值及本次 +/− 增减，其他格仅显示等级。</p><table class="matrix-table" aria-label="${labels.length} 方成对信任矩阵"><thead><tr><th>看方 / 被看方</th>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

function fullRelationshipMatrixHTML(relationships) {
  if (!relationships || typeof relationships !== 'object') return '';
  const labels = seats();
  const head = labels.map(seat => `<th scope="col">${esc(shortLabel(seat.label))}</th>`).join('');
  const body = labels.map(row => `<tr><th scope="row">${esc(shortLabel(row.label))}</th>${labels.map(col => {
    if (row.party_id === col.party_id) return '<td class="matrix-diagonal">—</td>';
    const value = relationships[row.party_id]?.[col.party_id];
    // 复盘是终局后唯一公开完整精确矩阵的地方（W13）。每一格带 observer→target，
    // 让「场下接触」的信任变化能直接定位到这一格（PRD §9.5 末条）。
    return `<td data-rel-from="${esc(row.party_id)}" data-rel-to="${esc(col.party_id)}"
      data-rel-value="${typeof value === 'number' ? value : ''}"
      aria-label="${esc(row.label)} 对 ${esc(col.label)} ${typeof value === 'number' ? value : '无数据'}">${typeof value === 'number' ? value : '—'}</td>`;
  }).join('')}</tr>`).join('');
  return `<h3>完整成对信任矩阵</h3><p class="matrix-note">终局复盘公开全部精确数值；行是看方，列是被看方。点「场下接触」里的信任变化可定位到对应格。</p><div class="matrix-scroll"><div id="debriefMatrix"><table class="matrix-table"><thead><tr><th>看方 / 被看方</th>${head}</tr></thead><tbody>${body}</tbody></table></div></div>`;
}

/**
 * 复盘「场下接触」一节（W15 / PRD §9.5）：全量账本 + 关系图全貌 + 三个统计。
 *
 * 三个数据都读 `/debrief`（W13 已下发）：`side_talk_ledger` 是全量账本（含被拒 /
 * 谈崩 / 玩家没参加的单），`side_talk_stats` 是服务端现算的四个数，
 * `relationships` 是完整精确矩阵（上一块）。这里只做排版，不重算任何统计、不裁剪。
 *
 * 每笔已接受交易**分别**列双方义务、各自结果、判定事件与信任变化——同一张单
 * 「一方兑现、另一方违约」是常态，用一个「已兑现 / 已违约」盖住两边会读反。
 */
function sideTalkDebriefHTML(payload) {
  const detail = payload?.debrief || {};
  const ledger = Array.isArray(detail.side_talk_ledger) ? detail.side_talk_ledger : [];
  const stats = sideTalkStatsView(detail.side_talk_stats);
  const pairs = sideTalkDebriefPairs(ledger, seats());
  const view = sideTalkDebriefView(app.state, seats(), ledger);
  const statsHTML = stats.rows.map(row => `<span class="side-talk-stat" data-stat="${esc(row.key)}">
      <b>${esc(row.value)}</b><span>${esc(row.label)}</span><small>${esc(row.note)}</small>
    </span>`).join('');
  const pairsHTML = pairs.empty ? '' : `<div class="side-talk-debrief-pairs" aria-label="场下关系图全貌">
      <p class="side-talk-db-label">场下关系图全貌<span>${esc(pairs.ariaLabel)}</span></p>
      <ul>${pairs.rows.map(row => `<li data-pair="${esc(row.key)}">
        <span class="side-talk-db-pair">${esc(row.aLabel)} <i aria-hidden="true">↔</i> ${esc(row.bLabel)}</span>
        <span class="side-talk-db-pair-state">${esc(row.text)}</span>
      </li>`).join('')}</ul>
    </div>`;
  const rowsHTML = view.empty
    ? '<p class="vote-note">本局没有场下接触：没有任何一张交易单落账。</p>'
    : `<div class="side-talk-debrief-list">${view.rows.map(sideTalkDebriefRowHTML).join('')}</div>`;
  return `<section class="side-talk-debrief" id="debriefSideTalk" aria-label="场下接触">
    <h3>场下接触 <span>全量账本 · 含被拒绝 / 谈崩 / 你没参加的单</span></h3>
    <div class="side-talk-stats" aria-label="三统计">${statsHTML}</div>
    ${pairsHTML}
    ${rowsHTML}
  </section>`;
}

function sideTalkDebriefRowHTML(row) {
  const resultCell = side => `<span class="side-talk-db-side" data-who="${esc(row.results[side].who)}">
      <b>${esc(row.results[side].who)}</b>
      <em class="side-talk-result ${esc(row.results[side].tone)}">${esc(row.results[side].label)}</em>
    </span>`;
  const settlements = row.settlements.length
    ? `<ol class="side-talk-db-settlements">${row.settlements.map(entry => `<li data-trust-pair="${esc(entry.trust.pairKey)}" data-result="${esc(entry.result)}" data-trigger="${esc(entry.trigger)}">
        <span class="side-talk-db-obligor">${esc(entry.obligorLabel)}</span>
        <em class="side-talk-result ${esc(entry.resultTone)}">${esc(entry.resultLabel)}</em>
        <span class="side-talk-db-trigger">判定事件：${esc(entry.triggerLabel)}${entry.round ? ` · 第 ${esc(entry.round)} 轮` : ''}</span>
        <button type="button" class="ghost-button side-talk-trust" data-action="locate-trust"
          data-observer="${esc(entry.trust.observer)}" data-target="${esc(entry.trust.target)}"
          title="在完整矩阵里定位这一格">${esc(entry.trust.text)}</button>
      </li>`).join('')}</ol>`
    : '<p class="side-talk-db-none">没有判定流水（未接受 / 已拒绝 / 谈崩）。</p>';
  return `<article class="side-talk-db-slip" data-slip="${esc(row.id)}" data-status="${esc(row.status)}"
      data-different="${row.different ? 'true' : 'false'}"
      data-pair-result="${esc(`${row.proposer}:${row.results.proposer.result},${row.counterparty}:${row.results.counterparty.result}`)}">
    <header class="side-talk-db-head">
      <strong>${esc(row.pairLabel)}</strong>
      <span>${esc(row.statusLabel)}${row.rejectLabel ? ` · ${esc(row.rejectLabel)}` : ''}</span>
      <em>${esc(row.initiatorLabel)}${row.round ? ` · 第 ${esc(row.round)} 轮建单` : ''} · ${esc(String(row.hands))}/${esc(String(row.maxHands))} 手</em>
    </header>
    <dl class="side-talk-db-terms">
      <div><dt>${esc(row.proposerLabel)} 欠</dt><dd>${esc(row.terms.proposerOwes.text)}</dd></div>
      <div><dt>${esc(row.counterpartyLabel)} 欠</dt><dd>${esc(row.terms.counterpartyOwes.text)}</dd></div>
    </dl>
    <div class="side-talk-db-results">${resultCell('proposer')}${resultCell('counterparty')}</div>
    ${settlements}
  </article>`;
}

/** 复盘里点「信任变化」→ 高亮完整矩阵的对应格（observer → target）。 */
function locateTrustCell(observer, target) {
  if (!observer || !target) return;
  const cell = document.querySelector(
    `#debriefMatrix [data-rel-from="${CSS.escape(observer)}"][data-rel-to="${CSS.escape(target)}"]`
  );
  if (!cell) {
    showToast('完整矩阵里没有这一格。');
    return;
  }
  document.querySelectorAll('#debriefMatrix .is-trust-flash').forEach(node => node.classList.remove('is-trust-flash'));
  cell.classList.add('is-trust-flash');
  cell.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  announce(`${seatLabel(seats(), observer)} 对 ${seatLabel(seats(), target)} 的信任格已定位。`);
}

function paintActionArea() {
  const state = app.state;
  const status = turnStatus(state, seats());
  const statusNode = $('actionStatus');
  if (statusNode) statusNode.textContent = state?.status === 'ended' ? '已终局' : status.phase === 'my-turn' ? '轮到你' : status.text.replace(/ · 第 \d+ 轮$/, '').replace(/ · 全局第 \d+ 轮$/, '');

  const flow = clauseFlowView(state, { motion: app.motion.pending });
  const hint = $('actionHint');
  const card = selectedCard();
  if (hint) {
    if (!state) hint.textContent = '正在读取局面…';
    else if (state.status === 'ended') hint.textContent = '本场已结束；可以查看复盘与结局图鉴。';
    // 条款冻结 / 最终确认 / 签署期：行动区整块关闭，指路到表决或最终协议。
    else if (flow.present && flow.phase !== 'negotiating') hint.textContent = flow.phase === 'voting'
      ? `本条款已冻结，正在表决（${flow.current?.name || flow.headline}）：行动暂不可提交，请先到「本条款表决」投票。`
      : `全部条款已结算：行动与表决都已关闭，请到「最终协议」签署或拒签。`;
    else if (state.turn && !state.turn.is_my_turn) hint.textContent = `当前是 ${seatLabel(seats(), state.turn.current)} 的回合；轮到你再提交。定向选择只影响下一条发言，不插队。`;
    else if (runMode === 'auto' && !app.driver.takenOver && state.turn?.is_my_turn) hint.textContent = '自动推演中：点「接管本席」后由你出牌；否则 AI 会替你在本人回合行动。';
    else if (card) hint.textContent = card.target_clause
      ? `「${card.name}」必须写入「${card.target_clause}」条款；选中时已替你填入一个可改的报价。`
      : `「${card.name}」可执行 ${(card.action_types || []).map(type => ACTION_TYPE_LABELS[type] || type).join(' / ')}。报价在左侧报价板填写。`;
    else hint.textContent = flow.present && flow.current?.name
      ? `本轮谈「${flow.current.name}」：选一张策略卡，或直接填写左侧报价后提交；谈满 ${flow.maxRounds} 轮或全员收敛即进入表决。`
      : '选一张策略卡，或直接填写左侧报价后提交；公开声明会一起写入行动历史。';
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
  paintSideTalkEntry();
}

/**
 * 行动区的「场下接触」入口（W14）。
 *
 * 开关口径与服务端一致：双边局没有旁人、纯自动推演局没有场下（`SIDE_TALK_DISABLED`）。
 * 条款冻结 / 最终确认期仍允许打开面板——那时候发起会被拒，但**回应**已有交易单
 * 仍然合法，所以按钮不按条款阶段整个关掉，只在面板里写明「现在不能发起」。
 */
function paintSideTalkEntry() {
  const state = app.state;
  const button = $('sideTalkEntry');
  const hint = $('sideTalkHint');
  const enabled = sideTalkEnabled(state, runMode);
  const slips = sideTalkSlips(state, seats(), myActor());
  app.sideTalk.slips = slips;
  if (button) {
    button.hidden = !enabled;
    button.disabled = !enabled || app.busy;
    const waiting = slips.waiting.length;
    button.textContent = waiting ? `场下接触 · 待回应 ${waiting}` : '场下接触';
    button.classList.toggle('is-waiting', waiting > 0);
    button.title = enabled
      ? '与另一席位私下交换行动承诺（不占行动点、不进公开日志）'
      : '本局不启用场下接触：双边局没有旁人，纯自动推演局没有场下';
  }
  if (hint) hint.hidden = !enabled;
}

/**
 * 密使卡片（W15）：AI 发起、此刻等我回应的交易单，在回合边界主动弹出来。
 *
 * 三条硬口径（PRD §9.4 / 阶段划分 §3.5 / §12.14 移交第 1 条）：
 *   · **不理 = 默认拒绝**：只在本页记一个忽略号，不发请求；服务端在目标条款
 *     `ballot_open` 时记 `rejected(timeout)`，不扣信任、不记违约。
 *   · **不阻塞回合推进**：用页面里的非模态 aside，不进 `#modalOverlay`、不
 *     `stopDriver()`、不抢焦点，所以卡片在的时候 AI 照常推进、玩家照常行动。
 *   · **没有倒计时**：卡片不读墙钟、不自造计时器；「什么时候作废」由服务端
 *     的事件扫描决定。
 */
function paintSideTalkEnvoy() {
  const host = $('sideTalkEnvoy');
  if (!host) return;
  // 与入口同一口径：双边局没有旁人、纯自动推演局没有场下、终局后不再弹卡片。
  const view = sideTalkEnabled(app.state, runMode)
    ? sideTalkEnvoys(app.state, seats(), myActor(), app.sideTalk.dismissed)
    : { rows: [], count: 0, empty: true, ids: [] };
  app.sideTalk.envoy = view;
  host.hidden = view.empty;
  if (view.empty) {
    host.innerHTML = '';
    app.sideTalk.envoySeen = [];
    return;
  }
  host.innerHTML = view.rows.map(row => sideTalkEnvoyCardHTML(row)).join('');
  // 新出现一张卡时只播报「谁发起」，不播报交易内容给旁人听。
  const fresh = view.ids.filter(id => !app.sideTalk.envoySeen.includes(id));
  if (app.sideTalk.envoySeen.length && fresh.length) {
    announce(`收到一张密使卡片：${view.rows[0].otherLabel}发起场下接触。`);
    showToast('收到一张密使卡片');
  }
  app.sideTalk.envoySeen = view.ids;
}

function sideTalkEnvoyCardHTML(row) {
  return `<article class="side-talk-envoy-card" data-slip="${esc(row.id)}" data-status="${esc(row.status)}">
    <header class="side-talk-envoy-head">
      <span class="side-talk-envoy-tag">密使卡片</span>
      <strong>${esc(row.headline)}</strong>
      <em>${esc(row.kicker)}</em>
    </header>
    <dl class="side-talk-slip-terms">
      <div><dt>我方欠</dt><dd>${esc(row.terms.mine.text)}</dd></div>
      <div><dt>对方欠</dt><dd>${esc(row.terms.theirs.text)}</dd></div>
    </dl>
    <div class="side-talk-slip-actions side-talk-envoy-actions">
      <button type="button" class="primary-button" data-action="side-talk-accept" data-slip="${esc(row.id)}">接受</button>
      <button type="button" class="ghost-button" data-action="side-talk-counter" data-slip="${esc(row.id)}">还价</button>
      <button type="button" class="ghost-button" data-action="side-talk-reject" data-slip="${esc(row.id)}">拒绝</button>
      <button type="button" class="ghost-button side-talk-ignore" data-action="side-talk-ignore" data-slip="${esc(row.id)}">不理</button>
    </div>
    <p class="side-talk-envoy-note">${esc(row.note)}</p>
  </article>`;
}

/** 「不理」：本页收起这张卡，不发任何请求（服务端开票时才记 timeout）。 */
function ignoreSideTalk(slipId) {
  if (!slipId) return;
  if (!app.sideTalk.dismissed.includes(slipId)) app.sideTalk.dismissed.push(slipId);
  paintSideTalkEnvoy();
  showToast('已收起密使卡片：不理 = 默认拒绝，不扣信任');
  announce('已收起密使卡片；不理视为默认拒绝，不记违约、不扣信任。');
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
  // 关掉就把内容清空：留着旧 DOM 会让「隐藏但可查询」的按钮参与自动化断言
  // （也避免下次打开前的一瞬看到上一份正文）。
  const body = $('modalBody');
  const foot = $('modalFoot');
  if (body) body.innerHTML = '';
  if (foot) foot.innerHTML = '';
  delete overlay.dataset.kind;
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
  const flow = clauseFlowView(state, { motion: app.motion.pending });
  const ballot = ballotView(state);
  const protocol = protocolView(state);
  const feedback = app.voteFeedback.text
    ? `<p class="vote-feedback ${app.voteFeedback.tone === 'error' ? 'is-error' : 'is-ok'}" role="status">${esc(app.voteFeedback.text)}</p>`
    : '<p class="vote-feedback" role="status"></p>';

  $('modalBody').innerHTML = flow.present
    ? `${clauseLineHTML(state, flow, ballot)}${ballotBlockHTML(state, flow, ballot, protocol)}${protocolBlockHTML(state, protocol)}${negotiationSignHTML(state, flow)}${feedback}`
    : `${legacyVoteBlockHTML(state)}${feedback}`;
  $('modalFoot').innerHTML = '<button type="button" class="ghost-button" data-action="close-modal">返回会场</button>';
}

/** 弹窗顶部的两行：表决规则（服务端阈值）+ 条款流程（当前条款 / 轮次 / 阶段 / 结束原因）。 */
function clauseLineHTML(state, flow, ballot) {
  const rule = voteRuleText(state.vote_rule, ballot.tally || state.vote_tally);
  const reason = flow.reasonLabel ? ` · 结束原因：${flow.reasonLabel}` : '';
  return `<p class="vote-rule-line">${esc(rule)}</p>
    <p class="clause-line">${esc(flow.headline)} · ${esc(flow.phaseLabel)}${esc(reason)}</p>`;
}

/** 当前条款的表决块：还没开票就明确说「没有票可投」，不拿空 tally 冒充票数。 */
function ballotBlockHTML(state, flow, ballot, protocol) {
  const ended = state.status !== 'active';
  const canVote = ballot.open && ballot.canVote && !app.busy && !ended;
  const tally = ballot.tally;
  const counts = { yes: tally ? tally.yes : 0, no: tally ? tally.no : 0, abstain: tally ? tally.abstain : 0 };
  const pills = ballot.open
    ? [
      `<span class="vote-pill yes">赞成 ${counts.yes}</span>`,
      `<span class="vote-pill no">反对 ${counts.no}</span>`,
      `<span class="vote-pill abstain">弃权 ${counts.abstain}</span>`,
      `<span class="vote-pill">已投 ${ballot.cast} / ${ballot.total}</span>`,
      ballot.remaining ? `<span class="vote-pill">未投票 ${ballot.remaining}</span>` : '',
      tally && tally.passed ? '<span class="vote-pill yes">已达通过线</span>' : ''
    ].filter(Boolean).join('')
    : '';
  const decisionRows = seats().map(seat => {
    const vote = ballot.votes?.[seat.party_id] || null;
    const signing = protocol.ready
      ? (protocol.signingRows.find(item => item.party === seat.party_id)?.decisionLabel || '—')
      : '—';
    return `<tr class="${seat.party_id === myActor() ? 'is-me' : ''}">
      <td>${esc(seat.label)}</td>
      <td>${vote ? voteLabel(vote) : '未投票'}</td>
      <td>${esc(signing)}</td>
    </tr>`;
  }).join('');
  const body = ballot.open
    ? `<div class="vote-summary">${pills}</div>
      <table class="vote-table">
        <thead><tr><th>席位</th><th>本条款表决</th><th>最终协议</th></tr></thead>
        <tbody>${decisionRows}</tbody>
      </table>
      <div class="vote-choice" role="group" aria-label="本条款表决">
        ${['yes', 'no', 'abstain'].map(value => `<button type="button" data-action="vote" data-vote="${value}" aria-pressed="${ballot.myVote === value}"${canVote ? '' : ' disabled'}>${voteLabel(value)}</button>`).join('')}
      </div>
      <p class="vote-note">${esc(ballot.note)}</p>
      ${tally && tally.threshold
        ? `<p class="vote-note">通过线 ${tally.threshold} / ${tally.total}（服务端 vote_rule 计算）${tally.vetoed && tally.vetoed.length ? ` · 否决权席位反对：${esc(tally.vetoed.join('、'))}` : ''}。决议由服务端判定，本页不推算。</p>`
        : '<p class="vote-note">服务端未返回本轮门槛，页面只显示票面。</p>'}
      <p class="vote-note is-quiet">冻结文本：${esc(ballot.draftLabel)} · 表决 ${esc(ballot.ballotId || '—')}（提案 v${ballot.proposalVersion}）</p>`
    : `<p class="vote-note">${esc(ballot.note)}</p>`;
  return `<section class="vote-block" aria-label="本条款表决">
    <h3 class="block-title">本条款表决 <span>${ballot.open ? `${esc(ballot.clauseName)} · ${esc(ballot.ballotId || '')}` : '未开票'}</span></h3>
    ${body}
  </section>`;
}

/** 最终协议块：三计数 + 逐条款归属 + 签署门（签 / 拒签）。 */
function protocolBlockHTML(state, protocol) {
  const summary = protocol.summary;
  const pills = summary
    ? [
      `<span class="protocol-pill is-modified">修改 ${summary.modified} 项</span>`,
      `<span class="protocol-pill is-maintained">维持现状 ${summary.maintained} 项</span>`,
      `<span class="protocol-pill is-rejected">未采用 ${summary.rejected} 项</span>`,
      `<span class="protocol-pill">已结算 ${summary.settled} / ${summary.total}</span>`
    ].join('')
    : '';
  const rows = protocol.rows.map(row => `<tr class="protocol-row is-${esc(row.result || row.status)}">
      <td>${String(row.ordinal).padStart(2, '0')}</td>
      <td>${esc(row.name)}${row.reasonLabel ? `<small>${esc(row.reasonLabel)}</small>` : ''}</td>
      <td>${esc(row.baselineLabel || '—')}</td>
      <td>${esc(row.tallyText || '未表决')}</td>
      <td>${esc(row.resultLabel)}</td>
      <td>${esc(row.finalLabel)}</td>
    </tr>`).join('');
  const signingText = protocol.ready
    ? `签署门：已签 ${protocol.signedCount} · 拒签 ${protocol.declinedCount} · 待表态 ${protocol.pendingCount}${protocol.complete ? ' · 全部席位已表态' : ''}`
    : '签署门：条款尚未全部结算，暂不能签整份协议。';
  // 逐席表态表：签 / 拒签 / 待表态一律读 clause.signing，前端不自己数。
  const signingTable = protocol.ready
    ? `<table class="vote-table signing-table" aria-label="最终协议逐席表态">
        <thead><tr><th>席位</th><th>最终协议</th><th>最后一票</th></tr></thead>
        <tbody>${protocol.signingRows.map(row => `<tr class="${row.party === myActor() ? 'is-me' : ''}">
          <td>${esc(row.label)}</td>
          <td>${esc(row.decisionLabel)}</td>
          <td>${esc(row.clauseVoteLabel)}</td>
        </tr>`).join('')}</tbody>
      </table>`
    : '';
  const actions = protocol.ready && !protocol.ended
    ? `<div class="protocol-actions">
        <button type="button" class="primary-button" data-action="sign-agree"${protocol.canSign && !app.busy ? '' : ' disabled'}>${protocol.myDecision === 'signed' ? '已签署最终协议' : '签署最终协议'}</button>
        <button type="button" class="ghost-button" data-action="sign-decline"${protocol.canSign && !app.busy ? '' : ' disabled'}>${protocol.myDecision === 'declined' ? '已拒签' : '拒签最终协议'}</button>
        <small>拒签不回滚任何已锁定条款，只让结局按「部分签署」计算。</small>
      </div>`
    : '';
  const rejectedNote = protocol.rows.some(row => row.result === 'rejected')
    ? '<p class="vote-note">「未采用」= 无原条款或冻结文本为空：该提案不写进最终协议，表决结论不因后续协商改变。</p>'
    : '';
  return `<section class="protocol-block" aria-label="最终协议">
    <h3 class="block-title">最终协议 <span>${esc(protocol.progressText || '')}</span></h3>
    <div class="protocol-pills">${pills}</div>
    <table class="protocol-table">
      <thead><tr><th>#</th><th>条款</th><th>原条款</th><th>表决</th><th>归属</th><th>最终文本</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <p class="vote-note">${esc(signingText)}</p>
    ${signingTable}
    ${rejectedNote}
    ${actions}
  </section>`;
}

/** 谈判期仍保留「签当前文本」：只记录本人签了当前报价版本，不终止谈判。 */
function negotiationSignHTML(state, flow) {
  if (flow.phase !== 'negotiating' || flow.ended) return '';
  const mySign = state.signatures?.[myActor()];
  const label = mySign !== undefined && mySign !== null ? `已签当前文本 v${mySign}` : '签当前文本';
  return `<div class="sign-row">
    <span>谈判期签署只记录「本人签了当前文本」，不终止谈判；整份协议在全部条款结算后单独签。</span>
    <button type="button" class="ghost-button" data-action="sign-current"${app.busy ? ' disabled' : ''}>${esc(label)}</button>
  </div>`;
}

/** 没有条款投影时的回退：老服务端只有整桌表决，照旧渲染，不装作有条款流程。 */
function legacyVoteBlockHTML(state) {
  const tally = state.vote_tally;
  const votes = state.votes || {};
  const ended = state.status !== 'active';
  const mine = votes[myActor()] || null;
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
  const rows = signatureStats(state, seats()).rows.map(row => `<tr class="${row.party === myActor() ? 'is-me' : ''}">
      <td>${esc(row.label)}</td>
      <td>${row.signed ? `已签署 v${esc(row.version)}` : '未签署'}</td>
      <td>${voteLabel(row.vote)}</td>
    </tr>`).join('');
  return `<p class="vote-rule-line">${esc(voteRuleText(state.vote_rule, tally))}</p>
    <p class="clause-line">服务端未返回逐条款投影：本页只显示整桌票面。</p>
    <div class="vote-summary">
      <span class="vote-pill yes">赞成 ${shown.yes}</span>
      <span class="vote-pill no">反对 ${shown.no}</span>
      <span class="vote-pill abstain">弃权 ${shown.abstain}</span>
      <span class="vote-pill">已投 ${shown.cast} / ${shown.total}</span>
      ${shown.remaining ? `<span class="vote-pill">未表决 ${shown.remaining}</span>` : ''}
    </div>
    <table class="vote-table">
      <thead><tr><th>席位</th><th>签署</th><th>表决</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="vote-choice" role="group" aria-label="我的表决">
      ${['yes', 'no', 'abstain'].map(value => `<button type="button" data-action="vote" data-vote="${value}" aria-pressed="${mine === value}"${canVote ? '' : ' disabled'}>${voteLabel(value)}</button>`).join('')}
    </div>
    <p class="vote-note">${ended ? '本场已终局：投票与签署均由服务端关闭。' : '每位席位各一票；全员投完服务端才结算，前端不推算结论。'}</p>`;
}

async function castVote(vote) {
  if (app.busy) return;
  const ballot = ballotView(app.state);
  if (app.state?.status !== 'active') {
    setVoteFeedback('本场已终局，不能投票。', 'error');
    paintVoteModal();
    return;
  }
  if (!ballot.open) {
    setVoteFeedback('当前没有开着的条款表决：本轮谈完（收敛 / 2/3 动议 / 第 5 轮上限）才开票。', 'error');
    paintVoteModal();
    return;
  }
  if (!ballot.canVote) {
    setVoteFeedback('本条款你已经投过：一席一票，提交后不可修改。', 'error');
    paintVoteModal();
    return;
  }
  const indexBefore = ballot.index;
  app.busy = true;
  setVoteFeedback('正在提交表决…');
  paintVoteModal();
  const result = await api.vote(
    vote,
    ballot.ballotId,
    `mp-vote-${ballot.ballotId}-${myActor()}-${vote}`
  );
  app.busy = false;
  if (!result.ok) {
    const code = result.data?.engine_error || result.data?.error;
    // 票绑在 ballot 上：拿的是旧文本 / 旧版本时服务端回真正的 ballot_id 与最新局面。
    if (code === 'BALLOT_MISMATCH' || code === 'VERSION_CONFLICT' || code === 'CLAUSE_NOT_VOTING') {
      const fresh = await api.state();
      if (fresh.ok) applyState(fresh.data);
      const real = result.data?.ballot_id ? `（服务端当前表决 ${result.data.ballot_id}）` : '';
      setVoteFeedback(`${describeError(result)}${real} 已按服务端最新局面刷新，请确认后再投。`, 'error');
      paintVoteModal();
      schedulePump(400);
      return;
    }
    if (result.data?.current_state) applyState(result.data.current_state);
    setVoteFeedback(describeError(result), 'error');
    paintVoteModal();
    return;
  }
  const ended = result.data.status !== 'active';
  const settled = result.data.clause?.states?.[indexBefore];
  const settledNow = Boolean(settled && settled.locked && settled.status !== 'voting');
  const outcome = settledNow
    ? `本条款已结算：${settled.status === 'passed' ? '通过' : '未通过'} · 赞成 ${settled.vote_result?.yes ?? 0} / 反对 ${settled.vote_result?.no ?? 0} / 弃权 ${settled.vote_result?.abstain ?? 0}。`
    : `已提交：${voteLabel(vote)}。`;
  setVoteFeedback(outcome, 'ok');
  applyState(result.data);
  if (ended) {
    closeModal();
    announce(outcome);
    return;
  }
  paintVoteModal();
  announce(outcome);
  // 我方这一票可能刚好让本条款结算：结算后下一条款要继续谈，AI 得接着推进。
  schedulePump(500);
}

/**
 * 签署：一个函数两种语义（与服务端 sign_agreement 一致）。
 *   · 谈判期 → 只记录「本人签了当前文本」，不终止谈判；
 *   · 最终确认 / 签署期 → 签署门：agree=false 为明确拒签。
 */
async function signCurrent(agree = true) {
  if (app.busy) return;
  if (app.state?.status !== 'active') {
    setVoteFeedback('本场已终局，不能签署。', 'error');
    paintVoteModal();
    return;
  }
  const flow = clauseFlowView(app.state, { motion: app.motion.pending });
  const protocol = protocolView(app.state);
  const gate = protocol.ready && flow.phase !== 'negotiating';
  if (gate && protocol.myDecision !== 'pending') {
    setVoteFeedback('本席位已经表过态：签过不能改拒签，拒签过不能补签。', 'error');
    paintVoteModal();
    return;
  }
  app.busy = true;
  setVoteFeedback(gate ? (agree ? '正在签署最终协议…' : '正在拒签最终协议…') : '正在签署当前文本…');
  paintVoteModal();
  const result = await api.sign(agree);
  app.busy = false;
  if (!result.ok) {
    const code = result.data?.engine_error || result.data?.error;
    if (code === 'VERSION_CONFLICT' || code === 'SIGN_ALREADY_DECIDED') {
      const fresh = await api.state();
      if (fresh.ok) applyState(fresh.data);
      setVoteFeedback(`${describeError(result)} 已按服务端最新局面刷新。`, 'error');
      paintVoteModal();
      return;
    }
    if (result.data?.current_state) applyState(result.data.current_state);
    setVoteFeedback(describeError(result), 'error');
    paintVoteModal();
    return;
  }
  const ended = result.data.status !== 'active';
  applyState(result.data);
  const mineVersion = result.data.signatures?.[myActor()];
  const text = gate
    ? (agree
      ? '已签署最终协议。'
      : '已拒签最终协议：不回滚任何已锁定条款，结局按部分签署计算。')
    : `已签当前文本${mineVersion !== undefined ? `（v${mineVersion}）` : ''}。`;
  setVoteFeedback(ended ? `${text} 本场已结算：${result.data.ending_id || '已结束'}。` : text, 'ok');
  paintVoteModal();
  announce(text);
  speakLine(VOICE_LINES.sign);
  if (ended) {
    closeModal();
    return;
  }
  schedulePump(500);
}

/**
 * 结束本条款谈判的动议（W6 入口）。
 *
 * 服务端在**本轮末**按 2/3 支持结算：支持 = 发起人 + 最新正式报价已等于桌面文本
 * 的席位。动议不立刻冻结，也不占回合；同一轮只能提一条（重复提 → 409
 * MOTION_PENDING）。`/state` 不投影待结算动议，所以前端按「本轮 + 本条」缓存
 * 服务端返回的 tally，换轮 / 换条款 / 开票就作废。
 */
async function proposeMotion() {
  if (app.busy) return;
  const view = clauseFlowView(app.state, { motion: app.motion.pending });
  if (!view.present) return;
  if (app.state?.status !== 'active') {
    setMotionFeedback('本场已终局，不能再提动议。', 'error');
    paintClauseNav();
    return;
  }
  if (view.phase !== 'negotiating') {
    setMotionFeedback('当前条款已经冻结，动议入口只在谈判期可用。', 'error');
    paintClauseNav();
    return;
  }
  if (view.motionPending) {
    setMotionFeedback(view.motionText, 'error');
    paintClauseNav();
    return;
  }
  app.busy = true;
  setMotionFeedback('正在提交结束动议…');
  paintClauseNav();
  const result = await api.motion();
  app.busy = false;
  if (!result.ok) {
    if (result.data?.state) applyState(result.data.state);
    setMotionFeedback(describeError(result), 'error');
    paintClauseNav();
    paintActionArea();
    return;
  }
  const tally = result.data.motion || {};
  app.motion.pending = {
    ...tally,
    global_round: result.data.state?.global_round ?? app.state?.global_round,
    clause_index: result.data.state?.clause?.current_clause_index ?? 0
  };
  if (result.data.state) applyState(result.data.state);
  setMotionFeedback(motionText(app.motion.pending, seats()), tally.passed ? 'ok' : '');
  paintClauseNav();
  paintActionArea();
  announce('已提交结束动议');
  schedulePump(500);
}

// ---------------------------------------------------------------------------
// 场下接触（W14）：关系图 + 发起三步 + 待回应
// ---------------------------------------------------------------------------
//
// 三条硬口径：
//   1. **关系图只画 `/state.side_talk_links`**（条目只有 a / b / state）。图上不出现
//      条款、选项、金额、义务方或违约方；两档由 CSS 决定「呼吸 / 常亮」，
//      `prefers-reduced-motion` 下改静态描边。坐标按 `.seat-position-*` 的实际
//      位置现算，不写死一套百分比。
//   2. **发起是三步**（选对象 → 选币种 → 填目标条款 / 选项）：币种选定后自动显示
//      结算事件与结算锚点，不手填期限；确认前必须展示免责声明。
//   3. **回应只对「轮到我」的单开放**（接受 / 还价 / 拒绝）。不理 = 默认拒绝：
//      不记违约、不扣信任，服务端在目标条款 `ballot_open` 时自动作废。
//
// 服务端不给「还剩多少额度」的投影：额度满了就按 409 `SIDE_TALK_LIMIT` 如实提示，
// 不在前端造第二份计数器（W8 冻结口径第 2 条）。

/** 额度命中哪一条的人话（`SIDE_TALK_LIMIT` 的错误体带 `limit`）。 */
const SIDE_TALK_LIMIT_HINTS = {
  session_total: '每局最多 24 张交易单',
  seat_round: '每人每全局轮只能发起 1 次',
  pair_open: '同一对席位只能有 1 条未完成的还价谈判',
  pair_clause: '同一对、同一目标条款只能有 1 条未结交易'
};

/** 三种币种在界面上的一句动作描述（结算事件文案在 core 里，随币种自动显示）。 */
const SIDE_TALK_KIND_ACTIONS = {
  vote: '表决时投赞成',
  propose: '正式提交该选项',
  inaction: '不提交该选项'
};

/** 席位在谈判桌上的实际中心点与半宽/半高（相对 `#tableStage`，单位 px）——画关系图用。 */
function sideTalkPositions() {
  const stage = $('tableStage');
  if (!stage) return { positions: {}, width: 0, height: 0 };
  const box = stage.getBoundingClientRect();
  const positions = {};
  seats().forEach(seat => {
    const node = stage.querySelector(`.seat[data-party="${CSS.escape(seat.party_id)}"]`);
    if (!node) return;
    const rect = node.getBoundingClientRect();
    positions[seat.party_id] = {
      x: rect.left - box.left + rect.width / 2,
      y: rect.top - box.top + rect.height / 2,
      // 半宽/半高一起量：连线端点要停在卡片边框外，不然箭头会被卡片盖住。
      halfWidth: rect.width / 2,
      halfHeight: rect.height / 2
    };
  });
  return { positions, width: box.width, height: box.height };
}

/** 关系图重绘：两档 + 双向箭头，只在当前 `global_round` 有接触时显示。 */
function paintSideTalkGraph() {
  const svg = $('sideTalkGraph');
  if (!svg) return;
  const view = sideTalkGraphView(app.state, sideTalkPositions());
  app.sideTalk.view = view;
  svg.setAttribute('aria-label', view.ariaLabel);
  // SVG 元素没有 `hidden` 这个 IDL 属性（只有 HTMLElement 有）：写 `svg.hidden = false`
  // 只会在对象上加一个 expando，`[hidden]` 属性还在、图永远是 display:none。
  // 所以这里只操作属性，判可见也只看属性 / computed display。
  if (view.empty) {
    svg.setAttribute('hidden', '');
    svg.innerHTML = '';
    return;
  }
  const width = Math.max(1, Math.round(view.width));
  const height = Math.max(1, Math.round(view.height));
  svg.removeAttribute('hidden');
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  const number = value => Number(value).toFixed(1);
  svg.innerHTML = view.rows.map(row => {
    const points = row.points;
    if (!points) return '';
    // 只画线 + 两个箭头 + 一句无障碍文案：这个层里没有任何交易内容可取。
    return `<g class="side-talk-link is-${esc(row.mode)}" data-pair="${esc(row.key)}" data-state="${esc(row.state)}" role="img" aria-label="${esc(row.ariaLabel)}">
      <title>${esc(row.ariaLabel)}</title>
      <line class="side-talk-line" x1="${number(points.x1)}" y1="${number(points.y1)}" x2="${number(points.x2)}" y2="${number(points.y2)}"></line>
      <polygon class="side-talk-arrow" points="${points.arrowA}"></polygon>
      <polygon class="side-talk-arrow" points="${points.arrowB}"></polygon>
    </g>`;
  }).join('');
}

function sideTalkErrorText(result) {
  const data = result?.data || {};
  const limit = data.limit ? SIDE_TALK_LIMIT_HINTS[data.limit] : '';
  if (data.detail) return limit ? `${data.detail}（${limit}）` : data.detail;
  if (data.error && ERROR_TEXT[data.error]) return ERROR_TEXT[data.error];
  return describeError(result);
}

function setSideTalkFeedback(text, tone = '') {
  app.sideTalk.feedback = { text: text || '', tone };
}

/** 幂等号：同一份请求体重放沿用同一个号，换取「重复提交不产生第二张单」。 */
function sideTalkClientId(body) {
  const signature = JSON.stringify({ ...body, client_action_id: null });
  if (app.sideTalk.client && app.sideTalk.client.signature === signature) {
    return app.sideTalk.client.id;
  }
  const id = `st-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  app.sideTalk.client = { signature, id };
  return id;
}

function resetSideTalkDraft() {
  const choices = sideTalkClauseChoices(app.state);
  const open = choices.filter(item => !item.closed);
  const current = choices[app.state?.clause?.current_clause_index ?? 0];
  // 默认填「当前正在谈的那一条」；它已冻结时退回第一条还开着的条款。
  const fallback = (current && !current.closed ? current : open[0]) || choices[0] || null;
  app.sideTalk.step = 1;
  app.sideTalk.mode = 'propose';
  app.sideTalk.slipId = null;
  app.sideTalk.target = null;
  app.sideTalk.orientation = 'proposer';
  app.sideTalk.kinds = { mine: 'vote', theirs: 'propose' };
  app.sideTalk.terms = {
    mine: { clauseId: fallback?.clauseId || '', option: '' },
    theirs: { clauseId: fallback?.clauseId || '', option: '' }
  };
  app.sideTalk.busy = false;
  app.sideTalk.client = null;
  setSideTalkFeedback('', '');
}

async function openSideTalk() {
  if (app.busy) return;
  if (!sideTalkEnabled(app.state, runMode)) {
    showToast(ERROR_TEXT.SIDE_TALK_DISABLED);
    return;
  }
  // 打开前先拉一次：交易单与关系图都是服务端投影，别拿上一轮的缓存当现状。
  const result = await api.state();
  if (result.ok) applyState(result.data);
  resetSideTalkDraft();
  openModal({
    kind: 'side-talk',
    title: '场下接触',
    kicker: 'SIDE TALK',
    body: '<p class="vote-note">正在读取交易账本…</p>',
    foot: '<button type="button" class="ghost-button" data-action="close-modal">返回会场</button>'
  });
  paintSideTalkModal();
  announce('已打开场下接触面板');
}

// ---------------- 弹窗渲染 ----------------

function sideTalkStepsHTML(draft) {
  const steps = [
    { index: 1, label: '选对象' },
    { index: 2, label: '选币种' },
    { index: 3, label: '填目标条款' }
  ];
  return `<ol class="side-talk-steps" aria-label="发起步骤">${steps.map(step => `
    <li class="side-talk-step${step.index === draft.step ? ' is-current' : ''}${step.index < draft.step ? ' is-done' : ''}"
        data-step-chip="${step.index}"${step.index === draft.step ? ' aria-current="step"' : ''}>
      <b>${step.index}</b>${esc(step.label)}
    </li>`).join('')}</ol>`;
}

function sideTalkTargetsHTML(draft) {
  const rows = sideTalkTargetRows(app.state, seats(), myActor());
  if (!rows.length) return '<p class="vote-note">本局没有可以发起场下接触的其他席位。</p>';
  return `<p class="side-talk-lead">选一个发起对象。难度只按「目标对我方」的信任定性给出，<b>不显示接受概率</b>。</p>
    <div class="side-talk-targets" role="group" aria-label="选择发起对象">${rows.map(row => {
      const selected = draft.target === row.party;
      return `<button type="button" class="side-talk-target${selected ? ' is-selected' : ''}"
        data-action="side-talk-target" data-target="${esc(row.party)}" aria-pressed="${selected}">
        <span class="side-talk-target-head">
          <strong>${esc(row.label)}</strong>
          <em class="side-talk-difficulty ${esc(row.difficultyTone)}">${esc(row.difficulty)}</em>
        </span>
        <span class="side-talk-trust">${esc(row.text)}</span>
        <small>${esc(row.note)}</small>
      </button>`;
    }).join('')}</div>`;
}

function sideTalkKindsHTML(draft) {
  const groups = [
    { side: 'mine', label: '我方义务', who: '我方' },
    { side: 'theirs', label: '对方义务', who: '对方' }
  ];
  return `${sideTalkTargetLineHTML(draft)}<p class="side-talk-lead">一张交易单有两项义务：我方欠什么、对方欠什么。币种选定后不能靠还价换掉（换币种等于另开一张单）。</p>
    ${groups.map(group => {
      const kind = draft.kinds?.[group.side] || 'vote';
      return `<section class="side-talk-kind-group" data-side="${group.side}">
        <h4>${group.label}<span>${esc(SIDE_TALK_KIND_LABELS[kind] || '')}</span></h4>
        <div class="side-talk-kind-row" role="group" aria-label="${group.label}币种">
          ${Object.keys(SIDE_TALK_KIND_LABELS).map(item => {
            const active = kind === item;
            return `<button type="button" class="side-talk-kind${active ? ' is-selected' : ''}"
              data-action="side-talk-kind" data-side="${group.side}" data-kind="${item}"
              aria-pressed="${active}">
              <strong>${esc(SIDE_TALK_KIND_LABELS[item])}</strong>
              <small>${esc(SIDE_TALK_KIND_ACTIONS[item] || '')}</small>
            </button>`;
          }).join('')}
        </div>
        <p class="side-talk-settle">${esc(sideTalkSettlementText(kind, group.who))}</p>
      </section>`;
    }).join('')}
    <p class="side-talk-anchor">${esc(sideTalkAnchorText(app.state, draft))}</p>`;
}

/**
 * 第 2 / 3 步顶部的一行「跟谁、什么币种」：进入条款页后对象卡已经收起，
 * 不补这一行玩家就得凭记忆反推「这张单是给谁的」。
 */
function sideTalkTargetLineHTML(draft) {
  if (!draft.target) return '';
  const label = seatLabel(seats(), draft.target);
  return `<p class="side-talk-target-line">发起对象<b>${esc(label)}</b><span>我方（${esc(SIDE_TALK_KIND_LABELS[draft.kinds.mine])}）↔ 对方（${esc(SIDE_TALK_KIND_LABELS[draft.kinds.theirs])}）</span></p>`;
}

function sideTalkClauseSelectHTML(side, term, choices) {
  const selected = choices.find(item => item.clauseId === term.clauseId);
  return `<label class="side-talk-field">
    <span>目标条款</span>
    <select data-side-talk-clause="${side}" aria-label="目标条款">
      <option value="">— 选择条款 —</option>
      ${choices.map(item => `<option value="${esc(item.clauseId)}"${item.clauseId === term.clauseId ? ' selected' : ''}${item.closed ? ' disabled' : ''}>${esc(`${item.clauseId} · ${item.name}`)}${item.closed ? '（已冻结）' : ''}</option>`).join('')}
    </select>
    ${selected?.closed ? `<small class="is-error">${esc(selected.closedNote)}</small>` : ''}
  </label>`;
}

function sideTalkOptionFieldHTML(side, term, choices) {
  const choice = choices.find(item => item.clauseId === term.clauseId);
  if (!choice) {
    return `<label class="side-talk-field"><span>约定选项</span>
      <select data-side-talk-option="${side}" aria-label="约定选项" disabled><option value="">先选目标条款</option></select>
    </label>`;
  }
  if (choice.type === 'numeric') {
    const range = choice.range || {};
    return `<label class="side-talk-field">
      <span>约定取值</span>
      <span class="side-talk-number">
        <input type="number" inputmode="numeric" data-side-talk-option="${side}"
               value="${esc(term.option === '' || term.option === null || term.option === undefined ? '' : String(term.option))}"
               min="${esc(String(range.min ?? 0))}" max="${esc(String(range.max ?? 100))}"
               step="${esc(String(range.step ?? 1))}" placeholder="例如 ${esc(String(choice.initial ?? range.min ?? 0))}"
               aria-label="约定取值">
        <em>${esc(choice.unit || '')}</em>
      </span>
    </label>`;
  }
  return `<label class="side-talk-field">
    <span>约定选项</span>
    <select data-side-talk-option="${side}" aria-label="约定选项">
      <option value="">— 选择选项 —</option>
      ${choice.options.map(option => `<option value="${esc(option)}"${String(term.option) === String(option) ? ' selected' : ''}>${esc(sideTalkOptionLabel(choice, option))}</option>`).join('')}
    </select>
  </label>`;
}

function sideTalkTermsHTML(draft) {
  const choices = sideTalkClauseChoices(app.state);
  const summary = sideTalkDraftSummary(app.state, seats(), draft);
  const problem = sideTalkDraftProblem(app.state, draft);
  const locked = draft.mode === 'counter'
    ? `<div class="side-talk-locked">还价沿用原单的对象与币种：与 <b>${esc(summary.targetLabel)}</b> · 我方（${esc(SIDE_TALK_KIND_LABELS[draft.kinds.mine])}）↔ 对方（${esc(SIDE_TALK_KIND_LABELS[draft.kinds.theirs])}）<span>币种不能换，只能改目标条款 / 选项</span></div>`
    : '';
  const groups = [
    { side: 'mine', label: '我方义务' },
    { side: 'theirs', label: '对方义务' }
  ];
  const panel = draft.mode === 'propose' && !sideTalkCanPropose(app.state)
    ? `<p class="side-talk-note is-blocked">本条款已冻结 / 已进入最终确认：现在不能提交新的场下接触，只能回应已有的交易单。</p>`
    : '';
  const targetLine = draft.mode === 'propose' ? sideTalkTargetLineHTML(draft) : '';
  return `${locked}${panel}${targetLine}
    ${groups.map(group => {
      const term = draft.terms?.[group.side] || { clauseId: '', option: '' };
      const kind = draft.kinds?.[group.side] || 'vote';
      return `<section class="side-talk-term" data-side="${group.side}">
        <h4>${group.label}<span>${esc(SIDE_TALK_KIND_LABELS[kind] || '')}</span></h4>
        ${sideTalkClauseSelectHTML(group.side, term, choices)}
        ${sideTalkOptionFieldHTML(group.side, term, choices)}
        <p class="side-talk-term-preview">${esc(summary.rows.find(row => row.side === group.side)?.text || '')}</p>
      </section>`;
    }).join('')}
    <p class="side-talk-anchor">${esc(sideTalkAnchorText(app.state, draft))}</p>
    <div class="side-talk-summary">
      <strong>${esc(summary.headline)}</strong>
      <span>${esc(problem
        ? `还有条件没填完：${problem}`
        : (draft.mode === 'counter' ? '确认后提交还价，仍轮到对方回应。' : '确认后发起交易单，对方可以接受 / 还价 / 拒绝。'))}</span>
    </div>`;
}

function sideTalkSlipCardHTML(row) {
  return `<article class="side-talk-slip${row.waiting ? ' is-waiting' : ''}" data-slip="${esc(row.id)}" data-status="${esc(row.status)}">
    <header class="side-talk-slip-head">
      <strong>${esc(row.otherLabel)} · ${esc(row.id)}</strong>
      <span>${esc(row.turnLabel)}${row.hands ? ` · 第 ${row.hands} / ${row.maxHands} 手` : ''}</span>
    </header>
    <dl class="side-talk-slip-terms">
      <div><dt>我方欠</dt><dd>${esc(row.terms.mine.text)}</dd></div>
      <div><dt>对方欠</dt><dd>${esc(row.terms.theirs.text)}</dd></div>
    </dl>
    ${row.waiting ? `<div class="side-talk-slip-actions">
      <button type="button" class="primary-button" data-action="side-talk-accept" data-slip="${esc(row.id)}">接受</button>
      <button type="button" class="ghost-button" data-action="side-talk-counter" data-slip="${esc(row.id)}">还价</button>
      <button type="button" class="ghost-button" data-action="side-talk-reject" data-slip="${esc(row.id)}">拒绝</button>
      <small>不理 = 默认拒绝：不记违约、不扣信任，服务端会在目标条款开票时作废。</small>
    </div>` : `<p class="side-talk-slip-note">${esc(row.statusLabel)}${row.rejectLabel ? ` · ${row.rejectLabel}` : ''}</p>`}
  </article>`;
}

function sideTalkWaitingHTML(slips) {
  if (!slips.waiting.length) return '';
  return `<section class="side-talk-waiting" aria-label="待你回应的交易单">
    <h3>待你回应<span>${slips.waiting.length} 张</span></h3>
    ${slips.waiting.map(sideTalkSlipCardHTML).join('')}
  </section>`;
}

function sideTalkTrackHTML(slips) {
  const rows = slips.waitingOnOther.concat(slips.closed);
  if (!rows.length) return '';
  return `<section class="side-talk-track" aria-label="我方的场下接触">
    <h3>我方的场下接触<span>${rows.length} 张</span></h3>
    <ul>${rows.map(row => `<li data-slip="${esc(row.id)}" data-status="${esc(row.status)}">
      <span class="side-talk-track-who">${esc(row.otherLabel)} · ${esc(row.id)}</span>
      <span class="side-talk-track-state">${esc(row.turnLabel)}${row.rejectLabel ? ` · ${esc(row.rejectLabel)}` : ''}</span>
    </li>`).join('')}</ul>
  </section>`;
}

function sideTalkFootHTML(draft) {
  const canPropose = sideTalkCanPropose(app.state);
  const label = draft.mode === 'counter' ? '确认还价' : '确认发起';
  // 免责声明放在**页脚**而不是正文末尾：正文会滚动，页脚一直贴在按钮上方，
  // 所以「确认前必须展示」在任何窗口高度下都成立（PRD §9.3）。
  const disclaimer = draft.step === 3
    ? `<p class="side-talk-disclaimer" id="sideTalkDisclaimer" role="note">${esc(SIDE_TALK_DISCLAIMER)}</p>`
    : '';
  return `${disclaimer}<span class="side-talk-foot-actions">${[
    '<button type="button" class="ghost-button" data-action="close-modal">返回会场</button>',
    draft.step > 1 ? '<button type="button" class="ghost-button" data-action="side-talk-prev">上一步</button>' : '',
    draft.step < 3
      ? `<button type="button" class="primary-button" data-action="side-talk-next"${draft.step === 1 && (!draft.target || !canPropose) ? ' disabled' : ''}>下一步</button>`
      : `<button type="button" class="primary-button" data-action="side-talk-submit"${draft.busy ? ' disabled' : ''}>${esc(label)}</button>`
  ].join('')}</span>`;
}

function paintSideTalkModal() {
  if (app.modal.kind !== 'side-talk') return;
  const body = $('modalBody');
  const foot = $('modalFoot');
  if (!body || !foot) return;
  const state = app.state;
  if (!state) {
    body.innerHTML = '<p class="vote-note">正在读取局面…</p>';
    foot.innerHTML = '<button type="button" class="ghost-button" data-action="close-modal">返回会场</button>';
    return;
  }
  const draft = app.sideTalk;
  const slips = sideTalkSlips(state, seats(), myActor());
  draft.slips = slips;
  const feedback = draft.feedback.text
    ? `<p class="side-talk-feedback ${draft.feedback.tone === 'error' ? 'is-error' : draft.feedback.tone === 'ok' ? 'is-ok' : ''}" role="status">${esc(draft.feedback.text)}</p>`
    : '<p class="side-talk-feedback" role="status"></p>';
  const panels = draft.step === 1
    ? `<section class="side-talk-panel" data-panel="1">${sideTalkTargetsHTML(draft)}</section>`
    : draft.step === 2
      ? `<section class="side-talk-panel" data-panel="2">${sideTalkKindsHTML(draft)}</section>`
      : `<section class="side-talk-panel" data-panel="3">${sideTalkTermsHTML(draft)}</section>`;
  // 账本列表只在第 1 步铺开：进到条款页还在滚交易历史，草稿表单会被挤到屏幕外。
  const ledger = draft.step === 1
    ? `${sideTalkWaitingHTML(slips)}${sideTalkTrackHTML(slips)}`
    : sideTalkWaitingHTML(slips);
  body.innerHTML = `${sideTalkStepsHTML(draft)}${ledger}${panels}${feedback}`;
  foot.innerHTML = sideTalkFootHTML(draft);
  const overlay = $('modalOverlay');
  if (overlay) overlay.dataset.kind = 'side-talk';
}

// ---------------- 交互 ----------------

function sideTalkGo(step) {
  const next = Math.max(1, Math.min(3, Number(step) || 1));
  if (next === app.sideTalk.step) return;
  app.sideTalk.step = next;
  if (next === 1) app.sideTalk.mode = 'propose';
  setSideTalkFeedback('');
  paintSideTalkModal();
}

function sideTalkSelectTarget(party) {
  if (!party) return;
  app.sideTalk.target = party;
  app.sideTalk.client = null;
  setSideTalkFeedback('');
  paintSideTalkModal();
}

function sideTalkSelectKind(side, kind) {
  if (side !== 'mine' && side !== 'theirs') return;
  if (!SIDE_TALK_KIND_LABELS[kind]) return;
  app.sideTalk.kinds[side] = kind;
  app.sideTalk.client = null;
  setSideTalkFeedback('');
  paintSideTalkModal();
}

/** 条款 / 选项控件改动：换条款时清掉选项（选项只能属于一个条款）。 */
function onSideTalkTermChange(event) {
  // 数值输入框由 `input` 事件增量更新，这里不重绘（否则失焦时会把焦点抢回来）。
  if (event.target?.tagName === 'INPUT') return false;
  const node = event.target.closest?.('[data-side-talk-clause], [data-side-talk-option]');
  if (!node) return false;
  // `data-side-talk-clause="mine"` / `data-side-talk-option="theirs"`：两侧各一套控件。
  const isClause = node.dataset.sideTalkClause !== undefined;
  const resolved = isClause ? node.dataset.sideTalkClause : node.dataset.sideTalkOption;
  if (resolved !== 'mine' && resolved !== 'theirs') return false;
  const term = app.sideTalk.terms[resolved] || { clauseId: '', option: '' };
  if (isClause) {
    term.clauseId = node.value;
    term.option = '';
  } else {
    term.option = node.value;
  }
  app.sideTalk.terms[resolved] = term;
  app.sideTalk.client = null;
  // 重绘会把控件换掉：按「哪一侧的哪个字段」把焦点放回去。
  const selector = isClause
    ? `[data-side-talk-clause="${resolved}"]`
    : `[data-side-talk-option="${resolved}"]`;
  paintSideTalkModal();
  document.querySelector(selector)?.focus({ preventScroll: true });
  return true;
}

async function submitSideTalk() {
  const state = app.state;
  const draft = app.sideTalk;
  if (draft.busy || app.busy || !state) return;
  const action = draft.mode === 'counter' ? 'counter' : 'propose';
  // 冻结 / 最终确认期不能发起新单；还价与接受是对已有交易单的回应，仍走服务端校验。
  if (action === 'propose' && !sideTalkCanPropose(state)) {
    setSideTalkFeedback('本条款已冻结 / 已进入最终确认：现在不能提交新的场下接触。', 'error');
    paintSideTalkModal();
    return;
  }
  const problem = sideTalkDraftProblem(state, draft);
  if (problem) {
    setSideTalkFeedback(problem, 'error');
    paintSideTalkModal();
    return;
  }
  const body = buildSideTalkBody(draft, {
    action,
    slipId: draft.slipId,
    baseVersion: state.version
  });
  body.client_action_id = sideTalkClientId(body);
  draft.busy = true;
  setSideTalkFeedback(action === 'counter' ? '正在提交还价…' : '正在发起场下接触…');
  paintSideTalkModal();
  const result = await api.sideTalk(body);
  draft.busy = false;
  if (!result.ok) {
    if (result.data?.current_state) applyState(result.data.current_state);
    setSideTalkFeedback(sideTalkErrorText(result), 'error');
    paintSideTalkModal();
    paintActionArea();
    return;
  }
  applyState(result.data);
  const done = action === 'counter'
    ? '已还价：等对方回应。'
    : '已发起场下接触：等对方回应。';
  resetSideTalkDraft();
  setSideTalkFeedback(done, 'ok');
  paintSideTalkModal();
  paintActionArea();
  showToast(action === 'counter' ? '已提交还价' : '已发起场下接触');
  announce(done);
}

async function respondSideTalk(slipId, action) {
  const state = app.state;
  if (!slipId || app.busy || app.sideTalk.busy || !state) return;
  const body = buildSideTalkBody({ slipId }, { action, baseVersion: state.version });
  body.client_action_id = sideTalkClientId(body);
  app.sideTalk.busy = true;
  setSideTalkFeedback(action === 'accept' ? '正在接受这张单…' : '正在拒绝这张单…');
  paintSideTalkModal();
  const result = await api.sideTalk(body);
  app.sideTalk.busy = false;
  if (!result.ok) {
    if (result.data?.current_state) applyState(result.data.current_state);
    // 密使卡片也可能点了接受 / 拒绝：错误不能只写进弹窗（那是面板关着时看不见的）。
    const text = sideTalkErrorText(result);
    setSideTalkFeedback(text, 'error');
    setMessage(text, 'error');
    showToast(text);
    paintSideTalkModal();
    paintActionArea();
    return;
  }
  applyState(result.data);
  app.sideTalk.client = null;
  app.sideTalk.step = 1;
  app.sideTalk.mode = 'propose';
  app.sideTalk.slipId = null;
  const done = action === 'accept'
    ? '已接受：义务在目标条款开票 / 冻结时结算，兑现或违约届时判定。'
    : '已拒绝：不记违约、不扣信任。';
  setSideTalkFeedback(done, 'ok');
  paintSideTalkModal();
  paintActionArea();
  showToast(action === 'accept' ? '已接受场下交易' : '已拒绝场下交易');
  announce(done);
}

/** 还价：把原单的条件装回第三步（对象 / 币种锁定，只能改条款与选项）。 */
function startSideTalkCounter(slipId) {
  const state = app.state;
  const rows = sideTalkSlips(state, seats(), myActor());
  const row = rows.all.find(item => item.id === slipId);
  const raw = (state?.side_talks || []).find(item => item && item.id === slipId);
  if (!row || !raw) {
    setSideTalkFeedback('找不到这张交易单，请刷新状态后再试。', 'error');
    paintSideTalkModal();
    return;
  }
  const mineKey = row.orientation === 'proposer' ? 'proposer_owes' : 'counterparty_owes';
  const otherKey = row.orientation === 'proposer' ? 'counterparty_owes' : 'proposer_owes';
  const mine = raw.terms?.[mineKey] || {};
  const theirs = raw.terms?.[otherKey] || {};
  app.sideTalk.mode = 'counter';
  app.sideTalk.slipId = slipId;
  app.sideTalk.target = row.other;
  app.sideTalk.orientation = row.orientation;
  app.sideTalk.kinds = { mine: mine.kind || 'vote', theirs: theirs.kind || 'propose' };
  app.sideTalk.terms = {
    mine: { clauseId: mine.clause || '', option: mine.option ?? '' },
    theirs: { clauseId: theirs.clause || '', option: theirs.option ?? '' }
  };
  app.sideTalk.step = 3;
  app.sideTalk.client = null;
  setSideTalkFeedback('还价只能改目标条款 / 选项，不能换币种；提交后仍轮到对方回应。');
  // 从密使卡片点「还价」时弹窗还没开：还价要落到三步面板的第 3 步。
  if (!app.modal.open || app.modal.kind !== 'side-talk') {
    openModal({ kind: 'side-talk', title: '场下接触', kicker: 'SIDE TALK', body: '', foot: '' });
  }
  paintSideTalkModal();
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
    ${clauseDebriefHTML(detail)}
    ${sideTalkDebriefHTML(payload)}
    ${fullRelationshipMatrixHTML(detail.relationships)}
    <p class="vote-note">评分与结论文本由服务端 /debrief 返回，本页不重新加权。</p>`;
  $('modalFoot').innerHTML = `<button type="button" class="ghost-button" data-action="open-gallery">结局图鉴</button>
    <button type="button" class="primary-button" data-action="close-modal">返回会场</button>`;
}

/** 复盘里的条款收口：三计数 + 逐条款归属（服务端 /debrief 的 clause_summary / clause_protocol）。 */
function clauseDebriefHTML(detail) {
  const summary = detail?.clause_summary;
  if (!summary) return '';
  const rows = Array.isArray(detail.clause_protocol) ? detail.clause_protocol : [];
  const table = rows.length
    ? `<table class="protocol-table">
        <thead><tr><th>#</th><th>条款</th><th>表决</th><th>归属</th><th>最终文本</th></tr></thead>
        <tbody>${rows.map(row => `<tr class="protocol-row is-${esc(row.result || '')}">
          <td>${String(Number(row.index) + 1).padStart(2, '0')}</td>
          <td>${esc(row.name || row.clause_id || '')}</td>
          <td>${row.vote_result ? `赞成 ${row.vote_result.yes ?? 0} · 反对 ${row.vote_result.no ?? 0} · 弃权 ${row.vote_result.abstain ?? 0}` : '未表决'}</td>
          <td>${esc(CLAUSE_RESULT_LABELS[row.result] || row.result || '')}</td>
          <td>${row.final_value === null || row.final_value === undefined ? '—' : esc(String(row.final_value))}</td>
        </tr>`).join('')}</tbody>
      </table>`
    : '<p class="vote-note">本局没有已结算的条款（可能按引擎旧路径收口）。</p>';
  return `<h3>条款收口</h3>
    <p class="protocol-pills">
      <span class="protocol-pill is-modified">修改 ${Number(summary.modified) || 0} 项</span>
      <span class="protocol-pill is-maintained">维持现状 ${Number(summary.maintained) || 0} 项</span>
      <span class="protocol-pill is-rejected">未采用 ${Number(summary.rejected) || 0} 项</span>
      <span class="protocol-pill">已结算 ${Number(summary.settled) || 0} / ${Number(summary.total) || 0}</span>
    </p>
    ${table}`;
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
  'clause-motion': () => proposeMotion(),
  vote: button => castVote(button.dataset.vote),
  'sign-agree': () => signCurrent(true),
  'sign-decline': () => signCurrent(false),
  'sign-current': () => signCurrent(true),
  'open-debrief': () => openDebrief(),
  'open-gallery': () => openGallery(),
  'close-modal': () => closeModal(),
  'toggle-auto': () => toggleAuto(),
  'toggle-takeover': () => toggleTakeover(),
  'retry-load': () => boot(),
  // 阶段十一 W14：场下接触（发起三步 + 待回应）
  'open-side-talk': () => openSideTalk(),
  'side-talk-next': () => sideTalkGo(app.sideTalk.step + 1),
  'side-talk-prev': () => sideTalkGo(app.sideTalk.step - 1),
  'side-talk-target': button => sideTalkSelectTarget(button.dataset.target),
  'side-talk-kind': button => sideTalkSelectKind(button.dataset.side, button.dataset.kind),
  'side-talk-submit': () => submitSideTalk(),
  'side-talk-accept': button => respondSideTalk(button.dataset.slip, 'accept'),
  'side-talk-reject': button => respondSideTalk(button.dataset.slip, 'reject'),
  'side-talk-counter': button => startSideTalkCounter(button.dataset.slip),
  // W15：密使卡片「不理」与复盘里「信任变化 → 完整矩阵」的定位。
  'side-talk-ignore': button => ignoreSideTalk(button.dataset.slip),
  'locate-trust': button => locateTrustCell(button.dataset.observer, button.dataset.target),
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
  // 场下接触的数值条款：边输入边更新草案（不重绘，避免打断输入）。
  if (event.target.matches?.('[data-side-talk-option]') && event.target.tagName === 'INPUT') {
    const side = event.target.dataset.sideTalkOption;
    if (side === 'mine' || side === 'theirs') {
      app.sideTalk.terms[side] = { ...(app.sideTalk.terms[side] || {}), option: event.target.value };
      app.sideTalk.client = null;
      // 只同步那一侧的预览文字：整块重绘会让输入框丢焦点。
      const preview = document.querySelector(`.side-talk-term[data-side="${side}"] .side-talk-term-preview`);
      if (preview) {
        const summary = sideTalkDraftSummary(app.state, seats(), app.sideTalk);
        const row = summary.rows.find(item => item.side === side);
        if (row) preview.textContent = row.text;
      }
    }
    return;
  }
  if (event.target.closest('[data-clause-input]')) onQuoteInput(event);
});

document.addEventListener('change', event => {
  if (onSideTalkTermChange(event)) return;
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

// 场下关系图按席位的实际位置画线：窗口尺寸一变（含 700px 断点换版式）就重画。
window.addEventListener('resize', () => {
  if (app.state) paintSideTalkGraph();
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
  checkState: () => ({ ...app.check }),
  // 阶段七 W6 探针：条款导航、当前表决、最终协议与动议
  clauseView: () => clauseFlowView(app.state, { motion: app.motion.pending }),
  ballotView: () => ballotView(app.state),
  protocolView: () => protocolView(app.state),
  signingProgress: () => signingProgress(app.state, seats()),
  commonText: () => commonText(app.state, seats()),
  proposeMotion,
  motionState: () => ({ ...app.motion }),
  // 阶段十一 W14 探针：场下关系图、发起三步与待回应
  openSideTalk,
  paintSideTalkGraph,
  sideTalkGraph: () => app.sideTalk.view,
  sideTalkSlips: () => sideTalkSlips(app.state, seats(), myActor()),
  sideTalkState: () => ({ ...app.sideTalk }),
  sideTalkSelectTarget,
  sideTalkSelectKind,
  sideTalkGo,
  submitSideTalk,
  respondSideTalk,
  startSideTalkCounter,
  // 阶段十一 W15 探针：密使卡片、复盘块、三统计与矩阵联动
  paintSideTalkEnvoy,
  sideTalkEnvoy: () => app.sideTalk.envoy,
  ignoreSideTalk,
  sideTalkDebrief: () => sideTalkDebriefView(app.state, seats(), app.debrief?.debrief?.side_talk_ledger || []),
  sideTalkStats: () => sideTalkStatsView(app.debrief?.debrief?.side_talk_stats),
  sideTalkPairs: () => sideTalkDebriefPairs(app.debrief?.debrief?.side_talk_ledger || [], seats()),
  locateTrustCell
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

import { topic } from './domain/negotiation.js';
import { NegotiationStore } from './stores/NegotiationStore.js';
import {
  DialogueMessages,
  MetricList,
  ModalController,
  NegotiationApp,
  RelationMatrix,
  ReportContent,

  Speech,
  SpeechControls,
  StrategyCards,
  HandFooterContent,
  StatusStrip,
  ClauseBoard,
  ToastController,
  TreeContent,
  TreeDrawerHeader,
  EventLogContent,
  FxSubmitButton,
  escapeHTML,
  formatRound
} from './components/index.js';
import { EventCardController } from './components/cards/index.js';
import { mountGlideSelects } from './components/GlideSelect.js';
import './components/cards/event-card.css';
import { strategyCatalog } from './domain/negotiation.js';
import { CoachPanel } from './components/CoachPanel.js';
import { SituationPanel } from './components/SituationPanel.js';
import { CardDetail } from './components/StrategyPanel.js';
import { BriefingContent } from './components/Briefing.js';
import { resolveCardState, cardUsesFromActions } from './domain/cardState.js';
import { timelineFromHistory, groupHistoryByRound } from './domain/summary.js';
import { ErrorBanner } from './components/ErrorBanner.js';
import { submitAction, injectError, adapterId, ERROR_CATALOG } from './services/adapter.js';
import { actionIdFor, peekActionId, consumeActionId } from './services/idempotency.js';
import { fetchCoach, sanitizeCoach, setCoachMode, getCoachMode, coachRequestCount } from './services/coach.js';
import { ENDGAME_COPY } from './domain/endgame.js';
import { initGradientWaves } from './background/gradientWaves.js';
import { cardRules } from './domain/cardRegistry.js';
import {
  configure as configureApi,
  httpMode,
  getState,
  postAction,
  autoStep,
  getDebrief,
  buildActionBody,
  DEFAULT_BASE
} from './services/serverApi.js';
import { startReplay, replayInitialState, replayNextFrame, replayProgress } from './services/replay.js';
import * as tts from './services/tts.js';

const $ = (selector, root = document) => root.querySelector(selector);
const store = new NegotiationStore();
let replyTimer = null;
let matrixDim = 'affinity';
let treeTrigger = null;
let submitting = false;
let busyLeft = 0;
let busyTimer = null;
let waves = null;

const SPEECH_SIZE_KEY = 'diplomat-speech-size';
let speechSize = 'normal';
try {
  const savedSize = localStorage.getItem(SPEECH_SIZE_KEY);
  if (['normal', 'large', 'xlarge'].includes(savedSize)) speechSize = savedSize;
} catch (_) {}

let readingIndex = -1;
let ttsPrimed = false;
const speechRegistry = new Map();

// 首屏先读偏好、加载系统音色；真正发声仍要等用户手势（浏览器自动播放策略）。
tts.init();
tts.setReadingHandler(setSpeechReading);
tts.setVoicesHandler(renderTtsControls);

$('#app').innerHTML = NegotiationApp({
  state: store.state,
  usedActionPoints: store.usedActionPoints,
  canEndTurn: store.canEndTurn,
  baseActions: store.baseActions,
  ttsPrefs: tts.getPrefs(),
  ttsMode: tts.getMode(),
  speechSize,
  ttsSupported: tts.isSupported(),
  ttsVoices: tts.getVoiceOptions(),
  ttsVoiceInfo: { cn: tts.getVoiceInfo('cn'), us: tts.getVoiceInfo('us') },
  ttsVoicePack: tts.isVoiceServerOnline()
});

// 教练栏挂着右栏手风琴的第一格：模板里只留空槽，首屏由这里填内容
renderCoach();

// 背景：React Bits GradientWaves（dune 预设）。拿不到 WebGL2 时保持 --stage-bg 纯色。
waves = initGradientWaves($('#stageWaves'));

const modal = new ModalController($('#modalOverlay'));
const toast = new ToastController($('#toast'));
const eventCard = new EventCardController();
const appShell = $('.app-shell');
const workspace = $('#workspace');
const fabPositionKey = 'diplomat-fab-pos';

function setPanelA11y(expanded) {
  const panel = $('#strategyPanel');
  const collapse = panel?.querySelector('.collapse-button');
  if (collapse) collapse.setAttribute('aria-expanded', String(expanded));
  const rail = $('.reopen-left');
  if (rail) rail.setAttribute('aria-expanded', String(expanded));
}

function closePanelFocus(restore = true) {
  if (!appShell?.classList.contains('focus-strategy')) return;
  appShell.classList.remove('focus-strategy');
  document.querySelectorAll('.side-panel').forEach(panel => panel.classList.remove('is-panel-focused'));
  if (restore) $('.main-stage')?.focus({ preventScroll: true });
}

function focusPanel() {
  const panel = $('#strategyPanel');
  if (!panel) return;
  closePanelFocus(false);
  appShell.classList.add('focus-strategy');

  document.querySelectorAll('.side-panel').forEach(item => item.classList.toggle('is-panel-focused', item === panel));
  panel.focus({ preventScroll: true });
}

function collapsePanel() {
  closePanelFocus(false);
  workspace?.classList.add('strategy-collapsed');
  setPanelA11y(false);
  $('.reopen-left')?.focus({ preventScroll: true });
}

function reopenPanel() {
  workspace?.classList.remove('strategy-collapsed');
  setPanelA11y(true);
  requestAnimationFrame(() => focusPanel());
}

function initPanelMode() {
  const mobile = window.matchMedia('(max-width: 900px)');
  const sync = () => {
    if (!mobile.matches) return;
    workspace?.classList.remove('strategy-collapsed');
    setPanelA11y(true);
    closePanelFocus(false);
  };
  if (typeof mobile.addEventListener === 'function') mobile.addEventListener('change', sync);
  else if (typeof mobile.addListener === 'function') mobile.addListener(sync);
  sync();
}

function initReportFab() {
  const fab = $('.report-fab');
  if (!fab) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const burstParticles = () => {
    if (reduceMotion.matches) return;
    const count = 10 + Math.floor(Math.random() * 5);
    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 26 + Math.random() * 22;
      const particle = document.createElement('span');
      particle.className = 'fab-particle';
      particle.style.setProperty('--tx', `${Math.cos(angle) * radius}px`);
      particle.style.setProperty('--ty', `${Math.sin(angle) * radius}px`);
      particle.style.setProperty('--d', `${320 + Math.random() * 200}ms`);
      particle.addEventListener('animationend', () => particle.remove(), { once: true });
      setTimeout(() => particle.remove(), 900);
      fab.append(particle);
    }
  };

  const pressBall = () => {
    if (reduceMotion.matches) return;
    fab.classList.add('pressed');
    setTimeout(() => fab.classList.remove('pressed'), 110);
  };

  const clamp = () => {
    if (fab.style.left === '' && fab.style.top === '') return;
    const rect = fab.getBoundingClientRect();
    const maxX = Math.max(0, window.innerWidth - rect.width);
    const maxY = Math.max(0, window.innerHeight - rect.height);
    const x = Math.min(Math.max(0, Number.parseFloat(fab.style.left) || rect.left), maxX);
    const y = Math.min(Math.max(0, Number.parseFloat(fab.style.top) || rect.top), maxY);
    fab.style.left = `${x}px`;
    fab.style.top = `${y}px`;
    fab.style.right = 'auto';
    fab.style.bottom = 'auto';
  };

  let customPosition = false;
  try {
    const saved = JSON.parse(localStorage.getItem(fabPositionKey) || 'null');
    if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) {
      customPosition = true;
      fab.style.left = `${saved.x}px`;
      fab.style.top = `${saved.y}px`;
      fab.style.right = 'auto';
      fab.style.bottom = 'auto';
    }
  } catch (_) {}

  const place = () => {
    if (customPosition) {
      clamp();
      return;
    }
    if (window.matchMedia('(max-width: 900px)').matches) {
      fab.style.left = '';
      fab.style.top = '';
      fab.style.right = '';
      fab.style.bottom = '';
      return;
    }
    const stage = $('.main-stage');
    if (!stage) return;
    const stageRect = stage.getBoundingClientRect();
    const fabRect = fab.getBoundingClientRect();
    const x = Math.min(Math.max(0, stageRect.right - fabRect.width - 24), Math.max(0, window.innerWidth - fabRect.width));
    const y = Math.min(Math.max(0, stageRect.bottom - fabRect.height - 24), Math.max(0, window.innerHeight - fabRect.height));
    fab.style.left = `${x}px`;
    fab.style.top = `${y}px`;
    fab.style.right = 'auto';
    fab.style.bottom = 'auto';
  };
  place();

  let pointerId = null;
  let startX = 0;
  let startY = 0;
  let originX = 0;
  let originY = 0;
  let moved = false;
  let suppressClick = false;

  fab.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    fab.classList.add('dragging');

    const rect = fab.getBoundingClientRect();
    originX = rect.left;
    originY = rect.top;
    startX = event.clientX;
    startY = event.clientY;
    moved = false;
    pointerId = event.pointerId;
    fab.style.left = `${rect.left}px`;
    fab.style.top = `${rect.top}px`;
    fab.style.right = 'auto';
    fab.style.bottom = 'auto';

    try { fab.setPointerCapture(pointerId); } catch (_) {}
  });

  fab.addEventListener('pointermove', event => {
    if (event.pointerId !== pointerId) return;
    const dx = event.clientX - startX;
    const dy = event.clientY - startY;
    if (!moved && Math.hypot(dx, dy) >= 5) {
      moved = true;
      customPosition = true;
    }
    if (!moved) return;
    const rect = fab.getBoundingClientRect();
    const maxX = Math.max(0, window.innerWidth - rect.width);
    const maxY = Math.max(0, window.innerHeight - rect.height);
    fab.style.left = `${Math.min(Math.max(0, originX + dx), maxX)}px`;
    fab.style.top = `${Math.min(Math.max(0, originY + dy), maxY)}px`;
  });

  const finish = event => {
    if (event.pointerId !== pointerId) return;
    try { fab.releasePointerCapture(pointerId); } catch (_) {}
    pointerId = null;
    fab.classList.remove('dragging');
    if (moved) {
      suppressClick = true;
      clamp();
      try {
        const rect = fab.getBoundingClientRect();
        localStorage.setItem(fabPositionKey, JSON.stringify({ x: Math.round(rect.left), y: Math.round(rect.top) }));
      } catch (_) {}
      setTimeout(() => { suppressClick = false; }, 350);
    } else {
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 350);
      pressBall();
      burstParticles();
      openReport();
    }
  };

  fab.addEventListener('pointerup', finish);
  fab.addEventListener('pointercancel', event => {
    if (event.pointerId !== pointerId) return;
    pointerId = null;
    fab.classList.remove('dragging');
    suppressClick = false;
  });
  fab.addEventListener('click', event => {
    if (!suppressClick) return;
    event.preventDefault();
    event.stopPropagation();
    suppressClick = false;
  }, true);

  window.addEventListener('resize', place);
  window.addEventListener('orientationchange', place);
}

function renderStatusStrip() {
  const host = $('#statusStrip');
  if (!host) return;
  const windowState = store.state.responseWindow;
  host.innerHTML = StatusStrip({
    open: windowState.open,
    version: windowState.version,
    remaining: Math.max(0, windowState.deadlineRound - store.state.round),
    transitionUsed: windowState.transitionUsed
  });
}

/** 只重画底部手牌行：高度恒定，选卡不会把行动点顶上去。 */
function updateHandFooter(anim = null) {
  const host = $('#handFooter');
  if (!host) return;
  const state = store.state;
  host.innerHTML = HandFooterContent({
    used: store.usedActionPoints,
    total: state.actionPoints,
    canEndTurn: store.canEndTurn,
    anim,
    phase: state.phase,
    draftCount: state.selectedIds.length
  });
}

/** 报价板弹窗开着且停在签署板上时，把条款表重画一遍（状态/计数随时同步）。 */
function refreshReportBoard() {
  const host = $('#modalContent')?.querySelector('#reportBoard');
  if (!host) return;
  const hadFocus = host.contains(document.activeElement);
  const summary = store.clausesSummary;
  host.innerHTML = ClauseBoard({
    clauses: store.state.clauses,
    drafts: store.state.stanceDrafts,
    offers: store.state.offerDrafts,
    draftCount: Object.keys(store.state.stanceDrafts || {}).length,
    pendingCount: summary.pending + summary.open
  });
  // 重画会把焦点丢到 body：交回弹窗自己的关闭按钮，Esc/Tab 仍可用
  if (hadFocus) $('#modalOverlay [data-action="close-modal"]')?.focus({ preventScroll: true });
}

/** 签署选择器改了就只更新计数与提交按钮，不重画表格，焦点留在原地。 */
function updateDraftFoot() {
  const stat = $('#modalContent .cb-foot-stat');
  if (!stat) return;
  const summary = store.clausesSummary;
  stat.textContent = `已改报价 ${Object.keys(store.state.offerDrafts || {}).length} 条 · 已修订 ${Object.keys(store.state.stanceDrafts || {}).length} 条 · 未决 ${summary.pending + summary.open} 条`;
}

/** 立场一变就把报价框同步过来：接受 = 填对方值，拒绝 = 清空。 */
function syncOfferControl(clauseId) {
  const box = [...document.querySelectorAll('.cb-input, .cb-select')]
    .find(el => el.dataset.clause === clauseId);
  if (!box) return;
  const draft = (store.state.offerDrafts || {})[clauseId];
  if (draft === undefined) {
    box.removeAttribute('data-dirty');
    return;
  }
  box.value = String(draft);
  box.dataset.dirty = '1';
}

/** 当前可用的卡牌使用记录（来自行动账本，冷却 / 每局次数都靠它算） */
function cardUses() {
  return cardUsesFromActions(store.state.actions);
}

function renderStrategy(anim = null) {
  const state = store.state;
  renderStatusStrip();
  if ($('#strategyCards')) $('#strategyCards').classList.toggle('is-readonly', state.ended);
  if ($('#coachSlot')) $('#coachSlot').classList.toggle('is-readonly', state.ended);
  $('#strategyCards').innerHTML = StrategyCards({
    strategies: strategyCatalog,
    selectedIds: state.selectedIds,
    round: state.round,
    uses: cardUses(),
    cardAvailability: state.cardAvailability
  });
  updateHandFooter(anim);
  refreshReportBoard();
  refreshDetail();
}

/* --- 策略卡悬停浮层：贴在卡右侧的详情面板，跟随当前这张卡 ------------- */

function placeDetail(detail, card) {
  const deck = $('#strategyCards');
  if (!deck) return;
  const deckBox = deck.getBoundingClientRect();
  const box = card.getBoundingClientRect();
  const width = detail.offsetWidth;
  const height = detail.offsetHeight;
  const gap = 14;
  // 贴在整片卡区的右侧（不是单张卡的右侧），这样不会盖住另一摞
  const flip = window.innerWidth - deckBox.right < width + gap + 8;
  const left = flip
    ? Math.max(8, deckBox.left - width - gap)
    : Math.min(deckBox.right + gap, window.innerWidth - width - 8);
  const top = Math.min(Math.max(box.top - 6, 8), Math.max(8, window.innerHeight - height - 8));
  detail.classList.toggle('is-left', flip);
  detail.style.left = `${left}px`;
  detail.style.top = `${top}px`;
}

function showDetailFor(card) {
  const detail = $('#cardDetail');
  if (!detail || !card) return;
  const strategy = strategyCatalog.find(item => item.id === card.dataset.strategyId);
  if (!strategy) return;
  const state = resolveCardState(strategy, {
    round: store.state.round,
    uses: cardUses(),
    availability: store.state.cardAvailability
  });
  detail.dataset.family = card.dataset.family || 'shaping';
  detail.innerHTML = CardDetail({ strategy, state });
  detail.classList.add('is-on');
  detail.setAttribute('aria-hidden', 'false');
  placeDetail(detail, card);
}

function hideDetail() {
  const detail = $('#cardDetail');
  if (!detail) return;
  detail.classList.remove('is-on');
  detail.setAttribute('aria-hidden', 'true');
}

/** 选卡会整块重绘卡区，重绘后把浮层接回鼠标下那张卡 */
function refreshDetail() {
  const hovered = $('#strategyCards .strategy-card:hover');
  const active = document.activeElement && document.activeElement.closest
    ? document.activeElement.closest('.strategy-card')
    : null;
  const card = hovered || active;
  if (card) showDetailFor(card);
  else hideDetail();
}

document.addEventListener('pointerover', event => {
  const card = event.target.closest && event.target.closest('.strategy-card');
  if (card && !card.contains(event.relatedTarget)) showDetailFor(card);
});
document.addEventListener('pointerout', event => {
  const card = event.target.closest && event.target.closest('.strategy-card');
  if (card && !card.contains(event.relatedTarget)) hideDetail();
});
document.addEventListener('focusin', event => {
  const card = event.target.closest && event.target.closest('.strategy-card');
  if (card) showDetailFor(card);
});
document.addEventListener('focusout', () => hideDetail());
window.addEventListener('scroll', hideDetail, true);

function renderError() {
  const slot = $('#errorSlot');
  if (!slot) return;
  slot.innerHTML = ErrorBanner({
    error: store.state.error,
    actionId: peekActionId(),
    draftCount: store.state.selectedIds.length,
    busyLabel: busyLeft > 0 ? `立即重试（${busyLeft}）` : ''
  });
}

function renderCoach() {
  const slot = $('#coachSlot');
  if (!slot) return;
  // 重画会把焦点丢到 body：展开/收起按钮本身要保住焦点，键盘连续操作才不断
  const hadFocus = slot.contains(document.activeElement);
  slot.innerHTML = CoachPanel({
    coach: store.state.coach,
    status: store.state.coachStatus,
    collapsed: store.state.coachCollapsed,
    version: store.state.version
  });
  if (hadFocus) slot.querySelector('.coach-head')?.focus({ preventScroll: true });
}

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('coach-timeout')), ms))
  ]);
}

// 教练：fire-and-forget，绝不进入提交链路的 await；不阻塞、不改事实状态
let coachSeq = 0;
async function requestCoach() {
  const seq = ++coachSeq;
  store.patchCoach({ coachStatus: 'pending' });
  renderCoach();

  let attempts = 0;
  const run = async () => {
    attempts += 1;
    let res = { ok: false };
    try {
      res = await withTimeout(fetchCoach(store.state), 8000);
    } catch (_) {
      res = { ok: false };
    }
    if (seq !== coachSeq) return; // 已有更新的一轮请求，丢弃旧结果
    if (!res.ok) {
      if (attempts < 2) {
        setTimeout(run, 1500);
        return;
      }
      store.patchCoach({
        coach: { status: 'failed', items: [], fail_reason: '模型暂不可用，请稍后重试' },
        coachStatus: 'failed'
      });
      renderCoach();
      return;
    }
    const safe = sanitizeCoach(res.coach, store.state);
    store.patchCoach({ coach: safe, coachStatus: (safe && safe.status) || 'ready' });
    renderCoach();
  };
  run();
}

function renderRound() {
  $('#roundNumber').textContent = formatRound(Math.min(store.state.round, store.state.maxRounds));
}

function renderMetrics() {
  $('#metricList').innerHTML = MetricList({
    metrics: store.state.metrics,
    deltas: store.state.metricDeltas || {}
  });
}

/** 朗读高亮：只切换当前气泡的 class，避免全量重绘时丢状态。 */
function setSpeechReading(index) {
  readingIndex = Number.isInteger(index) ? index : -1;
  document.querySelectorAll('article.speech.is-reading').forEach(el => el.classList.remove('is-reading'));
  if (readingIndex >= 0) {
    const target = document.querySelector(`article.speech[data-speech-index="${readingIndex}"]`);
    if (target) target.classList.add('is-reading');
  }
}

function rebuildSpeechRegistry() {
  speechRegistry.clear();
  (store.state.speeches || []).forEach((speech, index) => speechRegistry.set(index, speech));
}

function renderTtsControls() {
  const host = $('#ttsControls');
  if (!host) return;
  host.innerHTML = SpeechControls({
    prefs: tts.getPrefs(),
    mode: tts.getMode(),
    size: speechSize,
    supported: tts.isSupported(),
    voices: tts.getVoiceOptions(),
    voiceInfo: { cn: tts.getVoiceInfo('cn'), us: tts.getVoiceInfo('us') },
    voicePack: tts.isVoiceServerOnline()
  });
}

function applySpeechSize() {
  const scroll = $('#dialogueScroll');
  if (!scroll) return;
  scroll.classList.toggle('speech-size-large', speechSize === 'large');
  scroll.classList.toggle('speech-size-xlarge', speechSize === 'xlarge');
}

/**
 * 在线 / 回放路径的发言是全量重绘出来的，没有 appendSpeech 增量钩子。
 * 这里用「已播指纹」游标只播新出现的发言，历史发言不重播。
 */
function syncTtsAfterState() {
  if (!ttsPrimed) {
    tts.prime(store.state.speeches);
    ttsPrimed = true;
    return;
  }
  tts.notifyNewSpeeches(store.state.speeches);
}

function appendSpeech(speech) {
  const dialogue = $('#dialogueScroll');
  if (!dialogue) return;
  const speeches = store.state.speeches || [];
  let index = speeches.lastIndexOf(speech);
  // 窗口超时这类系统提示只渲染、不写回 store，索引取末尾。
  if (index < 0) index = speeches.length;
  speechRegistry.set(index, speech);
  dialogue.insertAdjacentHTML('beforeend', Speech({ ...speech, index }));
  dialogue.scrollTo({ top: dialogue.scrollHeight, behavior: 'smooth' });
  // 只有这里属于「真正的新增发言」；其余全量重绘一律不触发播报。
  tts.speakSpeech(speech, index);
}

function openReport() {
  closePanelFocus(false);
  const summary = store.clausesSummary;
  const selectedNames = store.state.selectedIds
    .map(id => strategyCatalog.find(item => item.id === id)?.name)
    .filter(Boolean);
  const baseLabel = (store.baseActions || []).find(item => item.used)?.label;
  const hint = selectedNames.length
    ? `本轮出牌：${selectedNames.join('、')} · 填好报价后点「提交本轮」`
    : baseLabel
      ? `本轮基础行动：${baseLabel} · 填好报价后点「提交本轮」`
      : '还没选策略卡或基础行动：先在左侧选一张卡，再回报价板提交';
  modal.open({
    title: '本轮报价板',
    content: `<p class="quote-board-hint">${escapeHTML(hint)}</p>${ReportContent({
      clauses: store.state.clauses,
      drafts: store.state.stanceDrafts,
      offers: store.state.offerDrafts,
      draftCount: Object.keys(store.state.stanceDrafts || {}).length,
      pendingCount: summary.pending + summary.open
    })}`,
    primary: '提交本轮',
    primaryHtml: FxSubmitButton({ label: '提交本轮' }),
    primaryClass: 'fx-submit',
    secondary: '达成协议',
    onPrimary: async button => {
      if (!button || button.disabled || button.classList.contains('ld') || button.classList.contains('ok')) return;
      // 点击 → 折叠成圆、文字淡出、转圈；成功后切对勾再关弹窗。
      button.classList.add('ld');
      button.setAttribute('aria-busy', 'true');
      button.disabled = true;
      const result = await submitTurn({ fromRevision: true });

      if (result === 'ok' && !store.state.ended) {
        button.classList.remove('ld');
        button.classList.add('ok');
        button.setAttribute('aria-busy', 'false');
        await new Promise(resolve => setTimeout(resolve, 800));
        if (button.isConnected) modal.close();
        return;
      }
      if (result === 'ok' && store.state.ended) {
        // submitTurn 已打开终局弹窗，这一页的按钮已经不在 DOM 里了。
        return;
      }

      button.classList.remove('ld', 'ok');
      button.removeAttribute('aria-busy');
      button.disabled = false;
      // 需要补报价 / 补角色条款时留在报价板；其余情况关掉弹窗，
      // 让成功提示或错误横幅回到可见区域，避免“点完没反应”的错觉。
      if (result === 'needs-input' || result === 'busy') {
        refreshReportBoard();
        return;
      }
      modal.close();
    },
    onSecondary: () => { modal.close(); toast.show('演示版：协议已达成'); }
  });
}

function openTree() {
  closePanelFocus(false);
  const drawer = $('#treeDrawer');
  const backdrop = $('#drawerBackdrop');
  const treeBody = $('#treeDrawerBody');
  if (!drawer || !backdrop || !treeBody) return;
  treeTrigger = document.activeElement && document.activeElement.closest
    ? document.activeElement.closest('[data-action="show-tree"]')
    : null;
  if (!treeTrigger) treeTrigger = $('[data-action="show-tree"]');
  const header = drawer.querySelector('.drawer-header');
  const myActor = (store.state.serverScenario?.parties || []).find(party => party.role === '我方')?.actor || 'cn';
  const roundCount = (store.state.history || []).length
    ? groupHistoryByRound(store.state.history, myActor).length
    : (store.state.log || []).length;
  if (header) header.outerHTML = TreeDrawerHeader({
    topic,
    round: Math.min(store.state.round, store.state.maxRounds),
    nodeCount: roundCount + (store.state.ended ? 0 : 1)
  });
  treeBody.innerHTML = TreeContent({ state: store.state, topic });
  appShell.classList.add('tree-open');
  drawer.classList.add('open');
  drawer.setAttribute('aria-hidden', 'false');
  backdrop.classList.add('open');
  drawer.querySelector('[data-action="close-tree"]')?.focus({ preventScroll: true });
}

function closeTree() {
  const drawer = $('#treeDrawer');
  const backdrop = $('#drawerBackdrop');
  if (!drawer || !drawer.classList.contains('open')) return;
  drawer.classList.remove('open');
  drawer.setAttribute('aria-hidden', 'true');
  backdrop?.classList.remove('open');
  appShell.classList.remove('tree-open');
  if (treeTrigger) treeTrigger.focus({ preventScroll: true });
  treeTrigger = null;
}

function jumpToRound(round) {
  if (!Number.isFinite(round) || round < 1) {
    toast.show('无法回到该轮次。');
    return;
  }
  clearTimeout(replyTimer);
  if (!store.rewindTo(round)) {
    toast.show('本场谈判已结束，无法回退。');
    return;
  }
  renderRound();
  renderStrategy();
  renderMetrics();
  renderError();
  renderCoach();
  tts.stop();
  rebuildSpeechRegistry();
  const dialogue = $('#dialogueScroll');
  dialogue.innerHTML = DialogueMessages({ speeches: store.state.speeches, readingIndex });
  dialogue.scrollTop = dialogue.scrollHeight;
  renderTtsControls();
  applySpeechSize();
  closeTree();
  toast.show(`已回到第 ${formatRound(store.state.round)} 轮，会场对话与策略已同步。`);
}

/**
 * 事件卡弹窗基线：null = 还没和第一份服务端状态对齐过。
 * 对齐那一次只记数量、不弹卡——刷新页面重连时不能把历史事件重放一遍。
 */
let knownEventCount = null;

/**
 * 服务端事件列表只增不减；每份新状态到了就比对一次，
 * 新增的卡片依次入队（EventCardController 自己处理并发排队）。
 */
function syncEventCards() {
  const events = store.state.events || [];
  if (knownEventCount === null) {
    knownEventCount = events.length;
    return;
  }
  if (events.length <= knownEventCount) {
    knownEventCount = events.length;
    return;
  }
  const fresh = events.slice(knownEventCount);
  knownEventCount = events.length;
  fresh.forEach(event => eventCard.show(event));
}

/** 顶栏「突发事件」：打开「已发生事件」清单，不再直接弹出事件卡。 */
function openEventLog() {
  closePanelFocus(false);
  store.markEventRead();
  const badge = $('#eventCount');
  if (badge) badge.textContent = String(store.unreadEventCount());
  const events = store.state.events || [];
  modal.open({
    title: '突发事件',
    kicker: 'EVENT LOG',
    content: EventLogContent({ events }),
    note: events.length ? '点击任一条目，回看该事件卡。' : '',
    primary: '返回会场'
  });
}

function resetNegotiation() {
  clearTimeout(replyTimer);
  stopBusyCountdown();
  store.reset();
  // 重置回到开局：基线跟着新状态走，历史事件不重放，徽标按新状态算。
  knownEventCount = (store.state.events || []).length;
  renderRound();
  renderStrategy();
  renderMetrics();
  renderError();
  renderCoach();
  tts.stop();
  rebuildSpeechRegistry();
  $('#dialogueScroll').innerHTML = DialogueMessages({ speeches: store.state.speeches, readingIndex });
  $('#eventCount').textContent = String(store.unreadEventCount());
  renderTtsControls();
  applySpeechSize();
  modal.close();
  toast.show('已重置为第 1 轮，策略与态势均已恢复。');
}

async function endNegotiation(reason = 'withdraw') {
  tts.stop();
  clearTimeout(replyTimer);
  await ensureReport();
  // 先回加载页（loading page/loading.html），由下一屏接管收尾流程；
  // 直接把 query 拼回去，避免相对路径解析时丢掉 location.search。
  location.replace(new URL('loading page/loading.html', location.href).href + location.search);
}

/** 五种终局共用同一个 ModalController；判定与文案来自 domain/endgame.js。 */
function renderEndgame(reason) {
  const copy = ENDGAME_COPY[reason];
  if (!copy) return;
  store.end(reason);
  renderStrategy();
  const state = store.state;
  const judgement = store.judge || { reason, title: copy.title, summary: copy.summary, metricsHint: '' };
  modal.open({
    title: copy.title,
    kicker: copy.kicker,
    content: `<div class="endgame-tone ${copy.tone}"></div><p>${escapeHTML(judgement.summary || '')}</p><p class="endgame-hint">${escapeHTML(judgement.metricsHint || '')}</p>`,
    primary: '查看战报',
    secondary: '重新谈判',
    onPrimary: openReport,
    onSecondary: resetNegotiation
  });
}

function useResponseTransition() {
  const result = store.useTransition();
  if (!result.ok) return;
  renderStatusStrip();
  toast.show('已使用过渡，表态窗口延长 1 轮。');
}

function pickBaseAction(kind) {
  if (kind === 'exit') { requestExit(); return; }
  const result = store.chooseBaseAction(kind);
  if (!result.ok) {
    const messages = {
      ended: '本场谈判已结束。',
      locked: '本轮已锁定，无法再选择基础行动。',
      loading: '本轮提交中，请稍候。',
      used: '本场已使用最后报价。',
      accept: '当前没有可接受的条款。',
      unknown: '未知的基础行动。'
    };
    toast.show(messages[result.reason] || '当前无法使用该基础行动。');
    return;
  }
  if (result.clearedCards) toast.show('已切换为基础行动，卡牌选择已清空');
  renderStrategy();
}

function requestExit() {
  modal.open({
    title: '确认退出谈判？',
    kicker: 'WITHDRAW',
    content: '<p>退出会记为「主动退出」，不是谈判失败。本场将结束并生成战报，当前会场不再接受新的出牌。</p>',
    primary: '确认退出',
    secondary: '继续谈判',
    primaryAction: 'confirm-exit'
  });
}

function confirmExit() {
  const result = store.chooseBaseAction('exit');
  if (!result.ok) {
    toast.show(result.reason === 'loading' ? '本轮提交中，请稍候。' : '当前无法退出谈判。');
    return;
  }
  renderStrategy();
  submitTurn();
}

function toggleStrategy(button) {
  const before = store.state.actionPoints - store.usedActionPoints;
  const result = store.toggleStrategy(button.dataset.strategyId);
  if (!result.ok) {
    const messages = {
      ended: '本场谈判已结束，请重新谈判后再出牌。',
      points: '行动点不足，请取消一张卡牌或选择低消耗策略。',
      unavailable: '这张卡还在冷却或本局已用完，换一张试试。',
      unknown: '未找到该策略，请刷新页面后重试。'
    };
    toast.show(messages[result.reason]);
    if (result.reason === 'points') {
      const points = $('#handFooter .action-points');
      if (points) {
        points.classList.remove('shake');
        void points.offsetWidth;
        points.classList.add('shake');
        points.addEventListener('animationend', () => points.classList.remove('shake'), { once: true });
      }
    }
    return;
  }
  const after = store.state.actionPoints - store.usedActionPoints;
  const anim = after === before ? null : { kind: after < before ? 'spend' : 'restore', from: before, to: after };
  renderStrategy(anim);
  if (result.clearedBaseAction) toast.show('已切换为策略卡，基础行动已清除');
}

// 提交意图的指纹：选卡一变，action_id 就作废重生成（幂等规则）
function selectionSignature() {
  const drafts = Object.keys(store.state.stanceDrafts || {}).sort()
    .map(id => `${id}:${store.state.stanceDrafts[id]}`)
    .join(',');
  return [store.state.selectedIds.slice().sort().join('|'), store.state.baseAction.kind, drafts].join('#');
}

function stopBusyCountdown() {
  clearInterval(busyTimer);
  busyTimer = null;
  busyLeft = 0;
}

function startBusyCountdown(seconds) {
  stopBusyCountdown();
  busyLeft = Math.max(1, Number(seconds) || 3);
  busyTimer = setInterval(() => {
    busyLeft -= 1;
    if (busyLeft <= 0) {
      stopBusyCountdown();
      submitTurn();
      return;
    }
    renderError();
  }, 1000);
}

async function submitTurn(options = {}) {
  if (submitting) return 'busy';
  // http 模式：起手式建好的会话说了算，本地不再跑对手脚本。
  if (httpMode()) return submitServerTurn(options);

  // 规则引擎降级：模型不可用时由程序给一个合法的基础行动，不伪造模型输出
  if (options.fallback) {
    store.clearError();
    const base = strategyCatalog.find(item => item.recommended) || strategyCatalog[0];
    store.state.selectedIds = [base.id];
    renderStrategy();
    toast.show(`已改用规则引擎基础行动：${base.name}`);
  }

  const payload = store.prepareTurn();
  if (!payload) {
    if (options.fromRevision) {
      toast.show('请先修改至少一条条款立场。');
      return 'blocked';
    }
    toast.show(store.state.baseAction.kind !== 'none'
      ? '本轮提交条件尚未满足，请稍候。'
      : '请先选择策略卡或基础行动，或等待本轮提交完成。');
    return 'blocked';
  }

  stopBusyCountdown();
  submitting = true;
  store.clearError();
  store.setPhase('loading');
  renderStrategy();
  renderError();

  const actionId = actionIdFor(selectionSignature());
  const response = await submitAction({
    actionId,
    round: payload.round,
    version: payload.version,
    strategyIds: payload.strategyIds,
    baseAction: payload.baseAction,
    revisions: payload.revisions,
    names: payload.names,
    label: payload.label,
    used: payload.used,
    text: payload.text
  });

  submitting = false;
  store.setPhase('ready');

  if (!response.ok) {
    store.failSubmit(response.error);
    renderStrategy();
    renderError();
    if (response.error.error === 'ROUND_LOCKED') {
      store.lockRound();
      renderStrategy();
    }
    if (response.error.error === 'SESSION_BUSY') startBusyCountdown(response.error.retryAfter);
    return 'error';
  }

  // 成功：先落地事实状态，再触发教练（教练不进 await）
  const turn = store.applyTurn(payload, { actionId, version: response.patch.version });
  clearSpeechDraft();
  const windowTimedOut = store.checkWindowTimeout();
  consumeActionId();
  stopBusyCountdown();

  appendSpeech({
    party: 'cn',
    round: turn.round,
    text: turn.text
  });
  renderStrategy();
  renderRound();
  renderMetrics();
  renderError();

  if (windowTimedOut) {
    store.adjustMetric('trust', -3);
    store.closeResponseWindow();
    appendSpeech({
      system: true,
      label: '窗口超时',
      text: `我方未在窗口内表态，对方视为沉默处理。`
    });
    renderMetrics();
    renderStrategy();
    toast.show('待表态窗口已超时，信任 -3。');
  }

  const judged = store.judge;
  if (judged) {
    if (judged.reason === 'withdraw') toast.show('已按主动退出处理，本场谈判结束。');
    renderEndgame(judged.reason);
    return 'ok';
  }

  toast.show(payload.revisions && payload.revisions.length > 0
    ? '本轮修订已提交'
    : `第 ${turn.round} 轮策略已提交`);

  clearTimeout(replyTimer);
  replyTimer = setTimeout(() => {
    if (store.state.ended) return;
    const reply = store.recordOpponentReply(turn.round);
    appendSpeech(reply);
    renderStrategy();
  }, 650);

  requestCoach();
  return 'ok';
}


// ---------------------------------------------------------------------------
// 战前简报 + 我方自由发言
//
// 简报数据全部来自 /state.scenario（background / parties / redlines）与当前
// 条款；离线演示局没有服务端场景，退回一段固定的 AI 治理背景，不装成真数据。
// ---------------------------------------------------------------------------

function briefingData() {
  const meta = store.state.serverScenario || null;
  const clauses = (store.state.clauses || []).map(clause => ({
    name: clause.name,
    type: clause.type,
    unit: clause.unit || '',
    range: clause.range || null,
    options: clause.options || []
  }));
  if (meta) {
    return {
      offline: false,
      background: meta.background || '本局没有提供背景段落。',
      parties: meta.parties || [],
      redlines: meta.redlines || [],
      clauses
    };
  }
  return {
    offline: true,
    background: '你与美方就「全球 AI 治理框架公约」做双边磋商：审查范围、复核周期、算力配额与数据跨境四条要一条条谈成文本。',
    parties: [
      { name: '中国代表团（我方）', role: '我方', public_position: '主张审查范围明确、期限有限、程序透明，反对把安全审查变成技术壁垒。' },
      { name: '美国代表团（对方）', role: '对方', public_position: '要求可追溯的安全审查；核心技术与数据跨境不接受无条件开放。' }
    ],
    redlines: [],
    clauses
  };
}

function openBriefing() {
  modal.open({
    title: '战前简报',
    kicker: 'BRIEFING',
    content: BriefingContent(briefingData()),
    primary: '知道了，进入会场'
  });
}

/** 每个会话只自动弹一次；手动点顶栏「简报」随时可回看。 */
function maybeAutoBriefing(sessionKey) {
  const key = `diplomat-briefed:${sessionKey}`;
  try {
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
  } catch (_) {}
  openBriefing();
}

function updateComposerCount() {
  const input = $('#speechInput');
  const counter = $('#composerCount');
  if (!input || !counter) return;
  const max = input.maxLength > 0 ? input.maxLength : 600;
  counter.textContent = `${input.value.length} / ${max}`;
}

/** 提交成功后清空草稿：state 由 store 清，输入框在这里清。 */
function clearSpeechDraft() {
  store.state.draftSpeech = '';
  const input = $('#speechInput');
  if (input) input.value = '';
  updateComposerCount();
}

function dismissGuide() {
  $('#playGuide')?.remove();
  try { localStorage.setItem('diplomat-guide-dismissed', '1'); } catch (_) {}
}

// 发言框走事件委托：重画对话流不会把已绑定的监听器丢掉。
document.addEventListener('input', event => {
  if (!event.target || event.target.id !== 'speechInput') return;
  store.state.draftSpeech = event.target.value;
  updateComposerCount();
  updateHandFooter();
});

const actions = {
  'toggle-strategy': toggleStrategy,
  'base-action': button => pickBaseAction(button.dataset.kind),
  'confirm-exit': () => confirmExit(),
  'use-transition': () => useResponseTransition(),
  'stance-change': () => {},
  'end-turn': () => submitTurn(),
  'toggle-coach': () => { store.toggleCoach(); renderCoach(); },
  'retry-coach': () => requestCoach(),
  'retry-turn': () => submitTurn(),
  'dismiss-error': () => {
    stopBusyCountdown();
    store.clearError();
    renderError();
    renderStrategy();
  },
  'rebase-version': () => {
    const serverVersion = store.state.error && store.state.error.serverVersion;
    store.rebaseVersion(serverVersion);
    renderError();
    toast.show(`已重新提交，选卡保留`);
    submitTurn();
  },
  'fallback-turn': () => submitTurn({ fallback: true }),
  'locate-selection': () => {
    const cards = $('#strategyCards');
    if (!cards) return;
    cards.scrollIntoView({ block: 'center', behavior: 'smooth' });
    cards.classList.remove('flash');
    void cards.offsetWidth;
    cards.classList.add('flash');
    cards.addEventListener('animationend', () => cards.classList.remove('flash'), { once: true });
  },
  'show-briefing': () => openBriefing(),
  'dismiss-guide': () => dismissGuide(),
  'show-report': openReport,
  restart: () => modal.open({
    title: '重新开启谈判？',
    kicker: 'CONFIRM RESTART',
    content: '<p>当前轮次、已选策略和战报记录将被重置，此操作无法撤销。</p>',
    primary: '确认重新谈判',
    secondary: '保留当前进度',
    onPrimary: resetNegotiation
  }),
  'end-negotiation': () => modal.open({
    title: '中止本次谈判？',
    kicker: 'CONFIRM CLOSE',
    content: '<p>本次谈判还未达成协议，中止后将会生成本次战报。</p>',
    primary: '确认中止',
    secondary: '继续谈判',
    onPrimary: endNegotiation
  }),
  back: () => modal.open({
    title: '返回谈判大厅？',
    kicker: 'LEAVE SESSION',
    content: '<p>你可以返回大厅，或重置本场谈判。返回大厅会离开当前对局，本局进度不再保留。</p>',
    primary: '返回大厅',
    secondary: '重置谈判',
    // 大厅 = 首页（三选一模式卡）。谈判页就在 UI 根目录，所以是同级路径，
    // 不能再加 ../（加了会跳到 Diplomat-components(1)/ 上一层去找）。
    onPrimary: () => { tts.stop(); location.href = 'first%20page/first%20page%202.0.html'; },
    onSecondary: resetNegotiation
  }),
  'show-event': () => openEventLog(),
  'open-event': button => {
    const index = Number.parseInt(button.dataset.eventIndex, 10);
    const event = (store.state.events || [])[index];
    if (event) eventCard.show(event);
  },
  'show-tree': () => openTree(),
  'close-tree': () => closeTree(),
  'jump-round': button => jumpToRound(Number.parseInt(button.dataset.round, 10)),
  'matrix-dim': button => {
    matrixDim = button.dataset.dim || 'affinity';
    const target = $('#relationMatrix');
    const props = situationProps();
    if (target) target.innerHTML = RelationMatrix({ ...props, dim: matrixDim });
  },
  'collapse-strategy': () => collapsePanel(),
  'reopen-strategy': () => reopenPanel(),

  'toggle-tts': () => {
    const enabled = !tts.getPrefs().enabled;
    tts.setPrefs({ enabled });
    if (!enabled) setSpeechReading(-1);
    renderTtsControls();
    toast.show(enabled ? '已开启自动播报' : '已关闭自动播报');
  },
  'replay-speech': button => {
    const index = Number(button.dataset.speechIndex);
    const speech = speechRegistry.get(index) || store.state.speeches[index];
    if (!speech) return;
    if (!tts.speechText(speech)) {
      toast.show('本条发言没有可朗读的文字。');
      return;
    }
    tts.replay(speech, index);
  },
  'set-speech-size': button => {
    const size = button.dataset.size || 'normal';
    if (!['normal', 'large', 'xlarge'].includes(size)) return;
    speechSize = size;
    try { localStorage.setItem(SPEECH_SIZE_KEY, size); } catch (_) {}
    applySpeechSize();
    renderTtsControls();
  },
  'close-modal': () => modal.close()
};

// 报价板的下拉是自定义组件：委托一次即可，重画条款表不用重新绑定
mountGlideSelects();

document.addEventListener('click', event => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const handler = actions[button.dataset.action];
  if (handler) handler(button, event);
});

document.addEventListener('input', event => {
  // 语音控制：音量 / 语速即时生效并写入 localStorage。
  const ttsInput = event.target.closest ? event.target.closest('[data-tts]') : null;
  if (!ttsInput) return;
  const key = ttsInput.dataset.tts;
  if (key === 'volume') tts.setPrefs({ volume: Number(ttsInput.value) });
  if (key === 'rate') tts.setPrefs({ rate: Number(ttsInput.value) });
});

document.addEventListener('change', event => {
  // 语音控制：我方 / 对方音色选择，写入偏好并重画控制区。
  const voiceSelect = event.target.closest ? event.target.closest('[data-voice-party]') : null;
  if (!voiceSelect) return;
  tts.setVoice(voiceSelect.dataset.voiceParty, voiceSelect.value);
  renderTtsControls();
});

document.addEventListener('input', event => {
  // 数值报价框边输入边进草稿：避免「改完数字直接点提交，change 还没触发」
  // 被误判成 NEED_QUOTE 而提交不了。
  const offer = event.target.closest ? event.target.closest('.cb-input') : null;
  if (!offer) return;
  const raw = String(offer.value || '').trim();
  if (raw === '') {
    store.setOfferDraft(offer.dataset.clause, '');
  } else {
    const value = Number(raw);
    if (!Number.isFinite(value)) return;
    store.setOfferDraft(offer.dataset.clause, value);
  }
  offer.dataset.dirty = '1';
  updateDraftFoot();
});

document.addEventListener('change', event => {
  // 报价板手填：数值框 / 枚举下拉
  const offer = event.target.closest ? event.target.closest('.cb-input, .cb-select') : null;
  if (offer) {
    const name = offer.dataset.clause;
    const value = offer.dataset.kind === 'numeric' ? Number(offer.value) : offer.value;
    store.setOfferDraft(name, value);
    offer.dataset.dirty = '1';
    updateDraftFoot();
    return;
  }
  const glide = event.target.closest ? event.target.closest('.glide-select') : null;
  if (glide) {
    const value = glide.dataset.value;
    // 报价下拉（data-role="offer"）改的是报价草稿，不是立场
    if (glide.dataset.role === 'offer') {
      store.setOfferDraft(glide.dataset.clauseId, value);
      glide.toggleAttribute('data-changed', true);
      updateDraftFoot();
      return;
    }
    store.setStanceDraft(glide.dataset.clauseId, value);
    syncOfferControl(glide.dataset.clauseId);
    glide.toggleAttribute('data-changed', value !== 'hold');
    if (value === 'accept') {
      const summary = store.clausesSummary;
      const unresolved = summary.pending + summary.open;
      if (unresolved > 0) toast.show(`仍有 ${unresolved} 条未决，接受将形成部分协议`);
    }
    updateHandFooter();
    updateDraftFoot();
    return;
  }
  const select = event.target.closest('.quote-select');
  if (!select) return;
  select.classList.toggle('changed', select.value !== select.dataset.default);
});

$('#modalOverlay').addEventListener('click', event => {
  if (event.target === modal.root) modal.close();
});

document.addEventListener('keydown', event => {
  if ($('#modalOverlay').classList.contains('open')) { modal.handleKeyboard(event); return; }
  const drawer = $('#treeDrawer');
  if (drawer && drawer.classList.contains('open')) {
    if (event.key === 'Escape') { event.preventDefault(); closeTree(); }
    return;
  }
  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && document.activeElement?.id === 'speechInput') {
    event.preventDefault();
    submitTurn();
    return;
  }
  if (event.key === 'Escape' && appShell.classList.contains('focus-strategy')) closePanelFocus();
});

// ---------------------------------------------------------------------------
// http 模式：会话由起手式建好，界面数据全部来自 /state
//
// 与 mock 模式的分工：mock 是「双击单文件也能演」的离线兜底；只要 URL 上带了
// ?session=，就整块切到真后端——轮次、版本、条款、指数、发言流一律照抄服务端。
// ---------------------------------------------------------------------------
const sessionParams = new URLSearchParams(location.search);
const runMode = sessionParams.get('mode') === 'auto' ? 'auto' : 'join';
// ?demo=1：零配置自动演示。不走后端、不读 Key，按录好的引擎局面逐手回放，
// 由下面的 driver 自动选卡、开报价板、提交、看事件卡，最后跳复盘。
const demoMode = sessionParams.get('demo') === '1';
// 起手式选的议题名：每次从 /state 重建都会把 topic 覆盖成场景完整标题，
// 所以这个覆盖要在每次渲染前重放一遍，不能只在 boot 时设一次。
const requestedTopicTitle = sessionParams.get('topicTitle');
let autoTimer = null;

function applyTopicOverride() {
  if (requestedTopicTitle) topic.title = requestedTopicTitle;
}

/** 右侧态势栏的入参：全部从 /state 投影取，不再用写死的「美国代表团 / 有限合作窗口」。 */
function situationProps() {
  const meta = store.state.serverScenario || {};
  const parties = (meta.parties || []).map(party => ({
    name: party.name,
    actor: party.actor,
    role: party.role
  }));
  const other = parties.find(party => party.role === '对方') || {};
  return {
    metrics: store.state.metrics,
    deltas: store.state.metricDeltas || {},
    opponent: { ...other, ...(store.state.opponentMetrics || {}) },
    opponentDeltas: store.state.opponentDeltas || {},
    dim: matrixDim,
    openIssues: store.state.openIssues || [],
    redlines: store.state.serverScenario?.redlines || [],
    clauseCount: (store.state.clauses || []).length,
    parties
  };
}

function renderSituation() {
  const host = $('#situationPanel');
  if (!host) return;
  // 整块重画会重建 <details>：先把各段展开/收起状态按顺序接回去，
  // 否则每结算一轮手风琴就全部合上，本轮增减根本看不到。
  const openStates = [...host.querySelectorAll('details.fold-section')].map(section => section.open);
  host.outerHTML = SituationPanel(situationProps());
  const next = $('#situationPanel');
  if (!next) return;
  [...next.querySelectorAll('details.fold-section')].forEach((section, index) => {
    if (openStates[index] !== undefined) section.open = openStates[index];
  });
}

function renderEverything() {
  renderRound();
  renderSituation();
  applyTopicOverride();
  // 顶栏议题与总轮数来自场景元数据（起手式选什么这里就是什么）
  const titleEl = $('#topicTitle');
  if (titleEl) titleEl.textContent = topic.title;
  const totalEl = $('#roundTotal');
  if (totalEl) totalEl.textContent = `/ ${store.state.maxRounds}`;
  // 突发事件角标 = 未读数（事件清单会一直变长，不能再用 0/1 表示）
  const badge = $('#eventCount');
  if (badge) badge.textContent = String(store.unreadEventCount());
  renderStrategy();
  renderMetrics();
  renderError();
  renderCoach();
  renderStatusStrip();
  rebuildSpeechRegistry();
  renderTtsControls();
  applySpeechSize();
  const dialogue = $('#dialogueScroll');
  if (dialogue) {
    dialogue.innerHTML = DialogueMessages({ speeches: store.state.speeches, readingIndex });
    dialogue.scrollTop = dialogue.scrollHeight;
  }
}

async function hydrateFromServer({ quiet = false } = {}) {
  const res = await getState();
  if (!res.ok) {
    if (!quiet) toast.show(res.data?.detail || '读取局面失败');
    return false;
  }
  store.applyServerState(res.data);
  syncTtsAfterState();
  syncEventCards();
  renderEverything();
  return true;
}

/** /debrief 的规则评分成 → 复盘页认识的 neg-report。
 *  总分与四项分项一律取 learning_performance（source="rule"），前端不重新加权。 */
function buildReportFromDebrief(payload) {
  applyTopicOverride();
  const evaluation = payload?.evaluation || {};
  const detail = payload?.debrief || {};
  const perf = evaluation.learning_performance || {};
  const quality = evaluation.agreement_quality || {};
  const batna = evaluation.batna_comparison || {};
  const meta = store.state.serverScenario || {};
  const mine = (meta.parties || []).find(party => party.role === '我方') || {};
  const other = (meta.parties || []).find(party => party.role === '对方') || {};
  const metrics = store.state.metrics || {};
  const history = store.state.server?.action_history || [];
  const dims = [
    { name: '实质质量', value: perf.substance_quality, weight: 0.35 },
    { name: '立场清晰度', value: perf.position_clarity, weight: 0.25 },
    { name: '外交手腕', value: perf.diplomatic_tact, weight: 0.20 },
    { name: '情绪控制', value: perf.emotional_control, weight: 0.20 }
  ];
  const myBatna = batna[meta.parties?.find(party => party.role === '我方')?.actor] || {};
  const coverage = Math.round((Number(quality.coverage) || 0) * 100);
  const suggestions = [
    perf.feedback || '规则引擎未给出评语。',
    `协议覆盖 ${coverage}% 议题${quality.missing?.length ? `，未谈成：${quality.missing.join('、')}` : ''}。`,
    myBatna.net_gain == null
      ? '本局没有算出与你方 BATNA 的可比净值。'
      : `相对你方 BATNA（${myBatna.batna}）净收益 ${myBatna.net_gain}，${myBatna.better_than_batna ? '高于底线' : '低于底线'}。`
  ];
  return {
    meta: {
      // 与谈判页顶栏同一句：优先用户选的议题名，没有才用场景完整标题
      topic: topic.title || meta.title || '',
      modeLabel: runMode === 'auto' ? '自动推演' : '参与谈判',
      rounds: store.state.round,
      total: meta.max_rounds,
      resultLabel: detail.terminal?.label || '',
      youName: mine.name || '',
      rivalNames: other.name || ''
    },
    scores: {
      interest: metrics.interest,
      image: metrics.image,
      trust: metrics.trust,
      hidden: perf.substance_quality,
      total: perf.total
    },
    total: perf.total,
    dims,
    weightsNote: '权重结构（35% / 25% / 20% / 20%）：由规则引擎按四维加权，总分即规则分。',
    tasks: [
      ...(quality.covered || []).map(name => ({ name, done: true })),
      ...(quality.missing || []).map(name => ({ name, done: false }))
    ],
    timeline: timelineFromHistory(history, {
      myActor: mine.actor || 'cn',
      clauses: store.state.server?.clauses || [],
      cards: cardRules.cards,
      limit: 12
    }),
    suggestions
  };
}

// 复盘数据必须在离开谈判页之前落到 localStorage：/debrief 只在终局后可读，
// 中途点「中止谈判」的要先替玩家走一手 walk_away，否则会 409、复盘退回样张。
let reportWritten = false;

async function ensureReport() {
  if (!httpMode() || reportWritten) return;
  const state = store.state.server;
  if (!state || state.status !== 'ended') {
    const res = await postAction({
      client_action_id: `end-${Date.now()}`,
      base_version: store.state.version,
      action_type: 'walk_away',
      offer_patch: {},
      conditions: [],
      expected_effect: '',
      public_message: '我方宣布退出本轮谈判。',
      card_id: null
    });
    if (res.ok) {
      store.applyServerState(res.data);
      syncTtsAfterState();
      renderEverything();
    }
  }
  const res = await getDebrief();
  if (!res.ok) return;
  try {
    localStorage.setItem('neg-report', JSON.stringify(buildReportFromDebrief(res.data)));
    localStorage.setItem('neg-report-at', String(Date.now()));
    sessionStorage.setItem('diplomat-debrief', JSON.stringify(res.data));
    reportWritten = true;
  } catch (err) {
    /* 隐私模式下 localStorage 不可用，复盘页会退回样张 */
  }
}

function finishSession() {
  ensureReport();
  modal.open({
    title: '本场谈判已结束',
    kicker: 'SESSION CLOSED',
    content: '<p>规则引擎已给出终局判定。复盘报告由服务端按规则计算，不再使用示例样张。</p>',
    primary: '查看复盘',
    secondary: '留在会场',
    onPrimary: () => endNegotiation()
  });
}

async function submitServerTurn() {
  const payload = store.prepareTurn();
  if (!payload) {
    toast.show('请先选择策略卡、基础行动，或在报价板上改一条条款。');
    return 'blocked';
  }
  submitting = true;
  store.clearError();
  store.setPhase('loading');
  renderStrategy();
  renderError();

  const actionId = actionIdFor(selectionSignature());
  const body = buildActionBody({
    serverState: store.state.server,
    baseKind: payload.baseAction.kind,
    cardIds: payload.strategyIds,
    text: payload.text,
    cardRules,
    offerDrafts: payload.offerDrafts,
    stanceDrafts: store.state.stanceDrafts
  });

  if (body.__error) {
    // 三类「先补条件再提交」：报价缺失 / 角色条款缺失 / 反报价没有对象
    submitting = false;
    store.setPhase('ready');
    renderStrategy();
    renderError();
    if (body.__error === 'NEED_QUOTE') {
      toast.show('这张卡要报价：先在报价板填「我方报价」，再结束本轮');
      actions['show-report']();
    } else if (body.__error === 'NEED_CLAUSE') {
      toast.show(`${body.cardName}必须给「${body.clause}」条款报价，已在报价板标出`);
      actions['show-report']();
    } else if (body.__error === 'NEED_COUNTER') {
      toast.show(`${body.cardName}是反报价，对方还没有报价，先用「报价」`);
    }
    return 'needs-input';
  }

  const res = await postAction(
    { client_action_id: actionId, base_version: store.state.version, ...body },
    actionId
  );

  submitting = false;
  store.setPhase('ready');

  if (!res.ok) {
    store.failSubmit({
      error: res.data?.error || 'INVALID_ACTION',
      detail: res.data?.detail || ERROR_CATALOG.INVALID_ACTION,
      serverVersion: res.data?.version,
      retryAfter: res.data?.retry_after
    });
    renderStrategy();
    renderError();
    if (res.data?.current_state) {
      // 版本冲突时服务端顺带给了最新局面，直接换基线重演，别让玩家自己猜。
      store.applyServerState(res.data.current_state);
      syncTtsAfterState();
      renderEverything();
    }
    return 'error';
  }

  consumeActionId();
  store.applyServerState(res.data);
  clearSpeechDraft();
  syncTtsAfterState();
  syncEventCards();
  renderEverything();

  if (store.state.ended) {
    toast.show('本场谈判已结束');
    finishSession();
    return 'ok';
  }
  toast.show(`第 ${store.state.round} 轮已提交，版本 v${store.state.version}`);
  if (runMode === 'auto' && !demoMode) scheduleAuto();
  return 'ok';
}

function scheduleAuto() {
  clearTimeout(autoTimer);
  autoTimer = setTimeout(runAutoStep, 1200);
}

async function runAutoStep() {
  if (store.state.ended) return;
  // 事件卡正在展示时先等一手：自动推演不能在玩家读卡的时候把局面推走。
  if (eventCard.isOpen()) {
    scheduleAuto();
    return;
  }
  const res = await autoStep();
  if (!res.ok) {
    toast.show(res.data?.detail || '自动推演中断，可继续手动出牌');
    return;
  }
  await hydrateFromServer({ quiet: true });
  if (store.state.ended) {
    finishSession();
    return;
  }
  scheduleAuto();
}

// ---------------------------------------------------------------------------
// 自动演示（?demo=1）：零配置 · 零联网 · 零 Key
//
// 数据是离线规则引擎真实跑出的一局（src/demo/replay.js，由
// scripts/_capture-demo.mjs 逐手录下 /state 与 /debrief）。这里只负责「演」：
// 选卡 → 打开报价板 → 点提交 → 看对手回应 / 三项指数 / 突发事件卡 → 下一手，
// 打满之后自动点「查看复盘」进复盘页。点右下角角标随时接管，回到手动出牌。
// ---------------------------------------------------------------------------
let demoStopped = false;
let demoBadge = null;

function demoWait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function demoWaitFor(check, timeout = 15000) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeout) {
    if (demoStopped) return false;
    if (check()) return true;
    await demoWait(150);
  }
  return false;
}

function setDemoBadge(text) {
  if (demoStopped) return;
  if (!demoBadge) {
    demoBadge = document.createElement('button');
    demoBadge.type = 'button';
    demoBadge.className = 'demo-badge';
    demoBadge.addEventListener('click', () => {
      demoStopped = true;
      demoBadge?.remove();
      demoBadge = null;
      toast.show('已接管：现在可以自己出牌了');
    });
    document.body.appendChild(demoBadge);
  }
  demoBadge.textContent = text;
}

/** 把这一手的选卡与报价摆到界面上，和录制时完全一致。 */
function demoApplyFrame(frame) {
  store.clearError();
  store.clearOfferDrafts();
  store.clearStanceDrafts();
  store.state.selectedIds = [];
  store.state.baseAction = { kind: 'none', atRound: 0, atVersion: 0 };
  if (frame.base) {
    const picked = store.chooseBaseAction(frame.base);
    // 本地判定（如「接受」要求有对方更新的条款）比录制时更严时，直接摆上基础行动：
    // 回放的意义是复现引擎结算过的那一手，不是重新做一遍前端校验。
    if (!picked.ok) {
      store.state.baseAction = { kind: frame.base, atRound: store.state.round, atVersion: store.state.version };
    }
  } else {
    (frame.cards || []).forEach(id => {
      const picked = store.toggleStrategy(id);
      // 录制时可用、回放时被本地冷却判定挡住：仍然选上，保证画面和录制裁剪一致
      if (!picked.ok && !store.state.selectedIds.includes(id)) {
        store.state.selectedIds = [...store.state.selectedIds, id];
      }
    });
    Object.entries(frame.offers || {}).forEach(([name, value]) => store.setOfferDraft(name, value));
  }
  renderStrategy();
  renderError();
}

async function demoPlayFrame(frame) {
  demoApplyFrame(frame);
  await demoWait(1200);
  if (demoStopped) return;

  const versionBefore = store.state.version;
  let advanced;
  if (frame.base) {
    // 基础行动（接受 / 维持立场…）没有报价板，直接走底部的「结束本轮」
    await submitTurn();
    advanced = await demoWaitFor(() => store.state.version > versionBefore || store.state.ended);
  } else {
    openReport();
    await demoWait(2200);
    if (demoStopped) { modal.close(); return; }
    const confirm = $('#modalActions .solid-button');
    if (confirm) confirm.click();
    else {
      modal.close();
      await submitTurn();
    }
    advanced = await demoWaitFor(() => store.state.version > versionBefore || store.state.ended);
    await demoWait(1200);
  }
  if (!advanced && !store.state.ended) {
    // 回放与当前界面对不上（改过卡片/文案之类）：停下来说明，别让界面继续空转
    demoStopped = true;
    setDemoBadge('演示中断 · 点此接管');
    toast.show('自动演示在这一手中断了，可以接着手动出牌');
    return;
  }
  if (!store.state.ended && $('#modalOverlay').classList.contains('open')) modal.close();
  await demoWait(600);
  // 突发事件卡：留够阅读时间再收，观众能看清双方实际增减
  if (eventCard.isOpen()) {
    await demoWait(3600);
    if (!demoStopped) eventCard.close();
    await demoWait(500);
  }
  await demoWait(500);
}

async function demoRun() {
  await demoWait(900);
  for (let guard = 0; guard < 40; guard += 1) {
    if (demoStopped || store.state.ended) break;
    const frame = replayNextFrame();
    if (!frame) break;
    const { played, total } = replayProgress();
    setDemoBadge(`自动演示中 · 第 ${played + 1} / ${total} 手 · 点此接管`);
    await demoPlayFrame(frame);
  }
  if (demoStopped) return;
  await demoWait(1600);
  setDemoBadge('演示结束 · 点此接管继续手打');
  if (!store.state.ended) return;
  const review = $('#modalActions .solid-button');
  if (review) review.click();
  else endNegotiation();
}

function bootReplayDemo() {
  const data = startReplay();
  // 回放手与手之间间隔很短，自动播报会互相打断；按坑 4-A 默认关闭，仅留手动重播。
  tts.setDemoMode(true);
  configureApi({ sessionId: 'demo-replay' });
  // 顶栏议题：起手式带了 topicTitle 就用它；没带（直接开 ?demo=1）就用录制时的
  // 场景标题，别让顶栏挂着默认的「全球 AI 治理框架公约」而会场里谈的是芯片。
  if (!sessionParams.get('topicTitle') && data?.topic) topic.title = data.topic;
  store.applyServerState(replayInitialState());
  syncTtsAfterState();
  syncEventCards();
  renderEverything();
  toast.show(`自动演示：规则引擎录制的整局（${(data?.frames || []).length} 手），不需要 Key 或后端`);
  demoRun();
}

async function bootSession() {
  if (demoMode) { bootReplayDemo(); return; }
  const sid = sessionParams.get('session');
  if (!sid) {
    // 纯离线单文件：首屏已有的开场白不自动朗读，只播后续新增发言。
    tts.prime(store.state.speeches);
    ttsPrimed = true;
    maybeAutoBriefing('offline-demo');
    return;
  }
  configureApi({ sessionId: sid });
  // 探测后端 AI 语音是否可用；失败时静默保持系统音色。
  tts.probe(`${DEFAULT_BASE}/tts`).then(() => renderTtsControls());
  const ok = await hydrateFromServer();
  if (!ok) {
    toast.show('后端没有返回本局局面，请从起手式重新开局。');
    return;
  }
  // 起手式选的议题名优先：场景自带的是完整官方标题，用户看到的应该是自己选的那句
  applyTopicOverride();
  maybeAutoBriefing(sid);
  if (requestedTopicTitle) renderEverything();
  if (runMode === 'auto') {
    toast.show('自动推演模式：双方交给规则引擎与对手 Agent，你只需看');
    scheduleAuto();
  }
}

// 浏览器自动播放策略：首次真实用户手势后再解锁一次语音能力。
let ttsUnlocked = false;
function unlockTts() {
  if (ttsUnlocked) return;
  ttsUnlocked = true;
  tts.init();
  renderTtsControls();
}
document.addEventListener('pointerdown', unlockTts, { once: true, capture: true });
document.addEventListener('keydown', unlockTts, { once: true, capture: true });
// 页面切换 / 跳转复盘页时立即停声，避免声音跟到别的页面。
window.addEventListener('pagehide', () => tts.stop());

if (localStorage.getItem('diplomat-guide-dismissed') === '1') $('#playGuide')?.remove();

initReportFab();
initPanelMode();

// 带 ?session= 进来就切真后端；没有的话保持离线演示（单文件双击那套）。
bootSession();

// 联调探针：验收/自动化测试用，不影响界面逻辑。
window.__diplomat = {
  store,
  submitTurn,
  injectError,
  setCoachMode,
  getCoachMode,
  adapterId: () => adapterId(),
  peekActionId: () => peekActionId(),
  stopBusyCountdown,
  coachRequests: () => coachRequestCount(),
  renderError,
  renderEndgame,
  tts,
  judge: () => store.judge
};

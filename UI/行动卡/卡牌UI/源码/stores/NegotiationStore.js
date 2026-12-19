import { createInitialNegotiation, strategyCatalog, BASE_ACTION_LABELS } from '../domain/negotiation.js';
import { clausesSummary as summarizeClauses, diffClauses } from '../domain/clauses.js';
import { judgeEnd } from '../domain/endgame.js';
import { cardUsesFromActions, resolveCardState } from '../domain/cardState.js';
import { composeTurnText } from '../domain/summary.js';
import { toUiState } from '../domain/serverMap.js';

// 对方让步脚本：按提交轮次确定性覆盖条款，最多 5 轮；第 3 轮留空用于「无变化不显示」验收。
const OPPONENT_PATCHES = [
  [
    { id: 'license-exemption', theirStance: '接受豁免清单（保留 21 项）', theirValue: { kind: 'count', num: 21, unit: '项', label: '核心清单保留 21 项' } },
    { id: 'third-party-observer', theirValue: { kind: 'percent', num: 41, label: '介入意愿 41%' } },
    { id: 'dispute-resolution', theirStance: '愿讨论常设仲裁' }
  ],
  [
    { id: 'license-exemption', status: 'decided' },
    { id: 'compute-quota', theirValue: { kind: 'months', num: 10, unit: '个月', label: '复核周期 10 个月' } }
  ],
  [],
  [
    { id: 'third-party-observer', status: 'rejected' },
    { id: 'security-review', theirStance: '限定于高风险且可复核', theirValue: { kind: 'count', num: 4, unit: '类', label: '覆盖 4 类高风险模型' } }
  ],
  [
    { id: 'dispute-resolution', status: 'decided' }
  ]
];

const COACH_KEYS = ['coach', 'coachStatus', 'coachCollapsed'];
const METRIC_KEYS = ['interest', 'image', 'trust'];

/**
 * 本轮增减：对「上一份快照 → 这一份快照」逐项做差。
 * 缺任何一侧的数值就跳过，不拿 0 冒充，也不编造增量。
 */
function diffMetrics(before = {}, after = {}) {
  const deltas = {};
  METRIC_KEYS.forEach(key => {
    const from = Number(before?.[key]);
    const to = Number(after?.[key]);
    if (!Number.isFinite(from) || !Number.isFinite(to)) return;
    deltas[key] = Math.round(to - from);
  });
  return deltas;
}

/** UI-independent negotiation state and rules. All methods are synchronous. */
export class NegotiationStore {
  constructor() {
    this.state = createInitialNegotiation();
  }

  /** 只读派生：条款状态计数，不写回 state。 */
  get clausesSummary() {
    return summarizeClauses(this.state.clauses);
  }

  /** 终局判定唯一入口（纯函数），main 只消费结果。 */
  get judge() {
    return judgeEnd(this.state);
  }

  get strategyMap() {
    return new Map(strategyCatalog.map(strategy => [strategy.id, strategy]));
  }

  get selectedStrategies() {
    return this.state.selectedIds.map(id => this.strategyMap.get(id)).filter(Boolean);
  }

  get usedActionPoints() {
    return 0;
  }

  get canEndTurn() {
    return (this.state.selectedIds.length === 1 || this.state.baseAction.kind === 'exit')
      && !this.state.ended
      && !this.state.roundLocked
      && this.state.phase !== 'loading'
      && this.state.round <= this.state.maxRounds;
  }

  /** 接受：存在待确认/已决条款，且对方在最新一轮里更新过条款。 */
  get canAccept() {
    return false;
  }

  /** 只读派生：基础行动条的可用性、原因与选中态。组件不做业务判断。 */
  get baseActions() {
    const state = this.state;
    const lockedReason = state.ended
      ? '本场谈判已结束'
      : state.roundLocked
        ? '本轮已锁定'
        : state.phase === 'loading'
          ? '本轮提交中'
          : '';
    const locked = Boolean(lockedReason);
    const selected = state.baseAction.kind;
    const accept = this.canAccept;
    const awaiting = state.responseWindow.open;
    return [
      { id: 'exit', label: '宣布退出', hint: '主动退出本场谈判（免费基础行动）', disabled: locked, reason: lockedReason, used: selected === 'exit' }
    ];
  }

  toggleStrategy(id) {
    if (this.state.ended || this.state.roundLocked) return { ok: false, reason: 'ended' };
    if (this.state.phase === 'loading') return { ok: false, reason: 'loading' };
    const strategy = this.strategyMap.get(id);
    if (!strategy) return { ok: false, reason: 'unknown' };
    // 冷却中 / 本局已用完的卡不能选（与卡片上的 ◷ ✕ 一致）。
    // 服务端可用性优先：它按真实行动账本算，HTTP 模式下本地 actions 是空的。
    const availability = resolveCardState(strategy, {
      round: this.state.round,
      uses: cardUsesFromActions(this.state.actions),
      availability: this.state.cardAvailability
    });
    if (!availability.available) return { ok: false, reason: 'unavailable' };
    if (this.state.selectedIds.includes(id)) {
      this.state.selectedIds = [];
      this.clearDrafts();
      return { ok: true, selected: false, clearedBaseAction: false, clearedDrafts: true };
    }
    const clearedBaseAction = this.state.baseAction.kind !== 'none';
    if (clearedBaseAction) this.state.baseAction = { kind: 'none', atRound: 0, atVersion: 0 };
    // 一手一张：选择另一张会清空上一张卡尚未提交的编辑态，避免跨模式污染。
    const clearedDrafts = this.hasDrafts();
    this.clearDrafts();
    this.state.selectedIds = [id];
    if (strategy.mode === 'exchange') this.captureExchangeBaseline();
    return { ok: true, selected: true, clearedBaseAction, clearedDrafts };
  }

  /** 基础行动与选卡互斥：成功选中基础行动时清空卡牌草稿。 */
  chooseBaseAction(kind) {
    const state = this.state;
    if (state.ended) return { ok: false, reason: 'ended' };
    if (state.roundLocked) return { ok: false, reason: 'locked' };
    if (state.phase === 'loading') return { ok: false, reason: 'loading' };
    if (!BASE_ACTION_LABELS[kind]) return { ok: false, reason: 'unknown' };
    const clearedCards = state.selectedIds.length > 0;
    state.selectedIds = [];
    this.clearDrafts();
    state.baseAction = { kind, atRound: state.round, atVersion: state.version };
    return { ok: true, clearedCards };
  }

  clearBaseAction() {
    this.state.baseAction = { kind: 'none', atRound: 0, atVersion: 0 };
  }

  /** 签署板草稿：只记录 clauseId → stance，提交失败时原样保留。
   *  立场会带动报价：接受 = 直接采用对方最新值；拒绝 = 该条退出本次报价。 */
  setStanceDraft(clauseId, stance) {
    if (!clauseId) return;
    this.state.stanceDrafts = { ...this.state.stanceDrafts, [clauseId]: stance };
    const clause = (this.state.clauses || []).find(item => item.id === clauseId);
    const offers = { ...(this.state.offerDrafts || {}) };
    if (stance === 'reject') {
      delete offers[clauseId];
    } else if (stance === 'accept' && clause) {
      const value = clause.theirValue;
      if (value && value.kind === 'enum' && value.option) offers[clauseId] = value.option;
      else if (value && value.num !== undefined && value.num !== null) offers[clauseId] = Number(value.num);
    }
    this.state.offerDrafts = offers;
  }

  clearStanceDrafts() {
    this.state.stanceDrafts = {};
  }

  /** 报价板手填：clauseName -> 数值或选项 id。提交成功后才清空。 */
  setOfferDraft(clauseName, value) {
    if (!clauseName) return;
    const next = { ...(this.state.offerDrafts || {}) };
    if (value === undefined || value === null || value === '') delete next[clauseName];
    else next[clauseName] = value;
    this.state.offerDrafts = next;
  }

  clearOfferDrafts() {
    this.state.offerDrafts = {};
  }

  /** 条件交换：对其他席位的索取草稿，key = `${party}::${clause}`。 */
  setExchangeDraft(party, clause, value) {
    if (!party || !clause) return;
    const key = `${party}::${clause}`;
    const next = { ...(this.state.exchangeDrafts || {}) };
    if (value === undefined || value === null || value === '') delete next[key];
    else next[key] = value;
    this.state.exchangeDrafts = next;
  }

  clearExchangeDrafts() {
    this.state.exchangeDrafts = {};
  }

  setSpeakTarget(actor) {
    this.state.speakTarget = actor || null;
  }

  hasDrafts() {
    const state = this.state;
    return Object.keys(state.offerDrafts || {}).length > 0
      || Object.keys(state.stanceDrafts || {}).length > 0
      || Object.keys(state.exchangeDrafts || {}).length > 0;
  }

  clearDrafts() {
    this.state.offerDrafts = {};
    this.state.stanceDrafts = {};
    this.state.exchangeDrafts = {};
    this.state.exchangeBaseline = null;
    this.state.finalResponseChoice = null;
  }

  /** 进入条件交换模式时捕获基线：我方当前立场 + 其他席位当前立场。 */
  captureExchangeBaseline() {
    const server = this.state.server;
    const meta = this.state.serverScenario || {};
    const mine = (meta.parties || []).find(party => party.role === '我方')?.actor || 'cn';
    const offers = {};
    if (server) {
      if (server.offers && typeof server.offers === 'object') {
        Object.entries(server.offers).forEach(([actor, offer]) => {
          offers[actor] = offer?.offers || {};
        });
      }
      if (server.my_offer) offers[mine] = server.my_offer.offers || {};
      if (server.opponent_offer) {
        const other = (meta.parties || []).find(party => party.actor !== mine)?.actor || 'us';
        offers[other] = server.opponent_offer.offers || {};
      }
    }
    const raw = (name, actor) => {
      const entry = offers[actor]?.[name];
      return entry && typeof entry === 'object' ? entry.option : entry;
    };
    const others = {};
    Object.keys(offers).filter(actor => actor !== mine).forEach(actor => {
      others[actor] = {};
      Object.keys(offers[actor] || {}).forEach(name => {
        others[actor][name] = raw(name, actor);
      });
    });
    const ours = {};
    Object.keys(offers[mine] || {}).forEach(name => { ours[name] = raw(name, mine); });
    this.state.exchangeBaseline = { ours, others, actor: mine };
  }

  /** 第一段：只算「要提交什么」，不改任何状态。提交失败时草稿（已选卡牌）自然保留。 */
  prepareTurn() {
    if (!this.canEndTurn) return null;
    const round = this.state.round;
    const selected = this.selectedStrategies;
    const hasStrategies = selected.length > 0;
    const baseLabel = BASE_ACTION_LABELS[this.state.baseAction.kind] || '基础行动';
    const revisions = Object.keys(this.state.stanceDrafts || {}).map(clauseId => ({
      clauseId,
      stance: this.state.stanceDrafts[clauseId]
    }));
    const text = composeTurnText({
      strategies: selected,
      baseKind: this.state.baseAction.kind,
      clauses: this.state.clauses,
      offerDrafts: this.state.offerDrafts,
      serverOffers: this.state.server?.my_offer?.offers || {},
      revisionCount: revisions.length
    });
    return {
      round,
      version: this.state.version,
      strategyIds: [...this.state.selectedIds],
      baseAction: { ...this.state.baseAction },
      revisions,
      offerDrafts: { ...(this.state.offerDrafts || {}) },
      names: selected.map(strategy => strategy.name),
      label: hasStrategies ? selected.map(strategy => strategy.name).join('、') : revisions.length > 0 ? `协议修订 ${revisions.length} 条` : baseLabel,
      used: 0,
      // 公开发言 = 行动卡 + 态度 + 报价（与谈判树 / 复盘同一份口径）。
      text
    };
  }

  /** 第二段：服务端接受后才落地。版本、轮次、行动账本在这里一次写清。 */
  applyTurn(payload, { actionId, version }) {
    const state = this.state;
    const clausesVersionBefore = state.clausesVersion;
    const metricsBefore = { ...state.metrics };
    const selectedIds = new Set(payload.strategyIds);

    if (selectedIds.has('bundle') || selectedIds.has('package')) state.metrics.interest = Math.min(100, state.metrics.interest + 3);
    if (selectedIds.has('initiative')) state.metrics.image = Math.min(100, state.metrics.image + 2);
    if (selectedIds.has('concession') || selectedIds.has('clarify')) state.metrics.trust = Math.min(100, state.metrics.trust + 1);

    const hasStrategies = payload.strategyIds.length > 0;
    state.log.push({
      round: payload.round,
      text: hasStrategies
        ? `我方使用行动卡「${payload.label}」，一手一张卡。`
        : `我方采取基础行动「${payload.label}」。`
    });
    state.speeches.push({
      round: payload.round,
      party: 'cn',
      text: payload.text,
      actionId
    });

    state.actions[actionId] = {
      action_id: actionId,
      round: payload.round,
      label: payload.label,
      strategyIds: payload.strategyIds,
      baseAction: payload.baseAction || { kind: 'none', atRound: 0, atVersion: 0 },
      used: payload.used,
      version
    };

    const revisions = payload.revisions || [];
    if (revisions.length > 0) {
      revisions.forEach(({ clauseId, stance }) => {
        const clause = state.clauses.find(item => item.id === clauseId);
        if (!clause) return;
        if (stance === 'accept') {
          clause.ourStance = clause.theirStance;
          clause.status = 'decided';
        } else if (stance === 'modify') {
          clause.ourStance = `提出修改：${clause.ourStance}`;
          clause.status = 'pending';
        } else if (stance === 'reject') {
          clause.status = 'rejected';
        }
        clause.changedRound = payload.round;
        clause.changedVersion = version;
      });
      state.clausesVersion += 1;
      state.stanceDrafts = {};
    }

    const baseKind = payload.baseAction ? payload.baseAction.kind : 'none';
    if (baseKind === 'final') state.finalOfferUsed = true;
    if (baseKind === 'exit') {
      state.ended = true;
      state.endReason = 'withdraw';
    }
    // 任一基础行动都视为完成一次表态并关窗；纯选卡提交不代我方表态，窗口保留。
    if (baseKind !== 'none') this.closeResponseWindow();
    state.baseAction = { kind: 'none', atRound: 0, atVersion: 0 };
    state.selectedIds = [];
    this.clearDrafts();
    state.round += 1;
    state.version = version;
    state.stagnantRounds = state.clausesVersion > clausesVersionBefore ? 0 : state.stagnantRounds + 1;
    // 本轮三项指数的实际增减：离线模式只有我方会动，对方态势没有真实变化。
    state.metricDeltas = diffMetrics(metricsBefore, state.metrics);
    state.opponentDeltas = {};
    state.phase = 'ready';
    state.error = null;
    return payload;
  }

  failSubmit(error) {
    // 只记录错误，不动 selectedIds / round / version —— 草稿必须保留
    this.state.phase = 'ready';
    this.state.error = error;
  }

  clearError() {
    this.state.error = null;
  }

  rebaseVersion(serverVersion) {
    if (typeof serverVersion === 'number' && serverVersion > this.state.version) {
      this.state.version = serverVersion;
    }
    this.state.error = null;
  }

  lockRound() {
    this.state.roundLocked = true;
    this.state.phase = 'ready';
  }

  setPhase(phase) {
    this.state.phase = phase;
  }

  /** 教练状态独立槽位：严禁触碰 round / version / actionPoints / metrics / actions。 */
  patchCoach(partial) {
    COACH_KEYS.forEach(key => {
      if (partial && Object.prototype.hasOwnProperty.call(partial, key)) this.state[key] = partial[key];
    });
  }

  toggleCoach() {
    this.state.coachCollapsed = !this.state.coachCollapsed;
  }

  /** 待表态窗口：开窗、过渡、关闭、超时判定。窗口不写教练槽位，也不阻塞出牌。 */
  openResponseWindow(version, round) {
    this.state.responseWindow = {
      open: true,
      version,
      openedRound: round,
      deadlineRound: round + 2,
      transitionUsed: false
    };
  }

  useTransition() {
    const windowState = this.state.responseWindow;
    if (!windowState.open || windowState.transitionUsed) return { ok: false };
    windowState.transitionUsed = true;
    windowState.deadlineRound += 1;
    return { ok: true };
  }

  closeResponseWindow() {
    this.state.responseWindow.open = false;
  }

  checkWindowTimeout() {
    const windowState = this.state.responseWindow;
    return Boolean(windowState.open) && this.state.round > windowState.deadlineRound;
  }

  recordOpponentReply(round) {
    const previous = this.state.clauses.map(clause => ({ ...clause, theirValue: { ...clause.theirValue } }));
    const patches = OPPONENT_PATCHES[round - 1] || [];
    patches.forEach(patch => {
      const clause = this.state.clauses.find(item => item.id === patch.id);
      if (!clause) return;
      Object.assign(clause, patch);
      clause.changedRound = round;
      clause.changedVersion = this.state.version;
    });
if (patches.length > 0) {
      this.state.clausesVersion += 1;
      this.state.stagnantRounds = 0;
      this.openResponseWindow(this.state.version, this.state.round);
    }
    const clauseDiff = diffClauses(previous, this.state.clauses);

    this.state.log.push({ round, text: '美方接受继续讨论程序性保障，要求同步处理配额与审查文本。' });
    const speech = {
      round,
      party: 'us',
      text: '我们注意到贵方方案中的交换条件。程序性保障可以作为下一步磋商基础，但公共算力配额与安全审查仍需同步形成文本。',
      clauseDiff
    };
    this.state.speeches.push(speech);
    return speech;
  }

  recordPrivateIntent() {
    this.state.log.push({ round: Math.min(this.state.round, this.state.maxRounds), text: '通过非正式渠道确认：对方愿意讨论审查期限与年度复核。' });
  }

  /**
   * 回到指定轮次。指标（metrics）与事件已读状态有意不回滚：
   * 逐轮回滚它们需要保存每轮快照，超出本 demo 的范围；回退只保证
   * 轮次、策略选择、战报记录与会场发言回到目标轮。
   * 指标的本轮增减（metricDeltas / opponentDeltas）跟随同一口径：也不回滚。
   */
  rewindTo(round) {
    if (this.state.ended) return false;
    const target = Math.max(1, Math.min(round, this.state.maxRounds));
    this.state.round = target;
    this.state.selectedIds = [];
    this.state.error = null;
    this.state.log = this.state.log.filter(item => item.round <= target);
    this.state.speeches = this.state.speeches.filter(item => (item.round || 1) <= target);
    return true;
  }

  markEventRead() {
    this.state.eventRead = true;
    // 已读进度按「读了几张」记：列表还会继续长，布尔量记不住增量。
    this.state.eventReadCount = (this.state.events || []).length;
  }

  /** 顶栏徽标：已发生但还没打开过事件清单的卡片数。 */
  unreadEventCount() {
    const total = (this.state.events || []).length;
    const read = Number(this.state.eventReadCount);
    return Math.max(0, total - (Number.isFinite(read) ? read : 0));
  }

  /**
   * 记录一起新发生的事件卡：同 id + 轮次 + 标题只记一次。
   * 顶栏「突发事件」清单（state.events）读的就是这里。
   */
  recordEvent(event) {
    if (!event) return null;
    const keyOf = item => `${item.id}|${item.round}|${item.title}`;
    const events = this.state.events || (this.state.events = []);
    const key = keyOf(event);
    if (!events.some(item => keyOf(item) === key)) events.push({ ...event });
    return event;
  }

  end(reason = null) {
    this.state.ended = true;
    if (reason) this.state.endReason = reason;
  }

  /**
   * http 模式：用 /state 的真实投影整体覆盖本地状态。
   * 轮次、版本、条款、指数、发言流全部照抄服务端，本地不再造对手脚本。
   */
  applyServerState(server) {
    const metricsBefore = { ...(this.state.metrics || {}) };
    const opponentBefore = { ...(this.state.opponentMetrics || {}) };
    const versionBefore = Number(this.state.version) || 0;
    const next = toUiState(server);
    Object.assign(this.state, next);
    // 已读进度是本地状态：服务端只给「发生了哪些卡」，不给「读到第几张」。
    // 首次拿到服务端状态（含刷新页面重连）时，历史事件一律算已读，
    // 免得一进会场就把之前发生过的卡重新弹一遍。
    const eventTotal = (this.state.events || []).length;
    if (!this.state.eventSynced) {
      this.state.eventReadCount = eventTotal;
      this.state.eventSynced = true;
    } else {
      const read = Number(this.state.eventReadCount);
      this.state.eventReadCount = Number.isFinite(read)
        ? Math.max(0, Math.min(read, eventTotal))
        : 0;
    }
    // 只有版本真的前进（说明刚结算过一手）才重算增减：
    // 版本冲突回传的 current_state、同版本重复投影都不该把上一轮的数字抹成 ±0。
    if (Number(next.version) > versionBefore) {
      this.state.metricDeltas = diffMetrics(metricsBefore, next.metrics);
      this.state.opponentDeltas = diffMetrics(opponentBefore, next.opponentMetrics);
    }
    this.state.error = null;
    this.state.baseAction = { kind: 'none', atRound: 0, atVersion: 0 };
    this.state.selectedIds = [];
    this.clearDrafts();
    return this.state;
  }

  /**
   * 单项指数微调（目前只有「待表态窗口超时，信任 -3」用）。
   * 走仓库而不是直接改 state.metrics，本轮增减才会一起累计。
   */
  adjustMetric(id, delta) {
    const amount = Math.round(Number(delta) || 0);
    if (!amount || !METRIC_KEYS.includes(id)) return 0;
    const current = Math.max(0, Math.min(100, Math.round(Number(this.state.metrics?.[id]) || 0)));
    const next = Math.max(0, Math.min(100, current + amount));
    const applied = next - current;
    this.state.metrics[id] = next;
    const deltas = { ...(this.state.metricDeltas || {}) };
    deltas[id] = (Number(deltas[id]) || 0) + applied;
    this.state.metricDeltas = deltas;
    return applied;
  }

  reset() {
    this.state = createInitialNegotiation();
  }
}

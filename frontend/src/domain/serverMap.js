/**
 * /state 投影 → 界面模型
 * ============================================================
 * 界面的条款板、三项指数、会场发言流是按「条款对象 / metrics / speeches」
 * 这套形状写的；后端给的是 clauses[].name+options / indices / action_history。
 * 这一层只做翻译，不改任何口径：分数、轮次、版本一律照抄 /state。
 */
import { topic, parties } from './negotiation.js';
import { strategyCatalog } from './cardRegistry.js';
import { cardAvailabilityFromServer } from './cardState.js';
import { totalRoundsOf } from './rounds.js';
import {
  myActionSummary,
  opponentActionSummary,
  quoteItems,
  quoteSentence,
  quoteTokens,
  keyInfoTokens,
  highlightQuotes
} from './summary.js';

const ROLE_ME = '我方';

function optionOf(entry) {
  if (entry && typeof entry === 'object') return entry.option;
  return entry;
}

export function partyOfRole(meta, role) {
  return (meta?.parties || []).find(party => party.role === role) || null;
}

export function myActor(meta) {
  return partyOfRole(meta, ROLE_ME)?.actor || 'cn';
}

export function opponentActor(meta) {
  const mine = myActor(meta);
  return (meta?.parties || []).find(party => party.actor !== mine)?.actor || 'us';
}

/** 场景标题、轮数、双方席位都来自这里，起手式选什么这里就显示什么。 */
export function applyScenarioMeta(meta) {
  if (!meta) return;
  topic.title = meta.title || topic.title;
  topic.eyebrow = (meta.title || '').slice(0, 24);
  topic.maxRounds = Number(meta.max_rounds) || topic.maxRounds;
  topic.mode = '双边谈判';
  topic.id = meta.id || topic.id;

  const mine = partyOfRole(meta, ROLE_ME);
  const other = partyOfRole(meta, '对方');
  if (mine) {
    parties.cn = { id: mine.actor, code: mine.actor.toUpperCase(), name: mine.name, self: true };
  }
  if (other) {
    parties.us = { id: other.actor, code: other.actor.toUpperCase(), name: other.name };
  }
}

function labelOf(clause, value) {
  if (value === undefined || value === null || value === '') return '未表态';
  if (clause.type === 'numeric') {
    const unit = clause.unit ? ` ${clause.unit}` : '';
    return `${value}${unit}`;
  }
  return clause.option_labels?.[value] || String(value);
}

function clauseStatus(clause, mine, theirs) {
  if (mine !== undefined && theirs !== undefined) return mine === theirs ? 'decided' : 'pending';
  if (mine !== undefined || theirs !== undefined) return 'pending';
  return 'open';
}

function clauseValue(clause, value) {
  if (value === undefined || value === null || value === '') return null;
  if (clause.type === 'numeric') {
    return { kind: 'number', num: Number(value), unit: clause.unit || '', label: labelOf(clause, value) };
  }
  return { kind: 'enum', option: value, label: labelOf(clause, value) };
}

export function clausesFromServer(server) {
  const meta = server?.scenario || null;
  const mine = myActor(meta);
  const other = opponentActor(meta);
  const offerMap = {};
  if (server?.offers && typeof server.offers === 'object') {
    Object.entries(server.offers).forEach(([actor, offer]) => {
      offerMap[actor] = offer?.offers || {};
    });
  }
  offerMap[mine] = server?.my_offer?.offers || offerMap[mine] || {};
  if (other) offerMap[other] = server?.opponent_offer?.offers || offerMap[other] || {};
  const flowStates = {};
  (server?.clause?.states || []).forEach(state => {
    if (state?.name) flowStates[state.name] = state.status;
  });
  return (server?.clauses || []).map(clause => {
    const myValue = optionOf(offerMap[mine]?.[clause.name]);
    const theirValueRaw = optionOf(offerMap[other]?.[clause.name]);
    const positions = {};
    Object.entries(offerMap).forEach(([actor, offers]) => {
      const value = optionOf(offers?.[clause.name]);
      if (value !== undefined && value !== null && value !== '') positions[actor] = value;
    });
    const flowStatus = flowStates[clause.name] || '';
    let status = clauseStatus(clause, myValue, theirValueRaw);
    if (flowStatus === 'passed') status = 'decided';
    else if (flowStatus === 'not_passed') status = 'rejected';
    else if (flowStatus === 'pending' || flowStatus === 'negotiating') status = 'pending';
    return {
      id: clause.name,
      name: clause.name,
      type: clause.type,
      unit: clause.unit || '',
      range: clause.range,
      options: clause.options || [],
      optionLabels: clause.option_labels || {},
      initial: clause.initial,
      ourStance: labelOf(clause, myValue),
      theirStance: labelOf(clause, theirValueRaw),
      theirValue: clauseValue(clause, theirValueRaw),
      myValue,
      positions,
      flowStatus,
      confidence: myValue !== undefined && theirValueRaw !== undefined ? 82 : myValue !== undefined || theirValueRaw !== undefined ? 66 : 50,
      status,
      changedRound: server?.round || 1,
      changedVersion: server?.version || 0
    };
  });
}

export function seatsFromServer(server) {
  const meta = server?.scenario || null;
  const mine = myActor(meta);
  return (meta?.parties || []).map(party => ({
    actor: party.actor,
    name: party.name,
    role: party.role,
    self: party.actor === mine
  }));
}

function cardLedgersFromServer(server, viewer) {
  const history = server?.action_history || [];
  const openAsks = [];
  const probeRecords = [];
  const commitments = [];
  const silenceRecords = [];
  history.forEach(item => {
    (item.asks || []).forEach(ask => {
      if (ask && ask.status === 'open') openAsks.push({ ...ask, source_action: item.action_id });
    });
    if (item.probe_record) probeRecords.push({ ...item.probe_record, action_id: item.action_id });
    if (item.commitment) commitments.push({ ...item.commitment, action_id: item.action_id });
    if (item.silence_record) silenceRecords.push({ ...item.silence_record, action_id: item.action_id });
  });
  return {
    openAsks,
    incomingAsks: openAsks.filter(ask => ask.target === viewer),
    probeRecords,
    commitments,
    silenceRecords
  };
}

/**
 * 会场发言流：
 *   · 我方用摘要（行动卡 + 态度 + 报价），和谈判树 / 复盘同一口径；
 *   · 对方保留完整发言，但报价数值用 <mark> 高亮，并在气泡里单列一行
 *     「对方报价」，保证长发言里也能一眼看到数字。
 */
export function speechesFromServer(server, actor = 'cn') {
  const history = server?.action_history || [];
  const clauses = server?.clauses || [];
  const lines = history
    .map(item => {
      const mine = item.actor === actor;
      if (mine) {
        const summary = myActionSummary({
          actionType: item.action_type,
          cardId: item.card_id,
          cards: strategyCatalog,
          patch: item.offer_patch,
          clauses,
          probe: item.probe_record,
          silence: item.silence_record
        });
        return {
          id: item.action_id,
          party: item.actor,
          round: item.round,
          text: summary.text,
          html: summary.html,
          actionId: item.action_id,
          origin: item.origin
        };
      }
      const summary = opponentActionSummary({
        actionType: item.action_type,
        cardId: item.card_id,
        cards: strategyCatalog,
        patch: item.offer_patch,
        clauses,
        probe: item.probe_record,
        silence: item.silence_record
      });
      const items = quoteItems(item.offer_patch, clauses);
      const tokens = quoteTokens(items);
      const message = item.public_message || '';
      const quoteText = items.length ? quoteSentence(items) : '';
      return {
        id: item.action_id,
        party: item.actor,
        round: item.round,
        text: message || summary.text,
        // 长发言不只高亮报价数值：议题名、数字/单位、关键术语也要能一眼看到。
        html: message ? highlightQuotes(message, [...tokens, ...keyInfoTokens(message, clauses)]) : summary.html,
        // 气泡里单独一行的结构化报价：模型长发言不一定逐字写到数值。
        quote: quoteText
          ? highlightQuotes(quoteText, [...tokens, ...keyInfoTokens(quoteText, clauses)])
          : '',
        actionId: item.action_id,
        origin: item.origin
      };
    })
    .filter(speech => speech.text || speech.html);
  // 只呈现真实发生过的行动。没行动就是空会场——不再拿场景里的公开立场
  // 冒充「开场发言」，那会让开局看起来像已经谈过一轮。
  return lines;
}

export function metricsFromServer(server, actor) {
  const raw = server?.indices?.[actor] || {};
  return {
    interest: Math.round(Number(raw.interest) || 0),
    image: Math.round(Number(raw.image) || 0),
    trust: Math.round(Number(raw.trust) || 0)
  };
}

/**
 * 突发事件 → 事件卡入参（EventCardView）。
 * 服务端给的是 snake_case + impacts[{keys,label,role,count,deltas}]，
 * 这里只做字段改名，不重算影响：卡面数字必须等于引擎实际结算数。
 */
export function eventsFromServer(server) {
  const list = Array.isArray(server?.events) ? server.events : [];
  return list
    .filter(event => event && typeof event.id === 'string' && event.id)
    .map(event => ({
      id: event.id,
      kind: event.kind || 'conflict',
      title: event.title || '突发事件',
      text: event.text || '',
      flavor: event.flavor || '',
      art: event.art || '',
      round: Number(event.round) || 1,
      noEffect: Boolean(event.no_effect),
      impacts: (event.impacts || []).map(impact => ({
        keys: Array.isArray(impact.keys) ? [...impact.keys] : [],
        label: impact.label || '',
        role: impact.role || '',
        count: Number(impact.count) || 1,
        deltas: { ...(impact.deltas || {}) }
      }))
    }));
}

/** 会场里也留一条系统消息：卡关掉之后，事件仍在发言流里可回看。 */
export function eventSpeechesFromServer(server) {
  return (server?.events || []).map(event => {
    const text = `⚡ 突发：${event.title || '突发事件'} · ${event.text || ''}`;
    return {
      id: `event-${event.id}-${event.round}`,
      system: true,
      label: '',
      text,
      html: highlightQuotes(text, keyInfoTokens(text, server?.clauses || [])),
      round: Number(event.round) || 1
    };
  });
}

/** 把事件系统消息按轮次插进发言流；同一轮里排在双方行动之后。 */
export function mergeSpeeches(speeches, extras) {
  const rows = speeches.map((speech, index) => ({
    speech,
    order: (Number(speech.round) || 1) * 2,
    index
  }));
  extras.forEach((speech, index) => {
    rows.push({
      speech,
      order: (Number(speech.round) || 1) * 2 + 1,
      index: speeches.length + index
    });
  });
  return rows
    .sort((left, right) => left.order - right.order || left.index - right.index)
    .map(row => row.speech);
}

/** 整块翻译：返回要合并进 NegotiationStore.state 的字段。 */
export function toUiState(server) {
  const meta = server?.scenario || null;
  applyScenarioMeta(meta);
  const mine = myActor(meta);
  const other = opponentActor(meta);
  // 逐条款局：整局上限 = 条款数 × 每条款上限（5 只是上限，可提前冻结）。
  // scenario.max_rounds 是案例包原值（六方 8），不能直接当分母。
  const totalRounds = totalRoundsOf(server);
  if (totalRounds) topic.maxRounds = totalRounds;
  const history = server?.action_history || [];
  const lastAction = history[history.length - 1] || null;
  const partyCount = (meta?.parties || []).length;
  const finalResponse = Boolean(
    partyCount <= 2
    && lastAction
    && lastAction.action_type === 'final_offer'
    && lastAction.actor !== mine
  );
  const ledgers = cardLedgersFromServer(server, mine);
  return {
    server,
    serverScenario: meta,
    round: Number(server.round) || 1,
    maxRounds: totalRounds || topic.maxRounds,
    version: Number(server.version) || 0,
    actionPoints: Number(server.action_points) || 5,
    actionPointsLeft: Number(server.action_points_left ?? server.action_points) || 0,
    clauses: clausesFromServer(server),
    seats: seatsFromServer(server),
    myActor: mine,
    finalResponse,
    ...ledgers,
    metrics: metricsFromServer(server, mine),
    opponentMetrics: metricsFromServer(server, other),
    // 后端按真实行动账本算的卡牌可用性（冷却 / 本局用尽）。前端不再自己
    // 从 state.actions 推——HTTP 模式下那份账本是空的。
    cardAvailability: cardAvailabilityFromServer(server),
    speeches: [
      // 会场开场提示：固定钉在发言流最上面，代表「本场已开始」，
      // 不是任何一方的发言，所以走 system 样式。
      { id: 'session-open', system: true, label: '会务', text: '会场已就位，请双方开始谈判。', round: 1 },
      ...mergeSpeeches(
        speechesFromServer(server, mine),
        eventSpeechesFromServer(server)
      )
    ],
    openIssues: [...(server.open_issues || [])],
    ended: server.status === 'ended',
    roundLocked: server.status === 'ended',
    phase: 'ready',
    coach: server.coach_advice || null,
    coachStatus: server.coach_advice?.status || 'idle',
    // 突发事件：整份列表照抄服务端，已读进度由 store 的 eventReadCount 维护
    // （服务端不记「谁读到哪」，那是纯前端状态）。
    events: eventsFromServer(server),
    history: server.action_history || [],
    pendingHint: server.pending_hint || null
  };
}

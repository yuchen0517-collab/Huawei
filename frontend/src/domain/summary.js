/**
 * 谈判发言摘要 · 报价高亮
 * ============================================================
 * 谈判树 / 复盘时间线要的是「人话」，不是模型原文：
 *   · 我方一手 = 行动卡 + 态度 + 报价；
 *   · 对方一手 = 态度 + 报价；
 *   · 对方的报价数值在页面里用 <mark class="quote-mark"> 高亮。
 *
 * 数据一律来自已经发生的事实（action_history 的 card_id / action_type /
 * offer_patch），不臆造、不改写分数。clauses 兼容两种形状：
 * 后端 /state 的 {name,type,unit,option_labels} 与前端 serverMap 的
 * {name,type,unit,optionLabels}。
 */

const OFFER_TYPES = new Set(['offer', 'counter_offer', 'conditional_exchange', 'final_offer']);

const ACTION_ATTITUDE = {
  offer: '提出新方案',
  counter_offer: '还价',
  conditional_exchange: '提出条件交换',
  final_offer: '给出最终方案',
  accept: '接受整份方案',
  reject: '拒绝整份方案',
  walk_away: '宣布退出谈判',
  probe: '一次提出三项试探',
  statement: '公开发表声明',
  silence: '保持战略沉默'
};

const FAMILY_ATTITUDE = {
  info: '先核实对方说法',
  promise: '作出承诺',
  posture: '保持沉默',
  offer: '提出新的交换方案'
};

function escapeHTML(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[char]));
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function optionOf(entry) {
  if (entry && typeof entry === 'object') return entry.option;
  return entry;
}

function clauseIndex(clauses = []) {
  const map = {};
  (clauses || []).forEach(clause => {
    if (!clause) return;
    const entry = {
      name: clause.name || clause.id || '',
      type: clause.type === 'numeric' ? 'numeric' : 'enum',
      unit: clause.unit || '',
      labels: clause.optionLabels || clause.option_labels || {}
    };
    // 后端 /state 用条款名做键，离线 mock 的草稿用 clause.id；两边都收。
    if (clause.name) map[clause.name] = entry;
    if (clause.id) map[clause.id] = entry;
  });
  return map;
}

/** offer_patch（或报价板草稿）→ [{ clause, option, text }] */
export function quoteItems(patch, clauses = []) {
  const index = clauseIndex(clauses);
  return Object.entries(patch || {}).map(([name, entry]) => {
    const option = optionOf(entry);
    if (option === undefined || option === null || option === '') return null;
    const clause = index[name] || {};
    const numeric = clause.type === 'numeric' || typeof option === 'number';
    let text;
    if (numeric) {
      const num = Number(option);
      const shown = Number.isFinite(num) ? num : option;
      text = `${shown}${clause.unit ? ` ${clause.unit}` : ''}`;
    } else {
      text = clause.labels[option] || String(option);
    }
    return { clause: clause.name || name, option, text };
  }).filter(Boolean);
}

/** 用于高亮的报价片段：数值 / 带单位数值 / 选项 id / 选项文案 */
export function quoteTokens(items = []) {
  const tokens = [];
  items.forEach(item => {
    if (!item || item.text == null) return;
    tokens.push(String(item.text));
    if (item.text.includes(' ')) tokens.push(String(item.text).replace(/\s+/g, ''));
    if (typeof item.option === 'string' && item.option.length >= 2) tokens.push(item.option);
    if (typeof item.option === 'number' && String(item.option).length >= 2) tokens.push(String(item.option));
  });
  return [...new Set(tokens.filter(token => token.length >= 2))];
}

/** 文本 → 安全 HTML，报价片段包 <mark>。先转义再替换，不会注入。 */
export function highlightQuotes(text, tokens = []) {
  const safe = escapeHTML(text);
  const list = [...new Set((tokens || []).filter(Boolean))].sort((a, b) => b.length - a.length);
  if (!list.length) return safe;
  const pattern = new RegExp(list.map(token => escapeRegExp(escapeHTML(token))).join('|'), 'g');
  return safe.replace(pattern, match => `<mark class="quote-mark">${match}</mark>`);
}

/** 谈判里的「重点信息」：数字/单位、关键术语、双方议题名。 */
const KEY_TERMS = [
  // 芯片 / 关键矿产
  'VEU', 'BIS', '事前许可', '逐案许可', '第三方核查', '终端用途', '出口许可', '军民融合',
  // 六方会谈
  '六方会谈', '半岛核问题', '核问题', '核计划', '弃核', '无核化', '安全保障', '安全保证',
  '能源援助', '经济援助', '共同文件', '共同声明', '轻水反应堆', '核查', '冻结', '工作组',
  '汇业银行', '制裁', '和平利用核能', '和平共处',
  // 美法数字服务税
  '数字服务税', '数字税', 'DST', 'OECD', '支柱一', '支柱二', '市场国征税权',
  '关税', '追溯', '过渡协议', '过渡安排', '超大型平台', '金额A', '全球最低税',
  // 自然资源永久主权
  '自然资源永久主权', '永久主权', '自决权', '经济自决', '政治自决', '经济独立', '资源主权',
  '国有化', '征收', '补偿', '适当补偿', '国际法', '投资保护', '外资协议', '争端解决',
  '重要问题', '2/3', '第二委员会', '联大', '宪章',
];
const NUMBER_TOKEN = /\d+(?:\.\d+)?(?:\s*(?:TFLOPS(?:\(FP16\))?|FLOPS|nm|%|亿美元|亿|万|个月|年|天|项|类|条|轮|号|[A-Za-z]+))?/g;

export function keyInfoTokens(text = '', clauses = []) {
  const tokens = [];
  (clauses || []).forEach(clause => {
    if (clause?.name) tokens.push(clause.name);
  });
  const raw = String(text || '');
  KEY_TERMS.forEach(term => {
    if (raw.includes(term)) tokens.push(term);
  });
  (raw.match(NUMBER_TOKEN) || []).forEach(match => {
    const token = match.trim();
    if (token.length >= 2) tokens.push(token);
  });
  return [...new Set(tokens.filter(Boolean))];
}

/** 「条款」值、值 的紧凑写法，最多 limit 条，避免一段话太长。 */
export function quoteSentence(items = [], limit = 3) {
  if (!items.length) return '';
  const shown = items.slice(0, limit).map(item => `「${item.clause}」${item.text}`);
  const rest = items.length > limit ? ` 等 ${items.length} 条` : '';
  return `${shown.join('、')}${rest}`;
}

/**
 * 态度短语。side 决定人称：我方（cn）说「对方」，对手（us）说「我方」，
 * 否则「对方接受对方方案」这种句子会在谈判树里穿帮。
 */
export function attitudeOf(actionType, family, side = 'cn') {
  const them = side === 'cn' ? '对方' : side === 'us' ? '我方' : '他方';
  if (actionType === 'probe') return `向${them}一次提出三项试探`;
  if (actionType === 'accept') return `接受${them}整份方案`;
  if (actionType === 'reject') return `拒绝${them}整份方案`;
  if (actionType === 'silence') return '保持战略沉默';
  if (family && FAMILY_ATTITUDE[family]) {
    if (actionType === 'statement' && family === 'promise') return '公开作出承诺';
    if (actionType === 'statement' && family === 'posture') return '保持战略沉默';
    if (actionType === 'statement' && family === 'info') return `要求${them}说明情况`;
    if (actionType === 'final_offer') return '摊牌给出最终方案';
    if (OFFER_TYPES.has(actionType)) return FAMILY_ATTITUDE[family];
  }
  return ACTION_ATTITUDE[actionType] || '就当前议题表态';
}

function fallbackQuote(actionType, side = 'cn') {
  const mine = side === 'cn';
  const third = side !== 'cn' && side !== 'us';
  if (actionType === 'accept') return mine ? '按对方现行报价成交' : third ? '接受现行报价' : '接受我方现行报价';
  if (actionType === 'reject') return mine ? '维持我方上一版报价' : third ? '维持此前报价' : '维持其上一版报价';
  if (actionType === 'walk_away') return '不再提出新报价';
  return '本轮不调整条款取值';
}

function cardOf(cards, cardId) {
  if (!cardId) return null;
  return (cards || []).find(card => card.id === cardId) || null;
}

/** 我方一手：行动卡 + 态度 + 报价（约 100 字） */
export function myActionSummary({ actionType = 'statement', cardId, family, cards, patch, clauses, probe, silence } = {}) {
  const card = cardOf(cards, cardId);
  const cardName = card?.name || '';
  const attitude = attitudeOf(actionType, family || card?.family, 'cn');
  const items = quoteItems(patch, clauses);
  const quote = quoteSentence(items) || fallbackQuote(actionType, 'cn');
  let text = cardName
    ? `我方使用「${cardName}」行动卡，态度是${attitude}；报价：${quote}。`
    : `我方${attitude}；报价：${quote}。`;
  if (probe) {
    const unanswered = (probe.unanswered || []).length;
    text += `试探记录：${unanswered ? `未回答 ${unanswered} 项（${(probe.unanswered || []).join('、')}）` : '三项问题均已回答'}。`;
  }
  if (silence) text += `连续沉默 ${silence.consecutive || 1} 次。`;
  return { text, html: highlightQuotes(text, quoteTokens(items)), attitude, cardName, quote, items };
}

/**
 * 对方一手：态度 + 报价（不搬运整段模型发言）。
 * subject 默认「对方」用于双边口吻；谈判树按席位分行时传空串，由席位标题署名。
 * side=other 用于多边局里既非我方、也不是唯一对手的其他席位。
 */
export function opponentActionSummary({
  actionType = 'statement',
  cardId,
  cards,
  patch,
  clauses,
  probe,
  silence,
  subject = '对方',
  side = 'us'
} = {}) {
  const card = cardOf(cards, cardId);
  const attitude = attitudeOf(actionType, card?.family, side);
  const items = quoteItems(patch, clauses);
  const quote = quoteSentence(items) || fallbackQuote(actionType, side);
  let text = `${subject}${attitude}；报价：${quote}。`;
  if (probe) {
    const unanswered = (probe.unanswered || []).length;
    text += `试探记录：${unanswered ? `未回答 ${unanswered} 项（${(probe.unanswered || []).join('、')}）` : '三项问题均已回答'}。`;
  }
  if (silence) text += `连续沉默 ${silence.consecutive || 1} 次。`;
  const tokens = [...quoteTokens(items), ...keyInfoTokens(text)];
  return { text, html: highlightQuotes(text, tokens), attitude, quote, items };
}

/** 提供给「结束本轮」的公开发言：与提交内容同一口径，不再只念卡名。 */
export function composeTurnText({ strategies = [], baseKind = 'none', clauses = [], offerDrafts = {}, serverOffers = {}, revisionCount = 0 } = {}) {
  const draftPatch = Object.keys(offerDrafts || {}).length
    ? Object.fromEntries(Object.entries(offerDrafts).map(([name, value]) => [name, { option: value }]))
    : null;
  const effectivePatch = draftPatch || serverOffers || {};
  const first = strategies[0];
  if (first) {
    const actionType = (first.actionTypes && first.actionTypes[0]) || 'statement';
    const summary = myActionSummary({
      actionType,
      cardId: first.id,
      family: first.family,
      cards: strategies,
      patch: effectivePatch,
      clauses
    });
    return summary.text;
  }
  const items = quoteItems(effectivePatch, clauses);
  const quote = quoteSentence(items);
  if (revisionCount > 0) {
    return `我方对 ${revisionCount} 条条款提交立场修订；报价：${quote || '按修订后的条款取值'}。`;
  }
  switch (baseKind) {
    case 'accept':
      return '我方接受对方现行方案；报价：按对方现行报价成交。';
    case 'reject':
      return '我方拒绝对方现行方案；报价：维持我方上一版报价。';
    case 'final':
      return `我方给出最终报价；报价：${quote || '维持我方上一版报价'}。`;
    case 'exit':
      return '我方宣布退出本轮谈判。';
    case 'hold':
    default:
      return `我方维持现立场；报价：${quote || '本轮不调整条款取值'}。`;
  }
}

/**
 * 按轮次分组；同一轮各方行动放在同一组里。
 * mine / theirs 保留双边调用口径，members 记录每个席位的全部行动（多边局不能把
 * 所有非我方席位揉成一个「对方」）。
 */
export function groupHistoryByRound(history = [], myActor = 'cn') {
  const groups = new Map();
  (history || []).forEach(item => {
    if (!item || item.round === undefined || item.round === null) return;
    const round = Number(item.round);
    if (!Number.isFinite(round)) return;
    if (!groups.has(round)) groups.set(round, { round, mine: [], theirs: [], members: [] });
    const group = groups.get(round);
    (item.actor === myActor ? group.mine : group.theirs).push(item);
    let member = group.members.find(entry => entry.actor === item.actor);
    if (!member) {
      member = { actor: item.actor, items: [] };
      group.members.push(member);
    }
    member.items.push(item);
  });
  return [...groups.values()]
    .map(group => {
      // 每轮先我方、后其他席位；其他席位保持首次发言顺序。
      const mine = group.members.find(entry => entry.actor === myActor);
      return mine
        ? { ...group, members: [mine, ...group.members.filter(entry => entry !== mine)] }
        : group;
    })
    .sort((a, b) => a.round - b.round);
}

/**
 * 行动账本 → 复盘时间线：一轮一条，共 3 列。
 *   关键事件 = 对方态度 + 对方报价（报价高亮）
 *   你的决策 = 我方行动卡 + 态度 + 报价
 *   结果影响 = 本轮是否产生新报价 / 接受 / 退出
 */
export function timelineFromHistory(history = [], { myActor = 'cn', clauses = [], cards = [], limit = 12 } = {}) {
  const rounds = groupHistoryByRound(history, myActor);
  return rounds.slice(-limit).map(group => {
    const mine = group.mine.map(item => myActionSummary({
      actionType: item.action_type,
      cardId: item.card_id,
      cards,
      patch: item.offer_patch,
      clauses
    }));
    const theirs = group.theirs.map(item => opponentActionSummary({
      actionType: item.action_type,
      cardId: item.card_id,
      cards,
      patch: item.offer_patch,
      clauses
    }));
    const myBrief = mine.length
      ? (mine[0].cardName ? `我方「${mine[0].cardName}」` : `我方${mine[0].attitude}`)
      : '';
    const theirBrief = theirs.length ? `对方${theirs[0].attitude}` : '';
    const types = [...group.mine, ...group.theirs].map(item => item.action_type);
    let impact = '本轮未产生新报价';
    if (types.includes('accept')) impact = '本轮达成接受';
    else if (types.includes('walk_away')) impact = '本轮宣布退出';
    else if (types.some(type => OFFER_TYPES.has(type))) {
      const version = Math.max(0, ...[...group.mine, ...group.theirs].map(item => Number(item.version) || 0));
      impact = version ? `本轮产生新报价 V${version}` : '本轮产生新报价';
    }
    return {
      round: group.round,
      type: group.mine.length ? 'good' : 'warning',
      tag: group.mine.length && group.theirs.length ? '我方出牌 · 对方应对' : group.mine.length ? '我方出牌' : '对方行动',
      title: [myBrief, theirBrief].filter(Boolean).join('，') || `第 ${group.round} 轮`,
      event: theirs.map(item => item.text).join(' ') || '对方本轮未出牌。',
      eventHtml: theirs.map(item => item.html).join(' ') || '对方本轮未出牌。',
      decision: mine.map(item => item.text).join(' ') || '我方本轮未出牌。',
      decisionHtml: mine.map(item => item.html).join(' ') || '我方本轮未出牌。',
      impact
    };
  });
}

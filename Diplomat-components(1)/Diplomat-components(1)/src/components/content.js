import { escapeHTML, flagSVG, formatRound } from './ui.js';
import { ClauseBoard } from './ClauseBoard.js';
import { strategyCatalog } from '../domain/negotiation.js';
import {
  groupHistoryByRound,
  myActionSummary,
  opponentActionSummary
} from '../domain/summary.js';
import { EVENT_KINDS } from './cards/index.js';

/**
 * 报价板内容：只留协议签署板本体（表头四列 + 条款行 + 底部统计）。
 * 顶部的模式行、结果摘要、签署板标题行都已移除；
 * 弹窗标题栏仍由 ModalController 正常渲染（标题「本轮报价板」+ 关闭按钮）。
 * 条款数值按 kind 渲染，不再统一标成「估计值 / 可信度」。
 */
export function ReportContent({ clauses = [], drafts = {}, offers = {}, draftCount = 0, pendingCount = 0 }) {
  return `<div class="quote-board"><div id="reportBoard">${ClauseBoard({ clauses, drafts, offers, draftCount, pendingCount })}</div></div>`;
}

/**
 * 突发事件清单：把本场已经发生过的事件卡按发生顺序列成清单。
 * 顶栏「突发事件」按钮打开的就是它——不再直接弹事件卡；点条目才回看原卡。
 * 数据来自 state.events（每项字段见 domain/events.js），这里只负责渲染。
 */
export function EventLogContent({ events = [] } = {}) {
  if (!events.length) {
    return '<div class="event-log"><p class="event-log-empty">本场谈判尚未发生过突发事件。</p></div>';
  }
  const rows = events.map((event, index) => {
    const kind = EVENT_KINDS[event.kind] || '突发事件';
    const round = event.round ? `第 ${formatRound(event.round)} 轮` : '轮次未知';
    const title = event.title || '突发事件';
    return `<li><button class="event-log-row" type="button" data-action="open-event" data-event-index="${index}" title="回看：${escapeHTML(title)}">
      <span class="event-log-serial">${escapeHTML(String(event.id || 'EVENT').toUpperCase())}</span>
      <span class="event-log-main"><span class="event-log-name">${escapeHTML(title)}</span><span class="event-log-meta">${escapeHTML(kind)} · ${escapeHTML(round)}</span></span>
      <span class="event-log-view">回看</span>
    </button></li>`;
  }).join('');
  return `<div class="event-log">
    <div class="event-log-summary"><span>本场已发生 <strong>${events.length}</strong> 起突发事件</span><span>按发生顺序</span></div>
    <ol class="event-log-list">${rows}</ol>
  </div>`;
}

function highlightStrategy(text) {
  let safe = escapeHTML(text);
  strategyCatalog.forEach(strategy => {
    safe = safe.split(strategy.name).join(`<strong>${strategy.name}</strong>`);
  });
  return safe;
}

function treeNode(item) {
  const text = item.text || '';
  const privateNode = text.includes('通过非正式渠道');
  const party = item.party || ((text.startsWith('我方') || privateNode)
    ? { id: 'cn', name: '中国代表团' }
    : { id: 'us', name: '美国代表团' });
  const badge = privateNode ? { label: '非公开', cls: 'private' } : { label: '公开', cls: 'public' };
  return `<article class="tree-node-card node-${party.id}">
    <div class="tree-node-row"><span class="tree-avatar">${flagSVG(party.id)}</span>
      <div class="tree-node-body"><div class="tree-node-head"><strong>${escapeHTML(party.name)}</strong><em class="tree-badge ${badge.cls}">${badge.label}</em></div>
        <p>${highlightStrategy(text)}</p><button class="round-jump" type="button" data-action="jump-round" data-round="${item.round}" aria-label="回到第 ${formatRound(item.round)} 轮">第 ${formatRound(item.round)} 轮</button></div></div>
  </article>`;
}

/** 一个轮次一张卡：双方发言收在同一个节点里，每方一段，不再一边一个节点。 */
function treeRoundNode({ round, mine, theirs }, names, myActor, clauses) {
  const cards = strategyCatalog;
  const mineHtml = mine.map(item => myActionSummary({
    actionType: item.action_type,
    cardId: item.card_id,
    cards,
    patch: item.offer_patch,
    clauses
  }).html).join(' ');
  const theirsHtml = theirs.map(item => opponentActionSummary({
    actionType: item.action_type,
    cardId: item.card_id,
    cards,
    patch: item.offer_patch,
    clauses
  }).html).join(' ');

  const row = (partyId, who, label, html) => {
    if (!html) return '';
    return `<div class="tree-node-row tree-round-row node-${partyId}">
      <span class="tree-avatar">${flagSVG(partyId)}</span>
      <div class="tree-node-body">
        <div class="tree-node-head"><strong>${escapeHTML(who)}</strong><em class="tree-badge public">${label}</em></div>
        <p>${html}</p>
      </div>
    </div>`;
  };
  const opponentActor = theirs[0]?.actor || Object.keys(names).find(actor => actor !== myActor) || 'us';
  const rows = [
    mine.length ? row(myActor, names[myActor] || '我方', '我方', mineHtml) : '',
    theirs.length ? row(opponentActor, names[opponentActor] || '对方', '对方', theirsHtml) : ''
  ].filter(Boolean);
  const hands = mine.length + theirs.length;
  return `<article class="tree-node-card tree-round-node">
    <div class="tree-round-head"><span>第 ${formatRound(round)} 轮</span><em>${hands} 手</em></div>
    ${rows.join('')}
    <button class="round-jump" type="button" data-action="jump-round" data-round="${round}" aria-label="回到第 ${formatRound(round)} 轮">第 ${formatRound(round)} 轮</button>
  </article>`;
}

export function TreeContent({ state, topic }) {
  // 真对局优先用服务端的行动账本画树；离线 mock 才回落到本地 log。
  const history = state.history || [];
  const names = {};
  (state.serverScenario?.parties || []).forEach(party => { names[party.actor] = party.name; });
  const myActor = (state.serverScenario?.parties || []).find(party => party.role === '我方')?.actor || 'cn';
  const clauses = state.server?.clauses || state.clauses || [];
  const currentRound = Math.min(state.round, topic.maxRounds);

  let flow = '';
  if (history.length) {
    // 同一轮的双方行动合并为一个节点：先我方、后对方。
    const groups = groupHistoryByRound(history, myActor);
    flow = groups
      .map(group => treeRoundNode(group, names, myActor, clauses))
      .join('<span class="tree-connector" aria-hidden="true"></span>');
  } else {
    const log = (state.log || []).map(item => ({ ...item }));
    log.forEach((item, index) => {
      if (index > 0 && log[index - 1].round === item.round) flow += '<span class="tree-connector" aria-hidden="true"></span>';
      flow += treeNode(item);
    });
  }

  // 终局后不再显示「当前决策点 · 决策中」——那一手已经不存在了。
  const current = state.ended ? '' : `<article class="tree-node-card node-current">
    <div class="tree-node-row"><span class="tree-avatar tree-avatar-current" aria-hidden="true">◆</span>
      <div class="tree-node-body"><div class="tree-node-head"><strong>当前决策点</strong><em class="tree-badge current">决策中</em></div>
        <p>选择策略卡并结束本轮，推进当前未决议题。</p><small>第 ${formatRound(currentRound)} 轮</small></div></div>
  </article>`;
  const nodeCount = history.length
    ? groupHistoryByRound(history, myActor).length + (state.ended ? 0 : 1)
    : (state.log || []).length + (state.ended ? 0 : 1);

  return `<div class="tree-flow">
    <div class="tree-toolbar"><span>第 ${formatRound(currentRound)} 轮 · ${escapeHTML(topic.title)}</span><span>${nodeCount} 个节点</span></div>
    ${flow}${current && flow ? '<span class="tree-connector" aria-hidden="true"></span>' : ''}${current}
  </div>`;
}

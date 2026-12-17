import { escapeHTML, icon } from './ui.js';
import { resolveCardState } from '../domain/cardState.js';
import { SubmitLoader } from './SubmitLoader.js';

/* 行动卡四族：报价 / 信息 / 承诺 / 姿态（PRD 12·17 §3.1）。 */
export const CARD_FAMILIES = {
  offer: { label: '报价', icon: 'fam-offer' },
  info: { label: '信息', icon: 'fam-info' },
  promise: { label: '承诺', icon: 'fam-promise' },
  posture: { label: '姿态', icon: 'fam-posture' }
};

const READY = { available: true, key: 'ready', reason: '' };

function familyKey(strategy) {
  return CARD_FAMILIES[strategy.family] ? strategy.family : 'offer';
}

function modeLabel(strategy) {
  if (strategy.mode === 'exchange') return '交换模式';
  if (strategy.mode === 'final') return '最终方案';
  if (strategy.mode === 'position') return '普通报价板';
  return '';
}

export function StrategyCard({ strategy, selected = false, state = READY }) {
  const key = familyKey(strategy);
  const family = CARD_FAMILIES[key];
  const tags = (strategy.tags || []).slice(0, 2);
  const actions = (strategy.actions || []).join(' / ');
  const locked = !state.available;
  const title = escapeHTML(locked ? state.reason : strategy.hint || '');
  const foot = locked
    ? `<span class="card-acts is-locked">${escapeHTML(state.reason || '暂不可用')}</span>`
    : actions
      ? `<span class="card-acts">可执行 · ${escapeHTML(actions)}</span>`
      : '';
  const mode = modeLabel(strategy);
  const modeNode = mode ? `<span class="card-mode">${escapeHTML(mode)}</span>` : '';
  const stateMark = locked ? `<span class="card-state">${state.key === 'cooldown' ? '◷' : '✕'}</span>` : '';
  return `<button class="strategy-card${selected ? ' selected' : ''}" data-family="${key}" data-action="toggle-strategy" data-strategy-id="${escapeHTML(strategy.id)}" data-state="${state.key}" aria-pressed="${selected}"${locked ? ' aria-disabled="true"' : ''}${title ? ` title="${title}"` : ''}>
    <span class="card-top"><span class="card-fam">${icon(family.icon)}${escapeHTML(family.label)}</span><span class="spacer"></span>${modeNode}${selected ? `<span class="card-check">${icon('check')}</span>` : ''}${stateMark}</span>
    <strong class="card-name">${escapeHTML(strategy.name)}</strong>
    ${tags.length ? `<span class="card-tags">${tags.map((tag, index) => `<span class="card-tag${index ? ' is-dim' : ''}">${escapeHTML(tag)}</span>`).join('')}</span>` : ''}
    ${foot}
  </button>`;
}

/**
 * 7 张行动卡一屏直接展示，不再两摞叠牌；一手只能选一张。
 * round / uses 用来算离线账本的冷却；cardAvailability 是服务端给的权威状态。
 */
export function StrategyCards({ strategies, selectedIds = [], round = 1, uses = [], cardAvailability = null }) {
  return `<div class="sc-col" data-col="0">${strategies.map(strategy => StrategyCard({
    strategy,
    selected: selectedIds.includes(strategy.id),
    state: resolveCardState(strategy, { round, uses, availability: cardAvailability })
  })).join('')}</div>`;
}

/** 悬停浮层的内容（定位由 main.js 负责，元素固定挂在 #cardDetail 上） */
export function CardDetail({ strategy, state = READY }) {
  const key = familyKey(strategy);
  const family = CARD_FAMILIES[key];
  const tags = (strategy.tags || []).slice(0, 2);
  const stateMark = state.key === 'cooldown' ? '◷' : '✕';
  return `<div class="cd-fam">${icon(family.icon)}${escapeHTML(family.label)}</div>
    <div class="cd-name">${escapeHTML(strategy.name)}</div>
    <div class="cd-tags">${tags.map((tag, index) => `<span class="cd-tag${index ? ' is-dim' : ''}">${escapeHTML(tag)}</span>`).join('')}</div>
    ${state.available ? '' : `<div class="cd-state"><span>${stateMark}</span>${escapeHTML(state.reason)}</div>`}
    <p class="cd-desc">${escapeHTML(strategy.desc || '')}</p>
    ${strategy.effect ? `<div class="cd-eff"><span>效果</span><p>${escapeHTML(strategy.effect)}</p></div>` : ''}
    <div class="cd-foot"><b>可执行</b><span>·</span><span>${escapeHTML((strategy.actions || []).join(' / '))}</span></div>`;
}

/**
 * 手牌底部：不再显示行动点钻石。选卡后显示当前行动卡名，并给出结束本轮入口。
 */
export function HandFooterContent({
  canEndTurn,
  phase = 'ready',
  selectedCard = null,
  seats = [],
  myActor = 'cn',
  speakTarget = null
}) {
  const loading = phase === 'loading';
  const label = selectedCard
    ? `本轮行动卡：${escapeHTML(selectedCard.name)}`
    : '请先选择一张行动卡';
  const others = (seats || []).filter(seat => seat.actor !== myActor);
  const allSelected = !speakTarget || speakTarget === 'all';
  const targetPicker = selectedCard?.id === 'probe' && others.length > 1
    ? `<label class="speak-target-wrap"><span>发言对象</span><select class="speak-target" data-role="speak-target"><option value="all"${allSelected ? ' selected' : ''}>全场</option>${others.map(seat => `<option value="${escapeHTML(seat.actor)}"${speakTarget === seat.actor ? ' selected' : ''}>${escapeHTML(seat.name)}</option>`).join('')}</select></label>`
    : '';
  return `<div class="hand-selection">${label}${targetPicker}</div>
    <button class="end-turn" data-action="end-turn"${canEndTurn || loading ? '' : ' disabled'}${loading ? ' aria-busy="true"' : ''}>${loading ? `提交${SubmitLoader()}` : `结束本轮${icon('chevron')}`}</button>`;
}

/**
 * 行动卡区。一手一张卡，无行动点预算、无多选组合。
 */
export function StrategyPanel({ strategies, selectedIds, canEndTurn, phase = 'ready', round = 1, uses = [], cardAvailability = null, selectedCard = null, seats = [], myActor = 'cn', speakTarget = null }) {
  return `<aside class="side-panel strategy-panel" id="strategyPanel" aria-label="行动卡区" tabindex="-1">
    <div class="strategy-cards" id="strategyCards">${StrategyCards({ strategies, selectedIds, round, uses, cardAvailability })}</div>
    <div class="hand-footer" id="handFooter">${HandFooterContent({ canEndTurn, phase, selectedCard, seats, myActor, speakTarget })}</div>
  </aside><button class="reopen-rail reopen-left" data-action="reopen-strategy" aria-label="展开行动卡区" aria-expanded="false">${icon('chevron')}<span>行动</span></button><aside class="card-detail" id="cardDetail" aria-hidden="true"></aside>`;
}

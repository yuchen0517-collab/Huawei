import { escapeHTML, icon } from './ui.js';
import { resolveCardState } from '../domain/cardState.js';
import { SubmitLoader } from './SubmitLoader.js';

/* 策略卡六族：名字与图标对齐「策略卡UI/叠牌组件.html」，
   颜色在 01-tokens.css 的 --fam-*（明暗主题各一档）。 */
export const CARD_FAMILIES = {
  shaping: { label: '报价塑造', icon: 'fam-shaping' },
  clause: { label: '条款控制', icon: 'fam-clause' },
  info: { label: '信息试探', icon: 'fam-info' },
  procedure: { label: '进程控制', icon: 'fam-procedure' },
  stance: { label: '立场表态', icon: 'fam-stance' },
  closing: { label: '终局', icon: 'fam-closing' }
};

/* 数据层用的是 card_registry.json 里的族名（clause_control），
   样稿和卡面类名用的是 clause，这里做一层别名，免得写错族就静默掉回琥珀色。 */
const FAMILY_ALIAS = { clause_control: 'clause' };

function familyKey(strategy) {
  const key = FAMILY_ALIAS[strategy.family] || strategy.family;
  return CARD_FAMILIES[key] ? key : 'shaping';
}

const READY = { available: true, key: 'ready', reason: '' };

export function StrategyCard({ strategy, selected = false, state = READY }) {
  const key = familyKey(strategy);
  const family = CARD_FAMILIES[key];
  const tags = strategy.tags || [];
  const actions = (strategy.actions || []).join(' / ');
  const locked = !state.available;
  const costText = state.key === 'cooldown' ? '◷' : state.key === 'used' ? '✕' : escapeHTML(strategy.cost);
  const title = escapeHTML(locked ? state.reason : strategy.hint || '');
  // 冷却 / 已用尽时把「可执行 · 试探」换成具体原因：卡面折叠时也能看到
  // 「冷却至第 N 回合」「本局限用 1 次，已用尽」，不用等悬停。
  const foot = locked
    ? `<span class="card-acts is-locked">${escapeHTML(state.reason || '暂不可用')}</span>`
    : actions
      ? `<span class="card-acts">可执行 · ${escapeHTML(actions)}</span>`
      : '';
  return `<button class="strategy-card${selected ? ' selected' : ''}" data-family="${key}" data-action="toggle-strategy" data-strategy-id="${escapeHTML(strategy.id)}" data-state="${state.key}" aria-pressed="${selected}"${locked ? ' aria-disabled="true"' : ''}${title ? ` title="${title}"` : ''}>
    <span class="card-top"><span class="card-fam">${icon(family.icon)}${escapeHTML(family.label)}</span><span class="spacer"></span>${selected ? `<span class="card-check">${icon('check')}</span>` : ''}<span class="card-cost"${locked ? ' data-locked="1"' : ''}>${costText}</span></span>
    <strong class="card-name">${escapeHTML(strategy.name)}</strong>
    ${tags.length ? `<span class="card-tags">${tags.map((tag, index) => `<span class="card-tag${index ? ' is-dim' : ''}">${escapeHTML(tag)}</span>`).join('')}</span>` : ''}
    ${foot}
  </button>`;
}

/**
 * 两列叠牌：14 张平分成左右两摞（各 7 张），每摞各自叠、各自展开。
 * 一摞 14 张的话每张只能露 40px，卡名会挤成一行小字；分成两摞后每张能露 70px，
 * 既是「叠牌」，也能一屏看全。
 *
 * round / uses 用来算离线账本的冷却；cardAvailability 是服务端给的权威状态。
 */
export function StrategyCards({ strategies, selectedIds = [], round = 1, uses = [], cardAvailability = null }) {
  const size = Math.ceil(strategies.length / 2);
  const columns = [strategies.slice(0, size), strategies.slice(size)];
  return columns.map((column, index) => `<div class="sc-col" data-col="${index}">${column.map(strategy => StrategyCard({
    strategy,
    selected: selectedIds.includes(strategy.id),
    state: resolveCardState(strategy, { round, uses, availability: cardAvailability })
  })).join('')}</div>`).join('');
}

/** 悬停浮层的内容（定位由 main.js 负责，元素固定挂在 #cardDetail 上） */
export function CardDetail({ strategy, state = READY }) {
  const key = familyKey(strategy);
  const family = CARD_FAMILIES[key];
  const tags = strategy.tags || [];
  return `<div class="cd-fam">${icon(family.icon)}${escapeHTML(family.label)}</div>
    <div class="cd-name">${escapeHTML(strategy.name)}</div>
    <div class="cd-tags">${tags.map((tag, index) => `<span class="cd-tag${index ? ' is-dim' : ''}">${escapeHTML(tag)}</span>`).join('')}</div>
    ${state.available ? '' : `<div class="cd-state"><span>${state.key === 'cooldown' ? '◷' : '✕'}</span>${escapeHTML(state.reason)}</div>`}
    <p class="cd-desc">${escapeHTML(strategy.desc || '')}</p>
    ${strategy.effect ? `<div class="cd-eff"><span>效果</span><p>${escapeHTML(strategy.effect)}</p></div>` : ''}
    <div class="cd-foot"><b>可执行</b><span>·</span><span>${escapeHTML((strategy.actions || []).join(' / '))}</span></div>`;
}

/**
 * 手牌底部：高度恒定的一行。选卡不改变这里的结构，
 * 否则草稿提示一出现就会把行动点顶上去（旧版的表现）。
 */
export function HandFooterContent({ used, total, canEndTurn, anim = null, phase = 'ready', draftCount = 0 }) {
  const remaining = total - used;
  const from = anim ? anim.from : remaining;
  const exhausted = remaining === 0 && from > 0;
  const loading = phase === 'loading';
  const diamonds = Array.from({ length: total }, (_, index) => {
    if (anim && anim.kind === 'spend' && !exhausted && index >= remaining && index < from) {
      return `<i class="out" style="--pd:${(from - 1 - index) * 55}ms"></i>`;
    }
    if (anim && anim.kind === 'restore' && index >= from && index < remaining) {
      return `<i class="filled in" style="--pd:${(index - from) * 55}ms"></i>`;
    }
    return `<i${index < remaining ? ' class="filled"' : ''}></i>`;
  }).join('');
  return `<div class="action-points"${draftCount > 0 ? ` title="已选 ${draftCount} 张策略卡 · 草稿保留"` : ''}><span>行动点</span><div class="point-diamonds${exhausted ? ' exhausted' : ''}" aria-hidden="true">${diamonds}</div><strong>${remaining} / ${total}</strong></div>
    <button class="end-turn" data-action="end-turn"${canEndTurn || loading ? '' : ' disabled'}${loading ? ' aria-busy="true"' : ''}>${loading ? `结束本轮${SubmitLoader()}` : `结束本轮${icon('chevron')}`}</button>`;
}

/**
 * 策略卡区。基础行动条（接受 / 拒绝 / 维持 / 最后报价 / 退出）暂不上屏，
 * 需要时把 ActionBar 放回 #strategyCards 上方即可，其余逻辑不变。
 *
 * 2026-11-17 重设计第一步：去掉整个外框，标题栏（「策略卡区」+ 收起按钮）一并移除，
 * 面板不再有自己的底色/边框/投影，剩下的内容直接落在舞台背景上。
 * 重设计还没定稿，需要恢复标题时把 PanelHeading 加回来即可（ui.js 里还有这个函数，态势面板仍在用）。
 *
 * 教练建议不再挂在这块面板里：CoachPanel 由 NegotiationApp 渲染成页面底部居中的悬浮条（#coachSlot）。
 */
export function StrategyPanel({ strategies, selectedIds, used, total, canEndTurn, phase = 'ready', round = 1, uses = [], cardAvailability = null }) {
  return `<aside class="side-panel strategy-panel" id="strategyPanel" aria-label="策略卡区" tabindex="-1">
    <div class="strategy-cards" id="strategyCards">${StrategyCards({ strategies, selectedIds, round, uses, cardAvailability })}</div>
    <div class="hand-footer" id="handFooter">${HandFooterContent({ used, total, canEndTurn, phase, draftCount: selectedIds.length })}</div>
  </aside><button class="reopen-rail reopen-left" data-action="reopen-strategy" aria-label="展开策略卡区" aria-expanded="false">${icon('chevron')}<span>策略</span></button><aside class="card-detail" id="cardDetail" aria-hidden="true"></aside>`;
}

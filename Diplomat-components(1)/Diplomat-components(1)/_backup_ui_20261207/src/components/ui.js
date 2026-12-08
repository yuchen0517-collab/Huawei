export function escapeHTML(value = '') {
  return String(value).replace(/[&<>'"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[character]);
}

export function icon(name, className = '') {
  return `<svg${className ? ` class="${escapeHTML(className)}"` : ''} aria-hidden="true"><use href="#i-${escapeHTML(name)}"/></svg>`;
}

const FLAGS = {
  cn: '<svg viewBox="0 0 60 60" aria-hidden="true" focusable="false"><rect width="60" height="60" fill="#de2910"/><g fill="#ffde00"><path d="M0-6l1.8 4.1H6L2.7 1 3.8 5 0 2.5-3.8 5-2.7 1-6-1.9h4.2z" transform="translate(15 17) scale(1.35)"/><path d="M0-6l1.8 4.1H6L2.7 1 3.8 5 0 2.5-3.8 5-2.7 1-6-1.9h4.2z" transform="translate(29 8) rotate(22) scale(.43)"/><path d="M0-6l1.8 4.1H6L2.7 1 3.8 5 0 2.5-3.8 5-2.7 1-6-1.9h4.2z" transform="translate(34 17) rotate(42) scale(.43)"/><path d="M0-6l1.8 4.1H6L2.7 1 3.8 5 0 2.5-3.8 5-2.7 1-6-1.9h4.2z" transform="translate(33 27) rotate(58) scale(.43)"/><path d="M0-6l1.8 4.1H6L2.7 1 3.8 5 0 2.5-3.8 5-2.7 1-6-1.9h4.2z" transform="translate(27 35) rotate(28) scale(.43)"/></g></svg>',
  us: '<svg viewBox="0 0 60 60" aria-hidden="true" focusable="false"><rect width="60" height="60" fill="#fff"/><path d="M0 0h60v7H0zm0 14h60v7H0zm0 14h60v7H0zm0 14h60v7H0zm0 14h60v4H0z" fill="#b22234"/><rect width="29" height="32" fill="#3c3b6e"/><g fill="#fff"><circle cx="6" cy="7" r="1.3"/><circle cx="14" cy="7" r="1.3"/><circle cx="22" cy="7" r="1.3"/><circle cx="10" cy="14" r="1.3"/><circle cx="18" cy="14" r="1.3"/><circle cx="6" cy="21" r="1.3"/><circle cx="14" cy="21" r="1.3"/><circle cx="22" cy="21" r="1.3"/><circle cx="10" cy="28" r="1.3"/><circle cx="18" cy="28" r="1.3"/></g></svg>'
};

export function flagSVG(id) {
  return FLAGS[id] || '';
}

export function Avatar({ party, mini = false }) {
  if (mini) {
    return `<span class="mini-avatar avatar-${party.id}" role="img" aria-label="${escapeHTML(party.name)}">${flagSVG(party.id)}</span>`;
  }
  return `<div class="avatar avatar-${party.id}" role="img" aria-label="${escapeHTML(party.name)}">${flagSVG(party.id)}</div>`;
}

/**
 * 侧栏标题（标题 + 可选的收起按钮）。
 * 当前没有面板在用：策略栏重设计时去掉标题，态势栏 2026-11-22 也去掉了「态势」二字，
 * 保留它是为了以后有面板需要标题行时能直接拿回来。collapseAction 传了才渲染右侧按钮。
 */
export function PanelHeading({ kicker = '', title, collapseAction = '', direction = 'back', collapseLabel = '' }) {
  const kickerMarkup = kicker ? `<span>${escapeHTML(kicker)}</span>` : '';
  const collapseMarkup = collapseAction
    ? `<button class="icon-button collapse-button" data-action="${escapeHTML(collapseAction)}" aria-label="${escapeHTML(collapseLabel)}" title="${escapeHTML(collapseLabel)}" aria-expanded="true">${icon(direction)}</button>`
    : '';
  return `<div class="panel-heading"><div>${kickerMarkup}<h2>${escapeHTML(title)}</h2></div>${collapseMarkup}</div>`;
}

export function FoldSection({ title, badge = '', open = false, content }) {
  return `<details class="fold-section"${open ? ' open' : ''}><summary>${escapeHTML(title)}${badge ? `<span>${escapeHTML(badge)}</span>` : ''}</summary>${content}</details>`;
}

/** 增减量文案：+3 / -2 / ±0。没有可比的前后两份快照时返回空串，界面不占位。 */
export function formatDelta(delta) {
  if (delta === undefined || delta === null || delta === '') return '';
  const amount = Number(delta);
  if (!Number.isFinite(amount)) return '';
  const rounded = Math.round(amount);
  if (rounded > 0) return `+${rounded}`;
  if (rounded < 0) return `-${Math.abs(rounded)}`;
  return '±0';
}

/** 增减量的语义类名：涨 up / 跌 down / 持平 flat，颜色在 11-situation.css。 */
export function deltaClass(delta) {
  const amount = Number(delta);
  if (!Number.isFinite(amount) || Math.round(amount) === 0) return 'flat';
  return Math.round(amount) > 0 ? 'up' : 'down';
}

/**
 * 单项指标：数值 + 本轮增减 + 进度轨。
 * delta 为「本轮变化量」（0 也照常显示 ±0，让玩家知道这一轮没动）；
 * previous 是上一轮位置，只在本轮真有变化时画那根虚线刻度。
 */
export function Metric({ id, label, value, delta, tone = '', previous }) {
  const change = formatDelta(delta);
  const changeClass = deltaClass(delta);
  const deltaMarkup = change
    ? `<small class="metric-delta ${changeClass}" data-metric-delta="${escapeHTML(id)}" title="本轮变化">${escapeHTML(change)}</small>`
    : '';
  const previousMarkup = change && changeClass !== 'flat' && Number.isFinite(Number(previous))
    ? `<b style="left:${Math.max(0, Math.min(100, Number(previous)))}%"></b>`
    : '';
  return `<div class="metric${tone ? ` ${tone}` : ''}"><div><span>${escapeHTML(label)}</span><strong data-metric-value="${id}">${value}${deltaMarkup}</strong></div><div class="metric-track"><i data-metric-bar="${id}" style="width:${value}%"></i>${previousMarkup}</div></div>`;
}

export function formatRound(round) {
  return String(round).padStart(2, '0');
}
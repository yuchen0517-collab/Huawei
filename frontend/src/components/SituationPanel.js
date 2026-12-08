import { Avatar, deltaClass, escapeHTML, FoldSection, formatDelta, icon, Metric } from './ui.js';
import { CoachSlot } from './CoachPanel.js';

const REL_DIMS = [
  { id: 'affinity', label: '亲和' },
  { id: 'hostility', label: '敌意' },
  { id: 'trust', label: '信任' }
];

function clamp(value) {
  return Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
}

/**
 * 关系矩阵：从双方指数推，不再写死。
 *   亲和 = 双方利益重叠程度（取我和对方 interest 的接近度）
 *   敌意 = 100 - 对方对我的信任
 *   信任 = 对方的 trust
 * 同一张表按 dim 取不同口径，行列都是「谁看谁」。
 */
function relationMatrix(me, other, dim) {
  const mine = { interest: clamp(me.interest), trust: clamp(me.trust) };
  const theirs = { interest: clamp(other.interest), trust: clamp(other.trust) };
  const affinity = (a, b) => clamp(100 - Math.abs(a.interest - b.interest));
  const hostility = (a, b) => clamp(100 - b.trust);
  const trust = (a, b) => clamp(b.trust);
  const pick = { affinity, hostility, trust }[dim] || affinity;
  return [
    [null, pick(mine, theirs)],
    [pick(theirs, mine), null]
  ];
}

function level(value) {
  if (value == null) return 'diagonal';
  if (value >= 65) return 'lv3';
  if (value >= 35) return 'lv2';
  return 'lv1';
}

export function RelationMatrix({ dim = 'affinity', me = {}, other = {}, parties = [] }) {
  const labels = parties.length === 2
    ? parties.map(party => party.name.slice(0, 1))
    : ['我', '对'];
  const data = relationMatrix(me, other, dim);
  const heads = labels.map(label => `<div class="rel-head">${label}</div>`).join('');
  const rows = data.map((row, rowIndex) => {
    const cells = row.map((value, colIndex) => value == null
      ? `<div class="rel-cell rel-diagonal" aria-label="${labels[rowIndex]}对${labels[colIndex]} 无数据">—</div>`
      : `<div class="rel-cell dim-${dim} ${level(value)}" aria-label="${labels[rowIndex]}对${labels[colIndex]} ${value}"><span class="rel-value">${value}</span><span class="rel-bar" aria-hidden="true"><i style="width:${value}%"></i></span></div>`).join('');
    return `<div class="rel-row-label">${labels[rowIndex]}</div>${cells}`;
  }).join('');
  const pills = REL_DIMS.map(item => `<button class="rel-pill${item.id === dim ? ' active' : ''}" data-action="matrix-dim" data-dim="${item.id}" aria-pressed="${item.id === dim}">${item.label}</button>`).join('');

  return `<div class="rel-matrix">
    <div class="rel-dims" role="group" aria-label="关系矩阵维度">${pills}</div>
    <div class="rel-grid"><div class="rel-corner" aria-hidden="true"></div>${heads}${rows}</div>
  </div>`;
}

/**
 * 三项指数：数值 + 本轮增减。
 * 增减量来自仓库按「上一份 /state 快照 → 这一份」做差（见 NegotiationStore.applyServerState），
 * 没有前后两份快照时（首屏、刚进本局）不显示，绝不编造「+4」。
 */
export function MetricList({ metrics = {}, deltas = {} }) {
  const definitions = [
    { id: 'interest', label: '主体利益' },
    { id: 'image', label: '国际形象', tone: 'blue' },
    { id: 'trust', label: '盟友信任', tone: 'purple' }
  ];
  return definitions.map(definition => {
    const value = metrics[definition.id];
    const delta = deltas[definition.id];
    const hasDelta = Number.isFinite(Number(delta)) && Number.isFinite(Number(value));
    // 上一轮位置 = 当前值 - 本轮变化，用来画进度轨上的虚线刻度。
    const previous = hasDelta ? clamp(Number(value) - Number(delta)) : undefined;
    return Metric({ ...definition, value, delta: hasDelta ? delta : undefined, previous });
  }).join('');
}

function trustWindow(trust) {
  return trust >= 65 ? '开放' : trust >= 35 ? '有限开放' : '收紧';
}

function trustStance(trust) {
  return trust >= 65 ? '愿意推进' : trust >= 35 ? '有限合作窗口' : '立场趋硬';
}

/** 对方态势：形象 / 信任 / 利益 / 合作窗口全部取对方指数，窗口按信任分档。 */
function OpponentSituation({ opponent = {}, deltas = {} }) {
  const trust = clamp(opponent.trust);
  const windowLabel = trustWindow(trust);
  const stance = trustStance(trust);
  // 只有拿到本轮信任增减时才谈得上「窗口变化」；档位没挪就不显示箭头。
  const trustDelta = Number(deltas.trust);
  const previousWindow = Number.isFinite(trustDelta) ? trustWindow(clamp(trust - trustDelta)) : null;
  const windowDirection = windowLabel === '收紧' ? 'down' : 'up';
  const windowShift = previousWindow && previousWindow !== windowLabel
    ? `<i class="window-shift ${windowDirection}">${windowDirection === 'up' ? '↑' : '↓'}</i>`
    : '';
  const mark = key => {
    const change = formatDelta(deltas[key]);
    return change
      ? `<b class="delta ${deltaClass(deltas[key])}" data-opponent-delta="${escapeHTML(key)}" title="本轮变化">${escapeHTML(change)}</b>`
      : '';
  };
  return `<div class="opponent-situation">
    <div class="situation-head">${Avatar({ party: { id: opponent.actor || 'us', name: opponent.name || '对方代表团' }, mini: true })}<strong>${opponent.name || '对方代表团'}</strong><em>${stance}</em></div>
    <div class="situation-grid">
      <div><span>公开形象</span><strong>${clamp(opponent.image)}${mark('image')}</strong></div>
      <div><span>对我信任</span><strong>${trust}${mark('trust')} <i>${windowLabel}</i></strong></div>
      <div><span>核心利益</span><strong>${clamp(opponent.interest)}${mark('interest')}</strong></div>
      <div><span>合作窗口</span><strong>${windowLabel}${windowShift}</strong></div>
    </div></div>`;
}

/** 外交渠道：本场景没有可用的非正式渠道就直说。 */
function ChannelPreview({ openIssues = [] }) {
  if (!openIssues.length) {
    return `<div class="channel-preview locked" aria-disabled="true">${icon('lock')}<span><strong>非正式沟通</strong><small>议题已全部达成，无需另开渠道</small></span>${icon('lock')}</div>`;
  }
  return `<div class="channel-preview locked" aria-disabled="true">${icon('lock')}<span><strong>非正式沟通</strong><small>本场景未开放该渠道</small></span>${icon('lock')}</div>`;
}

/** 谈判红线：直接显示「我方」自己的硬底线，来自 /state.scenario.redlines。
 *  红线是约束不是待办清单，所以不带前面那个小方块。 */
function RedlineList({ redlines = [] }) {
  if (!redlines.length) {
    return `<div class="task-list redline-list"><p>本场景没有设定硬红线</p></div>`;
  }
  return `<div class="task-list redline-list">${redlines.map(item => `<p><strong>${escapeHTML(item.clause)}</strong>：${escapeHTML(item.text)}</p>`).join('')}</div>`;
}

export function SituationPanel({ metrics = {}, deltas = {}, opponent = {}, opponentDeltas = {}, dim = 'affinity', openIssues = [], redlines = [], parties = [] }) {
  const me = metrics;
  return `<aside class="side-panel situation-panel" id="situationPanel" aria-label="态势分析" tabindex="-1">
    ${CoachSlot()}
    ${FoldSection({ title: '三项指数', content: `<div class="metric-list" id="metricList">${MetricList({ metrics, deltas })}</div>` })}
    ${FoldSection({ title: '对方态势', content: OpponentSituation({ opponent, deltas: opponentDeltas }) })}
    ${FoldSection({ title: '外交渠道', content: ChannelPreview({ openIssues }) })}
    ${FoldSection({ title: '谈判红线', badge: `${redlines.length} 条`, content: RedlineList({ redlines }) })}
    ${FoldSection({ title: '关系矩阵', content: `<div id="relationMatrix">${RelationMatrix({ dim, me, other: opponent, parties })}</div>` })}
  </aside>`;
}

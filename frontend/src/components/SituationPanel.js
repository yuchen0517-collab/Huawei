import { Avatar, deltaClass, escapeHTML, FoldSection, formatDelta, icon, Metric } from './ui.js';
import { CoachSlot } from './CoachPanel.js';

function clamp(value) {
  return Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
}

const relationshipLevelLabels = { cold: '冷淡', neutral: '中性', warm: '热络' };

function relationshipLevelClass(level) {
  if (level === 'warm') return 'lv3';
  if (level === 'neutral') return 'lv2';
  return 'lv1';
}

/** 终局复盘的完整矩阵是 N×N 对象表；进行中的投影是「一行 / 一列」数字表。 */
function isCompleteMatrix(source) {
  if (!source || typeof source !== 'object') return false;
  const values = Object.values(source);
  return values.length > 0 && values.every(value => value && typeof value === 'object' && !Array.isArray(value));
}

/**
 * 成对信任矩阵（PRD §9.2 / D13 / D21）。
 *
 * 一、进行中（/state 投影）：自己那一行是「我方信任谁」、自己那一列是「谁信任我方」，
 *     这两处给精确数值与本次增减；**其他主体之间只有冷淡 / 中性 / 热络**——不出现
 *     「未观测」，也不出现精确分值或变化量。等级只读 `relationship_levels`，
 *     不从别的字段反推。
 *
 * 二、终局复盘（/debrief 的完整 N×N）：整个矩阵切换成精确数值，不再按 viewer
 *     裁剪；这时不显示增减（复盘用交易账本里的 before / after 说明变化）。
 *     传 `complete`，或直接把完整矩阵当 `relationships` 传进来，都会自动切换。
 */
export function RelationMatrix({ parties = [], relationships = null, incoming = null, levels = null, deltas = null, viewer = '', complete = null }) {
  if (!parties.length) return '<p class="rel-empty">等待服务端成对信任…</p>';
  // 完整矩阵可以显式传 `complete`，也可以由「值全是对象」的形状自动认出。
  const matrix = isCompleteMatrix(complete) ? complete : isCompleteMatrix(relationships) ? relationships : null;
  const labels = parties.map(party => {
    const label = String(party.label || party.name || party.party_id || '');
    return Array.from(label)[0] || '—';
  });
  const heads = labels.map(label => `<div class="rel-head">${escapeHTML(label)}</div>`).join('');
  const rows = parties.map((row, rowIndex) => {
    const cells = parties.map((col, colIndex) => {
      const label = `${row.label || labels[rowIndex]} 对 ${col.label || labels[colIndex]}`;
      if (rowIndex === colIndex) {
        return `<div class="rel-cell rel-diagonal" aria-label="${escapeHTML(label)} 自身">—</div>`;
      }
      const level = levels?.[row.party_id]?.[col.party_id];
      const levelLabel = relationshipLevelLabels[level] || '';
      const attrs = `data-rel-from="${escapeHTML(row.party_id)}" data-rel-to="${escapeHTML(col.party_id)}"`;
      if (matrix) {
        const value = matrix?.[row.party_id]?.[col.party_id];
        if (typeof value !== 'number' || !Number.isFinite(value)) {
          return `<div class="rel-cell dim-trust rel-complete ${relationshipLevelClass(level)}" ${attrs} aria-label="${escapeHTML(label)} 无数据">—</div>`;
        }
        return `<div class="rel-cell dim-trust rel-complete ${relationshipLevelClass(level)}" ${attrs} aria-label="${escapeHTML(label)} 成对信任 ${value}，${levelLabel || '等级未知'}"><span class="rel-value">${value}</span></div>`;
      }
      const related = row.party_id === viewer || col.party_id === viewer;
      if (!related) {
        // 其他主体之间：只有等级。没有等级数据就明说没有，不编「未观测」也不给数值。
        const text = levelLabel || '—';
        const aria = levelLabel ? `${levelLabel}` : '无等级数据';
        return `<div class="rel-cell dim-trust ${relationshipLevelClass(level)}" ${attrs} aria-label="${escapeHTML(label)} ${aria}">${text}</div>`;
      }
      const value = row.party_id === viewer ? relationships?.[col.party_id] : incoming?.[row.party_id];
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        return `<div class="rel-cell rel-related" ${attrs} aria-label="${escapeHTML(label)} 无数据">—</div>`;
      }
      const delta = row.party_id === viewer
        ? deltas?.outgoing?.[col.party_id]
        : deltas?.incoming?.[row.party_id];
      const deltaHTML = typeof delta === 'number' && delta !== 0
        ? `<span class="rel-delta ${delta > 0 ? 'is-positive' : 'is-negative'}">${delta > 0 ? `+${delta}` : delta}</span>`
        : '';
      return `<div class="rel-cell dim-trust rel-related ${relationshipLevelClass(level)}" ${attrs} aria-label="${escapeHTML(label)} 成对信任 ${value}，${levelLabel || '等级未知'}${delta ? `，本次增减 ${delta}` : ''}"><span class="rel-value">${value}</span>${deltaHTML}</div>`;
    }).join('');
    return `<div class="rel-row-label">${escapeHTML(labels[rowIndex])}</div>${cells}`;
  }).join('');

  return `<div class="rel-matrix${matrix ? ' is-complete' : ''}">
    <div class="rel-grid" style="--rel-count:${parties.length}"><div class="rel-corner">看 / 被</div>${heads}${rows}</div>
    <p class="rel-note">${matrix
    ? '终局复盘：完整精确数值矩阵（行是看方、列是被看方）。'
    : '我方一行一列显示数值及本次 +/− 增减，其他格仅显示等级。'}</p>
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

export function SituationPanel({ metrics = {}, deltas = {}, opponent = {}, opponentDeltas = {}, openIssues = [], redlines = [], parties = [], server = {} }) {
  return `<aside class="side-panel situation-panel" id="situationPanel" aria-label="态势分析" tabindex="-1">
    ${CoachSlot()}
    ${FoldSection({ title: '三项指数', content: `<div class="metric-list" id="metricList">${MetricList({ metrics, deltas })}</div>` })}
    ${FoldSection({ title: '对方态势', content: OpponentSituation({ opponent, deltas: opponentDeltas }) })}
    ${FoldSection({ title: '外交渠道', content: ChannelPreview({ openIssues }) })}
    ${FoldSection({ title: '谈判红线', badge: `${redlines.length} 条`, content: RedlineList({ redlines }) })}
    ${FoldSection({ title: '关系矩阵', content: `<div id="relationMatrix">${RelationMatrix({ parties: server.seats || [], relationships: server.relationships, incoming: server.relationships_incoming, levels: server.relationship_levels, deltas: server.relationship_deltas, viewer: server.viewer, complete: server.relationships_complete || null })}</div>` })}
  </aside>`;
}

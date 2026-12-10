import { escapeHTML, icon } from './ui.js';

// 教练建议类型：冻结单只认三值；stage / alternative 是 11/16 的旧值，留作兼容渲染。
const KIND_LABEL = {
  next_move: '下一手',
  risk: '风险',
  opportunity: '机会',
  stage: '阶段建议',
  alternative: '替代行动'
};
const KIND_CLASS = {
  next_move: 'next-move',
  risk: 'risk',
  opportunity: 'opportunity',
  stage: 'stage',
  alternative: 'alternative'
};

function evidenceList(items) {
  if (!items || !items.length) return '';
  return `<div class="coach-evidence">${items.map(item => {
    const label = String(item.label || '');
    const prefix = `R${item.round}`;
    return `<span class="coach-ev">${escapeHTML(label.startsWith(prefix) ? label : `${prefix} · ${label}`)}</span>`;
  }).join('')}</div>`;
}

/** apply_hint 是冻结单 §2 的 JSON 字符串；解析失败就原样展示，不丢信息。 */
export function parseApplyHint(raw) {
  if (raw == null || raw === '') return null;
  if (typeof raw === 'object') return raw;
  if (typeof raw !== 'string') return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch (_) {
    return null;
  }
}

function hintMarkup(item, cards) {
  const hint = parseApplyHint(item.apply_hint);
  if (!hint) {
    return item.apply_hint
      ? `<span class="coach-hint">${escapeHTML(String(item.apply_hint))}</span>`
      : '';
  }
  const cardName = hint.card_id
    ? ((cards || []).find(card => card && card.id === hint.card_id)?.name || hint.card_id)
    : (hint.action_type || '');
  const rows = [
    ['卡', cardName],
    ['条款', hint.clause || ''],
    ['从→到', hint.from === undefined || hint.to === undefined ? '' : `${hint.from} → ${hint.to}`]
  ].filter(row => row[1]);
  const cost = hint.cost && typeof hint.cost === 'object'
    ? [hint.cost.ap == null ? '' : `${hint.cost.ap} 行动点`, hint.cost.concession || ''].filter(Boolean).join(' · ')
    : '';
  const fallback = hint.fallback && typeof hint.fallback === 'object' && hint.fallback.to !== undefined
    ? `备选 ${hint.fallback.to}`
    : '';
  return `<div class="coach-hint-panel">
    ${rows.map(([label, value]) => `<span class="coach-hint-row"><b>${escapeHTML(label)}</b>${escapeHTML(String(value))}</span>`).join('')}
    ${cost ? `<span class="coach-hint-cost">${escapeHTML(cost)}</span>` : ''}
    ${fallback ? `<span class="coach-hint-fallback">${escapeHTML(fallback)}</span>` : ''}
    ${hint.expected ? `<span class="coach-hint-expected">${escapeHTML(hint.expected)}</span>` : ''}
  </div>`;
}

function itemMarkup(item, cards) {
  const kind = KIND_CLASS[item.kind] || 'stage';
  const showCost = item.ap_cost != null && !parseApplyHint(item.apply_hint);
  return `<article class="coach-item">
    <div class="coach-item-head"><em class="coach-kind ${kind}">${KIND_LABEL[kind] || KIND_LABEL.stage}</em><strong>${escapeHTML(item.title)}</strong></div>
    <p>${escapeHTML(item.text)}</p>
    ${hintMarkup(item, cards)}
    ${evidenceList(item.evidence)}
    ${showCost ? `<span class="coach-cost">预计消耗 ${escapeHTML(String(item.ap_cost))} 行动点</span>` : ''}
  </article>`;
}

/**
 * 教练建议的空槽位：占位在右侧态势栏的第一格（手风琴首格）。
 * 内容由 main.js 的 renderCoach() 在每次重画后填进来，
 * 这样态势栏整体重画（renderSituation）之后教练栏也不会丢。
 */
export function CoachSlot() {
  return '<div class="coach-slot" id="coachSlot"></div>';
}

/**
 * 教练面板：默认折叠、三态渲染、不阻塞。
 * 只读渲染，没有任何「一键应用」入口——手册要求教练不代替用户做决定；
 * 小报价单只给出卡 / 条款 / 从→到 / 代价 / 备选，定位报价板由玩家自己动手。
 */
export function CoachPanel({ coach, status = 'idle', collapsed = true, version = 1, cards = [] }) {
  const items = coach && Array.isArray(coach.items) ? coach.items : [];
  const basisVersion = coach && coach.basis_version;
  const stale = status === 'ready' && typeof basisVersion === 'number' && basisVersion < version;

  const title = status === 'pending' ? '教练建议生成中'
    : status === 'ready' ? `教练建议 · ${items.length} 条`
      : status === 'failed' ? '教练建议暂不可用'
        : '教练建议';

  const meta = status === 'pending' ? '<i class="coach-breath" aria-hidden="true"></i>异步生成'
    : status === 'ready' ? (stale ? '建议已过期' : '不阻塞下一轮')
      : status === 'failed' ? escapeHTML((coach && coach.fail_reason) || '生成失败')
        : '提交本轮后生成';

  let body = '';
  if (!collapsed) {
    if (status === 'ready') {
      body = items.length
        ? items.map(item => itemMarkup(item, cards)).join('')
        : '<p class="coach-empty">本轮暂无建议<span>模型返回空数组，不编造建议</span></p>';
    } else if (status === 'pending') {
      body = `<p class="coach-empty">正在分析本轮策略选择<span>不影响你继续选卡或提交下一轮</span></p>`;
    } else if (status === 'failed') {
      body = `<p class="coach-empty">${escapeHTML((coach && coach.fail_reason) || '生成失败')}</p>
        <button class="coach-retry" data-action="retry-coach">重试一次</button>`;
    } else {
      body = '<p class="coach-empty">本轮提交成功后异步生成<span>不占用行动点、不改变报价</span></p>';
    }
  }

  return `<section class="coach-panel" id="coachPanel" aria-label="教练建议">
    <button class="coach-head" data-action="toggle-coach" aria-expanded="${!collapsed}">
      <span class="coach-title">${escapeHTML(title)}</span>
      <span class="coach-meta${stale ? ' stale' : ''}">${meta}</span>
      ${icon('chevron', 'coach-chevron')}
    </button>
    ${collapsed ? '' : `<div class="coach-body">${body}</div>`}
  </section>`;
}

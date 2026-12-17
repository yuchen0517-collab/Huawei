/**
 * 条件交换顶部实时回显（PRD 5.3）
 * ============================================================
 * 计数口径：
 *   · 让步：我方在条款上的立场/报价相对进板基线的变化；同一条款多项变化只算 1 条。
 *   · 索取：其他席位在条款上的立场变化，按「席位 × 条款」计数。
 * 这里只做展示摘要；提交仍以最终差异和校验为准。
 */

export function optionLabel(clause, value) {
  if (value === undefined || value === null || value === '') return '未表态';
  const type = clause?.type;
  if (type === 'numeric' || typeof value === 'number') {
    const num = Number(value);
    const shown = Number.isFinite(num) ? num : value;
    return clause?.unit ? `${shown}${clause.unit}` : String(shown);
  }
  const labels = clause?.optionLabels || clause?.option_labels || {};
  return labels[value] || String(value);
}

function same(a, b) {
  return a === b || (a !== undefined && a !== null && b !== undefined && b !== null && String(a) === String(b));
}

export function buildExchangeEcho({
  clauses = [],
  seats = [],
  myActor = 'cn',
  baseline = null,
  offerDrafts = {},
  stanceDrafts = {},
  exchangeDrafts = {}
} = {}) {
  const clauseByName = {};
  clauses.forEach(clause => { clauseByName[clause.name || clause.id] = clause; });
  const baseOurs = baseline?.ours || {};
  const baseOthers = baseline?.others || {};
  const seatName = actor => seats.find(seat => seat.actor === actor)?.name || actor;

  const gives = [];
  clauses.forEach(clause => {
    const name = clause.name || clause.id;
    const before = baseOurs[name] !== undefined ? baseOurs[name] : clause.myValue;
    const hasDraft = Object.prototype.hasOwnProperty.call(offerDrafts || {}, name);
    const after = hasDraft ? offerDrafts[name] : before;
    const stance = stanceDrafts?.[name];
    const stanceChanged = stance === 'modify' && !same(before, after);
    const offerChanged = !same(before, after);
    const changed = offerChanged || stanceChanged;
    if (!changed) return;
    const from = optionLabel(clause, before);
    const to = optionLabel(clause, after);
    const items = [];
    if (offerChanged) items.push(`我方报价 ${from} → ${to}`);
    if (!items.length) items.push(`我方立场 ${stance === 'reject' ? '维持现立场' : '提出修改'}`);
    gives.push({ clause: name, from, to, items, text: `${name}：${items.join('；')}` });
  });

  const asks = [];
  Object.entries(exchangeDrafts || {}).forEach(([key, value]) => {
    const [party, clauseName] = key.split('::');
    if (!party || !clauseName || same(value, undefined)) return;
    const clause = clauseByName[clauseName];
    if (!clause) return;
    const before = baseOthers[party]?.[clauseName];
    if (same(before, value)) return;
    const entry = {
      party,
      clause: clauseName,
      from: optionLabel(clause, before),
      to: optionLabel(clause, value),
      text: `${seatName(party)} · ${clauseName}：${optionLabel(clause, before)} → ${optionLabel(clause, value)}`
    };
    asks.push(entry);
  });

  const warnings = [];
  if (!gives.length) warnings.push('还需要至少一条我方让步');
  if (!asks.length) warnings.push('还需要至少向一方提出索取');
  return { gives, asks, giveCount: gives.length, askCount: asks.length, warnings };
}

export function exchangeEchoHTML(echo, seats = []) {
  const head = `<div class="exchange-echo-head"><b>当前选择</b><span>让步 ${echo.giveCount} 条 · 索取 ${echo.askCount} 条</span></div>`;
  const list = [];
  echo.gives.forEach(item => {
    list.push(`<li><span class="exchange-echo-tag give">让步</span><b>${escapeText(item.text)}</b></li>`);
  });
  echo.asks.forEach(item => {
    list.push(`<li><span class="exchange-echo-tag ask">索取</span><b>${escapeText(item.text)}</b></li>`);
  });
  const body = list.length
    ? `<ul class="exchange-echo-list">${list.join('')}</ul>`
    : `<ul class="exchange-echo-list"><li class="exchange-echo-empty">还没有改动我方或对方条款。</li></ul>`;
  const warning = echo.warnings.length
    ? `<p class="exchange-echo-warning">${escapeText(echo.warnings.join('；'))}</p>`
    : '';
  return `${head}${body}${warning}`;
}

function escapeText(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));
}

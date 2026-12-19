import { escapeHTML } from './ui.js';
import { GlideSelect } from './GlideSelect.js';
import { CLAUSE_STATUS } from '../domain/clauses.js';

const STANCES = [
  { value: 'hold', label: '维持现立场' },
  { value: 'accept', label: '接受对方版本' },
  { value: 'modify', label: '提出修改' },
  { value: 'reject', label: '拒绝该条' }
];

function isNumeric(clause) {
  return clause.type === 'numeric';
}

function optionLabel(clause, value) {
  if (value === undefined || value === null || value === '') return '未表态';
  if (isNumeric(clause)) {
    const unit = clause.unit ? escapeHTML(clause.unit) : '';
    return `${value}${unit}`;
  }
  const labels = clause.optionLabels || clause.option_labels || {};
  return escapeHTML(labels[value] || value);
}

function valueHTML(clause, value) {
  if (value === undefined || value === null || value === '') {
    return '<span class="cb-val none">未表态</span>';
  }
  return `<span class="cb-val">${optionLabel(clause, value)}</span>`;
}

function statusHTML(clause) {
  const key = clause.flowStatus || clause.status;
  return `<span class="quote-status ${escapeHTML(key)}">${escapeHTML(CLAUSE_STATUS[key] || key || '')}</span>`;
}

function rowEditable(clause, mode) {
  if (mode === 'view') return false;
  if (clause.flowStatus) return clause.flowStatus === 'pending' || clause.flowStatus === 'negotiating';
  return clause.status !== 'decided' && clause.status !== 'rejected';
}

function ourOfferControl(clause, offers, editable) {
  const draft = (offers || {})[clause.id];
  const current = draft === undefined || draft === null ? clause.myValue : draft;
  const id = escapeHTML(clause.id);
  const disabled = editable ? '' : ' disabled';
  if (isNumeric(clause)) {
    const range = clause.range || {};
    const value = current === undefined || current === null ? '' : current;
    return `<label class="cb-offer">
      <span class="cb-offer-label">我方报价</span>
      <input class="cb-input" type="number" inputmode="numeric" data-clause="${id}" data-kind="numeric" data-role="offer"
        min="${range.min ?? 0}" max="${range.max ?? 100}" step="${range.step || 1}"
        value="${escapeHTML(String(value))}" aria-label="${id}我方报价"${disabled} />
      <span class="cb-unit">${escapeHTML(clause.unit || '')}</span>
    </label>`;
  }
  const choices = (clause.options || []).map(option => ({
    value: option,
    label: (clause.optionLabels || {})[option] || option
  }));
  if (current === undefined || current === null) choices.unshift({ value: '', label: '未表态' });
  return `<label class="cb-offer">
    <span class="cb-offer-label">我方报价</span>
    ${GlideSelect({
      value: current === undefined || current === null ? '' : current,
      options: choices,
      label: `${clause.name}我方报价`,
      clauseId: clause.id,
      changed: draft !== undefined && draft !== null,
      role: 'offer',
      disabled: !editable
    })}
  </label>`;
}

function askControl(clause, seat, editable, exchangeDrafts) {
  if (!editable) {
    const their = clause.theirValue && typeof clause.theirValue === 'object'
      ? (clause.theirValue.option ?? clause.theirValue.num)
      : undefined;
    const value = clause.positions?.[seat.actor] ?? (seat.actor === 'us' ? their : undefined);
    return `<div class="cb-opponent mq-cell" data-party="${escapeHTML(seat.actor)}">${valueHTML(clause, value)}</div>`;
  }
  const key = `${seat.actor}::${clause.id}`;
  const hasDraft = Object.prototype.hasOwnProperty.call(exchangeDrafts || {}, key);
  const current = hasDraft ? exchangeDrafts[key] : clause.positions?.[seat.actor];
  const id = escapeHTML(clause.id);
  if (isNumeric(clause)) {
    const range = clause.range || {};
    const value = current === undefined || current === null ? '' : current;
    return `<div class="cb-opponent mq-cell" data-party="${escapeHTML(seat.actor)}">
      <input class="cb-input cb-ask-input" type="number" inputmode="numeric" data-role="ask"
        data-party="${escapeHTML(seat.actor)}" data-clause="${id}" data-kind="numeric"
        min="${range.min ?? 0}" max="${range.max ?? 100}" step="${range.step || 1}"
        value="${escapeHTML(String(value))}" placeholder="未表态"
        aria-label="${escapeHTML(seat.name)} ${id}索取值"${hasDraft ? ' data-dirty="1"' : ''} />
    </div>`;
  }
  const choices = [{ value: '', label: '未表态' }].concat((clause.options || []).map(option => ({
    value: option,
    label: (clause.optionLabels || {})[option] || option
  })));
  return `<div class="cb-opponent mq-cell" data-party="${escapeHTML(seat.actor)}">
    ${GlideSelect({
      value: current === undefined || current === null ? '' : current,
      options: choices,
      label: `${seat.name}${clause.name}索取值`,
      clauseId: clause.id,
      changed: hasDraft,
      role: 'ask',
      party: seat.actor
    })}
  </div>`;
}

export function ClauseBoard({
  clauses = [],
  drafts = {},
  offers = {},
  exchangeDrafts = {},
  draftCount = 0,
  pendingCount = 0,
  mode = 'normal',
  seats = [],
  myActor = 'cn'
}) {
  const others = (seats || []).filter(seat => seat.actor !== myActor);
  const seatList = others.length ? others : [{ actor: 'us', name: '对方' }];
  const seatCount = seatList.length;
  const rows = clauses.map((clause, index) => {
    const editable = rowEditable(clause, mode);
    const selected = drafts[clause.id] || 'hold';
    const exchange = mode === 'exchange';
    const otherCells = seatList
      .map(seat => askControl(clause, seat, exchange && editable, exchangeDrafts))
      .join('');
    return `<div class="cb-row${editable ? '' : ' cq-locked'}" style="--cb-seats:${seatCount}">
      <span class="cb-no">${String(index + 1).padStart(2, '0')}</span>
      <div class="cb-clause"><strong>${escapeHTML(clause.name)}</strong><small>第 ${clause.changedRound ?? 1} 轮更新</small>${ourOfferControl(clause, offers, editable && mode !== 'view')}</div>
      ${GlideSelect({ value: selected, options: STANCES, label: `${clause.name}我方立场`, clauseId: clause.id, changed: selected !== 'hold', role: 'stance', disabled: !editable || mode === 'view' })}
      ${otherCells}
      ${statusHTML(clause)}
    </div>`;
  }).join('');

  return `<div class="clause-board" style="--cb-seats:${seatCount}">
    <div class="cb-head"><span>条款</span><span>我方立场</span>${seatList.map(seat => `<span class="mq-seat">${escapeHTML(seat.name)}</span>`).join('')}<span>状态</span></div>
    <div class="cb-list">${rows}</div>
    <div class="cb-foot"><span class="cb-foot-stat">已改报价 ${Object.keys(offers || {}).length} 条 · 已修订 ${draftCount} 条 · 未决 ${pendingCount} 条</span></div>
  </div>`;
}

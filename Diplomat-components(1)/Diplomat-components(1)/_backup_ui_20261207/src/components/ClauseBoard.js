import { escapeHTML } from './ui.js';
import { GlideSelect } from './GlideSelect.js';
import { CLAUSE_STATUS } from '../domain/clauses.js';

const STANCES = [
  { value: 'hold', label: '维持现立场' },
  { value: 'accept', label: '接受对方版本' },
  { value: 'modify', label: '提出修改' },
  { value: 'reject', label: '拒绝该条' }
];

/**
 * 对方立场：一个格子只画一份东西。
 * 枚举条款没有 num 字段，早先直接拼 `${num}${unit}` 会印出 undefined；
 * 数值条款又和左边那句 theirStance 是同一串文字，于是出现两遍。
 * 现在按 kind 分开：枚举给选项中文，数值给「数字 + 单位」。
 */
function valueHTML(value) {
  if (!value || value.kind === 'none') return '<span class="cb-val none">未表态</span>';
  if (value.kind === 'percent') {
    return `<span class="cb-val"><i class="cb-val-bar" aria-hidden="true"><u style="width:${value.num}%"></u></i>${value.num}%</span>`;
  }
  if (value.kind === 'enum') {
    return `<span class="cb-val">${escapeHTML(value.label || value.option || '未表态')}</span>`;
  }
  const unit = value.unit ? escapeHTML(value.unit) : '';
  const num = value.num === undefined || value.num === null ? '' : value.num;
  return `<span class="cb-val">${num}${unit}</span>`;
}

/**
 * 我方报价输入：数值条款给数字框（带 range 约束），枚举条款给下拉（显示中文 label）。
 * 值存在 state.offerDrafts[clauseName] 里，提交时直接变成 offer_patch。
 */
function offerControl(clause, offers) {
  const draft = offers[clause.id];
  const id = escapeHTML(clause.id);
  if (clause.type === 'numeric') {
    const range = clause.range || {};
    const value = draft === undefined || draft === null || draft === '' ? clause.initial : draft;
    return `<label class="cb-offer">
      <span class="cb-offer-label">我方报价</span>
      <input class="cb-input" type="number" inputmode="numeric" data-clause="${id}" data-kind="numeric"
        min="${range.min ?? 0}" max="${range.max ?? 100}" step="${range.step || 1}"
        value="${escapeHTML(String(value ?? ''))}" aria-label="${id}我方报价" />
      <span class="cb-unit">${escapeHTML(clause.unit || '')}</span>
    </label>`;
  }
  const current = draft === undefined || draft === null || draft === '' ? clause.initial : draft;
  // 枚举也用 GlideSelect（和「我方立场」同一个滑动高亮弹层），不用原生 select：
  // 原生弹层是系统灰底，深色界面上几乎看不清。
  const choices = (clause.options || []).map(option => ({
    value: option,
    label: (clause.optionLabels && clause.optionLabels[option]) || option
  }));
  return `<label class="cb-offer">
    <span class="cb-offer-label">我方报价</span>
    ${GlideSelect({
      value: current,
      options: choices,
      label: `${clause.name}我方报价`,
      clauseId: clause.id,
      changed: draft !== undefined && draft !== null && draft !== '',
      role: 'offer'
    })}
  </label>`;
}

/**
 * 协议签署板：报价板弹窗内使用。只负责画，草稿、计数、提交中状态全部由 props 传入。
 */
export function ClauseBoard({ clauses = [], drafts = {}, offers = {}, draftCount = 0, pendingCount = 0 }) {
  const rows = clauses.map((clause, index) => {
    const selected = drafts[clause.id] || 'hold';
    return `<div class="cb-row">
      <span class="cb-no">${String(index + 1).padStart(2, '0')}</span>
      <div class="cb-clause"><strong>${escapeHTML(clause.name)}</strong><small>第 ${clause.changedRound} 轮更新</small>${offerControl(clause, offers)}</div>
      ${GlideSelect({ value: selected, options: STANCES, label: `${clause.name}我方立场`, clauseId: clause.id, changed: selected !== 'hold' })}
      <div class="cb-opponent">${clause.theirValue ? valueHTML(clause.theirValue) : `<span class="cb-val none">${escapeHTML(clause.theirStance || '未表态')}</span>`}</div>
      <span class="quote-status ${clause.status}">${CLAUSE_STATUS[clause.status] || clause.status}</span>
    </div>`;
  }).join('');

  return `<div class="clause-board">
    <div class="cb-head"><span>条款</span><span>我方立场</span><span>对方立场</span><span>状态</span></div>
    <div class="cb-list">${rows}</div>
    <div class="cb-foot"><span class="cb-foot-stat">已改报价 ${Object.keys(offers || {}).length} 条 · 已修订 ${draftCount} 条 · 未决 ${pendingCount} 条</span></div>
  </div>`;
}

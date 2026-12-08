import { escapeHTML } from './ui.js';

/** 数值条款写区间，枚举条款写档数：让「要谈哪几条」在开谈前就看得见。 */
function clauseValue(clause) {
  if (clause.type === 'numeric') {
    const range = clause.range || {};
    const unit = clause.unit ? ` ${clause.unit}` : '';
    if (range.min !== undefined && range.max !== undefined) return `${range.min} – ${range.max}${unit}`;
    return clause.unit || '数值';
  }
  const options = clause.options || [];
  if (!options.length) return '可选';
  return `${options.length} 个选项`;
}

function PartyList({ parties = [] }) {
  if (!parties.length) return '<p class="briefing-empty">本局没有可展示的各方立场。</p>';
  return `<ul class="briefing-parties">${parties.map(party => `<li>
    <div><b>${escapeHTML(party.name || '')}</b><span>${escapeHTML(party.role || party.role_label || '')}</span></div>
    <p>${escapeHTML(party.public_position || '')}</p>
  </li>`).join('')}</ul>`;
}

function RedlineList({ redlines = [] }) {
  if (!redlines.length) return '<p class="briefing-empty">本局没有登记我方红线。</p>';
  return `<ul class="briefing-redlines">${redlines.map(item => `<li><span>${escapeHTML(item.clause || '')}</span>${escapeHTML(item.text || '')}</li>`).join('')}</ul>`;
}

export function BriefingContent({ background = '', parties = [], redlines = [], clauses = [], offline = false }) {
  return `<div class="briefing">
    ${offline ? '<p class="briefing-offline">当前是离线演示局：没有连后端，对手由页面内置脚本扮演。</p>' : ''}
    <section class="briefing-block">
      <h3>议题背景</h3>
      <p>${escapeHTML(background)}</p>
    </section>
    <section class="briefing-block">
      <h3>双方公开立场</h3>
      ${PartyList({ parties })}
    </section>
    <section class="briefing-block">
      <h3>我方红线</h3>
      ${RedlineList({ redlines })}
    </section>
    <section class="briefing-block">
      <h3>本轮要谈的条款</h3>
      <ol class="briefing-clauses">${clauses.map(clause => `<li><b>${escapeHTML(clause.name)}</b><span>${escapeHTML(clauseValue(clause))}</span></li>`).join('') || '<li>尚未载入条款</li>'}</ol>
    </section>
    <section class="briefing-block briefing-how">
      <h3>怎么走一回合</h3>
      <ol>
        <li><b>选卡</b>：左侧 14 张策略卡，选一张当这一手的招；冷却中 / 用完的卡会置灰。</li>
        <li><b>报价</b>：点右下金色按钮打开报价板，逐条填「我方报价」，并选维持 / 接受 / 修改 / 拒绝。</li>
        <li><b>结束本轮</b>：你一手 + 美方一手一起结算，三项指数随之变化。</li>
      </ol>
      <p class="briefing-tip">想说自己的话：在会场下方「你方发言」里直接写，提交时会原样作为你的公开发言；留空则系统按所选卡与报价自动起草。</p>
    </section>
  </div>`;
}

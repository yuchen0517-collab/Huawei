import { Avatar, escapeHTML, formatRound } from './ui.js';
import { parties } from '../domain/negotiation.js';
import { formatDiff } from '../domain/clauses.js';

/**
 * 单条发言。气泡头显示代表团名 + 轮次（`ROUND 02`）+ 可选徽标，
 * 但不再带「开场陈述 / 立场回应 / 策略出牌 / 对方回应」这类描述词；
 * `label` 只给系统提示（例如「窗口超时」）用。
 */
export function Speech({ party = 'us', round, label, text = '', html = null, badge = '', clauseDiff = null, quote = '', system = false }) {
  if (system) {
    return `<article class="speech system-speech"><div class="speech-body"><div class="speech-meta"><strong>系统提示</strong>${label ? `<span>${escapeHTML(label)}</span>` : ''}</div><p>${html ?? escapeHTML(text)}</p></div></article>`;
  }
  const delegation = parties[party];
  const self = Boolean(delegation.self);
  const roundTag = round ? `<span class="speech-round">ROUND ${formatRound(round)}</span>` : '';
  const diffText = clauseDiff ? formatDiff(clauseDiff) : '';
  const diffParts = diffText ? diffText.split(' · ') : [];
  const diffShort = diffParts.length > 3
    ? `${diffParts.slice(0, 3).join(' · ')} · +${diffParts.length - 3}`
    : diffText;
  const diffLine = diffText
    ? `<div class="clause-diff" role="note" title="${escapeHTML(diffText)}"><span>本轮条款变化</span><strong>${escapeHTML(diffShort)}</strong></div>`
    : '';
  // 对方发言很长时，报价数值散落在段落里；单列一行结构化报价并高亮，
  // 保证「对方这一手报了什么价」一眼可见。
  const quoteLine = quote
    ? `<div class="speech-quote"><span>对方报价</span><strong>${quote}</strong></div>`
    : '';
  return `<article class="speech${self ? ' self-speech' : ''}">
    ${Avatar({ party: delegation })}<div class="speech-body"><div class="speech-meta"><strong>${escapeHTML(delegation.name)}</strong>${roundTag}${badge ? `<em>${escapeHTML(badge)}</em>` : ''}</div>${quoteLine}${diffLine}<p>${html ?? escapeHTML(text)}</p></div>
  </article>`;
}

export function DialogueMessages({ speeches }) {
  return speeches.map(speech => Speech(speech)).join('');
}

export function ReportFab() {
  return `<button class="report-fab" data-action="show-report" aria-label="打开报价" title="报价">
    <span class="fab-aura" aria-hidden="true"></span>
    <span class="fab-cast" aria-hidden="true"></span>
    <span class="fab-float" aria-hidden="true">
      <span class="fab-orb">
        <span class="fab-sheen"></span>
        <span class="fab-ring"></span>
        <span class="fab-gloss"></span>
        <svg class="fab-glyph" viewBox="0 0 24 24"><path d="M16 4h2a2 2 0 0 1 2 2v2"/><path d="M21.34 15.664a1 1 0 1 0-3.004-3.004l-5.01 5.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z"/><path d="M8 22H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/></svg>
      </span>
    </span>
  </button>`;
}

export function DialogueStage({ speeches }) {
  return `<section class="main-stage" aria-label="谈判会场" tabindex="-1">
    <div class="error-slot" id="errorSlot"></div>
    <div class="dialogue-scroll" id="dialogueScroll" aria-live="polite"><div class="status-strip-slot" id="statusStrip"></div>${DialogueMessages({ speeches })}</div>
  </section>`;
}

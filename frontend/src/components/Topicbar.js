import { escapeHTML, formatRound } from './ui.js';

/**
 * 顶栏中段：轮次与议题同一行（ROUND 02 / 15 ｜ 议题名），落在顶栏正中。
 * 突发事件 / 谈判树两个入口不在这里，它们是顶栏右端独立的一组按钮。
 */
export function Topicbar({ topic, round = 1, maxRounds = 15 }) {
  return `<div class="topicbar">
    <div class="topicbar-center">
      <div class="round-status" aria-label="谈判轮次"><span>ROUND</span><strong id="roundNumber">${formatRound(round)}</strong><small id="roundTotal">/ ${maxRounds}</small></div>
      <span class="topicbar-divider" aria-hidden="true"></span>
      <strong class="topicbar-title" id="topicTitle">${escapeHTML(topic.title)}</strong>
    </div>
  </div>`;
}

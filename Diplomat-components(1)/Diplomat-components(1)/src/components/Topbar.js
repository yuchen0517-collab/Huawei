import { icon } from './ui.js';
import { Topicbar } from './Topicbar.js';

/**
 * 顶栏：一行放齐品牌、轮次 + 议题、两个入口和全局操作。
 * 轮次与议题由 Topicbar 渲染；突发事件 / 谈判树两个按钮单独成组贴在顶栏右端，
 * 不再挂在议题后面，也没有任何横条 / 底色托着它们。
 */
export function Topbar({ topic, round, maxRounds, unreadEvents = 0 }) {
  return `<header class="topbar">
    <div class="brand-zone">
      <button class="icon-button back-button" data-action="back" aria-label="返回谈判大厅" title="返回谈判大厅">${icon('back')}</button>
      <div class="brand-copy"><strong>DIPLOMAT</strong><span>外交谈判模拟器</span></div>
    </div>
    ${Topicbar({ topic, round, maxRounds })}
    <div class="header-right">
      <div class="top-actions">
        <button class="outline-button" data-action="restart">重新谈判</button>
        <button class="outline-button end-button" data-action="end-negotiation">中止谈判</button>
      </div>
      <div class="topicbar-actions">
        <button class="topic-button" data-action="show-briefing" aria-label="战前简报" title="战前简报">${icon('book')}<span class="topic-button-label">简报</span></button>
        <button class="topic-button event-button" data-action="show-event" aria-label="突发事件" title="突发事件">${icon('bolt')}<span class="topic-button-label">突发事件</span><span id="eventCount" class="event-count">${unreadEvents}</span></button>
        <button class="topic-button" data-action="show-tree" aria-label="谈判树" title="谈判树">${icon('tree')}<span class="topic-button-label">谈判树</span></button>
      </div>
    </div>
  </header>`;
}

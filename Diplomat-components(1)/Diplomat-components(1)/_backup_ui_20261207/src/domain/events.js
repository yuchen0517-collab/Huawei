/**
 * 突发事件 · 已发生事件记录
 *
 * 顶栏「突发事件」按钮不再直接弹出事件卡，而是打开本清单（见 components/content.js
 * 的 EventLogContent）。清单数据就是 state.events：每张事件卡真正发生时，把它的
 * 数据追加进来即可（NegotiationStore.recordEvent）。
 *
 * 初始记录：本场谈判开局前就已发生、且尚未读过的那一起事件（顶栏徽标 1 就是它）。
 * 事件对象字段与 cards/EventCardView.js 的入参一致；round 是发生轮次。
 */

export const INITIAL_EVENTS = [
  {
    id: 'G01',
    kind: 'diplomacy',
    round: 1,
    title: '科技巨头联合游说',
    text: '多家科技企业呼吁建立"可互认"的安全审查机制，并反对将公共算力配额设为强制义务。会场对审查条款的关注显著上升。',
    impacts: [{ keys: ['cn', 'us'], label: '中美双方', role: '当事方', count: 2, deltas: { image: 1, trust: 1 } }]
  }
];

/** 拷贝一份初始记录：reset() 时不能和上一次的状态共用同一批对象。 */
export function createInitialEvents() {
  return INITIAL_EVENTS.map(event => ({
    ...event,
    impacts: event.impacts
      ? event.impacts.map(impact => ({
        ...impact,
        keys: impact.keys ? [...impact.keys] : impact.keys,
        deltas: impact.deltas ? { ...impact.deltas } : impact.deltas
      }))
      : event.impacts
  }));
}

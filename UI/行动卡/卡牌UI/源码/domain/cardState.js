/**
 * 卡片可用性：冷却中 / 已用尽 / 可出
 * ============================================================
 * 语义与 card_registry.json 的 cooldown_semantics、以及服务端的
 * negotiation_rules.available_cards() 保持一致：
 *   在 R 回合用过之后，R+1 … R+cooldown 都不可用，最早可用 = R + cooldown + 1；
 *   uses_per_game 用满即「已用尽」。
 *
 * 可用性有两份来源，优先级从高到低：
 *   1. 服务端 /state.available_cards —— 后端按真实行动账本算的，连对手回合
 *      挤在同一轮里造成的冷却都算得准；
 *   2. 本地行动账本 state.actions —— 离线 mock / 单文件演示没有后端时用。
 *
 * HTTP 模式下 state.actions 一直是空的（/state 投影不带它），旧的实现只看
 * 本地账本，于是「冷却中 / 本局已用完」的卡在界面上始终是可选的 —— 这正是
 * 用户看到「卡上写着冷却，实际操作却没有限制」的原因。
 */

/** 把行动账本摊平成 [{ round, cardId }] */
export function cardUsesFromActions(actions = {}) {
  return Object.values(actions).flatMap(action =>
    (action.strategyIds || []).map(cardId => ({ round: action.round, cardId }))
  );
}

/** @returns {{ available:boolean, key:'ready'|'cooldown'|'used', reason:string }} */
export function cardStateOf(card, { round = 1, uses = [] } = {}) {
  const cooldown = Number(card.cooldown || 0);
  const mine = uses.filter(use => use.cardId === card.id);
  const last = mine.reduce((max, use) => Math.max(max, use.round), 0) || null;

  if (cooldown > 0 && last !== null) {
    const backAt = last + cooldown + 1;
    if (round < backAt) return { available: false, key: 'cooldown', reason: `冷却至第 ${backAt} 回合` };
  }

  const limit = card.usesPerGame;
  if (limit != null && mine.length >= Number(limit)) {
    return { available: false, key: 'used', reason: `本局限用 ${limit} 次，已用尽` };
  }

  return { available: true, key: 'ready', reason: '' };
}

/**
 * /state.available_cards → { cardId: { available, key, reason } }
 * 后端已经给出 available / reason，这里只补一个给样式用的 key。
 */
export function cardAvailabilityFromServer(server) {
  const map = {};
  (server?.available_cards || []).forEach(row => {
    if (!row || !row.id) return;
    const available = Boolean(row.available);
    let key = row.state;
    if (key !== 'cooldown' && key !== 'used') {
      if (!available) key = String(row.reason || '').includes('冷却') ? 'cooldown' : 'used';
      else key = 'ready';
    }
    if (available) key = 'ready';
    map[row.id] = { available, key, reason: row.reason || '' };
  });
  return map;
}

/** 服务端可用性优先；没有该卡的服务端记录（离线 mock）才回退本地账本。 */
export function resolveCardState(card, { round = 1, uses = [], availability = null } = {}) {
  const remote = availability && card && availability[card.id];
  if (remote) return remote;
  return cardStateOf(card, { round, uses });
}

/**
 * 策略卡池 · 直接读 Huawei/card_registry.json
 * ============================================================
 * 这份 json 是策略卡的唯一事实来源（卡名、六族、冷却、每局次数、可执行动作）。
 * 这里只做「规则 → 卡面」的翻译，不复制、不改写任何规则：
 *
 *   family        → 卡面配色与图标（01-tokens.css 里的 --fam-*）
 *   quote_board   → 标签「走报价板 / 不走报价板」
 *   cooldown      → 标签「冷却 N」
 *   uses_per_game → 标签「本局 N 次」
 *   action_types  → 悬浮提示里的「可执行：报价 / 反报价」
 *   note          → 悬浮提示里追加的备注（如果有）
 *
 * json 里没有行动点消耗，卡面统一按 1 点显示；将来 registry 加了 cost 字段就会自动用上。
 * 改 json 后：dev 端刷新即可；单文件版要重跑 `node build-single.mjs`。
 */
import registry from '../../../../Huawei/card_registry.json';
import { CARD_COPY } from './cardCopy.js';

const ACTION_LABELS = {
  offer: '报价',
  counter_offer: '反报价',
  conditional_exchange: '条件交换',
  accept: '接受',
  reject: '拒绝',
  walk_away: '退出',
  probe: '试探',
  statement: '陈述',
  final_offer: '最后报价'
};

const FAMILY_LABELS = {
  shaping: '报价塑造',
  clause_control: '条款控制',
  closing: '终局',
  info: '信息试探',
  procedure: '进程控制',
  stance: '立场表态'
};

/** 整份规则，需要校验 / 展示细则时用得到 */
export const cardRules = registry;

/** 与 strategyCatalog 同结构：id / name / family / cost / tags / hint */
export const strategyCatalog = registry.cards.map(card => {
  const quoteBoard = card.quote_board ? '走报价板' : '不走报价板';
  const tags = [quoteBoard];
  // 冷却与每局次数是两条独立限制：卡池里将来可能同时存在，两个都显示，
  // 不能再用 else if —— 那会让「本局 1 次」的卡看不到冷却，反之亦然。
  if (card.cooldown > 0) tags.push(`冷却 ${card.cooldown} 回合`);
  if (card.uses_per_game) tags.push(`本局 ${card.uses_per_game} 次`);

  const actions = (card.action_types || []).map(type => ACTION_LABELS[type] || type);
  const hint = [
    FAMILY_LABELS[card.family] || card.family,
    card.cooldown > 0 ? `冷却 ${card.cooldown} 回合` : '',
    card.uses_per_game ? `每局限 ${card.uses_per_game} 次` : '',
    actions.length ? `可执行：${actions.join(' / ')}` : '',
    card.note || ''
  ].filter(Boolean).join(' · ');

  return {
    id: card.id,
    name: card.name,
    family: card.family,
    cost: card.cost ?? 1,
    tags,
    actions,
    actionTypes: [...(card.action_types || [])],
    hint,
    // 可用性判定要用（见 cardState.js）
    cooldown: card.cooldown ?? 0,
    usesPerGame: card.uses_per_game ?? null,
    note: card.note || '',
    // 正文 / 效果先走本地文案；引擎补了字段后改成 card.desc / card.effect 即可
    desc: card.desc || CARD_COPY[card.id]?.desc || '',
    effect: card.effect || CARD_COPY[card.id]?.effect || ''
  };
});

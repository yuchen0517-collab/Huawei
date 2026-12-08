import { createInitialClauses } from './clauses.js';
import { createInitialEvents } from './events.js';

export const BASE_ACTIONS = [
  { id: 'accept', label: '接受', hint: '接受对方最新条款' },
  { id: 'reject', label: '拒绝', hint: '拒绝对方最新提案，继续谈判' },
  { id: 'hold', label: '维持现立场', hint: '不调整条款，保持当前立场' },
  { id: 'final', label: '最后报价', hint: '每场限用一次，占一轮但不消耗行动点' },
  { id: 'exit', label: '宣布退出', hint: '主动退出本场谈判' }
];

export const BASE_ACTION_LABELS = BASE_ACTIONS.reduce((labels, action) => {
  labels[action.id] = action.label;
  return labels;
}, {});

export const topic = {
  id: 'global-ai-governance',
  eyebrow: 'GLOBAL AI GOVERNANCE',
  title: '全球 AI 治理框架公约',
  mode: '双边谈判',
  maxRounds: 20
};

// 卡池来自 Huawei/card_registry.json（见 cardRegistry.js）。
// 原来的 5 张 demo 卡已下线；要回退就把这里换回内联数组。
export { strategyCatalog } from './cardRegistry.js';

export const parties = {
  us: { id: 'us', code: 'US', name: '美国代表团' },
  cn: { id: 'cn', code: 'CN', name: '中国代表团 · 我方', self: true }
};

export const initialSpeeches = [
  {
    id: 'opening-us', party: 'us', round: 1,
    html: '我们愿意讨论全球 AI 治理合作，但任何框架都必须包含<strong>可追溯的安全审查</strong>。在核心技术与数据跨境问题上，我们不会接受无条件开放。'
  },
  {
    id: 'opening-cn', party: 'cn', round: 1,
    html: '合作应建立在平等与互惠之上。我方支持合理安全关切，但审查必须<strong>范围明确、期限有限、程序透明</strong>，不能成为技术壁垒的另一种形式。'
  },
  {
    id: 'opening-latest', party: 'us', round: 1, badge: '态度松动',
    html: '程序透明可以谈。若贵方能在公共算力配额上给出更明确的安排，我们愿意重新评估<strong>逐案许可</strong>的适用范围。'
  }
];

export function createInitialNegotiation() {
  return {
    round: 1,
    maxRounds: topic.maxRounds,
    version: 1, // 内部状态序号：每次提交成功 +1，仅供过期检测与教练判定，不在界面展示
    clauses: createInitialClauses(),
    clausesVersion: 1,
    actionPoints: 5,
    selectedIds: [],
    baseAction: { kind: 'none', atRound: 0, atVersion: 0 },
    stanceDrafts: {},
    // 玩家自己写的公开发言草稿：非空时优先于模板句（见 NegotiationStore.prepareTurn）
    draftSpeech: '',
    finalOfferUsed: false,
    endReason: null,
    stagnantRounds: 0,
    responseWindow: { open: false, version: 0, openedRound: 0, deadlineRound: 0, transitionUsed: false },
    speeches: initialSpeeches.map(speech => ({ ...speech })),
    metrics: { interest: 62, image: 74, trust: 58 },
    // 三项指数 / 对方态势的本轮增减：仓库按前后快照做差写入，首屏没有可比数据就是空对象。
    metricDeltas: {},
    opponentDeltas: {},
    log: [{ round: 1, text: '双方完成开场陈述，美方释放有限合作窗口。' }],
    actions: {}, // action_id 账本：幂等去重与教练证据溯源都靠它
    // 服务端 /state.available_cards 的映射（cardId → { available, key, reason }）。
    // 离线 mock 没有这份数据，卡牌可用性回退到本地 actions 账本。
    cardAvailability: {},
    ended: false,
    roundLocked: false,
    eventRead: false,
    // 已读进度与「是否已和一次服务端状态对齐过」：刷新页面时不能把历史事件
    // 当成新事件再弹一遍（见 NegotiationStore.applyServerState）。
    eventReadCount: 0,
    eventSynced: false,
    events: createInitialEvents(), // 已发生的事件卡：突发事件清单的数据源
    phase: 'ready', // 'ready' | 'loading'
    error: null, // 最近一次失败：{ error, detail, ... }
    coach: null, // 教练建议（后端 snake_case 原样存放）
    coachStatus: 'idle', // 'idle' | 'pending' | 'ready' | 'failed'
    coachCollapsed: true, // 手册要求：默认折叠，不抢焦点
    offerDrafts: {} // 报价板手填的条款取值：clauseName -> number | optionId
  };
}

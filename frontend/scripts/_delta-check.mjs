// 冒烟测试：三项指数 / 对方态势的本轮增减
// 只跑纯函数与仓库，不碰 DOM。
// 源码里 cardRegistry 直接 import JSON（浏览器 / Vite 支持），Node 需要 import attribute，
// 所以先打包再跑：
//   node_modules/.bin/esbuild scripts/_delta-check.mjs --bundle --format=esm --platform=node --outfile=.tmp-delta-check.mjs
//   node .tmp-delta-check.mjs
import assert from 'node:assert/strict';
import { MetricList, SituationPanel } from '../src/components/SituationPanel.js';
import { formatDelta, deltaClass, Metric } from '../src/components/ui.js';
import { NegotiationStore } from '../src/stores/NegotiationStore.js';

const cases = [
  [3, '+3'], [-2, '-2'], [0, '±0'], [undefined, ''], [null, ''], ['4', '+4'], [1.6, '+2']
];
for (const [input, expected] of cases) {
  assert.equal(formatDelta(input), expected, `formatDelta(${input})`);
}
assert.equal(deltaClass(3), 'up');
assert.equal(deltaClass(-1), 'down');
assert.equal(deltaClass(0), 'flat');

// 三项指数：数值 + 增减 + 上一轮刻度
const list = MetricList({ metrics: { interest: 36, image: 62, trust: 45 }, deltas: { interest: 3, image: -2, trust: 0 } });
assert.match(list, /主体利益<\/span><strong data-metric-value="interest">36<small class="metric-delta up"[^>]*>\+3<\/small>/);
assert.match(list, /data-metric-value="image">62<small class="metric-delta down"[^>]*>-2<\/small>/);
assert.match(list, /data-metric-value="trust">45<small class="metric-delta flat"[^>]*>±0<\/small>/);
assert.match(list, /data-metric-bar="interest" style="width:36%"><\/i><b style="left:33%"><\/b>/);
assert.doesNotMatch(list, /left:NaN%|left:undefined%/);

// 没有增减数据：不显示角标，也不画刻度
const bare = MetricList({ metrics: { interest: 36, image: 62, trust: 45 } });
assert.doesNotMatch(bare, /metric-delta/);
assert.doesNotMatch(bare, /<b style=/);

// 对方态势：三项数值都带增减，窗口跨档才出箭头
const panel = SituationPanel({
  metrics: { interest: 36, image: 62, trust: 45 },
  deltas: { interest: 3, image: -2, trust: 0 },
  opponent: { name: '美方（商务部 BIS）', image: 55, trust: 46, interest: 86 },
  opponentDeltas: { image: 2, trust: -1, interest: 0 }
});
assert.match(panel, /公开形象<\/span><strong>55<b class="delta up" data-opponent-delta="image"[^>]*>\+2<\/b>/);
assert.match(panel, /对我信任<\/span><strong>46<b class="delta down" data-opponent-delta="trust"[^>]*>-1<\/b>/);
assert.match(panel, /核心利益<\/span><strong>86<b class="delta flat" data-opponent-delta="interest"[^>]*>±0<\/b>/);
assert.doesNotMatch(panel, /window-shift/);

// 信任 64 → 66：跨过 65 档，窗口旁边要出现 ↑
const shifted = SituationPanel({
  opponent: { trust: 66, image: 50, interest: 50 },
  opponentDeltas: { trust: 2, image: 0, interest: 0 }
});
assert.match(shifted, /合作窗口<\/span><strong>开放<i class="window-shift up">↑<\/i>/);

// 仓库：离线结算的增减
const store = new NegotiationStore();
store.applyTurn({
  round: 1, version: 2, strategyIds: ['bundle'], baseAction: { kind: 'none', atRound: 0, atVersion: 0 },
  revisions: [], used: 2, label: '一揽子方案', text: 't', names: ['一揽子方案']
}, { actionId: 'a1', version: 2 });
assert.deepEqual(store.state.metricDeltas, { interest: 3, image: 0, trust: 0 });
assert.equal(store.adjustMetric('trust', -3), -3);
assert.equal(store.state.metricDeltas.trust, -3);
assert.equal(store.state.metrics.trust, 55);

// 仓库：http 模式的 snapshot 差值，同版本重复投影不覆盖上一轮增减
const server = (version, indices) => ({
  session_id: 's1', round: 1, version, status: 'active', clauses: [], action_history: [],
  indices, my_offer: { offers: {} }, opponent_offer: { offers: {} }, open_issues: [],
  action_points: 5, scenario: { parties: [
    { actor: 'cn', role: '我方', name: '中方（商务部·工信部）' },
    { actor: 'us', role: '对方', name: '美方（商务部 BIS）' }
  ] }
});
const httpStore = new NegotiationStore();
httpStore.applyServerState(server(0, { cn: { interest: 36, image: 62, trust: 45 }, us: { interest: 86, image: 55, trust: 46 } }));
assert.deepEqual(httpStore.state.metricDeltas, {}, '首屏没有可比快照');
httpStore.applyServerState(server(1, { cn: { interest: 39, image: 60, trust: 45 }, us: { interest: 86, image: 55, trust: 44 } }));
assert.deepEqual(httpStore.state.metricDeltas, { interest: 3, image: -2, trust: 0 });
assert.deepEqual(httpStore.state.opponentDeltas, { interest: 0, image: 0, trust: -2 });
httpStore.applyServerState(server(1, { cn: { interest: 39, image: 60, trust: 45 }, us: { interest: 86, image: 55, trust: 44 } }));
assert.deepEqual(httpStore.state.metricDeltas, { interest: 3, image: -2, trust: 0 }, '同版本重投影不应抹平增减');

console.log('delta smoke ok');
console.log(Metric({ id: 'trust', label: '盟友信任', value: 45, delta: -3, previous: 48, tone: 'purple' }));

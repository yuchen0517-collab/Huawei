/**
 * 阶段十一 W15 · 关系矩阵三点核对（node --test，无浏览器）
 * ============================================================
 * `frontend/src/components/SituationPanel.js` 的 `RelationMatrix` 是右侧态势栏
 * 与复盘共用的矩阵组件（PRD §9.2 / §9.5 / D13）。W15 核对三点：
 *
 *   1. 其他主体之间**不出现「未观测」**（也不编「暂无等级」这种伪等级）；
 *   2. 其他主体之间**不出现精确分值 / 变化量**，只有冷淡 / 中性 / 热络；
 *   3. **终局切换为完整矩阵**：拿到完整 N×N（/debrief.relationships）时整张表
 *      显示精确数值，不再按 viewer 裁剪。
 *
 * 这里只验字符串产出，不碰 DOM、不发请求。
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { RelationMatrix } from '../src/components/SituationPanel.js';

const parties = [
  { party_id: 'cn', label: '中国' },
  { party_id: 'us', label: '美国' },
  { party_id: 'jp', label: '日本' },
  { party_id: 'kp', label: '朝鲜' }
];

const levels = {
  cn: { cn: null, us: 'warm', jp: 'neutral', kp: 'cold' },
  us: { cn: 'neutral', us: null, jp: 'cold', kp: 'warm' },
  jp: { cn: 'neutral', us: 'warm', jp: null, kp: 'cold' },
  kp: { cn: 'warm', us: 'neutral', jp: 'cold', kp: null }
};

/** 进行中的 /state：自己一行 + 自己一列是数字，其他格没有数字。 */
function liveMatrix(overrides = {}) {
  return RelationMatrix({
    parties,
    relationships: { us: 61, jp: 44, kp: 12 },
    incoming: { us: 55, jp: 47, kp: 70 },
    levels,
    deltas: { outgoing: { us: 2 }, incoming: { kp: -20 } },
    viewer: 'cn',
    ...overrides
  });
}

/** 取出某个 observer 行的格（按 data-rel-from / data-rel-to 定位，不靠顺序）。 */
function cellOf(html, from, to) {
  const start = html.indexOf(`data-rel-from="${from}" data-rel-to="${to}"`);
  if (start < 0) return null;
  const openStart = html.lastIndexOf('<div', start);
  const end = html.indexOf('</div>', start);
  const chunk = html.slice(openStart, end + 6);
  const aria = (chunk.match(/aria-label="([^"]*)"/) || [])[1] || '';
  const value = (chunk.match(/class="rel-value">([^<]*)</) || [])[1] ?? null;
  const text = chunk.replace(/<[^>]+>/g, '').trim();
  return { aria, value, text };
}

test('进行中：其他主体之间只有等级，不出现「未观测」也不出现精确值', () => {
  const html = liveMatrix();
  // 其他格：us → jp 是「冷淡」，没有任何数字。
  const other = cellOf(html, 'us', 'jp');
  assert.equal(other.text, '冷淡');
  assert.equal(/\d/.test(other.text), false);
  assert.equal(other.aria, '美国 对 日本 冷淡');
  // 自己那一行 / 那一列：精确值 + 本次增减。
  assert.equal(cellOf(html, 'cn', 'us').value, '61');
  assert.equal(cellOf(html, 'cn', 'us').aria, '中国 对 美国 成对信任 61，热络，本次增减 2');
  assert.equal(cellOf(html, 'kp', 'cn').value, '70');
  assert.equal(cellOf(html, 'kp', 'cn').aria, '朝鲜 对 中国 成对信任 70，热络，本次增减 -20');
  // 整段里没有「未观测」，也没有「暂无等级」这种伪等级。
  assert.equal(html.includes('未观测'), false);
  assert.equal(html.includes('暂无等级'), false);
  assert.match(html, /其他格仅显示等级/);
});

test('进行中：没有等级数据就写「—」，不编一个等级也不给数值', () => {
  const html = RelationMatrix({
    parties,
    relationships: { us: 61, jp: 44, kp: 12 },
    incoming: { us: 55, jp: 47, kp: 70 },
    // 只给了自己那一行一列用到的等级，其他主体之间没有数据。
    levels: { cn: { us: 'warm', jp: 'neutral', kp: 'cold' } },
    deltas: {},
    viewer: 'cn'
  });
  const other = cellOf(html, 'us', 'jp');
  assert.equal(other.text, '—');
  assert.equal(other.aria, '美国 对 日本 无等级数据');
  assert.equal(html.includes('未观测'), false);
});

test('终局：拿到完整 N×N 时整张表切换为精确数值，不再裁剪', () => {
  const complete = {
    cn: { cn: null, us: 61, jp: 44, kp: 12 },
    us: { cn: 55, us: null, jp: 33, kp: 88 },
    jp: { cn: 47, us: 66, jp: null, kp: 21 },
    kp: { cn: 70, us: 50, jp: 41, kp: null }
  };
  const html = RelationMatrix({ parties, levels, complete });
  assert.match(html, /is-complete/);
  assert.match(html, /终局复盘：完整精确数值矩阵/);
  // 原先只有等级的那一格，现在也给出精确值。
  assert.equal(cellOf(html, 'us', 'jp').value, '33');
  assert.equal(cellOf(html, 'jp', 'kp').value, '21');
  assert.equal(cellOf(html, 'kp', 'cn').value, '70');
  // 完整矩阵没有「本次增减」——变化量靠复盘账本的 before / after 说明。
  assert.equal(html.includes('rel-delta'), false);
  assert.equal(html.includes('未观测'), false);

  // 直接传完整矩阵给 `relationships` 也认得出（复盘页的入参形状）。
  const auto = RelationMatrix({ parties, levels, relationships: complete, viewer: 'cn' });
  assert.match(auto, /is-complete/);
  assert.equal(cellOf(auto, 'us', 'jp').value, '33');
});

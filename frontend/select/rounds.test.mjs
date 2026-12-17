import test from 'node:test';
import assert from 'node:assert/strict';
import { clauseTotalRounds, totalRoundsOf } from '../src/domain/rounds.js';

test('逐条款局的整局上限 = 条款数 × 每条款上限', () => {
  const server = {
    scenario: { max_rounds: 8 },
    clause: { total: 5, max_rounds_per_clause: 5 },
  };
  assert.equal(clauseTotalRounds(server), 25);
  assert.equal(totalRoundsOf(server), 25);
});

test('没有条款流程时才回落到 scenario.max_rounds', () => {
  const server = { scenario: { max_rounds: 8 } };
  assert.equal(clauseTotalRounds(server), null);
  assert.equal(totalRoundsOf(server), 8);
});

test('条款流程字段缺失 / 非法时回落到旧口径，不抛错', () => {
  assert.equal(totalRoundsOf({ clause: { total: 0, max_rounds_per_clause: 5 }, scenario: { max_rounds: 8 } }), 8);
  assert.equal(totalRoundsOf({ clause: { total: 5, max_rounds_per_clause: 0 }, scenario: { max_rounds: 8 } }), 8);
  assert.equal(totalRoundsOf({ clause: null, scenario: null }), null);
});

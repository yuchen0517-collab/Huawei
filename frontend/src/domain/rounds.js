/**
 * 整局轮次上限。
 * ============================================================
 * 逐条款模式下每条款 5 轮是**上限**（收敛 / 动议可提前冻结），整局上限是
 * 「条款数 × 每条款上限」。后端 `scenario.max_rounds` 保留的是案例包的旧原值
 * （六方 2005 为 8），不能拿它当逐条款局的分母，否则第 9 轮会被显示成「9 / 8」。
 */

/** 逐条款局的整局上限；没有条款流程时返回 null。 */
export function clauseTotalRounds(server) {
  const flow = server?.clause;
  const clauses = Number(flow?.total);
  const perClause = Number(flow?.max_rounds_per_clause);
  if (!Number.isFinite(clauses) || clauses <= 0) return null;
  if (!Number.isFinite(perClause) || perClause <= 0) return null;
  return clauses * perClause;
}

/** 界面展示的整局上限：优先逐条款口径，旧会话才回落到 scenario.max_rounds。 */
export function totalRoundsOf(server) {
  const fromClauses = clauseTotalRounds(server);
  if (fromClauses !== null) return fromClauses;
  const legacy = Number(server?.scenario?.max_rounds);
  return Number.isFinite(legacy) && legacy > 0 ? legacy : null;
}

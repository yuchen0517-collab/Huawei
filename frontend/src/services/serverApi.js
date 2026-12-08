/**
 * 谈判页 ↔ api.py 的 HTTP 适配层（行动契约 v2）
 * ============================================================
 * 只做三件事：
 *   1. 建/读会话（GET /state）
 *   2. 提交一手（POST /action），带 client_action_id + base_version
 *   3. 自动推演（POST /auto_step）与复盘（POST /debrief）
 *
 * 行动体的字段约束来自 action_schema.json：conditions / expected_effect /
 * public_message 是必填，缺一个就是 400 INVALID_ACTION；报价类行动还必须给出
 * 至少一条 offer_patch，否则会被判「空转」。
 */
import { replayActive, replayInitialState, replayAdvance, replayDebrief } from './replay.js';

export const DEFAULT_BASE = 'http://127.0.0.1:8765';

const config = { base: DEFAULT_BASE, sessionId: null };

export function configure(next = {}) {
  Object.assign(config, next);
}

export function httpMode() {
  // 回放模式下 sessionId 是占位值 'demo-replay'：httpMode() 仍要为 true，
  // 谈判页才会走「服务端局面」那套渲染，而不是本地 mock 的写死脚本。
  return Boolean(config.sessionId);
}

export function currentSessionId() {
  return config.sessionId;
}

/**
 * 回放模式下「提交一手」的假延迟：界面上的转圈、按钮折叠动画都需要一个节拍，
 * 直接同步返回会让整手一闪而过，观感像界面抽了一下。
 */
const REPLAY_LATENCY = 900;

function replayAnswer(payload) {
  return new Promise(resolve => {
    setTimeout(() => resolve({ ok: true, status: 200, data: payload }), REPLAY_LATENCY);
  });
}

async function request(path, { method = 'GET', body, timeout = 20000, idempotencyKey } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const headers = { 'Content-Type': 'application/json' };
    if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
    const res = await fetch(`${config.base}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  } catch (err) {
    const aborted = err && err.name === 'AbortError';
    return {
      ok: false,
      status: 0,
      data: {
        error: aborted ? 'TIMEOUT' : 'NETWORK_ERROR',
        detail: aborted ? '请求超时，服务端可能仍在处理。' : '连不上后端（http://127.0.0.1:8765），请确认 api.py 已启动。'
      }
    };
  } finally {
    clearTimeout(timer);
  }
}

export function getState() {
  if (replayActive()) {
    const initial = replayInitialState();
    return Promise.resolve({ ok: true, status: 200, data: initial });
  }
  return request(`/session/${config.sessionId}/state`);
}

export function postAction(body, idempotencyKey) {
  if (replayActive()) {
    // 回放：不真的提交，只把「这一手结算后」的引擎局面交回去。
    // 请求体仍然由界面正常构造，所以报价板校验、角色条款提示这些前端规则照常生效。
    return replayAnswer(replayAdvance());
  }
  return request(`/session/${config.sessionId}/action`, {
    method: 'POST',
    body,
    idempotencyKey,
    timeout: 40000
  });
}

export function autoStep() {
  if (replayActive()) return replayAnswer(replayAdvance());
  return request(`/session/${config.sessionId}/auto_step`, { method: 'POST', timeout: 90000 });
}

export function getDebrief() {
  if (replayActive()) {
    const payload = replayDebrief();
    return Promise.resolve({ ok: Boolean(payload), status: payload ? 200 : 404, data: payload || {} });
  }
  return request(`/session/${config.sessionId}/debrief`, { method: 'POST', timeout: 60000 });
}

// ---------------------------------------------------------------------------
// 行动构造
// ---------------------------------------------------------------------------

const OFFER_TYPES = new Set(['offer', 'counter_offer', 'conditional_exchange', 'final_offer']);

const BASE_TO_ACTION = {
  accept: 'accept',
  reject: 'reject',
  exit: 'walk_away',
  final: 'final_offer',
  hold: 'statement'
};

function optionOf(entry) {
  if (entry && typeof entry === 'object') return entry.option;
  return entry;
}

function numberOr(value, fallback) {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

/** 数值条款：取双方当前值的中间点，并保证至少挪动一格（否则引擎判「没有改动」）。 */
function proposeNumeric(clause, mine, theirs) {
  const low = numberOr(clause.range?.min, 0);
  const high = numberOr(clause.range?.max, 100);
  const step = numberOr(clause.range?.step, 1) || 1;
  const current = numberOr(mine, numberOr(clause.initial, low));
  const anchor = Number.isFinite(Number(theirs)) ? Number(theirs) : (low + high) / 2;
  let next = Math.round(((current + anchor) / 2) / step) * step;
  next = Math.min(high, Math.max(low, next));
  if (next === current) {
    next = Math.min(high, current + (anchor >= current ? step : -step));
    if (next === current) next = Math.max(low, current - step);
  }
  return next;
}

/** 枚举条款：先跟随对方最新选项；没有锚点时取中间档，仍相同就顺移一档。 */
function proposeEnum(clause, mine, theirs) {
  const options = clause.options || [];
  if (!options.length) return null;
  const current = typeof mine === 'string' && options.includes(mine) ? mine : options[0];
  const anchor = typeof theirs === 'string' && options.includes(theirs) ? theirs : null;
  if (anchor && anchor !== current) return anchor;
  const index = options.indexOf(current);
  return options[Math.min(options.length - 1, index + 1)] || options[0];
}

/** 报价板手填值 → offer_patch。没有手填就返回空对象（由调用方判 NEED_QUOTE）。
 *  立场为「拒绝该条」的条款直接退出本次报价。 */
export function buildOfferPatch(serverState, offerDrafts, stanceDrafts) {
  const patch = {};
  const byName = {};
  (serverState?.clauses || []).forEach(clause => { byName[clause.name] = clause; });
  Object.keys(offerDrafts || {}).forEach(name => {
    if (stanceDrafts && stanceDrafts[name] === 'reject') return;
    const raw = offerDrafts[name];
    if (raw === undefined || raw === null || raw === '') return;
    const clause = byName[name];
    const numeric = clause ? clause.type === 'numeric' : !Number.isNaN(Number(raw));
    const option = numeric ? Number(raw) : String(raw);
    if (numeric && !Number.isFinite(option)) return;
    patch[name] = { option, note: '报价板手填' };
  });
  return patch;
}

/**
 * 把界面上的「基础行动 / 选中的策略卡」翻译成一笔合法行动。
 * 卡片走 card_registry.json 的 action_types 与 payload.kind，和离线对手同一套口径。
 */
export function buildActionBody({ serverState, baseKind, cardIds, text, cardRules, offerDrafts, stanceDrafts }) {
  const registry = cardRules?.cards || [];
  const firstCard = (cardIds || []).map(id => registry.find(card => card.id === id)).find(Boolean);
  const publicMessage = (text && String(text).trim()) || '我方就当前条款提出推进意见，请贵方记录并回应。';
  const patch = buildOfferPatch(serverState, offerDrafts, stanceDrafts);

  const finish = body => ({
    conditions: [],
    expected_effect: '',
    public_message: publicMessage,
    card_id: body.card_id ?? null,
    ...body
  });

  if (!firstCard) {
    const actionType = BASE_TO_ACTION[baseKind] || 'statement';
    if (OFFER_TYPES.has(actionType)) {
      if (!Object.keys(patch).length) return { __error: 'NEED_QUOTE', action_type: actionType };
      return finish({ action_type: actionType, offer_patch: patch });
    }
    return finish({ action_type: actionType, offer_patch: {} });
  }

  const actionType = (firstCard.action_types || ['statement'])[0];
  const payloadKind = (firstCard.payload || {}).kind;
  if (OFFER_TYPES.has(actionType)) {
    // 反报价要有对方的报价可反，否则引擎判 EMPTY_TURN
    if (actionType === 'counter_offer' && !Object.keys(serverState.opponent_offer?.offers || {}).length) {
      return { __error: 'NEED_COUNTER', cardName: firstCard.name };
    }
    // 条款控制类卡牌必须写到指定角色条款（附加生效条件 / 履约节点 / 退出条款）
    const role = (firstCard.payload || {}).clause_role;
    const roleClause = role ? (serverState.scenario?.clause_roles || {})[role] : null;
    if (roleClause && !patch[roleClause]) {
      return { __error: 'NEED_CLAUSE', clause: roleClause, cardName: firstCard.name };
    }
    // 报价类卡必须带条款改动：后端判 EMPTY_TURN，不再替玩家编一个中点报价
    if (!Object.keys(patch).length) return { __error: 'NEED_QUOTE', action_type: actionType };
    // card_id 必须一起提交：冷却 / 本局次数 / 角色条款都在服务端按 card_id
    // 查注册表。漏掉它，报价卡的冷却与「本局 1 次」永远不会生效。
    return finish({ action_type: actionType, offer_patch: patch, card_id: firstCard.id });
  }
  let cardPayload = null;
  if (payloadKind === 'probe') cardPayload = { target: serverState.scenario?.opponent_party || 'P2' };
  else if (payloadKind === 'procedure') cardPayload = { option: `${firstCard.name}：${publicMessage}` };
  else cardPayload = { text: publicMessage };
  return finish({
    action_type: actionType,
    offer_patch: {},
    card_id: firstCard.id,
    card_payload: cardPayload
  });
}

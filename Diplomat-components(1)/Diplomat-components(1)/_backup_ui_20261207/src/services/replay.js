/**
 * 自动演示 · 回放器
 * ============================================================
 * 数据来自 `src/demo/replay.js`（由 `scripts/_capture-demo.mjs` 用离线规则引擎
 * 真实跑一局录下来的）。这里只做三件事：
 *
 *   1. 记住播到第几手；
 *   2. 按顺序把每一手的 `/state` 交出去（serverApi 在回放模式下用它顶替 fetch）；
 *   3. 复盘直接给录制时那份 `/debrief`。
 *
 * 为什么不是「前端重算一遍规则」：规则引擎是 Python 的独立子系统，前端再实现一套
 * 必然和引擎口径漂移。回放共用引擎的真实输出，评审看到的报价、指数、事件卡、
 * 复盘四维分都是引擎算的，只是不再实时计算——所以零安装、零 Key、零联网也能演。
 */
import { REPLAY } from '../demo/replay.js';

const state = {
  active: false,
  /** -1 = 还没播；0 = 已播第一手 */
  index: -1,
  data: null
};

export function replayActive() {
  return state.active;
}

export function replayDataset() {
  return state.data;
}

/** 进入回放模式：从「开场局面」开始。 */
export function startReplay(dataset = REPLAY) {
  state.data = dataset;
  state.active = true;
  state.index = -1;
  return dataset;
}

export function stopReplay() {
  state.active = false;
}

/** 开场局面（第 1 手之前的 /state）。 */
export function replayInitialState() {
  return state.data ? state.data.initial : null;
}

/** 复盘数据（录制时的 /debrief 响应）。 */
export function replayDebrief() {
  return state.data ? state.data.debrief : null;
}

/** 还没播的那一手；播完返回 null。 */
export function replayNextFrame() {
  if (!state.data) return null;
  return state.data.frames[state.index + 1] || null;
}

/** 播到下一手，返回这一手结算后的局面；已经播完就停在最后一手。 */
export function replayAdvance() {
  const frame = replayNextFrame();
  if (!frame) {
    const frames = state.data?.frames || [];
    return frames.length ? frames[frames.length - 1].state : null;
  }
  state.index += 1;
  return frame.state;
}

/** 进度：已播几手 / 共几手（顶栏演示角标用）。 */
export function replayProgress() {
  const total = state.data?.frames?.length || 0;
  return { played: Math.max(0, state.index + 1), total };
}

/**
 * 语音播报（TTS）服务
 * ============================================================
 * 通道 A：浏览器原生 Web Speech API（默认，零配置、零成本、可离线）。
 * 通道 B：后端代理 AI 语音（预留；未配置时静默降级到通道 A）。
 *
 * 设计原则：
 * - 任何异常都静默降级，绝不阻断谈判主流程；
 * - 同一时刻只朗读一条发言，新播报会先停掉旧的；
 * - 长文本按句号 / 分号切段，绕开 Chrome 约 15 秒的静默截断；
 * - 音色优先使用 zh 的 Online (Natural) 自然音色（我方晓晓、对方云希），
 *   不可用时回退到本地 zh 音色并用 pitch 模拟性别差异（男 0.75 / 女 1.1）。
 */

const PREFS_KEY = 'diplomat-tts-prefs';

// 独立语音包（voice/server.py，默认 127.0.0.1:8770）。在线时优先走它的
// /health + /tts + 预录包；不可用时静默回退浏览器原生 speechSynthesis。
import { createVoicePlayer } from '../../../../voice/player.js';

const VOICE_BASE = 'http://127.0.0.1:8770';
let voicePlayer = null;
let voiceOnline = false;
const DEFAULT_PREFS = { enabled: true, rate: 1.0, volume: 0.9, voiceMap: { cn: '', us: '' } };

const state = {
  mode: 'system',
  supported: typeof window !== 'undefined'
    && 'speechSynthesis' in window
    && 'SpeechSynthesisUtterance' in window,
  prefs: { enabled: true, rate: 1.0, volume: 0.9, voiceMap: { cn: '', us: '' } },
  voices: [],
  seq: 0,
  spokenKeys: new Set(),
  demoMode: false
};

let initialized = false;
let readingHandler = null;
let voicesHandler = null;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function loadPrefs() {
  try {
    const saved = JSON.parse(localStorage.getItem(PREFS_KEY) || 'null');
    if (saved && typeof saved === 'object') {
      const map = saved.voiceMap && typeof saved.voiceMap === 'object' ? saved.voiceMap : {};
      state.prefs = {
        enabled: saved.enabled !== false,
        rate: clamp(Number(saved.rate) || DEFAULT_PREFS.rate, 0.5, 2),
        volume: clamp(Number(saved.volume) || DEFAULT_PREFS.volume, 0, 1),
        voiceMap: {
          cn: typeof map.cn === 'string' ? map.cn : '',
          us: typeof map.us === 'string' ? map.us : ''
        }
      };
    }
  } catch (_) {
    /* 隐私模式下 localStorage 不可用，退回默认偏好 */
  }
}

function savePrefs() {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(state.prefs));
  } catch (_) {}
}

export function isChineseVoice(voice) {
  return /^zh/i.test(voice?.lang || '');
}

/** 名字含 Online (Natural) / Natural 即视为在线自然音色（Edge 需联网）。 */
export function isNaturalVoiceName(name) {
  return /online\s*\(natural\)|natural/i.test(String(name || ''));
}

/** 排序：Natural 优先，其次普通 zh 音色；同级保持系统原始顺序。 */
export function sortVoiceList(list = []) {
  return list
    .map((voice, index) => ({ voice, index }))
    .sort((left, right) => {
      const naturalDiff = Number(Boolean(right.voice.natural)) - Number(Boolean(left.voice.natural));
      return naturalDiff || left.index - right.index;
    })
    .map(item => item.voice);
}

/**
 * 默认自然音色选择：我方优先晓晓、对方优先云希，否则取第 1/2 个自然音色。
 * 返回音色全名，没有自然音色返回空串。
 */
export function chooseDefaultNatural(party, list = []) {
  const naturals = sortVoiceList(list).filter(voice => voice.natural);
  if (!naturals.length) return '';
  if (party === 'cn') {
    const xiaoxiao = naturals.find(voice => /xiaoxiao/i.test(voice.name || ''));
    return (xiaoxiao || naturals[0]).name;
  }
  if (party === 'us') {
    const yunxi = naturals.find(voice => /yunxi/i.test(voice.name || ''));
    return (yunxi || naturals[1] || naturals[0]).name;
  }
  return naturals[0].name;
}

const FEMALE_RE = /(xiaoxiao|xiaoyi|huihui|yaoyao|hiumaan|hsiaochen|女|female)/i;
const MALE_RE = /(yunxi|yunyang|yunjian|kangkang|liang|男|male)/i;

function findVoice(name) {
  return state.voices.find(voice => voice.name === name) || null;
}

/** 当前全部 zh 音色（带 natural 标记），供下拉框与默认选择使用。 */
function zhVoices() {
  return state.voices
    .filter(isChineseVoice)
    .map(voice => ({ name: voice.name, lang: voice.lang, natural: isNaturalVoiceName(voice.name) }));
}

/** 本地（非自然）音色：供 pitch 模拟与 Online 停滞时的降级重读。 */
function pickLocalVoice(party) {
  const chinese = state.voices.filter(isChineseVoice);
  const locals = chinese.filter(voice => !isNaturalVoiceName(voice.name));
  const pool = locals.length ? locals : chinese;
  if (!pool.length) return null;
  const female = pool.find(voice => FEMALE_RE.test(voice.name || ''));
  const male = pool.find(voice => MALE_RE.test(voice.name || ''));
  if (party === 'cn') return female || pool[0];
  if (party === 'us') return male || pool[1] || pool[0];
  return pool[0];
}

/** 解析某阵营最终生效的音色全名（含默认自然音色与用户持久化选择）。 */
export function resolveVoiceName(party) {
  const saved = (state.prefs.voiceMap || {})[party];
  if (saved && findVoice(saved)) return saved;
  return chooseDefaultNatural(party, zhVoices());
}

function resolveVoiceInfo(party, system) {
  if (system) {
    const voice = pickLocalVoice('cn') || pickLocalVoice('us');
    return { voice, pitch: 1, natural: false, name: voice?.name || '' };
  }
  const name = resolveVoiceName(party);
  const chosen = name ? findVoice(name) : null;
  if (chosen) {
    // 明确选中（用户选择或默认自然音色）时用原声，不做 pitch 变形。
    return { voice: chosen, pitch: 1.0, natural: isNaturalVoiceName(name), name };
  }
  // 无可用自然音色：回退本地音色 + pitch 模拟性别差异。
  const voice = pickLocalVoice(party);
  return { voice, pitch: party === 'cn' ? 1.1 : 0.75, natural: false, name: voice?.name || '' };
}

function enumerateVoices() {
  if (!state.supported) return;
  try {
    const list = window.speechSynthesis.getVoices() || [];
    if (!list.length) return;
    state.voices = list;
    if (voicesHandler) voicesHandler();
  } catch (_) {}
}

/** 初始化：读取偏好、加载音色、注册异步音色回调。可重复调用。 */
export function init({ probeUrl } = {}) {
  if (!initialized) {
    initialized = true;
    loadPrefs();
    authorizeVoices();
  }
  enumerateVoices();
  // 部分浏览器把 speechSynthesis 也纳入自动播放策略，resume() 只在用户手势后生效。
  if (state.supported) {
    try { window.speechSynthesis.resume(); } catch (_) {}
  }
  // Chrome 首次 getVoices() 可能返回空数组，音色是异步加载的。
  setTimeout(enumerateVoices, 300);
  if (probeUrl) probe(probeUrl);
  // 独立语音包探测（8770），与后端 AI 模式探测（8765）互不影响。
  probeVoice();
  return state.mode;
}

function authorizeVoices() {
  if (!state.supported) return;
  try {
    window.speechSynthesis.addEventListener('voiceschanged', enumerateVoices);
  } catch (_) {
    window.speechSynthesis.onvoiceschanged = enumerateVoices;
  }
}

/** 探测后端 /tts：只有明确返回 AI 可用时才切到通道 B。 */
export async function probe(url) {
  try {
    const res = await fetch(url, { method: 'GET', headers: { Accept: 'application/json' } });
    if (!res.ok) return state.mode;
    const data = await res.json();
    state.mode = data && data.mode === 'ai' && data.available ? 'ai' : 'system';
  } catch (_) {
    /* 后端不可达时保持系统音色，不弹错、不阻断谈判 */
  }
  return state.mode;
}

/** 探测独立语音包 http://127.0.0.1:8770/health；ok=true 才启用本地播放/预录。 */
async function probeVoice() {
  try {
    const res = await fetch(`${VOICE_BASE}/health`, { method: 'GET', headers: { Accept: 'application/json' } });
    if (!res.ok) {
      voiceOnline = false;
    } else {
      const data = await res.json();
      voiceOnline = Boolean(data && data.ok);
    }
  } catch (_) {
    voiceOnline = false;
  }
  if (voiceOnline && !voicePlayer) {
    try {
      // fallbackToBrowser:false —— 服务在但单条合成失败时，交给本文件的原生 TTS 兜底，
      // 避免 player 与本模块各用一套浏览器 TTS 造成重复朗读。
      voicePlayer = createVoicePlayer({ base: VOICE_BASE, fallbackToBrowser: false });
    } catch (_) {
      voicePlayer = null;
      voiceOnline = false;
    }
  }
  // 探测是异步的：首屏渲染时还不知道服务在不在，这里通知 UI 重画语音状态标签。
  if (voicesHandler) voicesHandler();
  return voiceOnline;
}

/** 供 UI/测试查询：当前是否连上独立语音包。 */
export function isVoiceServerOnline() {
  return Boolean(voiceOnline && voicePlayer);
}

export function getMode() {
  return state.mode;
}

export function isSupported() {
  return state.supported;
}

export function getPrefs() {
  return { ...state.prefs, voiceMap: { ...(state.prefs.voiceMap || {}) } };
}

export function setPrefs(partial = {}) {
  if (Object.prototype.hasOwnProperty.call(partial, 'enabled')) {
    state.prefs.enabled = Boolean(partial.enabled);
  }
  if (partial.rate !== undefined) {
    state.prefs.rate = clamp(Number(partial.rate) || DEFAULT_PREFS.rate, 0.5, 2);
  }
  if (partial.volume !== undefined) {
    state.prefs.volume = clamp(Number(partial.volume) || 0, 0, 1);
  }
  savePrefs();
  if (!state.prefs.enabled) stop();
  return getPrefs();
}

/** 保存我方 / 对方音色选择（空串表示恢复默认）。 */
export function setVoice(party, name) {
  if (party !== 'cn' && party !== 'us') return getPrefs();
  state.prefs.voiceMap = { ...(state.prefs.voiceMap || {}), [party]: String(name || '') };
  savePrefs();
  return getPrefs();
}

/** 下拉框选项：只列 zh 音色，Natural 在前。 */
export function getVoiceOptions() {
  return sortVoiceList(zhVoices());
}

/** 控制区展示用：当前生效音色全名与是否需联网。 */
export function getVoiceInfo(party) {
  const info = resolveVoiceInfo(party, false);
  return { name: info.name || '', natural: Boolean(info.natural) };
}

/** 回放模式：自动播报关闭，仅保留手动重播（坑 4-A）。 */
export function setDemoMode(value) {
  state.demoMode = Boolean(value);
  if (state.demoMode) stop();
}

export function setReadingHandler(fn) {
  readingHandler = typeof fn === 'function' ? fn : null;
}

export function setVoicesHandler(fn) {
  voicesHandler = typeof fn === 'function' ? fn : null;
}

function notifyReading(index) {
  if (readingHandler) readingHandler(index);
}

/** 从 speech 提取纯文本：只读 text / html，不读 clauseDiff、quote 等结构化字段。 */
export function speechText(speech) {
  if (!speech) return '';
  const raw = speech.text || (speech.html
    ? String(speech.html).replace(/<[^>]+>/g, ' ')
    : '');
  return String(raw)
    .replace(/[⚡●◆■▲▼★☆→←↑↓]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** 长文本切段：优先按句号 / 分号 / 问号，单段不超过约 72 字。 */
function splitText(text, max = 72) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const sentences = clean.match(/[^。！？；;!?\n]+[。！？；;!?]?/g) || [clean];
  const chunks = [];
  let buffer = '';
  sentences.forEach(sentence => {
    if (!sentence) return;
    if (buffer && (buffer + sentence).length > max) {
      chunks.push(buffer);
      buffer = sentence;
    } else {
      buffer += sentence;
    }
  });
  if (buffer) chunks.push(buffer);
  return chunks;
}

/**
 * 朗读单段。返回 { ended }：ended=false 表示未收到 onend（疑似静默停滞/被取消）。
 * 长文本用长度估算兜底超时，避免队列永久卡住。
 */
function speakChunkNative(text, info) {
  return new Promise(resolve => {
    let settled = false;
    let timer = null;
    const finish = ended => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      resolve({ ended });
    };
    try {
      const utterance = new window.SpeechSynthesisUtterance(text);
      if (info.voice) {
        utterance.voice = info.voice;
        utterance.lang = info.voice.lang || 'zh-CN';
      } else {
        utterance.lang = 'zh-CN';
      }
      utterance.rate = state.prefs.rate;
      utterance.volume = state.prefs.volume;
      utterance.pitch = info.pitch;
      timer = setTimeout(() => finish(false), Math.max(4000, text.length * 320));
      utterance.onend = () => finish(true);
      utterance.onerror = () => finish(false);
      window.speechSynthesis.speak(utterance);
    } catch (_) {
      finish(false);
    }
  });
}

/**
 * 朗读单段（语音包优先）。在线时交给独立语音包 player（预录包 / /tts），
 * 失败或离线则静默回退浏览器原生 TTS（speakChunkNative）。
 */
async function speakChunk(text, info, ctx = {}) {
  const { party = 'us', id = null, priority = false } = ctx;
  if (voiceOnline && voicePlayer) {
    try {
      const opts = { party: party === 'system' ? 'cn' : party, priority };
      if (id && typeof id === 'string') opts.id = id;
      const ok = await voicePlayer.speak(text, opts);
      if (ok) return { ended: true };
    } catch (_) {
      /* 服务合成失败 → 静默回退原生 */
    }
  }
  return speakChunkNative(text, info);
}

async function runQueue(token, chunks, { party, system, onstart, onend, id = null, priority = false }) {
  if (onstart) onstart();
  const info = resolveVoiceInfo(party, system);
  const ctx = { party, id, priority };
  for (let index = 0; index < chunks.length; index += 1) {
    if (token !== state.seq) return;
    let result = await speakChunk(chunks[index], info, ctx);
    if (token !== state.seq) return;
    // 在线自然音色偶发静默停止：先 resume，再用本地音色把这一段重读一次。
    if (!result.ended && info.natural) {
      try { window.speechSynthesis.resume(); } catch (_) {}
      const localVoice = pickLocalVoice(party);
      const fallback = {
        voice: localVoice,
        pitch: party === 'cn' ? 1.1 : 0.75,
        natural: false,
        name: localVoice?.name || ''
      };
      if (localVoice && token === state.seq) {
        await speakChunkNative(chunks[index], fallback);
      }
    }
    // 队列停滞保护：任何时刻发现被暂停就恢复。
    try {
      if (window.speechSynthesis.paused) window.speechSynthesis.resume();
    } catch (_) {}
    if (token !== state.seq) return;
  }
  if (token === state.seq) {
    if (onend) onend();
  }
}

/**
 * 入队朗读。自动播报时受 enabled / demoMode 约束；手动重播传 force。
 * 返回是否真的开始朗读。
 */
export function speak(text, { id = null, party = 'us', system = false, force = false, priority = false, onstart, onend } = {}) {
  if (!state.supported && !(voiceOnline && voicePlayer)) return false;
  if (!force && (!state.prefs.enabled || state.demoMode)) return false;
  const chunks = splitText(text);
  if (!chunks.length) return false;
  stop();
  const token = state.seq;
  notifyReading(Number.isInteger(id) ? id : -1);
  runQueue(token, chunks, {
    party,
    system,
    id,
    priority,
    onstart,
    onend: () => {
      notifyReading(-1);
      if (onend) onend();
    }
  });
  return true;
}

export function stop() {
  state.seq += 1;
  if (voicePlayer) {
    try { voicePlayer.stop(); } catch (_) {}
  }
  if (state.supported) {
    try {
      window.speechSynthesis.cancel();
    } catch (_) {}
  }
  notifyReading(-1);
}

/** 朗读一条发言；manual 用于用户点击喇叭后的强制重播。 */
export function speakSpeech(speech, index, { manual = false, onstart, onend } = {}) {
  const text = speechText(speech);
  if (!text) return false;
  return speak(text, {
    id: index,
    party: speech.party || (speech.system ? 'system' : 'us'),
    system: Boolean(speech.system),
    force: manual,
    onstart,
    onend
  });
}

/** 手动重播：不受自动播报开关与回放模式限制。 */
export function replay(speech, index, onstart, onend) {
  return speakSpeech(speech, index, { manual: true, onstart, onend });
}

/**
 * 事件卡播报：在线时优先命中预录包（如 id='C01'，零等待），
 * 服务不在时回退普通朗读（浏览器 TTS）。cardId 可空。
 */
export function speakEventCard(text, cardId, { party = 'cn', priority = true, force = true, onstart, onend } = {}) {
  return speak(text, { id: cardId || null, party, priority, force, onstart, onend });
}

function keyOf(speech, index) {
  if (!speech) return '';
  if (speech.id) return `id:${speech.id}`;
  return `${index}|${speech.round || 1}|${speech.party || 'system'}|${speechText(speech).slice(0, 40)}`;
}

/** 首屏 / 首次拿到服务端状态时，把已有发言标记为已播，避免历史重播。 */
export function prime(speeches = []) {
  (speeches || []).forEach((speech, index) => {
    const key = keyOf(speech, index);
    if (key) state.spokenKeys.add(key);
  });
}

/** 状态整体替换后，只播报此前没出现过的发言（增量游标）。 */
export function notifyNewSpeeches(speeches = []) {
  if (!state.supported) return;
  (speeches || []).forEach((speech, index) => {
    const key = keyOf(speech, index);
    if (!key || state.spokenKeys.has(key)) return;
    state.spokenKeys.add(key);
    speakSpeech(speech, index);
  });
}
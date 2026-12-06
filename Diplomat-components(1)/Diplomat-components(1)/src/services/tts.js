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
 * - 音色按 party 固定分配：我方女声、对方男声、系统中性。
 */

const PREFS_KEY = 'diplomat-tts-prefs';
const DEFAULT_PREFS = { enabled: true, rate: 1.0, volume: 0.9 };

const state = {
  mode: 'system',
  supported: typeof window !== 'undefined'
    && 'speechSynthesis' in window
    && 'SpeechSynthesisUtterance' in window,
  prefs: { ...DEFAULT_PREFS },
  voices: [],
  voiceMap: { cn: null, us: null, system: null },
  seq: 0,
  spokenKeys: new Set(),
  demoMode: false
};

let initialized = false;
let readingHandler = null;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function loadPrefs() {
  try {
    const saved = JSON.parse(localStorage.getItem(PREFS_KEY) || 'null');
    if (saved && typeof saved === 'object') {
      state.prefs = {
        enabled: saved.enabled !== false,
        rate: clamp(Number(saved.rate) || DEFAULT_PREFS.rate, 0.5, 2),
        volume: clamp(Number(saved.volume) || DEFAULT_PREFS.volume, 0, 1)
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

function isChineseVoice(voice) {
  return /^zh/i.test(voice?.lang || '');
}

const FEMALE_RE = /(xiaoxiao|xiaoyi|huihui|yaoyao|hiumaan|hsiaochen|女|female)/i;
const MALE_RE = /(yunxi|yunyang|yunjian|kangkang|liang|男|male)/i;

function pickVoice(party) {
  const candidates = state.voices.filter(isChineseVoice);
  if (!candidates.length) return null;
  const female = candidates.find(voice => FEMALE_RE.test(voice.name || ''));
  const male = candidates.find(voice => MALE_RE.test(voice.name || ''));
  if (party === 'cn') return female || candidates[0];
  if (party === 'us') return male || candidates[1] || candidates[0];
  return candidates[0];
}

function enumerateVoices() {
  if (!state.supported) return;
  try {
    const list = window.speechSynthesis.getVoices() || [];
    if (!list.length) return;
    state.voices = list;
    state.voiceMap = {
      cn: pickVoice('cn'),
      us: pickVoice('us'),
      system: pickVoice('system')
    };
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

export function getMode() {
  return state.mode;
}

export function isSupported() {
  return state.supported;
}

export function getPrefs() {
  return { ...state.prefs };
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

/** 回放模式：自动播报关闭，仅保留手动重播（坑 4-A）。 */
export function setDemoMode(value) {
  state.demoMode = Boolean(value);
  if (state.demoMode) stop();
}

export function setReadingHandler(fn) {
  readingHandler = typeof fn === 'function' ? fn : null;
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

function speakChunk(text, party, system) {
  return new Promise(resolve => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    try {
      const Utterance = window.SpeechSynthesisUtterance;
      const utterance = new Utterance(text);
      const voice = system ? state.voiceMap.system : state.voiceMap[party];
      if (voice) {
        utterance.voice = voice;
        utterance.lang = voice.lang || 'zh-CN';
      } else {
        utterance.lang = 'zh-CN';
      }
      utterance.rate = state.prefs.rate;
      utterance.volume = state.prefs.volume;
      // 原生音色不足时用 pitch 模拟性别差异：男声 0.75、女声 1.1。
      utterance.pitch = system ? 1 : party === 'cn' ? 1.1 : 0.75;
      // Chrome 在长文本被取消时可能不触发 onend，用长度估算兜底。
      const timer = setTimeout(finish, Math.max(4000, text.length * 320));
      utterance.onend = () => {
        clearTimeout(timer);
        finish();
      };
      utterance.onerror = () => {
        clearTimeout(timer);
        finish();
      };
      window.speechSynthesis.speak(utterance);
    } catch (_) {
      finish();
    }
  });
}

async function runQueue(token, chunks, { party, system, onstart, onend }) {
  if (onstart) onstart();
  for (let index = 0; index < chunks.length; index += 1) {
    if (token !== state.seq) return;
    await speakChunk(chunks[index], party, system);
  }
  if (token === state.seq) {
    if (onend) onend();
  }
}

/**
 * 入队朗读。自动播报时受 enabled / demoMode 约束；手动重播传 force。
 * 返回是否真的开始朗读。
 */
export function speak(text, { id = null, party = 'us', system = false, force = false, onstart, onend } = {}) {
  if (!state.supported) return false;
  if (!force && (!state.prefs.enabled || state.demoMode)) return false;
  const chunks = splitText(text);
  if (!chunks.length) return false;
  stop();
  const token = state.seq;
  notifyReading(Number.isInteger(id) ? id : -1);
  runQueue(token, chunks, {
    party,
    system,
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
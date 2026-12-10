/**
 * 多边桌 · 语音播报（12/11 阶段五）
 * ============================================================
 * 接入 C 的独立语音包（voice/server.py，默认 127.0.0.1:8770），播放顺序与
 * voice/player.js 一致：**预录包 → /tts 合成 → 浏览器 speechSynthesis**。
 * 三步都失败才算静默失败；任何异常都不阻断谈判主流程。
 *
 * 为什么要单独一份而不是直接 import voice/player.js：静态服务只挂 frontend/，
 * `../../voice/player.js` 在浏览器里是 404。所以这里保留与 C 相同的接口语义
 * （speak / stop / status / health）和同一条降级链，另外加上：
 *   · 队列长度上限与「同一时刻只朗读一条」；
 *   · 切页 / 关闭页面一律 stop()（不留下继续朗读的尾巴）；
 *   · 本地包在线时用「本地语音包」，否则显示「浏览器朗读」，降级对用户可见。
 *
 * 纯函数（splitVoiceText / voicePlan / voiceModeLabel / lineForEnding …）
 * 可以在 node --test 里直接验证，不必起浏览器。
 */

export const VOICE_BASE = 'http://127.0.0.1:8770';
export const MAX_QUEUE = 12;
const CHUNK_LIMIT = 72;
const PREFS_KEY = 'mp-voice-prefs';

/** 固定台词（C 的 pack 里就是这几个 id），命中就零等待播放。 */
export const VOICE_LINES = {
  open: 'line-open',
  yourTurn: 'line-your-turn',
  event: 'line-event',
  deal: 'line-deal',
  deadlock: 'line-deadlock',
  timeout: 'line-timeout',
  vote: 'line-vote',
  sign: 'line-sign'
};

export const VOICE_LINE_TEXT = {
  'line-open': '本轮谈判开始。你可以直接发言，也可以先听对方怎么说。',
  'line-your-turn': '轮到你方发言。',
  'line-event': '突发事件。',
  'line-vote': '现在开始表决。',
  'line-sign': '协议已签署。',
  'line-deal': '双方达成协议，本场谈判结束。',
  'line-deadlock': '谈判陷入僵局，本场谈判结束。',
  'line-timeout': '回合耗尽，本场谈判结束。'
};

const ENDING_LINES = {
  FULL_AGREEMENT: VOICE_LINES.deal,
  COALITION_AGREEMENT: VOICE_LINES.deal,
  PARTIAL_AGREEMENT: VOICE_LINES.deal,
  DEADLOCK: VOICE_LINES.deadlock,
  TIMEOUT: VOICE_LINES.timeout,
  WALK_AWAY: VOICE_LINES.deadlock,
  WITHDRAWAL: VOICE_LINES.deadlock
};

/** 终局结局 → 固定台词 id；不认识就按「僵局」播。 */
export function lineForEnding(endingId) {
  if (!endingId) return null;
  return ENDING_LINES[endingId] || VOICE_LINES.deadlock;
}

/**
 * 长文本切段：按句号 / 分号 / 问号切，单段不超过 72 字。
 * Chrome 对超长 utterance 有静默截断，切段是最省事的绕法。
 */
export function splitVoiceText(text, max = CHUNK_LIMIT) {
  const clean = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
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
 * 本次朗读该走哪条通道：
 *   pack    - 独立语音包在线（预录或 /tts 合成）
 *   browser - 只剩浏览器 speechSynthesis
 *   off     - 总开关关着，或不支持任何朗读
 */
export function voicePlan({ enabled = false, packOnline = false, browserSupported = false } = {}) {
  if (!enabled) return 'off';
  if (packOnline) return 'pack';
  if (browserSupported) return 'browser';
  return 'off';
}

export function voiceModeLabel(plan) {
  if (plan === 'pack') return '本地语音包';
  if (plan === 'browser') return '浏览器朗读';
  return '未开启';
}

/** 事件卡播报 id：事件 id 命中 C 的预录 id（C01…）就带上，否则交给 /tts。 */
export function eventVoiceId(event) {
  const id = event && (event.card_id || event.id);
  if (typeof id !== 'string') return null;
  return /^(C\d{2}|G\d{2}|line-[a-z-]+)$/.test(id) ? id : null;
}

/** 事件播报文本：标题 + 正文，去掉卡片当装饰的符号。 */
export function eventSpeechText(event) {
  if (!event) return '';
  const title = String(event.title || '').trim();
  const text = String(event.text || '').trim();
  const body = [title, text].filter(Boolean).join('。');
  return body.replace(/[⚡●◆■▲▼★☆→←↑↓]/g, '').replace(/\s+/g, ' ').trim().slice(0, 220);
}

export function readPrefs(storage) {
  try {
    const saved = JSON.parse((storage && storage.getItem(PREFS_KEY)) || 'null');
    if (saved && typeof saved === 'object') return { enabled: Boolean(saved.enabled) };
  } catch (_) {}
  return { enabled: false };
}

export function savePrefs(storage, prefs) {
  try {
    storage.setItem(PREFS_KEY, JSON.stringify({ enabled: Boolean(prefs?.enabled) }));
  } catch (_) {}
}

function noop() {}

/**
 * 语音服务。所有外部依赖都可注入，方便在 node 里用假 fetch / 假 Audio 跑通
 * 「预录 → /tts → 浏览器」这条降级链。
 */
export function createVoiceService(options = {}) {
  const base = String(options.base || VOICE_BASE).replace(/\/+$/, '');
  const fetchImpl = options.fetchImpl || (typeof fetch === 'function' ? fetch : null);
  const AudioCtor = options.AudioCtor
    || (typeof Audio === 'function' ? Audio : null);
  const speech = options.speech
    || (typeof window !== 'undefined' && window.speechSynthesis ? window.speechSynthesis : null);
  const Utterance = options.Utterance
    || (typeof window !== 'undefined' && typeof SpeechSynthesisUtterance === 'function'
      ? SpeechSynthesisUtterance
      : null);
  const onChange = typeof options.onChange === 'function' ? options.onChange : noop;
  const storage = options.storage || (typeof localStorage !== 'undefined' ? localStorage : null);

  const prefs = readPrefs(storage);
  const state = {
    enabled: prefs.enabled,
    packOnline: false,
    manifest: null,
    manifestPromise: null,
    queue: [],
    current: null,
    generation: 0,
    running: false,
    spoken: ''
  };

  const browserSupported = Boolean(speech && Utterance);

  function plan() {
    return voicePlan({ enabled: state.enabled, packOnline: state.packOnline, browserSupported });
  }

  function emit(phase) {
    onChange({
      phase,
      enabled: state.enabled,
      plan: plan(),
      modeLabel: voiceModeLabel(plan()),
      queued: state.queue.length,
      busy: state.running,
      spoken: state.spoken
    });
  }

  function loadManifest() {
    if (state.manifest) return Promise.resolve(state.manifest);
    if (!fetchImpl) return Promise.resolve({ items: [] });
    if (!state.manifestPromise) {
      state.manifestPromise = fetchImpl(`${base}/manifest`)
        .then(response => (response && response.ok ? response.json() : { items: [] }))
        .then(data => {
          state.manifest = data && Array.isArray(data.items) ? data : { items: [] };
          return state.manifest;
        })
        .catch(() => {
          state.manifest = { items: [] };
          return state.manifest;
        });
    }
    return state.manifestPromise;
  }

  function findPackItem(id, text) {
    const items = state.manifest?.items || [];
    if (id) {
      const hit = items.find(item => item && item.id === id);
      if (hit) return hit;
    }
    const trimmed = String(text || '').trim();
    if (!trimmed) return null;
    return items.find(item => item && String(item.text || '').trim() === trimmed) || null;
  }

  function playUrl(url) {
    return new Promise(resolve => {
      if (!AudioCtor) {
        resolve(false);
        return;
      }
      let audio;
      try {
        audio = new AudioCtor(url);
      } catch (_) {
        resolve(false);
        return;
      }
      state.current = audio;
      const done = ok => {
        if (state.current === audio) state.current = null;
        resolve(ok);
      };
      audio.onended = () => done(true);
      audio.onerror = () => done(false);
      const started = audio.play && audio.play();
      if (started && typeof started.catch === 'function') started.catch(() => done(false));
      else if (!audio.play) done(false);
    });
  }

  function browserSpeak(text) {
    if (!browserSupported) return Promise.resolve(false);
    return new Promise(resolve => {
      try {
        speech.cancel();
        const utterance = new Utterance(String(text));
        utterance.lang = 'zh-CN';
        utterance.onend = () => resolve(true);
        utterance.onerror = () => resolve(false);
        speech.speak(utterance);
      } catch (_) {
        resolve(false);
      }
    });
  }

  async function resolveSource(text, opts) {
    await loadManifest();
    const item = findPackItem(opts.id, text);
    if (item) {
      return {
        url: `${base}/audio/${encodeURIComponent(item.file)}`,
        revoke: false
      };
    }
    if (!fetchImpl) return null;
    const response = await fetchImpl(`${base}/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, party: opts.party || 'cn', rate: opts.rate, pitch: opts.pitch })
    });
    if (!response || !response.ok) return null;
    if (typeof URL === 'undefined' || !URL.createObjectURL) return null;
    const blob = await response.blob();
    return { url: URL.createObjectURL(blob), revoke: true };
  }

  async function run(job) {
    const generation = state.generation;
    state.spoken = job.text;
    emit('playing');
    if (state.enabled) {
      try {
        const source = await resolveSource(job.text, job.opts);
        if (generation !== state.generation) {
          if (source?.revoke) URL.revokeObjectURL(source.url);
          return false;
        }
        if (source) {
          const ok = await playUrl(source.url);
          if (source.revoke) URL.revokeObjectURL(source.url);
          if (ok) return true;
        }
      } catch (_) {
        /* 语音包不可用 → 落到浏览器 TTS */
      }
      if (generation !== state.generation) return false;
    }
    return browserSpeak(job.text);
  }

  function pump() {
    if (state.running) return;
    const job = state.queue.shift();
    if (!job) {
      emit('idle');
      return;
    }
    state.running = true;
    run(job)
      .then(ok => job.resolve(ok))
      .catch(() => job.resolve(false))
      .finally(() => {
        state.running = false;
        state.current = null;
        pump();
      });
  }

  function speak(text, opts = {}) {
    const value = String(text == null ? '' : text).trim();
    if (!value) return Promise.resolve(false);
    if (plan() === 'off') return Promise.resolve(false);
    if (opts.interrupt) stop();
    const chunks = splitVoiceText(value);
    if (!chunks.length) return Promise.resolve(false);
    if (state.queue.length >= MAX_QUEUE) {
      // 队列满了先丢最旧的一条，且要把它对应的 Promise 结掉，避免调用方一直等。
      const dropped = state.queue.shift();
      if (dropped && typeof dropped.resolve === 'function') dropped.resolve(false);
    }
    const jobs = chunks.map((chunk, index) => new Promise(resolve => {
      state.queue.push({
        text: chunk,
        opts: { ...opts, id: index === 0 ? opts.id : null },
        resolve
      });
    }));
    emit('queued');
    pump();
    return Promise.all(jobs).then(results => results.some(Boolean));
  }

  function stop() {
    state.generation += 1;
    state.queue.splice(0).forEach(job => job.resolve(false));
    if (state.current) {
      try { state.current.pause(); } catch (_) {}
      state.current = null;
    }
    if (speech) {
      try { speech.cancel(); } catch (_) {}
    }
    state.running = false;
    state.spoken = '';
    emit('stopped');
  }

  function setEnabled(next) {
    state.enabled = Boolean(next);
    savePrefs(storage, { enabled: state.enabled });
    if (!state.enabled) stop();
    emit(state.enabled ? 'enabled' : 'disabled');
    return state.enabled;
  }

  function toggle() {
    return setEnabled(!state.enabled);
  }

  async function probe() {
    if (!fetchImpl) {
      state.packOnline = false;
      emit('probed');
      return false;
    }
    try {
      const response = await fetchImpl(`${base}/health`, {
        method: 'GET',
        headers: { Accept: 'application/json' }
      });
      if (!response || !response.ok) {
        state.packOnline = false;
      } else {
        const data = await response.json();
        state.packOnline = Boolean(data && data.ok);
      }
    } catch (_) {
      state.packOnline = false;
    }
    emit('probed');
    return state.packOnline;
  }

  function status() {
    return {
      enabled: state.enabled,
      plan: plan(),
      modeLabel: voiceModeLabel(plan()),
      queued: state.queue.length,
      busy: state.running,
      packOnline: state.packOnline,
      browserSupported,
      spoken: state.spoken
    };
  }

  return { speak, stop, toggle, setEnabled, probe, status, loadManifest };
}

export default createVoiceService;

/**
 * Diplomat 独立语音包 · 前端播放器（无依赖 ESM）
 * ============================================================
 * 与 UI 完全解耦：只吃文本 + 音色，不关心页面结构。
 *
 *   const voice = createVoicePlayer({ base: 'http://127.0.0.1:8770' });
 *   await voice.speak('本轮谈判开始。', { id: 'line-open', party: 'cn' });
 *   voice.stop();
 *
 * 播放顺序：预录包（pack/manifest.json 命中的 id）→ 本地合成服务 /tts
 *          → 浏览器 speechSynthesis（服务没开时的兜底）。
 */
export function createVoicePlayer(options = {}) {
  const base = String(options.base || 'http://127.0.0.1:8770').replace(/\/+$/, '');
  const fallbackToBrowser = options.fallbackToBrowser !== false;
  const maxQueue = Number(options.maxQueue) || 24;

  let manifest = null;
  let manifestPromise = null;
  let queue = [];
  let currentAudio = null;
  let currentJob = null;
  let generation = 0;
  let running = false;

  function loadManifest() {
    if (manifest) return Promise.resolve(manifest);
    if (!manifestPromise) {
      manifestPromise = fetch(`${base}/manifest`)
        .then(res => (res.ok ? res.json() : { items: [] }))
        .then(data => {
          manifest = data && Array.isArray(data.items) ? data : { items: [] };
          return manifest;
        })
        .catch(() => {
          manifest = { items: [] };
          return manifest;
        });
    }
    return manifestPromise;
  }

  function findItem(id, text) {
    if (!manifest || !manifest.items) return null;
    if (id) {
      const hit = manifest.items.find(item => item.id === id);
      if (hit) return hit;
    }
    if (text) {
      const trimmed = String(text).trim();
      return manifest.items.find(item => item.text === trimmed) || null;
    }
    return null;
  }

  async function resolveSource(text, opts) {
    await loadManifest();
    const item = findItem(opts.id, text);
    if (item) return { url: `${base}/audio/${encodeURIComponent(item.file)}`, revoke: false, seconds: item.seconds };

    const res = await fetch(`${base}/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        party: opts.party || 'cn',
        rate: opts.rate,
        pitch: opts.pitch
      })
    });
    if (!res.ok) throw new Error(`TTS ${res.status}`);
    const blob = await res.blob();
    return { url: URL.createObjectURL(blob), revoke: true, seconds: 0 };
  }

  function playUrl(url) {
    return new Promise(resolve => {
      const audio = new Audio(url);
      currentAudio = audio;
      const done = ok => {
        if (currentAudio === audio) currentAudio = null;
        resolve(ok);
      };
      audio.onended = () => done(true);
      audio.onerror = () => done(false);
      audio.play().catch(() => done(false));
    });
  }

  function browserSpeak(text) {
    if (!fallbackToBrowser || typeof window === 'undefined' || !window.speechSynthesis) {
      return Promise.resolve(false);
    }
    return new Promise(resolve => {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(String(text));
        utter.lang = 'zh-CN';
        utter.onend = () => resolve(true);
        utter.onerror = () => resolve(false);
        window.speechSynthesis.speak(utter);
      } catch (_) {
        resolve(false);
      }
    });
  }

  async function run(job) {
    const myGeneration = generation;
    currentJob = job;
    try {
      const source = await resolveSource(job.text, job.opts);
      if (myGeneration !== generation) {
        if (source.revoke) URL.revokeObjectURL(source.url);
        return false;
      }
      const ok = await playUrl(source.url);
      if (source.revoke) URL.revokeObjectURL(source.url);
      if (ok) return true;
    } catch (_) {
      /* 服务没开 / 合成失败 → 落到浏览器 TTS */
    }
    if (myGeneration !== generation) return false;
    return browserSpeak(job.text);
  }

  function pump() {
    if (running) return;
    const job = queue.shift();
    if (!job) return;
    running = true;
    run(job)
      .then(ok => job.resolve(ok))
      .finally(() => {
        running = false;
        currentJob = null;
        pump();
      });
  }

  function speak(text, opts = {}) {
    const value = String(text == null ? '' : text).trim();
    if (!value) return Promise.resolve(false);
    if (opts.interrupt) stop();
    if (queue.length >= maxQueue) queue.shift();
    const job = { text: value, opts, resolve: null };
    return new Promise(resolve => {
      job.resolve = resolve;
      if (opts.priority) queue.unshift(job);
      else queue.push(job);
      pump();
    });
  }

  function stop() {
    generation += 1;
    queue.splice(0).forEach(job => job.resolve(false));
    if (currentAudio) {
      try { currentAudio.pause(); } catch (_) {}
      currentAudio = null;
    }
    currentJob = null;
    if (fallbackToBrowser && typeof window !== 'undefined' && window.speechSynthesis) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
  }

  function status() {
    return { base, queued: queue.length, busy: running, pack: manifest ? manifest.items.length : null };
  }

  function health() {
    return fetch(`${base}/health`).then(res => (res.ok ? res.json() : null)).catch(() => null);
  }

  return {
    speak,
    stop,
    status,
    health,
    loadManifest,
    reset() { stop(); manifest = null; manifestPromise = null; }
  };
}

export default createVoicePlayer;

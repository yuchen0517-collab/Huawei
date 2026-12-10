// 语音兜底可复现检查：语音服务不可用时 speak() 仍应返回 true（走浏览器 TTS）。
// 运行： node scripts/check-tts-fallback.mjs
const spoken = [];
class Utt {
  constructor(text) {
    this.text = text;
  }
}
globalThis.window = {
  speechSynthesis: {
    speak(u) {
      spoken.push(u.text);
      setTimeout(() => {
        if (u.onend) u.onend();
      }, 0);
    },
    cancel() {},
    resume() {},
    paused: false,
    getVoices() {
      return [];
    },
    addEventListener() {},
  },
  SpeechSynthesisUtterance: Utt,
};
globalThis.SpeechSynthesisUtterance = Utt;
globalThis.localStorage = {
  getItem() {
    return null;
  },
  setItem() {},
};
// 模拟「语音服务不可用」：/health 也拿不到。
globalThis.fetch = async () => {
  throw new Error('voice server down');
};

const tts = await import('../src/services/tts.js');
tts.init({});
await new Promise(resolve => setTimeout(resolve, 80));

const ok = tts.speak('服务不可用时也应返回 true。', { party: 'cn', force: true });
await new Promise(resolve => setTimeout(resolve, 60));
const usedNative = spoken.length > 0;
const online = tts.isVoiceServerOnline();
tts.stop();

console.log('SPEAK_RETURN', ok);
console.log('USED_NATIVE', usedNative);
console.log('ONLINE', online);
if (!ok || !usedNative || online) {
  console.error('FAIL: 语音兜底不符合预期');
  process.exit(1);
}
console.log('PASS');
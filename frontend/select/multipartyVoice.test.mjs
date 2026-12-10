import test from 'node:test';
import assert from 'node:assert/strict';

import {
  MAX_QUEUE,
  VOICE_LINES,
  createVoiceService,
  eventSpeechText,
  eventVoiceId,
  lineForEnding,
  splitVoiceText,
  voiceModeLabel,
  voicePlan
} from './multipartyVoice.js';

function fakeStorage() {
  const data = new Map();
  return {
    getItem: key => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: key => data.delete(key)
  };
}

function fakeSpeech() {
  return {
    spoken: [],
    cancelCalls: 0,
    speak(utterance) {
      this.spoken.push(utterance.text);
      // 立刻结案，模拟一次成功朗读
      if (utterance.onend) utterance.onend();
    },
    cancel() {
      this.cancelCalls += 1;
    }
  };
}

class FakeUtterance {
  constructor(text) {
    this.text = text;
  }
}

/** 假 Audio：play() 立刻触发 onended（成功播放）。 */
class FakeAudio {
  constructor(url) {
    this.url = url;
    this.paused = false;
  }

  play() {
    FakeAudio.played.push(this.url);
    setTimeout(() => this.onended && this.onended(), 0);
    return Promise.resolve();
  }

  pause() {
    this.paused = true;
  }
}
FakeAudio.played = [];

function jsonResponse(payload) {
  return { ok: true, json: () => Promise.resolve(payload) };
}

test('语音：切段 —— 按句号切，单段不超过上限', () => {
  assert.deepEqual(splitVoiceText(''), []);
  assert.deepEqual(splitVoiceText('   '), []);
  assert.deepEqual(splitVoiceText('本轮谈判开始。'), ['本轮谈判开始。']);
  const long = '第一句话说明背景。'.repeat(8);
  const chunks = splitVoiceText(long, 30);
  assert.ok(chunks.length > 1);
  assert.ok(chunks.every(chunk => chunk.length <= 40));
  assert.equal(chunks.join(''), long.replace(/\s+/g, ' ').trim());
});

test('语音：通道选择 —— 开关关着就静音，语音包优先，最后才浏览器', () => {
  assert.equal(voicePlan({ enabled: false, packOnline: true, browserSupported: true }), 'off');
  assert.equal(voicePlan({ enabled: true, packOnline: true, browserSupported: true }), 'pack');
  assert.equal(voicePlan({ enabled: true, packOnline: false, browserSupported: true }), 'browser');
  assert.equal(voicePlan({ enabled: true, packOnline: false, browserSupported: false }), 'off');
  assert.equal(voiceModeLabel('pack'), '本地语音包');
  assert.equal(voiceModeLabel('browser'), '浏览器朗读');
  assert.equal(voiceModeLabel('off'), '未开启');
});

test('语音：终局与事件卡映射', () => {
  assert.equal(lineForEnding('FULL_AGREEMENT'), VOICE_LINES.deal);
  assert.equal(lineForEnding('COALITION_AGREEMENT'), VOICE_LINES.deal);
  assert.equal(lineForEnding('TIMEOUT'), VOICE_LINES.timeout);
  assert.equal(lineForEnding('DEADLOCK'), VOICE_LINES.deadlock);
  assert.equal(lineForEnding('UNKNOWN_THING'), VOICE_LINES.deadlock);
  assert.equal(lineForEnding(null), null);

  assert.equal(eventVoiceId({ id: 'C03' }), 'C03');
  assert.equal(eventVoiceId({ id: 'EV-03' }), null);
  assert.equal(eventVoiceId({ id: 'line-vote' }), 'line-vote');
  assert.equal(eventVoiceId(null), null);
  assert.equal(eventSpeechText({ title: '工作组成立', text: '各方同意成立工作组。' }), '工作组成立。各方同意成立工作组。');
  assert.equal(eventSpeechText({ title: '★ 突发事件', text: '' }), '突发事件');
});

test('语音：开关关着时不朗读，也不消耗队列', async () => {
  const speech = fakeSpeech();
  const service = createVoiceService({
    storage: fakeStorage(),
    fetchImpl: () => Promise.resolve(jsonResponse({ ok: true, items: [] })),
    speech,
    Utterance: FakeUtterance
  });
  assert.equal(service.status().enabled, false);
  assert.equal(service.status().plan, 'off');
  assert.equal(await service.speak('本轮谈判开始。'), false);
  assert.equal(speech.spoken.length, 0);
});

test('语音：语音包在线时走预录 / 合成，不走浏览器', async () => {
  FakeAudio.played = [];
  const storage = fakeStorage();
  storage.setItem('mp-voice-prefs', JSON.stringify({ enabled: true }));
  const requests = [];
  const speech = fakeSpeech();
  const service = createVoiceService({
    base: 'http://127.0.0.1:8770',
    storage,
    fetchImpl: (url, init) => {
      requests.push({ url, init });
      if (url.endsWith('/health')) return Promise.resolve(jsonResponse({ ok: true, items: [] }));
      if (url.endsWith('/manifest')) {
        return Promise.resolve(jsonResponse({
          items: [{ id: 'line-open', text: '本轮谈判开始。你可以直接发言，也可以先听对方怎么说。', file: 'line-open.wav' }]
        }));
      }
      return Promise.resolve(jsonResponse({}));
    },
    AudioCtor: FakeAudio,
    speech,
    Utterance: FakeUtterance
  });
  const online = await service.probe();
  assert.equal(online, true);
  assert.equal(service.status().plan, 'pack');

  const ok = await service.speak('本轮谈判开始。你可以直接发言，也可以先听对方怎么说。', { id: 'line-open' });
  assert.equal(ok, true);
  assert.equal(FakeAudio.played.length, 1);
  assert.match(FakeAudio.played[0], /\/audio\/line-open\.wav$/);
  assert.equal(speech.spoken.length, 0);
  assert.equal(requests.some(row => row.url.endsWith('/tts')), false);
});

test('语音：语音包在线但合成失败 → 降级浏览器朗读', async () => {
  FakeAudio.played = [];
  const storage = fakeStorage();
  storage.setItem('mp-voice-prefs', JSON.stringify({ enabled: true }));
  const speech = fakeSpeech();
  const service = createVoiceService({
    base: 'http://127.0.0.1:8770',
    storage,
    fetchImpl: url => {
      if (url.endsWith('/manifest')) return Promise.resolve(jsonResponse({ items: [] }));
      return Promise.resolve({ ok: false, json: () => Promise.resolve({}) });
    },
    AudioCtor: FakeAudio,
    speech,
    Utterance: FakeUtterance
  });
  await service.probe();
  const ok = await service.speak('这一段没有预录，合成也失败。');
  assert.equal(ok, true);
  assert.deepEqual(speech.spoken, ['这一段没有预录，合成也失败。']);
  assert.equal(FakeAudio.played.length, 0);
});

test('语音：停止清空队列并取消当前朗读', async () => {
  const storage = fakeStorage();
  storage.setItem('mp-voice-prefs', JSON.stringify({ enabled: true }));
  const speech = fakeSpeech();
  const service = createVoiceService({
    storage,
    fetchImpl: () => Promise.reject(new Error('offline')),
    AudioCtor: FakeAudio,
    speech,
    Utterance: FakeUtterance
  });
  const pending = service.speak('第一段。第二段。第三段。');
  service.stop();
  const results = await pending;
  assert.equal(results, false);
  assert.ok(speech.cancelCalls > 0);
  assert.equal(service.status().busy, false);
  assert.equal(service.status().queued, 0);
});

test('语音：总开关持久化，关掉立即停止', async () => {
  const storage = fakeStorage();
  const speech = fakeSpeech();
  const service = createVoiceService({
    storage,
    fetchImpl: () => Promise.resolve(jsonResponse({ ok: true, items: [] })),
    speech,
    Utterance: FakeUtterance
  });
  assert.equal(service.toggle(), true);
  assert.equal(service.status().plan, 'browser');
  assert.equal(JSON.parse(storage.getItem('mp-voice-prefs')).enabled, true);

  assert.equal(service.toggle(), false);
  assert.equal(service.status().plan, 'off');
  assert.equal(JSON.parse(storage.getItem('mp-voice-prefs')).enabled, false);
  assert.ok(MAX_QUEUE >= 4);
});

import { Avatar, escapeHTML, formatRound, icon } from './ui.js';
import { parties } from '../domain/negotiation.js';
import { formatDiff } from '../domain/clauses.js';

function speakerIcon() {
  return '<svg class="speech-tts-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
}

function replayButton(index) {
  return `<button class="speech-tts" type="button" data-action="replay-speech" data-speech-index="${index}" aria-label="重播本条发言" title="重播本条发言">${speakerIcon()}<span class="speech-tts-text">重播</span></button>`;
}

/**
 * 单条发言。气泡头显示代表团名 + 轮次（`ROUND 02`）+ 可选徽标，
 * 但不再带「开场陈述 / 立场回应 / 策略出牌 / 对方回应」这类描述词；
 * `label` 只给系统提示（例如「窗口超时」）用。
 */
export function Speech({ party = 'us', round, label, text = '', html = null, badge = '', clauseDiff = null, quote = '', system = false, index = -1, reading = false }) {
  const button = index >= 0 ? replayButton(index) : '';
  if (system) {
    return `<article class="speech system-speech${reading ? ' is-reading' : ''}" data-speech-index="${index}"><div class="speech-body"><div class="speech-meta"><strong>系统提示</strong><span>${escapeHTML(label || '')}</span>${button}</div><p>${escapeHTML(text)}</p></div></article>`;
  }
  const delegation = parties[party];
  const self = Boolean(delegation.self);
  const roundTag = round ? `<span class="speech-round">ROUND ${formatRound(round)}</span>` : '';
  const diffText = clauseDiff ? formatDiff(clauseDiff) : '';
  const diffParts = diffText ? diffText.split(' · ') : [];
  const diffShort = diffParts.length > 3
    ? `${diffParts.slice(0, 3).join(' · ')} · +${diffParts.length - 3}`
    : diffText;
  const diffLine = diffText
    ? `<div class="clause-diff" role="note" title="${escapeHTML(diffText)}"><span>本轮条款变化</span><strong>${escapeHTML(diffShort)}</strong></div>`
    : '';
  // 对方发言很长时，报价数值散落在段落里；单列一行结构化报价并高亮，
  // 保证「对方这一手报了什么价」一眼可见。
  const quoteLine = quote
    ? `<div class="speech-quote"><span>对方报价</span><strong>${quote}</strong></div>`
    : '';
  return `<article class="speech${self ? ' self-speech' : ''}${reading ? ' is-reading' : ''}" data-speech-index="${index}">
    ${Avatar({ party: delegation })}<div class="speech-body"><div class="speech-meta"><strong>${escapeHTML(delegation.name)}</strong>${roundTag}${badge ? `<em>${escapeHTML(badge)}</em>` : ''}${button}</div>${quoteLine}${diffLine}<p>${html ?? escapeHTML(text)}</p></div>
  </article>`;
}

export function DialogueMessages({ speeches, readingIndex = -1 }) {
  return speeches.map((speech, index) => Speech({
    ...speech,
    index,
    reading: index === readingIndex
  })).join('');
}

/** 语音控制区：自动播报、音量、语速、音色下拉、字号三档。 */
export function SpeechControls({ prefs = {}, mode = 'system', size = 'normal', supported = true, voices = [], voiceInfo = {}, voicePack = false }) {
  const enabled = prefs.enabled !== false;
  // 语音包在线时标签必须写实：很多浏览器禁用了 speechSynthesis，
  // 「系统音色」这四个字会让人误以为还在用浏览器。
  const modeLabel = voicePack ? '本地语音包' : (mode === 'ai' ? 'AI 音色' : '浏览器 TTS');
  const modeHint = voicePack
    ? '本机 8770 语音服务在线：预录包 + 本地 SAPI 合成，不依赖浏览器'
    : supported
      ? '本机语音服务（8770）未启动，当前用浏览器 TTS 兜底'
      : '本机语音服务未启动，且当前浏览器不支持 TTS';
  const voiceNoteText = voicePack
    ? ''
    : supported
      ? '语音服务未启动 · 回退浏览器 TTS'
      : '语音服务未启动 · 浏览器也不支持 TTS，播报将静音';
  const sizeButton = (value, text) => `<button type="button" data-action="set-speech-size" data-size="${value}" aria-pressed="${size === value}" aria-label="发言字号：${text}">${text}</button>`;
  const voiceOptions = party => {
    const current = (voiceInfo[party] && voiceInfo[party].name) || '';
    const rows = ['<option value="">默认（优先在线自然音色）</option>'];
    voices.forEach(voice => {
      const selected = voice.name === current ? ' selected' : '';
      const suffix = voice.natural ? '（需联网）' : '';
      rows.push(`<option value="${escapeHTML(voice.name)}"${selected}>${escapeHTML(voice.name + suffix)}</option>`);
    });
    return rows.join('');
  };
  const voiceNote = party => {
    const info = voiceInfo[party] || {};
    if (!info.name) return '自动模拟';
    return escapeHTML(info.name) + (info.natural ? ' · 需联网' : '');
  };
  return `<div class="tts-control-row">
    <button class="tts-toggle" type="button" data-action="toggle-tts" aria-pressed="${enabled}" aria-label="自动播报${enabled ? '已开启' : '已关闭'}"><span class="tts-dot" aria-hidden="true"></span>自动播报</button>
    <span class="tts-mode" title="${escapeHTML(modeHint)}">${modeLabel}</span>
    <label class="tts-slider">音量<input type="range" min="0" max="1" step="0.05" value="${prefs.volume ?? 0.9}" data-tts="volume" aria-label="播报音量"></label>
    <label class="tts-slider">语速<input type="range" min="0.5" max="2" step="0.1" value="${prefs.rate ?? 1}" data-tts="rate" aria-label="播报语速"></label>
    <span class="tts-size" role="group" aria-label="发言字号">${sizeButton('normal', '标准')}${sizeButton('large', '大')}${sizeButton('xlarge', '特大')}</span>
    ${voiceNoteText ? `<span class="tts-note" role="status">${escapeHTML(voiceNoteText)}</span>` : ''}
  </div>
  <div class="tts-voice-row">
    <label class="tts-voice">我方音色<select data-voice-party="cn" aria-label="我方音色">${voiceOptions('cn')}</select></label>
    <label class="tts-voice">对方音色<select data-voice-party="us" aria-label="对方音色">${voiceOptions('us')}</select></label>
    <span class="tts-voice-note" role="status">当前：我方 ${voiceNote('cn')}；对方 ${voiceNote('us')}</span>
  </div>`;
}

/** 场内三步引导：一进来就告诉玩家「先选卡、再报价、最后结束本轮」。 */
export function PlayGuide() {
  return `<div class="play-guide" id="playGuide" role="note">
    <span class="play-guide-mark" aria-hidden="true">?</span>
    <p><b>一回合三步</b>① 左栏选一张策略卡（鼠标停住看这张卡干什么）　② 点右下金色按钮打开报价板，逐条填「我方报价」　③ 点「结束本轮」——你一手 + 美方一手一起结算。想自己说话，就写在下面的「你方发言」里。</p>
    <button type="button" class="play-guide-close" data-action="dismiss-guide" aria-label="隐藏本引导" title="隐藏本引导">${icon('close')}</button>
  </div>`;
}

/** 我方自由发言：玩家真写的字优先，留空则由 store 用「卡名 + 报价」拼模板句。 */
export function Composer() {
  return `<div class="composer" id="composer">
    <label class="composer-label" for="speechInput">你方发言<small>写你真正想说的话；留空则按所选卡与报价自动起草</small></label>
    <textarea id="speechInput" class="composer-input" rows="2" maxlength="600" placeholder="例：贵方要求我方接受 1200 TFLOPS 门槛。我方可以谈，但前提是第三国再出口只对实体清单对象设限——请贵方先把这一条写进文本。"></textarea>
    <div class="composer-foot"><span>Ctrl + Enter 提交本轮 · 发言会记入会谈记录与复盘</span><span id="composerCount">0 / 600</span></div>
  </div>`;
}

export function DialogueStage({ speeches, readingIndex = -1, ttsPrefs = {}, ttsMode = 'system', speechSize = 'normal', ttsSupported = true, ttsVoices = [], ttsVoiceInfo = {}, ttsVoicePack = false }) {
  return `<section class="main-stage" aria-label="谈判会场" tabindex="-1">
    <div class="error-slot" id="errorSlot"></div>
    <div class="tts-controls" id="ttsControls" aria-label="语音播报控制">${SpeechControls({ prefs: ttsPrefs, mode: ttsMode, size: speechSize, supported: ttsSupported, voices: ttsVoices, voiceInfo: ttsVoiceInfo, voicePack: ttsVoicePack })}</div>
    ${PlayGuide()}
    <div class="dialogue-scroll speech-size-${escapeHTML(speechSize)}" id="dialogueScroll" aria-live="polite"><div class="status-strip-slot" id="statusStrip"></div>${DialogueMessages({ speeches, readingIndex })}</div>
    ${Composer()}
  </section>`;
}

export function ReportFab() {
  return `<button class="report-fab" data-action="show-report" aria-label="打开报价" title="报价">
    <span class="fab-aura" aria-hidden="true"></span>
    <span class="fab-cast" aria-hidden="true"></span>
    <span class="fab-float" aria-hidden="true">
      <span class="fab-orb">
        <span class="fab-sheen"></span>
        <span class="fab-ring"></span>
        <span class="fab-gloss"></span>
        <svg class="fab-glyph" viewBox="0 0 24 24"><path d="M16 4h2a2 2 0 0 1 2 2v2"/><path d="M21.34 15.664a1 1 0 1 0-3.004-3.004l-5.01 5.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z"/><path d="M8 22H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/></svg>
      </span>
    </span>
  </button>`;
}
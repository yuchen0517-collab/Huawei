/* ============================================================================
   DIPLOMAT · 谈判桌开场引导
   ----------------------------------------------------------------------------
   进入双边 / 多边谈判页时，先铺「背景卡」，关闭后接「角色卡」，再让出牌桌。

   关闭手势（两屏都认）：右上角 × ／ Esc ／ 点空白处。
   主体来源：URL ?player=  →  localStorage neg-scene.you  →  neg-pick.you

   不改两个 demo 的源码：
     · 简报原生支持 ?case=&seat=，直接用；
     · 角色卡靠 ?case= 选数据文件，席位由本脚本在 iframe 里点中对应按钮。

   URL 开关：
     ?intro=0      跳过整段引导
     ?intro=brief  只看背景卡，关掉就直接进牌桌
     ?intro=flip   直接从角色卡开始（调试用）
   ========================================================================== */
(function () {
  'use strict';

  var script = document.currentScript;
  if (!script) return;
  if (window.__diplomatIntroLoaded) return;
  window.__diplomatIntroLoaded = true;

  var UI_BASE = new URL('./', script.src);
  var params = new URLSearchParams(location.search);
  var mode = params.get('intro');
  if (mode === '0' || mode === 'off' || mode === 'skip') return;

  /* ---------- 读当前局面：主体 / 议题 ---------- */
  function readJSON(key) {
    try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (error) { return null; }
  }
  var pick = readJSON('neg-pick') || {};
  var scene = readJSON('neg-scene') || {};
  var seat = params.get('player') || scene.you || pick.you || '';
  var topic = params.get('topic') || scene.topicId || '';

  var path = location.pathname;
  try { path = decodeURIComponent(path); } catch (error) { /* keep raw */ }
  var isMulti = path.indexOf('多边谈判') > -1 || scene.version === '1vn' || scene.version === 'observe';

  /* 简报/角色卡已备四份案例数据，按议题就近映射 */
  var CASE_SEATS = {
    'sixparty-2005': ['cn', 'us', 'kp', 'kr', 'jp', 'ru'],
    'chip-2025': ['cn', 'us'],
    'us-france-dst-2021': ['us', 'fr'],
    'un-natural-resources-1962': ['cl', 'us', 'uk', 'fr', 'su', 'gh'],
    'nile-waters-1959': ['eg', 'sd'],
    'itaipu-treaty-1973': ['br', 'py'],
    'bakassi-greentree-2006': ['ng', 'cm'],
    'un-nauru-trusteeship-1947': ['au', 'nz', 'uk', 'us', 'su', 'in'],
    'un-southwest-africa-trusteeship-1947': ['za', 'uk', 'us', 'su', 'in', 'eg'],
    'un-palestine-partition-1947': ['us', 'su', 'uk', 'fr', 'eg', 'sa']
  };
  var CASE_BY_TOPIC = {
    'chip-2025': 'chip-2025',
    'us-france-dst-2021': 'us-france-dst-2021',
    'sixparty-2005': 'sixparty-2005',
    'un-natural-resources-1962': 'un-natural-resources-1962',
    'nile-waters-1959': 'nile-waters-1959',
    'itaipu-treaty-1973': 'itaipu-treaty-1973',
    'bakassi-greentree-2006': 'bakassi-greentree-2006',
    'un-nauru-trusteeship-1947': 'un-nauru-trusteeship-1947',
    'un-southwest-africa-trusteeship-1947': 'un-southwest-africa-trusteeship-1947',
    'un-palestine-partition-1947': 'un-palestine-partition-1947',
    compute: 'chip-2025',
    chipcase: 'chip-2025',
    cnyeur: 'us-france-dst-2021'
  };
  var caseId = CASE_BY_TOPIC[topic] || (isMulti ? 'sixparty-2005' : 'chip-2025');
  var seatInCase = CASE_SEATS[caseId] && CASE_SEATS[caseId].indexOf(seat) > -1 ? seat : '';

  /* 没有与案例匹配的席位就不弹。
     简报的「议题」页和角色卡的机密页都是按席位裁的，拿一个对不上的席位去开，
     只会把别人那一方的底牌摆到屏幕上。宁可不放，也不放错。 */
  if (!seatInCase) {
    try {
      console.info('[intro] 跳过开场：案例 ' + caseId + ' 没有席位 ' + (seat || '(无)'));
    } catch (error) { /* ignore */ }
    return;
  }

  /* ---------- 骨架 ---------- */
  var STEP_BRIEF = 1;
  var STEP_CARD = 2;
  var step = mode === 'flip' ? STEP_CARD : STEP_BRIEF;
  var done = false;
  var loaded = false;
  function trace(tag) {
    try { (window.__introTrace = window.__introTrace || []).push(tag + '@' + step); } catch (error) { /* ignore */ }
  }

  var layer = document.createElement('div');
  layer.id = 'diplomat-intro';
  layer.setAttribute('role', 'dialog');
  layer.setAttribute('aria-modal', 'true');
  layer.setAttribute('aria-label', '谈判前简报');
  layer.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:#050403;' +
    'opacity:1;transition:opacity .26s ease;';

  var frame = document.createElement('iframe');
  frame.title = '谈判前简报';
  frame.setAttribute('allow', 'fullscreen');
  frame.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;' +
    'display:block;background:#050403;';
  layer.appendChild(frame);

  var closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.textContent = '\u00d7';
  closeBtn.setAttribute('aria-label', '进入谈判桌');
  closeBtn.title = '进入谈判桌（Esc）';
  closeBtn.style.cssText = 'position:absolute;top:18px;right:20px;z-index:3;display:none;' +
    'width:40px;height:40px;padding:0;border-radius:50%;cursor:pointer;line-height:1;' +
    'font:400 24px/40px "Segoe UI",system-ui,sans-serif;color:#efd7a8;' +
    'border:1px solid rgba(201,160,97,.5);background:rgba(10,8,6,.74);' +
    'box-shadow:0 6px 24px rgba(0,0,0,.5);backdrop-filter:blur(4px);';
  layer.appendChild(closeBtn);

  function mount() {
    if (!document.body) return;
    document.body.appendChild(layer);
    document.documentElement.style.overflow = 'hidden';
    /* 防止底层牌桌抢走 Esc 等快捷键 */
    window.addEventListener('keydown', onHostKey, true);
    window.addEventListener('message', onMessage);
    closeBtn.addEventListener('click', advance);
    frame.addEventListener('load', onFrameLoad);
    if (mode === 'flip') showCard();
    else showBrief();
  }

  /* ---------- 两步 ---------- */
  function briefingUrl() {
    var q = new URLSearchParams();
    q.set('case', caseId);
    if (seatInCase) q.set('seat', seatInCase);
    return new URL('event-scroll-demo/背景卡ing.html?' + q.toString(), UI_BASE).href;
  }

  function cardUrl() {
    var q = new URLSearchParams();
    q.set('case', caseId);
    /* 席位走参数：跨源（file://）时父页点不到角色卡里的席位按钮 */
    if (seatInCase) q.set('seat', seatInCase);
    return new URL('flip-card-demo/index.html?' + q.toString(), UI_BASE).href;
  }

  function showBrief() {
    step = STEP_BRIEF;
    loaded = false;
    frame.title = '谈判前简报';
    layer.setAttribute('aria-label', '谈判前简报');
    closeBtn.style.display = 'none';
    frame.src = briefingUrl();
    armWatchdog();
  }

  var switching = false;

  function showCard() {
    if (switching || step === STEP_CARD && loaded) return;
    switching = true;
    window.setTimeout(function () { switching = false; }, 360);
    step = STEP_CARD;
    loaded = false;
    frame.title = '角色卡';
    layer.setAttribute('aria-label', '角色卡');
    /* 这一屏不画 ×：卡片自己就是主体，点空白处或 Esc 进桌 */
    closeBtn.style.display = 'none';
    frame.src = cardUrl();
    armWatchdog();
  }

  /* 子页（嵌入态）会用 postMessage 上报关闭手势；同一手势可能同时走
     拦截和消息两条路，这里按时间窗去重，避免一步跨两屏。 */
  var lastAdvance = 0;
  function advance() {
    trace('advance');
    var now = Date.now();
    if (now - lastAdvance < 320) return;
    lastAdvance = now;
    if (step === STEP_BRIEF) {
      if (mode === 'brief') { finish(); return; }
      showCard();
      return;
    }
    finish();
  }

  function finish() {
    if (done) return;
    trace('finish');
    done = true;
    window.clearTimeout(watchdog);
    window.removeEventListener('keydown', onHostKey, true);
    window.removeEventListener('message', onMessage);
    document.documentElement.style.overflow = '';
    layer.style.opacity = '0';
    window.setTimeout(function () {
      if (layer.parentNode) layer.parentNode.removeChild(layer);
      window.dispatchEvent(new CustomEvent('diplomat:intro-done', {
        detail: { caseId: caseId, seat: seatInCase || seat || null, step: step }
      }));
    }, 280);
  }

  /* ---------- 事件 ---------- */
  function onHostKey(event) {
    if (done) return;
    if (event.key === 'Escape' || event.key === 'Esc') {
      event.preventDefault();
      event.stopImmediatePropagation();
      advance();
      return;
    }
    /* 覆盖层期间不让牌桌接收快捷键，但放行浏览器自身组合键 */
    if (!event.ctrlKey && !event.metaKey && !event.altKey) event.stopImmediatePropagation();
  }

  function onFrameKey(event) {
    if (done) return;
    /* 子页正在显示新手教学时，按键交给教学层处理，避免 Esc 直接关掉简报/角色卡 */
    try {
      if (frame && frame.contentDocument && frame.contentDocument.querySelector('.dpt-root')) return;
    } catch (error) { /* ignore */ }
    if (event.key === 'Escape' || event.key === 'Esc') {
      event.preventDefault();
      event.stopImmediatePropagation();
      advance();
    }
  }

  function onFrameClick(event) {
    if (done) return;
    var el = event.target;
    if (!el || !el.closest) return;
    /* 教学层的按钮/高亮不属于纸张内容，别让它们触发“点外部关闭” */
    if (el.closest('.dpt-root')) return;
    trace('frame-click:' + (el.tagName || '?') + '.' + String(el.className || '').slice(0, 28));

    if (step === STEP_BRIEF) {
      /* 简报自带的 × 走 history.back()，在容器里会翻成空白：拦掉，改成本地推进 */
      if (el.closest('.notice-close')) {
        event.preventDefault();
        event.stopPropagation();
        advance();
        return;
      }
      /* 空白处 = 纸张以外 */
      if (!el.closest('.book')) advance();
      return;
    }

    /* 角色卡：卡片、底部控件、页头都算「内容」，点它们不关 */
    if (el.closest('.stage') || el.closest('.controls') || el.closest('.demo-header')) return;
    finish();
  }

  /* 子页在嵌入态会 postMessage 上报手势；跨源（file://）也能收到 */
  function onMessage(event) {
    var data = event.data;
    if (!data || data.namespace !== 'diplomat-intro') return;
    trace('msg:' + data.action + ':' + (data.detail || ''));
    if (frame.contentWindow && event.source && event.source !== frame.contentWindow) return;
    if (data.action === 'close') { finish(); return; }
    advance();
  }

  function onFrameLoad() {
    loaded = true;
    window.clearTimeout(watchdog);
    var doc = null;
    try { doc = frame.contentDocument; } catch (error) { doc = null; }
    if (!doc) {
      /* 跨源（file:// 直开）：子页会用 postMessage 上报手势，
         所以这里不再画第二个 ×，屏幕上始终只有一个。 */
      return;
    }

    doc.addEventListener('keydown', onFrameKey, true);
    doc.addEventListener('click', onFrameClick, true);

    if (step === STEP_CARD) {
      var notice = null;
      var seatBtn = seatInCase
        ? doc.querySelector('#partyBtns .btn[data-pid="' + seatInCase + '"]')
        : null;
      if (seatBtn) seatBtn.click();
      /* 卡片不是自动翻转的：保持公开页，用户自己点开机密页 */
      var h = doc.querySelector('.demo-header__sub');
      if (h) h.textContent = '正面 · 公开页 ／ 背面 · 机密页 —— 点空白处或按 Esc 进入谈判桌';
    }
  }

  /* 载入失败兜底：8 秒还没起来就露出 ×，别把人困住 */
  var watchdog = 0;

  function armWatchdog() {
    window.clearTimeout(watchdog);
    watchdog = window.setTimeout(function () {
      if (done || loaded) return;
      closeBtn.style.display = 'block';
      closeBtn.textContent = '跳过';
      closeBtn.style.width = 'auto';
      closeBtn.style.padding = '0 16px';
      closeBtn.style.borderRadius = '20px';
      closeBtn.style.fontSize = '13px';
    }, 8000);
  }

  /* ---------- 对外小接口 ---------- */
  window.DiplomatIntro = {
    open: function () { if (!layer.parentNode) mount(); },
    close: finish,
    step: function () { return step; },
    caseId: function () { return caseId; },
    seat: function () { return seatInCase || null; }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})();

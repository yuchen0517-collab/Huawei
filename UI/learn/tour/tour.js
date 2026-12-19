/* ============================================================================
   Diplomat 新手教学 · 导览引擎（4.0）
   ----------------------------------------------------------------------------
   在真实页面上叠加：整屏压暗 + 目标区域聚光 + 文字卡片 + 语音朗读。
   不依赖任何第三方库；页面只需加载本文件（CSS 由本文件自动注入）。
   ========================================================================== */
(function () {
  'use strict';

  if (window.__diplomatTourLoaded) return;
  window.__diplomatTourLoaded = true;

  var ACTIVE_KEY = 'diplomat.tour.active';
  var SEEN_PREFIX = 'diplomat.tour.seen.';
  var TRIGGER_PREFIX = 'diplomat.tour.trigger.';
  var SCRIPT_SRC = (document.currentScript && document.currentScript.src) || '';
  var SUPPORTED = !!document.createElement('div').attachShadow || true;

  function st() {
    try { return window.top.sessionStorage; } catch (e) { return window.sessionStorage; }
  }
  function active() { return st().getItem(ACTIVE_KEY) === '1'; }
  function seen(key) { return st().getItem(SEEN_PREFIX + key) === '1'; }
  function markSeen(key) { st().setItem(SEEN_PREFIX + key, '1'); }
  function seenTrigger(id) { return st().getItem(TRIGGER_PREFIX + id) === '1'; }
  function markTrigger(id) { st().setItem(TRIGGER_PREFIX + id, '1'); }
  function clearTutorial() {
    var s = st();
    s.removeItem(ACTIVE_KEY);
    var keys = [];
    for (var i = 0; i < s.length; i += 1) {
      var k = s.key(i);
      if (k && (k.indexOf(SEEN_PREFIX) === 0 || k.indexOf(TRIGGER_PREFIX) === 0)) keys.push(k);
    }
    keys.forEach(function (k) { s.removeItem(k); });
  }
  function resetTutorial() {
    clearTutorial();
    st().setItem(ACTIVE_KEY, '1');
  }

  /* ---------- CSS 自动注入 ---------- */
  function injectCss() {
    if (document.getElementById('dpt-style')) return;
    var cssUrl = '';
    try { cssUrl = new URL('tour.css', SCRIPT_SRC).href; } catch (e) { cssUrl = 'tour.css'; }
    var link = document.createElement('link');
    link.id = 'dpt-style';
    link.rel = 'stylesheet';
    link.href = cssUrl;
    (document.head || document.documentElement).appendChild(link);
  }

  /* ---------- 页面识别 ---------- */
  var PAGE = (function () {
    var p = '';
    try { p = decodeURIComponent(location.pathname || location.href || ''); } catch (e) { p = location.pathname || ''; }
    if (/\/select\/select 3\.0\.html$/i.test(p)) return 'select';
    if (/\/loading page\/scenario loading\.html$/i.test(p)) return 'scenario-loading';
    if (/\/event-scroll-demo\/背景卡ing\.html$/i.test(p)) return 'briefing';
    if (/\/flip-card-demo\/index\.html$/i.test(p)) return 'role';
    if (/\/投票页\.html$/i.test(p)) return 'vote';
    if (/\/loading page\/loading\.html$/i.test(p)) return 'report-loading';
    if (/\/loading page\/index\.html$/i.test(p)) return 'report';
    if (/\/Diplomat-(多边谈判|单文件版)\/index\.html$/i.test(p)) return 'table';
    return '';
  })();

  function q(sel) { try { return document.querySelector(sel); } catch (e) { return null; } }
  function qa(sel) { try { return Array.prototype.slice.call(document.querySelectorAll(sel)); } catch (e) { return []; } }
  function first(list) {
    for (var i = 0; i < list.length; i += 1) if (list[i]) return list[i];
    return null;
  }
  function isVisible(el) {
    if (!el || !el.getBoundingClientRect) return false;
    var r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    var cs = window.getComputedStyle ? window.getComputedStyle(el) : null;
    if (cs && (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0)) return false;
    return true;
  }
  function visible(sel) {
    var el = typeof sel === 'string' ? q(sel) : sel;
    return isVisible(el) ? el : null;
  }
  function waitFor(fn, timeout) {
    return new Promise(function (resolve) {
      var start = Date.now();
      (function tick() {
        var ok = false;
        try { ok = !!fn(); } catch (e) { ok = false; }
        if (ok) return resolve(true);
        if (Date.now() - start > (timeout || 8000)) return resolve(false);
        setTimeout(tick, 180);
      })();
    });
  }

  /* ---------- 鼠标/键盘辅助 ---------- */
  function onKey(e) {
    if (!st_.root) return;
    if (!st_.currentStep) return;
    var k = e.key;
    if (k === 'Escape' || k === 'Esc') {
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      /* 简报 / 角色卡的最后一步，Esc 应该等于“关掉这张卡继续”，
         而不是退出整个新手教学。 */
      if ((st_.page === 'briefing' || st_.page === 'role') && st_.index === st_.steps.length - 1) {
        advance();
      } else {
        exitTour();
      }
    } else if (k === 'ArrowRight' || k === 'Enter') {
      if (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
      e.preventDefault(); e.stopPropagation(); advance();
    } else if (k === 'ArrowLeft') {
      e.preventDefault(); e.stopPropagation(); back();
    }
  }
  function addPositionWatcher() {
    if (st_.posTimer) clearInterval(st_.posTimer);
    st_.posTimer = setInterval(function () { if (st_.root) positionAll(); }, 320);
  }
  function removePositionWatcher() {
    if (st_.posTimer) { clearInterval(st_.posTimer); st_.posTimer = null; }
  }

  /* ---------- 语音 ---------- */
  var voiceOn = true;
  var voiceTimer = null;
  function canSpeak() {
    return !!(window.speechSynthesis && typeof window.speechSynthesis.speak === 'function');
  }
  function stopVoice() {
    if (voiceTimer) { clearTimeout(voiceTimer); voiceTimer = null; }
    try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) { /* ignore */ }
  }
  function pickVoice() {
    try {
      var list = window.speechSynthesis.getVoices() || [];
      for (var i = 0; i < list.length; i += 1) if (/^zh/i.test(list[i].lang || '')) return list[i];
      for (var j = 0; j < list.length; j += 1) if (/chinese|中文|普通话/i.test(list[j].name || '')) return list[j];
    } catch (e) { /* ignore */ }
    return null;
  }
  function speak(text) {
    if (!voiceOn || !canSpeak() || !text) return;
    stopVoice();
    try {
      var u = new SpeechSynthesisUtterance(String(text));
      u.lang = 'zh-CN';
      u.rate = 1.0;
      u.pitch = 1.0;
      u.volume = 1.0;
      var v = pickVoice();
      if (v) u.voice = v;
      voiceTimer = setTimeout(function () { try { window.speechSynthesis.speak(u); } catch (e) { /* ignore */ } }, 80);
    } catch (e) { /* ignore */ }
  }
  function speakStep(step) {
    speak((step.title ? step.title + '。' : '') + (step.text || ''));
  }

  /* ---------- UI ---------- */
  var st_ = {
    root: null, tip: null, masks: [], spot: null, blocker: null,
    steps: [], index: 0, target: null, targetClick: null, targetSelector: null,
    page: '', manual: false, triggerId: null, posTimer: null, busy: false,
    lastAdvance: 0, currentStep: null
  };

  function ensureRoot() {
    if (st_.root && st_.root.parentNode) return st_.root;
    var root = document.createElement('div');
    root.className = 'dpt-root';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', '新手教学');
    document.body.appendChild(root);
    st_.root = root;
    st_.masks = [];
    st_.tip = null;
    st_.spot = null;
    st_.blocker = null;
    return root;
  }
  function clearTargetClick() {
    if (st_.target && st_.targetClick) {
      try { st_.target.removeEventListener('click', st_.targetClick, true); } catch (e) { /* ignore */ }
    }
    st_.targetClick = null;
  }
  function hideOverlay() {
    clearTargetClick();
    stopVoice();
    removePositionWatcher();
    if (st_.root && st_.root.parentNode) st_.root.parentNode.removeChild(st_.root);
    st_.root = null; st_.tip = null; st_.mask = null; st_.masks = [];
    st_.blocker = null; st_.spot = null; st_.target = null;
    st_.posTimer = null;
  }

  function dotRow(total, current) {
    var s = '';
    for (var i = 0; i < total; i += 1) s += '<span class="dpt-dot' + (i === current ? ' on' : '') + '"></span>';
    return '<span class="dpt-dots" aria-hidden="true">' + s + '</span>';
  }

  function tipHtml(opts) {
    var primary = opts.primary || '下一步';
    return ''
      + '<div class="dpt-head">'
        + '<span class="dpt-step">' + (opts.stepLabel || '') + '</span>'
        + '<button type="button" class="dpt-skip" data-dpt="skip">' + (opts.skipLabel || '跳过教学') + '</button>'
      + '</div>'
      + '<h3 class="dpt-title">' + escapeHtml(opts.title || '') + '</h3>'
      + '<p class="dpt-text">' + escapeHtml(opts.text || '') + '</p>'
      + (opts.link ? '<a class="dpt-link" href="' + opts.link.href + '" target="_blank" rel="noopener">' + escapeHtml(opts.link.label) + '</a>' : '')
      + (opts.note ? '<p class="dpt-note">' + escapeHtml(opts.note) + '</p>' : '')
      + '<div class="dpt-actions">'
        + '<button type="button" class="dpt-btn dpt-voice" data-dpt="voice" aria-pressed="' + (voiceOn ? 'true' : 'false') + '" title="语音朗读" aria-label="语音朗读">🔊</button>'
        + '<span class="dpt-spacer"></span>'
        + (opts.showPrev ? '<button type="button" class="dpt-btn" data-dpt="prev">上一步</button>' : '')
        + '<button type="button" class="dpt-btn dpt-next" data-dpt="next">' + escapeHtml(primary) + '</button>'
      + '</div>';
  }
  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function leaveWelcome() {
    hideOverlay();
    if (st_.page === 'select' && active()) {
      // The welcome is done; mark select started? marked at tour finish.
    }
  }

  function showWelcome() {
    hideOverlay();
    var root = ensureRoot();
    var full = document.createElement('div');
    full.className = 'dpt-mask';
    full.style.inset = '0';
    full.style.pointerEvents = 'auto';
    var tip = document.createElement('div');
    tip.className = 'dpt-tip dpt-modal';
    tip.innerHTML = ''
      + '<div class="dpt-head"><span class="dpt-step">新手教学</span><button type="button" class="dpt-skip" data-dpt="skip">先自己试试</button></div>'
      + '<h3 class="dpt-title">欢迎来到新手教学</h3>'
      + '<p class="dpt-text">接下来用几分钟，带你走一遍从选案例到复盘的全部操作。每一步都会亮起一块区域，文字和语音一起说明。</p>'
      + '<p class="dpt-note">第一次推荐选「2005 · 六方会谈」（多边，功能最全）；想简单一点，也可以选「2025 · 中美芯片」。</p>'
      + '<a class="dpt-link" href="../learn/index.html" target="_blank" rel="noopener">想先补谈判知识？去三关基础课</a>'
      + '<div class="dpt-actions"><span class="dpt-spacer"></span>'
      + '<button type="button" class="dpt-btn" data-dpt="skip">先自己试试</button>'
      + '<button type="button" class="dpt-btn dpt-next" data-dpt="start">开始教学</button>'
      + '</div>';
    root.appendChild(full);
    root.appendChild(tip);
    st_.root = root; st_.tip = tip;
    root.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-dpt]') : null;
      if (!b) return;
      var act = b.getAttribute('data-dpt');
      if (act === 'skip') exitTour();
      if (act === 'start') {
        hideOverlay();
        // 语音必须先获得一次用户手势；这里正好触发。
        try { window.speechSynthesis && window.speechSynthesis.getVoices(); } catch (err) {}
        startPageSteps(false);
      }
    });
    st_.currentStep = null;
    st_.steps = [];
    st_.index = 0;
  }

  function showCompletion() {
    hideOverlay();
    var root = ensureRoot();
    var full = document.createElement('div');
    full.className = 'dpt-mask'; full.style.inset = '0'; full.style.pointerEvents = 'auto';
    var tip = document.createElement('div');
    tip.className = 'dpt-tip dpt-modal';
    tip.innerHTML = ''
      + '<div class="dpt-head"><span class="dpt-step">教学完成</span></div>'
      + '<h3 class="dpt-title">你已经学会基本操作了</h3>'
      + '<p class="dpt-text">从选案例、看背景卡、上桌出牌，到表决、签署和看复盘，整个流程都走了一遍。</p>'
      + '<p class="dpt-note">想再复习，可以随时点首页的「新手教学」；首页还有「谈判知识」入口。</p>'
      + '<div class="dpt-actions"><span class="dpt-spacer"></span>'
      + '<button type="button" class="dpt-btn" data-dpt="again">再学一遍</button>'
      + '<button type="button" class="dpt-btn dpt-next" data-dpt="done">结束教学</button>'
      + '</div>';
    root.appendChild(full); root.appendChild(tip);
    st_.root = root; st_.tip = tip;
    root.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-dpt]') : null;
      if (!b) return;
      if (b.getAttribute('data-dpt') === 'done') { st().removeItem(ACTIVE_KEY); hideOverlay(); }
      if (b.getAttribute('data-dpt') === 'again') { clearTutorial(); location.href = '../select/select%203.0.html?tour=1'; }
    });
    st_.currentStep = null;
    st_.steps = [];
    st_.index = 0;
  }

  function exitTour() {
    var customCancel = st_.customCancel;
    st_.customCancel = null;
    clearTutorial();
    hideOverlay();
    if (st_.triggers) st_.triggers = false;
    if (customCancel) setTimeout(customCancel, 80);
  }

  /* ---------- 目标准备 ---------- */
  function openFolds(el) {
    var p = el;
    while (p && p !== document.documentElement) {
      if (p.tagName === 'DETAILS') p.open = true;
      if (p.classList && p.classList.contains('fold-section')) { /* details handles */ }
      p = p.parentElement;
    }
  }
  function ensureTargetVisible(el) {
    if (!el) return null;
    openFolds(el);
    try {
      if (el.closest && el.closest('.strategy-panel') && document.querySelector('.app-shell') && document.querySelector('.app-shell').classList.contains('strategy-collapsed')) {
        var r = q('.reopen-left[data-action="reopen-strategy"]') || q('.reopen-left');
        if (r) r.click();
      }
    } catch (e) { /* ignore */ }
    return isVisible(el) ? el : null;
  }

  function resolveTarget(step) {
    var t = step.target;
    var el = null;
    try {
      if (typeof t === 'function') el = t();
      else if (typeof t === 'string') el = q(t);
    } catch (e) { el = null; }
    return ensureTargetVisible(el);
  }
  function targetFor(step) {
    return step && step.target ? resolveTarget(step) : null;
  }

  /* ---------- 定位 ---------- */
  function placeModal(tip) {
    tip.classList.add('dpt-modal');
  }
  function positionAll() {
    if (!st_.root || !st_.tip) return;
    var tip = st_.tip;
    if (tip.classList.contains('dpt-modal')) return;
    var target = st_.target;
    if (!target) return;
    var r = target.getBoundingClientRect();
    var vw = window.innerWidth || document.documentElement.clientWidth;
    var vh = window.innerHeight || document.documentElement.clientHeight;
    if (r.width < 1 || r.height < 1) { tip.style.left = '50%'; tip.style.top = '50%'; tip.style.transform = 'translate(-50%,-50%)'; return; }
    var pad = 8;
    var left = Math.max(0, r.left - pad);
    var right = Math.min(vw, r.right + pad);
    var top = Math.max(0, r.top - pad);
    var bottom = Math.min(vh, r.bottom + pad);
    if (st_.spot) {
      st_.spot.style.left = left + 'px'; st_.spot.style.top = top + 'px';
      st_.spot.style.width = Math.max(1, right - left) + 'px'; st_.spot.style.height = Math.max(1, bottom - top) + 'px';
    }
    if (st_.masks && st_.masks.length === 4) {
      st_.masks[0].style.left = '0'; st_.masks[0].style.top = '0'; st_.masks[0].style.width = vw + 'px'; st_.masks[0].style.height = Math.max(0, top) + 'px';
      st_.masks[1].style.left = '0'; st_.masks[1].style.top = top + 'px'; st_.masks[1].style.width = Math.max(0, left) + 'px'; st_.masks[1].style.height = Math.max(0, bottom - top) + 'px';
      st_.masks[2].style.left = right + 'px'; st_.masks[2].style.top = top + 'px'; st_.masks[2].style.width = Math.max(0, vw - right) + 'px'; st_.masks[2].style.height = Math.max(0, bottom - top) + 'px';
      st_.masks[3].style.left = '0'; st_.masks[3].style.top = bottom + 'px'; st_.masks[3].style.width = vw + 'px'; st_.masks[3].style.height = Math.max(0, vh - bottom) + 'px';
    }
    var tw = tip.offsetWidth || 400;
    var th = tip.offsetHeight || 170;
    var gap = 14;
    var x = Math.round(r.left + r.width / 2 - tw / 2);
    x = Math.max(14, Math.min(vw - tw - 14, x));
    var y = Math.round(r.bottom + gap);
    if (y + th > vh - 14) y = Math.round(r.top - th - gap);
    if (y < 14) y = Math.round(Math.max(14, vh - th - 14));
    tip.style.left = x + 'px';
    tip.style.top = y + 'px';
    tip.style.transform = 'none';
  }

  /* ---------- 显示一步 ---------- */
  function renderStep(step, index, total) {
    hideOverlay();
    var target = targetFor(step);
    if (step.target && !target) return false;
    var modal = !step.target || step.type === 'modal';
    var root = ensureRoot();
    st_.target = target;
    st_.currentStep = step;
    st_.index = index;
    if (modal) {
      var full = document.createElement('div');
      full.className = 'dpt-mask'; full.style.inset = '0'; full.style.pointerEvents = 'auto';
      root.appendChild(full);
    } else {
      if (step.type !== 'click') {
        var blocker = document.createElement('div');
        blocker.className = 'dpt-blocker';
        root.appendChild(blocker);
        st_.blocker = blocker;
      }
      for (var i = 0; i < 4; i += 1) {
        var m = document.createElement('div'); m.className = 'dpt-mask'; root.appendChild(m); st_.masks.push(m);
      }
      var spot = document.createElement('div'); spot.className = 'dpt-spot'; root.appendChild(spot); st_.spot = spot;
    }
    var tip = document.createElement('div');
    tip.className = 'dpt-tip' + (modal ? ' dpt-modal' : '');
    tip.setAttribute('role', 'document');
    tip.innerHTML = tipHtml({
      title: step.title,
      text: step.text,
      link: step.link || null,
      note: step.note || null,
      stepLabel: step.noStep ? '' : ('导览 · ' + (index + 1) + ' / ' + total),
      showPrev: step.showPrev !== false && index > 0,
      primary: step.primary || (index === total - 1 ? '完成本页' : '下一步'),
      skipLabel: step.skipLabel || '跳过教学'
    });
    root.appendChild(tip);
    st_.tip = tip;
    if (modal) { tip.style.left = '50%'; tip.style.top = '50%'; tip.style.transform = 'translate(-50%,-50%)'; }
    else { positionAll(); setTimeout(positionAll, 60); setTimeout(positionAll, 260); }

    st_.lastAdvance = 0;
    st_.busy = false;

    // 只在当前步骤绑定目标点击（操作型步骤）
    if (step.type === 'click' && target) {
      st_.targetClick = function () {
        if (st_.index !== index) return;
        if (st_.busy) return;
        st_.busy = true;
        setTimeout(function () { st_.busy = false; showIndex(st_.index + 1); }, 520);
      };
      target.addEventListener('click', st_.targetClick, true);
    }
    tip.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-dpt]') : null;
      if (!b) return;
      var act = b.getAttribute('data-dpt');
      if (act === 'next') advance();
      else if (act === 'prev') back();
      else if (act === 'skip') {
        if (st_.currentStep && st_.currentStep.skipKeepTutorial) finishPageTour();
        else exitTour();
      }
      else if (act === 'voice') {
        voiceOn = !voiceOn;
        b.setAttribute('aria-pressed', voiceOn ? 'true' : 'false');
        if (voiceOn) speakStep(st_.currentStep || {}); else stopVoice();
      }
    });
    if (!modal) setTimeout(function () { if (st_.root === root) positionAll(); }, 80);
    // 滚动后重新定位
    if (target && step.scroll !== false) {
      var rect = target.getBoundingClientRect();
      var vh = window.innerHeight || 800;
      if (rect.top < 10 || rect.bottom > vh - 10) {
        try { target.scrollIntoView({ block: 'center', inline: 'nearest' }); } catch (e) { /* ignore */ }
        setTimeout(function () { if (st_.root === root) positionAll(); }, 280);
      }
    }
    addPositionWatcher();
    if (step.type === 'click' && target && step.hint) {
      var note = document.createElement('p'); note.className = 'dpt-note'; note.textContent = step.hint; tip.appendChild(note);
    }
    if (voiceOn) speakStep(step);
    return true;
  }

  function showIndex(index) {
    if (index >= st_.steps.length) { finishPageTour(); return; }
    if (index < 0) index = 0;
    var guard = 0;
    while (index < st_.steps.length && guard < 60) {
      guard += 1;
      var s = st_.steps[index];
      if (s && s.when) {
        var ok = false;
        try { ok = !!s.when(); } catch (e) { ok = false; }
        if (!ok) { index += 1; continue; }
      }
      if (s && s.target && !targetFor(s)) {
        if (s.optional === false) {
          // 目标不存在：仍可以展示文字（少数步骤允许）
          var modalStep = Object.assign({}, s, { target: null, type: 'modal' });
          st_.steps = st_.steps.slice();
          st_.steps[index] = modalStep;
        } else { index += 1; continue; }
      }
      break;
    }
    if (index >= st_.steps.length) { finishPageTour(); return; }
    var step = st_.steps[index];
    if (!step) { finishPageTour(); return; }
    var rendered = renderStep(step, index, st_.steps.length);
    if (!rendered) { showIndex(index + 1); }
  }

  function advance() {
    if (!st_.root) return;
    if (st_.lastAdvance && Date.now() - st_.lastAdvance < 180) return;
    st_.lastAdvance = Date.now();
    var step = st_.currentStep;
    if (step && step.isFullDemoOffer) {
      hideOverlay();
      if (window.DiplomatFullDemo && typeof window.DiplomatFullDemo.start === 'function') {
        window.DiplomatFullDemo.start();
      } else {
        finishPageTour();
      }
      return;
    }
    if (step && step.type === 'click' && st_.target) {
      // 点“下一步”时等同于点击高亮目标，避免用户跳过内容。
      try { st_.busy = true; st_.target.click(); } catch (e) { /* ignore */ }
      setTimeout(function () { st_.busy = false; showIndex(st_.index + 1); }, 520);
      return;
    }
    showIndex(st_.index + 1);
  }
  function back() {
    if (!st_.root || st_.index <= 0) return;
    showIndex(st_.index - 1);
  }

  function finishPageTour() {
    var page = st_.page;
    var manual = st_.manual;
    var trigger = st_.triggerId;
    var wasReport = page === 'report';
    var customFinish = st_.customFinish;
    st_.customFinish = null;
    st_.customCancel = null;
    hideOverlay();
    if (trigger) markTrigger(trigger);
    else if (!manual) markSeen(page);
    st_.triggers = true;
    if (wasReport && !manual) {
      st().removeItem(ACTIVE_KEY);
      showCompletion();
      return;
    }
    if (customFinish) setTimeout(customFinish, 120);
    /* 背景卡 / 角色卡讲完最后一步：替用户按“进入下一张卡 / 进入谈判桌”，
       不要让教学停在角色卡上等用户自己猜怎么关。 */
    if (!manual && (page === 'briefing' || page === 'role')) {
      setTimeout(function () {
        try {
          if (window.parent && window.parent !== window) {
            window.parent.postMessage({ namespace: 'diplomat-intro', action: 'advance' }, '*');
          }
        } catch (err) { /* ignore */ }
      }, 160);
    }
    if (page === 'table' || manual) { /* keep triggers alive while active */ }
    maybeStartTriggers();
  }

  /* ---------- 页面步骤 ---------- */
  function cardTarget(id) { return q('[data-strategy-id="' + id + '"]'); }

  var PAGES = {
    select: {
      steps: [
        { target: '.head', title: '先选一局', text: '这里是起手式。先选一个案例，再去右边选你要代表的席位。' },
        { target: '.cat-tabs', title: '先筛一筛', text: '最上面的按钮点一下，在「全部 / 双边 / 多边」之间切换；旁边是按主题分类。' },
        { target: '.topic-list', title: '每张卡是一个案例', text: '卡片上有年份、题目和焦点。点一下选中，再点一下取消。现在一共 15 个案例，双边、多边都有。' },
        { target: '.panel-side', title: '选你代表谁', text: '案例选好后，这里会亮起这个案例的参与方。先在「你在选」里点你的席位。' },
        { target: '.side-tabs', title: '选其他席位', text: '再切到「为对手选」，把其余席位都点满。界面会提示还差几家。' },
        { target: '#randomBtn', title: '懒得一个个点？', text: '点「随机」让系统自动排好席位；点「清空」可以重新选。' },
        { target: '#joinSelect', title: '选玩法', text: '「参与谈判」是你自己出牌；「自动推演」是电脑把一局演完。跟着教学做，建议选「参与谈判」。' },
        { target: '#confirmBtn', title: '进入谈判桌', text: '案例、席位和玩法选好后，点这里。等进度条走完，教学会在下一页继续。' },
        { target: '.back-btn', title: '想换一局？', text: '左上角「返回」可以回首页，重新选。' }
      ]
    },
    'scenario-loading': {
      light: { title: '正在准备这一局', text: '页面在搭场景和会话。等进度条走完就好，不用反复点。' }
    },
    briefing: {
      steps: [
        { target: '.book', title: '这是背景卡', text: '它先帮你了解这一局：发生过什么、要谈什么、依据是什么。' },
        { target: '.book__left', title: '左边是三页资料', text: '事件档案看经过，核心议题看要谈什么，资料来源看依据。点一下就会换到右边。' },
        { target: '#panel-event', title: '事件档案', text: '这里有背景、各方情况和时间线。往下滚可以看完。' },
        { target: '#tab-issues', type: 'click', title: '点开核心议题', text: '点左边的「核心议题」，看看这次要谈哪几条。' },
        { target: '#panel-issues', title: '要谈的问题', text: '这里列出这次要谈的条款。谈判时会一条一条谈。' },
        { target: '#tab-sources', type: 'click', title: '点开资料来源', text: '点左边的「资料来源」，可以核对依据和原文。' },
        { target: '#panel-sources', title: '资料和依据', text: '这里能看到原始出处。不熟悉可以先跳过。' },
        { target: '.book', title: '背景卡看完了', text: '点下面的「进入角色卡」继续。也可以按 Esc 关闭简报。', primary: '进入角色卡' }
      ]
    },
    role: {
      steps: [
        { target: '.pub', title: '这是你的角色卡', text: '正面是公开资料：你是谁、公开立场、风格、公开约束和引语。' },
        { target: '#card', type: 'click', title: '翻到背面', text: '点卡片或「翻转卡片」，可以翻到背面。' },
        { target: '.sec__goals', title: '目标优先级', text: '背面第一块是你的目标，按重要程度排列。' },
        { target: '.sec__box--red', title: '红线', text: '红线是绝对不能让步的条件。报价和承诺时不要碰它。' },
        { target: '.sec__box--amber', title: 'BATNA', text: 'BATNA 是谈不成时你的最佳退路，帮你判断什么时候该坚持、什么时候该接受。' },
        { target: '.sec__box--purple', title: '隐藏任务和胜利条件', text: '隐藏任务是这一局额外要完成的事；胜利条件告诉你怎么算做得好。' },
        { target: '#card', title: '看完进桌', text: '点下面的「进入谈判桌」继续。也可以按 Esc 关闭角色卡。', primary: '进入谈判桌' }
      ]
    },
    table: {
      steps: [
        { target: '.app-shell', title: '谈判桌', text: '接下来认识这一屏：顶栏、左边行动卡、中间会场、右边局势、右下报价按钮。' },
        { target: '.brand-zone', title: '返回与品牌', text: '左上角的圆形返回箭头，可以回谈判大厅。离开当前这一局前，建议先看完复盘。' },
        { target: '.topicbar', title: '轮次和议题', text: '中间显示第几轮、当前议题。轮次会随着所有席位行动一格一格往后走。' },
        { target: '.top-actions', title: '重新谈判 / 中止谈判', text: '「重新谈判」是重新开始，「中止谈判」是提前结束并生成复盘。' },
        { target: '.brand-tool--help', title: '帮助与资料', text: '点问号「?」，可以打开角色卡、简报、谈判树、新手教学，以及完整流程演示。' },
        { target: '.event-button', title: '突发事件', text: '这里可以回看发生过的事件卡。' },
        { target: '.voice-toggle-wrap', title: '朗读', text: '控制游戏里的语音播报：左边开关，右边语速。' },
        { target: '#strategyPanel', title: '左边：行动卡', text: '每手只能选一张行动卡，没有行动点。灰色卡表示现在不能用；鼠标停在卡上可以看详细说明。左上角可以收起左栏，收起后点左边的「行动」标签重新打开。' },
        { target: function () { return cardTarget('declare_position'); }, title: '表明立场', text: '最常用。用来提出或修改我方方案，也可以只表明态度。' },
        { target: function () { return cardTarget('conditional_exchange'); }, title: '条件交换', text: '我方让一步，同时要求对方让一步；让步和索取都要有。' },
        { target: function () { return cardTarget('final_plan'); }, title: '最终方案', text: '最后报价。一局只能用一次；用了以后不能再改我方条款。' },
        { target: function () { return cardTarget('probe'); }, title: '试探', text: '向对方提问，一次问三个问题。选完这张卡，中间会出现「发言对象」；单选一个席位，或选「全场」。双边没有这一条。' },
        { target: function () { return cardTarget('public_pledge'); }, title: '公开承诺', text: '把当前立场公开记下来，之后会被对照。' },
        { target: function () { return cardTarget('constructive_ambiguity'); }, title: '建设性模糊', text: '给一个留有余地、不把具体条款写死的表态。' },
        { target: function () { return cardTarget('strategic_silence'); }, title: '战略沉默', text: '这一手不发言、不改条款。' },
        { target: '.end-turn', title: '结束本轮', text: '选好一张卡、需要时填好报价，然后点这里提交。想直接退出本局，可以用顶栏的「中止谈判」。' },
        { target: '#dialogueScroll', title: '中间：会场', text: '这里显示每个席位的发言和当前谈到的条款。' },
        { target: function () { return first([q('#metricList'), q('#situationPanel')]); }, title: '右边：局势', text: '三项指数是主体利益、国际形象、盟友信任，分数越高越好；这里还能看到各席位情况。' },
        { target: function () { return first([q('#coachSlot'), q('#situationPanel')]); }, title: '红线与教练', text: '红线是不能碰的条件；教练建议只是提示，可以听，也可以不听。右栏每一块都能点标题折叠或展开。' },
        { target: function () { return first([q('#relationMatrix'), q('#situationPanel')]); }, title: '外交渠道 / 关系矩阵', text: '「外交渠道」是场下私聊入口；「关系矩阵」看其他席位怎么看你的。' },
        { target: '#ebBadge', title: '状态提示', text: '这里会告诉你：轮到你、正在表决，还是正在签署。跟着它做。' },
        { target: '.report-fab', title: '报价入口', text: '选中需要报价的卡后，点这个金色按钮，打开报价板。' },
        {
          title: '要不要亲手打一整局？',
          text: '接下来按固定剧本一步步提示你：什么时候点【表明立场】、报价板怎么填、突发事件卡点哪里、暗线在哪里。牌和按钮都由你亲手点，不会自动播放；中途会带你去右侧「外交渠道」。点右上角「先自己玩」可以直接自己操作。',
          primary: '开始亲手打这局',
          skipLabel: '先自己玩',
          isFullDemoOffer: true,
          skipKeepTutorial: true
        }
      ]
    },
    vote: {
      steps: [
        { target: '.ballot', title: '条款表决', text: '这一条谈完了。现在每个席位投票，决定是否通过当前文本。' },
        { target: '#seats', title: '看各席位', text: '这里显示每个席位和他们的票。' },
        { target: '#choices', title: '选你的票', text: '选赞同、弃权或反对；提交后不能改。' },
        { target: '#submitVote', title: '提交投票', text: '选好后点这里提交。' }
      ]
    },
    'report-loading': {
      light: { title: '正在生成复盘', text: '页面在整理这一局。等进度条走完，就进入复盘。' }
    },
    report: {
      steps: [
        { target: '.main', title: '这是复盘', text: '一局结束后，这里会告诉你结果、得分和过程。' },
        { target: '.score-section', title: '等级和总分', text: '从 S+ 到 D，综合分由四项表现加权得出。' },
        { target: '.radar-layout', title: '四项评分', text: '实质质量、立场清晰度、外交手腕、情绪控制；雷达图能看到你的强项和弱项。' },
        { target: '.task-grid', title: '协议覆盖', text: '看哪些条款谈成了、哪些没有谈成。' },
        { target: '.timeline', title: '关键节点', text: '每一轮发生了什么、你做了什么、结果如何。' },
        { target: '#gallerySection', title: '结局图鉴', text: '这个案例有几种结局、你解锁了哪一种；历史案例还会显示真实历史结局。' },
        { target: '.suggestion-list', title: '建议和下一步', text: '这些是改进建议；底部可以「揭秘底牌」查看任务/覆盖情况，也可以「再战一局」或「分享战报」。' }
      ]
    }
  };

  /* ---------- 页面启动 ---------- */
  function markLightSeen(key) { markSeen(key); }
  function showLight(page, light) {
    if (!light) return;
    var el = document.createElement('div');
    el.className = 'dpt-light';
    el.setAttribute('role', 'status');
    el.innerHTML = '<button type="button" class="dpt-light-close" aria-label="关闭提示">×</button>'
      + '<span class="dpt-light-title">' + escapeHtml(light.title) + '</span>'
      + '<span>' + escapeHtml(light.text) + '</span>';
    document.body.appendChild(el);
    var close = el.querySelector('.dpt-light-close');
    function remove() { if (el.parentNode) el.parentNode.removeChild(el); }
    close.addEventListener('click', remove);
    setTimeout(remove, 6500);
    markSeen(page);
  }

  function startPageSteps(manual) {
    if (!PAGE || !PAGES[PAGE] || !PAGES[PAGE].steps) return;
    if (st_.root) return;
    st_.page = PAGE; st_.manual = !!manual; st_.triggerId = null;
    st_.steps = PAGES[PAGE].steps;
    showIndex(0);
  }

  function readyForSelect() {
    return waitFor(function () { return q('.topic-list') && q('#confirmBtn'); }, 10000);
  }
  function readyForTable() {
    return waitFor(function () {
      return q('.app-shell') && q('#strategyCards') && q('.report-fab');
    }, 15000).then(function (ok) {
      if (!ok) return false;
      return waitFor(function () { return !q('#diplomat-intro'); }, 30000);
    });
  }
  function readyForCards() {
    if (PAGE === 'briefing') return waitFor(function () { return q('.book') && q('#tab-issues'); }, 10000);
    if (PAGE === 'role') return waitFor(function () { return q('#card'); }, 10000);
    return waitFor(function () { return true; }, 100);
  }
  function readyForVote() { return waitFor(function () { return q('.ballot') && q('#choices'); }, 10000); }
  function readyForReport() { return waitFor(function () { return q('.score-section') && q('.main'); }, 10000); }

  function runAutoTour() {
    if (!PAGE || !PAGES[PAGE]) return;
    if (PAGE === 'scenario-loading' || PAGE === 'report-loading') {
      if (!seen(PAGE)) { showLight(PAGE, PAGES[PAGE].light); }
      return;
    }
    if (PAGE === 'select') {
      readyForSelect().then(function () {
        if (!active() || seen('select')) return;
        showWelcome();
      });
      return;
    }
    if (PAGE === 'table') {
      if (!active()) return;
      // Always arm triggers once the table is ready; page tour only on first run.
      readyForTable().then(function (ok) {
        if (!ok || !active()) return;
        if (!seen('table')) startPageSteps(false);
        else maybeStartTriggers();
      });
      return;
    }
    if (PAGE === 'briefing' || PAGE === 'role') {
      readyForCards().then(function (ok) {
        if (ok && active() && !seen(PAGE)) startPageSteps(false);
      });
      return;
    }
    if (PAGE === 'vote') {
      readyForVote().then(function (ok) {
        if (!ok || !active() || seen('vote')) return;
        // 投票页有入场动画；等一拍再开始，避免第一块区域还在透明过渡时被跳过。
        setTimeout(function () {
          if (active() && !seen('vote')) startPageSteps(false);
        }, 700);
      });
      return;
    }
    if (PAGE === 'report') {
      readyForReport().then(function (ok) {
        if (ok && active() && !seen('report')) startPageSteps(false);
      });
    }
  }

  /* ---------- 触发型提示（谈判桌） ---------- */
  function modalCardForQuote() {
    var modal = q('#modalOverlay');
    if (!modal || !isVisible(modal)) return null;
    var title = q('#modalTitle');
    if (!title || !/报价/.test(title.textContent || '')) return null;
    var board = q('#reportBoard');
    if (!board || !isVisible(board)) return null;
    return q('#modalOverlay .modal-card') || modal;
  }
  function signModal() {
    var m = q('#ebModalBackdrop');
    if (!m || !isVisible(m)) return null;
    return q('[data-eb-sign="yes"]') ? m : null;
  }
  var TRIGGERS = [
    {
      id: 'table-target',
      find: function () { return visible('#targetBar'); },
      steps: [
        { target: '#targetBar', title: '发言对象', text: '多边时，先在这里选你要对哪个席位说话，也可以选「全场」；双边没有这一条。' }
      ]
    },
    {
      id: 'table-motion',
      find: function () { return visible('#ebMotionBtn'); },
      steps: [
        { target: '#ebMotionBtn', title: '聊得差不多了？', text: '这一条可以进入表决了。点它会让大家投票决定是否结束讨论。' }
      ]
    },
    {
      id: 'table-quote',
      find: function () { return modalCardForQuote(); },
      steps: [
        { target: function () { return modalCardForQuote(); }, title: '这是报价板', text: '每一行是一条要谈的条款；我方报价、我方立场、对方立场和状态都在同一行。' },
        { target: function () { return first([q('#reportBoard .cb-row'), q('#reportBoard')]); }, title: '先看条款和立场', text: '每条条款可以选：维持现立场、接受对方版本、提出修改、拒绝该条。' },
        { target: function () { return first([q('#reportBoard .cb-input'), q('#reportBoard .cb-row'), q('#reportBoard')]); }, title: '填我方报价', text: '数值条款填数字，选择题条款选一项。只想保持原样，就不用改。' },
        { target: function () { return first([q('#modalActions .solid-button'), q('#modalActions'), q('#modalOverlay .modal-card')]); }, title: '提交或换个卡', text: '填好后点提交。条件交换会显示让步/索取；最终方案提交后不能再改条款。' }
      ]
    },
    {
      id: 'table-sign',
      find: function () { return signModal(); },
      steps: [
        { target: function () { return signModal(); }, title: '最后一步', text: '全部条款都谈完了，现在签最终协议。' },
        { target: function () { return first([q('#ebModalBackdrop .eb-actions'), q('#ebModalBackdrop')]); }, title: '签还是不签', text: '选择签署或拒签；其他席位随后自动表态，这会影响结局。' }
      ]
    },
    {
      id: 'table-event',
      find: function () { return visible('.ec-overlay') || visible('.ec-card'); },
      steps: [
        { target: function () { return visible('.ec-card') || visible('.ec-overlay'); }, title: '突发事件', text: '中途出了新情况。卡上会写发生了什么、双方分数怎么变。看完关掉继续。' }
      ]
    }
  ];
  /* 弹层优先：桌面上同时出现多个可提示对象时，先讲最上面的弹层。 */
  var TRIGGER_ORDER = ['table-sign', 'table-quote', 'table-event', 'table-target', 'table-motion'];
  function maybeStartTriggers() {
    if (st_.triggerTimer) return;
    st_.triggerTimer = setInterval(function () {
      if (!active()) return;
      if (st_.root) return;
      if (!seen('table')) return;
      if (PAGE !== 'table') return;
      for (var oi = 0; oi < TRIGGER_ORDER.length; oi += 1) {
        var tr = null;
        for (var j = 0; j < TRIGGERS.length; j += 1) {
          if (TRIGGERS[j].id === TRIGGER_ORDER[oi]) { tr = TRIGGERS[j]; break; }
        }
        if (!tr || seenTrigger(tr.id)) continue;
        var ok = false;
        try { ok = !!tr.find(); } catch (e) { ok = false; }
        if (!ok) continue;
        st_.page = 'table'; st_.manual = false; st_.triggerId = tr.id;
        st_.steps = tr.steps;
        showIndex(0);
        return;
      }
    }, 700);
  }

  /* ---------- 手动重看（牌桌问号 → 新手教学） ---------- */
  function replayCurrentPage() {
    if (!PAGE || !PAGES[PAGE] || !PAGES[PAGE].steps) return;
    if (st_.root) return;
    if (PAGE === 'table') {
      readyForTable().then(function (ok) { if (ok) startPageSteps(true); });
      return;
    }
    if (PAGE === 'select') { readyForSelect().then(function () { startPageSteps(true); }); return; }
    if (PAGE === 'briefing' || PAGE === 'role' || PAGE === 'vote' || PAGE === 'report') {
      startPageSteps(true);
    }
  }

  /* ---------- 自定义讲解（供完整流程演示使用） ---------- */
  function runCustom(steps, options) {
    if (!Array.isArray(steps) || !steps.length) return;
    var opts = options || {};
    if (st_.root) hideOverlay();
    st_.page = 'custom';
    st_.manual = true;
    st_.triggerId = null;
    st_.customFinish = typeof opts.onFinish === 'function' ? opts.onFinish : null;
    st_.customCancel = typeof opts.onCancel === 'function' ? opts.onCancel : null;
    st_.steps = steps;
    st_.index = 0;
    showIndex(0);
  }

  /* ---------- 对外 API ---------- */
  window.DiplomatTour = {
    replayCurrentPage: replayCurrentPage,
    runCustom: runCustom,
    active: active,
    page: PAGE,
    skip: exitTour,
    reset: function () { resetTutorial(); }
  };

  /* ---------- 初始化 ---------- */
  function init() {
    injectCss();
    var params = {};
    try { params = new URLSearchParams(location.search || ''); } catch (e) { params = { get: function () { return ''; } }; }
    if (PAGE === 'select' && params.get('tour') === '1') resetTutorial();
    if (params.get('tour') === '0') { st().removeItem(ACTIVE_KEY); return; }
    if (!PAGE) return;
    if (PAGE === 'select' || PAGE === 'briefing' || PAGE === 'role' || PAGE === 'table' || PAGE === 'vote' || PAGE === 'report' || PAGE === 'scenario-loading' || PAGE === 'report-loading') {
      // 在 iframe（背景卡/角色卡/投票页）里，也读取顶层 sessionStorage。
      runAutoTour();
    }
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('pagehide', stopVoice);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

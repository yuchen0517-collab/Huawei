/* ============================================================================
   外交谈判模拟器 · 完整流程固定示范
   ----------------------------------------------------------------------------
   从当前谈判桌启动：新建一局固定的 2005·六方会谈（我方=中国，自动推演，
   六方会谈是历史复刻局，路线固定），用教学旁白走完；中途暂停打开「外交渠道」，
   最后进入复盘页。
   ========================================================================== */
(function () {
  'use strict';

  var params = new URLSearchParams(location.search || '');
  var FULL = params.get('full') === '1';
  var IS_TABLE = /\/Diplomat-(多边谈判|单文件版)\/index\.html$/i.test(decodeURIComponent(location.pathname || ''));
  var CASE_ID = 'sixparty-2005';
  var CASE_TITLE = '2005·六方会谈第四轮：弃核与安全保障的分阶段交换';
  var PLAYER = 'cn';
  var RIVALS = ['us', 'kp', 'kr', 'jp', 'ru'];

  if (FULL && IS_TABLE) {
    window.__fullDemoActive = true;
    window.__fullDemoPause = true;
  }

  function apiBase() {
    if (window.__DIPLOMAT_API_BASE) return String(window.__DIPLOMAT_API_BASE).replace(/\/+$/, '');
    var q = params.get('api');
    if (q) return String(q).replace(/\/+$/, '');
    return (location.protocol === 'https:' ? 'https:' : 'http:') + '//' +
      (location.hostname || '127.0.0.1') + ':8765';
  }
  function q(sel) { try { return document.querySelector(sel); } catch (e) { return null; } }
  function visible(el) {
    if (!el || !el.getBoundingClientRect) return false;
    var r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    var cs = window.getComputedStyle ? window.getComputedStyle(el) : null;
    return !cs || (cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) !== 0);
  }
  function waitFor(fn, timeout) {
    return new Promise(function (resolve) {
      var start = Date.now();
      (function tick() {
        var ok = false;
        try { ok = !!fn(); } catch (e) { ok = false; }
        if (ok) return resolve(true);
        if (Date.now() - start > (timeout || 10000)) return resolve(false);
        setTimeout(tick, 200);
      })();
    });
  }
  function currentRound() {
    var el = q('#roundNumber');
    if (el) {
      var n = parseInt(String(el.textContent || '').replace(/[^0-9]/g, ''), 10);
      if (n) return n;
    }
    try { return Number(window.__diplomat.store.state.round) || 0; } catch (e) { return 0; }
  }

  /* ---------- 启动：新建固定示范局并跳到谈判桌 ---------- */
  function start() {
    if (window.__fullDemoBusy) return;
    window.__fullDemoBusy = true;
    var base = apiBase();
    fetch(base + '/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ case_id: CASE_ID, player_seat: PLAYER, mode: 'auto', ai_mode: 'offline' })
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        return { ok: r.ok, data: d };
      });
    }).then(function (res) {
      if (!res.ok) throw new Error((res.data && (res.data.detail || res.data.error)) || '创建示范局失败');
      var sid = res.data && (res.data.session_id || res.data.id);
      if (!sid) throw new Error('没有返回示范局 session_id');
      try { sessionStorage.removeItem('diplomat.tour.active'); } catch (e) { /* ignore */ }
      var url = new URL('../Diplomat-多边谈判/index.html', location.href);
      var p = new URLSearchParams();
      p.set('scene', '1vn');
      p.set('topicTitle', CASE_TITLE);
      p.set('player', PLAYER);
      p.set('topic', CASE_ID);
      p.set('rivals', RIVALS.join(','));
      p.set('session', sid);
      p.set('mode', 'auto');
      p.set('intro', '0');
      p.set('full', '1');
      if (params.get('api')) p.set('api', params.get('api'));
      url.search = '?' + p.toString();
      location.href = url.href;
    }).catch(function (err) {
      window.__fullDemoBusy = false;
      window.alert('无法开始完整流程演示：' + (err && err.message ? err.message : String(err)));
      try { if (window.DiplomatTour && window.DiplomatTour.skip) window.DiplomatTour.skip(); } catch (e) { /* ignore */ }
    });
  }

  /* ---------- 谈判桌内的固定示范控制器 ---------- */
  var state = { started: false, initialDone: false, privateShown: false, endNarrated: false, eventTimer: null, timer: null };

  function showStartNarration() {
    if (state.started) return;
    state.started = true;
    window.DiplomatTour.runCustom([
      {
        title: '完整流程示范',
        text: '这一局固定为 2005·六方会谈第四轮，我方是中国。教学会按历史固定路线自动出牌；你只要点「下一步」看过程，中途会暂停演示私下联络。',
        primary: '开始',
        skipLabel: '退出演示'
      },
      {
        title: '这一局假设怎么走',
        text: '假设我们选择先谈弃核范围与安全保障，再谈能源与经济援助、核查与履约，最后谈退出与重返；路线固定，不临场改牌。',
        primary: '继续',
        skipLabel: '退出演示'
      },
      {
        title: '接下来看什么',
        text: '看四件事：一轮轮出牌与报价、双方立场怎样变化、「外交渠道」怎样做场下联络、最后怎样表决签署并进入复盘。',
        primary: '开始演示',
        skipLabel: '退出演示'
      }
    ], {
      onFinish: function () {
        state.initialDone = true;
        window.__fullDemoPause = false;
      },
      onCancel: function () {
        state.initialDone = true;
        window.__fullDemoPause = false;
      }
    });
  }

  function openInformal() {
    window.__fullDemoPause = true;
    var card = q('#situationPanel .ic-card') || q('#situationPanel .channel-preview');
    if (!card) {
      window.__fullDemoPause = false;
      state.privateShown = false;
      return;
    }
    if (card.disabled) card.removeAttribute('disabled');
    card.click();
    waitFor(function () { return q('#icLayer.open'); }, 6000).then(function (ok) {
      if (!ok) {
        window.__fullDemoPause = false;
        state.privateShown = false;
      } else {
        // 页面已经打开；即使解除暂停，auto 也会因为 #icLayer.open 继续暂停。
        setTimeout(function () { window.__fullDemoPause = false; }, 500);
      }
    });
  }

  function showPrivateNarration() {
    state.privateShown = true;
    window.__fullDemoPause = true;
    window.DiplomatTour.runCustom([
      {
        title: '中途：打开「外交渠道」',
        text: '公开谈判之外，还可以做场下接触。假设我们想在正式报价前先摸清对方底线，就用这个入口。左边有「查看邀请 / 发出邀请 / 暗线历史」三栏；看完按 Esc，或点页面里的「返回公开会场」，演示继续。',
        primary: '打开外交渠道',
        skipLabel: '退出演示'
      }
    ], {
      onFinish: openInformal,
      onCancel: function () { window.__fullDemoPause = false; }
    });
  }

  function showEndNarration() {
    state.endNarrated = true;
    window.__fullDemoPause = true;
    window.DiplomatTour.runCustom([
      {
        title: '谈判结束，进入复盘',
        text: '固定路线走完了：最后是完整协议。点「查看复盘」，看这一局的结果、评分、条款覆盖和关键节点。',
        primary: '查看复盘',
        skipLabel: '退出演示'
      }
    ], {
      onFinish: function () {
        var btn = q('#modalActions .solid-button') || q('#modalActions .primary');
        if (!btn) btn = q('#modalActions button:last-child');
        if (btn) btn.click();
      }
    });
  }

  function closeEventCardIfAny() {
    var ev = q('.ec-overlay.open');
    if (!visible(ev)) {
      if (state.eventTimer) { clearTimeout(state.eventTimer); state.eventTimer = null; }
      return;
    }
    if (state.eventTimer) return;
    state.eventTimer = setTimeout(function () {
      state.eventTimer = null;
      var btn = q('.ec-continue');
      if (btn) btn.click();
    }, 1900);
  }

  function poll() {
    if (!window.__fullDemoActive) return;
    closeEventCardIfAny();
    if (!state.initialDone) return;
    if (state.endNarrated) return;

    var endModal = q('#modalOverlay.open');
    var endTitle = q('#modalTitle');
    if (endModal && endTitle && /本场谈判已结束/.test(endTitle.textContent || '')) {
      showEndNarration();
      return;
    }
    if (state.privateShown) return;
    if (currentRound() >= 3 && !visible(q('.ec-overlay.open')) && !q('#modalOverlay.open')) {
      showPrivateNarration();
    }
  }

  function bootFullDemo() {
    if (!FULL || !IS_TABLE) return;
    waitFor(function () { return window.DiplomatTour && q('.app-shell') && q('#roundNumber'); }, 30000).then(function (ok) {
      if (!ok) return;
      setTimeout(function () {
        showStartNarration();
        if (!state.timer) state.timer = setInterval(poll, 250);
      }, 700);
    });
  }

  window.DiplomatFullDemo = {
    start: start,
    active: function () { return !!window.__fullDemoActive; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootFullDemo);
  else bootFullDemo();
})();

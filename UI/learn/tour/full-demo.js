/* ============================================================================
   外交谈判模拟器 · 完整流程固定示范（玩家亲手操作版）
   ----------------------------------------------------------------------------
   从谈判桌启动：新建一局 2005·六方会谈参与局（我方=中国，AI 对手按规则应战），
   由玩家亲手选牌、填报价、投票、点事件卡；教学只在底部提示下一步。
   中途会带玩家去右侧「外交渠道 · 非正式沟通」，最后进入复盘。
   ========================================================================== */
(function () {
  'use strict';

  var params = new URLSearchParams(location.search || '');
  var FULL = params.get('full') === '1';
  var IS_TABLE = /\/Diplomat-(多边谈判|单文件版)\/index\.html$/i.test(decodeURIComponent(location.pathname || ''));
  var LEGACY_AUTO = FULL && IS_TABLE && params.get('mode') === 'auto';

  var CASE_ID = 'sixparty-2005';
  var CASE_TITLE = '2005·六方会谈第四轮：弃核与安全保障的分阶段交换';
  var PLAYER = 'cn';
  var RIVALS = ['us', 'kp', 'kr', 'jp', 'ru'];

  /* 固定剧本：每一轮对当前条款提出的方案。文案与引擎选项标签一致。 */
  var FIXED = {
    '弃核范围与时限': { label: '全面弃核', kind: 'option' },
    '安全保障形式': { label: '书面安全保证', kind: 'option' },
    '能源与经济援助': { label: '50', kind: 'numeric' },
    '核查与履约': { label: 'IAEA 核查', kind: 'option' },
    '退出与重返': { label: '暂停', kind: 'option' }
  };

  if (FULL && IS_TABLE) {
    window.__fullDemoActive = true;
    // 旧版自动回放链接：先暂停自动推演，改提示玩家重新开交互式示范。
    if (LEGACY_AUTO) window.__fullDemoPause = true;
  }

  function apiBase() {
    if (window.__DIPLOMAT_API_BASE) return String(window.__DIPLOMAT_API_BASE).replace(/\/+$/, '');
    var q = params.get('api');
    if (q) return String(q).replace(/\/+$/, '');
    return (location.protocol === 'https:' ? 'https:' : 'http:') + '//' +
      (location.hostname || '127.0.0.1') + ':8765';
  }
  function q(sel) { try { return document.querySelector(sel); } catch (e) { return null; } }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c];
    });
  }
  function visible(el) {
    if (!el || !el.getBoundingClientRect) return false;
    var r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    var cs = window.getComputedStyle ? window.getComputedStyle(el) : null;
    return !cs || (cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) !== 0);
  }
  function waitFor(fn, timeout) {
    return new Promise(function (resolve) {
      var started = Date.now();
      (function tick() {
        var ok = false;
        try { ok = !!fn(); } catch (e) { ok = false; }
        if (ok) return resolve(true);
        if (Date.now() - started > (timeout || 10000)) return resolve(false);
        setTimeout(tick, 200);
      })();
    });
  }
  function rawState() {
    try {
      if (window.__diplomat && window.__diplomat.store && window.__diplomat.store.state) {
        return window.__diplomat.store.state.server || null;
      }
    } catch (e) { /* ignore */ }
    return null;
  }
  function currentClause(s) {
    if (!s || !s.clause) return null;
    var states = s.clause.states || [];
    var index = Number(s.clause.current_clause_index);
    if (!isFinite(index)) index = 0;
    var item = states[index];
    if (!item) {
      for (var i = 0; i < states.length; i++) {
        if (states[i].status === 'negotiating' || states[i].status === 'voting') { item = states[i]; break; }
      }
    }
    return item || null;
  }
  function findButton(scope, text) {
    var list = (scope || document).querySelectorAll('button');
    var wanted = String(text || '').replace(/\s+/g, '');
    for (var i = 0; i < list.length; i++) {
      var actual = String(list[i].textContent || '').replace(/\s+/g, '');
      if (actual.indexOf(wanted) >= 0) return list[i];
    }
    return null;
  }
  function glideLabel(trigger) {
    if (!trigger) return '';
    var lab = trigger.querySelector('.glide-select__label');
    return String((lab || trigger).textContent || '').replace(/\s+/g, '');
  }
  function findGlide(scope, ariaLabel) {
    var list = (scope || document).querySelectorAll('.glide-select__trigger');
    for (var i = 0; i < list.length; i++) {
      if ((list[i].getAttribute('aria-label') || '') === ariaLabel) return list[i];
    }
    return null;
  }

  /* ---------- 启动：新建参与局并跳到谈判桌 ---------- */
  function start() {
    if (window.__fullDemoBusy) return;
    window.__fullDemoBusy = true;
    var base = apiBase();
    fetch(base + '/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ case_id: CASE_ID, player_seat: PLAYER, mode: 'join', ai_mode: 'offline' })
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, data: d }; });
    }).then(function (res) {
      if (!res.ok) throw new Error((res.data && (res.data.detail || res.data.error)) || '创建参与局失败');
      var sid = res.data && (res.data.session_id || res.data.id);
      if (!sid) throw new Error('没有返回 session_id');
      try { sessionStorage.removeItem('diplomat.tour.active'); } catch (e) { /* ignore */ }
      var url = new URL('../Diplomat-多边谈判/index.html', location.href);
      var p = new URLSearchParams();
      p.set('scene', '1vn');
      p.set('topicTitle', CASE_TITLE);
      p.set('player', PLAYER);
      p.set('topic', CASE_ID);
      p.set('rivals', RIVALS.join(','));
      p.set('session', sid);
      p.set('mode', 'join');
      p.set('intro', '0');
      p.set('full', '1');
      if (params.get('api')) p.set('api', params.get('api'));
      url.search = '?' + p.toString();
      location.href = url.href;
    }).catch(function (err) {
      window.__fullDemoBusy = false;
      window.alert('无法开始交互式示范：' + (err && err.message ? err.message : String(err)));
      try { if (window.DiplomatTour && window.DiplomatTour.skip) window.DiplomatTour.skip(); } catch (e) { /* ignore */ }
    });
  }

  /* ---------- 引导面板 ---------- */
  var coach = null;
  var highlight = null;
  var state = {
    introDone: false,
    channelVisited: false,
    endedAt: 0,
    endOverlayShown: false,
    timer: null,
    highlightTarget: null,
    lastGuideKey: '',
    coachShown: false
  };

  function injectStyle() {
    if (document.getElementById('fullDemoGuideStyle')) return;
    var s = document.createElement('style');
    s.id = 'fullDemoGuideStyle';
    s.textContent = ''
      + '#fdGuide{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);width:min(460px,calc(100vw - 32px));z-index:2147482500;pointer-events:none;box-sizing:border-box;padding:12px 18px 13px;border:1px solid rgba(201,160,97,.72);border-radius:14px;background:linear-gradient(135deg,rgba(20,13,7,.97),rgba(35,24,13,.97));box-shadow:0 12px 40px rgba(0,0,0,.55);color:#f4e4c4;font-family:"Songti SC","Noto Serif SC",Georgia,serif;text-align:left;line-height:1.55;}'
      + '#fdGuide.fd-top{top:8px;bottom:auto;width:min(680px,calc(100vw - 32px));}'
      + '#fdGuide .fd-kicker{font-family:ui-sans-serif,system-ui,"PingFang SC",sans-serif;font-size:10px;letter-spacing:.16em;color:#c9a061;text-transform:uppercase;margin-bottom:2px;}'
      + '#fdGuide .fd-title{font-size:18px;font-weight:700;color:#ffe4ad;margin:0 0 4px;line-height:1.35;}'
      + '#fdGuide .fd-text{font-size:14px;color:#f3e2c2;white-space:pre-line;margin:0;}'
      + '#fdGuide .fd-text b{color:#ffe4ad;}'
      + '#fdHighlight{position:fixed;z-index:2147482600;pointer-events:none;display:none;border:2px solid #ffd58a;border-radius:10px;box-shadow:0 0 0 3px rgba(255,213,138,.22),0 0 24px rgba(255,190,90,.45);animation:fdPulse 1.4s ease-in-out infinite;}'
      + '@keyframes fdPulse{0%,100%{box-shadow:0 0 0 3px rgba(255,213,138,.22),0 0 16px rgba(255,190,90,.32);}50%{box-shadow:0 0 0 5px rgba(255,213,138,.10),0 0 30px rgba(255,190,90,.58);}}'
      + '@media (max-width:720px){#fdGuide{width:calc(100vw - 16px);bottom:10px;padding:10px 13px;}#fdGuide .fd-title{font-size:16px;}#fdGuide .fd-text{font-size:13px;}}';
    document.head.appendChild(s);
  }

  function ensureUi() {
    injectStyle();
    if (!coach) {
      coach = document.createElement('div');
      coach.id = 'fdGuide';
      coach.setAttribute('aria-live', 'polite');
      document.body.appendChild(coach);
    }
    if (!highlight) {
      highlight = document.createElement('div');
      highlight.id = 'fdHighlight';
      highlight.setAttribute('aria-hidden', 'true');
      document.body.appendChild(highlight);
    }
  }

  function positionHighlight() {
    if (!highlight) return;
    var t = state.highlightTarget;
    if (!t || !document.body.contains(t) || !visible(t)) {
      highlight.style.display = 'none';
      return;
    }
    var r = t.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) {
      highlight.style.display = 'none';
      return;
    }
    highlight.style.display = 'block';
    highlight.style.left = Math.max(2, r.left - 4) + 'px';
    highlight.style.top = Math.max(2, r.top - 4) + 'px';
    highlight.style.width = Math.max(8, r.width + 8) + 'px';
    highlight.style.height = Math.max(8, r.height + 8) + 'px';
  }

  function showGuide(key, kicker, title, text, target, top) {
    ensureUi();
    if (key === state.lastGuideKey && coach.style.display === 'block') {
      state.highlightTarget = target || null;
      positionHighlight();
      return;
    }
    state.lastGuideKey = key;
    state.highlightTarget = target || null;
    coach.className = top ? 'fd-top' : '';
    coach.innerHTML = '<div class="fd-kicker">' + esc(kicker) + '</div>'
      + '<div class="fd-title">' + esc(title) + '</div>'
      + '<div class="fd-text">' + esc(text) + '</div>';
    coach.style.display = 'block';
    state.coachShown = true;
    positionHighlight();
  }
  function hideGuide() {
    if (coach) coach.style.display = 'none';
    if (highlight) highlight.style.display = 'none';
    state.coachShown = false;
    state.lastGuideKey = '';
    state.highlightTarget = null;
  }

  /* ---------- 开头说明 ---------- */
  function showIntro() {
    window.DiplomatTour.runCustom([
      {
        title: '这一局，由你亲手来打',
        text: '这次不会自动播放。选哪张卡、报价板里填什么、投票、点事件卡、在哪里找暗线，都由你点；我只在下方提示下一步。',
        primary: '知道了',
        skipLabel: '退出示范'
      },
      {
        title: '固定剧本怎么走',
        text: '每一轮都用『表明立场』，按剧本改当前条款的报价；遇到突发事件卡，先看完再点「继续谈判」；第一条表决通过后，我会带你去右侧『外交渠道』。',
        primary: '继续',
        skipLabel: '退出示范'
      },
      {
        title: '现在开始',
        text: '先看左侧『表明立场』卡。点它，再点右下角金色报价按钮。完成后，下面会有下一步提示。',
        primary: '开始这一局',
        skipLabel: '退出示范'
      }
    ], {
      onFinish: function () {
        state.introDone = true;
        poll();
      },
      onCancel: function () {
        window.__fullDemoBusy = false;
      }
    });
    state.introDone = false;
    state.channelVisited = false;
    state.endedAt = 0;
    state.endOverlayShown = false;
    state.lastGuideKey = '';
  }

  function showLegacyNotice() {
    window.DiplomatTour.runCustom([
      {
        title: '这是旧的自动回放链接',
        text: '上一版把固定剧本做成了自动播放，没有选牌环节。现在改成「你亲手选牌、我在旁边指路」的参与局。点下面重新开一局。',
        primary: '重新开一局',
        skipLabel: '留在这里'
      }
    ], {
      onFinish: function () { start(); }
    });
  }

  /* ---------- 状态判断 ---------- */
  function selectedCard(n) {
    var root = document.getElementById('strategyCards');
    if (!root) return null;
    return root.querySelector('.strategy-card.selected');
  }
  function eventOpen() {
    return visible(q('.ec-overlay.open'));
  }
  function ballotLayer() {
    return q('#ebBallotLayer.open');
  }
  function ballotHasContinue() {
    var layer = ballotLayer();
    if (!layer) return false;
    var f = layer.querySelector('iframe');
    try {
      if (!f || !f.contentDocument) return false;
      var btns = f.contentDocument.querySelectorAll('button');
      for (var i = 0; i < btns.length; i++) {
        if (String(btns[i].textContent || '').replace(/\s+/g, '').indexOf('继续') >= 0) return true;
      }
    } catch (e) { /* ignore */ }
    return false;
  }
  function appModal() {
    var m = q('#modalOverlay.open');
    if (!m) return null;
    return m;
  }
  function modalText(m) { return m ? String(m.textContent || '') : ''; }
  function isEndModal(m) { return !!m && /本场谈判已结束/.test(modalText(m)); }
  function isQuoteBoard(m) { return !!m && /本轮报价板/.test(modalText(m)); }
  function channelLayer() { return q('#icLayer.open'); }
  function signModal() {
    var m = q('#ebModalBackdrop');
    if (!m) return null;
    var cs = window.getComputedStyle ? window.getComputedStyle(m) : null;
    if (!cs || cs.display === 'none' || cs.visibility === 'hidden') return null;
    return m;
  }
  function firstClausePassed(s) {
    return !!(s && s.clause && s.clause.states && s.clause.states[0] && s.clause.states[0].status === 'passed');
  }
  function viewerVoted(s) {
    var cur = currentClause(s);
    if (!cur) return false;
    var votes = cur.votes || {};
    return !!votes[s.viewer || PLAYER];
  }

  function guideForQuote(s, modal) {
    var cur = currentClause(s);
    if (!cur) { hideGuide(); return; }
    var name = cur.name;
    var fixed = FIXED[name];
    if (!fixed) { hideGuide(); return; }
    var board = modal.querySelector('.quote-board') || modal;
    var stance = findGlide(board, name + '我方立场');
    var quote = findGlide(board, name + '我方报价');
    var numeric = null;
    var numericInputs = board.querySelectorAll('input[data-kind="numeric"]');
    for (var i = 0; i < numericInputs.length; i++) {
      if (numericInputs[i].getAttribute('data-clause') === name) numeric = numericInputs[i];
    }
    var submit = findButton(modal, '提交本轮');

    var stanceOk = stance && glideLabel(stance).indexOf('提出修改') >= 0;
    var quoteOk = false;
    if (fixed.kind === 'numeric') {
      quoteOk = !!numeric && Number(String(numeric.value || '').trim()) === Number(fixed.label);
    } else {
      // glideLabel() removes whitespace；这里的比对也要用去空格后的标签。
      quoteOk = !!quote && glideLabel(quote).indexOf(String(fixed.label).replace(/\s+/g, '')) >= 0;
    }

    if (!stanceOk) {
      showGuide('quote:' + name + ':stance', '固定剧本 · 本轮报价', '第 1 步：改『我方立场』',
        '在【' + name + '】这一行，把『我方立场』改成【提出修改】。\n改好后，提示会自动走到下一步。',
        stance, true);
      return;
    }
    if (!quoteOk) {
      var qt = fixed.kind === 'numeric' ? numeric : quote;
      var text = fixed.kind === 'numeric'
        ? '在【' + name + '】的『我方报价』输入框里填【' + fixed.label + '】。'
        : '把【' + name + '】的『我方报价』改成【' + fixed.label + '】。';
      showGuide('quote:' + name + ':quote', '固定剧本 · 本轮报价', '第 2 步：改『我方报价』',
        text + '\n只改当前这一条，其他条款先别动。',
        qt, true);
      return;
    }
    showGuide('quote:' + name + ':submit', '固定剧本 · 本轮报价', '第 3 步：提交本轮',
      '这一条已经填好。现在点【提交本轮】。',
      submit, true);
  }

  function guideForTurn(s) {
    // 第一次条款通过后，先暂停出牌，带玩家找到并打开外交渠道。
    if (!state.channelVisited && firstClausePassed(s)) {
      var card = q('#situationPanel .ic-card') || q('#situationPanel .channel-preview') || q('#situationPanel');
      showGuide('channel', '中途任务 · 找到暗线', '去右侧打开『外交渠道』',
        '看右侧栏『外交渠道』，点【非正式沟通】卡片（1/1）。\n里面左边是「查看邀请 / 发出邀请 / 暗线历史」，默认停在「发出邀请」。看完按 Esc 或点「返回公开会场」回来，我们继续出牌。',
        card, false);
      return true;
    }

    var modal = appModal();
    if (isEndModal(modal)) {
      var endBtn = findButton(modal, '查看复盘') || modal.querySelector('#modalActions .solid-button');
      showGuide('end-app', '谈判结束', '点【查看复盘】',
        '本场谈判已经结束。点【查看复盘】，看这一局的评分、条款覆盖和关键节点。',
        endBtn, false);
      return true;
    }
    if (isQuoteBoard(modal)) {
      guideForQuote(s, modal);
      return true;
    }
    if (modal) {
      // 其它弹层（例如输入框/确认框）：留出空间，不抢操作。
      hideGuide();
      return true;
    }

    var card0 = selectedCard();
    if (card0 && card0.getAttribute('data-strategy-id') === 'declare_position') {
      var fab = q('.report-fab');
      showGuide('turn:fab', '现在轮到你 · 报价', '打开报价板',
        '「表明立场」已经选中。点右下角金色【报价】按钮，打开本轮报价板。',
        fab, false);
      return true;
    }
    if (card0) {
      showGuide('turn:wrongcard', '现在轮到你 · 选牌', '改选『表明立场』',
        '这一轮固定用『表明立场』。请在左边重新点第一张【表明立场】卡。',
        q('.strategy-card[data-strategy-id="declare_position"]'), false);
      return true;
    }
    showGuide('turn:card', '现在轮到你 · 选牌', '先点【表明立场】卡',
      '看左侧行动卡列表，点第一张【表明立场】。点完，再按提示点报价按钮。',
      q('.strategy-card[data-strategy-id="declare_position"]'), false);
    return true;
  }

  function poll() {
    if (!state.introDone) return;
    var s = rawState();
    if (!s) return;

    // 外交渠道页面打开时，收起引导，让玩家自己看。
    if (channelLayer()) {
      state.channelVisited = true;
      hideGuide();
      return;
    }

    if (ballotLayer()) {
      if (ballotHasContinue()) {
        showGuide('ballot:continue', '投票已提交', '点投票页里的【继续】',
          '本条款表决结果已经出来。点投票页里的【继续】，进入下一条款。', null, false);
      } else if (viewerVoted(s)) {
        showGuide('ballot:waiting', '投票已提交', '等待表决结算',
          '票已经提交。等投票页显示结果后，再点【继续】。', null, false);
      } else {
        showGuide('ballot:vote', '轮到你投票', '投票页：点赞同，再提交',
          '本条款在表决。先在投票页点【赞同】，再点【提交投票】。固定剧本选择赞成。', null, false);
      }
      return;
    }

    if (eventOpen()) {
      showGuide('event', '突发事件卡', '先看事件，再点【继续谈判】',
        '这张事件卡是真实发生的。看完后点它的【继续谈判】按钮；我不会替你翻。',
        q('.ec-continue'), false);
      return;
    }

    var sm = signModal();
    if (sm) {
      if (findButton(sm, '签署协议')) {
        showGuide('sign', '最终协议签署', '现在签署协议',
          '全部条款已结算。点【签署协议】，其它席位会由系统继续完成签署。',
          q('#ebModalBackdrop [data-eb-sign="yes"]'), false);
        return;
      }
      if (findButton(sm, '赞成')) {
        showGuide('fallback-vote', '轮到你投票', '点【赞成】',
          '点【赞成】提交本条款的表决。', q('#ebModalBackdrop [data-eb-vote="yes"]'), false);
        return;
      }
    }

    var m = appModal();
    if (isEndModal(m)) {
      var endBtn = findButton(m, '查看复盘') || m.querySelector('#modalActions .solid-button');
      showGuide('end-app', '谈判结束', '点【查看复盘】',
        '本场谈判已经结束。点【查看复盘】，看这一局的评分、条款覆盖和关键节点。',
        endBtn, false);
      return;
    }
    if (isQuoteBoard(m)) {
      guideForQuote(s, m);
      return;
    }
    if (m) { hideGuide(); return; }

    if (s.status === 'ended' || s.phase === 'ended') {
      if (!state.endedAt) state.endedAt = Date.now();
      hideGuide();
      if (!state.endOverlayShown && Date.now() - state.endedAt > 1600) {
        state.endOverlayShown = true;
        window.DiplomatTour.runCustom([
          {
            title: '本场谈判已结束',
            text: '这一局由你亲手打完。点【查看复盘】，查看结果、评分、条款覆盖和关键节点。',
            primary: '查看复盘',
            skipLabel: '退出示范'
          }
        ], {
          onFinish: function () {
            var report = new URL('../loading page/loading.html', location.href).href + location.search;
            location.replace(report);
          }
        });
      }
      return;
    }
    state.endedAt = 0;

    if (s.turn && s.turn.is_my_turn && s.clause && s.clause.clause_phase === 'negotiating') {
      guideForTurn(s);
      return;
    }

    // 等待 AI 席位推进（事件卡、投票页、报价板都会先被上面的分支拦住）。
    if (s.turn && s.turn.current && !s.turn.is_my_turn) {
      showGuide('wait', '对手正在按规则回应', '稍等一下',
        '对手席位正在行动。轮到你时，我会直接提示该点哪张卡。', null, false);
      return;
    }
    if (s.clause && s.clause.clause_phase === 'voting') {
      showGuide('vote-wait', '投票阶段', '等待投票页',
        '投票页马上打开。', null, false);
      return;
    }
    hideGuide();
  }

  function boot() {
    if (!FULL || !IS_TABLE) return;
    waitFor(function () {
      return window.DiplomatTour && q('.app-shell') && q('#roundNumber') && rawState();
    }, 30000).then(function (ok) {
      if (!ok) return;
      // 给 app 一个初始渲染的窗口。
      setTimeout(function () {
        if (LEGACY_AUTO) showLegacyNotice();
        else {
          showIntro();
          if (!state.timer) state.timer = setInterval(poll, 250);
        }
      }, 600);
    });
  }

  window.DiplomatFullDemo = {
    start: start,
    active: function () { return !!window.__fullDemoActive; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

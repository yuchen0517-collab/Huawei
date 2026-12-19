/* ================================================================
   Diplomat · 引擎桥接层（最新多边谈判页）
   ================================================================
   做什么：
     1. 只在本页带 ?session=<uuid> 时启用（demo=1 / 本地 mock 不碰）。
     2. 把 app.js 发出的老口径行动请求改成引擎 3.1 的 /action 契约：
        · 补 target_party_id（发言对象）
        · offer_patch 去掉与当前文本相同的条款
        · 按服务端 available_cards 选 action_type / card_payload
        · 多边没有主对手报价时，把 counter_offer 回退成 offer
     3. 多边逐席推进：玩家 /action 后引擎只推进自己这一席，
        其余 AI 席位要连续 /auto_step 到「轮到玩家 / 轮到玩家投票签署 / 终局」。
        这里在 fetch 层把最终局面一次性还给 app.js，渲染路径不动。
     4. 把多边 offers 汇总成 app.js 认的 opponent_offer（取最新的一份），
        让报价板、反报价校验能看见其它席位。
     5. 暴露 window.__engineBridge 给 engine-controls.js 做表决/签署/动议。

   不碰状态文件、不写 localStorage 对局数据，所有结论以服务端投影为准。
   ================================================================ */
(function () {
  "use strict";

  if (window.__diplomatEngineBridge) return;

  var query = new URLSearchParams(window.location.search);
  var sessionId = query.get("session");
  if (!sessionId || query.get("demo") === "1" || sessionId === "demo-replay") return;

  var api = window.__diplomat;
  if (!api || !api.store) return;

  var base = String(window.__DIPLOMAT_API_BASE || query.get("api") || ((location.protocol === "https:" ? "https:" : "http:") + "//" + (location.hostname || "127.0.0.1") + ":8765")).replace(/\/+$/, "");
  var playMode = query.get("mode") === "auto" ? "auto" : "join";
  var origFetch = window.fetch.bind(window);
  var notifyTimer = 0;
  var resumeTimer = 0;
  var pumpBusy = false;

  function storeState() {
    return api.store && api.store.state ? api.store.state : null;
  }

  function serverState() {
    var ui = storeState();
    return ui && ui.server ? ui.server : null;
  }

  function viewerOf(st) {
    var ui = storeState();
    return (st && st.viewer) || (ui && ui.viewer) || query.get("player") || "";
  }

  function seatLabel(st, id) {
    var seats = (st && st.seats) || [];
    for (var i = 0; i < seats.length; i++) {
      if (seats[i] && seats[i].party_id === id) return seats[i].label || id;
    }
    return id || "";
  }

  /* 多边服务端下发的 offers 是 per-seat 的。app.js 的报价板 / 反报价判定
     只认 my_offer / opponent_offer，这里挑「其它席位里版本最高的一份」补上去。
     只在内存里改投影副本，不改变服务端语义；原始 offers 仍然原样保留。 */
  function clauseTotalRounds(st) {
    var flow = st && st.clause;
    var clauses = Number(flow && flow.total);
    var perClause = Number(flow && flow.max_rounds_per_clause);
    if (!Number.isFinite(clauses) || clauses <= 0) return 0;
    if (!Number.isFinite(perClause) || perClause <= 0) return 0;
    return clauses * perClause;
  }

  function enrichServerState(st) {
    if (!st || typeof st !== "object") return st;
    /* 逐条款局的整局轮次上限是「条款数 × 每条款上限」（5 只是上限，可提前冻结）。
       app.js 用 scenario.max_rounds 当顶栏分母、终局轮次判定，案例包里的旧原值
       （六方 8）会让逐条款局在第 9 轮被误判成轮次耗尽。只在投影副本上改成
       逐条款总轮次；服务端 /state 的原字段不变。 */
    var totalRounds = clauseTotalRounds(st);
    if (totalRounds && st.scenario && typeof st.scenario === "object") {
      st.scenario.max_rounds = totalRounds;
    }
    var viewerId = viewerOf(st);
    var offers = st.offers;
    if (offers && typeof offers === "object" && viewerId) {
      if (offers[viewerId]) st.my_offer = offers[viewerId];
      var best = null;
      Object.keys(offers).forEach(function (party) {
        if (party === viewerId) return;
        var view = offers[party];
        if (!view || typeof view !== "object") return;
        var count = view.offers && typeof view.offers === "object" ? Object.keys(view.offers).length : 0;
        if (!count) return;
        var version = Number(view.version) || 0;
        if (!best || version > best.version) {
          best = { version: version, offers: view.offers };
        }
      });
      if (best) st.opponent_offer = best;
    }
    return st;
  }

  function anyOtherOffer(st, viewerId) {
    var offers = st && st.offers;
    if (!offers) return false;
    return Object.keys(offers).some(function (party) {
      if (party === viewerId) return false;
      var view = offers[party];
      return !!(view && view.offers && Object.keys(view.offers).length);
    });
  }

  function clauseCurrent(st, name) {
    var list = st && st.clause && Array.isArray(st.clause.states) ? st.clause.states : [];
    for (var i = 0; i < list.length; i++) {
      if (list[i] && list[i].name === name) return list[i].draft_value;
    }
    return undefined;
  }

  function sameValue(st, name, a, b) {
    if (a === b) return true;
    if (a == null || b == null) return false;
    var defs = (st && st.clauses) || [];
    var def = null;
    for (var i = 0; i < defs.length; i++) {
      if (defs[i] && defs[i].name === name) { def = defs[i]; break; }
    }
    if (def && def.type === "numeric") {
      var na = Number(a), nb = Number(b);
      return Number.isFinite(na) && Number.isFinite(nb) && na === nb;
    }
    return String(a) === String(b);
  }

  function cleanPatch(st, patch) {
    var out = {};
    Object.keys(patch || {}).forEach(function (name) {
      var entry = patch[name];
      if (entry == null) return;
      var value = entry && typeof entry === "object" && "option" in entry ? entry.option : entry;
      var now = clauseCurrent(st, name);
      if (now !== undefined && sameValue(st, name, value, now)) return;
      out[name] = entry;
    });
    return out;
  }

  /* app.js 的 Vn() 按本地卡池的第一种 action_type / 固定开头组装请求。
     这里按服务端 available_cards 修正，避免卡到引擎 400。 */
  function adaptAction(input) {
    var body = Object.assign({}, input || {});
    var ui = storeState();
    var st = (ui && ui.server) || {};
    if (!st.session_id) return body;

    var viewerId = viewerOf(st);
    var seats = st.seats || [];
    var ids = seats.map(function (seat) { return seat.party_id; });

    var target = ui && ui.targetParty ? ui.targetParty : null;
    if (!target || target === viewerId || ids.indexOf(target) < 0) target = null;
    body.target_party_id = target;

    if (body.offer_patch && typeof body.offer_patch === "object" && !Array.isArray(body.offer_patch)) {
      var cleaned = cleanPatch(st, body.offer_patch);
      if (Object.keys(cleaned).length) body.offer_patch = cleaned;
    }

    var card = null;
    if (body.card_id) {
      card = (st.available_cards || []).filter(function (item) {
        return item && item.id === body.card_id;
      })[0] || null;
    }

    if (card) {
      var types = Array.isArray(card.action_types) ? card.action_types : [];
      var payloadKind = (card.payload && card.payload.kind)
        || (card.quote_board ? "offer_patch" : "statement");
      var hasOther = anyOtherOffer(st, viewerId);

      if (payloadKind === "offer_patch") {
        var type = body.action_type;
        if (type === "counter_offer" && !hasOther && types.indexOf("offer") >= 0) {
          type = "offer";
        } else if (["offer", "counter_offer", "conditional_exchange", "final_offer"].indexOf(type) < 0) {
          if (types.indexOf("final_offer") >= 0) type = "final_offer";
          else if (types.indexOf("counter_offer") >= 0 && hasOther) type = "counter_offer";
          else if (types.indexOf("offer") >= 0) type = "offer";
          else if (types.indexOf("conditional_exchange") >= 0) type = "conditional_exchange";
          else if (types.length) type = types[0];
        }
        body.action_type = type;
      } else if (types.length && types.indexOf(body.action_type) < 0) {
        body.action_type = types[0];
      }

      if (payloadKind === "probe") {
        /* 发言对象 = 全场时 target 为 null：不写 card_payload.target，
           由服务端按「对全场试探」记账；不能再回填成第一个其他席位。 */
        var payload = {};
        if (target) payload.target = target;
        var clause = (st.open_issues || [])[0];
        if (clause) payload.clause = clause;
        if (Object.keys(payload).length) body.card_payload = payload;
        else delete body.card_payload;
      } else if (payloadKind === "procedure") {
        body.card_payload = { option: (card.name || "") + "：" + (body.public_message || "程序性动议") };
      } else if (payloadKind === "commitment") {
        body.card_payload = { text: body.public_message || "我方愿在现有共同文本基础上继续磋商。" };
      } else if (payloadKind === "statement") {
        body.card_payload = { text: body.public_message || "我方就当前文本作出说明。" };
      }
    }

    if (body.action_type === "hold") body.action_type = "statement";
    if (body.action_type === "exit") body.action_type = "walk_away";
    if (body.action_type === "final") body.action_type = "final_offer";
    return body;
  }

  function needsPlayerInput(st) {
    if (!st || st.status !== "active") return true;
    var flow = st.clause || {};
    var phase = flow.clause_phase;
    if (phase === "voting") {
      var states = Array.isArray(flow.states) ? flow.states : [];
      var open = null;
      for (var i = 0; i < states.length; i++) {
        if (states[i] && states[i].status === "voting") { open = states[i]; break; }
      }
      if (!open) return true;
      var votes = open.votes || {};
      var viewer = viewerOf(st);
      var actors = Array.isArray(st.actors) && st.actors.length
        ? st.actors
        : ((st.seats || []).map(function (seat) { return seat && seat.party_id; }).filter(Boolean));
      /* 冻结开票后先让其余 AI 席位把票投完，再由玩家投自己那一票；
         这样投票页打开时逐席状态已经是服务端真实票面，而不是一张空票。
         /auto_step 在表决期只代 AI 席位投票，不会替玩家投票。 */
      for (var j = 0; j < actors.length; j++) {
        if (actors[j] !== viewer && !votes[actors[j]]) return false;
      }
      return !votes[viewer];
    }
    if (phase === "final_review" || phase === "signing") {
      var signing = flow.signing || {};
      var pending = Array.isArray(signing.pending) ? signing.pending : [];
      return pending.indexOf(viewerOf(st)) >= 0;
    }
    if (phase === "terminal") return true;
    if (st.turn) return !!st.turn.is_my_turn;
    return true;
  }

  /* ---------- 推进闸门：开局简报 / 角色卡、突发事件卡 ----------
     这些浮层是给玩家看的，浮层还在时 AI 席位不能继续 /auto_step；
     关掉浮层（简报 / 角色卡两屏走完、事件卡点「继续谈判」）后自动续推。 */

  function introOpen() {
    return !!document.getElementById("diplomat-intro");
  }

  function eventCardOpen() {
    var overlay = document.querySelector(".ec-overlay");
    if (!overlay) return false;
    /* close() 先摘 open、240ms 后才摘 closing；排队中的下一张卡此时
       aria-hidden 还没写回 true，三条都认，避免在两张卡之间抢跑。 */
    if (overlay.classList.contains("open") || overlay.classList.contains("closing")) return true;
    return overlay.getAttribute("aria-hidden") === "false";
  }

  function progressionBlocked() {
    return introOpen() || eventCardOpen();
  }

  function eventKeyOf(event) {
    if (!event || typeof event !== "object") return "";
    return String(event.id || "") + "|" + String(event.round == null ? 0 : event.round) + "|" + String(event.title || "");
  }

  /* 已经画到界面上的事件键；null = 还没和第一份状态对齐（与 app.js 的
     syncEventCards 基线同口径，重连时不把历史事件重放一遍）。 */
  var shownEventKeys = null;

  function eventKeyMap(events) {
    var map = {};
    (Array.isArray(events) ? events : []).forEach(function (event) {
      var key = eventKeyOf(event);
      if (key) map[key] = true;
    });
    return map;
  }

  function hasUnshownEvents(st) {
    if (!shownEventKeys) return false;
    var events = st && Array.isArray(st.events) ? st.events : [];
    for (var i = 0; i < events.length; i++) {
      var key = eventKeyOf(events[i]);
      if (key && !shownEventKeys[key]) return true;
    }
    return false;
  }

  function scheduleResume(delay) {
    var wait = typeof delay === "number" ? delay : 220;
    if (resumeTimer) {
      if (wait > 0) return;
      window.clearTimeout(resumeTimer);
    }
    resumeTimer = window.setTimeout(function () {
      resumeTimer = 0;
      resumeTick();
    }, wait);
  }

  /* 浮层退场后接着推进；轮到玩家 / 已终局时自然停住。 */
  function resumeTick() {
    if (playMode !== "join") return;
    if (pumpBusy) {
      scheduleResume(120);
      return;
    }
    var st = serverState();
    if (!st || st.status !== "active") return;
    if (needsPlayerInput(st)) return;
    if (progressionBlocked() || hasUnshownEvents(st)) {
      scheduleResume();
      return;
    }
    settle(st).then(function (finalState) {
      var latest = serverState() || finalState;
      if (latest && latest.status === "active" && !needsPlayerInput(latest)) scheduleResume();
    }, function () {
      scheduleResume();
    });
  }

  /* 串行推进 AI 席位；只在「当前不需要玩家输入」时调用 /auto_step。
     事件卡一出现就停下，先把这一手局面交给界面弹卡；卡关掉后由
     scheduleResume 接着推进。 */
  function pump(state) {
    if (!state || playMode !== "join") return Promise.resolve(state);
    if (pumpBusy) {
      scheduleResume(120);
      return Promise.resolve(enrichServerState(state));
    }
    pumpBusy = true;
    return pumpInner(state).then(function (result) {
      pumpBusy = false;
      return result;
    }, function (error) {
      pumpBusy = false;
      throw error;
    });
  }

  function pumpInner(state) {
    var cur = state;
    var guard = 0;

    function step() {
      if (!cur || cur.status !== "active" || guard >= 150) return Promise.resolve(enrichServerState(cur));
      /* 有还没弹给玩家看的事件卡：停在当前局面，让界面先弹卡。 */
      if (hasUnshownEvents(cur)) {
        scheduleResume(280);
        return Promise.resolve(enrichServerState(cur));
      }
      /* 简报 / 角色卡 / 事件卡还挡在前面。 */
      if (progressionBlocked()) {
        scheduleResume();
        return Promise.resolve(enrichServerState(cur));
      }
      if (needsPlayerInput(cur)) return Promise.resolve(enrichServerState(cur));
      guard += 1;
      return origFetch(base + "/session/" + encodeURIComponent(sessionId) + "/auto_step", {
        method: "POST",
        headers: { "Content-Type": "application/json" }
      }).then(function (res) {
        return res.json().catch(function () { return null; }).then(function (data) {
          if (!res.ok || !data || !data.session_id) return enrichServerState(cur);
          enrichServerState(data);
          cur = data;
          return step();
        });
      }).catch(function () {
        return enrichServerState(cur);
      });
    }
    return step();
  }

  function withViewer(path) {
    var viewer = viewerOf(serverState());
    if (!viewer) return path;
    return path + (path.indexOf("?") === -1 ? "?" : "&") + "viewer=" + encodeURIComponent(viewer);
  }

  function rawJson(path, options) {
    options = options || {};
    var init = {
      method: options.method || "GET",
      headers: Object.assign({ "Content-Type": "application/json" }, options.headers || {})
    };
    if (options.body !== undefined) init.body = JSON.stringify(options.body);
    return origFetch(base + path, init).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        return { ok: res.ok, status: res.status, data: data };
      });
    }).catch(function (error) {
      return {
        ok: false,
        status: 0,
        data: { error: "NETWORK_ERROR", detail: "连不上后端（" + base + "），请确认 api.py 已启动。" }
      };
    });
  }

  async function settle(state) {
    var finalState = await pump(state);
    if (finalState) {
      enrichServerState(finalState);
      api.applyState(finalState);
      if (finalState.status === "ended" && typeof api.finalize === "function") {
        try { api.finalize(); } catch (error) { /* ignore */ }
      }
    }
    return finalState;
  }

  async function refresh() {
    var out = await rawJson(withViewer("/session/" + encodeURIComponent(sessionId) + "/state"), { method: "GET" });
    if (out.ok && out.data && out.data.session_id) return settle(out.data);
    return null;
  }

  function clientId(prefix) {
    return prefix + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6);
  }

  function vote(value, ballotId) {
    var st = serverState() || {};
    return rawJson(withViewer("/session/" + encodeURIComponent(sessionId) + "/vote"), {
      method: "POST",
      body: {
        party_id: viewerOf(st),
        vote: value,
        ballot_id: ballotId || null,
        base_version: st.version,
        client_action_id: clientId("vote")
      }
    });
  }

  function sign(agree) {
    var st = serverState() || {};
    return rawJson(withViewer("/session/" + encodeURIComponent(sessionId) + "/sign"), {
      method: "POST",
      body: {
        party_id: viewerOf(st),
        base_version: st.version,
        agree: agree !== false,
        client_action_id: clientId("sign")
      }
    });
  }

  function motion() {
    var st = serverState() || {};
    return rawJson(withViewer("/session/" + encodeURIComponent(sessionId) + "/clause/motion"), {
      method: "POST",
      body: { party_id: viewerOf(st) }
    });
  }

  function sideTalk(body) {
    return rawJson(withViewer("/session/" + encodeURIComponent(sessionId) + "/side_talk"), {
      method: "POST",
      body: body
    });
  }

  function dispatchState() {
    try {
      window.dispatchEvent(new CustomEvent("diplomat:engine-state", {
        detail: { state: serverState() }
      }));
    } catch (error) { /* ignore */ }
  }

  function scheduleNotify() {
    if (notifyTimer) return;
    notifyTimer = window.setTimeout(function () {
      notifyTimer = 0;
      dispatchState();
    }, 0);
  }

  /* 包装 store.applyServerState：进入 UI 前先汇总多边报价，应用后通知控制层。 */
  var originalApply = api.store.applyServerState.bind(api.store);
  api.store.applyServerState = function (raw) {
    enrichServerState(raw);
    var previousEvents = shownEventKeys;
    originalApply(raw);
    var appliedEvents = (api.store.state && api.store.state.events) || (raw && raw.events) || [];
    var nextEvents = eventKeyMap(appliedEvents);
    shownEventKeys = nextEvents;
    var freshEvents = false;
    if (previousEvents) {
      Object.keys(nextEvents).forEach(function (key) {
        if (!previousEvents[key]) freshEvents = true;
      });
    }
    if (
      playMode === "join" && raw && raw.status === "active" &&
      !needsPlayerInput(raw) && (freshEvents || progressionBlocked())
    ) {
      scheduleResume(freshEvents ? 280 : 220);
    }
    scheduleNotify();
    return raw;
  };

  /* fetch 包装：适配 /action，并在 /action、/state 后自动推进 AI 席位。 */
  function isSessionCall(url) {
    return typeof url === "string" && url.indexOf(base + "/session/") === 0;
  }

  window.fetch = function (input, init) {
    var url = typeof input === "string" ? input : (input && input.url) || "";
    if (!isSessionCall(url)) return origFetch(input, init);

    var method = String((init && init.method) || (input && input.method) || "GET").toUpperCase();
    var targetUrl = withViewer(url);
    var nextInit = init;

    if (method === "POST" && /\/action(\?|$)/.test(url) && nextInit && typeof nextInit.body === "string") {
      try {
        nextInit = Object.assign({}, nextInit, {
          body: JSON.stringify(adaptAction(JSON.parse(nextInit.body)))
        });
      } catch (error) { /* 原样发送，让服务端报错 */ }
    }

    return origFetch(targetUrl, nextInit).then(function (res) {
      if (!res.ok) return res;
      var isAction = method === "POST" && /\/action(\?|$)/.test(url);
      var isState = method === "GET" && /\/state(\?|$)/.test(url);
      if (!isAction && !isState) return res;
      return res.clone().json().then(function (data) {
        if (!data || !data.session_id) return res;
        enrichServerState(data);
        var finish = function (finalState) {
          return new Response(JSON.stringify(finalState), {
            status: res.status,
            statusText: res.statusText,
            headers: { "Content-Type": "application/json" }
          });
        };
        if (playMode === "join" && data.status === "active") {
          return pump(data).then(finish);
        }
        return finish(data);
      }).catch(function () {
        return res;
      });
    });
  };

  window.__engineBridge = {
    sessionId: sessionId,
    base: base,
    playMode: playMode,
    state: serverState,
    viewer: function () { return viewerOf(serverState()); },
    seatLabel: function (id) { return seatLabel(serverState(), id); },
    request: rawJson,
    withViewer: withViewer,
    pump: pump,
    needsPlayerInput: needsPlayerInput,
    settle: settle,
    refresh: refresh,
    vote: vote,
    sign: sign,
    motion: motion,
    sideTalk: sideTalk,
    blocked: progressionBlocked,
    hasUnshownEvents: hasUnshownEvents,
    adaptAction: adaptAction,
    enrich: enrichServerState,
    onState: function (fn) {
      window.addEventListener("diplomat:engine-state", function (event) {
        fn(event && event.detail ? event.detail.state : null);
      });
    }
  };

  /* 初始局面在脚本加载前可能已经回来了：补一次汇总 + 渲染；
     若恢复的会话停在 AI 席位 / 表决前，接着推进。 */
  var bootTries = 0;
  function bootCheck() {
    var st = serverState();
    if (!st) {
      if (bootTries++ < 48) window.setTimeout(bootCheck, 250);
      return;
    }
    enrichServerState(st);
    try { api.applyState(st); } catch (error) { /* ignore */ }
    if (st.status === "ended" && typeof api.finalize === "function") {
      try { api.finalize(); } catch (error) { /* ignore */ }
    }
    if (playMode === "join" && st.status === "active" && !needsPlayerInput(st)) settle(st);
  }
  window.setTimeout(bootCheck, 160);

  /* 两屏开场引导（简报 → 角色卡）走完时立刻接上，不用等轮询。 */
  window.addEventListener("diplomat:intro-done", function () {
    scheduleResume(0);
  });

})();

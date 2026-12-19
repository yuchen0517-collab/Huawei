/* ================================================================
   Diplomat · 引擎控制层（表决 / 签署 / 条款动议）
   ================================================================
   依赖 engine-bridge.js（window.__engineBridge）与 app.js 暴露的
   window.__diplomat.store / applyState / finalize。

   多边逐条款流程里有两段没有「回合」：条款表决（/vote）与最终协议
   签署（/sign）。app.js 没有这两张界面，这里补上，并且只在
   「当前需要玩家表态」时弹层；其它席位（AI）由 bridge 用 /auto_step
   推进完，再交回 app.js 渲染。

   不给按钮挂 data-action，避开 app.js 的全局点击分发。
   ================================================================ */
(function () {
  "use strict";

  var bridge = window.__engineBridge;
  var api = window.__diplomat;
  if (!bridge || !api || !api.store) return;
  if (window.__engineControls) return;

  var STYLE_ID = "eb-controls-style";
  var modalEl = null;
  var modalKey = "";
  var modalBusy = false;
  var currentState = null;
  var noticeTimer = 0;
  var pumping = false;
  var lastClauseIndex = null;
  var clauseTransitionNodes = [];

  /* 条款表决弹层直接装 UI/投票页.html：目录版牌桌在子目录里（../投票页.html），
     UI 根目录的 Diplomat-单文件版.html 产物则同级（投票页.html）。
     投票页只做展示与选择，/vote 仍由本文件走 bridge 提交；父页负责把
     服务端局面推进投票页，并只允许提交 viewer 自己那一票。 */
  var BALLOT_PAGE = (function () {
    try {
      var path = decodeURIComponent(location.pathname || "");
      var atUiRoot = /\/Diplomat-单文件版\.html$/.test(path);
      return new URL(atUiRoot ? "投票页.html" : "../投票页.html", location.href).href;
    } catch (error) { return "../投票页.html"; }
  })();
  var BALLOT_NS = "diplomat-ballot";
  var ballotLayer = null;
  var ballotFrame = null;
  var ballotOpen = false;
  var ballotLoaded = false;
  var ballotKey = "";
  var ballotState = null;
  var ballotBusy = false;
  var ballotWatchdog = 0;
  var pendingSettleState = null;

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function stateNow() {
    return currentState || bridge.state() || {};
  }

  function seatsOf(st) {
    if (Array.isArray(st.seats) && st.seats.length) return st.seats;
    var actors = Array.isArray(st.actors) ? st.actors : [];
    return actors.map(function (id) { return { party_id: id, label: id }; });
  }

  function labelOf(st, id) {
    var seats = seatsOf(st);
    for (var i = 0; i < seats.length; i++) {
      if (seats[i] && seats[i].party_id === id) return seats[i].label || id;
    }
    return id || "";
  }

  function clauseDef(st, name) {
    var defs = Array.isArray(st.clauses) ? st.clauses : [];
    for (var i = 0; i < defs.length; i++) {
      if (defs[i] && defs[i].name === name) return defs[i];
    }
    return null;
  }

  function valueLabel(def, raw) {
    if (raw === null || raw === undefined || raw === "") return "未填写";
    if (!def) return String(raw);
    if (def.type === "numeric") {
      return String(raw) + (def.unit ? " " + def.unit : "");
    }
    var labels = def.option_labels || {};
    return labels[String(raw)] || String(raw);
  }

  function openBallot(st) {
    var flow = st.clause || {};
    if (flow.clause_phase !== "voting") return null;
    var states = Array.isArray(flow.states) ? flow.states : [];
    for (var i = 0; i < states.length; i++) {
      if (states[i] && states[i].status === "voting") return states[i];
    }
    return null;
  }

  function voteNeed(st) {
    if (!st || st.status !== "active") return null;
    var ballot = openBallot(st);
    if (!ballot) return null;
    var votes = ballot.votes || {};
    if (votes[st.viewer]) return null;
    /* 等其余 AI 席位先投完再弹投票页：bridge 会用 /auto_step 替它们表态。
       未投完时先不弹，避免玩家看到一排「未表决」或抢先提交。 */
    var seats = seatsOf(st);
    for (var i = 0; i < seats.length; i++) {
      var id = seats[i] && seats[i].party_id;
      if (id && id !== st.viewer && !votes[id]) return null;
    }
    return { kind: "vote", ballot: ballot, key: "vote:" + (ballot.ballot_id || ballot.name) };
  }

  function signNeed(st) {
    if (!st || st.status !== "active") return null;
    var flow = st.clause || {};
    if (flow.clause_phase !== "final_review" && flow.clause_phase !== "signing") return null;
    var signing = flow.signing || {};
    var pending = Array.isArray(signing.pending) ? signing.pending : [];
    if (pending.indexOf(st.viewer) < 0) return null;
    return { kind: "sign", key: "sign:" + flow.clause_phase + ":" + st.version };
  }

  /* ---------- 投票页（iframe 装 ../投票页.html） ---------- */

  function ballotModel(st, ballot) {
    ballot = ballot || openBallot(st) || {};
    var flow = st.clause || {};
    var viewer = st.viewer || bridge.viewer();
    return {
      viewer: viewer,
      seats: seatsOf(st).map(function (seat) {
        return { party_id: seat.party_id, label: seat.label || seat.party_id };
      }),
      votes: ballot.votes || {},
      /* 多边投影带 vote_tally；双边没有时让投票页按服务端 vote_rule/票面自己算展示值 */
      tally: st.vote_tally || ballot.vote_result || null,
      voteRule: st.vote_rule || {},
      ballot: {
        id: ballot.ballot_id || "",
        name: ballot.name || "",
        clause_id: ballot.clause_id || "",
        index: typeof flow.current_clause_index === "number" ? flow.current_clause_index : 0,
        total: Number(flow.total) || 0,
        draft_text: valueLabel(clauseDef(st, ballot.name), ballot.draft_value)
      },
      round: st.global_round || st.round || 1,
      clause_round: st.clause_round || 0,
      phase: flow.clause_phase || "",
      status: st.status || "",
      settled: false
    };
  }

  /* 从 /vote 响应里找刚刚结算的那张表决：它的票和结论都读服务端返回的
     clause.vote_result，不在前端重算通过线。 */
  function settledBallotModel(st, ballotId) {
    var flow = st.clause || {};
    var states = Array.isArray(flow.states) ? flow.states : [];
    var clause = null;
    var index = -1;
    for (var i = 0; i < states.length; i++) {
      var item = states[i];
      if (!item) continue;
      if (ballotId && item.ballot_id === ballotId) { clause = item; index = i; break; }
    }
    if (!clause) {
      for (var j = states.length - 1; j >= 0; j--) {
        if (states[j] && (states[j].status === "passed" || states[j].status === "not_passed")) {
          clause = states[j];
          index = j;
          break;
        }
      }
    }
    if (!clause || (clause.status !== "passed" && clause.status !== "not_passed")) return null;
    var def = clauseDef(st, clause.name);
    return {
      viewer: st.viewer || bridge.viewer(),
      seats: seatsOf(st).map(function (seat) {
        return { party_id: seat.party_id, label: seat.label || seat.party_id };
      }),
      votes: clause.votes || {},
      tally: clause.vote_result || null,
      voteRule: st.vote_rule || {},
      ballot: {
        id: clause.ballot_id || ballotId || "",
        name: clause.name || "",
        clause_id: clause.clause_id || "",
        index: index >= 0 ? index : (Number(flow.current_clause_index) || 0),
        total: Number(flow.total) || 0,
        draft_text: valueLabel(def, clause.draft_value)
      },
      round: st.global_round || st.round || 1,
      clause_round: st.clause_round || 0,
      phase: "settled",
      status: st.status || "",
      settled: true
    };
  }

  function ballotUrl() {
    try {
      var url = new URL(BALLOT_PAGE, location.href);
      url.searchParams.set("embed", "1");
      url.searchParams.set("_", String(Date.now()));
      return url.href;
    } catch (error) {
      return BALLOT_PAGE;
    }
  }

  function ensureBallotLayer() {
    injectStyles();
    if (ballotLayer) return ballotLayer;
    ballotLayer = document.createElement("div");
    ballotLayer.id = "ebBallotLayer";
    ballotLayer.className = "eb-ballot-layer";
    ballotLayer.tabIndex = -1;
    ballotLayer.setAttribute("role", "dialog");
    ballotLayer.setAttribute("aria-modal", "true");
    ballotLayer.setAttribute("aria-label", "条款表决");
    ballotLayer.setAttribute("aria-hidden", "true");
    ballotLayer.innerHTML =
      '<iframe class="eb-ballot-frame" title="投票页"></iframe>'
      + '<p class="eb-ballot-loading">正在打开投票页…</p>'
      + '<div class="eb-ballot-fail">投票页加载失败，请刷新页面后重试。</div>';
    document.body.appendChild(ballotLayer);
    ballotFrame = ballotLayer.querySelector(".eb-ballot-frame");
    ballotFrame.addEventListener("load", function () {
      if (!ballotFrame.getAttribute("src")) return;
      ballotLoaded = true;
      window.clearTimeout(ballotWatchdog);
      ballotLayer.classList.add("is-ready");
      ballotLayer.classList.remove("is-failed");
      postBallotState();
      try { ballotFrame.focus(); } catch (error) { /* ignore */ }
    });
    return ballotLayer;
  }

  function postBallot(payload) {
    if (!ballotFrame || !ballotFrame.contentWindow) return;
    try {
      ballotFrame.contentWindow.postMessage(
        Object.assign({ namespace: BALLOT_NS }, payload), "*"
      );
    } catch (error) { /* file:// 或 iframe 已关，忽略 */ }
  }

  function postBallotState() {
    if (!ballotState) return;
    postBallot({ type: "state", state: ballotState });
  }

  function openBallotLayer(need, st) {
    ensureBallotLayer();
    ballotOpen = true;
    ballotLoaded = false;
    ballotKey = need.key;
    ballotState = ballotModel(st, need.ballot);
    ballotBusy = false;
    ballotLayer.classList.add("open");
    ballotLayer.classList.remove("is-ready", "is-failed");
    ballotLayer.setAttribute("aria-hidden", "false");
    document.documentElement.style.overflow = "hidden";
    ballotFrame.setAttribute("src", ballotUrl());
    try { ballotLayer.focus({ preventScroll: true }); } catch (error) { /* ignore */ }
    window.clearTimeout(ballotWatchdog);
    ballotWatchdog = window.setTimeout(function () {
      if (!ballotOpen || ballotLoaded) return;
      ballotLayer.classList.add("is-failed");
    }, 8000);
  }

  function syncBallot(need, st) {
    if (!ballotOpen || ballotKey !== need.key) {
      openBallotLayer(need, st);
      return;
    }
    ballotState = ballotModel(st, need.ballot);
    if (ballotLoaded) postBallotState();
  }

  function closeBallot() {
    if (!ballotOpen) return;
    ballotOpen = false;
    window.clearTimeout(ballotWatchdog);
    if (ballotLayer) ballotLayer.classList.remove("open", "is-ready", "is-failed");
    if (ballotLayer) ballotLayer.setAttribute("aria-hidden", "true");
    if (ballotFrame) {
      try { ballotFrame.removeAttribute("src"); } catch (error) { /* ignore */ }
    }
    document.documentElement.style.overflow = "";
    ballotKey = "";
    ballotLoaded = false;
    ballotBusy = false;
    ballotState = null;
  }

  async function submitBallotVote(value, ballotId) {
    if (ballotBusy) return;
    if (value !== "yes" && value !== "no" && value !== "abstain") return;
    var st = stateNow();
    var ballot = openBallot(st);
    if (!ballot) {
      postBallot({ type: "error", message: "当前没有可投票的表决，正在刷新局面。" });
      await bridge.refresh();
      return;
    }
    if (ballotId && ballot.ballot_id && ballotId !== ballot.ballot_id) {
      postBallot({ type: "error", message: "表决文本已变化，请按最新局面重新投票。" });
      await bridge.refresh();
      return;
    }
    if ((ballot.votes || {})[st.viewer || bridge.viewer()]) {
      postBallot({ type: "error", message: "我方已经投过票，不能重复投票。" });
      await bridge.refresh();
      return;
    }
    ballotBusy = true;
    postBallot({ type: "busy", message: "正在提交投票…" });
    try {
      var out = await bridge.vote(value, ballot.ballot_id || ballotId || null);
      if (!out.ok) {
        ballotBusy = false;
        var detail = (out.data && (out.data.detail || out.data.error)) || "投票失败";
        if (out.status === 409) await bridge.refresh();
        postBallot({ type: "error", message: detail });
        return;
      }
      var settled = settledBallotModel(out.data, ballot.ballot_id || ballotId || "");
      if (settled) {
        /* 这是最后一张票：先把服务端结果给投票页看一眼，点「继续」再推进。 */
        ballotBusy = false;
        pendingSettleState = out.data;
        ballotState = settled;
        if (ballotLoaded) postBallot({ type: "state", state: settled });
        return;
      }
      ballotBusy = false;
      showNotice("已投票，正在结算其它席位…");
      await bridge.settle(out.data);
    } catch (error) {
      ballotBusy = false;
      postBallot({
        type: "error",
        message: "投票失败：" + (error && error.message ? error.message : String(error))
      });
    }
  }

  async function continueAfterBallot() {
    if (!pendingSettleState) return;
    var state = pendingSettleState;
    pendingSettleState = null;
    closeBallot();
    ballotBusy = true;
    try {
      await bridge.settle(state);
    } catch (error) {
      showNotice("推进下一步失败，请刷新页面后重试", true);
    } finally {
      ballotBusy = false;
    }
  }

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = [
      ".eb-modal-backdrop{position:fixed;inset:0;z-index:2147482000;display:flex;align-items:center;justify-content:center;",
      "padding:24px;background:rgba(4,3,2,.82);-webkit-backdrop-filter:blur(5px);backdrop-filter:blur(5px);}",
      ".eb-modal{width:100%;max-width:600px;max-height:86vh;overflow:auto;border:1px solid #8b7149;",
      "background:linear-gradient(180deg,#181109,#0d0906);color:#f0dfbd;padding:24px 26px 22px;",
      "box-shadow:0 26px 80px rgba(0,0,0,.65);font-family:inherit;}",
      ".eb-kicker{font-size:10px;letter-spacing:.24em;color:#c9a061;text-transform:uppercase;}",
      ".eb-title{margin:8px 0 4px;font-size:20px;font-weight:600;color:#efd7a8;letter-spacing:.04em;}",
      ".eb-sub{margin:0 0 16px;font-size:12px;color:#a08a6a;line-height:1.7;}",
      ".eb-card{border:1px solid rgba(201,160,97,.2);background:rgba(201,160,97,.05);padding:12px 14px;margin:0 0 14px;}",
      ".eb-card h4{margin:0 0 6px;font-size:12px;color:#c9a061;letter-spacing:.08em;font-weight:600;}",
      ".eb-card p{margin:0;font-size:13px;line-height:1.75;color:#e8d7b6;}",
      ".eb-rows{display:grid;gap:6px;margin:0 0 14px;}",
      ".eb-row{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:12.5px;",
      "border-bottom:1px solid rgba(201,160,97,.1);padding:6px 0;color:#d9c8a8;}",
      ".eb-row.is-self{color:#efd7a8;}",
      ".eb-pill{font-size:11px;padding:2px 9px;border:1px solid rgba(201,160,97,.35);border-radius:999px;color:#c9a061;}",
      ".eb-pill.yes{color:#8fd18f;border-color:rgba(143,209,143,.45);}",
      ".eb-pill.no{color:#e08a7a;border-color:rgba(224,138,122,.45);}",
      ".eb-pill.abstain{color:#a9a9a9;border-color:rgba(169,169,169,.35);}",
      ".eb-actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:18px;}",
      ".eb-btn{flex:1 1 auto;min-width:120px;padding:11px 16px;border:1px solid #8b7149;background:transparent;",
      "color:#efd7a8;font-size:13.5px;letter-spacing:.06em;cursor:pointer;transition:background .15s,border-color .15s;}",
      ".eb-btn:hover:not(:disabled){border-color:#c9a061;background:rgba(201,160,97,.12);}",
      ".eb-btn:disabled{opacity:.5;cursor:default;}",
      ".eb-btn.primary{border-color:#c9a061;background:#c9a061;color:#070402;}",
      ".eb-btn.danger{border-color:#8f4a3c;color:#e8a99c;}",
      ".eb-error{margin:10px 0 0;font-size:12px;color:#e08a7a;line-height:1.7;min-height:1em;}",
      ".eb-note{margin:12px 0 0;font-size:11.5px;color:#8a765a;line-height:1.75;}",
      ".eb-badge{position:fixed;left:18px;bottom:18px;z-index:9000;pointer-events:none;",
      "padding:7px 13px;border:1px solid rgba(201,160,97,.28);border-radius:999px;",
      "background:rgba(10,8,6,.78);color:#c9a061;font-size:11.5px;letter-spacing:.04em;",
      "backdrop-filter:blur(4px);max-width:min(70vw,460px);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}",
      /* 说话轮次胶囊跟在当前最新一条对话 / 系统提示下面，随对话流一起滚动；
         找不到对话流时才退回左下角固定定位。 */
      ".eb-badge.is-flow{position:relative;left:auto;bottom:auto;top:auto;align-self:center;",
      "z-index:2;flex:none;margin:0 auto;max-width:min(88%,460px);}",
      ".eb-notice{position:fixed;left:50%;bottom:76px;transform:translateX(-50%);z-index:2147482500;",
      "padding:9px 18px;border:1px solid rgba(201,160,97,.4);background:rgba(16,11,7,.94);",
      "color:#efd7a8;font-size:12.5px;letter-spacing:.04em;box-shadow:0 8px 30px rgba(0,0,0,.5);}",
      ".eb-motion-btn{margin-left:8px;height:36px;padding:0 12px;border:1px solid rgba(201,160,97,.35);",
      "background:transparent;color:#c9a061;font-size:11px;letter-spacing:.04em;cursor:pointer;white-space:nowrap;}",
      ".eb-motion-btn:hover:not(:disabled){border-color:#c9a061;background:rgba(201,160,97,.12);color:#efd7a8;}",
      ".eb-motion-btn:disabled{opacity:.45;cursor:default;}",
      ".eb-badge.is-ended{color:#efd7a8;border-color:rgba(201,160,97,.5);}",
      /* 条款切换胶囊：与轮次胶囊同一套外观，但允许整句换行，窄屏也不截断。 */
      ".eb-badge.is-clause-transition{max-width:min(92%,560px);white-space:normal;",
      "text-align:center;line-height:1.65;border-radius:999px;}",
      ".eb-ballot-layer{position:fixed;inset:0;z-index:2147482100;display:none;background:#080604;}",
      ".eb-ballot-layer.open{display:block;}",
      ".eb-ballot-frame{display:block;width:100%;height:100%;border:0;background:#080604;}",
      ".eb-ballot-loading{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);margin:0;",
      "color:#c9a061;font-size:13px;letter-spacing:.08em;pointer-events:none;}",
      ".eb-ballot-layer.is-ready .eb-ballot-loading{display:none;}",
      ".eb-ballot-fail{display:none;position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);",
      "padding:14px 20px;border:1px solid rgba(201,160,97,.4);background:rgba(16,11,7,.94);",
      "color:#e8a99c;font-size:13px;line-height:1.7;text-align:center;}",
      ".eb-ballot-layer.is-failed .eb-ballot-fail{display:block;}",
      ".eb-ballot-layer.is-failed .eb-ballot-loading{display:none;}"
    ].join("");
    document.head.appendChild(style);
  }

  function showNotice(text, isError) {
    injectStyles();
    var node = document.getElementById("ebNotice");
    if (!node) {
      node = document.createElement("div");
      node.id = "ebNotice";
      node.className = "eb-notice";
      document.body.appendChild(node);
    }
    node.textContent = text;
    node.style.color = isError ? "#e8a99c" : "#efd7a8";
    node.style.display = "block";
    if (noticeTimer) clearTimeout(noticeTimer);
    noticeTimer = setTimeout(function () {
      node.style.display = "none";
    }, 2600);
  }

  function ensureBadge() {
    injectStyles();
    var badge = document.getElementById("ebBadge");
    if (!badge) {
      badge = document.createElement("div");
      badge.id = "ebBadge";
      badge.className = "eb-badge";
      badge.setAttribute("role", "status");
      badge.setAttribute("aria-live", "polite");
    }
    /* 轮次胶囊属于中间对话流：追加在 #dialogueScroll 最末一条发言 / 系统提示
       下面，只标记「接下来该谁发言」，不占用左下角，也不和底部工具栏抢位置。
       app.js 重画对话流后由
       MutationObserver 把胶囊补回原位。 */
    var host = document.getElementById("dialogueScroll");
    if (host) {
      var moved = badge.parentNode !== host || host.lastElementChild !== badge;
      if (moved) {
        host.appendChild(badge);
      }
      /* 条款切换胶囊按「下一条款第一轮」插在新条款发言之前；无法判断轮次时
         才贴着轮次胶囊。先放轮次胶囊，再补切换胶囊，避免补回顺序颠倒。 */
      var transitionChanged = syncClauseTransitions(host, badge);
      if (moved || transitionChanged) host.scrollTop = host.scrollHeight;
      badge.classList.add("is-flow");
    } else {
      if (badge.parentNode !== document.body) document.body.appendChild(badge);
      badge.classList.remove("is-flow");
    }
    return badge;
  }

  function firstSpeechForRound(host, round) {
    if (!Number.isFinite(round)) return null;
    var speeches = (api.store && api.store.state && api.store.state.speeches) || [];
    var nodes = host.querySelectorAll(".speech");
    var count = Math.min(speeches.length, nodes.length);
    for (var i = 0; i < count; i += 1) {
      var item = speeches[i];
      if (!item) continue;
      var itemRound = Number(item.round);
      if (Number.isFinite(itemRound) && itemRound >= round) return nodes[i];
    }
    return null;
  }

  function syncClauseTransitions(host, badge) {
    if (!clauseTransitionNodes.length) return false;
    var earliestRound = null;
    for (var i = 0; i < clauseTransitionNodes.length; i += 1) {
      var startRound = Number(clauseTransitionNodes[i].getAttribute("data-clause-start-round"));
      if (Number.isFinite(startRound) && startRound > 0
          && (earliestRound === null || startRound < earliestRound)) {
        earliestRound = startRound;
      }
    }
    var anchor = firstSpeechForRound(host, earliestRound) || badge;
    var next = anchor;
    var changed = false;
    /* 倒序插在锚点前：多条切换提示保持正向顺序，且完整落在新条款首条发言之前。 */
    for (var j = clauseTransitionNodes.length - 1; j >= 0; j -= 1) {
      var node = clauseTransitionNodes[j];
      if (!node) continue;
      if (node.parentNode !== host || node.nextElementSibling !== next) {
        host.insertBefore(node, next);
        changed = true;
      }
      next = node;
    }
    return changed;
  }

  /* 条款序号用中文数字：第一项、第二项……切换提示按产品文案读出来。 */
  function chineseNumber(value) {
    var digits = "零一二三四五六七八九";
    var n = Number(value);
    if (!Number.isFinite(n) || n <= 0) return String(value);
    n = Math.floor(n);
    if (n < 10) return digits.charAt(n);
    if (n === 10) return "十";
    if (n < 20) return "十" + digits.charAt(n % 10);
    if (n < 100) {
      var tens = Math.floor(n / 10);
      var ones = n % 10;
      return digits.charAt(tens) + "十" + (ones ? digits.charAt(ones) : "");
    }
    return String(n);
  }

  function clauseTransitionText(fromOrdinal, toOrdinal) {
    return "第" + chineseNumber(fromOrdinal) + "项条款已谈判结束，现在开始第"
      + chineseNumber(toOrdinal) + "项条款谈判";
  }

  function nextClauseStartRound(st, completedIndex) {
    var states = st && st.clause && Array.isArray(st.clause.states) ? st.clause.states : null;
    var completed = states ? states[completedIndex] : null;
    var history = completed && Array.isArray(completed.history) ? completed.history : [];
    for (var i = history.length - 1; i >= 0; i -= 1) {
      var event = history[i];
      if (event && event.event === "ballot_settle") {
        var round = Number(event.global_round);
        if (Number.isFinite(round) && round > 0) return round + 1;
      }
    }
    return null;
  }

  function addClauseTransition(fromIndex, toIndex, startRound) {
    var fromOrdinal = fromIndex + 1;
    var toOrdinal = toIndex + 1;
    var node = document.createElement("div");
    node.className = "eb-badge is-flow is-clause-transition";
    node.setAttribute("role", "note");
    node.setAttribute("data-clause-transition", fromOrdinal + ">" + toOrdinal);
    if (Number.isFinite(startRound)) {
      node.setAttribute("data-clause-start-round", String(startRound));
    }
    node.textContent = clauseTransitionText(fromOrdinal, toOrdinal);
    clauseTransitionNodes.push(node);
  }

  /* 从当前条款序号判断是否跨条款。首份局面只记基线，不补历史提示；
     投票结算结果页还开着时先不落提示，等玩家点「继续」真正进入下一条款。 */
  function trackClauseTransition(st) {
    var flow = (st && st.clause) || {};
    var raw = flow.current_clause_index;
    if (typeof raw !== "number" || !Number.isFinite(raw)) return;
    var index = Math.floor(raw);
    if (lastClauseIndex === null) {
      lastClauseIndex = index;
      return;
    }
    if (index > lastClauseIndex) {
      for (var step = lastClauseIndex; step < index; step += 1) {
        addClauseTransition(step, step + 1, nextClauseStartRound(st, step));
      }
    }
    lastClauseIndex = index;
  }

  function badgeText(st) {
    if (!st) return "正在读取局面…";
    if (st.status !== "active") {
      return "本场谈判已结束" + (st.ending_id ? " · " + st.ending_id : "");
    }
    var flow = st.clause || {};
    var seats = seatsOf(st);
    var total = seats.length;
    if (flow.clause_phase === "voting") {
      var ballot = openBallot(st);
      var cast = ballot ? Object.keys(ballot.votes || {}).length : 0;
      return "条款表决中 · " + (ballot ? ballot.name || "" : "") + " · 已投 " + cast + "/" + total;
    }
    if (flow.clause_phase === "final_review" || flow.clause_phase === "signing") {
      var signing = flow.signing || {};
      var decided = (signing.signed || []).length + (signing.declined || []).length;
      return "最终协议签署 · 已表态 " + decided + "/" + total;
    }
    if (flow.clause_phase === "terminal") return "本场谈判已结束";
    var turn = st.turn || {};
    if (!st.turn) return "第 " + st.round + " 轮 · 双边谈判" + (st.ai_mode ? " · AI " + st.ai_mode : "");
    if (turn.is_my_turn) return "第 " + st.round + " 轮 · 轮到你发言";
    if (turn.waiting_for) return "第 " + st.round + " 轮 · 等待 " + labelOf(st, turn.waiting_for) + " 行动";
    return "第 " + st.round + " 轮" + (st.ai_mode ? " · AI " + st.ai_mode : "");
  }

  function paintBadge(st) {
    var badge = ensureBadge();
    var text = badgeText(st);
    if (badge.textContent !== text) badge.textContent = text;
    var ended = !!(st && st.status !== "active");
    if (badge.classList.contains("is-ended") !== ended) badge.classList.toggle("is-ended", ended);
  }

  /* ---------- 结局解锁记录（localStorage 键与稳定版一致：diplomat-gallery:<case>） ---------- */

  function galleryKey(caseId) {
    return "diplomat-gallery:" + caseId;
  }

  function unlockedEndings(caseId) {
    try {
      var list = JSON.parse(localStorage.getItem(galleryKey(caseId)) || "[]");
      return new Set(Array.isArray(list) ? list.filter(function (id) { return typeof id === "string"; }) : []);
    } catch (error) {
      return new Set();
    }
  }

  function unlockEnding(st) {
    if (!st || st.status !== "ended" || !st.ending_id || !st.case_id) return;
    try {
      var list = unlockedEndings(st.case_id);
      if (list.has(st.ending_id)) return;
      list.add(st.ending_id);
      localStorage.setItem(galleryKey(st.case_id), JSON.stringify(Array.from(list)));
    } catch (error) { /* localStorage 不可用时静默 */ }
  }

  /* 给复盘页留一份本局案例上下文：neg-report 之外，旧报告或手动打开
     复盘页时也能找回 case_id / ending_id，进而读取 /cases/{id}/gallery。 */
  function rememberCaseContext(st) {
    if (!st || !st.session_id) return;
    try {
      localStorage.setItem("diplomat-review-context", JSON.stringify({
        case_id: st.case_id || "",
        ending_id: st.ending_id || "",
        session_id: st.session_id,
        at: Date.now()
      }));
    } catch (error) { /* localStorage 不可用时静默 */ }
  }

  function ensureMotionButton(st) {
    var footer = document.getElementById("handFooter");
    var existing = document.getElementById("ebMotionBtn");
    var flow = (st && st.clause) || {};
    var show = !!(st && st.status === "active"
      && flow.clause_phase === "negotiating"
      && bridge.playMode === "join"
      && (st.turn ? st.turn.is_my_turn : true));
    if (!show) {
      if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
      return;
    }
    if (!footer) return;
    if (!existing) {
      existing = document.createElement("button");
      existing.id = "ebMotionBtn";
      existing.type = "button";
      existing.className = "eb-motion-btn";
      existing.textContent = "结束本条款谈判";
      existing.title = "发起结束本条款谈判的动议：本轮末按表决结算";
      existing.addEventListener("click", onMotionClick);
      footer.appendChild(existing);
    }
    existing.disabled = modalBusy;
  }

  async function onMotionClick(event) {
    event.preventDefault();
    event.stopPropagation();
    if (modalBusy) return;
    modalBusy = true;
    var btn = event.currentTarget;
    if (btn) { btn.disabled = true; btn.textContent = "提交中…"; }
    try {
      var out = await bridge.motion();
      if (!out.ok) {
        showNotice((out.data && (out.data.detail || out.data.error)) || "动议提交失败", true);
        if (out.status === 409) await bridge.refresh();
      } else {
        showNotice("已发起结束本条款谈判的动议");
        await bridge.settle(out.data);
      }
    } finally {
      modalBusy = false;
      if (btn) {
        btn.disabled = false;
        btn.textContent = "结束本条款谈判";
      }
    }
  }

  function modalHTML(need, st) {
    if (need.kind === "vote") return voteHTML(need, st);
    return signHTML(st);
  }

  function voteHTML(need, st) {
    var ballot = need.ballot;
    var def = clauseDef(st, ballot.name);
    var votes = ballot.votes || {};
    var seats = seatsOf(st);
    var tally = st.vote_tally || ballot.vote_result || null;
    var yes = tally ? Number(tally.yes) || 0 : 0;
    var no = tally ? Number(tally.no) || 0 : 0;
    var abstain = tally ? Number(tally.abstain) || 0 : 0;
    var total = seats.length;
    var cast = tally && tally.cast != null ? tally.cast : Object.keys(votes).length;
    var threshold = tally && tally.threshold != null ? tally.threshold : null;
    var rows = seats.map(function (seat) {
      var id = seat.party_id;
      var v = votes[id] || null;
      var text = v === "yes" ? "赞成" : v === "no" ? "反对" : v === "abstain" ? "弃权" : "未表决";
      var cls = v || "";
      return '<div class="eb-row' + (id === st.viewer ? " is-self" : "") + '">'
        + '<span>' + esc(seat.label || id) + (id === st.viewer ? " · 我方" : "") + '</span>'
        + '<span class="eb-pill ' + cls + '">' + text + '</span></div>';
    }).join("");
    return ''
      + '<div class="eb-kicker">CLAUSE VOTE · 条款表决</div>'
      + '<h3 class="eb-title">' + esc(ballot.name || "当前条款") + '</h3>'
      + '<p class="eb-sub">投票对象是本条款当前冻结的文本。每位席位一票，提交后不可修改；弃权算已表态，但不计赞成。</p>'
      + '<div class="eb-card"><h4>待表决文本</h4><p>'
      + esc(valueLabel(def, ballot.draft_value))
      + '</p></div>'
      + '<div class="eb-card"><h4>当前计票</h4><p>赞成 ' + yes + ' · 反对 ' + no + ' · 弃权 ' + abstain
      + ' · 已投 ' + cast + '/' + total
      + (threshold != null ? ' · 通过门槛 ' + threshold + ' 票' : '')
      + '</p></div>'
      + '<div class="eb-rows">' + rows + '</div>'
      + '<div class="eb-actions">'
      + '<button type="button" class="eb-btn primary" data-eb-vote="yes"' + (modalBusy ? ' disabled' : '') + '>赞成</button>'
      + '<button type="button" class="eb-btn danger" data-eb-vote="no"' + (modalBusy ? ' disabled' : '') + '>反对</button>'
      + '<button type="button" class="eb-btn" data-eb-vote="abstain"' + (modalBusy ? ' disabled' : '') + '>弃权</button>'
      + '</div>'
      + '<p class="eb-error" id="ebModalError"></p>'
      + '<p class="eb-note">只代表我方投票。其它席位由规则引擎/自动推演逐一表态，票数和通过与否以服务端结算为准。</p>';
  }

  function signHTML(st) {
    var flow = st.clause || {};
    var signing = flow.signing || {};
    var states = Array.isArray(flow.states) ? flow.states : [];
    var seats = seatsOf(st);
    var rows = states.map(function (item) {
      var def = clauseDef(st, item.name);
      var finalValue = item.final_value != null && item.final_value !== ""
        ? valueLabel(def, item.final_value)
        : "未采用（维持原状）";
      return '<div class="eb-row"><span>' + esc(item.name || item.clause_id || "") + '</span>'
        + '<span>' + esc(finalValue) + '</span></div>';
    }).join("");
    var seatRows = seats.map(function (seat) {
      var id = seat.party_id;
      var status = (signing.signed || []).indexOf(id) >= 0 ? "已签署"
        : (signing.declined || []).indexOf(id) >= 0 ? "拒签" : "待表态";
      var cls = (signing.signed || []).indexOf(id) >= 0 ? "yes"
        : (signing.declined || []).indexOf(id) >= 0 ? "no" : "";
      return '<div class="eb-row' + (id === st.viewer ? " is-self" : "") + '">'
        + '<span>' + esc(seat.label || id) + (id === st.viewer ? " · 我方" : "") + '</span>'
        + '<span class="eb-pill ' + cls + '">' + status + '</span></div>';
    }).join("");
    return ''
      + '<div class="eb-kicker">FINAL SIGNATURE · 最终协议签署</div>'
      + '<h3 class="eb-title">最终协议待签署</h3>'
      + '<p class="eb-sub">全部条款已结算。签署表态只针对当前协议文本；拒签不回滚已锁定条款，只会改变结局。</p>'
      + '<div class="eb-card"><h4>协议条款</h4><p>' + (rows || "无条款") + '</p></div>'
      + '<div class="eb-rows">' + seatRows + '</div>'
      + '<div class="eb-actions">'
      + '<button type="button" class="eb-btn primary" data-eb-sign="yes"' + (modalBusy ? ' disabled' : '') + '>签署协议</button>'
      + '<button type="button" class="eb-btn danger" data-eb-sign="no"' + (modalBusy ? ' disabled' : '') + '>拒签</button>'
      + '</div>'
      + '<p class="eb-error" id="ebModalError"></p>'
      + '<p class="eb-note">签署/拒签提交后不可修改；其它席位的表态由服务端自动推演完成。</p>';
  }

  function ensureModal() {
    injectStyles();
    if (modalEl) return modalEl;
    modalEl = document.createElement("div");
    modalEl.id = "ebModalBackdrop";
    modalEl.className = "eb-modal-backdrop";
    modalEl.addEventListener("click", function (event) {
      var voteBtn = event.target.closest ? event.target.closest("[data-eb-vote]") : null;
      if (voteBtn && !modalBusy) {
        submitVote(voteBtn.getAttribute("data-eb-vote"));
        return;
      }
      var signBtn = event.target.closest ? event.target.closest("[data-eb-sign]") : null;
      if (signBtn && !modalBusy) {
        submitSign(signBtn.getAttribute("data-eb-sign") === "yes");
      }
    });
    document.body.appendChild(modalEl);
    return modalEl;
  }

  function paintModal(need, st) {
    ensureModal();
    modalEl.innerHTML = '<section class="eb-modal" role="dialog" aria-modal="true" aria-label="'
      + (need.kind === "vote" ? "条款表决" : "最终协议签署") + '">'
      + modalHTML(need, st) + '</section>';
    modalEl.style.display = "flex";
  }

  function closeModal() {
    if (modalEl) modalEl.style.display = "none";
    modalKey = "";
  }

  function setModalError(message) {
    var node = document.getElementById("ebModalError");
    if (node) node.textContent = message || "";
  }

  async function submitVote(value) {
    var st = stateNow();
    var ballot = openBallot(st);
    if (!ballot) return;
    modalBusy = true;
    var body = modalEl ? modalEl.querySelector(".eb-modal") : null;
    if (body) {
      Array.prototype.forEach.call(body.querySelectorAll("button"), function (btn) { btn.disabled = true; });
    }
    setModalError("提交中…");
    try {
      var out = await bridge.vote(value, ballot.ballot_id);
      if (!out.ok) {
        modalBusy = false;
        setModalError((out.data && (out.data.detail || out.data.error)) || "投票失败");
        if (body) {
          Array.prototype.forEach.call(body.querySelectorAll("button"), function (btn) { btn.disabled = false; });
        }
        if (out.status === 409) await bridge.refresh();
        return;
      }
      modalBusy = false;
      showNotice("已投票，正在结算其它席位…");
      await bridge.settle(out.data);
    } catch (error) {
      modalBusy = false;
      setModalError("投票失败：" + (error && error.message ? error.message : String(error)));
      if (body) {
        Array.prototype.forEach.call(body.querySelectorAll("button"), function (btn) { btn.disabled = false; });
      }
    }
  }

  async function submitSign(agree) {
    modalBusy = true;
    var body = modalEl ? modalEl.querySelector(".eb-modal") : null;
    if (body) {
      Array.prototype.forEach.call(body.querySelectorAll("button"), function (btn) { btn.disabled = true; });
    }
    setModalError("提交中…");
    try {
      var out = await bridge.sign(agree);
      if (!out.ok) {
        modalBusy = false;
        setModalError((out.data && (out.data.detail || out.data.error)) || "签署失败");
        if (body) {
          Array.prototype.forEach.call(body.querySelectorAll("button"), function (btn) { btn.disabled = false; });
        }
        if (out.status === 409) await bridge.refresh();
        return;
      }
      modalBusy = false;
      showNotice(agree ? "已签署协议，正在结算其它席位…" : "已拒签，正在结算其它席位…");
      await bridge.settle(out.data);
    } catch (error) {
      modalBusy = false;
      setModalError("签署失败：" + (error && error.message ? error.message : String(error)));
      if (body) {
        Array.prototype.forEach.call(body.querySelectorAll("button"), function (btn) { btn.disabled = false; });
      }
    }
  }

  function validateTarget(st) {
    if (!st || !api.store || !api.store.state) return;
    var ui = api.store.state;
    var target = ui.targetParty;
    if (!target) return;
    if (target === st.viewer) { ui.targetParty = null; return; }
    if (!validSeats(st, target)) ui.targetParty = null;
  }

  function validSeats(st, target) {
    var seats = Array.isArray(st.seats) ? st.seats : [];
    if (!seats.length) return true;
    return seats.some(function (seat) { return seat && seat.party_id === target; });
  }

  function maybePump(st) {
    if (pumping) return;
    if (bridge.playMode !== "join") return;
    if (!st || st.status !== "active") return;
    /* 开场简报 / 角色卡、突发事件卡还在屏幕上时，AI 不能抢在玩家看完前推进；
       bridge 会在浮层关掉后自己续推，这里不重复触发。 */
    if (typeof bridge.blocked === "function" && bridge.blocked()) return;
    if (bridge.needsPlayerInput(st)) return;
    pumping = true;
    Promise.resolve(bridge.settle(st)).catch(function () {}).then(function () {
      pumping = false;
    });
  }

  function update(st) {
    st = st || bridge.state() || {};
    currentState = st;
    injectStyles();
    validateTarget(st);
    /* 投票结果页还开着时不记跨条款；等「继续」把 pendingSettleState 清掉，
       真正进入下一条款的那次局面更新再落胶囊。 */
    if (!pendingSettleState) trackClauseTransition(st);
    paintBadge(st);
    unlockEnding(st);
    rememberCaseContext(st);
    ensureMotionButton(st);
    /* 刚投完的这张表决正在展示服务端结果：等玩家点「继续」再处理下一局面，
       否则旧局面（我方还未投票）会把结果页重画回投票页。 */
    if (pendingSettleState) return;
    var need = bridge.playMode === "join" ? (voteNeed(st) || signNeed(st)) : null;
    if (!need) {
      closeBallot();
      closeModal();
      return;
    }
    if (need.kind === "vote") {
      closeModal();
      syncBallot(need, st);
      return;
    }
    closeBallot();
    if (need.key !== modalKey || !modalEl || modalEl.style.display !== "flex") {
      modalKey = need.key;
      paintModal(need, st);
      return;
    }
    // 同一张单的局面变化（票数、签署进度）：只重画内容，不重置错误提示
    var errorNode = document.getElementById("ebModalError");
    var errorText = errorNode ? errorNode.textContent : "";
    paintModal(need, st);
    if (errorText && errorText !== "提交中…") setModalError(errorText);
  }

  bridge.onState(function (st) {
    update(st);
    if (st && st.status === "active" && !bridge.needsPlayerInput(st)) maybePump(st);
  });

  /* 投票页（iframe）只上报「准备好了 / 选了哪一票 / 继续」，不直接碰接口。
     /vote 由这里以 viewer 的身份提交，其它席位的票面只读。 */
  window.addEventListener("message", function (event) {
    var data = event.data;
    if (!data || data.namespace !== BALLOT_NS) return;
    if (!ballotFrame || !ballotFrame.contentWindow) return;
    if (event.source && event.source !== ballotFrame.contentWindow) return;
    if (data.type === "ready") {
      postBallotState();
      return;
    }
    if (data.type === "vote") {
      submitBallotVote(data.vote, data.ballot_id);
      return;
    }
    if (data.type === "continue") {
      continueAfterBallot();
    }
  });

  /* 投票页是整屏浮层：焦点在父页时也吞掉 Esc，避免 app.js 把它当普通弹层关掉。 */
  document.addEventListener("keydown", function (event) {
    if (!ballotOpen) return;
    if (event.key !== "Escape" && event.key !== "Esc") return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);

  /* 非正式沟通页（整屏 iframe）里的动作 → 引擎 /side_talk：
     发起 propose / 还价 counter / 接受 accept / 拒绝 reject。
     iframe 报上来的 mine = 我方的义务、theirs = 对方的义务；还价时交易单的
     proposer / counterparty 朝向不换，这里按当前 viewer 把两侧摆回单上的朝向。
     只认服务端交易单 id（st-*）的接受 / 拒绝；人手动推的演示邀请不会打到引擎。 */
  window.addEventListener("message", function (event) {
    var data = event.data;
    if (!data || data.namespace !== "diplomat-side-talk") return;
    var action = String(data.action || "");
    if (action !== "propose" && action !== "counter" &&
        action !== "accept" && action !== "reject") return;
    if (typeof bridge.sideTalk !== "function") return;
    var slipId = String(data.slip_id || "");
    if ((action === "accept" || action === "reject") && !slipId) return;
    if (action === "counter" && !slipId) return;

    var frame = document.querySelector("#icLayer iframe");
    function tell(payload) {
      try {
        if (frame && frame.contentWindow) {
          frame.contentWindow.postMessage(Object.assign({ namespace: "diplomat-side-talk-result" }, payload), "*");
        }
      } catch (error) { /* file:// 或 iframe 已关，忽略 */ }
    }
    function refuse(detail) {
      showNotice(detail, true);
      tell({ ok: false, detail: detail, action: action, slip_id: slipId });
    }

    var st = bridge.state() || {};
    var viewer = String(bridge.viewer ? bridge.viewer() : (st.viewer || ""));
    var body = { action: action };
    if (action === "propose") {
      var target = String(data.target || "");
      if (!target || !data.mine || !data.theirs) {
        refuse("发起场下接触缺少对象或交易条款");
        return;
      }
      body.target = target;
      body.terms = { proposer_owes: data.mine, counterparty_owes: data.theirs };
    } else if (action === "counter") {
      if (!data.mine || !data.theirs) {
        refuse("还价缺少交易条款");
        return;
      }
      var slip = null;
      var slips = Array.isArray(st.side_talks) ? st.side_talks : [];
      for (var i = 0; i < slips.length; i += 1) {
        if (slips[i] && String(slips[i].id || "") === slipId) { slip = slips[i]; break; }
      }
      if (!slip) {
        refuse("找不到这张交易单，可能已经结束");
        return;
      }
      body.slip_id = slipId;
      body.terms = viewer === String(slip.proposer || "")
        ? { proposer_owes: data.mine, counterparty_owes: data.theirs }
        : { proposer_owes: data.theirs, counterparty_owes: data.mine };
    } else {
      body.slip_id = slipId;
    }
    body.client_action_id = (action === "propose" ? "prop-" : action + "-") +
      Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6);

    Promise.resolve(bridge.sideTalk(body)).then(function (out) {
      if (out && out.ok) {
        var message = action === "accept" ? "已接受场下接触，密约已入账本"
          : action === "reject" ? "已拒绝场下接触"
            : action === "counter" ? "已提出还价，等待对方回应"
              : "已发起场下接触，等待对方回应";
        showNotice(message);
        tell({ ok: true, message: message, action: action, slip_id: slipId });
        if (action === "accept" || action === "reject") {
          if (window.__informalChannel && typeof window.__informalChannel.close === "function") {
            setTimeout(function () {
              try { window.__informalChannel.close(); } catch (error) { /* ignore */ }
            }, 500);
          }
        }
        Promise.resolve(bridge.settle(out.data)).then(function () {
          if (window.__informalChannel && typeof window.__informalChannel.refresh === "function") {
            try { window.__informalChannel.refresh(); } catch (error) { /* ignore */ }
          }
        }).catch(function () { /* 推进失败由下一次 /state 补；这里不打断已成功的提交 */ });
        return;
      }
      var detail = (out && out.data && (out.data.detail || out.data.error)) || "暗线提交失败";
      refuse(detail);
    }).catch(function (error) {
      refuse("暗线提交失败：" + (error && error.message ? error.message : String(error)));
    });
  });

  // app.js 重画 #handFooter 后把动议按钮补回去；不会打断输入焦点
  var observerQueued = false;
  var observer = new MutationObserver(function () {
    if (observerQueued) return;
    observerQueued = true;
    (window.requestAnimationFrame || function (fn) { setTimeout(fn, 16); })(function () {
      observerQueued = false;
      var st = bridge.state();
      if (st) {
        paintBadge(st);
        ensureMotionButton(st);
      }
    });
  });
  if (document.body) observer.observe(document.body, { childList: true, subtree: true });

  var bootTries = 0;
  function bootCheck() {
    var st = bridge.state();
    if (!st) {
      if (bootTries++ < 48) setTimeout(bootCheck, 250);
      return;
    }
    update(st);
    maybePump(st);
  }
  setTimeout(bootCheck, 200);

  window.__engineControls = {
    update: update,
    modalOpen: function () { return !!(modalEl && modalEl.style.display === "flex"); },
    modalKey: function () { return modalKey; }
  };
})();

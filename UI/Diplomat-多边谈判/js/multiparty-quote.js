/* ================================================================
   多边报价板 · 席位并排补丁（只在多边会话里生效）
   ================================================================
   对应组件：ui-kit/components/39-multiparty-quote/39-multiparty-quote.css

   为什么单独一个文件：
     js/app.js 是打包产物，报价板只认一列「对方立场」。那一个格子的值来自
     服务端的 opponent_offer，而 opponent_offer 在多边桌里固定取「席位表里
     第一个不是我的人」（api.py: opponent_actor = next(actor != viewer)）——
     六方一桌时，另外四家的标价在这张表里根本不存在，也跟「发言对象」无关。

     但服务端在多边会话里已经下发了完整的 per-seat 报价：
       server.offers[actor] = { version, offers: { 条款名: { option } } }
     （多边追加键，见 api.py 的 MULTIPARTY_STATE_KEYS；双边没有这个键）。
     所以这里不需要后端加字段，只要把那一列按席位摊开。

   做四件事：
     ① 判定：server.offers 存在 且 服务端席位 ≥ 3 → 才是多边。
     ② 展开：表头「对方立场」换成每个对方席位一格（国旗 + 简称），
        每行克隆出 N 个 .cb-opponent，按席位填最新报价。
     ③ 加宽：弹窗卡片加 .mq-wide（只在这张板子出现时加），表下补一行说明。
     ④ 复原：app.js 每次提交都整块重画 #reportBoard；按 data-mq-sig 判断
        数据没变就不重画。窗口太窄（放不下 N 列）就不展开，保持原来那一列。

   不碰的东西：
     · 不新增 .cb-input / .cb-select / .glide-select（app.js 在 document 上
       按这几个类名收报价，借样式会连行为一起借走），也不新增 [data-action]。
     · 本文件不碰「状态」胶囊；逐条款模式下由 clause-quote.js 改写成表决结果，
        说明行同样按 server.clause 切换，不再说「按主对手计算」。
     · 双边会话：没有 server.offers，脚本直接返回，DOM 一个字节不动。
   ================================================================ */
(function () {
  "use strict";

  var MODAL_CARD = "#modalOverlay .modal-card";
  var REPORT = "#modalContent #reportBoard";
  var BOARD = ".clause-board";

  /* 展开一列席位大约要这么宽：编号 20 + 条款 190 + 立场 134 + N×84 + 状态 132
     + 间距 (N+4)×8 + 弹窗左右内边距 48。卡片最宽 1080（屏窄时 94vw），放得下才展开。 */
  var BASE_WIDTH = 20 + 190 + 134 + 132 + 48;
  var SEAT_WIDTH = 84;
  var GAP = 8;
  var CARD_MAX = 1080;

  var card = null;   // 上一次加过 .mq-wide 的卡片，弹窗换内容时要摘掉

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function state() {
    var api = window.__diplomat;
    return api && api.store ? api.store.state : null;
  }

  /* 「中国（主席国）」→「中国」，给窄列头用；最多三个字 */
  function shortName(label) {
    var text = String(label || "")
      .replace(/（[^）]*）/g, "")
      .replace(/\([^)]*\)/g, "")
      .replace(/代表团/g, "")
      .replace(/\s+/g, "")
      .trim();
    return text.slice(0, 3);
  }

  /* 国旗直接借席位条里已经渲染好的那张 SVG，不在补丁里复制一份旗子 */
  function flagOf(id) {
    if (!/^[A-Za-z0-9_-]+$/.test(id)) return "";
    var node = document.querySelector('#targetBar [data-target="' + id + '"] .mini-avatar > svg');
    return node ? node.outerHTML : "";
  }

  /* ---------- 取数 ---------- */

  function buildModel(st) {
    var server = (st && st.server) || {};
    var offers = server.offers;
    var seats = Array.isArray(server.seats) ? server.seats : [];
    if (!offers || seats.length < 3) return null; // 双边 / 老会话：不动

    var viewer = String(server.viewer || (st && st.viewer) || "");
    var defs = Array.isArray(server.clauses) ? server.clauses : [];
    var defsByName = {};
    defs.forEach(function (def) { if (def && def.name) defsByName[def.name] = def; });

    var out = [];
    seats.forEach(function (seat) {
      var id = String((seat && seat.party_id) || "");
      if (!id || id === viewer) return;
      var label = String(seat.label || id);
      out.push({
        id: id,
        label: label,
        short: shortName(label) || id.toUpperCase(),
        flag: flagOf(id)
      });
    });
    if (!out.length) return null;

    var flow = server.clause;
    var clauseMode = !!(flow && Array.isArray(flow.states) && flow.states.length
      && (!flow.negotiation_mode || flow.negotiation_mode === "clause_by_clause"));

    return {
      seats: out,
      offers: offers,
      defsByName: defsByName,
      clauseMode: clauseMode
    };
  }

  /* 一个席位的「最高签名」：报价变了才重画，别把动画和焦点打断 */
  function signature(model) {
    return model.seats.map(function (seat) {
      var row = model.offers[seat.id];
      return seat.id + ":" + JSON.stringify((row && row.offers) || {});
    }).join("|");
  }

  function needWidth(n) {
    return BASE_WIDTH + n * SEAT_WIDTH + (n + 4) * GAP;
  }

  /* ---------- 画值 ---------- */

  function valueHTML(def, raw) {
    if (!def) return '<span class="cb-val none">未表态</span>';
    var option = raw && typeof raw === "object" ? raw.option : raw;
    if (option === undefined || option === null || option === "") {
      return '<span class="cb-val none">未表态</span>';
    }
    if (def.type === "numeric") {
      return '<span class="cb-val">' + esc(option) + esc(def.unit || "") + "</span>";
    }
    var label = (def.option_labels && def.option_labels[option]) || option;
    return '<span class="cb-val">' + esc(label) + "</span>";
  }

  function plainText(html) {
    return String(html || "").replace(/<[^>]*>/g, "");
  }

  function clauseNameOf(row) {
    var strong = row.querySelector(".cb-clause strong");
    return strong ? strong.textContent.trim() : "";
  }

  function cellHTML(row, model, seat) {
    var name = clauseNameOf(row);
    var def = model.defsByName[name] || null;
    var seatOffers = (model.offers[seat.id] && model.offers[seat.id].offers) || {};
    var html = valueHTML(def, seatOffers[name]);
    return {
      html: html,
      title: seat.label + " · " + name + " · " + plainText(html).trim()
    };
  }

  function seatHeadHTML(seat) {
    // 国旗只有 cn / us 有现成的（app.js 的 FLAGS 就这两面）；其余席位退化成
    // 「一个字的圆」，和 37 对方态势席位列同一套兜底口径。
    var face = seat.flag
      || '<span class="mq-initial" aria-hidden="true">' + esc(seat.short.slice(0, 1)) + "</span>";
    return face + "<b>" + esc(seat.short) + "</b>";
  }

  /* 原节点的原始内容存在 data-mq-orig 里，收起 / 缩窗时能还原 */
  function remember(node) {
    if (node.dataset.mqOrig === undefined) node.dataset.mqOrig = node.innerHTML;
    return node.dataset.mqOrig;
  }

  function dropExtras(root) {
    Array.prototype.forEach.call(root.querySelectorAll("[data-mq]"), function (node) {
      if (node.parentNode) node.parentNode.removeChild(node);
    });
  }

  /* ---------- 展开 / 收起 ---------- */

  function expand(board, model) {
    var head = board.querySelector(".cb-head");
    var rows = board.querySelectorAll(".cb-row");
    var n = model.seats.length;

    board.classList.add("mq-matrix");
    board.style.setProperty("--mq-n", String(n));

    if (head) {
      dropExtras(head);
      var slots = head.querySelectorAll("span");
      var slot = slots[2]; // 条款(占两列) / 我方立场 / 对方立场 / 状态
      if (slot) {
        remember(slot);
        slot.classList.add("mq-seat");
        slot.setAttribute("data-mq-seat", model.seats[0].id);
        slot.setAttribute("title", model.seats[0].label);
        slot.innerHTML = seatHeadHTML(model.seats[0]);
        var anchor = slot;
        model.seats.slice(1).forEach(function (seat) {
          var clone = slot.cloneNode(false);
          clone.removeAttribute("data-mq-orig");
          clone.setAttribute("data-mq", "1");
          clone.setAttribute("data-mq-seat", seat.id);
          clone.setAttribute("title", seat.label);
          clone.innerHTML = seatHeadHTML(seat);
          anchor.parentNode.insertBefore(clone, anchor.nextSibling);
          anchor = clone;
        });
      }
    }

    Array.prototype.forEach.call(rows, function (row) {
      var cell = row.querySelector(".cb-opponent");
      if (!cell) return;
      dropExtras(row);
      remember(cell);
      cell.classList.add("mq-cell");
      cell.setAttribute("data-mq-seat", model.seats[0].id);
      var first = cellHTML(row, model, model.seats[0]);
      cell.innerHTML = first.html;
      cell.setAttribute("title", first.title);
      var anchor = cell;
      model.seats.slice(1).forEach(function (seat) {
        var clone = cell.cloneNode(false);
        clone.removeAttribute("data-mq-orig");
        clone.setAttribute("data-mq", "1");
        clone.setAttribute("data-mq-seat", seat.id);
        var info = cellHTML(row, model, seat);
        clone.innerHTML = info.html;
        clone.setAttribute("title", info.title);
        anchor.parentNode.insertBefore(clone, anchor.nextSibling);
        anchor = clone;
      });
    });

    board.setAttribute("data-mq-sig", signature(model));
  }

  function collapse(board) {
    if (!board || !board.classList.contains("mq-matrix")) return;
    var head = board.querySelector(".cb-head");
    var rows = board.querySelectorAll(".cb-row");

    if (head) {
      dropExtras(head);
      var slot = head.querySelector(".mq-seat[data-mq-orig]") || head.querySelectorAll("span")[2];
      if (slot && slot.dataset.mqOrig !== undefined) {
        slot.innerHTML = slot.dataset.mqOrig;
        slot.classList.remove("mq-seat");
        slot.removeAttribute("data-mq-seat");
        slot.removeAttribute("title");
        delete slot.dataset.mqOrig;
      }
    }

    Array.prototype.forEach.call(rows, function (row) {
      dropExtras(row);
      var cell = row.querySelector(".cb-opponent");
      if (cell && cell.dataset.mqOrig !== undefined) {
        cell.innerHTML = cell.dataset.mqOrig;
        cell.classList.remove("mq-cell");
        cell.removeAttribute("data-mq-seat");
        cell.removeAttribute("title");
        delete cell.dataset.mqOrig;
      }
    });

    board.classList.remove("mq-matrix");
    board.removeAttribute("data-mq-sig");
    board.style.removeProperty("--mq-n");
  }

  /* ---------- 说明行 ---------- */

  function legendHTML(model) {
    var main = model.seats[0];
    var statusNote = model.clauseMode
      ? "「状态」列显示当前条款的讨论进度与最终表决结果。"
      : "「状态」仍按主对手（<b>" + esc(main.label) + "</b>）计算。";
    return "多边桌：对方立场按 " + model.seats.length + " 席并排显示；"
      + statusNote;
  }

  function syncLegend(host, model) {
    var note = host.querySelector(".mq-legend");
    if (!note) {
      note = document.createElement("p");
      note.className = "mq-legend";
      host.appendChild(note);
    }
    var html = legendHTML(model);
    if (note.innerHTML !== html) note.innerHTML = html;
  }

  /* ---------- 主循环 ---------- */

  function sync() {
    var st = state();
    var cardEl = document.querySelector(MODAL_CARD);
    var report = document.querySelector(REPORT);
    var host = report ? report.parentNode : null;
    var board = host ? host.querySelector(BOARD) : null;
    var model = board ? buildModel(st) : null;
    var available = Math.min(CARD_MAX, window.innerWidth * 0.94) - 48;
    var roomy = model ? available >= needWidth(model.seats.length) : false;
    var expandable = !!(model && roomy);

    if (!expandable) {
      if (card) { card.classList.remove("mq-wide"); card = null; }
      if (board) collapse(board);
      if (host) {
        var stale = host.querySelector(".mq-legend");
        if (stale && stale.parentNode) stale.parentNode.removeChild(stale);
      }
      return;
    }

    card = cardEl;
    if (card) card.classList.add("mq-wide");
    if (board.getAttribute("data-mq-sig") === signature(model)) {
      // 数据没变：已展开就不再动；没展开（刚缩窗又放大）就补一次
      if (!board.classList.contains("mq-matrix")) expand(board, model);
    } else {
      expand(board, model);
    }
    syncLegend(host, model);
  }

  var queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    (window.requestAnimationFrame || function (fn) { return window.setTimeout(fn, 16); })(function () {
      queued = false;
      sync();
    });
  }

  /* 窗口宽度跨过阈值时要重算（缩窗口收回，放大再摊开） */
  var resizeTimer = 0;
  window.addEventListener("resize", function () {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(schedule, 120);
  });

  function boot() {
    sync();
    if (document.body) {
      new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();

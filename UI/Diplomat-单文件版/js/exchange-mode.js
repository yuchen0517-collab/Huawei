/* ================================================================
   条件交换 · 交换模式报价板（行动卡 12·17）
   ================================================================
   解决的问题：
     · 选中行动卡「条件交换」后点右下角报价球，原来弹出的还是普通报价板；
     · 选中「条件交换」后直接点「结束本轮」，原来会直接提交（缺字段时再弹普通板）。
   现在两条入口都跳到同一张交换模式报价板：
     · 顶部实时回显让步 / 索取；
     · 我方立场 / 我方报价可改，其他席位立场也可改（记成索取）；
     · 只有「待讨论 / 讨论中」的行可以编辑；
     · 「提交本轮」前校验至少一条让步 + 至少一条索取；
     · 提交时把索取数组 asks 合并进 /action 的请求体。

   实现方式：不改 app.js 打包产物，做一个和 multiparty-quote.js /
   clause-quote.js 同层的补丁脚本，只观察 DOM、挂自己的控件与 fetch。
   数据全部读 window.__diplomat.store.state.server，提交仍走 app.js 自己的
   submitTurn，成功后由 app.js 清空选卡与草稿。
   ================================================================ */
(function () {
  "use strict";

  if (window.__exchangeMode) return;

  var api = window.__diplomat;
  if (!api || !api.store || !api.store.state) return;

  var EXCHANGE_ID = "conditional_exchange";
  var STANCE_OPTIONS = [
    { value: "hold", label: "维持现立场" },
    { value: "accept", label: "接受对方版本" },
    { value: "modify", label: "提出修改" },
    { value: "reject", label: "拒绝该条" }
  ];
  var STATUS_LABEL = {
    pending: "待讨论",
    negotiating: "讨论中",
    voting: "表决中",
    passed: "通过",
    not_passed: "未通过",
    open: "待讨论",
    decided: "已决",
    rejected: "已拒绝"
  };
  var EDITABLE = { pending: true, negotiating: true, open: true };

  /* 索取草稿：key = `${party}::${条款名}`，value = 数值或枚举 option id */
  var askDrafts = Object.create(null);
  var baseline = null;
  var lastSelection = null;
  var renderQueued = false;
  var echoQueued = false;
  var toastTimer = 0;
  var gsSeq = 0;

  function st() {
    return api.store && api.store.state ? api.store.state : null;
  }
  function sv() {
    var s = st();
    return s && s.server ? s.server : null;
  }
  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }
  function has(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj || {}, key);
  }
  function selected() {
    var s = st();
    return !!(s && Array.isArray(s.selectedIds) && s.selectedIds.indexOf(EXCHANGE_ID) >= 0);
  }
  function viewerId() {
    var s = st();
    var server = sv();
    return String((server && server.viewer) || (s && s.viewer) || "cn");
  }
  function seatsList() {
    var server = sv();
    var seats = Array.isArray(server && server.seats) ? server.seats : [];
    if (!seats.length) {
      var actors = Array.isArray(server && server.actors) ? server.actors : [];
      seats = actors.map(function (id) { return { party_id: id, label: id }; });
    }
    return seats;
  }
  function otherSeats() {
    var mine = viewerId();
    var seats = seatsList().filter(function (seat) {
      return seat && seat.party_id && String(seat.party_id) !== mine;
    });
    if (!seats.length) seats = [{ party_id: "us", label: "对方" }];
    return seats;
  }
  function shortName(label) {
    var text = String(label || "")
      .replace(/（[^）]*）/g, "")
      .replace(/\([^)]*\)/g, "")
      .replace(/代表团/g, "")
      .replace(/\s+/g, "")
      .trim();
    return text.slice(0, 3);
  }
  function flagOf(id) {
    if (!/^[A-Za-z0-9_-]+$/.test(String(id || ""))) return "";
    var node = document.querySelector('#targetBar [data-target="' + id + '"] .mini-avatar > svg');
    return node ? node.outerHTML : "";
  }
  function clauseList() {
    var s = st();
    return (s && Array.isArray(s.clauses) ? s.clauses : []).filter(function (c) {
      return c && (c.name || c.id);
    });
  }
  function clauseName(clause) {
    return String(clause && (clause.name || clause.id) || "");
  }
  function findClause(name) {
    var list = clauseList();
    for (var i = 0; i < list.length; i += 1) {
      if (clauseName(list[i]) === name) return list[i];
    }
    return null;
  }
  function clauseDef(name, clause) {
    var server = sv();
    var defs = Array.isArray(server && server.clauses) ? server.clauses : [];
    for (var i = 0; i < defs.length; i += 1) {
      if (defs[i] && defs[i].name === name) {
        return Object.assign({}, defs[i], {
          type: defs[i].type || (clause && clause.type),
          unit: defs[i].unit != null ? defs[i].unit : (clause && clause.unit),
          range: defs[i].range || (clause && clause.range),
          options: defs[i].options || (clause && clause.options) || [],
          optionLabels: defs[i].option_labels || defs[i].optionLabels || (clause && clause.optionLabels) || {}
        });
      }
    }
    return clause || null;
  }
  function flowStatus(name, clause) {
    var server = sv();
    var flow = server && server.clause;
    var states = flow && Array.isArray(flow.states) ? flow.states : [];
    for (var i = 0; i < states.length; i += 1) {
      if (states[i] && states[i].name === name) return String(states[i].status || "");
    }
    return String(clause && clause.status || "");
  }
  function statusInfo(name, clause) {
    var raw = flowStatus(name, clause);
    var key = raw;
    if (key === "open") key = "pending";
    if (key === "decided") key = "passed";
    if (key === "rejected") key = "not_passed";
    if (!STATUS_LABEL[raw] && !STATUS_LABEL[key]) key = "pending";
    return {
      raw: raw,
      key: STATUS_LABEL[key] ? key : "pending",
      label: STATUS_LABEL[raw] || STATUS_LABEL[key] || "待讨论",
      editable: !!EDITABLE[raw]
    };
  }
  function optionLabel(def, value) {
    if (value === undefined || value === null || value === "") return "未表态";
    if (def && def.type === "numeric") {
      var num = Number(value);
      var shown = Number.isFinite(num) ? num : value;
      return def.unit ? String(shown) + def.unit : String(shown);
    }
    var labels = (def && (def.optionLabels || def.option_labels)) || {};
    return labels[value] || String(value);
  }
  function same(def, a, b) {
    var aEmpty = a === undefined || a === null || a === "";
    var bEmpty = b === undefined || b === null || b === "";
    if (aEmpty && bEmpty) return true;
    if (aEmpty !== bEmpty) return false;
    if (def && def.type === "numeric") {
      var na = Number(a);
      var nb = Number(b);
      return Number.isFinite(na) && Number.isFinite(nb) && na === nb;
    }
    return String(a) === String(b);
  }
  function valueOfOffer(entry) {
    if (entry && typeof entry === "object") {
      if ("option" in entry) return entry.option;
      if ("value" in entry) return entry.value;
    }
    return entry;
  }
  /* ---------- 基线：进入条件交换时捕获 ---------- */

  function captureBaseline() {
    var s = st();
    var server = sv() || {};
    var mine = viewerId();
    var ours = {};
    var others = {};
    var myOffers = (server.my_offer && server.my_offer.offers) || {};
    (s && s.clauses ? s.clauses : []).forEach(function (clause) {
      var name = clauseName(clause);
      var def = clauseDef(name, clause);
      var entry = myOffers[name];
      if (entry !== undefined) ours[name] = valueOfOffer(entry);
      else if (def && def.initial !== undefined) ours[name] = def.initial;
      else ours[name] = clause.initial;
    });
    var offers = server.offers && typeof server.offers === "object" ? server.offers : {};
    Object.keys(offers).forEach(function (actor) {
      if (actor === mine) return;
      others[actor] = {};
      var list = offers[actor] && offers[actor].offers;
      if (!list || typeof list !== "object") return;
      Object.keys(list).forEach(function (name) {
        var entry = list[name];
        if (entry !== undefined) others[actor][name] = valueOfOffer(entry);
      });
    });
    baseline = { ours: ours, others: others, actor: mine, round: s ? s.round : null, version: s ? s.version : null };
  }

  function ensureBaseline() {
    if (!selected()) return null;
    if (!baseline) captureBaseline();
    return baseline;
  }

  function clearExchangeState() {
    askDrafts = Object.create(null);
    baseline = null;
    lastSelection = null;
  }

  function baselineOther(party, name) {
    if (!baseline || !baseline.others) return undefined;
    var row = baseline.others[party];
    return row ? row[name] : undefined;
  }
  function baselineOurs(name) {
    if (!baseline || !baseline.ours) return undefined;
    return baseline.ours[name];
  }

  /* ---------- 让步 / 索取摘要 ---------- */

  function computeEcho() {
    var s = st();
    var clauses = clauseList();
    var offers = (s && s.offerDrafts) || {};
    var stances = (s && s.stanceDrafts) || {};
    var gives = [];
    var asks = [];

    clauses.forEach(function (clause) {
      var name = clauseName(clause);
      var def = clauseDef(name, clause);
      var before = baselineOurs(name);
      if (before === undefined) before = def && def.initial;
      var hasDraft = has(offers, name) && offers[name] !== "" && offers[name] !== null && offers[name] !== undefined;
      var after = hasDraft ? offers[name] : before;
      var changed = hasDraft && !same(def, before, after);
      var stance = stances[name];
      var stanceChanged = stance && stance !== "hold" && !same(def, before, after);
      if (!changed && !stanceChanged) return;
      var items = [];
      if (changed) {
        items.push("我方报价 " + optionLabel(def, before) + " → " + optionLabel(def, after));
      } else {
        var stanceLabel = "提出修改";
        for (var i = 0; i < STANCE_OPTIONS.length; i += 1) {
          if (STANCE_OPTIONS[i].value === stance) { stanceLabel = STANCE_OPTIONS[i].label; break; }
        }
        items.push("我方立场 " + stanceLabel);
      }
      gives.push({
        clause: name,
        from: optionLabel(def, before),
        to: optionLabel(def, after),
        text: name + "：" + items.join("；")
      });
    });

    Object.keys(askDrafts).forEach(function (key) {
      var sep = key.indexOf("::");
      if (sep < 0) return;
      var party = key.slice(0, sep);
      var name = key.slice(sep + 2);
      var value = askDrafts[key];
      if (value === undefined || value === null || value === "") return;
      var clause = findClause(name);
      if (!clause) return;
      var info = statusInfo(name, clause);
      if (!info.editable) return;
      var def = clauseDef(name, clause);
      var before = baselineOther(party, name);
      if (same(def, before, value)) return;
      var seat = otherSeats().filter(function (item) { return item.party_id === party; })[0];
      var seatLabel = seat ? (shortName(seat.label) || party) : party;
      asks.push({
        party: party,
        clause: name,
        from: optionLabel(def, before),
        to: optionLabel(def, value),
        text: seatLabel + " · " + name + "：" + optionLabel(def, before) + " → " + optionLabel(def, value)
      });
    });

    var warnings = [];
    if (!gives.length) warnings.push("还需要至少一条我方让步");
    if (!asks.length) warnings.push("还需要至少向一方提出索取");
    return { gives: gives, asks: asks, giveCount: gives.length, askCount: asks.length, warnings: warnings };
  }

  function echoHTML(echo) {
    var head = '<div class="exchange-echo-head"><b>当前选择</b><span>让步 ' + echo.giveCount +
      " 条 · 索取 " + echo.askCount + " 条</span></div>";
    var list = [];
    echo.gives.forEach(function (item) {
      list.push('<li><span class="exchange-echo-tag give">让步</span><b>' + esc(item.text) + "</b></li>");
    });
    echo.asks.forEach(function (item) {
      list.push('<li><span class="exchange-echo-tag ask">索取</span><b>' + esc(item.text) + "</b></li>");
    });
    var body = list.length
      ? '<ul class="exchange-echo-list">' + list.join("") + "</ul>"
      : '<ul class="exchange-echo-list"><li class="exchange-echo-empty">还没有改动我方或对方条款。</li></ul>';
    var warning = echo.warnings.length
      ? '<p class="exchange-echo-warning">' + esc(echo.warnings.join("；")) + "</p>"
      : "";
    return '<p class="exchange-echo-rule">条件交换：点击「待讨论」或「讨论中」的条款行编辑；改我方立场或报价记为让步，改其他席位立场记为索取（至少各一条才能提交）。</p>' +
      head + body + warning;
  }

  function refreshEcho() {
    if (!selected()) return;
    var host = document.getElementById("exchangeEcho");
    if (!host) return;
    var html = echoHTML(computeEcho());
    if (host.innerHTML !== html) host.innerHTML = html;
    var stat = document.querySelector("#modalContent .cb-foot-stat");
    if (stat) {
      var s = st() || {};
      var echo = computeEcho();
      stat.textContent = "让步 " + echo.giveCount + " 条 · 索取 " + echo.askCount + " 条";
    }
  }

  function queueEcho() {
    if (echoQueued) return;
    echoQueued = true;
    (window.requestAnimationFrame || function (fn) { return window.setTimeout(fn, 16); })(function () {
      echoQueued = false;
      refreshEcho();
    });
  }

  /* ---------- 控件 markup ---------- */

  function icon(name, cls) {
    return '<svg' + (cls ? ' class="' + esc(cls) + '"' : "") + ' aria-hidden="true"><use href="#i-' + esc(name) + '"/></svg>';
  }

  function glideSelect(opts) {
    var id = "ex-glide-" + (++gsSeq);
    var options = opts.options || [];
    var selected = options.filter(function (item) {
      return String(item.value) === String(opts.value);
    })[0] || options[0];
    if (!selected) return "";
    var items = options.map(function (item, index) {
      var on = String(item.value) === String(selected.value);
      return '<div class="glide-select__option" role="option" tabindex="-1" id="' + id + "-option-" + index +
        '" data-value="' + esc(item.value) + '" aria-selected="' + on + '">' +
        '<span class="glide-select__name">' + esc(item.label) + '</span>' +
        '<span class="glide-select__check"' + (on ? " data-on" : "") + ' aria-hidden="true">' + icon("check") + "</span></div>";
    }).join("");
    return '<div class="glide-select" id="' + id + '" data-clause-id="' + esc(opts.clauseId || "") +
      '" data-value="' + esc(selected.value) + '"' +
      (opts.role ? ' data-role="' + esc(opts.role) + '"' : "") +
      (opts.party ? ' data-party="' + esc(opts.party) + '"' : "") +
      (opts.changed ? " data-changed" : "") +
      (opts.disabled ? " data-disabled" : "") + ">" +
      '<button type="button" class="glide-select__trigger" aria-haspopup="listbox" aria-expanded="false" aria-controls="' + id + '-menu"' +
      ' aria-label="' + esc(opts.label || "") + '"' + (opts.disabled ? " disabled" : "") + ">" +
      '<span class="glide-select__label">' + esc(selected.label) + "</span>" +
      '<span class="glide-select__chevron" aria-hidden="true">' + icon("down") + "</span></button>" +
      '<div class="glide-select__menu" id="' + id + '-menu" role="listbox" data-state="closed" data-side="bottom" aria-hidden="true" aria-label="' + esc(opts.label || "") + '">' +
      '<div class="glide-select__list"><span class="glide-select__pill" aria-hidden="true"></span>' + items + "</div></div></div>";
  }

  function stanceSelect(name, clause, editable) {
    var s = st();
    var value = (s && s.stanceDrafts ? s.stanceDrafts[name] : undefined) || "hold";
    return glideSelect({
      options: STANCE_OPTIONS,
      value: value,
      label: name + "我方立场",
      clauseId: name,
      changed: value !== "hold",
      disabled: !editable
    });
  }

  function ownOfferHTML(name, clause, def, editable, current) {
    var s = st();
    var draft = s && has(s.offerDrafts, name) ? s.offerDrafts[name] : undefined;
    var value = draft !== undefined && draft !== null && draft !== "" ? draft : current;
    if (def && def.type === "numeric") {
      var range = def.range || {};
      return '<label class="cb-offer">' +
        '<span class="cb-offer-label">我方报价</span>' +
        '<input class="cb-input" type="number" inputmode="numeric" data-clause="' + esc(name) + '" data-kind="numeric"' +
        ' min="' + esc(range.min != null ? range.min : 0) + '" max="' + esc(range.max != null ? range.max : 100) + '" step="' + esc(range.step || 1) + '"' +
        ' value="' + esc(value == null ? "" : String(value)) + '" aria-label="' + esc(name) + '我方报价"' + (editable ? "" : " disabled") + ">" +
        '<span class="cb-unit">' + esc(def.unit || "") + "</span></label>";
    }
    var options = (def && def.options ? def.options : []).map(function (option) {
      var labels = (def && (def.optionLabels || def.option_labels)) || {};
      return { value: option, label: labels[option] || option };
    });
    return '<label class="cb-offer">' +
      '<span class="cb-offer-label">我方报价</span>' +
      glideSelect({
        options: options,
        value: value,
        label: name + "我方报价",
        clauseId: name,
        changed: draft !== undefined && draft !== null && draft !== "",
        role: "offer",
        disabled: !editable
      }) + "</label>";
  }

  function ownStanceReadonly(name) {
    var s = st();
    var value = (s && s.stanceDrafts ? s.stanceDrafts[name] : undefined) || "hold";
    var label = "维持现立场";
    for (var i = 0; i < STANCE_OPTIONS.length; i += 1) {
      if (STANCE_OPTIONS[i].value === value) { label = STANCE_OPTIONS[i].label; break; }
    }
    return '<span class="cb-val">' + esc(label) + "</span>";
  }

  function askOptions(def) {
    var labels = (def && (def.optionLabels || def.option_labels)) || {};
    var list = [{ value: "", label: "未表态" }];
    (def && def.options ? def.options : []).forEach(function (option) {
      list.push({ value: option, label: labels[option] || option });
    });
    return list;
  }

  function askControl(name, def, seat, editable) {
    var key = seat.party_id + "::" + name;
    var draft = has(askDrafts, key) ? askDrafts[key] : undefined;
    var current = draft !== undefined ? draft : baselineOther(seat.party_id, name);
    if (!editable) {
      return '<div class="cb-opponent mq-cell" data-party="' + esc(seat.party_id) + '">' +
        '<span class="cb-val' + (current === undefined || current === null || current === "" ? " none" : "") + '">' +
        esc(optionLabel(def, current)) + "</span></div>";
    }
    if (def && def.type === "numeric") {
      var range = def.range || {};
      return '<div class="cb-opponent mq-cell" data-party="' + esc(seat.party_id) + '">' +
        '<input class="ex-ask-input" type="number" inputmode="numeric" data-role="ask"' +
        ' data-party="' + esc(seat.party_id) + '" data-clause="' + esc(name) + '" data-kind="numeric"' +
        ' min="' + esc(range.min != null ? range.min : 0) + '" max="' + esc(range.max != null ? range.max : 100) + '" step="' + esc(range.step || 1) + '"' +
        ' value="' + esc(current === undefined || current === null ? "" : String(current)) + '" placeholder="未表态"' +
        ' aria-label="' + esc(seat.label || seat.party_id) + " " + esc(name) + '索取值"' +
        (draft !== undefined ? ' data-dirty="1"' : "") + "></div>";
    }
    return '<div class="cb-opponent mq-cell" data-party="' + esc(seat.party_id) + '">' +
      glideSelect({
        options: askOptions(def),
        value: current === undefined || current === null ? "" : current,
        label: (seat.label || seat.party_id) + name + "索取值",
        clauseId: name,
        role: "ask",
        party: seat.party_id,
        changed: draft !== undefined
      }) + "</div>";
  }

  function seatHeadHTML(seat) {
    var flag = flagOf(seat.party_id);
    var face = flag || '<span class="mq-initial" aria-hidden="true">' + esc((shortName(seat.label) || seat.party_id).slice(0, 1)) + "</span>";
    return '<span class="mq-seat" title="' + esc(seat.label || seat.party_id) + '">' +
      face + "<b>" + esc(shortName(seat.label) || seat.party_id) + "</b></span>";
  }

  /* ---------- 整张交换模式报价板 ---------- */

  function renderExchange(content, overlay) {
    var s = st();
    if (!s || !content) return;
    var seats = otherSeats();
    var clauses = clauseList();
    var echo = computeEcho();

    var rows = clauses.map(function (clause, index) {
      var name = clauseName(clause);
      var def = clauseDef(name, clause);
      var info = statusInfo(name, clause);
      var editable = info.editable;
      var ownCurrent = has(s.offerDrafts, name) && s.offerDrafts[name] !== "" ? s.offerDrafts[name] : baselineOurs(name);
      if (ownCurrent === undefined) ownCurrent = def && def.initial;
      var own = editable
        ? ownOfferHTML(name, clause, def, true, ownCurrent)
        : '<div class="cb-offer"><span class="cb-offer-label">我方报价</span><span class="cb-val' +
          (ownCurrent === undefined || ownCurrent === "" ? " none" : "") + '">' + esc(optionLabel(def, ownCurrent)) + "</span></div>";
      var stance = editable ? stanceSelect(name, clause, true) : ownStanceReadonly(name);
      var cells = seats.map(function (seat) { return askControl(name, def, seat, editable); }).join("");
      var rowClass = "cb-row" + (editable ? (info.key === "negotiating" ? " cq-current" : "") : " cq-locked");
      return '<div class="' + rowClass + '" data-cq-clause="' + esc(name) + '" data-cq-status="' + esc(info.raw) + '">' +
        '<span class="cb-no">' + String(index + 1).padStart(2, "0") + "</span>" +
        '<div class="cb-clause"><strong>' + esc(name) + "</strong><small>" +
        (editable ? "可修改我方与各席位立场" : "已锁定（" + esc(info.label) + "）") + "</small>" + own + "</div>" +
        stance + cells +
        '<span class="quote-status cq-status cq-' + esc(info.key) + '"><b>' + esc(info.label) + "</b></span>" +
        "</div>";
    }).join("");

    var board = '<div class="quote-board exchange-board" data-exchange-board="1">' +
      '<div class="quote-board-hint exchange-echo" id="exchangeEcho" role="status" aria-live="polite">' + echoHTML(echo) + "</div>" +
      '<div class="clause-board mq-matrix cq-mode" style="--mq-n:' + seats.length + '">' +
      '<div class="cb-head"><span>条款</span><span>我方立场</span>' +
      seats.map(seatHeadHTML).join("") + "<span>状态</span></div>" +
      '<div class="cb-list">' + rows + "</div>" +
      '<div class="cb-foot"><span class="cb-foot-stat"></span></div>' +
      "</div>" +
      '<p class="mq-legend">条件交换：只有「待讨论 / 讨论中」的条款可改；改我方立场或报价记为<b>让步</b>，改其他席位立场记为<b>索取</b>；提交后索取进入公开账本，不立即改写对方立场。</p>' +
      "</div>";

    content.innerHTML = board;
    if (overlay) {
      var card = overlay.querySelector(".modal-card");
      if (card) card.classList.add("ex-wide");
      decorateActions(overlay);
    }
    refreshEcho();
  }

  function decorateActions(overlay) {
    var primary = overlay.querySelector("#modalActions .solid-button");
    if (primary) {
      var tx = primary.querySelector(".tx");
      if (tx) tx.textContent = "提交条件交换";
      else primary.textContent = "提交条件交换";
      primary.classList.add("ex-primary");
    }
    var secondary = overlay.querySelector("#modalActions .secondary-button");
    if (secondary && !secondary.getAttribute("data-ex-close")) {
      var clone = secondary.cloneNode(true);
      clone.setAttribute("data-ex-close", "1");
      clone.textContent = "关闭";
      clone.addEventListener("click", function () {
        var close = overlay.querySelector('[data-action="close-modal"]');
        if (close) close.click();
      });
      secondary.parentNode.replaceChild(clone, secondary);
    }
  }

  /* ---------- 入口 1：报价球打开弹窗后，把普通板换成交换板 ---------- */

  function syncModal() {
    var overlay = document.getElementById("modalOverlay");
    if (!overlay) return;
    var open = overlay.classList.contains("open");
    var card = overlay.querySelector(".modal-card");
    if (!open) {
      if (card) card.classList.remove("ex-wide");
      return;
    }
    if (!selected()) return;
    var content = document.getElementById("modalContent");
    if (!content) return;
    if (content.querySelector("[data-exchange-board]")) return;
    if (!content.querySelector("#reportBoard")) return; // 不是报价板（比如重新开始确认框）
    ensureBaseline();
    renderExchange(content, overlay);
  }

  function queueRender() {
    if (renderQueued) return;
    renderQueued = true;
    (window.requestAnimationFrame || function (fn) { return window.setTimeout(fn, 16); })(function () {
      renderQueued = false;
      syncModal();
    });
  }

  /* ---------- 入口 2：选中条件交换后点「结束本轮」→ 弹出同一张交换板 ---------- */

  function openQuoteBoard() {
    var fab = document.querySelector(".report-fab");
    if (!fab) return false;
    var rect = fab.getBoundingClientRect();
    var opts = {
      bubbles: true,
      cancelable: true,
      pointerId: 900000 + (Date.now() % 1000),
      pointerType: "mouse",
      button: 0,
      clientX: rect.left + rect.width / 2,
      clientY: rect.top + rect.height / 2
    };
    try {
      fab.dispatchEvent(new PointerEvent("pointerdown", opts));
      fab.dispatchEvent(new PointerEvent("pointerup", opts));
      return true;
    } catch (error) {
      return false;
    }
  }

  /* ---------- 草稿与校验 ---------- */

  function askList() {
    var s = st();
    if (!s) return [];
    var list = [];
    Object.keys(askDrafts).forEach(function (key) {
      var sep = key.indexOf("::");
      if (sep < 0) return;
      var party = key.slice(0, sep);
      var name = key.slice(sep + 2);
      var value = askDrafts[key];
      if (value === undefined || value === null || value === "") return;
      var clause = findClause(name);
      if (!clause) return;
      var info = statusInfo(name, clause);
      if (!info.editable) return;
      var def = clauseDef(name, clause);
      var before = baselineOther(party, name);
      if (same(def, before, value)) return;
      list.push({
        party: party,
        clause: name,
        option: def && def.type === "numeric" ? Number(value) : String(value)
      });
    });
    return list;
  }

  function setAsk(party, name, raw) {
    var def = clauseDef(name, findClause(name));
    var key = party + "::" + name;
    if (raw === undefined || raw === null || raw === "") {
      delete askDrafts[key];
      return;
    }
    var value = raw;
    if (def && def.type === "numeric") {
      value = Number(raw);
      if (!Number.isFinite(value)) return;
    }
    askDrafts[key] = value;
  }

  function showToast(text) {
    var root = document.getElementById("toast");
    if (!root) return;
    var span = root.querySelector("span");
    if (span) span.textContent = text;
    else root.textContent = text;
    root.classList.add("show");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      root.classList.remove("show");
    }, 2600);
  }

  /* ---------- 与 app.js / 服务端的接线 ---------- */

  function syncSelection() {
    var s = st();
    if (!s) return;
    var sel = Array.isArray(s.selectedIds) ? s.selectedIds.join("|") : "";
    if (selected()) {
      if (!baseline || lastSelection !== sel) {
        askDrafts = Object.create(null);
        baseline = null;
        captureBaseline();
      }
    } else if (lastSelection !== sel || baseline) {
      clearExchangeState();
    }
    lastSelection = sel;
    queueRender();
  }

  /* 提交时把索取数组塞进 /action 请求体（engine-bridge 已在其前面包了一层 fetch，
     这里再包一层，顺序是 本层 → engine-bridge → 原生 fetch）。 */
  var originalFetch = window.fetch ? window.fetch.bind(window) : null;
  if (originalFetch) {
    window.fetch = function (input, init) {
      try {
        var url = typeof input === "string" ? input : (input && input.url) || "";
        if (/\/action(\?|$)/.test(url) && init && typeof init.body === "string") {
          var body = JSON.parse(init.body);
          if (body && (body.card_id === EXCHANGE_ID || body.action_type === "conditional_exchange")) {
            body.asks = askList();
            init = Object.assign({}, init, { body: JSON.stringify(body) });
          }
        }
      } catch (error) { /* 原样发送 */ }
      return originalFetch(input, init);
    };
  }

  /* 服务端结算后 app.js 会清空选卡与草稿，这里同步清掉索取 / 基线。 */
  var originalApply = api.store.applyServerState ? api.store.applyServerState.bind(api.store) : null;
  if (originalApply) {
    api.store.applyServerState = function (raw) {
      var out = originalApply(raw);
      if (!selected()) clearExchangeState();
      syncSelection();
      return out;
    };
  }

  /* 事件：选卡后捕获/清空基线 */
  document.addEventListener("click", function (event) {
    var card = event.target.closest ? event.target.closest(".strategy-card") : null;
    if (card) syncSelection();
  });

  /* 事件：「结束本轮」——条件交换一律先弹交换板，不直接提交 */
  document.addEventListener("click", function (event) {
    var button = event.target.closest ? event.target.closest(".end-turn") : null;
    if (!button || button.disabled) return;
    if (!selected()) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!openQuoteBoard()) {
      showToast("请点击右下角报价球打开条件交换");
    }
  }, true);

  /* 事件：「提交条件交换」前校验至少一条让步 + 至少一条索取 */
  document.addEventListener("click", function (event) {
    var button = event.target.closest ? event.target.closest("#modalActions .solid-button") : null;
    if (!button || !selected()) return;
    if (!document.querySelector("#modalContent [data-exchange-board]")) return;
    var echo = computeEcho();
    if (!echo.giveCount) {
      event.preventDefault();
      event.stopImmediatePropagation();
      showToast("条件交换还需要至少一条我方让步");
      return;
    }
    if (!echo.askCount) {
      event.preventDefault();
      event.stopImmediatePropagation();
      showToast("条件交换还需要至少向一方提出索取");
    }
  }, true);

  /* 事件：我方报价输入框由 app.js 收草稿，这里只刷新回显 */
  document.addEventListener("input", function (event) {
    var target = event.target;
    if (target && target.classList && target.classList.contains("ex-ask-input")) {
      setAsk(target.dataset.party, target.dataset.clause, String(target.value || "").trim());
      queueEcho();
      return;
    }
    if (selected()) queueEcho();
  });

  /* 事件：枚举索取（glide-select）与 app.js 自己的 change 处理器抢跑：
     捕获阶段先收，拦掉 app.js 把它误当成我方立场。 */
  document.addEventListener("change", function (event) {
    var glide = event.target && event.target.closest ? event.target.closest('.glide-select[data-role="ask"]') : null;
    if (glide) {
      event.stopImmediatePropagation();
      setAsk(glide.dataset.party, glide.dataset.clauseId, glide.dataset.value);
      queueEcho();
      return;
    }
    if (selected()) queueEcho();
  }, true);

  /* 观察弹窗：app.js 一打开报价板，就把内容换成交换板 */
  function boot() {
    var overlay = document.getElementById("modalOverlay");
    if (overlay) {
      var observer = new MutationObserver(function () { queueRender(); });
      observer.observe(overlay, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    }
    injectStyle();
    syncSelection();
    queueRender();
  }

  function injectStyle() {
    if (document.getElementById("exchange-mode-style")) return;
    var style = document.createElement("style");
    style.id = "exchange-mode-style";
    style.textContent = [
      ".modal-card.ex-wide { width: min(1080px, 94vw); }",
      ".exchange-board .exchange-echo { margin: 0 0 12px; padding: 10px 14px; border: 1px dashed var(--line-strong); background: var(--gold-soft); }",
      ".exchange-echo > p { margin: 0; }",
      ".exchange-echo-rule { color: var(--text-soft); font-size: 11.5px; line-height: 1.7; }",
      ".exchange-echo-head { display: flex; align-items: baseline; gap: 10px; margin-top: 8px; color: var(--text); font-size: 12px; }",
      ".exchange-echo-head b { font-weight: 500; }",
      ".exchange-echo-head span { color: var(--gold-bright); }",
      ".exchange-echo-list { display: grid; gap: 4px; margin: 6px 0 0; padding: 0; list-style: none; color: var(--text-soft); font-size: 11.5px; }",
      ".exchange-echo-list li { display: flex; align-items: flex-start; gap: 6px; }",
      ".exchange-echo-list b { color: var(--text); font-weight: 500; }",
      ".exchange-echo-tag { flex: none; display: inline-block; min-width: 36px; padding: 0 5px; border: 1px solid var(--line-strong); font-size: 10px; line-height: 1.6; text-align: center; }",
      ".exchange-echo-tag.give { border-color: var(--green); color: var(--green); }",
      ".exchange-echo-tag.ask { border-color: var(--amber); color: var(--amber); }",
      ".exchange-echo-empty { color: var(--muted); }",
      ".exchange-echo-warning { margin: 6px 0 0; color: var(--red); font-size: 11px; }",
      ".exchange-board .cb-row.cq-current { cursor: default; }",
      ".exchange-board .cb-row .cb-clause small { display: block; margin: 2px 0 5px; color: var(--muted); }",
      ".exchange-board .cb-row { cursor: default; }",
      ".exchange-board .ex-ask-input { width: 100%; min-width: 0; max-width: none; padding: 3px 5px; border: 1px solid var(--gold); border-radius: 3px; background: rgba(0,0,0,.32); color: var(--text); font-size: 12px; text-align: center; }",
      ".exchange-board .cb-opponent .glide-select { width: 100%; min-width: 0; }",
      ".exchange-board .cb-opponent .glide-select__trigger { width: 100%; padding: 2px 6px; font-size: 11px; height: 28px; }",
      ".exchange-board .cb-opponent .glide-select__menu { min-width: 170px; }",
      ".exchange-board .cb-opponent .glide-select__option { padding: 0 7px 0 9px; }",
      ".exchange-board .cb-clause .cb-val { display: inline-block; }",
      ".exchange-board .mq-legend { margin: 10px 0 0; font-size: 10.5px; line-height: 1.7; color: var(--muted); }",
      ".exchange-board .mq-legend b { color: var(--text-soft); font-weight: 500; }",
      ".fx-submit.ex-primary:not(.ld):not(.ok) { width: 148px; }",
      "@media (max-width: 560px) { .modal-card.ex-wide { width: 94vw; } .fx-submit.ex-primary { width: 132px; } }"
    ].join("\n");
    (document.head || document.documentElement).appendChild(style);
  }

  window.__exchangeMode = {
    open: openQuoteBoard,
    asks: askList,
    echo: computeEcho,
    refresh: function () { refreshEcho(); queueRender(); }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();

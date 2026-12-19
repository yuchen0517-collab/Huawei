/* ================================================================
   对方态势 · 席位列补丁（多边谈判版）
   ================================================================
   对应组件：ui-kit/components/37-opponent-avatars/37-opponent-avatars.css

   为什么单独一个文件：
     js/app.js 是打包产物，仓库里没有源码。这里用「补 DOM + 捕获点击」的方式
     把「对方态势」从「一个对手」升级成「全部对方席位」，不动 bundle 一个字节。

   做四件事：
     ① 席位列
        从 serverScenario.parties 里取「除我方以外的所有席位」（六方即五席），
        按场景顺序排成头像组；国旗直接复用席位条 #targetBar 里的 SVG，
        引擎不认识的 actor（没有国旗）退化成「一个字的圆」。
        没有会话时（静态页 / 设计稿，且 URL 不带 session= / demo=）名单退到底部
        席位条已经渲染出来的那几席，数值显示「—」，不编数据。
        原来的抬头行（国旗 + 名字 + 立场）不再渲染：旗子就在圆里，选中的一枚用金环
        标出，名字在散开时淡入；四格数值直接跟在席位列下面。
        只有一方对手时不加这一行——原来的抬头已经够读，避免同一个国旗出现两次。

     ② 叠起 / 散开
        叠起：最多 4 个圆，>4 方时前 3 个 + 「+N」，其余头像压在 +N 圆下面。
        散开：点任一头像或 +N → 整排向右散开，相邻 40ms；名字淡入。
        点的是头像时顺带切到这一席（散开 + 换数值一步到位）；
        点 +N 只散开、不换人。
        点哪个头像只换下方四格数值，不改变发言对象
        （发言对象仍归 33-target-bar；把「看态势」和「对谁发言」分开）。

     ③ 收回
        点「收起」胶囊 → 反序收回（最右先走）。
        「对方态势」这一段折叠时直接收起、不先播收回；折叠瞬间把席位列重建成
        叠起的新 DOM（只改 data-expanded 的话，收回过渡会被挂住，下次展开时补播）。

     ④ 四格数值
        公开形象 / 对我信任 / 核心利益 / 合作窗口，数值取自 server.indices[席位]，
        与左侧「三项指数」同一份口径；本轮增减由上一轮快照现算，
        合作窗口跨档时带 ↑ / ↓。

   跨重渲染：app.js 每次提交都会整块重画 #situationPanel（outerHTML），
   所以这里用 MutationObserver 盯着 body，重画后按模块里的 expanded / picked
   复原，数据没变就不重画（避免动画被打断）。

   依赖的对外接口：window.__diplomat.store.state
     · serverScenario.parties[].{actor,name,role}
     · server.indices[actor].{interest,image,trust}
     · round / version / targetParty
   ================================================================ */
(function () {
  "use strict";

  var PANEL_ID = "#situationPanel";
  var BLOCK = ".opponent-situation";
  var MAX_FACE = 4;   // 叠起时最多几个圆（含 +N）

  var expanded = false;  // 席位列是否散开（跨重渲染保留）
  var picked = "";       // 用户点过的席位；空串 = 跟着发言对象走
  var roundState = null; // { round, values, delta, prev } 上一轮快照，算本轮增减
  var model = null;      // 最近一次渲染的数据（点选时只重画四格）

  /* ---------- 小工具 ---------- */

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>'"]/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[ch];
    });
  }

  function state() {
    var api = window.__diplomat;
    return api && api.store ? api.store.state : null;
  }

  function blockOf(root) {
    return (root || document).querySelector(PANEL_ID + " " + BLOCK);
  }

  /* 名字去掉「代表团」与后缀，给圆下面那一行用：美国代表团 BIS组 → 美国 */
  function shortName(name) {
    var text = String(name || "");
    var cut = text.indexOf("代表团");
    if (cut > 0) text = text.slice(0, cut);
    text = text.replace(/[·\s].*$/, "").trim();
    if (!text) text = String(name || "").trim().slice(0, 2);
    return text.length > 4 ? text.slice(0, 4) : text;
  }

  function cleanName(name, id) {
    var text = String(name || "").replace(/\s*·\s*我方\s*$/, "").trim();
    return text || String(id || "");
  }

  /* 国旗：直接借用席位条里已经渲染好的那张 SVG，不在补丁里复制一份旗子 */
  function flagOf(id) {
    if (!/^[A-Za-z0-9_-]+$/.test(id)) return "";
    var node = document.querySelector('#targetBar [data-target="' + id + '"] .mini-avatar > svg');
    if (!node) node = document.querySelector(".speech .avatar.avatar-" + id + " > svg");
    return node ? node.outerHTML : "";
  }

  /* ---------- 取数 ---------- */

  /* 带 session=/demo= 打开时页面会异步补进真实局面，别先拿演示席位顶一下（会闪一下错的名单） */
  function inSessionMode() {
    try {
      var query = new URLSearchParams(window.location.search);
      return !!(query.get("session") || query.get("demo") === "1");
    } catch (error) {
      return false;
    }
  }

  /* 没有会话时（设计稿 / 静态页）：名单退到底部席位条已经渲染出来的那几席 */
  function seatRoster() {
    var out = [];
    Array.prototype.forEach.call(document.querySelectorAll("#targetBar [data-target]"), function (node) {
      var id = node.getAttribute("data-target");
      if (!id || id === "all") return;
      var label = node.querySelector(".target-tab-name");
      var name = label ? label.textContent.trim() : "";
      out.push({ id: id, name: name || id.toUpperCase(), self: false });
    });
    return out;
  }

  function opponentsOf(st) {
    var scenario = st.serverScenario || {};
    var parties = Array.isArray(scenario.parties) ? scenario.parties : [];
    if (!parties.length) return inSessionMode() ? [] : seatRoster();

    var viewer = (st.server && st.server.viewer) || "";
    if (!viewer) {
      var mine = parties.filter(function (p) { return p && p.role === "我方"; })[0];
      viewer = mine ? String(mine.actor || "") : String((parties[0] || {}).actor || "");
    }

    return parties.map(function (party, index) {
      var id = String((party && (party.actor || party.id)) || "");
      return {
        id: id,
        name: cleanName(party && party.name, id || "P" + (index + 1)),
        self: !id || id === viewer
      };
    }).filter(function (party) { return party.id && !party.self; });
  }

  function metricOf(st, id) {
    var raw = (((st.server || {}).indices || {})[id]) || {};
    function pick(key) {
      var value = Number(raw[key]);
      return Number.isFinite(value)
        ? Math.max(0, Math.min(100, Math.round(value)))
        : null;
    }
    return { interest: pick("interest"), image: pick("image"), trust: pick("trust") };
  }

  /* 合作窗口：和 app.js 里 Mo() 的阈值保持一致（65 / 35） */
  function windowOf(trust) {
    if (trust == null) return "";
    return trust >= 65 ? "开放" : trust >= 35 ? "有限开放" : "收紧";
  }

  /* 本轮增减：按「轮」留一份快照，同一轮的多次重画不重复算 */
  function diffFor(round, values) {
    if (!roundState) {
      roundState = { round: round, values: values, delta: {}, prev: {} };
      return roundState;
    }
    if (round === roundState.round) return roundState;
    if (round < roundState.round || round - roundState.round > 1) {
      roundState = { round: round, values: values, delta: {}, prev: {} };
      return roundState;
    }
    var prev = roundState.values;
    var delta = {};
    Object.keys(values).forEach(function (id) {
      var now = values[id] || {};
      var before = prev[id] || {};
      var out = {};
      ["interest", "image", "trust"].forEach(function (key) {
        out[key] = now[key] == null || before[key] == null ? null : now[key] - before[key];
      });
      delta[id] = out;
    });
    roundState = { round: round, values: values, delta: delta, prev: prev };
    return roundState;
  }

  /* ---------- 标记 ---------- */

  function deltaHTML(value) {
    if (value == null || Math.round(value) === 0) return "";
    var n = Math.round(value);
    return '<b class="delta ' + (n > 0 ? "up" : "down") + '" title="本轮变化">'
      + (n > 0 ? "+" + n : String(n)) + "</b>";
  }

  function valueHTML(value, delta) {
    return value == null ? "—" : String(value) + deltaHTML(delta);
  }

  function faceHTML(party) {
    return party.flag
      ? '<span class="oa-face" aria-hidden="true">' + party.flag + "</span>"
      : '<span class="oa-face is-letter" aria-hidden="true">' + esc(party.initial) + "</span>";
  }

  function groupHTML(m) {
    var total = m.opponents.length;
    var html = '<div class="oa-group" data-expanded="' + (expanded ? "true" : "false")
      + '" role="group" aria-label="对方席位 · ' + total + " 方"
      + '" style="--oa-n:' + total + '">';

    m.opponents.forEach(function (party, index) {
      var buried = total > MAX_FACE && index >= MAX_FACE - 1;
      html += '<button class="oa-avatar" type="button" data-party="' + esc(party.id)
        + '" style="--oa-i:' + index + '"'
        + (buried ? ' data-buried="1"' : "")
        + ' aria-pressed="' + (party.id === m.picked ? "true" : "false") + '"'
        + ' aria-label="查看' + esc(party.name) + '态势"'
        + ' title="' + esc(party.name) + '">'
        + faceHTML(party)
        + '<span class="oa-name">' + esc(party.short) + "</span>"
        + "</button>";
    });

    if (total > MAX_FACE) {
      var hidden = total - (MAX_FACE - 1);
      html += '<button class="oa-avatar oa-more" type="button" data-oa-toggle'
        + ' aria-expanded="' + (expanded ? "true" : "false") + '"'
        + ' aria-label="展开其余 ' + hidden + ' 方" title="还有 ' + hidden + ' 方"'
        + ' style="--oa-i:' + (MAX_FACE - 1) + '">'
        + '<span class="oa-face" aria-hidden="true"><b>+' + hidden + "</b></span>"
        + "</button>";
    }

    html += '<button class="oa-collapse" type="button" data-oa-toggle'
      + ' aria-label="收起对方头像">收起</button>';
    return html + "</div>";
  }

  function gridHTML(party) {
    var values = party.values || {};
    var delta = party.delta || {};
    var windowLabel = party.window;
    return '<div class="situation-grid">'
      + "<div><span>公开形象</span><strong>" + valueHTML(values.image, delta.image) + "</strong></div>"
      + "<div><span>对我信任</span><strong>" + valueHTML(values.trust, delta.trust)
      + (windowLabel ? " <i>" + esc(windowLabel) + "</i>" : "") + "</strong></div>"
      + "<div><span>核心利益</span><strong>" + valueHTML(values.interest, delta.interest) + "</strong></div>"
      + "<div><span>合作窗口</span><strong>"
      + (windowLabel ? esc(windowLabel) + party.shift : "—")
      + "</strong></div>"
      + "</div>";
  }

  function sigOf(m) {
    var body = m.opponents.map(function (party) {
      var v = party.values || {};
      var d = party.delta || {};
      return [party.id, party.name, v.image, v.trust, v.interest,
        d.image, d.trust, d.interest, party.shift].join(",");
    }).join(";");
    return [m.round, m.version, m.picked, body].join("|");
  }

  /* ---------- 渲染 ---------- */

  function build(block, m) {
    block.innerHTML = groupHTML(m) + gridHTML(m.selected);
    var group = block.querySelector(".oa-group");
    if (group) group.setAttribute("data-sig", sigOf(m));
    model = m;
  }

  /* 换了选中席位：只重画四格数值，头像组不拆（保住散开动画与焦点） */
  function paint(block, m) {
    var selected = m.selected;
    Array.prototype.forEach.call(block.querySelectorAll(".oa-avatar[data-party]"), function (card) {
      card.setAttribute("aria-pressed",
        card.getAttribute("data-party") === selected.id ? "true" : "false");
    });
    var grid = block.querySelector(".situation-grid");
    if (grid) grid.outerHTML = gridHTML(selected);
    var group = block.querySelector(".oa-group");
    if (group) group.setAttribute("data-sig", sigOf(m));
    model = m;
  }

  function selectedOf(m) {
    return m.opponents.filter(function (party) { return party.id === m.picked; })[0] || m.opponents[0];
  }

  function buildModel(st) {
    var parties = opponentsOf(st);
    if (parties.length < 2) return null; // 只有一方时保持 app.js 原来的 head，不重复国旗

    var round = Math.max(1, Number(st.round) || 1);
    var values = {};
    parties.forEach(function (party) { values[party.id] = metricOf(st, party.id); });

    var diff = diffFor(round, values);
    var opponents = parties.map(function (party) {
      var value = values[party.id];
      var delta = diff.delta[party.id] || {};
      var windowLabel = windowOf(value.trust);
      var prevTrust = (diff.prev[party.id] || {}).trust;
      var prevWindow = windowOf(prevTrust == null ? null : prevTrust);
      var shift = "";
      if (windowLabel && prevWindow && prevWindow !== windowLabel && prevTrust != null) {
        var up = value.trust > prevTrust;
        shift = '<i class="window-shift ' + (up ? "up" : "down") + '">'
          + (up ? "↑" : "↓") + "</i>";
      }
      var flag = flagOf(party.id);
      return {
        id: party.id,
        name: party.name,
        short: shortName(party.name),
        initial: shortName(party.name).slice(0, 1) || party.id.slice(0, 1).toUpperCase(),
        flag: flag,
        values: value,
        delta: delta,
        window: windowLabel,
        shift: shift
      };
    });

    var pickedId = "";
    if (picked && opponents.some(function (p) { return p.id === picked; })) {
      pickedId = picked;
    } else if (typeof st.targetParty === "string"
      && opponents.some(function (p) { return p.id === st.targetParty; })) {
      pickedId = st.targetParty;
    } else {
      pickedId = opponents[0].id;
    }

    var m = {
      round: round,
      version: Number(st.version) || 0,
      picked: pickedId,
      opponents: opponents
    };
    m.selected = selectedOf(m);
    return m;
  }

  function sync() {
    var st = state();
    if (!st) return;
    var block = blockOf(document);
    if (!block) return;

    var next = buildModel(st);
    if (!next) { model = null; return; }

    var group = block.querySelector(".oa-group");
    if (!group) { build(block, next); return; }
    if (group.getAttribute("data-sig") !== sigOf(next)) { build(block, next); return; }
    if (!model || model.picked !== next.picked) paint(block, next);
  }

  /* ---------- 交互 ---------- */

  function groupOf(node) {
    return node && node.closest ? node.closest(".oa-group") : null;
  }

  function setExpanded(value, group) {
    expanded = !!value;
    if (!group) group = document.querySelector(PANEL_ID + " " + BLOCK + " .oa-group");
    if (!group) return;
    group.setAttribute("data-expanded", expanded ? "true" : "false");
    var badge = group.querySelector(".oa-more");
    if (badge) badge.setAttribute("aria-expanded", expanded ? "true" : "false");
  }

  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;

    var group = groupOf(target);
    if (group) {
      var chip = target.closest(".oa-collapse");
      var more = target.closest(".oa-more");
      var card = target.closest(".oa-avatar[data-party]");
      if (chip || more) {
        event.preventDefault();
        setExpanded(!expanded, group);
        return;
      }
      if (!card) return;
      event.preventDefault();
      var id = card.getAttribute("data-party");
      if (!expanded) setExpanded(true, group); // 点哪一席：散开 + 直接切到这一席
      if (!id) return;
      var block = card.closest(BLOCK);
      if (!block || !model || model.picked === id) return;
      picked = id;
      var m = {
        round: model.round,
        version: model.version,
        picked: id,
        opponents: model.opponents
      };
      m.selected = selectedOf(m);
      paint(block, m);
      return;
    }
  }, false);

  /* 折叠「对方态势」：直接关，不先播收回。
     这里不能只改 data-expanded —— 收回的过渡会在 <details> 收起时被挂住，
     下次展开时接着播（看起来就像展开时又收回了一次）。所以整段重建成叠起的新 DOM：
     新节点一上来就是终态，不产生任何过渡。 */
  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    var summary = target.closest("summary");
    if (!summary) return;
    var details = summary.parentElement;
    if (!details || details.tagName !== "DETAILS" || !details.open) return;
    if (!details.querySelector(BLOCK)) return;
    var group = details.querySelector(".oa-group");
    if (!group || !expanded) return;

    expanded = false;
    var block = details.querySelector(BLOCK);
    if (block && model) {
      build(block, model);   // 新 DOM 直接是叠起态，没有可播的过渡
    } else {
      setExpanded(false, group);
    }
  }, true);

  /* ---------- 启动 ---------- */

  var queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    (window.requestAnimationFrame || function (fn) { return window.setTimeout(fn, 16); })(function () {
      queued = false;
      sync();
    });
  }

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

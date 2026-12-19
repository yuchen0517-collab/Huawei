/* ================================================================
   顶栏工具组 · 角色卡 / 手册
   ================================================================
   对应组件：ui-kit/components/35-topbar-tools/35-topbar-tools.css
             （样式在组件库里，两个牌桌共用；本文件只补 DOM + 交互）
   挂载点：Diplomat-单文件版/index.html 的 </body> 前
   打包：ui-kit/tools/pack_single.py 把它和 app.js 一起内联进
         UI/Diplomat-单文件版.html —— 那个 .html 是产物，别手改。

   为什么是运行时补丁：
     app.js 是打包产物不动，顶栏由它的模板字符串渲染（`header.topbar` 的
     .brand-zone），初始化时整块重建 #app。这里用 MutationObserver 盯着品牌区，
     确保两个按钮在正式状态控制层完成渲染后补回去。
     与 Diplomat-多边谈判/js/topbar-tools.js 是同一套做法，只有两处按双边牌桌改：

       · 演示页基址。flip-card-demo/ 与 event-scroll-demo/ 都在 UI/ 下，
         跟两版页面的相对位置却不同：
           目录版 UI/Diplomat-单文件版/index.html → ../flip-card-demo/…
           产物   UI/Diplomat-单文件版.html       → flip-card-demo/…
         用「页面所在目录是不是 Diplomat-*」判断，一份脚本两种形态通用，
         打包时不用改写路径（见 demoBase）。

       · 席位兜底。双边牌桌不把席位写进 URL（只有大厅带过来的 ?player=），
         所以多了从对话流「我方」气泡里认席位的第三层（见 seatFromDom）。
         仍然认不出就不带 ?seat=，退回整副演示牌——和多边那版一致。

   两个按钮都落在「DIPLOMAT · 外交谈判模拟器」右边：
     · 角色卡 —— 卡片图标 + 文字。装的是**进入谈判桌前的同一张卡**：
       flip-card-demo/index.html?case=&seat=（开场引导第二屏那个页面），
       不另做一版渲染，所以文字、排版、翻转、锁定都和开场一模一样。
     · 手册   —— 书本简笔画 + 「手册」二字。装的是开场第一屏那本简报书：
       event-scroll-demo/背景卡ing.html?case=&seat=。
     两个 URL 的 ?case= / ?seat= 都用同一套算法（与 ../intro-sequence.js 一致）：
     ?player= → neg-scene.you → neg-pick.you；topic 按同一张表映射到三个案例。

   浮层（两枚共用一套）的关闭手势：
     · 子页自己上报：简报的 × ／ 点纸张以外 ／ Esc，角色卡的 Esc ／ 点卡片以外
       → 子页 postMessage，这里收；跨源（file://）也成立。
     · 角色卡那张在锁定态没有自己的 ×，所以外层这枚常驻；手册正常靠书自带的 ×。
     · 载入失败（8 秒没起来）→ 露出外层 ×，别把人困住。
   ================================================================ */
(function () {
  "use strict";

  var TOOLS_CLASS = "brand-tools";

  /* 卡片图标（圆角框 + 内线） */
  var CARD_ICON =
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
    '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/>' +
    '<path d="M3.5 9.5h17M7 15.5h5"/>' +
    "</svg>";

  /* 书本简笔画：翻开的两页 + 中缝，线条与卡片图标同一笔宽 */
  var BOOK_ICON =
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
    '<path d="M12 6.2C10.2 4.8 7.8 4.2 4.5 4.2v12.9c3.3 0 5.7.6 7.5 2 1.8-1.4 4.2-2 7.5-2V4.2c-3.3 0-5.7.6-7.5 2Z"/>' +
    '<path d="M12 6.2v12.9"/>' +
    "</svg>";

  /* ---------- 案例 / 席位：与 ../intro-sequence.js 同表 ----------
     引导跑过之后直接问它要（window.DiplomatIntro 仍在）；
     没跑引导（?intro=0 或席位对不上）时它不挂，就在这边按同一套规则兜底。 */
  var CASE_SEATS = {
    "sixparty-2005": ["cn", "us", "kp", "kr", "jp", "ru"],
    "chip-2025": ["cn", "us"],
    "us-france-dst-2021": ["us", "fr"],
  };
  var CASE_BY_TOPIC = {
    "chip-2025": "chip-2025",
    "us-france-dst-2021": "us-france-dst-2021",
    "sixparty-2005": "sixparty-2005",
    compute: "chip-2025",
    chipcase: "chip-2025",
    cnyeur: "us-france-dst-2021",
  };

  function readJSON(key) {
    try {
      return JSON.parse(localStorage.getItem(key) || "null");
    } catch (error) {
      return null;
    }
  }

  /* 演示页就在 UI/ 下、跟两版页面同级不同层：
       目录版 UI/Diplomat-单文件版/index.html → 上跳一级
       产物   UI/Diplomat-单文件版.html       → 同级
     页面所在目录名以 Diplomat- 开头就上跳，别处按同级算。 */
  function demoBase() {
    var dir = location.pathname.replace(/\/[^/]*$/, "/");
    var name = dir.replace(/\/+$/, "").split("/").pop() || "";
    return /^Diplomat-/.test(name) ? "../" : "";
  }

  function currentCaseId() {
    var intro = window.DiplomatIntro;
    if (intro && typeof intro.caseId === "function") {
      try {
        var known = intro.caseId();
        if (known) return known;
      } catch (error) {
        /* 接口在但还没算出来：走下面的兜底 */
      }
    }
    var params = new URLSearchParams(location.search);
    var scene = readJSON("neg-scene") || {};
    var topic = params.get("topic") || scene.topicId || "";
    return CASE_BY_TOPIC[topic] || "chip-2025";
  }

  /* 双边牌桌只有两方，本页没有 ?player= 时席位就得自己认：
     avatar 的 class 是 avatar-<席位 id>，.self-speech 只有本人那一方才有。
     认不出返回 ""——宁可不锁，也不把对面那方的机密页当自己的摆出来。 */
  function seatFromDom(seats) {
    var nodes = document.querySelectorAll(".self-speech .avatar, .self-speech .mini-avatar");
    for (var i = 0; i < nodes.length; i++) {
      var match = /(?:^|\s)avatar-([a-z]+)(?:\s|$)/.exec(nodes[i].className || "");
      if (match && seats.indexOf(match[1]) > -1) return match[1];
    }
    return "";
  }

  function currentSeatId(caseId) {
    var seats = CASE_SEATS[caseId] || [];
    var intro = window.DiplomatIntro;
    if (intro && typeof intro.seat === "function") {
      try {
        var known = intro.seat();
        if (known && seats.indexOf(known) > -1) return known;
      } catch (error) {
        /* 同 currentCaseId */
      }
    }
    var params = new URLSearchParams(location.search);
    var scene = readJSON("neg-scene") || {};
    var pick = readJSON("neg-pick") || {};
    var seat = params.get("player") || scene.you || pick.you || "";
    if (seats.indexOf(seat) > -1) return seat;
    return seatFromDom(seats);
  }

  function caseQuery(caseId, seatId) {
    var query = new URLSearchParams();
    query.set("case", caseId);
    if (seatId) query.set("seat", seatId);
    return query.toString();
  }

  function demoUrl(file, caseId, seatId) {
    return new URL(
      demoBase() + file + "?" + caseQuery(caseId, seatId),
      location.href
    ).href;
  }

  /* 开场第一屏那本简报书 */
  function briefingUrl(caseId, seatId) {
    return demoUrl("event-scroll-demo/背景卡ing.html", caseId, seatId);
  }

  /* 开场第二屏那张卡：同一个页面、同一份 data.<case>.js、同一个 ?seat= 锁定 */
  function cardUrl(caseId, seatId) {
    return demoUrl("flip-card-demo/index.html", caseId, seatId);
  }

  /* ---------- 一轮：品牌区里补两个按钮 ---------- */
  function buildTools() {
    var wrap = document.createElement("div");
    wrap.className = TOOLS_CLASS;
    wrap.innerHTML =
      '<button class="brand-tool" type="button" data-tool="role-card" aria-haspopup="dialog" title="角色卡 · 公开页 / 机密页">' +
      CARD_ICON +
      '<span class="brand-tool__label">角色卡</span>' +
      "</button>" +
      '<button class="brand-tool" type="button" data-tool="manual" aria-haspopup="dialog" title="手册 · 谈判背景与议题">' +
      BOOK_ICON +
      '<span class="brand-tool__label">手册</span>' +
      "</button>";
    return wrap;
  }

  /* 已存在就什么都不做；app 重渲染把整块冲掉后再补回来 */
  function ensureTools() {
    var zone = document.querySelector(".topbar .brand-zone");
    if (!zone) return;
    if (zone.querySelector("." + TOOLS_CLASS)) return;
    var copy = zone.querySelector(".brand-copy");
    if (!copy) return;
    copy.insertAdjacentElement("afterend", buildTools());
  }

  /* ---------- 整屏 iframe 浮层：手册 / 角色卡共用 ----------
     外壳长相见 ui-kit/components/35-topbar-tools/ 的 .bm-*。
     子页负责自己的内容与关闭手势。 */
  function RemotePanel(options) {
    this.title = options.title;
    this.frameTitle = options.frameTitle || options.title;
    /* 空字符串 = 这一屏不写载入提示；不传才用默认文案 */
    this.loadingText =
      options.loadingText === undefined ? "正在载入…" : options.loadingText;
    this.extraClass = options.extraClass || "";
    this.alwaysClose = !!options.alwaysClose;
    this.reloadOnOpen = !!options.reloadOnOpen;

    this.layer = null;
    this.frame = null;
    this.closeBtn = null;
    this.loading = null;
    this.open = false;
    this.loaded = false;
    this.watchdog = 0;
    this.lastFocus = null;
  }

  RemotePanel.prototype.build = function () {
    if (this.layer) return;
    var self = this;

    var layer = document.createElement("div");
    layer.className = "bm-overlay" + (this.extraClass ? " " + this.extraClass : "");
    layer.tabIndex = -1;
    layer.setAttribute("role", "dialog");
    layer.setAttribute("aria-modal", "true");
    layer.setAttribute("aria-label", this.title);
    layer.setAttribute("aria-hidden", "true");
    layer.innerHTML =
      '<iframe class="bm-frame" title="' + this.frameTitle + '" allow="fullscreen"></iframe>' +
      /* 不写字就不给这个节点：角色卡只要那张卡，不要「正在翻开…」 */
      (this.loadingText ? '<p class="bm-loading">' + this.loadingText + "</p>" : "") +
      '<button class="bm-close" type="button" aria-label="关闭' + this.title +
      '" title="关闭' + this.title + '（Esc）">\u00d7</button>';

    document.body.appendChild(layer);

    this.layer = layer;
    this.frame = layer.querySelector(".bm-frame");
    this.closeBtn = layer.querySelector(".bm-close");
    this.loading = layer.querySelector(".bm-loading");

    this.frame.addEventListener("load", function () {
      if (!self.frame.getAttribute("src")) return;
      self.loaded = true;
      window.clearTimeout(self.watchdog);
      self.hideLoading();
    });

    this.closeBtn.addEventListener("click", function () {
      self.hide();
    });
    layer.addEventListener("click", function (event) {
      if (event.target === layer) self.hide();
    });
  };

  RemotePanel.prototype.showLoading = function () {
    if (this.loading) this.loading.classList.remove("is-hidden");
  };

  RemotePanel.prototype.hideLoading = function () {
    if (this.loading) this.loading.classList.add("is-hidden");
    if (this.closeBtn && !this.alwaysClose) this.closeBtn.classList.remove("is-shown");
  };

  RemotePanel.prototype.armWatchdog = function () {
    var self = this;
    window.clearTimeout(this.watchdog);
    this.watchdog = window.setTimeout(function () {
      if (!self.open || self.loaded) return;
      if (self.closeBtn) self.closeBtn.classList.add("is-shown");
      if (self.loading) self.loading.textContent = "没能载入，可按 × 关闭";
    }, 8000);
  };

  RemotePanel.prototype.show = function (url) {
    this.build();
    if (this.open) return;
    this.open = true;
    this.lastFocus = document.activeElement;

    if (this.frame.getAttribute("src") !== url) {
      this.frame.src = url;
      this.loaded = false;
    } else if (this.reloadOnOpen) {
      /* 上一次可能被翻到机密页：重载回公开页，跟开场那张一样从头看 */
      try {
        this.frame.contentWindow.location.reload();
      } catch (error) {
        /* file:// 拿不到子页 window：留着上次那一面也能看 */
      }
      this.loaded = false;
    }

    if (!this.loaded) {
      if (this.loading) this.loading.textContent = this.loadingText;
      this.showLoading();
      this.armWatchdog();
    }

    this.layer.classList.add("open");
    this.layer.setAttribute("aria-hidden", "false");
    this.layer.focus();
  };

  RemotePanel.prototype.hide = function () {
    if (!this.open) return;
    this.open = false;
    window.clearTimeout(this.watchdog);
    this.layer.classList.remove("open");
    this.layer.setAttribute("aria-hidden", "true");
    var back = this.lastFocus;
    if (back && back.isConnected && back.focus) back.focus();
    this.lastFocus = null;
  };

  var manual = new RemotePanel({
    title: "谈判手册",
    frameTitle: "谈判手册 · 背景卡",
    loadingText: "正在展开手册…",
  });

  var cardPanel = new RemotePanel({
    title: "角色卡",
    frameTitle: "角色卡 · 公开页 / 机密页",
    loadingText: "", /* 不写字：开场那张卡也没有载入提示 */
    extraClass: "bm-overlay--card",
    alwaysClose: true, /* 锁定态子页没有自己的 ×，外层这枚常驻 */
    reloadOnOpen: true, /* 每次点开都从公开页开始 */
  });

  var panels = [manual, cardPanel];

  /* 子页（嵌入态）上报关闭手势：谁在开就关谁 */
  window.addEventListener("message", function (event) {
    var data = event.data;
    if (!data || data.namespace !== "diplomat-intro") return;
    panels.forEach(function (panel) {
      if (!panel.open) return;
      var win = panel.frame && panel.frame.contentWindow;
      if (win && event.source && event.source !== win) return;
      panel.hide();
    });
  });

  /* 焦点在 iframe 里时 Esc 由子页上报；焦点在父页时这里兜住 */
  document.addEventListener(
    "keydown",
    function (event) {
      if (event.key !== "Escape" && event.key !== "Esc") return;
      var open = manual.open ? manual : cardPanel.open ? cardPanel : null;
      if (!open) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      open.hide();
    },
    true
  );

  /* ---------- 点击 ----------
     捕获阶段先拦住：按钮没有 data-action，但别让 app 的全局委托再跑一遍 */
  document.addEventListener(
    "click",
    function (event) {
      var target = event.target;
      if (!target || !target.closest) return;
      var btn = target.closest(".brand-tool");
      if (!btn) return;

      event.preventDefault();
      event.stopImmediatePropagation();

      var tool = btn.dataset.tool;
      var caseId = currentCaseId();
      var seat = currentSeatId(caseId);

      if (tool === "role-card") {
        if (manual.open) manual.hide();
        cardPanel.show(cardUrl(caseId, seat));
      } else if (tool === "manual") {
        if (cardPanel.open) cardPanel.hide();
        manual.show(briefingUrl(caseId, seat));
      }
    },
    true
  );

  /* ---------- 观察：#app 每次重渲染后补回按钮 ---------- */
  var queued = false;
  var observer = new MutationObserver(function () {
    if (queued) return;
    queued = true;
    (window.requestAnimationFrame || function (fn) { setTimeout(fn, 16); })(function () {
      queued = false;
      ensureTools();
    });
  });

  function boot() {
    ensureTools();
    if (document.body) {
      observer.observe(document.body, { childList: true, subtree: true });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();

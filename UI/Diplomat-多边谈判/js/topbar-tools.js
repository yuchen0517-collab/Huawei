/* ================================================================
   顶栏工具组 · 帮助圆钮（问号）
   ================================================================
   对应组件：ui-kit/components/35-topbar-tools/35-topbar-tools.css

   为什么是运行时补丁：
     顶栏由 app.js 的模板字符串渲染（见 `header.topbar` 的 `.brand-zone`），
     初始化时会重建 #app。这里用 MutationObserver 盯着品牌区，确保问号
     按钮在正式状态控制层完成渲染后补回去。
     与 js/index-object.js 补「全场」席位是同一套做法。

   一枚圆钮，四个入口：
     原来直接摆在顶栏的「角色卡 / 手册」收进问号按钮打开的小框里：
     · 角色卡 —— flip-card-demo/index.html?case=&seat=
     · 简报   —— event-scroll-demo/背景卡ing.html?case=&seat=
     · 谈判树 —— 点一下 app.js 顶栏自己的 [data-action="show-tree"]，
                  复用真实抽屉的渲染、关闭与焦点回收
     · 使用手册 —— 本文件内置的快速操作说明浮层

     两个 demo URL 的 ?case= / ?seat= 都用同一套算法（与 ../intro-sequence.js
     一致）：?player= → neg-scene.you → neg-pick.you；topic 按同一张表映射
     到四个案例。

   浮层（角色卡 / 简报共用一套）的关闭手势：
     · 子页自己上报：简报的 × ／ 点纸张以外 ／ Esc，角色卡的 Esc ／ 点卡片以外
       → 子页 postMessage，这里收；跨源（file://）也成立。
     · 角色卡那张在锁定态没有自己的 ×，所以外层这枚常驻；简报正常靠书自带的 ×。
     · 载入失败（8 秒没起来）→ 露出外层 ×，别把人困住。
   ================================================================ */
(function () {
  "use strict";

  var TOOLS_CLASS = "brand-tools";
  var HELP_MENU_ID = "diplomatHelpMenu";
  var TREE_HIDE_STYLE_ID = "diplomat-help-hide-tree";

  /* 右上角那枚「谈判树」已经收进问号小框，不再单独占顶栏位置。
     只隐藏多边页（这份脚本只在多边页加载），节点仍留在 DOM 里：
     小框里的「谈判树」直接点它，复用 app.js 真实的抽屉与状态逻辑。 */
  function hideTopbarTreeButton() {
    if (document.getElementById(TREE_HIDE_STYLE_ID)) return;
    var style = document.createElement("style");
    style.id = TREE_HIDE_STYLE_ID;
    style.textContent =
      '.topbar .topicbar-actions [data-action="show-tree"] { display: none !important; }';
    (document.head || document.documentElement).appendChild(style);
  }

  hideTopbarTreeButton();

  /* ---------- 案例 / 席位：与 ../intro-sequence.js 同表 ----------
     引导跑过之后直接问它要（window.DiplomatIntro 仍在）；
     ?intro=0 跳过引导时它不挂，就在这边按同一套规则兜底。 */
  var CASE_SEATS = {
    "sixparty-2005": ["cn", "us", "kp", "kr", "jp", "ru"],
    "chip-2025": ["cn", "us"],
    "us-france-dst-2021": ["us", "fr"],
    "un-natural-resources-1962": ["cl", "us", "uk", "fr", "su", "gh"],
    "nile-waters-1959": ["eg", "sd"],
    "itaipu-treaty-1973": ["br", "py"],
    "bakassi-greentree-2006": ["ng", "cm"],
    "un-nauru-trusteeship-1947": ["au", "nz", "uk", "us", "su", "in"],
    "un-southwest-africa-trusteeship-1947": ["za", "uk", "us", "su", "in", "eg"],
    "un-palestine-partition-1947": ["us", "su", "uk", "fr", "eg", "sa"],
  };
  var CASE_BY_TOPIC = {
    "chip-2025": "chip-2025",
    "us-france-dst-2021": "us-france-dst-2021",
    "sixparty-2005": "sixparty-2005",
    "un-natural-resources-1962": "un-natural-resources-1962",
    "nile-waters-1959": "nile-waters-1959",
    "itaipu-treaty-1973": "itaipu-treaty-1973",
    "bakassi-greentree-2006": "bakassi-greentree-2006",
    "un-nauru-trusteeship-1947": "un-nauru-trusteeship-1947",
    "un-southwest-africa-trusteeship-1947": "un-southwest-africa-trusteeship-1947",
    "un-palestine-partition-1947": "un-palestine-partition-1947",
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
    var path = location.pathname;
    try {
      path = decodeURIComponent(path);
    } catch (error) {
      /* 保留原样 */
    }
    var isMulti =
      path.indexOf("多边谈判") > -1 ||
      scene.version === "1vn" ||
      scene.version === "observe";
    return CASE_BY_TOPIC[topic] || (isMulti ? "sixparty-2005" : "chip-2025");
  }

  function currentSeatId(caseId) {
    var intro = window.DiplomatIntro;
    if (intro && typeof intro.seat === "function") {
      try {
        var known = intro.seat();
        if (known) return known;
      } catch (error) {
        /* 同 currentCaseId */
      }
    }
    var params = new URLSearchParams(location.search);
    var scene = readJSON("neg-scene") || {};
    var pick = readJSON("neg-pick") || {};
    var seat = params.get("player") || scene.you || pick.you || "";
    var seats = CASE_SEATS[caseId] || [];
    return seats.indexOf(seat) > -1 ? seat : "";
  }

  function caseQuery(caseId, seatId) {
    var query = new URLSearchParams();
    query.set("case", caseId);
    if (seatId) query.set("seat", seatId);
    return query.toString();
  }

  function briefingUrl(caseId, seatId) {
    return new URL(
      "../event-scroll-demo/背景卡ing.html?" + caseQuery(caseId, seatId),
      location.href
    ).href;
  }

  /* 开场第二屏那张卡：同一个页面、同一份 data.<case>.js、同一个 ?seat= 锁定 */
  function cardUrl(caseId, seatId) {
    return new URL(
      "../flip-card-demo/index.html?" + caseQuery(caseId, seatId),
      location.href
    ).href;
  }

  /* ================================================================
     一、问号圆钮 + 下拉小框
     ================================================================ */
  var helpMenu = null;
  var helpTrigger = null;

  function buildTools() {
    var wrap = document.createElement("div");
    wrap.className = TOOLS_CLASS;
    wrap.innerHTML =
      '<button class="brand-tool brand-tool--help" type="button" data-tool="help"' +
      ' aria-haspopup="menu" aria-expanded="false" aria-controls="' + HELP_MENU_ID + '"' +
      ' aria-label="帮助与资料" title="帮助与资料 · 角色卡 / 简报 / 谈判树 / 新手教学">' +
      '<span class="brand-tool__mark" aria-hidden="true">?</span>' +
      "</button>";
    return wrap;
  }

  function buildHelpMenu() {
    if (helpMenu && helpMenu.isConnected) return helpMenu;

    var options = [
      { id: "role-card", label: "角色卡", title: "打开角色卡（公开页 / 机密页）" },
      { id: "briefing", label: "简报", title: "打开谈判简报（背景与议题）" },
      { id: "tree", label: "谈判树", title: "打开谈判树（回合与发言脉络）" },
      { id: "manual", label: "新手教学", title: "重看当前页面教学" },
      { id: "full-demo", label: "完整流程演示", title: "按固定剧本提示，由你亲手打一整局，直到复盘" },
    ];
    var buttons = "";
    for (var i = 0; i < options.length; i += 1) {
      buttons +=
        '<button class="help-menu__opt" type="button" role="menuitem"' +
        ' data-help="' + options[i].id + '" title="' + options[i].title + '">' +
        options[i].label +
        "</button>";
    }

    var el = document.createElement("div");
    el.id = HELP_MENU_ID;
    el.className = "help-menu";
    el.setAttribute("role", "menu");
    el.setAttribute("aria-label", "帮助与资料");
    el.hidden = true;
    el.innerHTML =
      '<p class="help-menu__title">帮助 · 快捷入口</p>' +
      '<div class="help-menu__opts">' + buttons + "</div>" +
      '<p class="help-menu__hint">选择后打开对应内容，不会中断当前谈判</p>';

    el.addEventListener("click", function (event) {
      var target = event.target;
      var opt = target && target.closest ? target.closest(".help-menu__opt") : null;
      if (!opt) return;
      event.preventDefault();
      event.stopPropagation();
      activateHelp(opt.getAttribute("data-help"));
    });

    /* 方向键在小框里四项之间移动；Esc 交给 document 上统一的关闭逻辑 */
    el.addEventListener("keydown", function (event) {
      var key = event.key;
      if (
        key !== "ArrowLeft" &&
        key !== "ArrowRight" &&
        key !== "ArrowUp" &&
        key !== "ArrowDown" &&
        key !== "Home" &&
        key !== "End"
      ) {
        return;
      }
      var list = el.querySelectorAll(".help-menu__opt");
      if (!list.length) return;
      var current = -1;
      for (var j = 0; j < list.length; j += 1) {
        if (list[j] === document.activeElement) {
          current = j;
          break;
        }
      }
      var next = current;
      if (key === "Home") next = 0;
      else if (key === "End") next = list.length - 1;
      else if (key === "ArrowLeft" || key === "ArrowUp") {
        next = (current < 0 ? 0 : current - 1 + list.length) % list.length;
      } else {
        next = (current + 1) % list.length;
      }
      event.preventDefault();
      list[next].focus();
    });

    document.body.appendChild(el);
    helpMenu = el;
    return el;
  }

  function positionHelpMenu() {
    if (!helpMenu || !helpTrigger || helpMenu.hidden) return;
    var rect = helpTrigger.getBoundingClientRect();
    var width = helpMenu.offsetWidth;
    var height = helpMenu.offsetHeight;
    var center = rect.left + rect.width / 2;

    /* 小框居中挂在圆钮下面；贴边时往回收，再贴不下就翻到上面 */
    var left = center - width / 2;
    if (left < 8) left = 8;
    if (left + width > window.innerWidth - 8) {
      left = window.innerWidth - width - 8;
    }
    if (left < 8) left = 8;

    var top = rect.bottom + 12;
    var above = false;
    if (top + height > window.innerHeight - 8) {
      top = Math.max(8, rect.top - height - 12);
      above = top < rect.top;
    }

    helpMenu.classList.toggle("is-above", above);
    helpMenu.style.left = Math.round(left) + "px";
    helpMenu.style.top = Math.round(top) + "px";
    var tail = Math.round(center - left);
    tail = Math.max(18, Math.min(width - 18, tail));
    helpMenu.style.setProperty("--help-tail", tail + "px");
  }

  function openHelp(trigger, focusFirst) {
    if (!trigger) return;
    helpTrigger = trigger;
    var menu = buildHelpMenu();
    menu.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    positionHelpMenu();
    if (focusFirst) {
      var first = menu.querySelector(".help-menu__opt");
      if (first) first.focus();
    }
  }

  function closeHelp(restoreFocus) {
    if (!helpMenu || helpMenu.hidden) return;
    helpMenu.hidden = true;
    helpMenu.classList.remove("is-above");
    if (helpTrigger && helpTrigger.isConnected) {
      helpTrigger.setAttribute("aria-expanded", "false");
      if (restoreFocus) helpTrigger.focus();
    }
  }

  /* ================================================================
     二、使用手册浮层
     ================================================================ */
  var GUIDE_HTML =
    '<header class="guide-head">' +
      '<div class="guide-heading">' +
        '<span class="guide-kicker">FIELD MANUAL</span>' +
        '<h2 id="guideTitle">使用手册</h2>' +
      "</div>" +
      '<button class="guide-close" type="button" aria-label="关闭使用手册"' +
      ' title="关闭使用手册（Esc）">\u00d7</button>' +
    "</header>" +
    '<p class="guide-lead">从读懂局面到提交一手：这里是牌桌上最常用的操作说明。</p>' +
    '<div class="guide-grid">' +
      '<section class="guide-section">' +
        "<h3><b>01</b>看懂牌桌</h3>" +
        "<ul>" +
          "<li><strong>左侧 · 策略卡</strong>：每张卡代表一类动作，卡面会标明可用时机与行动点消耗。</li>" +
          "<li><strong>中间 · 对话流</strong>：对手发言、我方表态与系统提示按时间排列。</li>" +
          "<li><strong>右侧 · 态势与报价</strong>：报价板用于调整条款立场与报价，顾问建议给出下一步参考。</li>" +
        "</ul>" +
      "</section>" +
      '<section class="guide-section">' +
        "<h3><b>02</b>推进一轮</h3>" +
        "<ol>" +
          "<li>在策略卡区选择本轮要执行的卡牌。</li>" +
          "<li>在报价板填写或调整当前条款的报价。</li>" +
          "<li>准备好后点击「结束本轮」，把本轮行动提交给所有席位。</li>" +
          "<li>所有回合结束后，进入表决、签署或终局。</li>" +
        "</ol>" +
      "</section>" +
      '<section class="guide-section">' +
        "<h3><b>03</b>顶栏「?」</h3>" +
        "<ul>" +
          "<li><strong>角色卡</strong>：查看我方公开立场与机密底牌。</li>" +
          "<li><strong>简报</strong>：回看谈判背景、议题与各方信息。</li>" +
          "<li><strong>谈判树</strong>：查看每一轮的行动与发言脉络。</li>" +
          "<li><strong>使用手册</strong>：就是本页。</li>" +
        "</ul>" +
      "</section>" +
      '<section class="guide-section">' +
        "<h3><b>04</b>信息与辅助</h3>" +
        "<ul>" +
          "<li><strong>突发事件</strong>：右上角事件入口会显示未读数量。</li>" +
          "<li><strong>非正式沟通</strong>：场下接触与暗线邀请；是否接受由你决定。</li>" +
          "<li><strong>朗读</strong>：左半开关播报对方发言、事件与暗线邀请，右半切换语速。</li>" +
          "<li><strong>Esc</strong>：关闭当前浮层或面板；点击空白处也可关闭大部分浮层。</li>" +
        "</ul>" +
      "</section>" +
    "</div>" +
    '<footer class="guide-foot">需要回看时，随时点击顶栏的问号按钮。</footer>';

  var guide = {
    layer: null,
    isOpen: false,
    lastFocus: null,
    build: function () {
      if (this.layer) return;
      var self = this;
      var layer = document.createElement("div");
      layer.id = "guideOverlay";
      layer.className = "guide-overlay";
      layer.tabIndex = -1;
      layer.setAttribute("role", "dialog");
      layer.setAttribute("aria-modal", "true");
      layer.setAttribute("aria-labelledby", "guideTitle");
      layer.setAttribute("aria-hidden", "true");
      layer.innerHTML = '<section class="guide-card">' + GUIDE_HTML + "</section>";
      document.body.appendChild(layer);

      this.layer = layer;
      layer.querySelector(".guide-close").addEventListener("click", function () {
        self.hide();
      });
      layer.addEventListener("click", function (event) {
        if (event.target === layer) self.hide();
      });
    },
    show: function () {
      this.build();
      if (this.isOpen) return;
      this.isOpen = true;
      this.lastFocus = document.activeElement;
      this.layer.classList.add("open");
      this.layer.setAttribute("aria-hidden", "false");
      var close = this.layer.querySelector(".guide-close");
      if (close) close.focus();
    },
    hide: function () {
      if (!this.isOpen) return;
      this.isOpen = false;
      this.layer.classList.remove("open");
      this.layer.setAttribute("aria-hidden", "true");
      var back = this.lastFocus;
      if (back && back.isConnected && back.focus) back.focus();
      this.lastFocus = null;
    },
  };

  /* ================================================================
     三、整屏 iframe 浮层：角色卡 / 简报共用
     ================================================================ */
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

  var briefingPanel = new RemotePanel({
    title: "谈判简报",
    frameTitle: "谈判简报 · 背景卡",
    loadingText: "正在展开简报…",
  });

  var cardPanel = new RemotePanel({
    title: "角色卡",
    frameTitle: "角色卡 · 公开页 / 机密页",
    loadingText: "", /* 不写字：开场那张卡也没有载入提示 */
    extraClass: "bm-overlay--card",
    alwaysClose: true, /* 锁定态子页没有自己的 ×，外层这枚常驻 */
    reloadOnOpen: true, /* 每次点开都从公开页开始 */
  });

  var panels = [briefingPanel, cardPanel];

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

      if (helpMenu && !helpMenu.hidden) {
        event.preventDefault();
        event.stopImmediatePropagation();
        closeHelp(true);
        return;
      }

      if (guide.isOpen) {
        event.preventDefault();
        event.stopImmediatePropagation();
        guide.hide();
        return;
      }

      var open = cardPanel.open ? cardPanel : briefingPanel.open ? briefingPanel : null;
      if (!open) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      open.hide();
    },
    true
  );

  /* ================================================================
     四、点击：问号按钮开 / 关小框，四项分别执行
     ================================================================ */
  function activateHelp(action) {
    var caseId = currentCaseId();
    var seat = currentSeatId(caseId);
    var trigger = helpTrigger;

    closeHelp(false);
    if (trigger && trigger.isConnected) trigger.focus();

    if (action === "role-card") {
      if (briefingPanel.open) briefingPanel.hide();
      cardPanel.show(cardUrl(caseId, seat));
    } else if (action === "briefing") {
      if (cardPanel.open) cardPanel.hide();
      briefingPanel.show(briefingUrl(caseId, seat));
    } else if (action === "tree") {
      var treeButton = document.querySelector('.topbar [data-action="show-tree"]');
      if (treeButton) treeButton.click();
    } else if (action === "manual") {
      if (window.DiplomatTour && typeof window.DiplomatTour.replayCurrentPage === "function") {
        window.DiplomatTour.replayCurrentPage();
      } else {
        guide.show();
      }
    } else if (action === "full-demo") {
      if (window.DiplomatFullDemo && typeof window.DiplomatFullDemo.start === "function") {
        window.DiplomatFullDemo.start();
      }
    }
  }

  /* 捕获阶段先拦住：问号按钮没有 data-action，但别让 app.js 的全局委托再跑一遍 */
  document.addEventListener(
    "click",
    function (event) {
      var target = event.target;
      if (!target || !target.closest) return;
      var btn = target.closest(".brand-tool--help");
      if (!btn) return;

      event.preventDefault();
      event.stopImmediatePropagation();

      if (helpMenu && !helpMenu.hidden && helpTrigger === btn) {
        closeHelp(true);
      } else {
        openHelp(btn, event.detail === 0);
      }
    },
    true
  );

  /* 点小框以外、滚动、缩放时收起（语音面板自己也会处理自己的菜单） */
  document.addEventListener("click", function (event) {
    if (!helpMenu || helpMenu.hidden) return;
    var target = event.target;
    if (
      target &&
      target.closest &&
      (target.closest(".help-menu") || target.closest(".brand-tool--help"))
    ) {
      return;
    }
    closeHelp();
  });

  window.addEventListener("scroll", function () {
    closeHelp();
  }, true);

  window.addEventListener("resize", function () {
    closeHelp();
  });

  /* ================================================================
     五、观察：#app 每次重渲染后补回按钮
     ================================================================ */
  function ensureTools() {
    var zone = document.querySelector(".topbar .brand-zone");
    if (!zone) return;
    var existing = zone.querySelector("." + TOOLS_CLASS);
    if (existing) {
      var old = existing.querySelector(".brand-tool--help");
      if (old) helpTrigger = old;
      return;
    }

    /* 顶栏重画把圆钮换掉了：旧锚点已失效，先把小框收起来 */
    if (helpMenu && !helpMenu.hidden) closeHelp();

    var copy = zone.querySelector(".brand-copy");
    if (!copy) return;
    var tools = buildTools();
    copy.insertAdjacentElement("afterend", tools);
    var btn = tools.querySelector(".brand-tool--help");
    if (btn) helpTrigger = btn;
  }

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

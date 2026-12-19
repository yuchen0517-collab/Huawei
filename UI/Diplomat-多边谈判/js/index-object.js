/* ================================================================
   索引对象 · 席位补丁
   ================================================================
   对应组件：css/33-target-bar.css（样式）+ js/app.js 的 renderTargetBar()（DOM）

   为什么单独一个文件：
     app.js 是打包产物，仓库里没有源码；直接改压缩后的那一行，重新打包就没了。
     这里用「运行时补一位 + 捕获阶段拦点击」的方式补行为，不动 bundle 一个字节。

   补两件事：
     ① 「全场」席位
        app.js 只渲染 Object.values(fe) 里的各方，没有「全场」。
        这里在 .target-tabs 末尾补一枚 data-target="all" 的席位，
        并用 MutationObserver 盯着：app 每次 outerHTML 重渲染索引条，就再补回去。

     ② 选中语义
        · 点某方            → 交给 app.js 原来的逻辑（换发言对象、弹提示）
        · 点当前这一方      → 取消定向 = 对全场（state.targetParty = null）
        · 点「全场」        → 同上，直接置 null

     state.targetParty 为 null 时，我方本轮发言不带「致 X」标记；
     对手怎么回应由引擎决定（见后续对「对全场」的改造）。

     ③ 仅在「试探」卡选中时显示
        「发言对象」只对试探卡有规则意义（试探对象）；其余行动卡点上它
        也不会改变报价、轮次或结算，常驻在桌下只会让人以为坏了。
        这里跟行动卡 UI 保持一致：只有 selectIds === ['probe'] 时才显示。

    依赖的对外接口：window.__diplomat.store.state.targetParty（app.js 自己暴露的）
    ================================================================ */
(function () {
  "use strict";

  var BAR = "#targetBar";

  /* 圆桌图标：外圈 + 四个席位点 + 中心点 */
  var ALL_ICON =
    '<svg viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
    '<circle cx="30" cy="30" r="30" fill="#33240f"/>' +
    '<circle cx="30" cy="30" r="16" fill="none" stroke="#e0b877" stroke-width="1.6" opacity=".9"/>' +
    '<circle cx="30" cy="14" r="3.6" fill="#f6e8c8"/>' +
    '<circle cx="46" cy="30" r="3.6" fill="#f6e8c8"/>' +
    '<circle cx="30" cy="46" r="3.6" fill="#f6e8c8"/>' +
    '<circle cx="14" cy="30" r="3.6" fill="#f6e8c8"/>' +
    '<circle cx="30" cy="30" r="3.2" fill="#e8a353"/>' +
    "</svg>";

  function storeState() {
    var api = window.__diplomat;
    return api && api.store ? api.store.state : null;
  }

  function seats() {
    return Array.prototype.slice.call(document.querySelectorAll(BAR + " .target-tab"));
  }

  /* 发言对象条只在选中「试探」卡时出现：7 张行动卡里只有 probe 会用到它。
     用 inline display 切换，不能依赖 hidden 属性（.target-bar 自带 display）。 */
  function syncVisibility() {
    var bar = document.querySelector(BAR);
    if (!bar) return;
    var state = storeState();
    var ids = (state && state.selectedIds) || [];
    var probeSelected = ids.length === 1 && ids[0] === "probe";
    bar.style.display = probeSelected ? "" : "none";
    if (probeSelected) {
      bar.setAttribute("title", "试探对象：选择单个席位定向试探，或选「全场」向所有其他席位同时提问");
    } else {
      bar.removeAttribute("title");
    }
  }

  /* 按 state 统一刷一次选中态：null = 全场那枚亮 */
  var lastPainted; // undefined = 还没画过
  function paint(targetId) {
    lastPainted = targetId;
    seats().forEach(function (el) {
      var on = targetId === null
        ? el.dataset.target === "all"
        : el.dataset.target === targetId;
      el.classList.toggle("active", on);
      el.setAttribute("aria-selected", on ? "true" : "false");
    });
  }

  /* 补「全场」席位；已存在且选中态没变就什么都不做。
     MutationObserver 盯的是整个 body，回调动得非常勤，这里必须能快速短路。 */
  function ensureAllSeat() {
    var tabs = document.querySelector(BAR + " .target-tabs");
    if (!tabs) return;

    var created = false;
    if (!tabs.querySelector('[data-target="all"]')) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "target-tab";
      btn.dataset.target = "all";
      btn.setAttribute("role", "tab");
      btn.innerHTML =
        '<span class="mini-avatar" role="img" aria-label="全场">' + ALL_ICON + "</span>" +
        '<span class="target-tab-name">全场</span>';
      tabs.appendChild(btn);
      created = true;
    }

    var state = storeState();
    if (!state) return;

    var want = state.targetParty == null ? null : state.targetParty;
    if (!created && want === lastPainted) return;
    lastPainted = want;
    paint(want);
  }

  /* app 每次重渲染索引条都会把「全场」冲掉，补回去 */
  var queued = false;
  var observer = new MutationObserver(function () {
    if (queued) return;
    queued = true;
    (window.requestAnimationFrame || function (fn) { setTimeout(fn, 16); })(function () {
      queued = false;
      ensureAllSeat();
      syncVisibility();
    });
  });

  /* 捕获阶段：先于 app.js 那个冒泡监听执行 */
  document.addEventListener("click", function (e) {
    var target = e.target;
    if (!target || !target.closest) return;

    var seat = target.closest(BAR + " .target-tab");
    if (!seat) return;

    var state = storeState();
    if (!state) return;

    var id = seat.dataset.target;

    /* 点「全场」 */
    if (id === "all") {
      if (state.targetParty == null) return;
      e.stopPropagation();
      e.stopImmediatePropagation();
      state.targetParty = null;
      paint(null);
      return;
    }

    /* 点的是别的方 → 交回 app.js 正常选中 */
    if (!id || state.targetParty !== id) return;

    /* 点当前这一方 → 取消定向，回到「全场」 */
    e.stopPropagation();
    e.stopImmediatePropagation();
    state.targetParty = null;
    paint(null);
  }, true);

  function boot() {
    if (!document.querySelector(BAR)) return;
    ensureAllSeat();
    syncVisibility();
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

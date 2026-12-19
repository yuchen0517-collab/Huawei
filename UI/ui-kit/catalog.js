/* ============================================================
   catalog.html 交互：搜索 / 分组筛选 / 展开标记 / 复制
   ============================================================
   纯原生 JS，没有依赖。页面在 file:// 下也能用。
   ============================================================ */
(function () {
  "use strict";

  var rail = document.getElementById("katRail");
  var search = document.getElementById("katSearch");
  var chips = Array.prototype.slice.call(document.querySelectorAll("[data-group-chip]"));
  var cards = Array.prototype.slice.call(document.querySelectorAll(".kat-comp"));
  var groups = Array.prototype.slice.call(document.querySelectorAll(".kat-group"));
  var empty = document.getElementById("katEmpty");
  var activeGroup = "全部";

  function textOf(card) {
    return (card.dataset.search || "").toLowerCase();
  }

  function apply() {
    var q = (search.value || "").trim().toLowerCase();
    var shown = 0;
    cards.forEach(function (card) {
      var okGroup = activeGroup === "全部" || card.dataset.group === activeGroup;
      var okText = !q || textOf(card).indexOf(q) > -1;
      var on = okGroup && okText;
      card.hidden = !on;
      if (on) shown++;
    });
    groups.forEach(function (g) {
      var any = g.querySelector(".kat-comp:not([hidden])");
      g.hidden = !any;
    });
    if (empty) empty.hidden = shown !== 0;
    // 左栏目录跟着过滤
    Array.prototype.forEach.call(document.querySelectorAll(".kat-rail a"), function (a) {
      var card = document.getElementById("comp-" + a.dataset.id);
      a.parentNode.hidden = !card || card.hidden;
    });
    Array.prototype.forEach.call(document.querySelectorAll(".kat-rail-group"), function (g) {
      var any = g.querySelector("a:not([hidden])");
      g.hidden = !any;
    });
  }

  if (search) {
    search.addEventListener("input", apply);
    // 快捷键 /
    document.addEventListener("keydown", function (e) {
      if (e.key === "/" && document.activeElement !== search) {
        e.preventDefault();
        search.focus();
        search.select();
      }
      if (e.key === "Escape" && document.activeElement === search) {
        search.value = "";
        apply();
        search.blur();
      }
    });
  }

  chips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      chips.forEach(function (c) { c.classList.remove("is-on"); });
      chip.classList.add("is-on");
      activeGroup = chip.dataset.groupChip;
      apply();
    });
  });

  // 展开标记 / 复制
  document.addEventListener("click", function (e) {
    var toggle = e.target.closest("[data-toggle-code]");
    if (toggle) {
      var card = toggle.closest(".kat-comp");
      var code = card.querySelector(".kat-code");
      if (code) {
        code.hidden = !code.hidden;
        toggle.textContent = code.hidden ? "看标记" : "收起标记";
      }
      return;
    }

    var copy = e.target.closest("[data-copy]");
    if (copy) {
      var host = copy.closest(".kat-comp");
      var src = host.querySelector(".kat-code code");
      var text = src ? src.textContent : "";
      var done = function () {
        var old = copy.textContent;
        copy.textContent = "已复制 ✓";
        copy.dataset.copied = "1";
        setTimeout(function () {
          copy.textContent = old;
          copy.dataset.copied = "0";
        }, 1400);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, function () { fallback(text, done); });
      } else {
        fallback(text, done);
      }
    }
  });

  function fallback(text, done) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.style.cssText = "position:fixed;left:-9999px";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); done(); } catch (err) { /* ignore */ }
    document.body.removeChild(ta);
  }

  // 左栏平滑滚动
  if (rail) {
    rail.addEventListener("click", function (e) {
      var a = e.target.closest("a");
      if (!a) return;
      var card = document.getElementById("comp-" + a.dataset.id);
      if (!card) return;
      e.preventDefault();
      card.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  apply();
})();

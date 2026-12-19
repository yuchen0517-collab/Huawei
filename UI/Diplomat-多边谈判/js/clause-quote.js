/* ================================================================
   报价板 · 逐条款锁行与表决结果
   ================================================================
   对应组件：ui-kit/components/39-multiparty-quote/39-multiparty-quote.css

   后端 clause 分组（api.py: ClauseFlowProjection）是公开信息：
     server.clause = {
       negotiation_mode: "clause_by_clause",
       clause_phase, current_clause_index,
       states: [{ name, status, locked, votes, vote_result, ... }]
     }

   app.js 的 #reportBoard 仍按「一张表谈所有条款」渲染，这里只做两件事：
     ① 逐条款锁行：clause_phase=negotiating 时，只有 status=negotiating 的
        当前条款可改立场 / 报价；待讨论、表决中、已通过的条款一律锁定。
        锁定通过禁用原生控件 + 关闭已展开的 GlideSelect 完成，不伪造 draft。
     ② 最右侧「状态」列：显示 讨论中 / 表决中 / 通过 / 未通过 / 待讨论；
        已结算条款把 vote_result 的赞成 · 反对 · 弃权直接显示出来，完整
        门槛、票面与否决写进 title。

   不改 app.js 的提交路径，也不新增 [data-action]；没有 server.clause
   的旧局面直接返回，DOM 一个字节不动。
   ================================================================ */
(function () {
  "use strict";

  var api = window.__diplomat;
  if (!api || !api.store || window.__clauseQuote) return;

  var REPORT = "#modalContent #reportBoard";
  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function state() {
    return api.store && api.store.state ? api.store.state : null;
  }

  function flowOf(st) {
    var flow = st && st.server ? st.server.clause : null;
    if (!flow || !Array.isArray(flow.states) || !flow.states.length) return null;
    if (flow.negotiation_mode && flow.negotiation_mode !== "clause_by_clause") return null;
    return flow;
  }

  function seatsOf(st) {
    var server = (st && st.server) || {};
    if (Array.isArray(server.seats) && server.seats.length) return server.seats;
    var actors = Array.isArray(server.actors) ? server.actors : [];
    return actors.map(function (id) { return { party_id: id, label: id }; });
  }

  function labelOf(st, id) {
    var seats = seatsOf(st);
    for (var i = 0; i < seats.length; i++) {
      if (seats[i] && seats[i].party_id === id) return seats[i].label || id;
    }
    return id || "";
  }

  function tallyOf(clause, st) {
    var votes = clause && clause.votes && typeof clause.votes === "object"
      ? clause.votes
      : {};
    var result = clause && clause.vote_result && typeof clause.vote_result === "object"
      ? clause.vote_result
      : null;
    var cast = Object.keys(votes).length;
    var total = seatsOf(st).length;
    var counts = null;
    if (result && (result.yes != null || result.no != null || result.abstain != null)) {
      counts = {
        yes: Number(result.yes) || 0,
        no: Number(result.no) || 0,
        abstain: Number(result.abstain) || 0
      };
    } else if (cast) {
      counts = { yes: 0, no: 0, abstain: 0 };
      Object.keys(votes).forEach(function (id) {
        if (votes[id] === "yes") counts.yes += 1;
        else if (votes[id] === "no") counts.no += 1;
        else if (votes[id] === "abstain") counts.abstain += 1;
      });
    }
    return {
      counts: counts,
      cast: result && result.cast != null ? Number(result.cast) : cast,
      total: result && result.total != null ? Number(result.total) : total,
      result: result,
      votes: votes
    };
  }

  function countsText(counts) {
    return "赞成" + counts.yes + " · 反对" + counts.no + " · 弃权" + counts.abstain;
  }

  function resultDetail(st, clause, tally) {
    var parts = [];
    if (tally.counts) parts.push(countsText(tally.counts));
    if (tally.cast != null) parts.push("已投 " + tally.cast + "/" + tally.total);
    if (tally.result) {
      if (tally.result.threshold != null) {
        parts.push("通过门槛 " + tally.result.threshold + " 票");
      }
      if (Array.isArray(tally.result.vetoed) && tally.result.vetoed.length) {
        parts.push("否决：" + tally.result.vetoed.map(function (id) {
          return labelOf(st, id);
        }).join("、"));
      }
      if (tally.result.unanimous === true) parts.push("一致通过");
    }
    var seatVotes = Object.keys(tally.votes || {}).map(function (id) {
      var v = tally.votes[id];
      var text = v === "yes" ? "赞成" : v === "no" ? "反对" : v === "abstain" ? "弃权" : v;
      return labelOf(st, id) + " " + text;
    });
    if (seatVotes.length) parts.push("票面：" + seatVotes.join("、"));
    return parts.join("；");
  }

  function statusOf(st, clause) {
    var tally = tallyOf(clause, st);
    var status = String((clause && clause.status) || "");
    if (status === "passed" || status === "not_passed") {
      var label = status === "passed" ? "通过" : "未通过";
      var detail = resultDetail(st, clause, tally);
      return {
        kind: status,
        label: label,
        short: tally.counts ? countsText(tally.counts) : "",
        title: label + (detail ? "；" + detail : "")
      };
    }
    if (status === "voting") {
      var votingDetail = resultDetail(st, clause, tally);
      return {
        kind: "voting",
        label: "表决中",
        short: "已投 " + tally.cast + "/" + tally.total,
        title: "当前条款正在表决，所有行只读。" + (votingDetail ? "；" + votingDetail : "")
      };
    }
    if (status === "negotiating") {
      return {
        kind: "negotiating",
        label: "讨论中",
        short: "",
        title: "当前条款，正在讨论，可修改我方立场与报价。"
      };
    }
    if (status === "pending") {
      return {
        kind: "pending",
        label: "待讨论",
        short: "",
        title: "尚未进入讨论，暂不可修改。"
      };
    }
    return {
      kind: "pending",
      label: status || "未决",
      short: "",
      title: "尚未进入讨论，暂不可修改。"
    };
  }

  function rowClauseId(row) {
    var select = row.querySelector(".glide-select[data-clause-id]");
    if (select) return select.getAttribute("data-clause-id") || "";
    var input = row.querySelector(".cb-input[data-clause]");
    if (input) return input.getAttribute("data-clause") || "";
    var strong = row.querySelector(".cb-clause strong");
    return strong ? strong.textContent.trim() : "";
  }

  function closeSelect(select) {
    if (!select) return;
    var trigger = select.querySelector(".glide-select__trigger");
    var menu = select.querySelector(".glide-select__menu");
    var list = select.querySelector(".glide-select__list");
    if (trigger) trigger.setAttribute("aria-expanded", "false");
    if (menu) {
      menu.dataset.state = "closed";
      menu.setAttribute("aria-hidden", "true");
    }
    if (list) delete list.dataset.live;
    delete select.dataset.open;
  }

  function setRowLocked(row, locked) {
    Array.prototype.forEach.call(row.querySelectorAll(".cb-input, .cb-select"), function (input) {
      input.disabled = locked;
      if (locked) {
        input.setAttribute("aria-disabled", "true");
        if (document.activeElement === input) input.blur();
      } else {
        input.removeAttribute("aria-disabled");
      }
    });
    Array.prototype.forEach.call(row.querySelectorAll(".glide-select"), function (select) {
      select.classList.toggle("cq-select-locked", locked);
      var trigger = select.querySelector(".glide-select__trigger");
      if (trigger) {
        trigger.disabled = locked;
        if (locked) trigger.setAttribute("aria-disabled", "true");
        else trigger.removeAttribute("aria-disabled");
      }
      if (locked) closeSelect(select);
    });
  }

  function paintStatus(row, info) {
    var node = row.querySelector(".quote-status");
    if (!node) return;
    var html = "<b>" + esc(info.label) + "</b>"
      + (info.short ? "<small>" + esc(info.short) + "</small>" : "");
    if (node.innerHTML !== html) node.innerHTML = html;
    node.className = "quote-status cq-status cq-" + info.kind;
    node.setAttribute("title", info.title);
    node.setAttribute("aria-label", info.label + (info.short ? "，" + info.short : ""));
  }

  function signature(st, flow) {
    return [
      st && st.server ? String(st.server.version || "") : "",
      String(flow.clause_phase || ""),
      String(flow.current_clause_index),
      flow.states.map(function (clause) {
        return [
          clause && clause.name,
          clause && clause.status,
          clause && clause.locked,
          JSON.stringify((clause && clause.votes) || {}),
          JSON.stringify((clause && clause.vote_result) || null)
        ].join("~");
      }).join("||")
    ].join("|");
  }

  function apply() {
    var st = state();
    var flow = flowOf(st);
    if (!flow) return;

    var report = document.querySelector(REPORT);
    var board = report ? report.querySelector(".clause-board") : null;
    if (!board) return;

    var sig = signature(st, flow);
    if (board.classList.contains("cq-mode") && board.getAttribute("data-cq-sig") === sig) return;

    var rows = board.querySelectorAll(".cb-row");
    if (!rows.length) return;

    var states = flow.states;
    var byName = {};
    states.forEach(function (clause, index) {
      if (clause && clause.name) byName[clause.name] = index;
    });

    var editableIndex = -1;
    if (!flow.clause_phase || flow.clause_phase === "negotiating") {
      for (var i = 0; i < states.length; i++) {
        if (states[i] && states[i].status === "negotiating") {
          editableIndex = i;
          break;
        }
      }
    }

    board.classList.add("cq-mode");
    Array.prototype.forEach.call(rows, function (row, position) {
      var name = rowClauseId(row);
      var index = Object.prototype.hasOwnProperty.call(byName, name) ? byName[name] : position;
      var clause = states[index] || null;
      if (!clause) {
        row.classList.add("cq-locked");
        row.classList.remove("cq-current");
        setRowLocked(row, true);
        return;
      }

      var active = index === editableIndex;
      var locked = !active;
      row.setAttribute("data-cq-clause", clause.name || name || String(index));
      row.setAttribute("data-cq-status", clause.status || "");
      row.classList.toggle("cq-current", active);
      row.classList.toggle("cq-locked", locked);
      row.classList.toggle("cq-passed", clause.status === "passed");
      row.classList.toggle("cq-not_passed", clause.status === "not_passed");
      setRowLocked(row, locked);
      paintStatus(row, statusOf(st, clause));
    });
    board.setAttribute("data-cq-sig", sig);
  }

  var queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    (window.requestAnimationFrame || function (fn) { return window.setTimeout(fn, 16); })(function () {
      queued = false;
      apply();
    });
  }

  window.addEventListener("diplomat:engine-state", schedule);

  function boot() {
    schedule();
    if (document.body) {
      new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }

  window.__clauseQuote = { sync: apply };
})();

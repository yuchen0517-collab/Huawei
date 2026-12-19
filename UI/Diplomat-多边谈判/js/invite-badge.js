/* ================================================================
   暗线邀请 · 下滑提示条（badge）
   ================================================================
   对应组件：ui-kit/components/40-invite-badge/40-invite-badge.css

   要解决的事：
     暗线（PRD FR-08）里，桌子对面的 Agent 可以主动向玩家递一张交易单
     （引擎投影 state.server.side_talks 里 initiated_by=ai、turn=counterparty
     的那些 pending 单）。之前牌桌只在右侧「外交渠道」那张卡上开了入口，
     邀请本身没有落点——玩家不看右栏就不知道有人递话。这里补一条从顶栏下方
     滑下来的提示条：**XX代表团 向您发出邀请**，点开与「外交渠道 → 非正式沟通」
     走同一扇门（js/informal-channel.js 的整屏 iframe #icLayer），只是停在
     「01 查看邀请」并带上这一单的名单与条款。

   四种来源（都汇进同一个登记表，后到的以 id 去重）：
     ① 服务端投影（主路径）
        state.server.side_talks[]，字段照 darkline_contract.SLIP_KEYS：
        {id, proposer, counterparty, initiated_by, status, turn, terms:
         {proposer_owes, counterparty_owes}}，条款是 {kind, clause, option}。
        只认「AI 发起 + 等玩家回应 + 还没结束」的单；条款标签从
        serverScenario.issues[].{issue_id,name,options[].{option_id,label}} 现取，
        取不到就原样显示 id，不编数据。
     ② window.__diplomat.invite(invite) / __diplomatInvites.push(invite)
        引擎、Agent 运行时、验证脚本都走这个口。
     ③ document 上的 CustomEvent("diplomat:invitation", {detail})，
        或 window.postMessage({namespace:"diplomat-invitation", action:"invite", invite})
        被宿主页面 / iframe 装进来时用。
     ④ ?invite=us（或 ?invite=1）演示：按当前桌面的第一条条款造一张示例邀请，
        只用于看交互与版式，不是真实对局数据。

   邀请的形状（全部可选字段都有兜底）：
     {
       id, actor, name, round, at, channel,
       offer: {attitude, issue, position}  | [{label, value, tone}],
       ask:   {attitude, issue, position}  | [{label, value, tone}],
       message
     }
     · offer = 对方提供（引擎里是 proposer_owes）
     · ask   = 期待我方提供（引擎里是 counterparty_owes）
     · 三值写法与设计稿「态度 / 议题 / 立场」一一对应；条款写法给
       「议题 / 立场 / 方式」三行，态度不硬凑。

   三件事：
     ① 提示条
        固定在顶栏下方水平居中（顶距由 .topbar 的实际底边量出来，写进
        --ib-top，窄屏两行顶栏也不会压住）。一次最多画 3 条，新的在下、
        旧的先退。右上角 × = 暂不处理（邀请仍在，卡片上留计数）。
     ② 登记表
        badges 只画「没点过」的；pending 是全部待答复的。点过（打开过或
        收起了）仍留在 pending，所以「外交渠道」那张卡点开时还会带这一单。
        服务端单结束后自动摘掉；自己 push 进来的示例单不会自己消失。
     ③ 打开
        window.__informalChannel.open(invite)：同一个整屏浮层、同一页
        非正式沟通.html，只是 URL 带 party / round / at / inviteId，
        iframe load 后再把完整名单与条款 postMessage 进去。

   三条约定：
     · 不碰 state.log / state.speeches / stanceDrafts：这条提示条只负责
       「让人看见并打开入口」，落账仍归页面与引擎。
     · 不抢 app.js 的 #modalOverlay，也不带 data-action / .cb-*：
       app.js 在 document 上按这些收报价、派发命令。
     · 每 1.5s 轮询一次 state.server.side_talks（app.js 没有暴露订阅口）；
       轮询只读字段、签名没变就什么都不做，不会重画提示条。
   ================================================================ */
(function () {
  "use strict";

  var STACK_ID = "inviteBadgeStack";
  var MAX_BADGES = 3;                          // 一次最多画几条，多的只留在卡片计数里
  var NS = "diplomat-invitation";              // 宿主 / iframe → 这里
  var CHANGE_EVENT = "diplomat:invites-changed";
  var POLL_MS = 1500;
  var OPEN_STATUSES = ["draft", "pending", "countered"];

  var invites = [];          // 待答复（含已点开 / 已暂不处理的，badge 只画没点过的）
  var index = {};            // id -> invite
  var stack = null;
  var pollTimer = 0;
  var lastSlipSig = "";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  var seeded = false;

  /* ---------- 小工具 ---------- */

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>'"]/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[ch];
    });
  }

  function readState() {
    var api = window.__diplomat;
    return api && api.store ? api.store.state : null;
  }

  function nowHHMM() {
    var now = new Date();
    return String(now.getHours()).padStart(2, "0") + ":" +
      String(now.getMinutes()).padStart(2, "0");
  }

  function timeOf(value) {
    var text = String(value || "");
    var match = /T(\d{2}):(\d{2})/.exec(text) || /(\d{1,2}):(\d{2})/.exec(text);
    if (!match) return nowHHMM();
    return String(match[1]).padStart(2, "0") + ":" + match[2];
  }

  function hashOf(text) {
    var out = 0;
    for (var i = 0; i < text.length; i += 1) {
      out = ((out << 5) - out + text.charCodeAt(i)) | 0;
    }
    return Math.abs(out).toString(36);
  }

  /* ---------- 席位 / 国旗 ---------- */

  function partyEntries(st) {
    var scenario = (st && st.serverScenario) || {};
    var parties = Array.isArray(scenario.parties) ? scenario.parties : [];
    var out = [];
    var viewer = String(((st && st.server) || {}).viewer || "");

    if (parties.length) {
      parties.forEach(function (party) {
        var id = String((party && (party.actor || party.id)) || "");
        if (!id) return;
        out.push({
          id: id,
          name: String((party && party.name) || id.toUpperCase()).replace(/\s*·\s*我方\s*$/, "").trim(),
          role: String((party && party.role) || ""),
          self: id === viewer || (party && party.role === "我方")
        });
      });
      return out;
    }

    /* 没有会话（静态页 / 设计稿）：退到底部席位条已经渲染出来的那几席 */
    Array.prototype.forEach.call(document.querySelectorAll("#targetBar [data-target]"), function (node) {
      var id = node.getAttribute("data-target");
      if (!id || id === "all") return;
      var label = node.querySelector(".target-tab-name");
      out.push({
        id: id,
        name: label ? label.textContent.trim() : id.toUpperCase(),
        role: "对方",
        self: false
      });
    });
    return out;
  }

  function viewerId(st) {
    var viewer = String(((st && st.server) || {}).viewer || "");
    if (viewer) return viewer;
    var mine = partyEntries(st).filter(function (party) { return party.self; })[0];
    return mine ? mine.id : "";
  }

  function partyOf(st, id) {
    var found = partyEntries(st).filter(function (party) { return party.id === id; })[0];
    return found || null;
  }

  function nameOf(st, id) {
    var party = partyOf(st, id);
    if (party && party.name) return party.name;
    return String(id || "").toUpperCase();
  }

  /* 国旗直接借用席位条里已经渲染好的那张 SVG（与 37-opponent-avatars 同一做法） */
  function flagOf(id) {
    if (!id || !/^[A-Za-z0-9_-]+$/.test(id)) return "";
    var node = document.querySelector('#targetBar [data-target="' + id + '"] .mini-avatar > svg');
    if (!node) node = document.querySelector(".speech .avatar.avatar-" + id + " > svg");
    return node ? node.outerHTML : "";
  }

  function initialOf(name) {
    var text = String(name || "").replace(/代表团/g, "").trim();
    return (text.slice(0, 1) || "?").toUpperCase();
  }

  /* ---------- 引擎条款 → 邀请单三行 ---------- */

  function issueList(st) {
    var scenario = (st && st.serverScenario) || {};
    return Array.isArray(scenario.issues) ? scenario.issues : [];
  }

  function clauseLabel(st, clauseId) {
    var id = String(clauseId == null ? "" : clauseId);
    if (!id) return "";

    var issues = issueList(st);
    for (var i = 0; i < issues.length; i += 1) {
      var issue = issues[i] || {};
      if (String(issue.issue_id || issue.id || "") === id) {
        return String(issue.name || issue.title || id);
      }
    }

    var clauses = (st && st.clauses) || [];
    for (var k = 0; k < clauses.length; k += 1) {
      if (String((clauses[k] || {}).id || "") === id) {
        return String(clauses[k].name || clauses[k].title || id);
      }
    }
    return id;
  }

  function optionLabel(st, clauseId, option) {
    var id = String(clauseId == null ? "" : clauseId);
    var value = String(option == null ? "" : option);
    if (!value) return "";

    var issues = issueList(st);
    for (var i = 0; i < issues.length; i += 1) {
      var issue = issues[i] || {};
      if (String(issue.issue_id || issue.id || "") !== id) continue;
      var options = Array.isArray(issue.options) ? issue.options : [];
      for (var k = 0; k < options.length; k += 1) {
        var item = options[k] || {};
        if (String(item.option_id || item.id || "") === value) {
          return String(item.label || item.name || value);
        }
      }
    }
    return value;
  }

  function kindLabel(term) {
    var kind = String((term && term.kind) || "");
    if (kind === "vote") return "投票支持";
    if (kind === "propose") return "提出提案";
    if (kind === "inaction") return "不作干预";
    return "";
  }

  /* 引擎的一项义务 {kind, clause, option, stance?} → 邀请单的一侧 */
  function termRows(st, term) {
    if (!term || typeof term !== "object") return [];
    var rows = [];
    if (term.clause != null) {
      rows.push({ label: "议题", value: clauseLabel(st, term.clause) });
    }
    if (term.option != null) {
      rows.push({ label: "立场", value: optionLabel(st, term.clause, term.option), tone: "quote" });
    }
    var kind = kindLabel(term);
    if (kind) rows.push({ label: "方式", value: kind });
    return rows.filter(function (row) { return row.value; });
  }

  var ATTITUDE_NAMES = { support: "支持", oppose: "反对" };

  /* 邀请里的一侧：三值写法 / 行数组 / 引擎义务，三种都收 */
  function rowsFrom(st, raw) {
    if (!raw) return [];

    if (Array.isArray(raw)) {
      return raw.filter(function (row) {
        return row && row.value != null && String(row.value) !== "";
      }).map(function (row) {
        return {
          label: String(row.label || ""),
          value: String(row.value),
          tone: String(row.tone || "")
        };
      });
    }

    if (typeof raw !== "object") return [];

    /* 设计稿口径：态度 / 议题 / 立场 */
    if (raw.attitude || raw.issue || raw.position) {
      var rows = [];
      if (raw.attitude) {
        rows.push({
          label: "态度",
          value: ATTITUDE_NAMES[raw.attitude] || String(raw.attitude),
          tone: raw.attitude === "oppose" ? "oppose" : "support"
        });
      }
      if (raw.issue) rows.push({ label: "议题", value: String(raw.issue) });
      if (raw.position) rows.push({ label: "立场", value: String(raw.position), tone: "quote" });
      return rows;
    }

    /* 引擎口径：{kind, clause, option} */
    return termRows(st, raw);
  }

  /* ---------- 邀请标准化 ---------- */

  function normalize(raw, st) {
    if (!raw || typeof raw !== "object") return null;
    st = st || readState() || {};

    var actor = String(raw.actor || raw.party || raw.from || raw.proposer || "").trim();
    var name = String(raw.name || raw.partyName || "").trim();
    if (!name && actor) name = nameOf(st, actor);
    if (!name) return null;

    var round = Number(raw.round || raw.global_round_created || st.round || 1) || 1;
    var offer = rowsFrom(st, raw.offer || raw.proposer_owes ||
      (raw.terms && raw.terms.proposer_owes));
    var ask = rowsFrom(st, raw.ask || raw.counterparty_owes ||
      (raw.terms && raw.terms.counterparty_owes));

    /* 没有条款的单不弹：提示条点进去会是一张空的邀请单，不如不打扰 */
    if (!offer.length || !ask.length) return null;

    var seed = [actor, round, JSON.stringify(offer), JSON.stringify(ask)].join("|");
    var id = String(raw.id || raw.inviteId || raw.slipId || "").trim() ||
      ("inv-" + (actor || "x") + "-" + round + "-" + hashOf(seed));

    var invite = {
      id: id,
      actor: actor,
      name: name,
      selfName: String(raw.selfName || nameOf(st, viewerId(st)) || "").trim(),
      round: round,
      at: timeOf(raw.at || raw.created_at),
      channel: String(raw.channel || "经授权团队转递"),
      offer: offer,
      ask: ask,
      terms: raw.terms && typeof raw.terms === "object" ? raw.terms : null,
      kind: String(raw.kind || ""),
      message: String(raw.message || raw.text || "").trim(),
      source: String(raw.source || "api"),
      acknowledged: false
    };
    invite.sig = [invite.name, invite.selfName, invite.round, invite.at, invite.channel,
      JSON.stringify(offer), JSON.stringify(ask), JSON.stringify(invite.terms || ""),
      invite.kind, invite.message].join("|");
    return invite;
  }

  /* ---------- 登记表 ---------- */

  function notify() {
    try {
      document.dispatchEvent(new CustomEvent(CHANGE_EVENT));
    } catch (error) {
      /* 老浏览器没有 CustomEvent 构造器：卡片晚一拍刷新也能接受 */
    }
  }

  function push(raw, options) {
    var invite = normalize(raw, readState());
    if (!invite) return null;

    var existing = index[invite.id];
    if (existing) {
      if (existing.sig !== invite.sig) {
        existing.name = invite.name;
        existing.round = invite.round;
        existing.at = invite.at;
        existing.channel = invite.channel;
        existing.offer = invite.offer;
        existing.ask = invite.ask;
        existing.terms = invite.terms;
        existing.kind = invite.kind;
        existing.message = invite.message;
        existing.sig = invite.sig;
        if (!existing.acknowledged) render();
        notify();
      }
      return existing;
    }

    if (options && options.acknowledged) invite.acknowledged = true;
    invites.push(invite);
    index[invite.id] = invite;
    if (!invite.acknowledged) render();
    notify();
    return invite;
  }

  function remove(id, options) {
    var invite = index[id];
    if (!invite) return false;
    delete index[id];
    invites = invites.filter(function (item) { return item.id !== id; });
    render();
    if (!(options && options.silent)) notify();
    return true;
  }

  function acknowledge(id) {
    var invite = index[id];
    if (!invite || invite.acknowledged) return false;
    invite.acknowledged = true;
    render();
    notify();
    return true;
  }

  function clear() {
    invites = [];
    index = {};
    render();
    notify();
  }

  function badges() {
    var st = readState();
    if (st && st.ended) return [];

    var fresh = invites.filter(function (invite) {
      return !invite.acknowledged;
    });

    /* 一次最多画 3 条：更早的先收进「外交渠道」的计数里，等前面的处理完也不会
       突然从底下冒出来（所以这里直接标成已看，而不是只截断画多少） */
    if (fresh.length > MAX_BADGES) {
      fresh.slice(0, fresh.length - MAX_BADGES).forEach(function (invite) {
        invite.acknowledged = true;
      });
      fresh = fresh.slice(-MAX_BADGES);
    }
    return fresh;
  }

  function latest() {
    return invites.length ? invites[invites.length - 1] : null;
  }

  /* ---------- 服务端投影：state.server.side_talks ---------- */

  function inviteFromSlip(slip, st, viewer) {
    if (!slip || typeof slip !== "object") return null;

    var status = String(slip.status || "");
    if (OPEN_STATUSES.indexOf(status) < 0) return null;

    var participants = Array.isArray(slip.participants) ? slip.participants : [];
    var proposer = String(slip.proposer || participants[0] || "");
    var counterparty = String(slip.counterparty || participants[1] || "");

    if (!proposer || !counterparty || proposer === counterparty) return null;
    /* 视角在哪一侧：AI 发起的单里玩家是 counterpary；玩家发起、被 AI 还价的单里
       玩家是 proposer。两边都按「球是不是在玩家这边」判断。 */
    var viewerSide = viewer === proposer ? "proposer"
      : (viewer === counterparty ? "counterparty" : "");
    if (!viewerSide) return null;
    if (slip.turn && String(slip.turn) !== viewerSide) return null;

    var terms = slip.terms || {};
    if (!terms.proposer_owes || !terms.counterparty_owes) return null;

    var history = Array.isArray(slip.history) ? slip.history : [];
    var lastStep = history.length ? (history[history.length - 1] || {}) : {};
    var counteredByOther = String(lastStep.action || "") === "counter" &&
      String(lastStep.actor || "") !== String(viewer);
    var initiated = String(slip.initiated_by || "");
    /* 玩家自己发出去、对方还没回音的单不提示；但对方还价后球回到玩家这边，要提示 */
    if (initiated && initiated !== "ai" && !counteredByOther) return null;
    if (!initiated && !slip.turn && !counteredByOther) return null;
    var message = "";
    for (var i = history.length - 1; i >= 0; i -= 1) {
      var step = history[i] || {};
      if (typeof step.text === "string" && step.text.trim()) {
        message = step.text.trim();
        break;
      }
    }

    /* offer = 对方提供，ask = 期待我方提供（按玩家自己的视角排序） */
    var other = viewer === proposer ? counterparty : proposer;
    var otherTerm = viewer === proposer ? terms.counterparty_owes : terms.proposer_owes;
    var myTerm = viewer === proposer ? terms.proposer_owes : terms.counterparty_owes;

    return {
      id: String(slip.id || ""),
      actor: other,
      name: nameOf(st, other),
      round: Number(slip.global_round_created || st.round || 1) || 1,
      at: timeOf(slip.created_at),
      channel: "经授权团队转递",
      offer: termRows(st, otherTerm),
      ask: termRows(st, myTerm),
      terms: { offer: otherTerm, ask: myTerm },
      kind: String(lastStep.action || "") === "counter" ? "counter" : "invite",
      message: message || String(slip.text || ""),
      source: "server"
    };
  }

  function slipSignature(slips) {
    return slips.map(function (slip) {
      var terms = (slip && slip.terms) || {};
      return [slip.id, slip.status, slip.proposer, slip.counterparty, slip.turn,
        (slip.history && slip.history.length) || 0,
        JSON.stringify(terms.proposer_owes || ""),
        JSON.stringify(terms.counterparty_owes || "")].join("|");
    }).join(";");
  }

  function scan() {
    var st = readState();
    if (!st) return;

    var server = st.server || {};
    var slips = server.side_talks || server.sideTalks;
    if (!Array.isArray(slips)) return;

    var viewer = viewerId(st);
    if (!viewer) return;

    var sig = slipSignature(slips);
    if (sig === lastSlipSig) return;
    lastSlipSig = sig;

    var openIds = {};
    slips.forEach(function (slip) {
      var invite = inviteFromSlip(slip, st, viewer);
      if (!invite) return;
      var saved = push(invite);
      if (saved) openIds[saved.id] = true;
    });

    /* 服务端已经结束 / 不再等我们回应的：从待答复里摘掉（只动服务端来的那几条） */
    invites.slice().forEach(function (invite) {
      if (invite.source !== "server") return;
      if (openIds[invite.id]) return;
      remove(invite.id, { silent: true });
    });
    notify();
  }

  /* ---------- 画提示条 ---------- */

  function ensureStack() {
    if (stack && stack.isConnected) return stack;
    stack = document.createElement("div");
    stack.id = STACK_ID;
    stack.className = "ib-stack";
    stack.setAttribute("role", "region");
    stack.setAttribute("aria-label", "暗线邀请");
    stack.setAttribute("aria-live", "polite");
    document.body.appendChild(stack);
    position();
    return stack;
  }

  /* 顶距按 .topbar 的实际底边量：≤1080px 顶栏会折成两行，写死 76 会被压住 */
  function position() {
    var bar = document.querySelector(".topbar");
    if (!bar) return;
    var bottom = Math.round(bar.getBoundingClientRect().bottom);
    if (!bottom || bottom < 0) return;
    document.documentElement.style.setProperty("--ib-top", (bottom + 10) + "px");
  }

  function itemHTML(invite) {
    var flag = flagOf(invite.actor);
    var face = flag
      ? '<span class="ib-face" aria-hidden="true">' + flag + "</span>"
      : '<span class="ib-face is-letter" aria-hidden="true">' +
        esc(initialOf(invite.name)) + "</span>";
    var when = "第 " + invite.round + " 轮" + (invite.at ? " · " + invite.at : "");
    var isCounter = invite.kind === "counter";
    var action = isCounter ? "向您提出还价" : "向您发出邀请";
    var goText = isCounter ? "查看还价" : "查看邀请单";
    var label = invite.name + " " + action + "，点击查看";

    return '<button class="ib-main" type="button" aria-haspopup="dialog" aria-label="' +
      esc(label) + '">' +
      face +
      '<span class="ib-copy">' +
        '<span class="ib-title"><b>' + esc(invite.name) + "</b> " + action + "</span>" +
        '<span class="ib-meta"><span>' + esc(when) + "</span>" +
          '<span class="ib-sep">·</span><span class="ib-tag">场下接触</span>' +
          '<span class="ib-sep">·</span><span class="ib-go-text">' + goText + "</span>" +
        "</span>" +
      "</span>" +
      '<svg class="ib-go" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
        '<path d="m9 18 6-6-6-6"/></svg>' +
      "</button>" +
      '<button class="ib-close" type="button" aria-label="暂不处理' + esc(invite.name) +
        '的邀请" title="暂不处理（邀请仍在，可从外交渠道再打开）">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
        '<path d="m6 6 12 12M18 6 6 18"/></svg></button>';
  }

  function nodeOf(id) {
    if (!stack) return null;
    var nodes = Array.prototype.slice.call(stack.children);
    for (var i = 0; i < nodes.length; i += 1) {
      if (nodes[i].getAttribute("data-invite-id") === id) return nodes[i];
    }
    return null;
  }

  function currentNodes() {
    if (!stack) return [];
    return Array.prototype.filter.call(stack.children, function (node) {
      return !node.classList.contains("is-leaving");
    });
  }

  function leave(node) {
    if (!node || !node.isConnected) return;
    node.classList.add("is-leaving");
    window.setTimeout(function () {
      if (node.parentNode) node.parentNode.removeChild(node);
      if (stack && !stack.children.length) {
        stack.remove();
        stack = null;
      }
    }, reduced.matches ? 0 : 230);
  }

  function dropAll() {
    currentNodes().forEach(leave);
  }

  function render() {
    if (!document.body) return;
    var list = badges();

    if (!list.length) {
      dropAll();
      return;
    }

    ensureStack();
    var seen = {};

    list.forEach(function (invite, i) {
      seen[invite.id] = true;
      var node = nodeOf(invite.id);
      if (!node) {
        node = document.createElement("article");
        node.className = "ib-item";
        node.setAttribute("data-invite-id", invite.id);
        node.style.setProperty("--ib-order", String(i));
        node.innerHTML = itemHTML(invite);
        stack.appendChild(node);
      } else {
        node.style.setProperty("--ib-order", String(i));
        if (node.getAttribute("data-ib-sig") !== invite.sig) {
          node.innerHTML = itemHTML(invite);
        }
      }
      node.setAttribute("data-ib-sig", invite.sig);
    });

    currentNodes().forEach(function (node) {
      if (!seen[node.getAttribute("data-invite-id")]) leave(node);
    });

    /* 顺序 = 到达顺序（新的在下）。appendChild 对已在栈里的节点是「移动」，
       按 list 顺序逐个 append 就得到正确的先后，也把被挤下去的旧条排回去。 */
    list.forEach(function (invite) {
      var node = nodeOf(invite.id);
      if (node) stack.appendChild(node);
    });
    position();
  }

  /* ---------- 点开 / 暂不处理 ---------- */

  function openInvite(invite) {
    if (!invite) return;
    var channel = window.__informalChannel;
    /* 入口没准备好就先别把提示条收掉：收起去了又打不开，邀请就看不见了 */
    if (!channel || typeof channel.open !== "function") return;
    acknowledge(invite.id);
    channel.open(invite);
  }

  /* 收起 / 处理后把焦点交给下一条；一条都不剩就回到外交渠道那张卡 */
  function focusAfterAck() {
    window.setTimeout(function () {
      var next = stack ? stack.querySelector(".ib-main") : null;
      if (next) {
        next.focus({ preventScroll: true });
        return;
      }
      var card = document.querySelector("#situationPanel .ic-card");
      if (card) card.focus({ preventScroll: true });
    }, reduced.matches ? 0 : 250);
  }

  /* ---------- 外部来源 ---------- */

  document.addEventListener("diplomat:invitation", function (event) {
    if (event && event.detail) push(event.detail);
  });

  window.addEventListener("message", function (event) {
    var data = event && event.data;
    if (!data || data.namespace !== NS) return;
    if (data.action === "dismiss" || data.action === "acknowledge") {
      if (data.id) acknowledge(String(data.id));
      return;
    }
    if (data.action === "remove" && data.id) {
      remove(String(data.id));
      return;
    }
    if (data.invite) push(data.invite);
  });

  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;

    var close = target.closest(".ib-close");
    if (close) {
      event.preventDefault();
      event.stopImmediatePropagation();
      var item = close.closest(".ib-item");
      if (item) {
        acknowledge(item.getAttribute("data-invite-id"));
        focusAfterAck();
      }
      return;
    }

    var main = target.closest(".ib-main");
    if (!main) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    var row = main.closest(".ib-item");
    if (row) openInvite(index[row.getAttribute("data-invite-id")]);
  }, true);

  /* 键盘：焦点在提示条上时 Esc = 暂不处理当前这条 */
  document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape" && event.key !== "Esc") return;
    var active = document.activeElement;
    if (!active || !active.closest || !active.closest(".ib-item")) return;
    var item = active.closest(".ib-item");
    event.preventDefault();
    event.stopImmediatePropagation();
    acknowledge(item.getAttribute("data-invite-id"));
    focusAfterAck();
  }, true);

  /* ---------- 演示：?invite=us / ?invite=1 ---------- */

  function seedDemo() {
    if (seeded) return;
    var params;
    try {
      params = new URLSearchParams(window.location.search);
    } catch (error) {
      return;
    }
    var raw = params.get("invite");
    if (!raw) {
      seeded = true;
      return;
    }

    var st = readState() || {};
    if (!st.round && !(st.clauses || []).length) return;   // app.js 还没把局面铺开，下一拍再来

    seeded = true;
    var pool = partyEntries(st).filter(function (party) { return !party.self; });
    var seat = raw === "1" || raw === "demo" ? "" : raw;
    if (!seat) seat = (pool[0] || {}).id || "us";

    var clause = (st.clauses || [])[0] || null;
    var offer;
    var ask;
    if (clause) {
      offer = {
        attitude: "oppose",
        issue: clause.name,
        position: clause.theirStance || "提出修改"
      };
      ask = {
        attitude: "support",
        issue: clause.name,
        position: clause.ourStance || "维持现立场"
      };
    } else {
      offer = { attitude: "oppose", issue: "核查与重返机制", position: "单边强制核查" };
      ask = { attitude: "support", issue: "无核化目标", position: "分阶段、同步走" };
    }

    push({
      id: "demo-" + seat,
      actor: seat,
      name: params.get("name") || "",
      round: Number(st.round) || 1,
      offer: offer,
      ask: ask,
      source: "demo"
    });
  }

  /* ---------- 启动 ---------- */

  function boot() {
    position();
    seedDemo();
    scan();
    render();
    pollTimer = window.setInterval(function () {
      seedDemo();
      scan();
    }, POLL_MS);

    var queued = false;
    if (document.body) {
      new MutationObserver(function () {
        if (queued) return;
        queued = true;
        (window.requestAnimationFrame || function (fn) { return window.setTimeout(fn, 16); })(function () {
          queued = false;
          position();
          seedDemo();
        });
      }).observe(document.body, { childList: true, subtree: true });
    }

    window.addEventListener("resize", position);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }

  window.__diplomatInvites = {
    push: push,
    list: function () { return invites.slice(); },
    pending: function () { return invites.slice(); },
    latest: latest,
    acknowledge: acknowledge,
    dismiss: acknowledge,
    remove: remove,
    clear: clear,
    open: function (target) {
      if (!target) return;
      openInvite(typeof target === "string" ? index[target] : target);
    },
    scan: scan
  };

  /* 引擎 / Agent 运行时：window.__diplomat.invite({actor:"us", ...}) */
  var api = window.__diplomat;
  if (api) {
    api.invite = push;
    api.invites = window.__diplomatInvites;
  }

  window.addEventListener("beforeunload", function () {
    window.clearInterval(pollTimer);
  });
})();

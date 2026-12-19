/* ================================================================
   Diplomat · 非正式沟通
   左侧分组（查看邀请 / 发出邀请 / 暗线历史）；01 按手稿改成一张邀请单
   （对方提供 / 期待我方提供，倾向 / 议题 / 立场，拒绝 / 接受落在单内右下），
   02 按参考稿改成「头像选聊天对象 → 我方提供 → 期望对方提供」三段，
   每段三列是 态度 / 议题 / 立场（立场随态度收窄，议题两侧双向联动）；
   03 暗线记录按手稿改成按「哪发出」分档
   分档（全部 / 发出 / 接收 / 其他，通道分 Agent 之间与 Agent 与用户），
   逐条展开明细；外加关闭 / 焦点圈定 / Esc / 拒绝态 / 正式卡牌拦截。

   2026-12-13 加：从牌桌的邀请横幅进来时，01 那一屏按这一单现画。
     来源是 URL 的 data=（整单 JSON，牌桌放了完整一单，单独打开这一页也能看），
     或牌桌在 iframe load 之后 postMessage({namespace:'diplomat-invitation'})；
     两段的形状是 [{label, value, tone}]：有「态度」就是设计稿三段，
     引擎交易单只有「议题 / 立场」（票类多一行「方式」）就收成两列。
     2026-12-15 加：牌桌带真实会话打开时，父页会发 diplomat-channel-context，
     这一页按引擎的席位 / 条款 / 选项 / side_talks / 额度重建三屏；发出邀请
     走 /side_talk propose、修改走 counter、接受 / 拒绝走 accept / reject。
     没有引擎上下文（单独打开 / 设计稿验收）时行为与原来一致，仍只在本页生效。
   ================================================================ */
(function () {
  "use strict";

  var invite = document.getElementById("invite");
  var nav = document.querySelector(".rail-nav");
  var tabs = Array.prototype.slice.call(document.querySelectorAll(".rail-item"));
  var closeBtn = document.getElementById("closeBtn");
  var backBtn = document.getElementById("backBtn");
  var rejectBtn = document.getElementById("rejectBtn");
  var modifyBtn = document.getElementById("modifyBtn");
  var confirmBtn = document.getElementById("confirmBtn");
  var inviteSheet = document.getElementById("inviteSheet");
  var sheetResult = document.getElementById("sheetResult");
  var inviteTitleText = document.getElementById("inviteTitleText");
  var inviteMeta = document.getElementById("inviteMeta");
  var roundMetaRound = document.getElementById("roundMetaRound");
  var inviteOfferName = document.getElementById("inviteOfferName");
  var inviteAskName = document.getElementById("inviteAskName");
  var inviteOfferFlag = document.getElementById("inviteOfferFlag");
  var inviteAskFlag = document.getElementById("inviteAskFlag");
  var inviteOfferValues = document.getElementById("inviteOfferValues");
  var inviteAskValues = document.getElementById("inviteAskValues");
  var inviteMessage = document.getElementById("inviteMessage");
  var inviteEmpty = document.getElementById("inviteEmpty");
  var toast = document.getElementById("toast");
  var toastText = toast.querySelector(".toast-text");
  var closedState = document.getElementById("closedState");
  var closedTitle = document.getElementById("closedTitle");
  var closedText = document.getElementById("closedText");
  var reopenBtn = document.getElementById("reopenBtn");
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  var views = {
    invite: document.getElementById("view-invite"),
    send: document.getElementById("view-send"),
    log: document.getElementById("view-log")
  };
  var footGroups = {
    invite: document.getElementById("actions-invite"),
    send: document.getElementById("actions-send"),
    log: document.getElementById("actions-log")
  };

  var headQuota = document.getElementById("headQuota");
  var quotaText = document.getElementById("quotaText");
  var sendQuota = document.getElementById("sendQuota");

  var partyChips = document.getElementById("partyChips");
  var attitudeMine = document.getElementById("attitudeMine");
  var issueMine = document.getElementById("issueMine");
  var positionMine = document.getElementById("positionMine");
  var attitudeTheirs = document.getElementById("attitudeTheirs");
  var issueTheirs = document.getElementById("issueTheirs");
  var positionTheirs = document.getElementById("positionTheirs");
  var giveName = document.getElementById("giveName");
  var askName = document.getElementById("askName");
  var giveFlag = document.getElementById("giveFlag");
  var askFlag = document.getElementById("askFlag");
  var sendResult = document.getElementById("sendResult");
  var sendResultBadge = document.getElementById("sendResultBadge");
  var sendResultText = document.getElementById("sendResultText");
  var sendBtn = document.getElementById("sendBtn");
  var saveBtn = document.getElementById("saveBtn");
  var resetBtn = document.getElementById("resetBtn");
  var gotoLog = document.getElementById("gotoLog");

  var logFilters = document.getElementById("logFilters");
  var logList = document.getElementById("logList");
  var logCount = document.getElementById("logCount");
  var copyBtn = document.getElementById("copyBtn");

  var SELF_NAME = "中国代表团";
  var SELF_LABEL = "我方";
  var MAIN_PARTY = "kr";
  var DRAFT_KEY = "diplomat.informal.draft.v2";
  var glideSelects = [];   // 原生 select 外面套的 Glide Select 胶囊

  /* 牌桌/引擎送来的那一单会带 selfName；页面单独打开时还是设计稿里的中方席位 */
  var selfName = SELF_NAME;
  var selfId = "cn";
  var inviteActorId = MAIN_PARTY;
  var appliedInviteId = "";   // URL 的 data 与 postMessage 会各来一次，同 id 只画一次
  var appliedInviteSig = "";
  var currentInvite = null;   // 「修改」时把当前这一单带进 02 的表单

  /* ---------------- 引擎模式（被牌桌 + 真实会话 embed 时） ----------------
     只有父页通过 diplomat-channel-context 发来 engine:true 才切换；
     单独打开 / 本地设计稿验收时 engineMode 一直是 false，页面行为不变。 */
  var engineMode = false;
  var engineContext = null;
  var engineSig = "";
  var engineFormSig = "";
  var engineInviteSig = "";
  var engineBusy = false;
  var enginePendingTimer = 0;
  var enginePendingAction = "";
  var enginePendingTarget = "";
  var engineCounterSlip = "";
  var engineDisabledNotified = false;
  var engineBoot = false;
  try {
    engineBoot = new URLSearchParams(window.location.search).get("engine") === "1";
  } catch (error) {
    engineBoot = false;
  }

  var ENGINE_KIND_ORDER = ["vote", "propose", "inaction"];
  var ENGINE_KIND_LABELS = {
    vote: "投票支持",
    propose: "提出提案",
    inaction: "不作干预"
  };
  var ENGINE_KIND_TAGS = { vote: "Vote", propose: "Propose", inaction: "Inaction" };
  var ENGINE_CLOSED = ["voting", "passed", "not_passed"];
  var DESIGN_FACES = {};   // 设计稿里五面国旗，重画席位时按 id 复用
  (function captureDesignFaces() {
    Array.prototype.forEach.call(partyChips.querySelectorAll(".target"), function (chip) {
      var face = chip.querySelector(".target-face");
      if (chip.dataset.party && face) DESIGN_FACES[chip.dataset.party] = face.innerHTML;
    });
  })();
  /* 设计稿的五个对方席位之外，还要认中国（我方）与欧盟的旗面：
     单独打开时「中国代表团」四处出现，真实会话里中国也可能是对方席位。 */
  var STAR_PATH = "M0-6l1.8 4.1H6L2.7 1 3.8 5 0 2.5-3.8 5-2.7 1-6-1.9h4.2z";
  var FLAG_SVGS = {
    cn: '<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice" focusable="false">' +
      '<rect width="60" height="60" fill="#de2910"></rect><g fill="#ffde00">' +
      '<path d="' + STAR_PATH + '" transform="translate(15 17) scale(1.35)"></path>' +
      '<path d="' + STAR_PATH + '" transform="translate(29 8) rotate(22) scale(.43)"></path>' +
      '<path d="' + STAR_PATH + '" transform="translate(34 17) rotate(42) scale(.43)"></path>' +
      '<path d="' + STAR_PATH + '" transform="translate(33 27) rotate(58) scale(.43)"></path>' +
      '<path d="' + STAR_PATH + '" transform="translate(27 35) rotate(28) scale(.43)"></path>' +
      "</g></svg>",
    eu: '<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice" focusable="false"><rect width="60" height="60" fill="#039"/><image x="0" y="10" width="60" height="40" preserveAspectRatio="xMidYMid meet" href="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHhtbG5zOnhsaW5rPSJodHRwOi8vd3d3LnczLm9yZy8xOTk5L3hsaW5rIiB3aWR0aD0iODEwIiBoZWlnaHQ9IjU0MCI+PGRlZnM+PGcgaWQ9ImQiPjxnIGlkPSJiIj48cGF0aCBpZD0iYSIgZD0iTTAgMHYxaC41eiIgdHJhbnNmb3JtPSJyb3RhdGUoMTggMy4xNTcgLS41KSIvPjx1c2UgeGxpbms6aHJlZj0iI2EiIHRyYW5zZm9ybT0ic2NhbGUoLTEgMSkiLz48L2c+PGcgaWQ9ImMiPjx1c2UgeGxpbms6aHJlZj0iI2IiIHRyYW5zZm9ybT0icm90YXRlKDcyKSIvPjx1c2UgeGxpbms6aHJlZj0iI2IiIHRyYW5zZm9ybT0icm90YXRlKDE0NCkiLz48L2c+PHVzZSB4bGluazpocmVmPSIjYyIgdHJhbnNmb3JtPSJzY2FsZSgtMSAxKSIvPjwvZz48L2RlZnM+PHBhdGggZmlsbD0iIzAzOSIgZD0iTTAgMGg4MTB2NTQwSDB6Ii8+PGcgZmlsbD0iI2ZjMCIgdHJhbnNmb3JtPSJtYXRyaXgoMzAgMCAwIDMwIDQwNSAyNzApIj48dXNlIHhsaW5rOmhyZWY9IiNkIiB5PSItNiIvPjx1c2UgeGxpbms6aHJlZj0iI2QiIHk9IjYiLz48ZyBpZD0iZSI+PHVzZSB4bGluazpocmVmPSIjZCIgeD0iLTYiLz48dXNlIHhsaW5rOmhyZWY9IiNkIiB0cmFuc2Zvcm09InJvdGF0ZSgtMTQ0IC0yLjM0NCAtMi4xMSkiLz48dXNlIHhsaW5rOmhyZWY9IiNkIiB0cmFuc2Zvcm09InJvdGF0ZSgxNDQgLTIuMTEgLTIuMzQ0KSIvPjx1c2UgeGxpbms6aHJlZj0iI2QiIHRyYW5zZm9ybT0icm90YXRlKDcyIC00LjY2MyAtMi4wNzYpIi8+PHVzZSB4bGluazpocmVmPSIjZCIgdHJhbnNmb3JtPSJyb3RhdGUoNzIgLTUuMDc2IC41MzQpIi8+PC9nPjx1c2UgeGxpbms6aHJlZj0iI2UiIHRyYW5zZm9ybT0ic2NhbGUoLTEgMSkiLz48L2c+PC9zdmc+"/></svg>',
    id: '<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice" focusable="false"><rect width="60" height="30" fill="#CE1126"/><rect y="30" width="60" height="30" fill="#FFFFFF"/></svg>',
    vn: '<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice" focusable="false"><rect width="60" height="60" fill="#DA251D"/><polygon points="30.0,14.0 33.8,24.8 45.2,25.1 36.1,32.0 39.4,42.9 30.0,36.4 20.6,42.9 23.9,32.0 14.8,25.1 26.2,24.8" fill="#FFFF00"/></svg>',
    pk: '<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice" focusable="false"><rect width="60" height="60" fill="#01411C"/><rect width="15" height="60" fill="#FFFFFF"/><circle cx="39" cy="30" r="10.5" fill="#FFFFFF"/><circle cx="42.6" cy="27.4" r="8.8" fill="#01411C"/><polygon points="46.0,17.8 47.0,20.6 50.0,20.7 47.6,22.5 48.5,25.4 46.0,23.7 43.5,25.4 44.4,22.5 42.0,20.7 45.0,20.6" fill="#FFFFFF"/></svg>',
    au: '<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice" focusable="false"><rect width="60" height="60" fill="#012169"/><path d="M0 0L30 30M30 0L0 30" stroke="#FFFFFF" stroke-width="6" fill="none"/><path d="M0 0L30 30M30 0L0 30" stroke="#C8102E" stroke-width="2.6" fill="none"/><path d="M15 0V30M0 15H30" stroke="#FFFFFF" stroke-width="9" fill="none"/><path d="M15 0V30M0 15H30" stroke="#C8102E" stroke-width="5" fill="none"/><polygon points="15.0,37.6 16.0,40.9 19.2,39.6 17.2,42.5 20.3,44.2 16.8,44.4 17.3,47.9 15.0,45.3 12.7,47.9 13.2,44.4 9.7,44.2 12.8,42.5 10.8,39.6 14.0,40.9" fill="#FFFFFF"/><polygon points="44.0,10.8 44.8,12.9 47.0,13.0 45.3,14.4 45.9,16.6 44.0,15.4 42.1,16.6 42.7,14.4 41.0,13.0 43.2,12.9" fill="#FFFFFF"/><polygon points="43.0,40.2 44.0,42.6 46.6,42.8 44.6,44.5 45.2,47.1 43.0,45.7 40.8,47.1 41.4,44.5 39.4,42.8 42.0,42.6" fill="#FFFFFF"/><polygon points="37.0,27.5 37.9,29.8 40.3,29.9 38.4,31.5 39.1,33.8 37.0,32.5 34.9,33.8 35.6,31.5 33.7,29.9 36.1,29.8" fill="#FFFFFF"/><polygon points="49.0,28.0 49.8,29.9 51.9,30.1 50.2,31.4 50.8,33.4 49.0,32.3 47.2,33.4 47.8,31.4 46.1,30.1 48.2,29.9" fill="#FFFFFF"/><polygon points="46.0,35.8 46.6,37.2 48.1,37.3 46.9,38.3 47.3,39.8 46.0,39.0 44.7,39.8 45.1,38.3 43.9,37.3 45.4,37.2" fill="#FFFFFF"/></svg>',
    ca: '<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice" focusable="false"><rect width="15" height="60" fill="#FF0000"/><rect x="15" width="30" height="60" fill="#FFFFFF"/><rect x="45" width="15" height="60" fill="#FF0000"/><image x="0" y="15" width="60" height="30" preserveAspectRatio="xMidYMid meet" href="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMjAwIiBoZWlnaHQ9IjYwMCIgdmlld0JveD0iMCAwIDk2MDAgNDgwMCI+PHBhdGggZmlsbD0icmVkIiBkPSJNMCAwaDI0MDBsOTkgOTloNDYwMmw5OS05OWgyNDAwdjQ4MDBINzIwMGwtOTktOTlIMjQ5OWwtOTkgOTlIMHoiLz48cGF0aCBmaWxsPSIjZmZmIiBkPSJNMjQwMCAwaDQ4MDB2NDgwMEgyNDAwem0yNDkwIDQ0MzAtNDUtODYzYTk1IDk1IDAgMCAxIDExMS05OGw4NTkgMTUxLTExNi0zMjBhNjUgNjUgMCAwIDEgMjAtNzNsOTQxLTc2Mi0yMTItOTlhNjUgNjUgMCAwIDEtMzQtNzlsMTg2LTU3Mi01NDIgMTE1YTY1IDY1IDAgMCAxLTczLTM4bC0xMDUtMjQ3LTQyMyA0NTRhNjUgNjUgMCAwIDEtMTExLTU3bDIwNC0xMDUyLTMyNyAxODlhNjUgNjUgMCAwIDEtOTEtMjdsLTMzMi02NTItMzMyIDY1MmE2NSA2NSAwIDAgMS05MSAyN2wtMzI3LTE4OSAyMDQgMTA1MmE2NSA2NSAwIDAgMS0xMTEgNTdsLTQyMy00NTQtMTA1IDI0N2E2NSA2NSAwIDAgMS03MyAzOGwtNTQyLTExNSAxODYgNTcyYTY1IDY1IDAgMCAxLTM0IDc5bC0yMTIgOTkgOTQxIDc2MmE2NSA2NSAwIDAgMSAyMCA3M2wtMTE2IDMyMCA4NTktMTUxYTk1IDk1IDAgMCAxIDExMSA5OGwtNDUgODYzeiIvPjwvc3ZnPg=="/></svg>',
    mx: '<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice" focusable="false"><rect width="20" height="60" fill="#006847"/><rect x="40" width="20" height="60" fill="#CE1126"/><rect x="20" width="20" height="60" fill="#FFFFFF"/><image x="21" y="21" width="18" height="18" href="data:image/png;base64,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"/></svg>',
    nz: '<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice" focusable="false"><rect width="60" height="60" fill="#00247D"/><path d="M0 0L30 30M30 0L0 30" stroke="#FFFFFF" stroke-width="6" fill="none"/><path d="M0 0L30 30M30 0L0 30" stroke="#C8102E" stroke-width="2.6" fill="none"/><path d="M15 0V30M0 15H30" stroke="#FFFFFF" stroke-width="9" fill="none"/><path d="M15 0V30M0 15H30" stroke="#C8102E" stroke-width="5" fill="none"/><polygon points="45.40,8.38 46.15,10.68 48.58,10.68 46.61,12.11 47.36,14.42 45.40,12.99 43.44,14.42 44.19,12.11 42.22,10.68 44.65,10.68" fill="#C8102E" stroke="#FFFFFF" stroke-width="0.55"/><polygon points="52.23,17.50 52.81,19.29 54.69,19.29 53.17,20.39 53.75,22.18 52.23,21.08 50.70,22.18 51.28,20.39 49.76,19.29 51.64,19.29" fill="#C8102E" stroke="#FFFFFF" stroke-width="0.55"/><polygon points="39.98,19.09 40.71,21.36 43.10,21.36 41.17,22.77 41.91,25.04 39.98,23.63 38.04,25.04 38.78,22.77 36.85,21.36 39.24,21.36" fill="#C8102E" stroke="#FFFFFF" stroke-width="0.55"/><polygon points="45.33,43.98 46.16,46.55 48.86,46.55 46.68,48.14 47.51,50.71 45.33,49.12 43.14,50.71 43.97,48.14 41.79,46.55 44.49,46.55" fill="#C8102E" stroke="#FFFFFF" stroke-width="0.55"/></svg>',
    th: '<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice" focusable="false"><rect width="60" height="60" fill="#A51931"/><rect y="10" width="60" height="10" fill="#F4F5F8"/><rect y="20" width="60" height="20" fill="#2D2A4A"/><rect y="40" width="60" height="10" fill="#F4F5F8"/></svg>',
    ph: '<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice" focusable="false"><rect width="60" height="30" fill="#0038A8"/><rect y="30" width="60" height="30" fill="#CE1126"/><polygon points="0,0 0,60 25.9,30" fill="#FFFFFF"/><image x="2.3" y="21.95" width="16" height="16" href="data:image/png;base64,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"/><image x="6.5" y="12.5" width="5" height="5" href="data:image/png;base64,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"/><image x="6.5" y="42.5" width="5" height="5" href="data:image/png;base64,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"/><image x="18.95" y="27.45" width="5" height="5" href="data:image/png;base64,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"/>',
    fr: '<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice" focusable="false"><rect width="20" height="60" fill="#002395"/><rect x="20" width="20" height="60" fill="#fff"/><rect x="40" width="20" height="60" fill="#ED2939"/></svg>',
    uk: '<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice" focusable="false"><rect width="60" height="60" fill="#012169"/><path d="M0 0l60 60M60 0L0 60" stroke="#fff" stroke-width="12"/><path d="M0 0l60 60M60 0L0 60" stroke="#C8102E" stroke-width="6"/><path d="M30 0v60M0 30h60" stroke="#fff" stroke-width="20"/><path d="M30 0v60M0 30h60" stroke="#C8102E" stroke-width="12"/></svg>',
    cl: '<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice" focusable="false"><rect width="60" height="60" fill="#fff"/><rect y="30" width="60" height="30" fill="#D52B1E"/><rect width="30" height="30" fill="#0039A6"/><polygon points="15,3 17.7,11.3 26.4,11.3 19.4,16.4 22.1,24.7 15,19.6 7.9,24.7 10.6,16.4 3.6,11.3 12.3,11.3" fill="#fff"/></svg>',
    gh: '<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice" focusable="false"><rect width="60" height="20" fill="#CE1126"/><rect y="20" width="60" height="20" fill="#FCD116"/><rect y="40" width="60" height="20" fill="#006B3F"/><polygon points="30,16 33.2,25.6 43.3,25.7 35.1,31.7 38.2,41.3 30,35.4 21.8,41.3 24.9,31.7 16.7,25.7 26.8,25.6" fill="#000"/></svg>',
    su: '<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice" focusable="false"><rect width="60" height="60" fill="#CC0000"/><image x="11" y="5" width="26" height="38.6" href="data:image/png;base64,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"/></svg>',
    kr: '<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice" focusable="false"><rect width="60" height="60" fill="#FFFFFF"/><image x="0" y="10" width="60" height="40" preserveAspectRatio="xMidYMid meet" href="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI5MDAiIGhlaWdodD0iNjAwIiB2aWV3Qm94PSItNzIgLTQ4IDE0NCA5NiI+PHBhdGggZmlsbD0iI2ZmZiIgZD0iTS03Mi00OHY5Nkg3MnYtOTZ6Ii8+PGcgc3Ryb2tlPSIjMDAwIiBzdHJva2Utd2lkdGg9IjQiPjxwYXRoIGQ9Ik0tMzQuOTQ2LTM3LjcyLTQ4LjI2LTE3Ljc1bTQuOTkyIDMuMzI4IDEzLjMxMy0xOS45N200Ljk5MiAzLjMyOS0xMy4zMTIgMTkuOTY5bTYzLjIzNiA0Mi4xNTcgNi4xMDEtOS4xNTJtMS4xMS0xLjY2NCA2LjEwMS05LjE1M200Ljk5MyAzLjMyOC02LjEwMiA5LjE1M20tMS4xMSAxLjY2NC02LjEwMSA5LjE1Mm00Ljk5MiAzLjMyOSA2LjEwMi05LjE1M20xLjExLTEuNjY0IDYuMS05LjE1M00tNDguMjU5IDE3Ljc1bDEzLjMxMyAxOS45N200Ljk5Mi0zLjMyOS02LjEwMi05LjE1Mm0tMS4xMDktMS42NjQtNi4xMDItOS4xNTNtNC45OTMtMy4zMjggMTMuMzEyIDE5Ljk3bTYzLjIzNi00Mi4xNTgtNi4xMDEtOS4xNTNtLTEuMTEtMS42NjQtNi4xMDEtOS4xNTJtNC45OTItMy4zMjggMTMuMzEzIDE5Ljk2OW00Ljk5Mi0zLjMyOC02LjEwMi05LjE1M20tMS4xMS0xLjY2NC02LjEtOS4xNTMiLz48L2c+PHBhdGggZmlsbD0iI2NkMmUzYSIgZD0iTTkuOTg1IDYuNjU2QTE4IDE4IDAgMSAxLTE5Ljk3LTEzLjMxM2EyNCAyNCAwIDEgMSAzOS45MzggMjYuNjI2Ii8+PHBhdGggZmlsbD0iIzAwNDdhMCIgZD0iTTAgMGExMiAxMiAwIDEgMSAxOS45NyAxMy4zMTMgMjQgMjQgMCAxIDEtMzkuOTQtMjYuNjI2QTEyIDEyIDAgMSAwIDAgMCIvPjwvc3ZnPg=="/></svg>',
    ar: '<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice" focusable="false"><rect width="60" height="20" fill="#74acdf"/><rect y="20" width="60" height="20" fill="#ffffff"/><rect y="40" width="60" height="20" fill="#74acdf"/><image x="20.9" y="20.9" width="18.2" height="18.2" preserveAspectRatio="xMidYMid meet" href="data:image/png;base64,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"/></svg>',
    br: '<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice" focusable="false"><rect width="60" height="60" fill="#009440"/><image x="0" y="9.03" width="60" height="41.94" preserveAspectRatio="xMidYMid meet" href="data:image/png;base64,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"/></svg>',
    de: '<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice" focusable="false"><rect width="60" height="20" fill="#000000"/><rect y="20" width="60" height="20" fill="#DD0000"/><rect y="40" width="60" height="20" fill="#FFCE00"/></svg>',
    dz: '<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice" focusable="false"><rect width="30" height="60" fill="#006633"/><rect x="30" width="30" height="60" fill="#ffffff"/><image x="0" y="9.95" width="60" height="40.09" preserveAspectRatio="xMidYMid meet" href="data:image/png;base64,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"/></svg>',
    eg: '<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice" focusable="false"><image x="0" y="0" width="60" height="60" preserveAspectRatio="xMidYMid slice" href="data:image/png;base64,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"/></svg>',
    es: '<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice" focusable="false"><image x="0" y="0" width="60" height="60" preserveAspectRatio="xMidYMid slice" href="data:image/png;base64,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"/></svg>',
    et: '<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice" focusable="false"><image x="0" y="0" width="60" height="60" preserveAspectRatio="xMidYMid slice" href="data:image/png;base64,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"/></svg>',
    in: '<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice" focusable="false"><rect width="60" height="20" fill="#FF9933"/><rect y="20" width="60" height="20" fill="#FFFFFF"/><rect y="40" width="60" height="20" fill="#138808"/><circle cx="30" cy="30" r="8" fill="#FFFFFF" stroke="#000080" stroke-width="1.6"/><path d="M30 22V38M22 30H38M24.3 24.3L35.7 35.7M35.7 24.3L24.3 35.7M26.1 22.6L33.9 37.4M22.6 26.1L37.4 33.9M26.1 37.4L33.9 22.6M37.4 26.1L22.6 33.9" stroke="#000080" stroke-width="0.7" fill="none"/></svg>',
    ir: '<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice" focusable="false"><image x="0" y="0" width="60" height="60" preserveAspectRatio="xMidYMid slice" href="data:image/png;base64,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"/></svg>',
    it: '<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice" focusable="false"><rect width="20" height="60" fill="#009246"/><rect x="20" width="20" height="60" fill="#ffffff"/><rect x="40" width="20" height="60" fill="#CE2B37"/></svg>',
    jp: '<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice" focusable="false"><rect width="60" height="60" fill="#fff"/><circle cx="30" cy="30" r="13" fill="#bc002d"/></svg>',
    ke: '<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice" focusable="false"><image x="0" y="0" width="60" height="60" preserveAspectRatio="xMidYMid slice" href="data:image/png;base64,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"/></svg>',
    kp: '<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice" focusable="false"><rect width="60" height="60" fill="#024FA2"/><rect y="10" width="60" height="40" fill="#fff"/><rect y="15" width="60" height="30" fill="#ED1C27"/><circle cx="20" cy="30" r="12" fill="#fff"/><path fill="#ED1C27" d="M20 20l2.4 7.4h7.8l-6.3 4.6 2.4 7.4-6.3-4.6-6.3 4.6 2.4-7.4-6.3-4.6h7.8z"/></svg>',
    ng: '<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice" focusable="false"><rect width="20" height="60" fill="#008753"/><rect x="20" width="20" height="60" fill="#ffffff"/><rect x="40" width="20" height="60" fill="#008753"/></svg>',
    pl: '<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice" focusable="false"><rect width="60" height="30" fill="#ffffff"/><rect y="30" width="60" height="30" fill="#D4213D"/></svg>',
    ru: '<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice" focusable="false"><rect width="60" height="60" fill="#fff"/><rect y="20" width="60" height="20" fill="#0039a6"/><rect y="40" width="60" height="20" fill="#d52b1e"/></svg>',
    sa: '<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice" focusable="false"><image x="0" y="0" width="60" height="60" preserveAspectRatio="xMidYMid slice" href="data:image/png;base64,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"/></svg>',
    tr: '<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice" focusable="false"><rect width="60" height="60" fill="#E30A17"/><circle cx="25" cy="30" r="13" fill="#ffffff"/><circle cx="30" cy="30" r="10.8" fill="#E30A17"/><polygon points="44,24 45.41,28.06 49.71,28.15 46.28,30.74 47.53,34.85 44,32.4 40.47,34.85 41.72,30.74 38.29,28.15 42.59,28.06" fill="#ffffff"/></svg>',
    ua: '<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice" focusable="false"><rect width="60" height="30" fill="#0057B7"/><rect y="30" width="60" height="30" fill="#FFD700"/></svg>',
    us: '<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice" focusable="false"><rect width="60" height="60" fill="#fff"/><path d="M0 0h60v7H0zm0 14h60v7H0zm0 14h60v7H0zm0 14h60v7H0zm0 14h60v4H0z" fill="#b22234"/><rect width="29" height="32" fill="#3c3b6e"/><g fill="#fff"><circle cx="6" cy="7" r="1.3"/><circle cx="14" cy="7" r="1.3"/><circle cx="22" cy="7" r="1.3"/><circle cx="10" cy="14" r="1.3"/><circle cx="18" cy="14" r="1.3"/><circle cx="6" cy="21" r="1.3"/><circle cx="14" cy="21" r="1.3"/><circle cx="22" cy="21" r="1.3"/><circle cx="10" cy="28" r="1.3"/><circle cx="18" cy="28" r="1.3"/></g></svg>',
    za: '<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice" focusable="false"><image x="0" y="0" width="60" height="60" preserveAspectRatio="xMinYMid slice" href="data:image/png;base64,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"/></svg>'
  };
  Object.keys(DESIGN_FACES).forEach(function (id) {
    FLAG_SVGS[id] = DESIGN_FACES[id];
  });

  var PARTY_NAMES = {
    fr: "法国代表团", eu: "欧盟代表团", uk: "英国代表团", cl: "智利代表团", gh: "加纳代表团", su: "苏联代表团",
    de: "德国代表团", es: "西班牙代表团", ir: "伊朗代表团", it: "意大利代表团", pl: "波兰代表团", sa: "沙特代表团", tr: "土耳其代表团", ua: "乌克兰代表团",
    ar: "阿根廷代表团", br: "巴西代表团", dz: "阿尔及利亚代表团", eg: "埃及代表团", et: "埃塞俄比亚代表团", ke: "肯尼亚代表团", ng: "尼日利亚代表团", za: "南非代表团",
    kr: "韩国代表团",
    us: "美国代表团",
    kp: "朝鲜代表团",
    jp: "日本代表团",
    ru: "俄罗斯代表团",
    in: "印度代表团", id: "印度尼西亚代表团", vn: "越南代表团", pk: "巴基斯坦代表团", au: "澳大利亚代表团", ca: "加拿大代表团", mx: "墨西哥代表团", nz: "新西兰代表团", th: "泰国代表团", ph: "菲律宾代表团"
  };
  var KIND_NAMES = { probe: "表态", exchange: "私下交换" };
  var ISSUE_ORDER = ["denuclearization", "security", "energy", "verification"];
  var ISSUE_NAMES = {
    denuclearization: "无核化目标",
    security: "安全保障",
    energy: "经济与能源合作",
    verification: "核查与重返机制"
  };
  var ATTITUDE_ORDER = ["support", "oppose"];
  var ATTITUDES = { support: "支持", oppose: "反对" };
  /* 立场用报价球（条款板）那一套口径 */
  var POSITIONS = {
    hold: "维持现立场",
    accept: "接受对方版本",
    modify: "提出修改",
    reject: "拒绝该条"
  };
  /* 立场随态度收窄：支持才谈得上「接受」，反对比才谈得上「拒绝」 */
  var POSITIONS_BY_ATTITUDE = {
    support: ["hold", "accept", "modify"],
    oppose: ["hold", "modify", "reject"]
  };
  /* Glide Select 选项右侧的 tag（showTags） */
  var ATTITUDE_TAGS = { support: "Support", oppose: "Oppose" };
  var ISSUE_TAGS = {
    denuclearization: "Goal",
    security: "Security",
    energy: "Energy",
    verification: "Verify"
  };
  var POSITION_TAGS = { hold: "Hold", accept: "Accept", modify: "Modify", reject: "Reject" };
  /* 「维持现立场 / 拒绝该条」只算表态，落「仅记录」 */
  var KIND_POSITIONS = {
    probe: ["hold", "reject"],
    exchange: ["accept", "modify"]
  };
  var STATUS_NAMES = {
    accepted: "已接受",
    rejected: "已拒绝",
    logged: "仅记录"
  };
  var DEFAULT_DRAFT = {
    party: MAIN_PARTY,
    give: { attitude: "support", issue: "denuclearization", position: "modify" },
    ask: { attitude: "support", issue: "denuclearization", position: "accept" }
  };

  function cloneDraft(source) {
    return {
      party: source.party,
      give: { attitude: source.give.attitude, issue: source.give.issue, position: source.give.position },
      ask: { attitude: source.ask.attitude, issue: source.ask.issue, position: source.ask.position }
    };
  }

  /* ---------------- 引擎模式的小工具 ---------------- */

  function partyNameOf(id) {
    return PARTY_NAMES[id] || String(id == null ? "" : id);
  }

  function partyIdFromName(name) {
    var text = String(name == null ? "" : name).trim();
    if (!text) return "";
    var ids = Object.keys(PARTY_NAMES);
    for (var i = 0; i < ids.length; i += 1) {
      if (PARTY_NAMES[ids[i]] === text) return ids[i];
    }
    if (text === SELF_NAME || text === selfName) return selfId;
    return "";
  }

  function flagSvgFor(id) {
    var key = String(id == null ? "" : id);
    return FLAG_SVGS[key] || "";
  }

  function paintPartyFlag(node, id) {
    if (!node) return;
    var svg = flagSvgFor(id);
    node.innerHTML = svg;
    node.hidden = !svg;
  }

  function engineClauses() {
    return engineContext && Array.isArray(engineContext.clauses) ? engineContext.clauses : [];
  }

  function clauseById(id) {
    var key = String(id == null ? "" : id);
    var list = engineClauses();
    for (var i = 0; i < list.length; i += 1) {
      if (String(list[i].id) === key) return list[i];
    }
    return null;
  }

  function engineOpenClauses() {
    var list = engineClauses();
    var open = list.filter(function (clause) {
      return ENGINE_CLOSED.indexOf(String(clause.status || "")) < 0;
    });
    return open.length ? open : list;
  }

  function clauseIsOpen(clause) {
    return !!clause && ENGINE_CLOSED.indexOf(String(clause.status || "")) < 0;
  }

  function optionLabelOf(clause, value) {
    var key = String(value == null ? "" : value);
    if (!clause) return key;
    if (clause.type === "numeric") {
      var label = key;
      var num = Number(key);
      if (Number.isFinite(num)) label = String(Math.round(num * 1e6) / 1e6);
      return clause.unit ? label + " " + clause.unit : label;
    }
    var labels = clause.optionLabels || {};
    return labels[key] != null ? String(labels[key]) : key;
  }

  function optionEntriesForClause(clause) {
    if (!clause) return [];
    var out = [];
    if (Array.isArray(clause.options) && clause.options.length) {
      clause.options.forEach(function (value) {
        var key = String(value == null ? "" : value);
        out.push({
          value: key,
          label: String((clause.optionLabels && clause.optionLabels[key]) || key),
          tag: ""
        });
      });
      return out;
    }
    if (clause.type === "numeric" && clause.range) {
      var min = Number(clause.range.min);
      var max = Number(clause.range.max);
      var step = Number(clause.range.step) || 1;
      if (!Number.isFinite(min) || !Number.isFinite(max) || step <= 0) return [];
      var count = 0;
      for (var value = min; value <= max + 1e-9 && count < 200; value += step, count += 1) {
        var key = String(Math.round(value * 1e6) / 1e6);
        out.push({
          value: key,
          label: clause.unit ? key + " " + clause.unit : key,
          tag: ""
        });
      }
    }
    return out;
  }

  function kindEntries() {
    return ENGINE_KIND_ORDER.map(function (id) {
      return { value: id, label: ENGINE_KIND_LABELS[id], tag: ENGINE_KIND_TAGS[id] };
    });
  }

  function clauseEntries() {
    return engineOpenClauses().map(function (clause) {
      return {
        value: clause.id,
        label: clause.name,
        tag: clause.type === "numeric" ? "Numeric" : "Issue"
      };
    });
  }

  function defaultOptionFor(clause) {
    if (!clause) return "";
    var entries = optionEntriesForClause(clause);
    if (!entries.length) return "";
    var candidates = [clause.draftValue, clause.initial];
    for (var i = 0; i < candidates.length; i += 1) {
      var key = String(candidates[i] == null ? "" : candidates[i]);
      for (var j = 0; j < entries.length; j += 1) {
        if (entries[j].value === key) return entries[j].value;
      }
    }
    return entries[0].value;
  }

  function engineDefaultSide(side, clause) {
    return {
      attitude: side === "give" ? "propose" : "vote",
      issue: clause ? clause.id : "",
      position: defaultOptionFor(clause)
    };
  }

  function engineTermRows(term) {
    if (!term || typeof term !== "object") return [];
    var clause = clauseById(term.clause);
    var rows = [];
    if (term.clause != null) {
      rows.push({ label: "议题", value: clause ? clause.name : String(term.clause) });
    }
    if (term.option != null) {
      rows.push({
        label: "立场",
        value: optionLabelOf(clause, term.option),
        tone: "quote"
      });
    }
    if (ENGINE_KIND_LABELS[String(term.kind || "")]) {
      rows.push({ label: "方式", value: ENGINE_KIND_LABELS[String(term.kind)] });
    }
    return rows.filter(function (row) { return row.value; });
  }

  function engineTermText(term) {
    if (!term || typeof term !== "object") return "—";
    var clause = clauseById(term.clause);
    var clauseName = clause ? clause.name : String(term.clause == null ? "" : term.clause);
    var kind = ENGINE_KIND_LABELS[String(term.kind || "")] || String(term.kind || "");
    return (kind ? kind + "｜" : "") + clauseName + "·" +
      optionLabelOf(clause, term.option);
  }

  function engineTermFromDraft(side) {
    var row = side === "ask" ? draft.ask : draft.give;
    var kind = String(row.attitude || "");
    if (ENGINE_KIND_ORDER.indexOf(kind) < 0) return null;
    var clause = clauseById(row.issue);
    if (!clause || !clauseIsOpen(clause)) return null;
    var value = String(row.position == null ? "" : row.position);
    var entries = optionEntriesForClause(clause);
    var valid = entries.some(function (entry) { return entry.value === value; });
    if (!valid) return null;
    var term = { kind: kind, clause: clause.id, option: value };
    if (kind === "vote") term.stance = "yes";
    return term;
  }

  function engineContextSignature(ctx) {
    var parts = [String(ctx.round), ctx.enabled ? "1" : "0", ctx.ended ? "1" : "0",
      String(ctx.viewer || ""), String(ctx.selfName || ""), String(ctx.maxRounds || "")];
    (ctx.parties || []).forEach(function (party) {
      parts.push("P:" + party.id + ":" + party.name + ":" + (party.self ? "1" : "0"));
    });
    (ctx.clauses || []).forEach(function (clause) {
      parts.push("C:" + [clause.id, clause.name, clause.type, clause.unit, clause.status,
        clause.draftValue, JSON.stringify(clause.options || []),
        JSON.stringify(clause.optionLabels || {}), JSON.stringify(clause.range || null)].join(","));
    });
    (ctx.sideTalks || []).forEach(function (slip) {
      parts.push("S:" + [slip.id, slip.status, slip.turn, slip.proposer, slip.counterparty,
        slip.hands, slip.global_round_created, JSON.stringify(slip.terms || ""),
        JSON.stringify(slip.obligation_results || ""), (slip.history || []).length,
        JSON.stringify((slip.history || []).slice(-1))].join(","));
    });
    (ctx.links || []).forEach(function (link) {
      parts.push("L:" + link.a + ">" + link.b + ":" + link.state);
    });
    (ctx.linkHistory || []).forEach(function (link) {
      parts.push("H:" + link.a + ">" + link.b + ":" + link.round + ":" + link.state);
    });
    if (ctx.invite) {
      parts.push("I:" + ctx.invite.id + ":" + (ctx.invite.sig || "") + ":" +
        (ctx.invite.kind || "") + ":" + JSON.stringify(ctx.invite.terms || ""));
    }
    return parts.join("|");
  }

  function engineFormSignature(ctx) {
    return (ctx.parties || []).map(function (party) {
      return party.id + ":" + party.name;
    }).join(",") + "#" + (ctx.clauses || []).map(function (clause) {
      return [clause.id, clause.name, clause.type, clause.status,
        JSON.stringify(clause.options || []), JSON.stringify(clause.optionLabels || {}),
        JSON.stringify(clause.range || null)].join(":");
    }).join(",");
  }

  function partyFaceHtml(id, name) {
    if (FLAG_SVGS[id]) return FLAG_SVGS[id];
    var initial = String(name || id).replace(/代表团/g, "").trim().slice(0, 1).toUpperCase() || "?";
    return '<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice" focusable="false">' +
      '<rect width="60" height="60" fill="#1d1812"></rect>' +
      '<text x="30" y="38" text-anchor="middle" font-size="26" fill="#d9c7a3">' +
      escapeHtml(initial) + "</text></svg>";
  }

  function installEngineParties(parties, viewer) {
    var names = {};
    var order = [];
    var detectedSelf = "";
    (parties || []).forEach(function (party) {
      if (!party || !party.id) return;
      var isSelf = !!party.self || String(party.id) === String(viewer);
      if (isSelf) {
        detectedSelf = String(party.id);
        return;
      }
      names[party.id] = party.name || party.id;
      order.push(party.id);
    });
    if (detectedSelf) selfId = detectedSelf;
    else if (viewer) selfId = String(viewer);
    if (!order.length) return;
    PARTY_NAMES = names;
    partyChips.innerHTML = order.map(function (id) {
      return '<button class="target" type="button" data-party="' + escapeHtml(id) +
        '" aria-pressed="' + (id === draft.party ? "true" : "false") + '">' +
        '<span class="target-face" aria-hidden="true">' + partyFaceHtml(id, names[id]) + "</span>" +
        '<span class="target-name">' + escapeHtml(names[id]) + "</span></button>";
    }).join("");
    if (!names[draft.party]) draft.party = order[0];
  }

  function installEngineClauses(clauses) {
    ISSUE_ORDER = [];
    ISSUE_NAMES = {};
    (clauses || []).forEach(function (clause) {
      ISSUE_ORDER.push(clause.id);
      ISSUE_NAMES[clause.id] = clause.name;
    });
    [attitudeMine, attitudeTheirs].forEach(function (select) {
      var label = select.closest(".sel") && select.closest(".sel").querySelector(".sel-label");
      if (label) label.textContent = "方式";
    });
    [issueMine, issueTheirs].forEach(function (select) {
      var label = select.closest(".sel") && select.closest(".sel").querySelector(".sel-label");
      if (label) label.textContent = "议题";
    });
    [positionMine, positionTheirs].forEach(function (select) {
      var label = select.closest(".sel") && select.closest(".sel").querySelector(".sel-label");
      if (label) label.textContent = "立场";
    });
  }

  function engineContextSigOfInvite(invite) {
    if (!invite) return "";
    return [invite.id || "", invite.sig || "", invite.kind || "",
      JSON.stringify(invite.terms || "")].join("|");
  }

  var currentView = "invite";
  var draft = cloneDraft(DEFAULT_DRAFT);
  var quotaMax = 1;
  var quotaUsed = 0;
  var rejected = false;
  var isOpen = true;
  /* 被牌桌的整屏浮层装进来时：关闭手势交给父页收层，自己不再抢焦点
     （浮层正在淡出，把焦点拉回 iframe 会让「焦点回到入口卡」落空） */
  var embedded = window.parent !== window;
  var toastTimer = 0;
  var closeTimer = 0;
  var saveTimer = 0;
  var logSeq = 5;

  function duration(ms) {
    return reducedMotion.matches ? 0 : ms;
  }

  function showToast(message) {
    window.clearTimeout(toastTimer);
    toastText.textContent = message;
    toast.classList.add("is-visible");
    toastTimer = window.setTimeout(function () {
      toast.classList.remove("is-visible");
    }, 3800);
  }

  function hideToast() {
    window.clearTimeout(toastTimer);
    toast.classList.remove("is-visible");
  }

  /* ---------------- 分组切换 ---------------- */

  function syncHash(name) {
    if (!window.history || !window.history.replaceState) return;
    try {
      window.history.replaceState(null, "", "#" + name);
    } catch (error) {
      /* file:// 下部分浏览器不允许改地址，忽略即可 */
    }
  }

  function setView(name) {
    if (!views[name] || name === currentView) return;
    glideSelects.forEach(function (widget) {
      widget.close("instant");
    });
    currentView = name;

    tabs.forEach(function (tab) {
      var active = tab.dataset.view === name;
      tab.setAttribute("aria-selected", active ? "true" : "false");
      tab.tabIndex = active ? 0 : -1;
    });

    Object.keys(views).forEach(function (key) {
      var active = key === name;
      views[key].hidden = !active;
      views[key].classList.toggle("is-active", active);
      footGroups[key].hidden = !active;
    });

    views[name].scrollTop = 0;
    hideToast();
    syncHash(name);
  }

  function viewFromLocation() {
    var hash = String(window.location.hash || "").replace(/^#/, "");
    if (views[hash]) return hash;
    var match = /[?&]view=([a-z]+)/.exec(window.location.search);
    if (match && views[match[1]]) return match[1];
    return "invite";
  }

  tabs.forEach(function (tab) {
    tab.addEventListener("click", function () {
      setView(tab.dataset.view);
    });
  });

  nav.addEventListener("keydown", function (event) {
    var index = tabs.indexOf(document.activeElement);
    if (index < 0) return;

    var next = -1;
    if (event.key === "ArrowDown" || event.key === "ArrowRight") next = (index + 1) % tabs.length;
    else if (event.key === "ArrowUp" || event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tabs.length - 1;
    if (next < 0) return;

    event.preventDefault();
    setView(tabs[next].dataset.view);
    tabs[next].focus();
  });

  /* ---------------- 01 · 查看邀请 ---------------- */

  function rejectOffer() {
    if (rejected) return;
    var engineSent = notifySideTalk("reject");
    rejected = true;
    inviteSheet.classList.add("is-rejected");
    sheetResult.hidden = false;
    rejectBtn.disabled = true;
    modifyBtn.disabled = true;
    confirmBtn.disabled = true;
    showToast(engineSent
      ? "已提交拒绝 · 等待引擎确认"
      : "已拒绝非正式意向 · 未产生任何收益或约束");
    backBtn.focus({ preventScroll: true });
  }

  function confirmOffer() {
    if (rejected) return;
    if (notifySideTalk("accept")) {
      confirmBtn.disabled = true;
      rejectBtn.disabled = true;
      modifyBtn.disabled = true;
      sheetResult.hidden = false;
      showToast("已提交接受意向 · 等待引擎确认");
      return;
    }
    showToast("接受意向需使用正式卡牌 · 本次意向尚未提交");
  }

  /* 把邀请单里的一段值读成 02 表单的白话（不认识的就留给原值） */
  function rowsToForm(rows) {
    var out = {};
    (Array.isArray(rows) ? rows : []).forEach(function (row) {
      var label = String(row.label == null ? "" : row.label);
      var value = String(row.value == null ? "" : row.value).trim();

      if (label === "态度") {
        if (value === "支持" || row.tone === "support") out.attitude = "support";
        else if (value === "反对" || row.tone === "oppose") out.attitude = "oppose";
      } else if (label === "议题") {
        ISSUE_ORDER.forEach(function (id) {
          if (ISSUE_NAMES[id] === value) out.issue = id;
        });
      } else if (label === "立场") {
        var plain = value.replace(/^「/, "").replace(/」$/, "");
        Object.keys(POSITIONS).forEach(function (id) {
          if (POSITIONS[id] === plain) out.position = id;
        });
        if (!out.position && POSITIONS[plain]) out.position = plain;
      }
    });
    return out;
  }

  /* 「修改」：把对方这一单带进 02「发出邀请」——
     邀请的「期待我方提供」对应表单的我方提供，「对方提供」对应期望对方提供。 */
  function applyEngineTermToDraft(side, term) {
    if (!term || typeof term !== "object") return;
    var row = side === "ask" ? draft.ask : draft.give;
    var kind = String(term.kind || "");
    if (ENGINE_KIND_ORDER.indexOf(kind) >= 0) row.attitude = kind;
    var clause = clauseById(term.clause);
    if (clause) {
      row.issue = clause.id;
      row.position = String(term.option == null ? "" : term.option);
    }
  }

  function prefillDraftFromInvite(data) {
    if (!data) return;

    if (data.actor && PARTY_NAMES[data.actor]) {
      draft.party = data.actor;
    } else {
      var name = String(data.name || "").trim();
      Object.keys(PARTY_NAMES).forEach(function (id) {
        if (PARTY_NAMES[id] === name) draft.party = id;
      });
    }

    if (engineMode && data.terms && typeof data.terms === "object") {
      /* ask = 期待我方提供 → 我方提供；offer = 对方提供 → 期望对方提供 */
      applyEngineTermToDraft("give", data.terms.ask);
      applyEngineTermToDraft("ask", data.terms.offer);
      reconcileEngineDraft();
      renderPartyButtons();
      renderForm();
      flash(positionMine);
      flash(positionTheirs);
      return;
    }

    var give = rowsToForm(data.ask);
    var ask = rowsToForm(data.offer);

    if (ATTITUDES[give.attitude]) draft.give.attitude = give.attitude;
    if (POSITIONS[give.position] &&
        POSITIONS_BY_ATTITUDE[draft.give.attitude].indexOf(give.position) >= 0) {
      draft.give.position = give.position;
    } else {
      draft.give.position = paintSelect(positionMine, positionEntries(draft.give.attitude), draft.give.position);
    }

    if (ATTITUDES[ask.attitude]) draft.ask.attitude = ask.attitude;
    if (POSITIONS[ask.position] &&
        POSITIONS_BY_ATTITUDE[draft.ask.attitude].indexOf(ask.position) >= 0) {
      draft.ask.position = ask.position;
    } else {
      draft.ask.position = paintSelect(positionTheirs, positionEntries(draft.ask.attitude), draft.ask.position);
    }

    /* 议题两侧联动，只能共用一个值 */
    var issue = ISSUE_NAMES[give.issue] ? give.issue : ask.issue;
    if (ISSUE_NAMES[issue]) {
      draft.give.issue = issue;
      draft.ask.issue = issue;
    }

    renderPartyButtons();
    renderForm();
    flash(positionMine);
    flash(positionTheirs);
  }

  function modifyOffer() {
    if (rejected) return;
    engineCounterSlip = engineMode && currentInvite &&
      /^st-/.test(String(currentInvite.id || "")) ? String(currentInvite.id) : "";
    prefillDraftFromInvite(currentInvite);
    setView("send");
    renderQuota();
    showToast(engineCounterSlip ? "已带入邀请内容 · 修改后可提出还价" : "已带入邀请内容 · 修改后可重新发出");
    (issueMine._glide ? issueMine._glide.trigger : issueMine).focus({ preventScroll: true });
  }

  /* 邀请单的两段值：有态度就照设计稿三段（态度 / 议题 / 立场），
     引擎单只有议题与立场（票类多一行方式）时收成两列。 */
  function renderSheetValues(dl, rows) {
    if (!dl || !Array.isArray(rows) || !rows.length) return;

    var list = rows.slice(0, 3);
    var designLook = list.length >= 3 && String(list[0].label || "") === "态度";
    dl.classList.toggle("is-two", list.length < 3);
    dl.classList.toggle("is-terms", !designLook && list.length >= 3);
    dl.innerHTML = list.map(function (row) {
      var label = String(row.label == null ? "" : row.label);
      var value = String(row.value == null ? "" : row.value);
      var tone = String(row.tone || "");
      var cls = "";

      if (tone === "support" || tone === "oppose") {
        cls = ' class="sheet-lean is-' + tone + '"';
      } else if (tone === "quote" || label === "立场") {
        cls = ' class="sheet-quote"';
        if (value && value.charAt(0) !== "「") value = "「" + value + "」";
      }
      return '<div class="sheet-value"><dt>' + escapeHtml(label) + "</dt><dd" + cls + ">" +
        escapeHtml(value) + "</dd></div>";
    }).join("");
  }

  function resetSheetState() {
    rejected = false;
    inviteSheet.classList.remove("is-rejected");
    sheetResult.hidden = true;
    rejectBtn.disabled = false;
    modifyBtn.disabled = false;
    confirmBtn.disabled = false;
  }

  function inviteContentSig(data) {
    return [
      data.id || "", data.sig || "", data.kind || "",
      data.actor || "", data.name || "", data.round || "", data.at || "",
      JSON.stringify(data.offer || []), JSON.stringify(data.ask || []),
      JSON.stringify(data.terms || ""), data.message || ""
    ].join("|");
  }

  /* 引擎模式下没有待回应的交易单 / 引擎没开放：不拿设计稿样例顶替 */
  function showEngineEmptyInvite(text, title) {
    inviteSheet.classList.add("is-empty");
    if (inviteEmpty) {
      inviteEmpty.textContent = text || "暂无待回应的邀请";
      inviteEmpty.hidden = false;
    }
    inviteMessage.hidden = true;
    inviteTitleText.textContent = title || "暂无待回应的邀请";
    inviteMeta.textContent = engineContext
      ? "第 " + (engineContext.round || 1) + " 轮 · 场下接触"
      : "";
  }

  function showInviteNormal() {
    inviteSheet.classList.remove("is-empty");
    if (inviteEmpty) inviteEmpty.hidden = true;
  }

  /* 把一单写进「01 查看邀请」：抬头 → 两段值 → 对方留言 → 拒绝态复位。
     形状与 js/invite-badge.js 的邀请对象一致（offer = 对方提供，ask = 期待我方提供）。 */
  function applyInvite(data) {
    if (!data || typeof data !== "object") return;

    /* 只有身份没有条款（手改 URL、消息还没到）时不当成邀请：
       否则会把设计稿那张韩国样例顶在别的席位名下。 */
    var hasTerms = engineMode && data.terms && data.terms.offer && data.terms.ask;
    var hasOffer = hasTerms || (Array.isArray(data.offer) && data.offer.length > 0);
    var hasAsk = hasTerms || (Array.isArray(data.ask) && data.ask.length > 0);
    if (!hasOffer || !hasAsk) return;

    /* 同一单不重复画：URL 里的 data 与 iframe load 后的 postMessage 是同一份 */
    var contentSig = inviteContentSig(data);
    if (data.id && data.id === appliedInviteId && contentSig === appliedInviteSig) return;
    if (data.id) {
      appliedInviteId = String(data.id);
      appliedInviteSig = contentSig;
    }
    currentInvite = data;
    showInviteNormal();

    var name = String(data.name || PARTY_NAMES[data.actor] || "").trim();
    var actorId = String(data.actor || "").trim() || partyIdFromName(name);
    if (actorId) inviteActorId = actorId;
    if (name) {
      inviteTitleText.textContent = name + (data.kind === "counter" ? "提出还价" : "发出邀请");
      inviteOfferName.textContent = name;
      paintPartyFlag(inviteOfferFlag, inviteActorId);
    }

    var mine = String(data.selfName || "").trim();
    if (mine) selfName = mine;
    inviteAskName.textContent = selfName;
    paintPartyFlag(inviteAskFlag, selfId);
    if (giveName) giveName.textContent = selfName;
    paintPartyFlag(giveFlag, selfId);

    var when = [];
    if (data.round) when.push("第 " + data.round + " 轮");
    if (data.at) when.push(String(data.at));
    var meta = when.join(" ");
    if (data.channel) meta += (meta ? " · " : "") + data.channel;
    if (meta) inviteMeta.textContent = meta;
    /* 右上角那枚「第 N 轮 · 场下接触」跟着这一单走，别停在设计稿的第 2 轮 */
    if (data.round && roundMetaRound) roundMetaRound.textContent = "第 " + data.round + " 轮";

    var offerRows = engineMode && data.terms && data.terms.offer
      ? engineTermRows(data.terms.offer) : data.offer;
    var askRows = engineMode && data.terms && data.terms.ask
      ? engineTermRows(data.terms.ask) : data.ask;
    renderSheetValues(inviteOfferValues, offerRows);
    renderSheetValues(inviteAskValues, askRows);

    var message = String(data.message || "").trim();
    inviteMessage.textContent = message;
    inviteMessage.hidden = !message;

    resetSheetState();

    /* 邀请人是这一页认得的席位时，02 的默认接洽对象也换成他 */
    if (data.actor && PARTY_NAMES[data.actor] && data.actor !== draft.party) {
      draft.party = data.actor;
      renderPartyButtons();
      renderForm();
    }
  }

  /* 从 URL 取这一单：data= 是整单 JSON（牌桌把 URL 也带全，单独打开仍能画），
     没有就退回 party / round / at 这几个身份字段。 */
  function inviteFromLocation() {
    var params;
    try {
      params = new URLSearchParams(window.location.search);
    } catch (error) {
      return null;
    }

    var payload = params.get("data");
    if (payload) {
      try {
        var parsed = JSON.parse(payload);
        if (parsed && typeof parsed === "object") return parsed;
      } catch (error) {
        /* 走下面的身份字段 */
      }
    }

    if (params.get("invite") !== "1" && !params.get("inviteId")) return null;
    return {
      id: params.get("inviteId") || "",
      actor: params.get("party") || "",
      name: params.get("name") || "",
      round: params.get("round") || "",
      at: params.get("at") || "",
      channel: params.get("channel") || ""
    };
  }

  /* ---------------- 02 · 发出邀请 ---------------- */

  function issueEntries() {
    return ISSUE_ORDER.map(function (id) {
      return { value: id, label: ISSUE_NAMES[id], tag: ISSUE_TAGS[id] };
    });
  }

  function attitudeEntries() {
    return ATTITUDE_ORDER.map(function (id) {
      return { value: id, label: ATTITUDES[id], tag: ATTITUDE_TAGS[id] };
    });
  }

  function positionEntries(attitudeId) {
    return POSITIONS_BY_ATTITUDE[attitudeId].map(function (id) {
      return { value: id, label: POSITIONS[id], tag: POSITION_TAGS[id] };
    });
  }

  function paintSelect(select, entries, current) {
    var html = "";
    var matched = false;

    entries.forEach(function (entry) {
      var value = typeof entry === "string" ? entry : entry.value;
      var label = typeof entry === "string" ? entry : entry.label;
      var tag = typeof entry === "string" ? "" : String(entry.tag || "");
      if (value === current) matched = true;
      html += '<option value="' + escapeHtml(value) + '"' +
        (tag ? ' data-tag="' + escapeHtml(tag) + '"' : "") +
        (value === current ? " selected" : "") + ">" + escapeHtml(label) + "</option>";
    });

    select.innerHTML = html;
    if (!matched && entries.length) select.selectedIndex = 0;
    if (select._glide) select._glide.refresh();
    return select.value;
  }

  function flash(select) {
    if (!select || reducedMotion.matches) return;
    var target = select._glide ? select._glide.root : select;
    target.classList.remove("is-refreshed");
    void target.offsetWidth;
    target.classList.add("is-refreshed");
  }

  /* ---------------- Glide Select ----------------
     React Bits 那枚「选项胶囊 + 高亮滑块」的纯 JS 版：
     原生 select 仍然管值与 change 事件，外面只是换一张脸。
     菜单从触发角弹出，高亮随指针/键盘滑动；默认参数照参考稿：
     md / radius 10 / menuWidth 176 / bottom-left / pop 180ms / glide 220ms /
     rememberPosition / showTags。 */
  function enhanceGlideSelect(select) {
    if (!select || select._glide) return null;

    var box = select.closest(".sel-box");
    var field = select.closest(".sel");
    var fieldLabel = field ? field.querySelector(".sel-label") : null;
    var row = select.closest(".deal-row");
    var ariaLabel = [
      row ? row.getAttribute("aria-label") : "",
      fieldLabel ? fieldLabel.textContent.trim() : ""
    ].filter(Boolean).join(" ");

    var config = {
      showTags: true,
      accentColor: "#c3a671",
      surfaceColor: "#15100b",
      highlightColor: "#3a2d1d",
      textColor: "#ded1ba",
      size: "md",
      radius: 10,
      menuWidth: 176,
      placement: "bottom",
      align: "left",
      popDuration: 180,
      glideDuration: 220,
      rememberPosition: true,
      ariaLabel: ariaLabel || "选择"
    };

    var SIZES = {
      sm: { chip: 28, row: 26, font: 12 },
      md: { chip: 32, row: 30, font: 13 },
      lg: { chip: 44, row: 40, font: 14 }
    };
    var S = SIZES[config.size] || SIZES.md;
    var PAD = 4;
    var GAP = 1;
    var STEP = S.row + GAP;
    var MENU_GAP = 6;
    var popOut = Math.round((config.popDuration * 2) / 3);

    var listId = (select.id || "glide") + "-list";
    var root = document.createElement("div");
    root.className = "glide-select";
    root.dataset.size = config.size;
    root.style.setProperty("--gs-accent", config.accentColor);
    root.style.setProperty("--gs-surface", config.surfaceColor);
    root.style.setProperty("--gs-highlight", config.highlightColor);
    root.style.setProperty("--gs-text", config.textColor);
    root.style.setProperty("--gs-radius", config.radius + "px");
    root.style.setProperty("--gs-inner-radius", Math.max(3, config.radius - 4) + "px");
    root.style.setProperty("--gs-chip", S.chip + "px");
    root.style.setProperty("--gs-row", S.row + "px");
    root.style.setProperty("--gs-font", S.font + "px");
    root.style.setProperty("--gs-menu-w", config.menuWidth + "px");
    root.style.setProperty("--gs-pop", config.popDuration + "ms");
    root.style.setProperty("--gs-pop-out", popOut + "ms");
    root.style.setProperty("--gs-glide", config.glideDuration + "ms");
    root.style.setProperty("--gs-origin", "top " + config.align);

    var trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "glide-select__trigger";
    trigger.id = (select.id || "glide") + "-glide";
    trigger.setAttribute("role", "combobox");
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-controls", listId);
    trigger.setAttribute("aria-label", config.ariaLabel);

    var label = document.createElement("span");
    label.className = "glide-select__label";
    trigger.appendChild(label);

    var chevron = document.createElement("span");
    chevron.className = "glide-select__chevron";
    chevron.setAttribute("aria-hidden", "true");
    chevron.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6.5 9.5 12 15l5.5-5.5"></path></svg>';
    trigger.appendChild(chevron);
    root.appendChild(trigger);

    label.addEventListener("animationend", function (event) {
      if (event.animationName === "gs-swap") delete root.dataset.swap;
    });

    var items = [];
    var phase = "closed";
    var active = null;
    var instant = false;
    var closeTimer = 0;
    var menu = null;
    var list = null;
    var pill = null;
    var scrub = null;

    function readOptions() {
      items = Array.prototype.map.call(select.options, function (option) {
        return {
          value: option.value,
          label: option.textContent,
          tag: option.dataset.tag || ""
        };
      });
    }

    function selectedIndex() {
      for (var i = 0; i < items.length; i++) {
        if (items[i].value === select.value) return i;
      }
      return -1;
    }

    function typeaheadIndex(from, ch) {
      var c = String(ch).toLowerCase();
      var n = items.length;
      for (var k = 1; k <= n; k++) {
        var i = (from + k) % n;
        if (String(items[i].label).toLowerCase().indexOf(c) === 0) return i;
      }
      return from;
    }

    function updateActiveDescendant() {
      if (phase === "open" && active !== null) {
        trigger.setAttribute("aria-activedescendant", listId + "-" + active);
      } else {
        trigger.removeAttribute("aria-activedescendant");
      }
    }

    function updatePill() {
      if (!pill) return;
      if (active === null) {
        pill.style.opacity = "0";
        if (list) list.removeAttribute("data-live");
        updateActiveDescendant();
        return;
      }
      if (list) list.setAttribute("data-live", "");
      var jump = instant || pill.style.opacity !== "1";
      pill.style.transitionDuration = jump ? "0ms, 150ms" : "";
      pill.style.transform = "translateY(" + active * STEP + "px)";
      pill.style.opacity = "1";
      instant = false;
      updateActiveDescendant();
    }

    function setActive(index) {
      if (index === active) return;
      active = index;
      updatePill();
    }

    function removeMenu() {
      if (menu && menu.parentNode) menu.parentNode.removeChild(menu);
      menu = null;
      list = null;
      pill = null;
      scrub = null;
    }

    function placeMenu() {
      if (!menu) return;
      var side = config.placement;
      var rect = root.getBoundingClientRect();
      var need = menu.offsetHeight + MENU_GAP;
      if (side === "bottom" && rect.bottom + need > window.innerHeight) side = "top";
      else if (side === "top" && rect.top - need < 0) side = "bottom";

      var scroller = root.closest(".view");
      if (scroller && side === "bottom") {
        var bounds = scroller.getBoundingClientRect();
        if (rect.bottom + need > bounds.bottom) side = "top";
      }

      menu.dataset.side = side;
      menu.dataset.align = config.align;
      root.style.setProperty("--gs-origin", (side === "bottom" ? "top" : "bottom") + " " + config.align);
    }

    function renderMenu() {
      menu = document.createElement("div");
      menu.className = "glide-select__menu";
      menu.dataset.state = "closed";

      list = document.createElement("div");
      list.id = listId;
      list.className = "glide-select__list";
      list.setAttribute("role", "listbox");
      list.setAttribute("aria-label", config.ariaLabel);

      pill = document.createElement("span");
      pill.className = "glide-select__pill";
      pill.setAttribute("aria-hidden", "true");
      list.appendChild(pill);

      var selected = selectedIndex();
      items.forEach(function (item, index) {
        var option = document.createElement("div");
        option.className = "glide-select__option";
        option.id = listId + "-" + index;
        option.setAttribute("role", "option");
        option.setAttribute("aria-selected", index === selected ? "true" : "false");
        option.dataset.index = String(index);

        var name = document.createElement("span");
        name.className = "glide-select__name";
        name.textContent = item.label;
        option.appendChild(name);

        if (config.showTags && item.tag) {
          var tag = document.createElement("span");
          tag.className = "glide-select__tag";
          tag.textContent = item.tag;
          option.appendChild(tag);
        }

        var check = document.createElement("span");
        check.className = "glide-select__check";
        check.setAttribute("aria-hidden", "true");
        if (index === selected) check.setAttribute("data-on", "");
        check.innerHTML = '<svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"></path></svg>';
        option.appendChild(check);

        list.appendChild(option);
      });

      list.addEventListener("pointerover", onListOver);
      list.addEventListener("pointerleave", onListLeave);
      list.addEventListener("pointerdown", onListDown);
      list.addEventListener("pointermove", onListMove);
      list.addEventListener("pointerup", onListUp);
      list.addEventListener("pointercancel", onListUp);
      list.addEventListener("lostpointercapture", onListUp);

      menu.appendChild(list);
      root.appendChild(menu);
    }

    function rowAt(clientY) {
      if (!list || !scrub) return null;
      var index = Math.floor((clientY - scrub.top - PAD) / STEP);
      return index >= 0 && index < items.length ? index : null;
    }

    function onListOver(event) {
      if (event.pointerType === "touch" || scrub) return;
      var option = event.target.closest("[data-index]");
      if (!option || !list || !list.contains(option)) return;
      setActive(Number(option.dataset.index));
    }

    function onListLeave() {
      if (!scrub && !config.rememberPosition) setActive(null);
    }

    function onListDown(event) {
      if (scrub || !list) return;
      try {
        list.setPointerCapture(event.pointerId);
      } catch (error) {
        /* 某些浏览器在鼠标按下时不允许捕获，忽略即可 */
      }
      scrub = { id: event.pointerId, top: list.getBoundingClientRect().top };
      instant = true;
      setActive(rowAt(event.clientY));
      updatePill();
    }

    function onListMove(event) {
      if (!scrub || scrub.id !== event.pointerId) return;
      setActive(rowAt(event.clientY));
    }

    function onListUp(event) {
      if (!scrub || scrub.id !== event.pointerId) return;
      var index = event.type === "pointerup" ? rowAt(event.clientY) : null;
      scrub = null;
      if (index !== null) pick(index, false);
      else if (!config.rememberPosition) setActive(null);
    }

    function pick(index, viaKey) {
      var item = items[index];
      if (!item) {
        close("instant");
        return;
      }
      var changed = item.value !== select.value;
      close("instant");
      if (changed) {
        select.value = item.value;
        refresh();
        select.dispatchEvent(new Event("change", { bubbles: true }));
        if (!viaKey) root.dataset.swap = "";
      }
      trigger.focus({ preventScroll: true });
    }

    function open(viaKey) {
      if (select.disabled) return;
      window.clearTimeout(closeTimer);
      removeMenu();
      readOptions();
      var selected = selectedIndex();
      instant = true;
      active = selected >= 0 ? selected : (viaKey ? 0 : null);

      renderMenu();
      placeMenu();
      phase = "open";
      trigger.setAttribute("aria-expanded", "true");
      updateActiveDescendant();

      menu.dataset.state = "closed";
      void menu.offsetHeight;
      menu.dataset.state = "open";

      if (pill) {
        pill.style.transition = "none";
        pill.style.transform = "translateY(" + (Math.max(0, selected) * STEP) + "px)";
        pill.style.opacity = "0";
        void pill.offsetHeight;
        pill.style.transition = "";
      }
      updatePill();
      document.addEventListener("pointerdown", onDocPointerDown, true);
    }

    function close(mode) {
      active = null;
      window.clearTimeout(closeTimer);
      document.removeEventListener("pointerdown", onDocPointerDown, true);
      trigger.setAttribute("aria-expanded", "false");
      trigger.removeAttribute("aria-activedescendant");
      if (!menu) {
        phase = "closed";
        return;
      }
      if (mode === "instant") {
        removeMenu();
        phase = "closed";
        return;
      }
      menu.style.transitionDuration = "";
      menu.dataset.state = "closed";
      phase = "closing";
      closeTimer = window.setTimeout(function () {
        removeMenu();
        phase = "closed";
      }, popOut + 20);
    }

    function onDocPointerDown(event) {
      if (!root.contains(event.target)) close("pop");
    }

    function onTriggerKey(event) {
      var key = event.key;
      var n = items.length;
      var current = active !== null ? active : Math.max(0, selectedIndex());

      if (phase !== "open") {
        if (key === "Enter" || key === " " || key === "ArrowDown" || key === "ArrowUp") {
          event.preventDefault();
          open(true);
        }
        return;
      }

      function go(index) {
        event.preventDefault();
        instant = true;
        setActive(Math.min(n - 1, Math.max(0, index)));
      }

      if (key === "ArrowDown" || key === "ArrowUp") {
        go(active === null ? current : current + (key === "ArrowDown" ? 1 : -1));
      } else if (key === "Home" || key === "End") {
        go(key === "Home" ? 0 : n - 1);
      } else if (key === "Enter" || key === " ") {
        event.preventDefault();
        pick(current, true);
      } else if (key === "Escape" || key === "Tab") {
        if (key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
        }
        close("instant");
      } else if (key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey) {
        go(typeaheadIndex(current, key));
      }
    }

    function refresh() {
      readOptions();
      var selected = selectedIndex();
      label.textContent = selected >= 0 ? items[selected].label : "请选择";
      if (selected < 0) label.setAttribute("data-empty", "");
      else label.removeAttribute("data-empty");
      trigger.disabled = !!select.disabled;
      if (select.disabled) root.setAttribute("data-disabled", "");
      else root.removeAttribute("data-disabled");
      if (phase !== "closed") close("instant");
    }

    trigger.addEventListener("pointerdown", function (event) {
      if (event.button !== 0 || select.disabled) return;
      trigger.focus({ preventScroll: true });
      if (phase === "open") close("pop");
      else open(false);
    });
    trigger.addEventListener("keydown", onTriggerKey);

    if (fieldLabel) {
      fieldLabel.addEventListener("click", function (event) {
        event.preventDefault();
        trigger.focus({ preventScroll: true });
        if (phase === "open") close("pop");
        else open(false);
      });
    }

    select.hidden = true;
    if (box) {
      var oldCaret = box.querySelector(".sel-caret");
      if (oldCaret) oldCaret.remove();
      box.appendChild(root);
    } else if (select.parentNode) {
      select.parentNode.insertBefore(root, select.nextSibling);
    }

    var api = {
      root: root,
      trigger: trigger,
      refresh: refresh,
      open: open,
      close: close
    };
    select._glide = api;
    refresh();
    return api;
  }

  function renderPartyButtons() {
    Array.prototype.forEach.call(partyChips.querySelectorAll(".target"), function (chip) {
      chip.setAttribute("aria-pressed", chip.dataset.party === draft.party ? "true" : "false");
    });
  }

  /* 没有「递话方式」：立场是「维持现立场 / 拒绝该条」时只算表态 */
  function currentKind() {
    return KIND_POSITIONS.exchange.indexOf(draft.give.position) >= 0 ? "exchange" : "probe";
  }

  function renderForm() {
    if (engineMode) {
      draft.give.attitude = paintSelect(attitudeMine, kindEntries(), draft.give.attitude);
      draft.ask.attitude = paintSelect(attitudeTheirs, kindEntries(), draft.ask.attitude);
      draft.give.issue = paintSelect(issueMine, clauseEntries(), draft.give.issue);
      draft.ask.issue = paintSelect(issueTheirs, clauseEntries(), draft.ask.issue);
      draft.give.position = paintSelect(positionMine,
        optionEntriesForClause(clauseById(draft.give.issue)), draft.give.position);
      draft.ask.position = paintSelect(positionTheirs,
        optionEntriesForClause(clauseById(draft.ask.issue)), draft.ask.position);
      giveName.textContent = selfName;
      askName.textContent = partyNameOf(draft.party);
      paintPartyFlag(giveFlag, selfId);
      paintPartyFlag(askFlag, draft.party);
      return;
    }

    draft.give.attitude = paintSelect(attitudeMine, attitudeEntries(), draft.give.attitude);
    draft.ask.attitude = paintSelect(attitudeTheirs, attitudeEntries(), draft.ask.attitude);

    /* 议题：两侧同一份，任一侧切换都会同步 */
    draft.give.issue = paintSelect(issueMine, issueEntries(), draft.give.issue);
    draft.ask.issue = paintSelect(issueTheirs, issueEntries(), draft.give.issue);

    /* 立场随态度收窄 */
    draft.give.position = paintSelect(positionMine, positionEntries(draft.give.attitude), draft.give.position);
    draft.ask.position = paintSelect(positionTheirs, positionEntries(draft.ask.attitude), draft.ask.position);

    giveName.textContent = selfName;
    askName.textContent = PARTY_NAMES[draft.party];
    paintPartyFlag(giveFlag, selfId);
    paintPartyFlag(askFlag, draft.party);
  }

  function selectParty(id) {
    if (!PARTY_NAMES[id] || id === draft.party) return;

    draft.party = id;
    if (engineMode && engineCounterSlip && currentInvite &&
        String(currentInvite.actor || "") !== String(id)) {
      engineCounterSlip = "";
      renderQuota();
    }
    renderPartyButtons();
    renderForm();
  }

  function selectIssue(next, side) {
    if (engineMode) {
      var row = side === "ask" ? draft.ask : draft.give;
      var clause = clauseById(next);
      if (!clause || !clauseIsOpen(clause)) return;
      row.issue = clause.id;
      var entries = optionEntriesForClause(clause);
      var valid = entries.some(function (entry) { return entry.value === String(row.position); });
      if (!valid) row.position = defaultOptionFor(clause);
      var select = side === "ask" ? positionTheirs : positionMine;
      renderForm();
      flash(select);
      return;
    }

    if (!ISSUE_NAMES[next]) return;

    draft.give.issue = next;
    draft.ask.issue = next;
    renderForm();
    flash(issueTheirs);
  }

  function selectAttitude(side, next) {
    if (engineMode) {
      if (ENGINE_KIND_ORDER.indexOf(next) < 0) return;
      var engineRow = side === "give" ? draft.give : draft.ask;
      engineRow.attitude = next;
      renderForm();
      flash(side === "give" ? attitudeMine : attitudeTheirs);
      return;
    }

    if (!ATTITUDES[next]) return;

    var row = side === "give" ? draft.give : draft.ask;
    var select = side === "give" ? positionMine : positionTheirs;

    row.attitude = next;
    row.position = paintSelect(select, positionEntries(next), row.position);
    flash(select);
  }

  /* ---------------- 引擎草案 ---------------- */

  function initEngineDraft() {
    var orders = Object.keys(PARTY_NAMES);
    if (orders.length && orders.indexOf(draft.party) < 0) draft.party = orders[0];
    var clauses = engineOpenClauses();
    var giveClause = clauses[0] || null;
    var askClause = clauses[1] || clauses[0] || null;
    draft.give = engineDefaultSide("give", giveClause);
    draft.ask = engineDefaultSide("ask", askClause);
  }

  function reconcileEngineDraft() {
    var orders = Object.keys(PARTY_NAMES);
    if (!PARTY_NAMES[draft.party]) draft.party = orders[0] || draft.party;
    ["give", "ask"].forEach(function (side) {
      var row = draft[side];
      if (ENGINE_KIND_ORDER.indexOf(String(row.attitude || "")) < 0) {
        row.attitude = side === "give" ? "propose" : "vote";
      }
      var clauses = engineOpenClauses();
      var clause = clauseById(row.issue);
      if (!clause || !clauseIsOpen(clause)) {
        clause = clauses[side === "ask" && clauses.length > 1 ? 1 : 0] || clauses[0] || null;
        row.issue = clause ? clause.id : "";
      }
      var entries = optionEntriesForClause(clause);
      var valid = entries.some(function (entry) {
        return entry.value === String(row.position == null ? "" : row.position);
      });
      row.position = valid ? String(row.position) : defaultOptionFor(clause);
    });
  }

  function restoreEngineDraft() {
    var saved = null;
    try {
      saved = JSON.parse(window.localStorage.getItem(DRAFT_KEY + ".engine") || "null");
    } catch (error) {
      saved = null;
    }
    if (!saved || !PARTY_NAMES[saved.party]) return false;
    draft.party = saved.party;
    ["give", "ask"].forEach(function (side) {
      var src = saved[side];
      if (!src || typeof src !== "object") return;
      if (ENGINE_KIND_ORDER.indexOf(String(src.attitude || "")) >= 0) {
        draft[side].attitude = src.attitude;
      }
      var clause = clauseById(src.issue);
      if (clause && clauseIsOpen(clause)) {
        draft[side].issue = clause.id;
        var entries = optionEntriesForClause(clause);
        var key = String(src.position == null ? "" : src.position);
        if (entries.some(function (entry) { return entry.value === key; })) {
          draft[side].position = key;
        }
      }
    });
    return true;
  }

  function saveDraft() {
    var payload = JSON.stringify({
      party: draft.party,
      give: draft.give,
      ask: draft.ask
    });
    var stored = true;

    try {
      window.localStorage.setItem(engineMode ? DRAFT_KEY + ".engine" : DRAFT_KEY, payload);
    } catch (error) {
      stored = false;
    }

    if (stored) {
      saveBtn.textContent = "已保存";
      window.clearTimeout(saveTimer);
      saveTimer = window.setTimeout(function () {
        saveBtn.textContent = "保存";
      }, 1600);
    }

    showToast(stored ? "草案已保存 · 未发出不进暗线记录" : "浏览器不允许本地保存 · 草案只在本次会话有效");
  }

  function restoreDraft() {
    var saved = null;

    try {
      saved = JSON.parse(window.localStorage.getItem(DRAFT_KEY) || "null");
    } catch (error) {
      saved = null;
    }
    if (!saved || !PARTY_NAMES[saved.party]) return;

    draft.party = saved.party;

    if (saved.give) {
      if (ATTITUDES[saved.give.attitude]) draft.give.attitude = saved.give.attitude;
      if (ISSUE_NAMES[saved.give.issue]) draft.give.issue = saved.give.issue;
      if (POSITIONS_BY_ATTITUDE[draft.give.attitude].indexOf(saved.give.position) >= 0) {
        draft.give.position = saved.give.position;
      }
    }

    draft.ask.issue = draft.give.issue;
    if (saved.ask) {
      if (ATTITUDES[saved.ask.attitude]) draft.ask.attitude = saved.ask.attitude;
      if (POSITIONS_BY_ATTITUDE[draft.ask.attitude].indexOf(saved.ask.position) >= 0) {
        draft.ask.position = saved.ask.position;
      }
    }
  }

  function renderQuota() {
    if (engineMode) {
      if (!engineContext || engineContext.enabled === false) {
        quotaText.textContent = "—";
        headQuota.classList.add("is-empty");
        sendQuota.textContent = engineContext && engineContext.ended
          ? "谈判已结束 · 仅可回看"
          : "本局未开放该渠道";
        sendBtn.disabled = true;
        sendBtn.textContent = "发出邀请";
        return;
      }
      var left = Math.max(quotaMax - quotaUsed, 0);
      var counting = !!engineCounterSlip;
      quotaText.textContent = left + " / " + quotaMax;
      headQuota.classList.toggle("is-empty", left === 0);
      sendQuota.textContent = counting ? "正在回应对方的还价 · 不占用本轮发起额度"
        : (left === 0 ? "本轮额度已用尽 · 下一轮恢复" : "本轮剩余 " + left + " 次 · 不扣行动点");
      sendBtn.disabled = left === 0 && !counting;
      sendBtn.textContent = counting ? "提出还价" : (left === 0 ? "本轮已递话" : "发出邀请");
      return;
    }

    var left = Math.max(quotaMax - quotaUsed, 0);
    quotaText.textContent = left + " / " + quotaMax;
    headQuota.classList.toggle("is-empty", left === 0);
    sendQuota.textContent = left === 0 ? "本轮额度已用尽 · 下一轮恢复" : "本轮剩余 " + left + " 次 · 不扣行动点";
    sendBtn.disabled = left === 0;
    sendBtn.textContent = left === 0 ? "本轮已递话" : "发出邀请";
  }

  function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function logRowsForKind(kind) {
    var issueName = ISSUE_NAMES[draft.give.issue];
    var give = ATTITUDES[draft.give.attitude] + " · " + issueName + " · " + POSITIONS[draft.give.position];
    var ask = ATTITUDES[draft.ask.attitude] + " · " + issueName + " · " + POSITIONS[draft.ask.position];

    if (kind === "exchange") {
      return [
        ["我方提供", give],
        ["对方提供", ask],
        ["落账", "未结算 · 公开确认后生效"]
      ];
    }
    return [
      ["内容", "对「" + issueName + "」表态：" + ATTITUDES[draft.give.attitude] + " · " + POSITIONS[draft.give.position]],
      ["回话", "只复述公开立场；对方的私牌没有数字，不作推测。"],
      ["落账", "无收益 · 信任不变"]
    ];
  }

  function summaryForKind(kind) {
    var issueName = ISSUE_NAMES[draft.give.issue];

    if (kind === "exchange") {
      return escapeHtml(issueName + " · " + POSITIONS[draft.give.position]) +
        ' <span class="swap">↔</span> ' + escapeHtml(POSITIONS[draft.ask.position]);
    }
    return escapeHtml("就「" + issueName + "」表态（" + ATTITUDES[draft.give.attitude] + " · " +
      POSITIONS[draft.give.position] + "）");
  }

  function statusForKind(kind) {
    return kind === "exchange" ? "accepted" : "logged";
  }

  function stampRound() {
    var now = new Date();
    var hh = String(now.getHours()).padStart(2, "0");
    var mm = String(now.getMinutes()).padStart(2, "0");
    return { round: "第 2 轮", time: hh + ":" + mm };
  }

  function addLogEntry(data) {
    logSeq += 1;
    var detailId = "log-detail-" + logSeq;
    var entry = document.createElement("li");
    entry.className = "log-entry";
    entry.dataset.status = data.status;
    entry.dataset.dir = data.dir;

    var rows = data.rows.map(function (row) {
      return "<p" + (row[0] === "落账" ? ' class="log-ledger"' : "") + "><strong>" +
        escapeHtml(row[0]) + "</strong>" + escapeHtml(row[1]) + "</p>";
    }).join("");

    entry.innerHTML =
      '<button class="log-row" type="button" aria-expanded="false" aria-controls="' + detailId + '">' +
        '<span class="log-when"><b>' + escapeHtml(data.round) + "</b><em>" + escapeHtml(data.time) + "</em></span>" +
        '<span class="log-main">' +
          '<span class="log-name">' +
            '<span class="log-route"><b>' + escapeHtml(data.from) + "</b>" +
              '<svg class="route-arrow" viewBox="0 0 24 24" aria-hidden="true"><use href="#' +
                escapeHtml(data.arrow || "i-arrow") + '"></use></svg>' +
              '<span class="sr-only">' + escapeHtml(data.arrowWord || "发给") + "</span>" +
              "<em>" + escapeHtml(data.to) + "</em></span>" +
          "</span>" +
          '<span class="log-summary">' + data.summary + "</span>" +
        "</span>" +
        '<span class="log-status is-' + data.status + '">' +
          escapeHtml(data.statusText || STATUS_NAMES[data.status] || data.status) + "</span>" +
        '<svg class="log-caret" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-caret"></use></svg>' +
      "</button>" +
      '<div class="log-detail" id="' + detailId + '" hidden>' + rows + "</div>";

    logList.insertBefore(entry, logList.firstChild);
    refreshLogCounts();
    return entry;
  }

  function refreshLogCounts() {
    var entries = Array.prototype.slice.call(logList.querySelectorAll(".log-entry"));
    var totals = { all: entries.length, out: 0, in: 0, other: 0 };
    entries.forEach(function (entry) {
      var key = entry.dataset.dir;
      if (totals[key] !== undefined) totals[key] += 1;
    });

    Array.prototype.forEach.call(logFilters.querySelectorAll(".filter"), function (button) {
      var key = button.dataset.filter;
      var counter = button.querySelector("[data-count]");
      if (counter) counter.textContent = totals[key] || 0;
    });

    logCount.textContent = "共 " + totals.all + " 条 · " +
      (engineMode ? "已与引擎同步" : "均已备案");
  }

  function applyFilter(name) {
    Array.prototype.forEach.call(logFilters.querySelectorAll(".filter"), function (button) {
      button.setAttribute("aria-pressed", button.dataset.filter === name ? "true" : "false");
    });
    Array.prototype.forEach.call(logList.querySelectorAll(".log-entry"), function (entry) {
      entry.hidden = name !== "all" && entry.dataset.dir !== name;
    });
  }

  /* ---------------- 引擎模式：三屏数据 ---------------- */

  function engineStatusInfo(slip) {
    var status = String((slip && slip.status) || "");
    if (status === "accepted") return { cls: "accepted", text: "已接受" };
    if (status === "partially_settled") return { cls: "accepted", text: "部分兑现" };
    if (status === "settled") return { cls: "accepted", text: "已结清" };
    if (status === "rejected") return { cls: "rejected", text: "已拒绝" };
    if (status === "expired") return { cls: "rejected", text: "已谈崩" };
    if (status === "countered") return { cls: "logged", text: "待回应" };
    return { cls: "logged", text: "待回应" };
  }

  function engineSlipDirection(slip, viewer) {
    var proposer = String(slip.proposer || "");
    var counterparty = String(slip.counterparty || "");
    if (proposer === viewer) return "out";
    if (counterparty === viewer) return "in";
    return "";
  }

  function engineSealedEntry(link, round) {
    if (!link || !link.a || !link.b) return;
    var item = document.createElement("li");
    item.className = "log-entry is-sealed";
    item.dataset.status = "logged";
    item.dataset.dir = "other";
    var state = link.state === "closed" ? "已结束" : "接触中";
    item.innerHTML =
      '<div class="log-row">' +
        '<span class="log-when"><b>' + escapeHtml("第 " + round + " 轮") + "</b><em></em></span>" +
        '<span class="log-main">' +
          '<span class="log-name"><span class="log-route"><b>' +
            escapeHtml(partyNameOf(link.a)) + "</b>" +
            '<svg class="route-arrow" viewBox="0 0 24 24" aria-hidden="true">' +
            '<use href="#i-exchange"></use></svg>' +
            '<span class="sr-only">与</span><em>' + escapeHtml(partyNameOf(link.b)) +
          "</em></span></span>" +
        "</span>" +
        '<span class="log-status is-logged">' + escapeHtml(state) + "</span>" +
        '<svg class="log-sealed" viewBox="0 0 24 24" aria-hidden="true" focusable="false" ' +
          'title="内容不公开"><use href="#i-eye-off"></use></svg>' +
        '<span class="sr-only">内容不公开，仅可见双方席位</span>' +
      "</div>";
    logList.insertBefore(item, logList.firstChild);
  }

  function renderEngineHistory() {
    var ctx = engineContext;
    if (!ctx) return;
    logList.innerHTML = "";
    logSeq = 0;

    var viewer = String(ctx.viewer || "");
    var round = Number(ctx.round || 1) || 1;

    /* 不是我方的 Agent↔Agent 接触：只给「谁和谁」的封条。
       优先用全轮次历史（side_talk_history）；旧服务端没有该字段时退回关系图
       links（只含当前轮，至少不把当前轮弄丢）。 */
    var sealedLinks = Array.isArray(ctx.linkHistory) ? ctx.linkHistory : (ctx.links || []);
    sealedLinks.forEach(function (link) {
      if (!link) return;
      if (String(link.a || "") === viewer || String(link.b || "") === viewer) return;
      engineSealedEntry(link, Number(link.round || 0) || round);
    });

    /* 我方参与的交易单：只认引擎投影，内容只给我方看 */
    (ctx.sideTalks || []).forEach(function (slip) {
      if (!slip || typeof slip !== "object" || !slip.id) return;
      var dir = engineSlipDirection(slip, viewer);
      if (!dir) return;
      var info = engineStatusInfo(slip);
      var terms = slip.terms || {};
      var myTerm = dir === "out" ? terms.proposer_owes : terms.counterparty_owes;
      var theirTerm = dir === "out" ? terms.counterparty_owes : terms.proposer_owes;
      var from = dir === "out" ? SELF_LABEL : partyNameOf(slip.proposer);
      var to = dir === "out" ? partyNameOf(slip.counterparty) : SELF_LABEL;
      var summary = escapeHtml(engineTermText(terms.proposer_owes)) +
        ' <span class="swap">↔</span> ' + escapeHtml(engineTermText(terms.counterparty_owes));
      var rounds = Number(slip.global_round_created || round) || round;
      addLogEntry({
        round: "第 " + rounds + " 轮",
        time: "",
        dir: dir,
        from: from,
        to: to,
        status: info.cls,
        statusText: info.text,
        summary: summary,
        rows: [
          ["可见性", "仅参与者与授权团队可见"],
          ["我方提供", engineTermText(myTerm)],
          ["对方提供", engineTermText(theirTerm)],
          ["落账", info.text + (slip.hands ? " · 已走 " + slip.hands + " 手" : "")]
        ]
      });
    });

    refreshLogCounts();
    applyFilter("all");
  }

  function syncEngineQuota(ctx) {
    var viewer = String(ctx.viewer || "");
    var round = Number(ctx.round || 1) || 1;
    var used = 0;
    (ctx.sideTalks || []).forEach(function (slip) {
      if (slip && String(slip.proposer || "") === viewer &&
          Number(slip.global_round_created) === round) used += 1;
    });
    quotaMax = ctx.quota && Number(ctx.quota.max) > 0 ? Number(ctx.quota.max) : 1;
    quotaUsed = used;
  }

  function applyContextInvite(ctx) {
    var invite = ctx && ctx.invite ? ctx.invite : null;
    if (invite) {
      applyInvite(invite);
      if (!inviteSheet.classList.contains("is-empty")) showInviteNormal();
      return;
    }

    /* 没有待回应的单：不拿设计稿样例顶替 */
    if (ctx && ctx.enabled === false) {
      currentInvite = null;
      appliedInviteId = "";
      appliedInviteSig = "";
      engineCounterSlip = "";
      showEngineEmptyInvite(
        ctx.ended ? "谈判已结束 · 可在「暗线历史」回看场下接触记录"
          : "本局未开放非正式渠道 · 仅多边玩家局可用",
        ctx.ended ? "谈判已结束" : "非正式渠道未开放"
      );
      renderQuota();
      return;
    }
    if (ctx && ctx.ended) {
      currentInvite = null;
      appliedInviteId = "";
      appliedInviteSig = "";
      engineCounterSlip = "";
      showEngineEmptyInvite("谈判已结束 · 可在「暗线历史」回看场下接触记录", "谈判已结束");
      renderQuota();
      return;
    }
    if (!currentInvite || /^st-/.test(String(currentInvite.id || ""))) {
      currentInvite = null;
      appliedInviteId = "";
      appliedInviteSig = "";
      engineCounterSlip = "";
      showEngineEmptyInvite("暂无待回应的邀请 · 可在「发出邀请」里主动开启场下接触");
      renderQuota();
    }
  }

  function applyEngineContext(ctx) {
    if (!ctx || ctx.engine !== true) return;
    var first = !engineMode;
    var sig = engineContextSignature(ctx);
    var formSig = engineFormSignature(ctx);
    engineMode = true;
    engineContext = ctx;

    if (Array.isArray(ctx.parties) && ctx.parties.length) {
      installEngineParties(ctx.parties, ctx.viewer);
    }
    if (ctx.viewer) selfId = String(ctx.viewer);
    if (ctx.selfName) selfName = String(ctx.selfName);
    installEngineClauses(ctx.clauses || []);
    syncEngineQuota(ctx);

    if (first) {
      if (!restoreEngineDraft()) initEngineDraft();
      appliedInviteId = "";
      appliedInviteSig = "";
      currentInvite = null;
    }
    reconcileEngineDraft();

    if (first || formSig !== engineFormSig) {
      engineFormSig = formSig;
      renderPartyButtons();
      renderForm();
    }
    if (first || sig !== engineSig) {
      engineSig = sig;
      renderEngineHistory();
    }
    renderQuota();

    var inviteSig = engineContextSigOfInvite(ctx.invite);
    if (first || inviteSig !== engineInviteSig) {
      engineInviteSig = inviteSig;
      applyContextInvite(ctx);
    }
    if (ctx.round && roundMetaRound) roundMetaRound.textContent = "第 " + ctx.round + " 轮";

    if (first && ctx.enabled === false && !engineDisabledNotified) {
      engineDisabledNotified = true;
      showToast(ctx.ended ? "谈判已结束 · 可回看暗线记录" : "本局未开放非正式渠道 · 仅多边玩家局可用");
    }
  }

  function engineSendNotice(action, target) {
    var partyName = partyNameOf(target);
    sendResult.hidden = false;
    sendResultBadge.textContent = action === "counter" ? "已还价" : "已递话";
    sendResultText.textContent = action === "counter"
      ? "已向" + partyName + "提出还价 · 已写入引擎暗线账本"
      : "已向" + partyName + "递话 · 已写入引擎暗线账本";
    views.send.scrollTop = 0;
    gotoLog.focus({ preventScroll: true });
  }

  function sendInvite() {
    if (engineMode) {
      if (engineBusy) return;
      if (!engineContext || engineContext.enabled === false) {
        showToast("本局未开放非正式渠道");
        return;
      }
      var engineAction = engineCounterSlip ? "counter" : "propose";
      var engineTarget = draft.party;
      if (engineAction === "counter" && currentInvite && currentInvite.actor) {
        engineTarget = String(currentInvite.actor);
      }
      if (engineAction === "propose" && quotaUsed >= quotaMax) {
        showToast("本轮额度已用尽 · 下一轮恢复");
        return;
      }
      var mine = engineTermFromDraft("give");
      var theirs = engineTermFromDraft("ask");
      if (!mine || !theirs) {
        showToast("请选择有效的条款与选项（已冻结的条款不能再谈）");
        return;
      }
      if (engineAction === "propose" && engineTarget === String(engineContext.viewer || "")) {
        showToast("请选择另一个代表团");
        return;
      }
      engineBusy = true;
      enginePendingAction = engineAction;
      enginePendingTarget = engineTarget;
      sendBtn.disabled = true;
      sendBtn.textContent = engineAction === "counter" ? "正在还价…" : "正在递话…";
      showToast(engineAction === "counter" ? "正在提交还价…" : "正在提交邀请…");
      window.clearTimeout(enginePendingTimer);
      enginePendingTimer = window.setTimeout(function () {
        if (!engineBusy) return;
        engineBusy = false;
        enginePendingAction = "";
        renderQuota();
        showToast("引擎没有回应，请稍后重试");
      }, 15000);
      try {
        window.parent.postMessage({
          namespace: "diplomat-side-talk",
          action: engineAction,
          target: engineTarget,
          slip_id: engineCounterSlip || "",
          mine: mine,
          theirs: theirs
        }, "*");
      } catch (error) {
        engineBusy = false;
        window.clearTimeout(enginePendingTimer);
        renderQuota();
        showToast("无法联系牌桌，请关闭后重试");
      }
      return;
    }

    if (quotaUsed >= quotaMax) {
      showToast("本轮额度已用尽 · 下一轮恢复");
      return;
    }

    quotaUsed += 1;
    renderQuota();

    var stamp = stampRound();
    var partyName = PARTY_NAMES[draft.party];
    var kind = currentKind();

    sendResult.hidden = false;
    sendResultBadge.textContent = "已递话";
    if (kind === "probe") {
      sendResultText.textContent = "已向" + partyName + "递话 · 本次内容不进公开日志";
    } else {
      sendResultText.textContent = "已向" + partyName + "递话 · 公开确认后才结算利益与信任";
    }
    views.send.scrollTop = 0;

    addLogEntry({
      round: stamp.round,
      time: stamp.time,
      dir: "out",
      from: SELF_LABEL,
      to: partyName,
      status: statusForKind(kind),
      summary: summaryForKind(kind),
      rows: [["可见性", "仅参与者与授权团队可见"]].concat(logRowsForKind(kind))
    });
    applyFilter("all");
    gotoLog.focus({ preventScroll: true });
  }

  function resetForm() {
    try {
      window.localStorage.removeItem(engineMode ? DRAFT_KEY + ".engine" : DRAFT_KEY);
    } catch (error) {
      /* file:// 下可能禁用存储，忽略 */
    }

    if (engineMode) {
      initEngineDraft();
      reconcileEngineDraft();
    } else {
      draft = cloneDraft(DEFAULT_DRAFT);
    }
    sendResult.hidden = true;
    renderPartyButtons();
    renderForm();
    flash(positionMine);
    flash(positionTheirs);
    showToast(engineMode ? "已恢复引擎默认条款 · 额度与记录不受影响"
      : "已恢复默认草案 · 额度与记录不受影响");
  }

  /* ---------------- 03 · 暗线历史 ---------------- */

  function toggleEntry(row) {
    var entry = row.closest(".log-entry");
    var detail = document.getElementById(row.getAttribute("aria-controls"));
    var open = row.getAttribute("aria-expanded") === "true";

    Array.prototype.forEach.call(logList.querySelectorAll('.log-row[aria-expanded="true"]'), function (other) {
      if (other === row) return;
      other.setAttribute("aria-expanded", "false");
      var otherDetail = document.getElementById(other.getAttribute("aria-controls"));
      if (otherDetail) otherDetail.hidden = true;
      other.closest(".log-entry").classList.remove("is-open");
    });

    row.setAttribute("aria-expanded", open ? "false" : "true");
    if (detail) detail.hidden = open;
    entry.classList.toggle("is-open", !open);
  }

  function copyLog() {
    var lines = [];
    Array.prototype.forEach.call(logList.querySelectorAll(".log-entry"), function (entry) {
      if (entry.hidden) return;
      var whenNode = entry.querySelector(".log-when");
      var nameNode = entry.querySelector(".log-name");
      var summaryNode = entry.querySelector(".log-summary");
      var stateNode = entry.querySelector(".log-status");
      if (!whenNode || !nameNode || !stateNode) return;
      var when = whenNode.textContent.replace(/\s+/g, " ").trim();
      var name = nameNode.textContent.replace(/\s+/g, " ").trim();
      var summary = summaryNode ? summaryNode.textContent.replace(/\s+/g, " ").trim() : "";
      var state = stateNode.textContent.trim();
      lines.push(when + "｜" + name + "｜" + summary + "｜" + state);
    });

    var text = lines.join("\n");

    function fallback() {
      var area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.top = "-1000px";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      var ok = false;
      try {
        ok = document.execCommand("copy");
      } catch (error) {
        ok = false;
      }
      document.body.removeChild(area);
      showToast(ok ? "已复制 " + lines.length + " 条暗线记录" : "浏览器未允许复制 · 可手动选中");
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        showToast("已复制 " + lines.length + " 条暗线记录");
      }, fallback);
    } else {
      fallback();
    }
  }

  /* ---------------- 关闭 / 打开 ---------------- */

  /* 嵌入态（被牌桌的整屏浮层装进来）关闭时喊一声，父页收到就收层，
     正好对上页脚那句「返回公开会场」。独立打开时 window.parent === window，
     这里什么都不做，页面行为一个字节不变。 */
  function notifyParent(action) {
    if (!embedded) return;
    try {
      window.parent.postMessage({ namespace: "diplomat-informal", action: action }, "*");
    } catch (error) {
      /* file:// 下 postMessage 同样成立；真发不出去也不能把页面卡住 */
    }
  }

  /* 引擎暗线：从牌桌打开的服务端邀请单（id=st-*）才把接受/拒绝交回父页，
     由父页 POST /side_talk。设计稿样张（没有引擎单 id）仍按原样只在本页生效。 */
  function engineSlipId() {
    var id = String(appliedInviteId || "");
    return /^st-/.test(id) ? id : "";
  }

  function notifySideTalk(action) {
    var id = engineSlipId();
    if (!embedded || !id) return false;
    try {
      window.parent.postMessage({ namespace: "diplomat-side-talk", action: action, slip_id: id }, "*");
      return true;
    } catch (error) {
      return false;
    }
  }

  window.addEventListener("message", function (event) {
    var data = event.data;
    if (!data || data.namespace !== "diplomat-side-talk-result") return;

    if (engineBusy) {
      engineBusy = false;
      window.clearTimeout(enginePendingTimer);
      var action = String(data.action || enginePendingAction || "");
      if (data.ok) {
        if (action === "propose") quotaUsed = Math.min(quotaMax, quotaUsed + 1);
        engineCounterSlip = "";
        enginePendingAction = "";
        engineSendNotice(action, enginePendingTarget || draft.party);
        renderQuota();
        showToast(data.message || "已提交引擎");
      } else {
        enginePendingAction = "";
        renderQuota();
        showToast(data.detail || data.message || "暗线提交失败");
      }
      return;
    }

    if (data.ok) {
      showToast(data.message || "已提交引擎");
      return;
    }
    rejected = false;
    confirmBtn.disabled = false;
    rejectBtn.disabled = false;
    modifyBtn.disabled = false;
    sheetResult.hidden = true;
    showToast(data.detail || "暗线提交失败");
  });

  /* 牌桌发来的引擎上下文：席位 / 条款与选项 / 本轮暗线 / 额度 / 待回应的单 */
  window.addEventListener("message", function (event) {
    var data = event.data;
    if (!data || data.namespace !== "diplomat-channel-context") return;
    if (!data.context) return;
    applyEngineContext(data.context);
  });

  /* 牌桌换单时会再喊一声（URL 里已带整单，这是给「开着页面时来新单」留的路） */
  window.addEventListener("message", function (event) {
    var data = event.data;
    if (!data || data.namespace !== "diplomat-invitation") return;
    if (embedded && event.source && event.source !== window.parent) return;
    if (data.invite) applyInvite(data.invite);
  });

  function getFocusable() {
    return Array.prototype.filter.call(
      invite.querySelectorAll(
        "button:not([disabled]), [href], select:not([disabled]), input:not([disabled]), " +
        "textarea:not([disabled]), [tabindex]:not([tabindex='-1'])"
      ),
      function (node) {
        return node.offsetWidth > 0 && node.offsetHeight > 0;
      }
    );
  }

  function closeInvite() {
    if (!isOpen) return;
    isOpen = false;
    notifyParent("close");
    hideToast();
    invite.classList.add("is-leaving");
    closedTitle.textContent = "已返回公开会场";
    closedText.textContent = rejected
      ? "已拒绝该非正式意向，未产生任何收益或约束。"
      : "密语渠道已收起，公开记录不受影响。";

    window.clearTimeout(closeTimer);
    closeTimer = window.setTimeout(function () {
      invite.hidden = true;
      invite.classList.remove("is-leaving");
      closedState.hidden = false;
      if (!embedded) reopenBtn.focus({ preventScroll: true });
    }, duration(180));
  }

  function openInvite() {
    window.clearTimeout(closeTimer);
    closedState.hidden = true;
    invite.hidden = false;
    invite.classList.remove("is-leaving");
    invite.style.animation = "none";
    void invite.offsetWidth;
    invite.style.animation = "";
    isOpen = true;
    syncHash(currentView);
    window.requestAnimationFrame(function () {
      invite.focus({ preventScroll: true });
    });
  }

  /* ---------------- 绑定 ---------------- */

  partyChips.addEventListener("click", function (event) {
    var chip = event.target.closest(".target");
    if (chip) selectParty(chip.dataset.party);
  });

  attitudeMine.addEventListener("change", function () {
    selectAttitude("give", attitudeMine.value);
  });

  attitudeTheirs.addEventListener("change", function () {
    selectAttitude("ask", attitudeTheirs.value);
  });

  issueMine.addEventListener("change", function () {
    selectIssue(issueMine.value, "give");
  });

  issueTheirs.addEventListener("change", function () {
    selectIssue(issueTheirs.value, "ask");
  });

  positionMine.addEventListener("change", function () {
    draft.give.position = positionMine.value;
  });

  positionTheirs.addEventListener("change", function () {
    draft.ask.position = positionTheirs.value;
  });

  logFilters.addEventListener("click", function (event) {
    var button = event.target.closest(".filter");
    if (!button) return;
    applyFilter(button.dataset.filter);
  });

  logList.addEventListener("click", function (event) {
    /* Agent 之间的记录只留双方，没有可展开的明细 */
    var row = event.target.closest("button.log-row");
    if (!row) return;
    toggleEntry(row);
  });

  closeBtn.addEventListener("click", closeInvite);
  backBtn.addEventListener("click", closeInvite);
  rejectBtn.addEventListener("click", rejectOffer);
  modifyBtn.addEventListener("click", modifyOffer);
  confirmBtn.addEventListener("click", confirmOffer);
  sendBtn.addEventListener("click", sendInvite);
  saveBtn.addEventListener("click", saveDraft);
  resetBtn.addEventListener("click", resetForm);
  copyBtn.addEventListener("click", copyLog);
  gotoLog.addEventListener("click", function () {
    setView("log");
    tabs[2].focus({ preventScroll: true });
  });
  reopenBtn.addEventListener("click", openInvite);

  document.addEventListener("keydown", function (event) {
    if (!isOpen) return;

    if (event.key === "Escape") {
      event.preventDefault();
      closeInvite();
      return;
    }

    if (event.key !== "Tab") return;

    var focusable = getFocusable();
    if (!focusable.length) return;

    var first = focusable[0];
    var last = focusable[focusable.length - 1];
    var active = document.activeElement;

    if (event.shiftKey) {
      if (active === first || active === invite) {
        event.preventDefault();
        last.focus();
      }
    } else if (active === last) {
      event.preventDefault();
      first.focus();
    }
  });

  /* ---------------- 初始状态 ---------------- */

  Array.prototype.forEach.call(logList.querySelectorAll(".log-entry"), function (entry) {
    var row = entry.querySelector("button.log-row");
    if (!row) return;
    var match = /^log-detail-(\d+)$/.exec(row.getAttribute("aria-controls"));
    if (match) logSeq = Math.max(logSeq, Number(match[1]));
  });

  [
    attitudeMine,
    issueMine,
    positionMine,
    attitudeTheirs,
    issueTheirs,
    positionTheirs
  ].forEach(function (select) {
    var widget = enhanceGlideSelect(select);
    if (widget) glideSelects.push(widget);
  });

  if (!engineBoot) restoreDraft();
  renderPartyButtons();
  renderForm();

  refreshLogCounts();
  applyFilter("all");
  renderQuota();

  /* 从牌桌的邀请横幅 / 外交渠道卡进来时，01 那一屏换成这一单 */
  var incoming = inviteFromLocation();
  if (incoming) applyInvite(incoming);
  if (engineBoot && !incoming) {
    showEngineEmptyInvite("正在同步引擎局面…", "正在同步引擎");
  }

  setView(viewFromLocation());
  window.requestAnimationFrame(function () {
    invite.focus({ preventScroll: true });
  });
})();

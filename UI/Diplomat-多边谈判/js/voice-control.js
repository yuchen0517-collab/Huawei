/* ================================================================
   顶栏 · 朗读（开关 / 语速）+ 对话流原位朗读标记
   ================================================================
   对应组件：css 41-voice-control.css

   为什么是运行时补丁：
     顶栏由 app.js 的模板字符串渲染（`header.topbar` 的 `.brand-zone`），
     每次状态更新都整块重建 #app。这里用 MutationObserver 盯着品牌区，
     把第三枚胶囊补进 topbar-tools.js 建好的 `.brand-tools` 里。
     与 js/index-object.js 补「全场」席位、topbar-tools.js 补两枚入口
     是同一套做法。

   为什么不做成"桌面上的状态条"：
     播报位置只有两种选择——顶栏下面压一条 26px 的状态条，要么盖住三栏
     顶部（教练建议的卡头就没了），要么让三栏在开播瞬间整体下移。
     所以改成就地标记：正在读的那条 .speech 加 .is-reading（金色左轨 +
     「朗读中」+ ⏭），顶栏那枚胶囊自己带一枚 --red 呼吸点。
     零布局代价，而且"读到哪句 / 跳过这句"和正文在同一个地方。

   为什么不存在麦克风权限问题：
     这里只有"读"（speechSynthesis），没有"听"——不需要 getUserMedia，
     也就不受 HTTPS / 安全上下文限制，file:// 直开单文件版照样能响。

   播报规则（这几条比样式重要）：
     · 只读对方发言，不读我方与系统提示；
     · 不回放开场就在屏上的历史（否则一开就会把六条旧话从头念一遍）；
       但**中途关掉再打开**会补念关闭期间新到的对方发言，以及被中断的
       当前/排队条目，不再只能等"下一条新消息"；
     · 优先级：突发事件 > 暗线邀请 > 对方发言；高优先级来了当场截断；
     · 长句按句切分入队（Chrome 单条 utterance 有 ~15 秒静默截断的老毛病），
       顺带天然支持"跳过这句"；
     · 打开手册 / 角色卡（.bm-overlay）时暂停，别在别人的屏上一直念。

   调试：
     ?voice=demo   直接把第一条对方发言标成"正在朗读"（不发声），
                   用来截静态图核对样式；
     window.__voice.on() / off() / toggle() / rate(1.2) / skip() / read(0)
   ================================================================ */
(function () {
  "use strict";

  if (window.__voice) return; /* 重复挂载保护 */

  var PREF_KEY = "diplomat.voice";
  var NS = "diplomat-voice";
  var RATES = [0.8, 1, 1.2, 1.5];

  /* ---------------- 一、偏好 ---------------- */
  function readPref() {
    var out = { on: false, rate: 1 };
    try {
      var raw = JSON.parse(localStorage.getItem(PREF_KEY) || "null");
      if (raw && typeof raw === "object") {
        out.on = !!raw.on;
        if (typeof raw.rate === "number" && RATES.indexOf(raw.rate) > -1) {
          out.rate = raw.rate;
        }
      }
    } catch (error) {
      /* 无痕模式 / 存储被禁：用默认值，不影响用 */
    }
    return out;
  }

  function savePref() {
    try {
      localStorage.setItem(PREF_KEY, JSON.stringify({ on: pref.on, rate: pref.rate }));
    } catch (error) {
      /* 同上 */
    }
  }

  var pref = readPref();

  /* ---------------- 二、引擎 ---------------- */
  var synth = window.speechSynthesis || null;
  var Utter = typeof SpeechSynthesisUtterance === "function" ? SpeechSynthesisUtterance : null;
  var PACK_BASE = String(window.__DIPLOMAT_VOICE_BASE || ((location.protocol === "https:" ? "https:" : "http:") + "//" + (location.hostname || "127.0.0.1") + ":8770")).replace(/\/+$/, "");
  var packOnline = false;
  var packProbing = false;
  var packAudio = null;
  var packUrl = null;
  var voice = null;
  var support = "unknown"; /* unknown / ok / no */

  var queue = [];
  var current = null;
  var gen = 0;
  var seq = 0;
  var state = "off";
  var seen = {}; /* sig -> 1：已经排过队（或关着时已经路过）的条目 */
  var missed = []; /* 关掉期间错过 / 被中断的事件与邀请（对话流补念靠重扫 DOM） */

  function browserOk() {
    return !!(synth && Utter && typeof synth.speak === "function" && typeof synth.cancel === "function");
  }

  function canSpeak() {
    return browserOk() || packOnline;
  }

  function textOf(node) {
    return node ? String(node.textContent || "").replace(/\s+/g, " ").trim() : "";
  }

  /* 气泡正文：克隆一份摘掉 ⏭ 再取字，避免"跳过"两个字被念进去 */
  function bubbleText(p) {
    if (!p) return "";
    var clone = p.cloneNode(true);
    var skip = clone.querySelector(".reading-skip");
    if (skip) skip.parentNode.removeChild(skip);
    return textOf(clone);
  }

  function pickVoice() {
    if (!synth) return null;
    var list;
    try {
      list = synth.getVoices() || [];
    } catch (error) {
      return null;
    }
    var zh = [];
    for (var i = 0; i < list.length; i += 1) {
      if (/^zh/i.test(list[i].lang || "")) zh.push(list[i]);
    }
    if (!zh.length) return null;
    var cn = [];
    for (var j = 0; j < zh.length; j += 1) {
      if (/zh[-_]?CN/i.test(zh[j].lang || "")) cn.push(zh[j]);
    }
    var pool = cn.length ? cn : zh;
    var local = [];
    for (var k = 0; k < pool.length; k += 1) {
      if (pool[k].localService) local.push(pool[k]);
    }
    return local[0] || pool[0];
  }

  function checkSupport() {
    if (!browserOk()) {
      support = "no";
    } else {
      voice = pickVoice();
      /* 没有中文音色也允许试播：lang=zh-CN 交给浏览器挑默认音色。
         旧版在这里取不到中文音色就永久锁成「不可用」，某些机器上音色
         列表晚到 / 浏览器只给默认音色时，开关会静默失效。 */
      support = "ok";
    }
    paint();
  }

  /* 音色是异步加载的：先渲染，voiceschanged 或 1.5 秒后再取一次。 */
  if (browserOk()) {
    checkSupport();
    if (typeof synth.onvoiceschanged !== "undefined") {
      synth.onvoiceschanged = checkSupport;
    }
    window.setTimeout(function () {
      voice = pickVoice();
      checkSupport();
    }, 1500);
  } else {
    support = "no";
  }

  /* feat/tts-broadcast 的独立语音包（voice/server.py，默认 8770）兜底：
     浏览器没有 speechSynthesis / 没有中文音色时改走它（Windows SAPI，离线）。
     服务没起或 /health 不通就静默保持浏览器通道，不影响谈判。 */
  function stopPackAudio() {
    if (packAudio) {
      packAudio.onended = null;
      packAudio.onerror = null;
      try { packAudio.pause(); } catch (error) { /* 已结束 */ }
      packAudio = null;
    }
    if (packUrl) {
      try { URL.revokeObjectURL(packUrl); } catch (error) { /* 忽略 */ }
      packUrl = null;
    }
  }

  function probePack(force, onDone) {
    if (packProbing) return;
    if (!force && packOnline) return;
    if (typeof fetch !== "function") return;
    packProbing = true;
    var settle = function (ok) {
      packProbing = false;
      packOnline = !!ok;
      paint();
      if (typeof onDone === "function") onDone(packOnline);
    };
    fetch(PACK_BASE + "/health", { cache: "no-store" })
      .then(function (response) { return response.ok ? response.json() : null; })
      .then(function (info) { settle(!!(info && info.ok)); })
      .catch(function () { settle(false); });
  }

  function speakPack(text, myGen, next) {
    if (typeof fetch !== "function" || typeof Audio !== "function") {
      next();
      return;
    }
    fetch(PACK_BASE + "/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: text, party: "cn", rate: pref.rate })
    })
      .then(function (response) {
        if (!response.ok) throw new Error("tts " + response.status);
        return response.blob();
      })
      .then(function (blob) {
        if (myGen !== gen || !pref.on) return;
        stopPackAudio();
        var url = URL.createObjectURL(blob);
        packUrl = url;
        var audio = new Audio(url);
        packAudio = audio;
        var advanced = false;
        var advance = function () {
          if (advanced) return;
          advanced = true;
          if (packAudio === audio) packAudio = null;
          if (packUrl === url) {
            try { URL.revokeObjectURL(url); } catch (error) { /* 忽略 */ }
            packUrl = null;
          }
          if (myGen === gen && pref.on) next();
        };
        audio.onended = advance;
        audio.onerror = advance;
        var started = audio.play();
        if (started && started.catch) started.catch(advance);
      })
      .catch(function () {
        if (myGen === gen && pref.on) next();
      });
  }

  /* 按句切：中文句末标点 + 90 字兜底 */
  function splitSentences(text) {
    var src = String(text || "").replace(/\s+/g, " ").trim();
    var out = [];
    var buf = "";
    for (var i = 0; i < src.length; i += 1) {
      var ch = src.charAt(i);
      buf += ch;
      if ("。！？；!?;…".indexOf(ch) > -1) {
        out.push(buf);
        buf = "";
      } else if (buf.length >= 90) {
        out.push(buf);
        buf = "";
      }
    }
    if (buf.trim()) out.push(buf);
    var clean = [];
    for (var j = 0; j < out.length; j += 1) {
      var s = out[j].trim();
      if (s) clean.push(s);
    }
    return clean;
  }

  function speak(item) {
    current = item;
    mark(item);
    setState("speaking");

    var chunks = splitSentences(item.text);
    if (!chunks.length) {
      finish();
      return;
    }
    var myGen = gen;
    var i = 0;

    function browserChunk(chunk, next) {
      var u = new Utter(chunk);
      if (voice) {
        u.voice = voice;
        u.lang = voice.lang || "zh-CN";
      } else {
        u.lang = "zh-CN";
      }
      u.rate = pref.rate; /* 每句现取：改倍速对下一句生效 */
      u.pitch = 1;
      u.onend = function () {
        if (myGen === gen) next();
      };
      u.onerror = function (event) {
        if (myGen !== gen) return; /* 自己 cancel 掉的，不当作失败 */
        if (event && /interrupt|cancel/i.test(String(event.error || ""))) return;
        finish();
      };
      try {
        synth.speak(u);
      } catch (error) {
        finish();
      }
    }

    function step() {
      if (myGen !== gen || !pref.on) return;
      if (i >= chunks.length) {
        finish();
        return;
      }
      var chunk = chunks[i];
      i += 1;
      /* 浏览器有中文音色就优先用它（自然度最好）；没有音色但本地语音包
         在线，走 8770 的 SAPI；两者都没有时才退回浏览器默认音色硬读。 */
      if (browserOk() && (voice || !packOnline)) {
        browserChunk(chunk, step);
        return;
      }
      if (packOnline) {
        speakPack(chunk, myGen, step);
        return;
      }
      if (browserOk()) {
        browserChunk(chunk, step);
        return;
      }
      finish();
    }

    step();
  }

  function pump() {
    if (!pref.on) {
      setState("off");
      return;
    }
    if (current || !queue.length) {
      if (!current) setState("on");
      return;
    }
    speak(queue.shift());
  }

  function finish() {
    stopPackAudio();
    current = null;
    unmark();
    setState(queue.length ? "speaking" : "on");
    pump();
  }

  function stopCurrent() {
    gen += 1; /* 让所有在途回调作废 */
    current = null;
    unmark();
    stopPackAudio();
    if (synth) {
      try {
        synth.cancel();
      } catch (error) {
        /* 个别浏览器 cancel 时抛，忽略即可 */
      }
    }
  }

  function enqueue(text, prio, el, sig) {
    if (!pref.on || !text) return;
    var item = { id: (seq += 1), prio: prio || 1, text: text, el: el || null, sig: sig || "" };
    /* 比当前这条更"急"的，当场截断，不排到 40 秒后 */
    if (current && item.prio > current.prio) stopCurrent();
    var at = queue.length;
    for (var i = 0; i < queue.length; i += 1) {
      if (queue[i].prio < item.prio) {
        at = i;
        break;
      }
    }
    queue.splice(at, 0, item);
    pump();
  }

  /* 事件卡 / 邀请条关掉后 DOM 可能已经不在了，先把文本记下来，开的时候补念。 */
  function rememberMissed(text, prio) {
    if (!text) return;
    missed.push({ text: text, prio: prio || 1 });
  }

  /* 关掉时还没念完的当前/排队条目：对话流条目删掉 seen 让重扫捡回来，
     没有常驻 DOM 的（事件卡、邀请、feed）存文本，开的时候再排。 */
  function requeuePending() {
    var items = [];
    if (current) items.push(current);
    for (var i = 0; i < queue.length; i += 1) items.push(queue[i]);
    for (var j = 0; j < items.length; j += 1) {
      var item = items[j];
      if (!item || !item.text) continue;
      if (item.sig && item.el && item.el.isConnected) {
        delete seen[item.sig];
      } else {
        rememberMissed(item.text, item.prio);
      }
    }
  }

  function disable() {
    requeuePending();
    pref.on = false;
    savePref();
    gen += 1;
    queue.length = 0;
    current = null;
    unmark();
    stopPackAudio();
    if (synth) {
      try {
        synth.cancel();
      } catch (error) {
        /* 同上 */
      }
    }
    setState("off");
    postIframe();
  }

  /* ---------------- 三、气泡原位标记 ---------------- */
  var marked = null;

  function mark(item) {
    unmark();
    var el = item && item.el;
    /* 重渲染把节点换掉了：按签名找回同一条 */
    if ((!el || !el.isConnected) && item && item.sig) {
      el = findBySig(item.sig);
      if (item) item.el = el;
    }
    if (!el || !el.isConnected) return;

    var meta = el.querySelector(".speech-meta");
    if (meta && !meta.querySelector(".reading-tag")) {
      var tag = document.createElement("em");
      tag.className = "reading-tag";
      tag.textContent = "朗读中";
      meta.appendChild(tag);
    }
    if (meta && !meta.querySelector(".reading-skip")) {
      var skip = document.createElement("button");
      skip.type = "button";
      skip.className = "reading-skip";
      skip.title = "跳过这句";
      skip.setAttribute("aria-label", "跳过这句");
      skip.innerHTML =
        '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
        '<path d="M5 5l7 7-7 7M13 5l7 7-7 7"/></svg>';
      meta.appendChild(skip);
    }
    el.classList.add("is-reading");
    marked = el;
  }

  function unmark() {
    if (!marked) return;
    marked.classList.remove("is-reading");
    var meta = marked.querySelector(".speech-meta");
    if (meta) {
      var tag = meta.querySelector(".reading-tag");
      var skip = meta.querySelector(".reading-skip");
      if (tag) meta.removeChild(tag);
      if (skip) meta.removeChild(skip);
    }
    marked = null;
  }

  function findBySig(sig) {
    var root = document.getElementById("dialogueScroll");
    if (!root) return null;
    var arts = root.querySelectorAll(".speech");
    for (var i = 0; i < arts.length; i += 1) {
      if (sigOf(arts[i]) === sig) return arts[i];
    }
    return null;
  }

  /* ---------------- 四、采集 ---------------- */
  function sigOf(article) {
    if (!article) return "";
    var name = textOf(article.querySelector(".speech-meta strong"));
    var round = textOf(article.querySelector(".speech-round"));
    return name + "|" + round + "|" + bubbleText(article.querySelector(".speech-body > p")).slice(0, 48);
  }

  function speechText(article) {
    var name = textOf(article.querySelector(".speech-meta strong"));
    var quote = article.querySelector(".speech-quote strong");
    var body = bubbleText(article.querySelector(".speech-body > p"));
    var out = name ? name + "：" : "";
    if (quote) out += "报价，" + textOf(quote) + "。";
    return out + body;
  }

  /* "历史"的判定用下标而不是时间：对话流只追加不回退，第 baseline 条之前
     的一律算开场就在那儿的老话。baseline 只在页面首次扫描时定一次；
     关着期间新到、但还没念过的条目不会被 seen 登记，重新打开时按顺序补念。
     刷新页面会重新取 baseline，所以"刷新后不回放整屏历史"仍然成立。 */
  var baseline = -1;

  function reconcileSpeech() {
    var root = document.getElementById("dialogueScroll");
    if (!root) return;
    var arts = root.querySelectorAll(".speech:not(.self-speech):not(.system-speech)");
    if (baseline < 0) baseline = arts.length;
    for (var i = 0; i < arts.length; i += 1) {
      var a = arts[i];
      if (a.classList.contains("is-reading")) continue;
      var sig = sigOf(a);
      if (!sig || seen[sig]) continue;
      if (i < baseline) {
        seen[sig] = 1; /* 开场就在屏上的老话：只登记，不出声 */
        continue;
      }
      if (!pref.on) continue; /* 关着：先不登记，下次打开补念 */
      seen[sig] = 1;
      var item = { id: (seq += 1), prio: 1, text: speechText(a), el: a, sig: sig };
      var at = queue.length;
      for (var j = 0; j < queue.length; j += 1) {
        if (queue[j].prio < 1) {
          at = j;
          break;
        }
      }
      queue.splice(at, 0, item);
      pump();
    }
  }

  function reconcileEvent() {
    var card = document.querySelector(".ec-overlay");
    if (!card) return;
    var title = textOf(card.querySelector(".ec-title"));
    if (!title) return;
    var sig = "ev|" + title;
    if (seen[sig]) return;
    seen[sig] = 1;
    var text = title + "。";
    var body = textOf(card.querySelector(".ec-text"));
    var flavor = textOf(card.querySelector(".ec-flavor"));
    if (body) text += body + "。";
    if (flavor) text += flavor;
    if (!pref.on) {
      rememberMissed(text, 3);
      return;
    }
    enqueue(text, 3, null);
  }

  function reconcileInvite() {
    var items = document.querySelectorAll(".ib-item");
    for (var i = 0; i < items.length; i += 1) {
      var id = items[i].getAttribute("data-invite-id") || ("ib-" + i);
      var sig = "iv|" + id;
      if (seen[sig]) continue;
      var title = textOf(items[i].querySelector(".ib-title"));
      if (!title) continue;
      seen[sig] = 1;
      var line = title + "，场下接触，可在外交渠道打开。";
      if (!pref.on) {
        rememberMissed(line, 2);
        continue;
      }
      enqueue(line, 2, null);
    }
  }

  /* 手册 / 角色卡是整屏 iframe：开的时候别在背后念 */
  var suspended = false;

  function suspendCheck() {
    var open = !!document.querySelector(".bm-overlay.open");
    if (open === suspended) return;
    suspended = open;
    if (!open) return;
    if (current || queue.length) {
      stopCurrent();
      queue.length = 0;
      setState(pref.on ? "on" : "off");
    }
  }

  /* 暗线那扇门是 iframe（非正式沟通.html）：父页只负责把开关状态递进去 */
  function postIframe() {
    var frame = document.querySelector(".ic-frame");
    if (!frame || !frame.contentWindow) return;
    try {
      frame.contentWindow.postMessage(
        { namespace: NS, type: "state", on: !!pref.on, rate: pref.rate },
        "*"
      );
    } catch (error) {
      /* file:// 下 iframe 拿不到 window：站着不动也安全 */
    }
  }

  /* ---------------- 五、顶栏胶囊 ---------------- */
  var pill = null;
  var menuEl = null;

  function rateLabel(rate) {
    var v = rate === undefined ? pref.rate : rate;
    return (Math.round(v * 10) / 10).toFixed(1) + "×";
  }

  /* 面板挂 body：顶栏 z-index 20、两侧栏 30，留在胶囊里永远压不过策略卡区 */
  function buildMenu() {
    if (menuEl && menuEl.isConnected) return menuEl;
    var el = document.createElement("div");
    el.className = "voice-rate-menu";
    el.setAttribute("role", "menu");
    el.setAttribute("aria-label", "语速");
    el.hidden = true;
    /* 选项用委托：面板是单例，重画 innerHTML 不会掉监听 */
    el.addEventListener("click", function (event) {
      var btn = event.target.closest ? event.target.closest(".vrm-opt") : null;
      if (!btn) return;
      event.preventDefault();
      event.stopPropagation();
      setRate(parseFloat(btn.getAttribute("data-rate")));
      setMenu(false);
    });
    document.body.appendChild(el);
    menuEl = el;
    return el;
  }

  function paintMenu() {
    var el = buildMenu();
    var opts = "";
    for (var i = 0; i < RATES.length; i += 1) {
      var r = RATES[i];
      opts +=
        '<button class="vrm-opt" type="button" role="menuitemradio" data-rate="' + r +
        '" aria-checked="' + (r === pref.rate ? "true" : "false") + '">' +
        rateLabel(r) + "</button>";
    }
    el.innerHTML =
      '<p class="vrm-title">语速 · 当前 <b>' + rateLabel() + "</b></p>" +
      '<div class="vrm-opts">' + opts + "</div>" +
      '<p class="vrm-hint">对下一句生效，不打断当前这句</p>';
  }

  function buildPill() {
    var wrap = document.createElement("div");
    wrap.className = "voice-toggle-wrap";
    wrap.setAttribute("data-state", "off");
    wrap.setAttribute("data-rate", String(pref.rate));
    wrap.innerHTML =
      '<button class="voice-toggle" type="button" role="switch" aria-checked="false"' +
      ' aria-label="朗读 · 开关">' +
      '<span class="voice-toggle__glyph" aria-hidden="true">' +
      '<svg viewBox="0 0 24 24" focusable="false">' +
      '<path d="M11 5 6.5 9H3.5v6h3L11 19V5Z"/>' +
      '<path class="vt-slash" d="M3.4 3.4 20.6 20.6"/>' +
      "</svg>" +
      '<span class="voice-toggle__bars"><i></i><i></i><i></i></span>' +
      "</span>" +
      '<span class="voice-toggle__label">朗读</span>' +
      '<span class="voice-toggle__live" aria-hidden="true"></span>' +
      "</button>" +
      '<span class="voice-toggle__div" aria-hidden="true"></span>' +
      '<button class="voice-rate" type="button" aria-haspopup="true" aria-expanded="false">' +
      '<span class="voice-rate__value">' + rateLabel() + "</span>" +
      '<svg class="voice-rate__caret" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
      '<path d="M6 9.5l6 6 6-6"/></svg>' +
      "</button>";
    return wrap;
  }

  function bindPill(wrap) {
    var toggle = wrap.querySelector(".voice-toggle");
    var rateBtn = wrap.querySelector(".voice-rate");

    toggle.addEventListener("click", function (event) {
      event.preventDefault();
      event.stopPropagation();
      if (!canSpeak()) {
        /* 语音服务可能是后起的：点一下再探一次，连上就直接开 */
        probePack(true, function (online) { if (online) enable(); });
        return;
      }
      if (pref.on) disable();
      else enable();
    });

    rateBtn.addEventListener("click", function (event) {
      event.preventDefault();
      event.stopPropagation();
      if (!canSpeak()) return;
      var open = !menuEl || menuEl.hidden;
      setMenu(open, rateBtn);
    });
  }

  function closeMenu() {
    if (menuEl) menuEl.hidden = true;
    if (pill && pill.isConnected) {
      var btn = pill.querySelector(".voice-rate");
      if (btn) btn.setAttribute("aria-expanded", "false");
    }
  }

  function setMenu(open, rateBtn) {
    if (!open) {
      closeMenu();
      return;
    }
    var btn = rateBtn || (pill && pill.querySelector(".voice-rate"));
    if (!btn) return;
    paintMenu();
    menuEl.hidden = false;
    btn.setAttribute("aria-expanded", "true");

    /* 定位：右缘对齐倍速按钮，贴不下的地方往回收 */
    var r = btn.getBoundingClientRect();
    var w = menuEl.offsetWidth;
    var h = menuEl.offsetHeight;
    var left = r.right - w + 6;
    if (left < 8) left = 8;
    if (left + w > window.innerWidth - 8) left = window.innerWidth - w - 8;
    var top = r.bottom + 10;
    if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 10);

    menuEl.style.left = Math.round(left) + "px";
    menuEl.style.top = Math.round(top) + "px";
    var tail = left + w - (r.left + r.width / 2);
    menuEl.style.setProperty("--vrm-tail", Math.round(Math.max(12, Math.min(w - 20, tail))) + "px");
  }

  function setRate(rate) {
    if (RATES.indexOf(rate) < 0) return;
    pref.rate = rate;
    savePref();
    if (pill) {
      pill.setAttribute("data-rate", String(rate));
      var value = pill.querySelector(".voice-rate__value");
      if (value) value.textContent = rateLabel();
    }
    if (menuEl && !menuEl.hidden) paintMenu();
    postIframe();
  }

  function ensurePill() {
    var zone = document.querySelector(".topbar .brand-zone");
    if (!zone) return;
    var tools = zone.querySelector(".brand-tools");
    /* 等 topbar-tools.js 那一组先落地：两枚入口归它管，这里只往里加第三枚。
       它没来之前什么都不做——它的 observer 会再触发一次 tick。 */
    if (!tools) return;
    if (tools.querySelector(".voice-toggle-wrap")) {
      if (!pill || !pill.isConnected) {
        pill = tools.querySelector(".voice-toggle-wrap");
        paint();
      }
      return;
    }
    /* 胶囊被重渲染换掉了：面板锚在旧按钮上，先收起 */
    closeMenu();
    pill = buildPill();
    tools.appendChild(pill);
    bindPill(pill);
    paint();
  }

  function paint() {
    if (!pill || !pill.isConnected) return;
    var s;
    if (!canSpeak()) s = "unsupported";
    else if (state === "speaking") s = "speaking";
    else s = pref.on ? "on" : "off";
    pill.setAttribute("data-state", s);

    var on = s === "on" || s === "speaking";
    var toggle = pill.querySelector(".voice-toggle");
    var rateBtn = pill.querySelector(".voice-rate");
    if (toggle) {
      toggle.setAttribute("aria-checked", on ? "true" : "false");
      if (!canSpeak()) {
        toggle.title = "朗读不可用：浏览器没有语音引擎，本地语音服务（127.0.0.1:8770）也未启动";
      } else if (!browserOk() || (!voice && packOnline)) {
        toggle.title = "朗读 · " + (on ? "开" : "关") + "（本地语音服务）";
      } else {
        toggle.title = "朗读 · " + (on ? "开" : "关");
      }
    }
    if (rateBtn) rateBtn.title = "语速 · 当前 " + rateLabel();
  }

  function setState(next) {
    state = next === "speaking" ? "speaking" : (pref.on ? "on" : "off");
    paint();
  }

  /* ---------------- 六、开关 ---------------- */
  function enable() {
    if (!canSpeak()) return;
    pref.on = true;
    savePref();
    setState("on");
    postIframe();
    /* 先补关闭期间错过 / 被中断的事件、邀请，再重扫对话流里未念过的发言。 */
    var pending = missed;
    missed = [];
    for (var i = 0; i < pending.length; i += 1) {
      enqueue(pending[i].text, pending[i].prio, null);
    }
    reconcileSpeech();
    pump();
  }

  function toggle() {
    if (pref.on) disable();
    else enable();
  }

  /* ---------------- 七、观察 ---------------- */
  var queued = false;

  function schedule() {
    if (queued) return;
    queued = true;
    (window.requestAnimationFrame || function (fn) { window.setTimeout(fn, 16); })(function () {
      queued = false;
      tick();
    });
  }

  function tick() {
    ensurePill();
    suspendCheck();
    reconcileSpeech();
    reconcileEvent();
    reconcileInvite();
    postIframe();
  }

  var observer = new MutationObserver(schedule);

  function boot() {
    ensurePill();
    probePack();
    if (document.body) {
      observer.observe(document.body, { childList: true, subtree: true });
    }
    tick();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }

  /* 菜单的关闭手势：点外面、按 Esc、滚一下。绑定在 document 上，只绑一次 */
  document.addEventListener("click", function (event) {
    var target = event.target;
    if (target && target.closest && target.closest(".reading-skip")) {
      /* ⏭ 只掐掉这一条，不改开关：下一句继续念 */
      stopCurrent();
      pump();
      return;
    }
    if (!menuEl || menuEl.hidden) return;
    if (menuEl.contains(target)) return;
    if (pill && pill.contains(target)) return;
    closeMenu();
  });

  /* 面板是 fixed 定位：视口一动就重新量过，干脆收起 */
  window.addEventListener("scroll", closeMenu, true);
  window.addEventListener("resize", closeMenu);

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" || event.key === "Esc") {
      if (menuEl && !menuEl.hidden) {
        closeMenu();
        event.stopPropagation();
        return;
      }
    }
    if (event.key !== "v" && event.key !== "V") return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    var t = event.target;
    if (t && t.closest && t.closest("input,textarea,select,[contenteditable]")) return;
    toggle();
    if (event.preventDefault) event.preventDefault();
  });

  window.addEventListener("beforeunload", function () {
    if (synth) {
      try {
        synth.cancel();
      } catch (error) {
        /* 关页面时无所谓 */
      }
    }
  });

  /* ---------------- 八、对外 API / 演示 ---------------- */
  window.__voice = {
    on: enable,
    off: disable,
    toggle: toggle,
    skip: function () {
      stopCurrent();
      pump();
    },
    rate: function (value) {
      if (value === undefined) return pref.rate;
      setRate(parseFloat(value));
      return pref.rate;
    },
    state: function () {
      return {
        on: pref.on,
        rate: pref.rate,
        state: state,
        support: support,
        voice: voice && voice.name,
        packOnline: packOnline
      };
    },
    /* 读第 n 条对方发言，用来核对标记位置 */
    read: function (index) {
      var root = document.getElementById("dialogueScroll");
      if (!root) return false;
      var arts = root.querySelectorAll(".speech:not(.self-speech):not(.system-speech)");
      var a = arts[index || 0];
      if (!a) return false;
      pref.on = true;
      savePref();
      var sig = sigOf(a);
      if (sig) seen[sig] = 1;
      enqueue(speechText(a), 1, a, sig);
      return true;
    },
    feed: function (text, prio) {
      if (!pref.on) {
        pref.on = true;
        savePref();
      }
      enqueue(String(text || ""), prio || 1, null);
    }
  };

  /* ?voice=demo：不发声，只把第一条对方发言标成"正在朗读"，方便截静态图 */
  var params = new URLSearchParams(location.search);
  if (params.get("voice") === "demo") {
    window.setTimeout(function () {
      var root = document.getElementById("dialogueScroll");
      if (!root) return;
      var arts = root.querySelectorAll(".speech:not(.self-speech):not(.system-speech)");
      if (!arts.length) return;
      pref.on = true;
      parseDemo(arts[0]);
    }, 700);
  }

  function parseDemo(article) {
    var sig = sigOf(article);
    seen[sig] = 1;
    mark({ el: article, sig: sig });
    setState("speaking");
  }
})();

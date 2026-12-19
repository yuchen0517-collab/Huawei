/* DIPLOMAT · notice board interaction */
(() => {
  'use strict';

  const scene = document.getElementById('scene');
  const book = document.getElementById('scroll');
  const paper = document.getElementById('paper');
  const paperWindow = document.getElementById('paperWindow');
  const pageTurnFront = document.getElementById('pageTurnFront');
  const tabs = [...document.querySelectorAll('.tab')];
  const pages = [...document.querySelectorAll('.page')];
  const liveStatus = document.getElementById('liveStatus');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const labels = ['事件', '议题', '来源'];
  const OPEN_DURATION = 740;

  let current = 0;
  let ready = false;
  let busy = false;
  let activeModel = null;
  let loadSequence = 0;
  let bootPromise = null;
  let lastRequest = {
    caseId: window.CaseLibrary.DEFAULT_CASE_ID,
    viewerId: undefined
  };
  let openTimer = 0;
  let switchTimer = 0;
  let overflowTimer = 0;
  let raf = 0;

  function refreshOverflow() {
    const page = pages[current];
    if (!page) return;
    const hasOverflow = page.scrollHeight > page.clientHeight + 2;
    const atEnd = hasOverflow && page.scrollTop + page.clientHeight >= page.scrollHeight - 6;
    paper.classList.toggle('has-overflow', hasOverflow);
    paper.classList.toggle('at-end', atEnd);
  }

  function scheduleOverflow() {
    window.clearTimeout(overflowTimer);
    overflowTimer = window.setTimeout(refreshOverflow, 70);
  }

  function setControlsDisabled(disabled) {
    tabs.forEach((tab) => {
      if (disabled) tab.setAttribute('aria-disabled', 'true');
      else tab.removeAttribute('aria-disabled');
    });
    book.setAttribute('aria-busy', disabled ? 'true' : 'false');
  }

  function setTabState(index) {
    tabs.forEach((tab, i) => {
      const selected = i === index;
      tab.classList.toggle('is-active', selected);
      tab.setAttribute('aria-selected', selected ? 'true' : 'false');
      tab.tabIndex = selected ? 0 : -1;
    });
  }

  function setPageState(index, initial = false) {
    pages.forEach((page, i) => {
      const selected = i === index;
      if (selected) {
        page.classList.add('is-active');
        page.removeAttribute('inert');
        page.setAttribute('aria-hidden', 'false');
        page.tabIndex = 0;
        if (!initial) page.scrollTop = 0;
      } else {
        page.classList.remove('is-active');
        page.setAttribute('inert', '');
        page.setAttribute('aria-hidden', 'true');
        page.tabIndex = -1;
      }
    });
  }

  function updateChrome(index, announce) {
    if (announce && liveStatus) {
      liveStatus.textContent = '已切换到公告 ' + (index + 1) + '：' + labels[index];
    }
  }

  function resetTurnSheet() {
    window.clearTimeout(switchTimer);
    book.classList.remove('is-turning');
    pageTurnFront.replaceChildren();
  }

  function finishTurn() {
    resetTurnSheet();
    busy = false;
    setControlsDisabled(false);
    scheduleOverflow();
  }

  function announcePage(index, initial) {
    window.dispatchEvent(new CustomEvent('scrollbriefing:pagechange', {
      detail: {
        index,
        label: labels[index],
        caseId: activeModel ? activeModel.meta.caseId : null
      }
    }));
    updateChrome(index, !initial);
  }

  function activate(index, options = {}) {
    const { focus = false, initial = false } = options;
    if (index < 0 || index > pages.length - 1) return;
    if (!initial && (!ready || busy || index === current)) {
      if (focus && tabs[index]) tabs[index].focus();
      return;
    }

    if (initial) {
      resetTurnSheet();
      current = index;
      setPageState(index, true);
      setTabState(index);
      announcePage(index, true);
      scheduleOverflow();
      return;
    }

    busy = true;
    setControlsDisabled(true);
    paper.classList.remove('has-overflow', 'at-end');

    current = index;
    setPageState(index);
    setTabState(index);
    announcePage(index, false);
    finishTurn();

    if (focus && tabs[index]) tabs[index].focus();
  }

  function setOpen() {
    window.clearTimeout(openTimer);
    book.classList.remove('is-opening');
    book.classList.add('is-open', 'is-ready');
    ready = true;
    busy = false;
    setControlsDisabled(false);
    scheduleOverflow();
  }

  function openInstant() {
    resetTurnSheet();
    activate(0, { initial: true });
    setOpen();
  }

  function playOpening(options = {}) {
    const { instant = false } = options;
    window.clearTimeout(openTimer);
    resetTurnSheet();
    ready = false;
    busy = true;
    setControlsDisabled(true);

    book.classList.remove('is-open', 'is-ready', 'is-opening');
    activate(0, { initial: true });

    if (instant || reduceMotion.matches) {
      openInstant();
      return;
    }

    void book.offsetWidth;
    book.classList.add('is-opening');
    openTimer = window.setTimeout(setOpen, OPEN_DURATION);
  }

  function replay() {
    if (busy) return;
    playOpening();
  }

  /* Index click, roving tabindex and keyboard shortcuts. */

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => {
      if (!ready || busy) return;
      activate(index);
    });

    tab.addEventListener('keydown', (event) => {
      const forward = event.key === 'ArrowDown' || event.key === 'ArrowRight';
      const backward = event.key === 'ArrowUp' || event.key === 'ArrowLeft';
      if (forward || backward) {
        event.preventDefault();
        if (!ready || busy) return;
        const next = (index + (forward ? 1 : -1) + tabs.length) % tabs.length;
        activate(next, { focus: true });
        return;
      }
      if (event.key === 'Home' || event.key === 'End') {
        event.preventDefault();
        if (!ready || busy) return;
        const next = event.key === 'Home' ? 0 : tabs.length - 1;
        activate(next, { focus: true });
      }
    });
  });

  document.getElementById('noticeClose').addEventListener('click', () => {
    window.history.back();
  });

  document.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key >= '1' && event.key <= '3') {
      if (!ready || busy) return;
      event.preventDefault();
      activate(Number(event.key) - 1);
    }
  });

  /* Restrained pointer tilt. */

  scene.addEventListener('pointermove', (event) => {
    if (busy || reduceMotion.matches || event.pointerType === 'touch' || raf) return;
    raf = window.requestAnimationFrame(() => {
      raf = 0;
      const nx = event.clientX / window.innerWidth - 0.5;
      const ny = event.clientY / window.innerHeight - 0.5;
      book.style.setProperty('--ry', (nx * 1.35).toFixed(2) + 'deg');
      book.style.setProperty('--rx', (-ny * .85).toFixed(2) + 'deg');
    });
  });

  scene.addEventListener('pointerleave', () => {
    if (raf) {
      window.cancelAnimationFrame(raf);
      raf = 0;
    }
    book.style.setProperty('--ry', '0deg');
    book.style.setProperty('--rx', '0deg');
  });

  pages.forEach((page) => {
    page.addEventListener('scroll', () => {
      if (page === pages[current]) refreshOverflow();
    }, { passive: true });
  });

  /* 滚轮兜底：个别环境（内嵌 webview、鼠标驱动）会把滚轮事件的
     原生滚动吞掉。手动滚动当前页并阻止默认行为，保证滚轮始终可用。
     实际发生滚动时才 preventDefault，滚到底后仍允许事件外冒。 */
  paperWindow.addEventListener('wheel', (event) => {
    if (!ready || event.defaultPrevented || event.ctrlKey) return;
    const page = pages[current];
    if (!page) return;
    let delta = event.deltaY;
    if (event.deltaMode === 1) delta *= 16;
    else if (event.deltaMode === 2) delta *= page.clientHeight;
    if (!delta) return;
    const max = page.scrollHeight - page.clientHeight;
    const next = Math.max(0, Math.min(max, page.scrollTop + delta));
    if (next === page.scrollTop) return;
    page.scrollTop = next;
    event.preventDefault();
  }, { passive: false });

  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(scheduleOverflow);
    observer.observe(paperWindow);
  }
  window.addEventListener('resize', scheduleOverflow);
  window.addEventListener('load', scheduleOverflow);

  reduceMotion.addEventListener('change', (event) => {
    if (!event.matches) return;
    if (book.classList.contains('is-opening')) openInstant();
    if (book.classList.contains('is-turning')) finishTurn();
  });

  /* Case loading and public integration surface. */

  function syncUrl(caseId, viewerId) {
    const url = new URL(window.location.href);
    url.searchParams.set('case', caseId);
    if (viewerId) url.searchParams.set('seat', viewerId);
    else url.searchParams.delete('seat');
    url.searchParams.delete('viewer');
    window.history.replaceState(null, '', url);
  }

  async function loadBriefing(options = {}) {
    if (typeof options === 'string') options = { caseId: options };
    const caseId = options.caseId || lastRequest.caseId || window.CaseLibrary.DEFAULT_CASE_ID;
    const viewerId = options.viewerId || options.seat || undefined;
    const sequence = ++loadSequence;
    lastRequest = { caseId, viewerId };

    ready = false;
    busy = true;
    setControlsDisabled(true);
    window.BriefingView.setLoading(`正在读取 ${caseId}…`);

    try {
      const model = await window.CaseLibrary.loadCase({ caseId, viewerId });
      if (sequence !== loadSequence) return model;

      activeModel = model;
      lastRequest = { caseId, viewerId: model.viewer.partyId };
      window.BriefingView.render(model);
      current = 0;
      setPageState(0, true);
      setTabState(0);
      updateChrome(0, false);
      if (options.updateUrl !== false) syncUrl(model.meta.caseId, model.viewer.partyId);

      if (sequence === loadSequence) playOpening({ instant: true });
      window.dispatchEvent(new CustomEvent('scrollbriefing:casechange', {
        detail: {
          caseId: model.meta.caseId,
          viewerId: model.viewer.partyId,
          issueCount: model.issues.length,
          sourceCount: model.sources.length
        }
      }));
      return model;
    } catch (error) {
      if (sequence !== loadSequence) throw error;
      if (activeModel) {
        window.BriefingView.clearState();
        ready = true;
        busy = false;
        setControlsDisabled(false);
      } else {
        window.BriefingView.showError(error);
        openInstant();
      }
      window.dispatchEvent(new CustomEvent('scrollbriefing:error', {
        detail: { caseId, viewerId, error }
      }));
      throw error;
    }
  }

  setControlsDisabled(true);
  setTabState(0);
  setPageState(0, true);
  updateChrome(0, false);

  window.ScrollBriefing = Object.freeze({
    open: () => playOpening(),
    replay,
    goTo: (index) => activate(Number(index)),
    getPage: () => current,
    isReady: () => ready,
    loadCase: loadBriefing,
    reload: () => loadBriefing(lastRequest),
    getCase: () => activeModel,
    listCases: () => window.CaseLibrary.listCases(),
    whenReady: () => bootPromise
  });

  const params = new URLSearchParams(window.location.search);
  bootPromise = loadBriefing({
    caseId: params.get('case') || window.CaseLibrary.DEFAULT_CASE_ID,
    viewerId: params.get('seat') || params.get('viewer') || undefined,
    updateUrl: false
  });
  bootPromise.catch(() => {});
})();

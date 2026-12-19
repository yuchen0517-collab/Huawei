/* ============================================================
   DIPLOMAT · briefing view-model -> existing scroll DOM
   Public browser surface: window.BriefingView
   ============================================================ */
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);

  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined && text !== null) element.textContent = String(text);
    return element;
  }

  function setText(id, value) {
    const element = $(id);
    if (element) element.textContent = value == null ? '' : String(value);
  }

  function replace(id, ...children) {
    const element = $(id);
    if (element) element.replaceChildren(...children);
    return element;
  }

  function rise(element, index) {
    element.classList.add('rise');
    element.style.setProperty('--i', index);
    return element;
  }

  function icon(pathData) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', pathData);
    svg.appendChild(path);
    return svg;
  }

  function renderTitle(model) {
    const title = model.meta.title;
    const parts = title.split('：');
    const heading = $('eventTitle');
    if (!heading) return;
    heading.replaceChildren();
    heading.appendChild(document.createTextNode(parts.shift() || title));
    if (parts.length) {
      heading.appendChild(node('br'));
      heading.appendChild(node('span', 'event-title__topic', parts.join('：')));
    }
    document.title = `${title} · DIPLOMAT`;
    setText('pageTitle', `${title} · 档案书`);
  }

  function renderChrome(model) {
    const { meta } = model;
    setText('eventDeck', `${meta.timeframe} · ${meta.decisionPoint}`);

    const eventMeta = replace('eventMeta',
      node('span', 'chip chip--seal', `决策点 · ${meta.decisionPoint}`)
    );
    if (eventMeta) rise(eventMeta, 0);
  }

  /* 把公开立场中的 position_highlights 短语包成 <mark>（纯 DOM 构造，无注入面） */
  function highlightText(text, phrases) {
    const fragment = document.createDocumentFragment();
    if (!text) {
      fragment.append('未提供公开立场。');
      return fragment;
    }
    const ranges = [];
    (phrases || []).forEach((phrase) => {
      if (!phrase) return;
      let from = 0;
      for (;;) {
        const at = text.indexOf(phrase, from);
        if (at < 0) break;
        ranges.push([at, at + phrase.length]);
        from = at + phrase.length;
      }
    });
    if (!ranges.length) {
      fragment.append(text);
      return fragment;
    }
    ranges.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
    let cursor = 0;
    ranges.forEach(([start, end]) => {
      if (start < cursor) return;
      if (start > cursor) fragment.append(text.slice(cursor, start));
      fragment.append(node('mark', '', text.slice(start, end)));
      cursor = end;
    });
    if (cursor < text.length) fragment.append(text.slice(cursor));
    return fragment;
  }

  function renderEvent(model) {
    renderChrome(model);
    renderTitle(model);

    const background = node('p', '', model.background || '本案例尚未提供背景说明。');
    replace('backgroundBlock',
      (() => {
        const heading = node('h3');
        heading.append(node('span', '', '01'), document.createTextNode('发生了什么'));
        return heading;
      })(),
      background
    );

    const partyGrid = node('div', 'why-grid');
    partyGrid.style.setProperty('--party-count', Math.max(1, Math.min(3, model.parties.length)));
    model.parties.forEach((party) => {
      const item = node('div');
      const position = node('p');
      position.appendChild(highlightText(party.position, party.positionHighlights));
      item.append(node('b', '', party.name), position);
      partyGrid.appendChild(item);
    });

    replace('partiesBlock',
      (() => {
        const heading = node('h3');
        heading.append(node('span', '', '02'), document.createTextNode('各方公开立场'));
        return heading;
      })(),
      partyGrid
    );

    const timeline = node('ol', 'timeline');
    model.timeline.forEach((item) => {
      const entry = node('li', item.isDecisionPoint ? 'is-now' : '');
      entry.append(
        node('time', '', item.date),
        node('b', '', item.event),
        node('span', '', item.sourceId ? `来源 ${item.sourceId}` : '未标来源')
      );
      if (item.isDecisionPoint) entry.setAttribute('aria-current', 'date');
      timeline.appendChild(entry);
    });

    replace('timelineBlock',
      (() => {
        const heading = node('h3');
        heading.append(node('span', '', '03'), document.createTextNode('时间线'));
        return heading;
      })(),
      timeline
    );
  }

  function renderIssue(issue, index) {
    const article = rise(node('article', 'issue'), index + 1);
    article.setAttribute('aria-label', `${issue.name}：现状 ${issue.initialLabel}`);

    const head = node('div', 'issue__head');
    head.appendChild(node('h3', 'issue__name', issue.name));

    const desc = node('p', 'issue__desc', issue.description || '');
    const spectrum = node('div', 'spectrum');
    const track = node('div', 'spectrum__track');
    const labels = node('div', 'spectrum__labels');

    if (issue.type === 'numeric') {
      const min = issue.range ? issue.range.min : 0;
      const max = issue.range ? issue.range.max : 100;
      const minLabel = node('span', 'spectrum__label', String(min));
      const maxLabel = node('span', 'spectrum__label', `${max} ${issue.unit}`.trim());
      minLabel.style.left = '0%';
      maxLabel.style.left = '100%';
      labels.append(minLabel, maxLabel);
    } else {
      issue.options.forEach((option) => {
        const tick = node('i', 'spectrum__tick');
        tick.style.left = `${option.position}%`;
        track.appendChild(tick);

        const label = node('span', 'spectrum__label', option.label);
        label.style.left = `${option.position}%`;
        labels.appendChild(label);
      });
    }

    const now = node('b', 'spectrum__now');
    now.style.left = `${issue.currentPosition}%`;
    now.title = `现状：${issue.initialLabel}`;
    track.appendChild(now);

    // 「现状」标记直接放在现状数据点正下方，替代原来的页脚一行
    const nowCaption = node('span', 'spectrum__nowlabel', '现状');
    nowCaption.style.left = `${issue.currentPosition}%`;
    if (issue.currentPosition <= 0) nowCaption.classList.add('spectrum__nowlabel--start');
    else if (issue.currentPosition >= 100) nowCaption.classList.add('spectrum__nowlabel--end');
    nowCaption.title = `现状：${issue.initialLabel}`;
    spectrum.append(track, labels, nowCaption);

    article.append(head, desc, spectrum);
    return article;
  }

  function renderIssues(model) {
    setText('issuesTitle', `${model.issues.length} 个核心议题`);
    replace('issues', ...model.issues.map(renderIssue));
  }

  function isSafeExternalUrl(value) {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' || url.protocol === 'http:';
    } catch {
      return false;
    }
  }

  function renderSource(source, index) {
    const hasUrl = isSafeExternalUrl(source.url);
    const card = rise(node(hasUrl ? 'a' : 'div', `source${hasUrl ? '' : ' source--pending'}`), index + 1);
    if (hasUrl) {
      card.href = source.url;
      card.target = '_blank';
      card.rel = 'noopener noreferrer';
      card.setAttribute('aria-label', `${source.sourceId} ${source.name}（打开原始来源）`);
    }

    const body = node('span', 'source__body');
    const top = node('span', 'source__top');
    top.appendChild(node('span', 'source__title', source.name));
    if (hasUrl) {
      const arrow = icon('M5 11 11 5M6 5h5v5');
      arrow.classList.add('source__arrow');
      top.appendChild(arrow);
    }

    const meta = `${source.issuer || '未知发布方'} · ${source.publishedAt || '日期未注明'} · ${source.status === 'verified' ? '已核实' : '待核实'}`;
    const quote = node('span', 'source__quote', source.quote ? `“${source.quote}”` : '本资料未提供原文摘录');
    if (/^[\x00-\x7F\s\W\w]*$/.test(source.quote) && /[A-Za-z]/.test(source.quote)) {
      quote.classList.add('source__quote--en');
      quote.lang = 'en';
    }
    body.append(top, node('span', 'source__meta', meta), quote);
    card.append(node('span', 'source__id', source.sourceId), body);
    return card;
  }

  function renderSources(model) {
    const total = model.sources.length;
    const verified = model.sources.filter((source) => source.status === 'verified').length;
    setText('sourcesDeck', `${total} 条案例资料 · 原始链接与摘录`);

    const summary = replace('sourceSummary',
      node('span', '', `${String(total).padStart(2, '0')} 条案例资料`),
      node('span', 'source-summary__verified', `${verified}/${total} 已核实`),
      node('span', 'source-summary__hint', '点击卡片核对原文')
    );
    if (summary) {
      rise(summary, 0);
      const status = summary.querySelector('.source-summary__verified');
      if (status) status.prepend(node('i'));
    }

    replace('sources', ...model.sources.map(renderSource));
  }

  function clearState() {
    const state = $('dataState');
    if (state) {
      state.hidden = true;
      state.replaceChildren();
    }
  }

  function setLoading(message = '正在读取案例档案…') {
    const state = $('dataState');
    if (!state) return;
    state.hidden = false;
    state.replaceChildren(node('span', '', message));
  }

  function showError(error) {
    const state = $('dataState');
    if (!state) return;
    state.hidden = false;
    const message = error && error.message ? error.message : String(error || '未知错误');
    const retry = node('button', 'data-state__retry', '重新读取');
    retry.type = 'button';
    retry.dataset.action = 'retry-case';
    state.replaceChildren(
      node('strong', '', '案例档案读取失败'),
      node('span', '', message),
      retry
    );
  }

  function render(model) {
    if (!model || !model.meta || !model.viewer) {
      throw new Error('背景卡视图模型不完整。');
    }
    renderEvent(model);
    renderIssues(model);
    renderSources(model);
    clearState();
    document.dispatchEvent(new CustomEvent('briefingview:render', { detail: model }));
  }

  const state = $('dataState');
  if (state) {
    state.addEventListener('click', (event) => {
      if (event.target.closest('[data-action="retry-case"]') && window.ScrollBriefing) {
        window.ScrollBriefing.reload();
      }
    });
  }

  window.BriefingView = Object.freeze({ render, setLoading, showError, clearState });
})();

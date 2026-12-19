/* ============================================================
   DIPLOMAT · case.json -> briefing view-model adapter
   Public browser surface: window.CaseLibrary
   ============================================================ */
(() => {
  'use strict';

  const DEFAULT_CASE_ID = 'sixparty-2005';
  const SAFE_ID = /^[a-z0-9][a-z0-9-]*$/i;
  const config = { baseUrl: './cases' };

  class CaseDataError extends Error {
    constructor(message, cause) {
      super(message, cause ? { cause } : undefined);
      this.name = 'CaseDataError';
    }
  }

  function assertId(value, label) {
    const id = String(value || '').trim();
    if (!SAFE_ID.test(id)) {
      throw new CaseDataError(`${label}格式无效：${value || '(空)'}`);
    }
    return id;
  }

  function cleanBaseUrl(value) {
    return String(value || config.baseUrl).replace(/\/+$/, '');
  }

  async function fetchJSON(url) {
    let response;
    try {
      response = await fetch(url, { cache: 'no-cache' });
    } catch (error) {
      throw new CaseDataError(`无法读取 ${url}，请通过本地服务器打开页面。`, error);
    }
    if (!response.ok) {
      throw new CaseDataError(`读取 ${url} 失败（HTTP ${response.status}）。`);
    }
    try {
      return await response.json();
    } catch (error) {
      throw new CaseDataError(`${url} 不是有效的 JSON 文件。`, error);
    }
  }

  function loadLocalCaseData(baseUrl, caseId) {
    return new Promise((resolve, reject) => {
      const url = `${baseUrl}/${encodeURIComponent(caseId)}/case.data.js`;
      const script = document.createElement('script');
      const registryKey = '__DIPLOMAT_CASE_DATA__';
      const registry = window[registryKey] || (window[registryKey] = {});

      function cleanup() {
        delete registry[caseId];
        script.remove();
      }

      script.async = true;
      script.src = url;
      script.onload = () => {
        const data = registry[caseId];
        cleanup();
        if (data) resolve(data);
        else reject(new CaseDataError(`${url} 未登记案例 ${caseId}。`));
      };
      script.onerror = () => {
        cleanup();
        reject(new CaseDataError(`本地回退文件 ${url} 读取失败。`));
      };
      document.head.appendChild(script);
    });
  }

  async function readCaseData(baseUrl, caseId) {
    if (window.location && window.location.protocol === 'file:') {
      return loadLocalCaseData(baseUrl, caseId);
    }

    try {
      return await fetchJSON(`${baseUrl}/${encodeURIComponent(caseId)}/case.json`);
    } catch (fetchError) {
      try {
        return await loadLocalCaseData(baseUrl, caseId);
      } catch (fallbackError) {
        throw new CaseDataError(`${fetchError.message} ${fallbackError.message}`, fallbackError);
      }
    }
  }

  function requireCaseShape(data) {
    if (!data || typeof data !== 'object') {
      throw new CaseDataError('案例文件为空或结构无效。');
    }
    if (!data.meta || !data.meta.case_id) {
      throw new CaseDataError('案例缺少 meta.case_id。');
    }
    ['parties', 'issues', 'sources', 'timeline'].forEach((key) => {
      if (!Array.isArray(data[key])) {
        throw new CaseDataError(`案例字段 ${key} 必须是数组。`);
      }
    });
  }

  function optionFor(issue, optionId) {
    return (issue.options || []).find((option) => option.option_id === optionId) || null;
  }

  function valueLabel(issue, value) {
    if (value === null || value === undefined || value === '') return '未设定';
    if (issue.type === 'numeric') {
      return `${value}${issue.unit ? ` ${issue.unit}` : ''}`;
    }
    const option = optionFor(issue, value);
    return option ? option.label : String(value);
  }

  function valuePosition(issue, value) {
    if (issue.type === 'numeric') {
      const range = issue.range || {};
      const min = Number(range.min ?? 0);
      const max = Number(range.max ?? 100);
      const numeric = Number(value);
      if (!Number.isFinite(numeric) || max <= min) return 0;
      return Math.max(0, Math.min(100, ((numeric - min) / (max - min)) * 100));
    }

    const options = issue.options || [];
    const option = optionFor(issue, value);
    if (!option || options.length < 2) return option ? 100 : 0;
    const order = Number(option.order || options.indexOf(option) + 1);
    return Math.max(0, Math.min(100, ((order - 1) / (options.length - 1)) * 100));
  }

  function targetReached(issue, goal) {
    if (!goal) return false;
    if (issue.type === 'numeric') {
      const current = Number(issue.initial);
      const target = Number(goal.target);
      if (!Number.isFinite(current) || !Number.isFinite(target)) return current === target;
      if (goal.direction === 'lower_better') return current <= target;
      return current >= target;
    }
    return issue.initial === goal.target;
  }

  function issueStatus(issue, goal) {
    if (!goal) return { label: '未设目标', tone: 'move' };
    if (targetReached(issue, goal)) return { label: '已达目标', tone: 'near' };

    if (issue.type === 'numeric') {
      const range = issue.range || {};
      const span = Number(range.max ?? 100) - Number(range.min ?? 0);
      const gap = Math.abs(Number(goal.target) - Number(issue.initial));
      if (span > 0 && gap / span <= 0.15) return { label: '接近', tone: 'near' };
    }
    return { label: '待磋商', tone: 'deadlock' };
  }

  function stripNowSuffix(label) {
    return String(label || '').replace(/[（(]现状[)）]\s*$/, '');
  }

  function mapIssue(issue, goal) {
    const status = issueStatus(issue, goal);
    // 选项按 order 排序后再渲染：首尾标签靠 :first-child/:last-child 贴边，乱序会导致边缘溢出
    const sortedOptions = [...(issue.options || [])].sort(
      (a, b) => Number(a.order || 0) - Number(b.order || 0)
    );
    return {
      issueId: issue.issue_id,
      name: issue.name,
      type: issue.type,
      unit: issue.unit || '',
      description: issue.description || '',
      // 「（现状）」改由谱线上的现状标记单独展示，选项标签不再带后缀
      options: sortedOptions.map((option) => ({
        label: stripNowSuffix(option.label),
        position: valuePosition(issue, option.option_id)
      })),
      range: issue.type === 'numeric' && issue.range ? {
        min: Number(issue.range.min ?? 0),
        max: Number(issue.range.max ?? 100)
      } : null,
      initial: issue.initial,
      initialLabel: stripNowSuffix(valueLabel(issue, issue.initial)),
      target: goal ? goal.target : null,
      targetLabel: goal ? stripNowSuffix(valueLabel(issue, goal.target)) : '未设定',
      direction: goal ? goal.direction : null,
      weight: goal && Number.isFinite(Number(goal.weight)) ? Number(goal.weight) : null,
      currentPosition: valuePosition(issue, issue.initial),
      targetPosition: goal ? valuePosition(issue, goal.target) : valuePosition(issue, issue.initial),
      status: status.label,
      statusTone: status.tone
    };
  }

  function publicParty(party) {
    const publicData = party.public || {};
    return {
      partyId: party.party_id,
      name: party.name,
      roleLabel: party.role_label || '',
      institution: publicData.institution || '',
      position: publicData.position || '',
      positionHighlights: [...(publicData.position_highlights || [])],
      style: publicData.style || '',
      publicConstraints: [...(publicData.public_constraints || [])],
      keyQuotes: (publicData.key_quotes || []).map((quote) => ({
        text: quote.text || '',
        sourceId: quote.source_id || ''
      }))
    };
  }

  function decisionDate(meta) {
    const match = String(meta.decision_point || '').match(/\d{4}-\d{2}-\d{2}/);
    return match ? match[0] : '';
  }

  function createBriefingModel(data, requestedViewerId) {
    requireCaseShape(data);
    const meta = data.meta;
    const parties = data.parties;
    const fallbackViewer = parties.find((party) => party.role_label === '我方') || parties[0];
    const viewerId = requestedViewerId || (fallbackViewer && fallbackViewer.party_id);
    const viewer = parties.find((party) => party.party_id === viewerId);

    if (!viewer) {
      const available = parties.map((party) => party.party_id).join('、');
      throw new CaseDataError(`案例 ${meta.case_id} 没有席位 ${viewerId}；可选：${available}`);
    }

    const goals = (viewer.private && viewer.private.goals) || [];
    const goalByIssue = new Map(goals.map((goal) => [goal.issue_id, goal]));
    const privateData = viewer.private || {};
    const decidedAt = decisionDate(meta);

    // Return only the active viewer's private page. Other parties are public-only.
    return {
      schemaVersion: 1,
      meta: {
        caseId: meta.case_id,
        title: meta.title || meta.case_id,
        type: meta.type || '',
        caseTypeLabel: meta.case_type_label || '',
        timeframe: meta.timeframe || '',
        decisionPoint: meta.decision_point || '',
        decisionDate: decidedAt,
        maxRounds: Number(meta.max_rounds || 0),
        seats: (meta.seats || []).map((seat) => ({ ...seat })),
        voteRule: meta.vote_rule ? { ...meta.vote_rule } : null
      },
      background: data.background || '',
      assumptions: (data.assumptions || []).map((item) => ({
        assumptionId: item.assumption_id || '',
        text: item.text || '',
        reason: item.reason || ''
      })),
      parties: parties.map(publicParty),
      viewer: {
        ...publicParty(viewer),
        winCondition: privateData.win_condition || '未设定',
        hiddenTask: privateData.hidden_task || '未设定',
        batna: privateData.batna ? {
          utility: privateData.batna.utility,
          description: privateData.batna.description || '',
          basis: privateData.batna.basis || ''
        } : null
      },
      issues: data.issues.map((issue) => mapIssue(issue, goalByIssue.get(issue.issue_id))),
      timeline: data.timeline.map((item) => ({
        date: item.date || '',
        event: item.event || '',
        sourceId: item.source_id || '',
        isDecisionPoint: Boolean(decidedAt && item.date === decidedAt)
      })),
      sources: data.sources.map((source) => ({
        sourceId: source.source_id || '',
        name: source.name || '',
        issuer: source.issuer || '',
        docNo: source.doc_no || '',
        url: source.url || '',
        publishedAt: source.published_at || '',
        confidence: source.confidence || '',
        quote: source.quote || '',
        locator: source.locator || '',
        confidence: source.confidence || '',
        // 新数据用 confidence 分级、不再写 status：有 URL 且有原文摘录即视为已核实
        status: source.status || (source.url && source.quote ? 'verified' : 'pending')
      }))
    };
  }

  async function listCases(options = {}) {
    const baseUrl = cleanBaseUrl(options.baseUrl);
    const index = await fetchJSON(`${baseUrl}/index.json`);
    if (!index || !Array.isArray(index.cases)) {
      throw new CaseDataError('案例索引缺少 cases 数组。');
    }
    return index.cases.map((item) => ({ ...item }));
  }

  async function loadCase(options = {}) {
    const caseId = assertId(options.caseId || DEFAULT_CASE_ID, '案例 ID');
    const viewerId = options.viewerId ? assertId(options.viewerId, '席位 ID') : '';
    const baseUrl = cleanBaseUrl(options.baseUrl);
    const data = await readCaseData(baseUrl, caseId);
    if (data.meta && data.meta.case_id !== caseId) {
      throw new CaseDataError(`请求案例 ${caseId}，但文件标识为 ${data.meta.case_id}。`);
    }
    return createBriefingModel(data, viewerId);
  }

  function configure(options = {}) {
    if (options.baseUrl) config.baseUrl = cleanBaseUrl(options.baseUrl);
    return { ...config };
  }

  window.CaseLibrary = Object.freeze({
    DEFAULT_CASE_ID,
    CaseDataError,
    configure,
    listCases,
    loadCase,
    createBriefingModel
  });
})();

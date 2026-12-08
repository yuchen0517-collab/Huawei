// 一次性重构脚本：把 src/styles.css 按组件拆到 src/styles/ 下。
// 核心保证：
//   1. 每个文件内部按「原文件出现顺序」排列 → 同选择器的级联结果不变；
//   2. 同一个选择器只会落到一个bucket（文件）里 → 跨文件的顺序不影响结果；
//   3. @media / @supports 里混装的规则会被拆到各自组件文件，条件保持不变；
//   4. @keyframes 整体迁移，不拆。
// 运行：node scripts/_split-css.mjs
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, unlinkSync } from 'node:fs';
import path from 'node:path';
import postcss from 'postcss';

const root = process.cwd();
const src = path.join(root, 'src', 'styles.css');
const outDir = path.join(root, 'src', 'styles');

/* ---------- bucket 定义（顺序 = @import 顺序 = 级联顺序） ---------- */

const BUCKETS = [
  {
    file: '01-tokens.css',
    title: '设计令牌 · 全局 CSS 变量',
    component: '无（全站共用）',
    notes: [
      '改颜色 / 主题只动这里。暗色在上面 :root，明色在 :root[data-theme="light"]。',
      '这两个块里的同名变量必须成对存在，否则切主题会缺色。',
      '--fab-* 是右下角战报球专用令牌，跟着球一起变。'
    ],
    match: (sel) => isTokensOnly(sel)
  },
  {
    file: '02-base.css',
    title: '基础重置与排版',
    component: '无（全站共用）',
    notes: [
      'box-sizing / 行高 / 字体 / 滚动条 / 按钮默认态 / 噪点层。',
      '改字体族或全站字号基数在这。'
    ],
    match: (sel) =>
      /^\*/.test(sel) ||
      /^(html|body|button|svg|summary)\b/.test(sel) ||
      /\.(svg-defs|grain|report-board-wrap)\b/.test(sel)
  },
  {
    file: '03-controls.css',
    title: '基础控件 · 共享按钮与修饰类',
    component: '无（被 Topbar / 侧栏 / 弹窗 / 签署板共用）',
    notes: [
      '⚠ 本文件必须排在 layout / topbar / modal 之前。',
      '原因：.icon-button 与 .collapse-button、.outline-button 与 .end-button、',
      '.solid-button 与 .secondary-button 都是「同一元素上特异性相同」的类，',
      '谁在后面谁生效。原文件里修饰类写在基础类之后，所以这里保持基础类在前。',
      '新增按钮修饰类时，放到下面各组件的文件里，不要放本文件末尾。'
    ],
    match: (sel) =>
      /\.(icon-button|back-button|outline-button|collapse-button|solid-button|secondary-button)\b/.test(sel)
  },
  {
    file: '04-layout.css',
    title: '页面骨架 · 三栏栅格与侧栏',
    component: 'NegotiationApp.js',
    notes: [
      '.app-shell 三行（顶栏 / 议题条 / 工作区）、.workspace 三栏列宽、.side-panel 玻璃拟态。',
      '收/展侧栏用 .strategy-collapsed / .situation-collapsed，靠透明与位移，不回收栅格列，',
      '所以中栏 .main-stage 的 left / width 始终不变——改列宽时注意别破坏这一点。',
      '背景照片与 body::after 压暗层也在本文件。'
    ],
    match: (sel) => {
      // 悬浮球自己的开关规则留给 17-fab.css
      if (/\.report-fab\b/.test(sel)) return false;
      return (
        /body::after/.test(sel) ||
        /\.(app-shell|workspace|side-panel|strategy-panel|situation-panel|panel-heading|collapse-button|reopen-rail|reopen-left|reopen-right|main-stage|stage-bg|stage-bg-blur|stage-bg-photo)\b/.test(sel)
      );
    }
  },
  {
    file: '04-topbar.css',
    title: '顶栏 · 品牌 / 轮次 / 全局操作',
    component: 'Topbar.js',
    notes: [
      '品牌区、ROUND 轮次、主题切换、重新谈判 / 中止谈判按钮。',
      '.icon-button 是圆形图标按钮，也被抽屉头部复用，改尺寸会同时影响两处。'
    ],
    match: (sel) =>
      /\.(topbar|brand-zone|brand-copy|icon-button|back-button|top-actions|outline-button|end-button|round-status|theme-button)\b/.test(sel)
  },
  {
    file: '05-topicbar.css',
    title: '通栏议题条',
    component: 'Topicbar.js',
    notes: [
      '不透明纯色横条，横向铺满视口，不参与三栏栅格。',
      '.topicbar-title 用 position:absolute;left:50% 居中（不靠左右两栏等宽来凑），',
      '改内边距时注意别把标题顶偏。'
    ],
    match: (sel) => /\.topicbar/.test(sel)
  },
  {
    file: '06-strategy.css',
    title: '策略卡区 · 卡牌 / 行动点 / 结束本轮',
    component: 'StrategyPanel.js',
    notes: [
      '策略卡本体 .strategy-card（含 .selected / .recommended 两种状态）、费用菱形 .card-cost、',
      '选中圈 .select-mark、行动点 .point-diamonds、底部 .hand-footer。',
      '.hand-footer 必须保持单行且 min-height 恒定——多一行会把行动点顶上去、选卡时会跳动。',
      '行动点的扣除动画（point-out / point-in / point-exhaust）在文件末尾。'
    ],
    match: (sel) =>
      /^\.selected\b/.test(sel) ||
      /\.(strategy-cards|strategy-card|card-cost|card-content|card-effect|select-mark|hand-footer|action-points|point-diamonds|end-turn|flash)\b/.test(sel)
  },
  {
    file: '07-actionbar.css',
    title: '基础行动条（当前未上屏）',
    component: 'ActionBar.js',
    notes: [
      '接受 / 拒绝 / 维持 / 最后报价 / 退出。组件保留但页面没有渲染，',
      '要启用就把 ActionBar 放回 #strategyCards 上方。'
    ],
    match: (sel) => /\.action-bar/.test(sel)
  },
  {
    file: '08-coach.css',
    title: '顾问建议面板',
    component: 'CoachPanel.js',
    notes: [
      '折叠头 .coach-head、正文 .coach-body、单条建议 .coach-item、',
      '类型角标 .coach-kind（stage / alternative）、证据标签 .coach-ev。',
      '默认折叠，正文最大高度 236px 内部滚动。'
    ],
    match: (sel) => /\.coach-/.test(sel)
  },
  {
    file: '09-dialogue.css',
    title: '中栏对话流 · 发言 / 待表态条',
    component: 'DialogueStage.js',
    notes: [
      '发言气泡 .speech / .speech-body、头像 .avatar、发声者标签 .speech-meta、',
      '我方右对齐 .self-speech、系统内联提示 .system-speech、顾问研判 .advisor-reading。',
      '待表态窗口条 .status-strip 也在这（StatusStrip.js），是 sticky 吸顶的。',
      '.dialogue-scroll 内容居中限宽 1080px，两侧留给背景景深。'
    ],
    match: (sel) =>
      /\.(dialogue-scroll|opening-notice|speech|speech-body|speech-meta|self-speech|system-speech|advisor-reading|round-jump|clause-diff|stage-status|avatar|mini-avatar|status-strip|status-strip-slot|ss-dot|ss-quota|ss-transition)\b/.test(sel)
  },
  {
    file: '10-situation.css',
    title: '右侧态势面板 · 指标 / 折叠模块 / 关系矩阵',
    component: 'SituationPanel.js',
    notes: [
      '折叠模块 .fold-section（原生 details/summary）、三项指数 .metric 与进度轨 .metric-track、',
      '对方态势 .opponent-situation、渠道预览 .channel-preview、任务清单 .task-list、',
      '关系矩阵 .rel-*（含 dim-affinity / dim-hostility / dim-trust 与 lv1~lv3 分级）。',
      '.metric-track b 是「上一轮位置」的虚线刻度。'
    ],
    match: (sel) =>
      /\.(fold-section|metric|metric-list|metric-track|opponent-situation|situation-head|situation-grid|channel-preview|task-list|rel-corner|rel-head|rel-row-label|rel-cell|rel-value|rel-bar|rel-grid|rel-dims|rel-pill|rel-matrix)\b/.test(sel)
  },
  {
    file: '11-error.css',
    title: '错误横幅',
    component: 'ErrorBanner.js',
    notes: [
      '六种错误码共用的一层展示。.error-banner.warn 是黄色警告变体。',
      '.eb-mark 是左侧圆形标记，.eb-btn.primary 是主操作按钮。'
    ],
    match: (sel) => /\.(error-slot|error-banner|eb-mark|eb-body|eb-actions|eb-btn)\b/.test(sel)
  },
  {
    file: '12-modal.css',
    title: '弹窗',
    component: 'Modal.js',
    notes: [
      '遮罩 .modal-overlay、卡片 .modal-card、头 / 身 / 脚三段。',
      '.solid-button 主按钮与 .secondary-button 次按钮只在这里定义，全站共用。',
      '.modal-note 是脚注（在报价板里占左侧）。'
    ],
    match: (sel) =>
      /\.(modal-overlay|modal-card|modal-header|modal-content|modal-actions|modal-note|solid-button|secondary-button)\b/.test(sel)
  },
  {
    file: '13-report.css',
    title: '战报弹窗内容',
    component: 'content.js · ReportContent',
    notes: [
      '战报头部 .report-hero（圆形图标 + 标题）、统计块 .report-stats、',
      '日志列表 .report-log、三段摘要 .report-summary / .report-block / .report-kv、',
      '结局色调条 .endgame-tone（tone-gold / amber / neutral / danger）。',
      '.event-card 是旧版事件弹窗样式，已被 cards/ 组件库接管，保留但基本不再命中。'
    ],
    match: (sel) =>
      /\.(report-hero|report-stats|report-log|report-summary|report-block|report-kv|endgame-tone|endgame-hint|event-card|event-effects)\b/.test(sel)
  },
  {
    file: '14-drawer.css',
    title: '谈判树抽屉',
    component: 'Drawer.js · content.js TreeContent',
    notes: [
      '右滑抽屉 .tree-drawer、整页虚化 .drawer-backdrop（虚化由它承担，',
      '不要给各区块单独加 filter，否则会在工具栏底边切出硬边）、',
      '节点卡 .tree-node-card（node-cn 金 / node-us 蓝 / node-current 琥珀）、连接线 .tree-connector。',
      '窄屏 ≤900px 抽屉变成全屏。'
    ],
    match: (sel) =>
      /\.(drawer-backdrop|drawer-header|drawer-heading|drawer-stats|drawer-body|drawer-tabs|drawer-tab|tree-drawer|tree-flow|tree-toolbar|tree-node|tree-avatar|tree-avatar-current|tree-badge|tree-connector)\b/.test(sel)
  },
  {
    file: '15-clauseboard.css',
    title: '协议签署板',
    component: 'ClauseBoard.js',
    notes: [
      '条款表格 .clause-board / .cb-*：逐条选我方立场 + 对方立场数值 + 状态。',
      '网格列定义 .cb-head,.cb-row 是同一份，改列宽两处会一起走。',
      '文件后半段 .quote-board .cb-* 是「弹窗里的紧凑版」覆盖，改这些要连带看报价板那个文件。'
    ],
    match: (sel) => /\.(clause-board|cb-head|cb-row|cb-list|cb-no|cb-clause|cb-select|cb-opponent|cb-footer|cb-val|cb-val-bar|board-head)\b/.test(sel)
  },
  {
    file: '16-quoteboard.css',
    title: '报价板弹窗',
    component: 'content.js · ReportContent 内的报价板',
    notes: [
      '结果摘要 .quote-meta、表格 .quote-table / .quote-head / .quote-row、',
      '立场选择器 .quote-select、对方数值 .quote-value（percent 出进度条，其余出数字）、',
      '状态胶囊 .quote-status（decided / pending / open）。',
      '窄屏下表格有 .quote-table-wrap 横向滚动，min-width 逐级缩小。'
    ],
    match: (sel) => /\.quote-/.test(sel)
  },
  {
    file: '17-fab.css',
    title: '战报悬浮球',
    component: 'DialogueStage.js · ReportFab',
    notes: [
      '纯 CSS 球体：.fab-orb 径向渐变堆体积、.fab-sheen 高光、.fab-ring 内环、',
      '.fab-gloss 底部压暗、.fab-cast 地面投影、.fab-aura 外发光、.fab-float 待机浮动。',
      '配色全部走 --fab-* 令牌（在 tokens 那个文件），不依赖位图。',
      'z-index 74，谈判树抽屉打开时通过 .app-shell.tree-open ~ .report-fab 隐藏。'
    ],
    match: (sel) => /\.(report-fab|fab-aura|fab-float|fab-cast|fab-orb|fab-sheen|fab-gloss|fab-ring|fab-glyph|fab-particle)\b/.test(sel)
  },
  {
    file: '18-toast.css',
    title: '轻提示',
    component: 'Toast.js',
    notes: ['底部居中的一次性提示，.show 时显现。']
    ,
    match: (sel) => /\.toast\b/.test(sel)
  },
  {
    file: '19-content.css',
    title: '辅助弹窗内容（对方态势 / 非正式沟通）',
    component: 'content.js · OpponentIntelContent / ChannelContent',
    notes: [
      '.intel-list / .intel-row 是对方态势的研判条目，',
      '.channel-room 是非正式沟通的说明区（当前场景锁定不可用）。'
    ],
    match: (sel) => /\.(intel-list|intel-row|channel-room)\b/.test(sel)
  }
];

const KEYFRAME_BUCKET = (name) => {
  // 先做前缀归一，再在重编号之后按 slug 匹配
  if (name.startsWith('fab-')) return 'fab';
  if (name.startsWith('point-') || name === 'card-flash') return 'strategy';
  if (name === 'coach-breath') return 'coach';
  return null;
};

/* 文件名只在定义里写 slug，序号由数组顺序自动生成 —— 避免手工重编号出错 */
BUCKETS.forEach((b, i) => {
  b.slug = b.file.replace(/^\d+-/, '').replace(/\.css$/, '');
  b.file = String(i + 1).padStart(2, '0') + '-' + b.slug + '.css';
});
const FILE_OF_SLUG = new Map(BUCKETS.map((b) => [b.slug, b.file]));

/* ---------- 工具 ---------- */

function isTokensOnly(selectorList) {
  return selectorList.split(',').every((part) => {
    const s = part.trim();
    return /^:root(\[data-theme="(?:dark|light)"\])?$/.test(s);
  });
}

function splitSelectors(selectorList) {
  // 逗号切分，忽略括号 / 引号内的逗号（本项目没有，但保险）
  const out = [];
  let depth = 0;
  let quote = null;
  let buf = '';
  for (const ch of selectorList) {
    if (quote) {
      buf += ch;
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      buf += ch;
      continue;
    }
    if (ch === '(' || ch === '[') depth++;
    if (ch === ')' || ch === ']') depth--;
    if (ch === ',' && depth === 0) {
      out.push(buf.trim());
      buf = '';
      continue;
    }
    buf += ch;
  }
  if (buf.trim()) out.push(buf.trim());
  return out;
}

function bucketFor(selector) {
  const sel = selector.trim();
  for (const bucket of BUCKETS) {
    if (bucket.match(sel)) return bucket.file;
  }
  return null;
}

/* ---------- 解析并分发 ---------- */

const cssText = readFileSync(src, 'utf8');
if (/^\s*@import\s/m.test(cssText)) {
  console.error('✗ src/styles.css 已经是聚合入口（只含 @import）。');
  console.error('  请先恢复原文件再运行：copy scripts\\styles.before-split.css src\\styles.css');
  process.exit(1);
}
const rootNode = postcss.parse(cssText, { from: src });

/** 收集结果：file -> [{ seq, kind, payload }] */
const collected = new Map();
const unmatched = [];
let seq = 0;

const push = (file, node, atRule) => {
  if (!collected.has(file)) collected.set(file, []);
  collected.get(file).push({ seq: seq++, node, atRule });
};

function handleRule(rule) {
  // 一个 rule 的选择器可能分属不同 bucket → 按 bucket 拆成多个 rule
  const parts = splitSelectors(rule.selector);
  const groups = new Map();
  for (const p of parts) {
    const b = bucketFor(p);
    if (!b) {
      unmatched.push(p);
      continue;
    }
    if (!groups.has(b)) groups.set(b, []);
    groups.get(b).push(p);
  }
  for (const [file, sels] of groups) {
    const clone = rule.clone();
    clone.selector = sels.join(', ');
    push(file, clone, null);
  }
}

function walkTopLevel(node) {
  if (node.type === 'rule') {
    handleRule(node);
    return;
  }
  if (node.type === 'comment') {
    // 注释挂到「下一个节点」的 bucket；给不出就丢到 base
    pendingComments.push(node);
    return;
  }
  if (node.type === 'atrule') {
    const name = node.name.toLowerCase();
    if (name === 'keyframes' || name.endsWith('keyframes')) {
      const slug = KEYFRAME_BUCKET(node.params.trim());
      if (slug && FILE_OF_SLUG.has(slug)) {
        push(FILE_OF_SLUG.get(slug), node.clone(), null);
      } else {
        unmatched.push('@keyframes ' + node.params);
      }
      return;
    }
    if (node.nodes) {
      // @media / @supports：内部按 bucket 分组，各自重建同条件的 at-rule
      const groups = new Map();
      node.each((child) => {
        if (child.type !== 'rule') return;
        const parts = splitSelectors(child.selector);
        for (const p of parts) {
          const b = bucketFor(p);
          if (!b) {
            unmatched.push(p);
            continue;
          }
          if (!groups.has(b)) groups.set(b, []);
          const clone = child.clone();
          clone.selector = p;
          groups.get(b).push(clone);
        }
      });
      for (const [file, rules] of groups) {
        const at = postcss.atRule({ name: node.name, params: node.params });
        at.raws.afterName = ' ';
        // 同 bucket 内合并同 selector 的相邻规则，保持可读
        for (const r of rules) at.append(r);
        push(file, at, null);
      }
      return;
    }
    // 顶层其它 at-rule（本项目没有）→ 归 base
    push('02-base.css', node.clone(), null);
    return;
  }
  if (node.type === 'decl') {
    push('02-base.css', node.clone(), null);
  }
}

let pendingComments = [];

// 顶层遍历：遇到 rule 之前先把挂起的注释交给它所属的 bucket
function flushComments(nextNodeBuckets) {
  if (!pendingComments.length) return;
  const target = nextNodeBuckets && nextNodeBuckets.length ? nextNodeBuckets[0] : '02-base.css';
  for (const c of pendingComments) push(target, c.clone(), null);
  pendingComments = [];
}

for (const node of rootNode.nodes) {
  const before = collected;
  const sizeBefore = countAll(before);

  if (node.type === 'comment') {
    pendingComments.push(node);
    continue;
  }

  // 先探测该节点会落到哪些 bucket，用来安置前面的注释
  const probe = [];
  if (node.type === 'rule') {
    for (const p of splitSelectors(node.selector)) {
      const b = bucketFor(p);
      if (b) probe.push(b);
    }
  } else if (node.type === 'atrule' && node.nodes) {
    node.each((child) => {
      if (child.type === 'rule') {
        for (const p of splitSelectors(child.selector)) {
          const b = bucketFor(p);
          if (b) probe.push(b);
        }
      }
    });
  }
  flushComments(probe);

  walkTopLevel(node);
}

flushComments(null);

if (unmatched.length) {
  console.error('✗ 有选择器没匹配到任何 bucket，已中止（避免丢规则）。请补 BUCKETS 的 match：');
  console.error([...new Set(unmatched)].map((s) => '   ' + s).join('\n'));
  process.exit(1);
}

function countAll(map) {
  let n = 0;
  for (const arr of map.values()) n += arr.length;
  return n;
}

/* ---------- 输出 ---------- */

mkdirSync(outDir, { recursive: true });
// 清掉上一次生成的文件，避免改名后残留旧文件
for (const old of readdirSync(outDir)) {
  if (old.endsWith('.css')) unlinkSync(path.join(outDir, old));
}

function prettify(node, depth) {
  const pad = '  '.repeat(depth);
  if (node.type === 'rule') {
    node.raws.before = depth === 0 ? '\n\n' : '\n' + pad;
    node.raws.between = ' ';
    node.raws.after = '\n' + pad;
    node.raws.semicolon = true;
    node.each((child) => {
      if (child.type === 'decl') {
        child.raws.before = '\n' + pad + '  ';
        child.raws.between = ': ';
      }
    });
    return;
  }
  if (node.type === 'atrule') {
    node.raws.before = depth === 0 ? '\n\n' : '\n' + pad;
    node.raws.between = ' ';
    node.raws.after = '\n' + pad;
    node.raws.afterName = ' ';
    if (node.nodes) {
      node.each((child) => prettify(child, depth + 1));
    }
    return;
  }
  if (node.type === 'comment') {
    node.raws.before = depth === 0 ? '\n\n' : '\n' + pad;
    node.raws.left = ' ';
    node.raws.right = ' ';
  }
}

const header = (b) => {
  const line = '='.repeat(64);
  return `/* ${line}
   ${b.title}
   ${line}
   对应组件：${b.component}

${b.notes.map((n) => '   · ' + n).join('\n')}

   本文件由 src/styles.css 按组件拆分而来，规则顺序与原文件一致。
   只改这个组件的外观，正常只动这一个文件即可。
${line} */
`;
};

for (const b of BUCKETS) {
  const items = (collected.get(b.file) || []).sort((x, y) => x.seq - y.seq);
  const container = postcss.root();
  for (const it of items) {
    const n = it.node.clone();
    prettify(n, 0);
    container.append(n);
  }
  const body = container.nodes.length ? container.toString() : '\n\n/* （本文件暂无规则） */\n';
  writeFileSync(path.join(outDir, b.file), header(b) + body + '\n', 'utf8');
  console.log(`  ${b.file.padEnd(24)} ${String(items.length).padStart(3)} 个节点`);
}

/* ---------- 聚合入口 ---------- */

const pad = (s, n) => s + ' '.repeat(Math.max(0, n - s.length));
const table = BUCKETS.map((b) => `     ${pad(b.file, 22)}${b.title}`).join('\n');

const entry = `/* ============================================================
   样式入口（index.html 只引用这一个文件）
   ============================================================
   真正的样式都拆在 src/styles/ 目录下，一个组件一个文件：

${table}

   ⚠ 下面的 @import 顺序就是级联顺序，请不要随意调换。
     特别注意 03-controls.css 必须排在各组件之前：它放的是
     .icon-button / .outline-button / .solid-button 这些「基础按钮类」，
     组件里的修饰类（.collapse-button / .end-button / .secondary-button）
     靠写在后面才生效。
     新增文件时，把它插到语义上正确的位置（越靠后越优先）。
   ============================================================ */

${BUCKETS.map((b) => `@import './styles/${b.file}';`).join('\n')}
`;

writeFileSync(src, entry, 'utf8');

console.log('\n未匹配（需人工确认）:', unmatched.length ? [...new Set(unmatched)] : '无');
console.log('已写入入口: src/styles.css');

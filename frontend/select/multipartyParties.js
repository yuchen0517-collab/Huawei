/**
 * 多边桌 · 席位头像
 * ============================================================
 * 席位名一律来自 /state.seats[].label（案例包的 meta.seats）；
 * 这里只负责 party_id → 圆形国旗 / 「全场」圆桌图标，不复制席位数据。
 *
 * 国旗用自包含 SVG：同一个页面会重复渲染同一方好几次，
 * 不能像设计稿那样靠 <use href="#id"> 引用外部 defs，重复 id 会串。
 */

const FLAGS = {
  cn: '<svg preserveAspectRatio="xMidYMid slice" viewBox="0 0 60 60" aria-hidden="true" focusable="false"><rect width="60" height="60" fill="#de2910"/><g fill="#ffde00"><path d="M0-6l1.8 4.1H6L2.7 1 3.8 5 0 2.5-3.8 5-2.7 1-6-1.9h4.2z" transform="translate(15 17) scale(1.35)"/><path d="M0-6l1.8 4.1H6L2.7 1 3.8 5 0 2.5-3.8 5-2.7 1-6-1.9h4.2z" transform="translate(29 8) rotate(22) scale(.43)"/><path d="M0-6l1.8 4.1H6L2.7 1 3.8 5 0 2.5-3.8 5-2.7 1-6-1.9h4.2z" transform="translate(34 17) rotate(42) scale(.43)"/><path d="M0-6l1.8 4.1H6L2.7 1 3.8 5 0 2.5-3.8 5-2.7 1-6-1.9h4.2z" transform="translate(33 27) rotate(58) scale(.43)"/><path d="M0-6l1.8 4.1H6L2.7 1 3.8 5 0 2.5-3.8 5-2.7 1-6-1.9h4.2z" transform="translate(27 35) rotate(28) scale(.43)"/></g></svg>',
  us: '<svg preserveAspectRatio="xMidYMid slice" viewBox="0 0 60 60" aria-hidden="true" focusable="false"><rect width="60" height="60" fill="#fff"/><path d="M0 0h60v7H0zm0 14h60v7H0zm0 14h60v7H0zm0 14h60v7H0zm0 14h60v4H0z" fill="#b22234"/><rect width="29" height="32" fill="#3c3b6e"/><g fill="#fff"><circle cx="6" cy="7" r="1.3"/><circle cx="14" cy="7" r="1.3"/><circle cx="22" cy="7" r="1.3"/><circle cx="10" cy="14" r="1.3"/><circle cx="18" cy="14" r="1.3"/><circle cx="6" cy="21" r="1.3"/><circle cx="14" cy="21" r="1.3"/><circle cx="22" cy="21" r="1.3"/><circle cx="10" cy="28" r="1.3"/><circle cx="18" cy="28" r="1.3"/></g></svg>',
  jp: '<svg preserveAspectRatio="xMidYMid slice" viewBox="0 0 900 600" aria-hidden="true" focusable="false"><rect fill="#fff" width="900" height="600"/><circle fill="#bc002d" cx="450" cy="300" r="180"/></svg>',
  ru: '<svg preserveAspectRatio="xMidYMid slice" viewBox="0 0 9 6" aria-hidden="true" focusable="false"><path fill="#fff" d="M0 0h9v3H0z"/><path fill="#DA291C" d="M0 3h9v3H0z"/><path fill="#0032A0" d="M0 2h9v2H0z"/></svg>',
  kr: '<svg preserveAspectRatio="xMidYMid slice" viewBox="0 0 300 200" aria-hidden="true" focusable="false"><rect width="300" height="200" fill="#fff"/><g transform="translate(150 100)"><circle r="48" fill="#0047a0"/><path d="M0-48A48 48 0 0 1 0 48 24 24 0 0 1 0 0 24 24 0 0 0 0-48Z" fill="#cd2e3a"/></g><g fill="#000"><g transform="translate(88 58) rotate(-56)"><rect x="-22" y="-8" width="44" height="4"/><rect x="-22" y="-2" width="44" height="4"/><rect x="-22" y="4" width="44" height="4"/></g><g transform="translate(212 58) rotate(56)"><rect x="-22" y="-8" width="44" height="4"/><rect x="-22" y="-2" width="44" height="4"/><rect x="-22" y="4" width="44" height="4"/></g><g transform="translate(88 142) rotate(56)"><rect x="-22" y="-8" width="44" height="4"/><rect x="-22" y="-2" width="44" height="4"/><rect x="-22" y="4" width="44" height="4"/></g><g transform="translate(212 142) rotate(-56)"><rect x="-22" y="-8" width="44" height="4"/><rect x="-22" y="-2" width="44" height="4"/><rect x="-22" y="4" width="44" height="4"/></g></g></svg>',
  kp: '<svg preserveAspectRatio="xMidYMid slice" viewBox="0 0 900 600" aria-hidden="true" focusable="false"><rect width="900" height="600" fill="#024FA2"/><rect y="60" width="900" height="30" fill="#fff"/><rect y="90" width="900" height="420" fill="#ED1C27"/><rect y="510" width="900" height="30" fill="#fff"/><circle cx="250" cy="300" r="100" fill="#fff"/><path transform="translate(250 300)" fill="#ED1C27" d="M0,-60 L14.11,-19.42 L57.06,-18.54 L22.82,7.42 L35.27,48.54 L0,24 L-35.27,48.54 L-22.82,7.42 L-57.06,-18.54 L-14.11,-19.42 Z"/></svg>',
  fr: '<svg preserveAspectRatio="xMidYMid slice" viewBox="0 0 900 600" aria-hidden="true" focusable="false"><rect width="300" height="600" fill="#0055A4"/><rect x="300" width="300" height="600" fill="#fff"/><rect x="600" width="300" height="600" fill="#EF4135"/></svg>'
};

/** 「全场」：外圈 + 四个席位点 + 中心点，和席位国旗同为圆形。 */
export const ALL_ICON = '<svg preserveAspectRatio="xMidYMid slice" viewBox="0 0 60 60" aria-hidden="true" focusable="false"><circle cx="30" cy="30" r="30" fill="#33240f"/><circle cx="30" cy="30" r="16" fill="none" stroke="#e0b877" stroke-width="1.6" opacity=".9"/><circle cx="30" cy="14" r="3.6" fill="#f6e8c8"/><circle cx="46" cy="30" r="3.6" fill="#f6e8c8"/><circle cx="30" cy="46" r="3.6" fill="#f6e8c8"/><circle cx="14" cy="30" r="3.6" fill="#f6e8c8"/><circle cx="30" cy="30" r="3.2" fill="#e8a353"/></svg>';

function escapeHTML(value = '') {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
  })[character]);
}

function fallbackSVG(label) {
  const letter = escapeHTML(String(label || '?').slice(0, 1));
  return `<svg preserveAspectRatio="xMidYMid slice" viewBox="0 0 60 60" aria-hidden="true" focusable="false"><rect width="60" height="60" fill="#2b2013"/><text x="30" y="39" font-size="26" text-anchor="middle" fill="#e8a353" font-family="PingFang SC,Microsoft YaHei,sans-serif">${letter}</text></svg>`;
}

export function flagSVG(partyId, label = '') {
  return FLAGS[partyId] || fallbackSVG(label || partyId);
}

export function FlagAvatar({ party, mini = false } = {}) {
  const id = party?.id || 'all';
  const name = party?.name || '';
  if (id === 'all') {
    return `<span class="mp-flag mp-flag-all${mini ? ' is-mini' : ''}" role="img" aria-label="全场">${ALL_ICON}</span>`;
  }
  return `<span class="mp-flag${mini ? ' is-mini' : ''}" role="img" aria-label="${escapeHTML(name || id)}">${flagSVG(id, name)}</span>`;
}

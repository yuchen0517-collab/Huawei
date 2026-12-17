import { escapeHTML, icon } from './ui.js';

/**
 * Glide Select：带「滑动高亮块」的自定义下拉。
 *
 * 原生 <select> 的弹层由浏览器接管，样式和动效都改不了，所以这里用
 * 「按钮 + listbox」复刻一份：高亮块 .glide-select__pill 在选项之间滑动，
 * 菜单弹出时缩放淡入，箭头随展开旋转。标签文案仍由调用方传入，和原来一致。
 *
 * 只负责画结构；交互由 mountGlideSelects() 在 document 上一次性委托，
 * 这样条款表重画（refreshReportBoard）之后不需要重新绑定。
 */

let uid = 0;

export function GlideSelect({ value, options = [], label = '', clauseId = '', changed = false, role = '', party = '', disabled = false }) {
  const id = `glide-${++uid}`;
  const selected = options.find(option => option.value === value) || options[0];
  if (!selected) return '';

  const rows = options.map((option, index) => {
    const on = option.value === selected.value;
    return `<div class="glide-select__option" role="option" tabindex="-1" id="${id}-option-${index}" data-value="${escapeHTML(option.value)}" aria-selected="${on}">
        <span class="glide-select__name">${escapeHTML(option.label)}</span>
        <span class="glide-select__check"${on ? ' data-on' : ''} aria-hidden="true">${icon('check')}</span>
      </div>`;
  }).join('');

  return `<div class="glide-select" id="${id}" data-clause-id="${escapeHTML(clauseId)}" data-value="${escapeHTML(selected.value)}"${role ? ` data-role="${escapeHTML(role)}"` : ''}${party ? ` data-party="${escapeHTML(party)}"` : ''}${changed ? ' data-changed' : ''}${disabled ? ' data-disabled="1"' : ''}>
    <button type="button" class="glide-select__trigger" aria-haspopup="listbox" aria-expanded="false" aria-controls="${id}-menu" aria-label="${escapeHTML(label)}"${disabled ? ' disabled' : ''}>
      <span class="glide-select__label">${escapeHTML(selected.label)}</span>
      <span class="glide-select__chevron" aria-hidden="true">${icon('down')}</span>
    </button>
    <div class="glide-select__menu" id="${id}-menu" role="listbox" data-state="closed" data-side="bottom" aria-hidden="true" aria-label="${escapeHTML(label)}">
      <div class="glide-select__list">
        <span class="glide-select__pill" aria-hidden="true"></span>
        ${rows}
      </div>
    </div>
  </div>`;
}

let mounted = false;

/** 一次性绑定委托事件；重复调用直接返回。 */
export function mountGlideSelects() {
  if (mounted) return;
  mounted = true;
  document.addEventListener('pointerdown', onPointerDown, true);
  document.addEventListener('click', onClick);
  document.addEventListener('pointermove', onPointerMove, { passive: true });
  // 捕获阶段：菜单开着时先吃掉方向键 / Esc，避免弹窗把 Esc 当成关闭弹窗
  document.addEventListener('keydown', onKeyDown, true);
  document.addEventListener('scroll', () => closeAll(null, true), true);
  window.addEventListener('resize', () => closeAll(null, true));
}

const SEL = '.glide-select';

function rootOf(node) {
  return node && node.closest ? node.closest(SEL) : null;
}

function parts(root) {
  return {
    trigger: root.querySelector('.glide-select__trigger'),
    menu: root.querySelector('.glide-select__menu'),
    list: root.querySelector('.glide-select__list'),
    options: [...root.querySelectorAll('.glide-select__option')]
  };
}

function isOpen(root) {
  return root.dataset.open === 'true';
}

/** 高亮块用 translateY 滑到某一行，行高和间隙都由 CSS 决定。 */
function movePill(list, option) {
  const pill = list.querySelector('.glide-select__pill');
  if (!pill || !option) return;
  pill.style.transform = `translateY(${option.offsetTop}px)`;
}

/** 指针 / 键盘共用：把高亮块和「当前指向」的选项对齐。 */
function highlight(list, option) {
  list.querySelectorAll('.glide-select__option').forEach(item => {
    if (item === option) item.dataset.pill = 'on';
    else delete item.dataset.pill;
  });
  movePill(list, option);
}

/** 菜单下方放不下就翻到上方，翻转基准取最近的滚动容器（报价板是 .modal-content）。 */
function placeMenu(root, trigger, menu) {
  let scroller = root.parentElement;
  while (scroller && scroller !== document.body) {
    const style = getComputedStyle(scroller);
    if (/(auto|scroll|hidden)/.test(style.overflowY)) break;
    scroller = scroller.parentElement;
  }
  if (!scroller || scroller === document.body) scroller = null;
  const bounds = scroller ? scroller.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
  const rect = trigger.getBoundingClientRect();
  const height = menu.offsetHeight || 120;
  const below = bounds.bottom - rect.bottom;
  const above = rect.top - bounds.top;
  menu.dataset.side = below < height + 10 && above > below ? 'top' : 'bottom';
}

function openMenu(root, focusIndex) {
  const { trigger, menu, list, options } = parts(root);
  if (!trigger || !menu || !options.length) return;
  closeAll(root);

  const selected = options.find(option => option.getAttribute('aria-selected') === 'true') || options[0];
  root.dataset.open = 'true';
  trigger.setAttribute('aria-expanded', 'true');
  menu.dataset.state = 'open';
  menu.removeAttribute('aria-hidden');
  list.dataset.live = '';

  placeMenu(root, trigger, menu);

  const pill = list.querySelector('.glide-select__pill');
  if (pill) {
    // 首次打开时高亮块直接落在已选项上，不做滑动
    pill.style.transition = 'none';
    pill.style.opacity = '1';
    movePill(list, selected);
    void pill.offsetHeight;
    pill.style.transition = '';
  }

  const target = focusIndex === -1 ? options[options.length - 1] : (options[focusIndex] || selected);
  requestAnimationFrame(() => target.focus({ preventScroll: true }));
}

function closeMenu(root, restoreFocus = false) {
  const { trigger, menu, list } = parts(root);
  if (!isOpen(root)) return;
  // 先把焦点交回触发按钮，再隐藏菜单，避免 aria-hidden 落在焦点元素上
  if (restoreFocus) trigger.focus({ preventScroll: true });
  delete root.dataset.open;
  trigger.setAttribute('aria-expanded', 'false');
  menu.dataset.state = 'closed';
  menu.setAttribute('aria-hidden', 'true');
  delete list.dataset.live;
  const pill = list.querySelector('.glide-select__pill');
  if (pill) pill.style.opacity = '0';
}

function closeAll(except = null, restoreFocus = false) {
  document.querySelectorAll(`${SEL}[data-open]`).forEach(root => {
    if (root === except) return;
    const held = restoreFocus && root.contains(document.activeElement);
    closeMenu(root, held);
  });
}

function choose(option) {
  const root = rootOf(option);
  if (!root) return;
  const { options } = parts(root);
  const value = option.dataset.value;
  const name = option.querySelector('.glide-select__name');
  const label = name ? name.textContent : option.textContent;

  options.forEach(item => {
    const on = item === option;
    item.setAttribute('aria-selected', String(on));
    const check = item.querySelector('.glide-select__check');
    if (check) check.toggleAttribute('data-on', on);
  });

  root.dataset.value = value;
  root.querySelector('.glide-select__label').textContent = label;

  // 文案微动画：先摘掉再加回，连续选同一项也能重播
  delete root.dataset.swap;
  void root.offsetWidth;
  root.dataset.swap = '';
  window.setTimeout(() => { if (root.isConnected) delete root.dataset.swap; }, 200);

  // 沿用原生 select 的 change 语义，main.js 里的草稿 / 计数逻辑不用改
  root.dispatchEvent(new Event('change', { bubbles: true }));

  closeMenu(root, true);
}

function onPointerDown(event) {
  const root = rootOf(event.target);
  if (root) return;
  closeAll();
}

function onClick(event) {
  const trigger = event.target.closest ? event.target.closest('.glide-select__trigger') : null;
  if (trigger) {
    const root = rootOf(trigger);
    if (!root) return;
    if (isOpen(root)) closeMenu(root, true);
    else openMenu(root);
    return;
  }
  const option = event.target.closest ? event.target.closest('.glide-select__option') : null;
  if (option) choose(option);
}

function onPointerMove(event) {
  const option = event.target.closest ? event.target.closest('.glide-select__option') : null;
  if (!option) return;
  const root = rootOf(option);
  if (!root || !isOpen(root)) return;
  const list = option.parentElement;
  if (option.dataset.pill === 'on') return;
  highlight(list, option);
}

function onKeyDown(event) {
  const root = rootOf(event.target);
  if (!root) return;
  const { trigger, options } = parts(root);
  if (!trigger) return;
  const key = event.key;

  if (event.target === trigger) {
    if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Enter' || key === ' ') {
      event.preventDefault();
      event.stopPropagation();
      openMenu(root, key === 'ArrowUp' ? -1 : undefined);
    }
    return;
  }

  const index = options.indexOf(event.target);
  if (index < 0 || !isOpen(root)) return;
  const list = event.target.parentElement;

  if (key === 'ArrowDown' || key === 'ArrowUp') {
    event.preventDefault();
    event.stopPropagation();
    const step = key === 'ArrowDown' ? 1 : -1;
    const next = options[(index + step + options.length) % options.length];
    highlight(list, next);
    next.focus({ preventScroll: true });
    return;
  }

  if (key === 'Home' || key === 'End') {
    event.preventDefault();
    event.stopPropagation();
    const next = key === 'Home' ? options[0] : options[options.length - 1];
    highlight(list, next);
    next.focus({ preventScroll: true });
    return;
  }

  if (key === 'Enter' || key === ' ') {
    event.preventDefault();
    event.stopPropagation();
    choose(options[index]);
    return;
  }

  if (key === 'Escape') {
    event.preventDefault();
    event.stopPropagation();
    closeMenu(root, true);
    return;
  }

  if (key === 'Tab') {
    event.stopPropagation();
    trigger.focus({ preventScroll: true });
    closeMenu(root);
  }
}

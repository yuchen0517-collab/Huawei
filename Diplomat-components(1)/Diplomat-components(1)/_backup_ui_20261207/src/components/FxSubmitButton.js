import { escapeHTML } from './ui.js';

/**
 * 报价板「提交本轮」按钮的内层结构。
 *
 * 点击后由 openReport 的 onPrimary 切到 .ld（折叠成圆、文字淡出、转圈），
 * 提交成功再切到 .ok（对勾描边），失败/需要补报价时复位。
 * 按钮本体由 ModalController 创建（class: solid-button fx-submit），
 * 所以这里只返回 <span class="tx"> / <i class="sp"> / <svg class="ck"> 三件套。
 */
export function FxSubmitButton({ label = '提交本轮' } = {}) {
  return `<span class="tx">${escapeHTML(label)}</span>
    <i class="sp" aria-hidden="true"></i>
    <svg class="ck" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;
}

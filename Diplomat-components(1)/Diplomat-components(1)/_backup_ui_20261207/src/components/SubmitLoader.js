/**
 * From Uiverse.io by Li-Deheng - https://uiverse.io/Li-Deheng/bright-firefox-37
 * MIT License, Copyright (c) Li-Deheng (李德恒)
 *
 * 提交中的四点脉冲 loader。只用于「结束本轮」按钮的 aria-busy 状态，
 * 替换原来固定的箭头图标；类名与 keyframes 全部加 submit-loader 前缀，
 * 尺寸/颜色改成跟随按钮（--sl-size / currentColor），动画与节奏保持原样。
 */
export function SubmitLoader() {
  const circle = `<span class="submit-loader__circle"><span class="submit-loader__dot"></span><span class="submit-loader__outline"></span></span>`;
  return `<span class="submit-loader" aria-hidden="true">${circle.repeat(4)}</span>`;
}

# C 组国家球 · 10 面国旗清单

> 交付：`flags-C.svg`（10 个 `<symbol>`）、`flags-C-preview.html`（可直接双击）、`flags-C-preview.png`（54/44/38px 预览截图）。  
> 统一规格：`viewBox="0 0 60 60"`；`symbol id="flag-<party_id>"`；纯色 `rect/path/polygon/circle`；无渐变、无阴影、无外环、无眼睛/道具/文字元素/位图/脚本。球体高光与暗角仅由预览页 CSS（`.seat-orb::after`）叠加。  
> `uk`、`su` 为现有 1962 案例的缺口，已优先补齐；`uk` 不是 `gb`，`su` 不是 `ru`。

## 1. 清单

| party_id | symbol id | 国家/实体 | ISO/历史代码依据 | 参考 URL（官方/权威） | 简化说明 | 36px 可辨认性自检 |
|---|---|---|---|---|---|---|
| `uk` | `flag-uk` | 英国 | ISO 3166-1 `GB`；本项目沿用 `uk` | [FOTW: UK](https://www.fotw.info/flags/gb.html)、[Flag Institute: Union Flag](https://flaginstitute.org/uk-flags/union-flag-specification/) | 官方 1:2 改为 60×60 方构图；米字斜十字按填色带重绘；红斜带不严格做圣帕特里克偏移（36px 下不可辨），保留蓝底、白/红斜十字、白/红正十字的层次 | 通过 |
| `su` | `flag-su` | 苏联（历史实体） | 历史实体；沿用现有 `su`，不用 `ru` 三色旗 | [FOTW: USSR](https://www.fotw.info/flags/su.html) | 红底、左上金星、锤镰。锤镰为 60×60 下的剪影化重绘：镰刀弧、锤柄/锤头各自成块，细部连接简化 | 通过 |
| `de` | `flag-de` | 德国 | ISO 3166-1 `DE` | [FOTW: Germany](https://www.fotw.info/flags/de.html) | 黑/红/金三横带等分；金用 `#FFCE00` | 通过 |
| `it` | `flag-it` | 意大利 | ISO 3166-1 `IT` | [FOTW: Italy](https://www.fotw.info/flags/it.html) | 绿/白/红三竖带等分；绿 `#009246`、红 `#CE2B37` | 通过 |
| `es` | `flag-es` | 西班牙 | ISO 3166-1 `ES` | [FOTW: Spain](https://www.fotw.info/flags/es.html) | 红/黄/红 1:2:1 横带；国徽简化为红框盾牌 + 四块黄/白分区 + 小王冠，省略柱子、城堡/狮子等细部 | 通过（国徽细节不辨，但红黄红与左侧盾形可辨） |
| `pl` | `flag-pl` | 波兰 | ISO 3166-1 `PL` | [FOTW: Poland](https://www.fotw.info/flags/pl.html) | 白/红两横带等分；红用 `#D4213D`（按 FOTW/官方色近似） | 通过 |
| `ua` | `flag-ua` | 乌克兰 | ISO 3166-1 `UA` | [FOTW: Ukraine](https://www.fotw.info/flags/ua.html) | 蓝/黄两横带等分；蓝 `#0057B7`、黄 `#FFD700` | 通过 |
| `tr` | `flag-tr` | 土耳其 | ISO 3166-1 `TR` | [FOTW: Turkey](https://www.fotw.info/flags/tr.html) | 红底、白新月与五星；新月由白圆与红圆叠成，星为五角 | 通过 |
| `ir` | `flag-ir` | 伊朗 | ISO 3166-1 `IR` | [FOTW: Iran](https://www.fotw.info/flags/ir.html) | 绿/白/红三横带；中央红色国徽简化为竖线 + 四瓣；省略绿/红边上的库法体经文 | 通过（红徽在 36px 仍可见） |
| `sa` | `flag-sa` | 沙特阿拉伯 | ISO 3166-1 `SA` | [FOTW: Saudi Arabia](https://www.fotw.info/flags/sa.html) | 绿底、白色宝剑；清真言不用 `<text>`，以两条抽象白色书法带示意，省略具体经文笔画 | 通过（绿底 + 白书法带 + 白剑可辨） |

## 2. 颜色与构图口径

- 所有旗面均铺满 60×60，无白边、无留底；圆形裁切下四角会丢失，但主图案都在内切圆附近。
- 使用的主要色值：英国 `#012169/#C8102E/#FFFFFF`；苏联 `#CC0000/#FFD700`；德国 `#000000/#DD0000/#FFCE00`；意大利 `#009246/#FFFFFF/#CE2B37`；西班牙 `#AA151B/#F1BF00/#FFFFFF`；波兰 `#FFFFFF/#D4213D`；乌克兰 `#0057B7/#FFD700`；土耳其 `#E30A17/#FFFFFF`；伊朗 `#239F40/#FFFFFF/#DA0000`；沙特 `#006C35/#FFFFFF`。
- 近似色说明：波兰红、伊朗绿/红、沙特绿按 FOTW 与常用官方色取近似；西班牙国徽为 36px 可辨性而大幅简化；苏联锤镰与沙特书法带为剪影/抽象示意，不追求逐笔还原。

## 2.1 参考链接可点开性

- 上述 FOTW 10 条参考链接已在本机无代理环境逐条打开（200）；`flaginstitute.org` 的英国国旗规格页也已实测可开。
- `uk` 的旧链接 `flaginstitute.org/wp/uk-flags/union-flag/` 已失效（404），本清单改用 `/uk-flags/union-flag-specification/`。

## 3. 预览与验收

- 打开 `flags-C-preview.html`：页面同时给出 54px、44px、38px 三组，单个球复用 `.seat-orb` / `.seat-flag` 结构；CSS 只使用径向高光/暗角，不加外环或外发光。
- `flags-C-preview.png` 由本机 Edge 无头模式渲染上述 HTML 生成；若截图与 HTML 有像素差异，以 HTML 的 CSS 为准。
- 合并进投票页时，只需把 `flags-C.svg` 内 10 个 `<symbol>` 原样放入 `<svg class="svg-sprite">`，不需要改 id 或 viewBox。

## 4. 与案例的 party_id 对照

| 案例 | 使用到的 C 组旗 |
|---|---|
| `ru-ua-gas-transit-2019` | `ua`（另有现有 `ru`） |
| `us-iran-algiers-1981` | `ir`（另有现有 `us`） |
| `us-ussr-recognition-1933` | `su`（另有现有 `us`） |
| `un-budget-2021` | `de`、`uk`、`sa`（另有现有 `us`、`cn`、`jp`） |
| `un-scale-1972` | `su`、`uk`、`es`、`pl`（另有现有 `us`、`jp`） |
| `un-scale-1957` | `su`、`uk`、`tr`、`it`（另有现有 `us`、`fr`） |

> 说明：10 面旗全部至少在一个候选案例的席位中出现；`cl`、`gh` 不在 C 组交付范围（D 组负责）。

# D 组国家球清单（flags-D）

> 8 面国旗对应 `party_id`：`za`、`ng`、`ke`、`et`、`eg`、`dz`、`br`、`ar`。
> `cl`（智利）/`gh`（加纳）按 A 12-17 指示删除——缺口球皮已由他处提供，D 组不再重复制作；若后续需补位，以共享清单无重号终核为准。
> 与已有球皮 `cn/kp/jp/kr/ru/us/fr` 无重号；与 B 组（`in/id/vn/pk/au/ca/mx/nz/th/ph`）和 C 组（`uk/su/de/it/es/pl/ua/tr/ir/sa`）无重号。
> 每面 1 条官方/权威参考 URL；颜色采用官方色近似值，已在「简化说明」注明。
> 预览样式说明：工作区未找到 `UI/投票页.html`，`flags-D-preview.html` 使用与投票页一致的球样式规则复刻（`.seat-orb` 圆形裁切、`.seat-flag` 铺满、`::after` 径向高光；**无外环、无投影**）；若 D+3 后拿到投票页，可把 CSS 直接替换为投票页原样式。

| # | party_id | symbol id | 国家/实体 | ISO·历史代码说明 | 参考 URL（官方/权威） | 简化说明 | 36px 可辨认性自检 |
|---|---|---|---|---|---|---|---|
| 1 | `za` | `flag-za` | 南非 | ISO 3166-1 alpha-2: ZA（现代国家） | https://www.gov.za/about-sa/national-flag | 红/蓝底 + 绿色 Y 形 + 黑金三角；Y 形按 60×60 重绘，白/金分隔保留 | 通过 |
| 2 | `ng` | `flag-ng` | 尼日利亚 | ISO 3166-1 alpha-2: NG（现代国家） | https://nigeria.gov.ng/ | 绿/白/绿三竖条，等宽 20px | 通过 |
| 3 | `ke` | `flag-ke` | 肯尼亚 | ISO 3166-1 alpha-2: KE（现代国家） | https://www.kenya.go.ke/ | 黑/红/绿横条 + 白分隔 + 中央盾矛简化；盾牌用红/黑多边形 | 通过 |
| 4 | `et` | `flag-et` | 埃塞俄比亚 | ISO 3166-1 alpha-2: ET（现代国家） | https://www.ethiopia.gov.et/ | 绿/黄/红横条 + 中央蓝圆黄星；星形简化 | 通过 |
| 5 | `eg` | `flag-eg` | 埃及 | ISO 3166-1 alpha-2: EG（现代国家） | https://www.egypt.gov.eg/ | 红/白/黑横条 + 中央金色鹰徽简化 | 通过 |
| 6 | `dz` | `flag-dz` | 阿尔及利亚 | ISO 3166-1 alpha-2: DZ（现代国家） | https://www.el-mouradia.dz/ | 左绿右白 + 红新月红星；新月用红圆叠白圆、星形简化 | 通过 |
| 7 | `br` | `flag-br` | 巴西 | ISO 3166-1 alpha-2: BR（现代国家） | https://www.gov.br/ | 绿底黄菱形 + 蓝圆白带；星群与文字按 36px 省略，保留主构成 | 通过 |
| 8 | `ar` | `flag-ar` | 阿根廷 | ISO 3166-1 alpha-2: AR（现代国家） | https://www.argentina.gob.ar/ | 浅蓝/白/浅蓝横条 + 金色太阳；太阳光芒简化 | 通过 |

## 交付文件

- `flags-D.svg`：8 个 `<symbol id="flag-xx" viewBox="0 0 60 60">`，纯色块，无渐变/阴影/外环/文字/位图。
- `flags-D-preview.html`：54/44/38px 三档圆形预览，深色背景。
- `flags-D-preview.png`：预览截图（本地由 GDI+ 生成，非浏览器截图；因工作区无投票页与无浏览器截图环境）。
- `flags-D.md`：本清单。

## 版权与参考

- SVG 均为本轮按国旗构成自绘，不嵌入第三方矢量文件；未使用位图、emoji、外部字体或脚本。
- 颜色为官方色近似值（如南非 `#007a4d`、巴西 `#009c3b`、阿根廷 `#74acdf`）；如需精确色值，D+3 后按各国政府/国旗协会官方页复核。
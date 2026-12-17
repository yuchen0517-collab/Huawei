# B 组 · 10 面国家球（国旗 SVG）清单

> 交付：`flags-B.svg`（10 个 `<symbol>`）、`flags-B-preview.html`、`flags-B-preview.png`、本清单。
> 规格：`viewBox="0 0 60 60"`；除 `mx` 国徽、`ph` 太阳/星使用 PNG 贴图外均为纯色块，无渐变/阴影/文字/脚本；球体高光由预览页 CSS（`.seat-orb::after`）叠加。
> 说明：投票页 `UI/投票页.html` 不在本工作区，预览页按任务单 §5.2/§5.4 的球体样式**等价实现**（圆形裁切 + 径向高光 + 内阴影），A 合并时把 10 个 `<symbol>` 粘进投票页 sprite、把 `.seat-orb` 规则对齐即可。

## 清单

| party_id | symbol id | 国家/实体 | 代码依据 | 参考 URL | 颜色（主） | 简化说明 | 36px 可辨 |
|---|---|---|---|---|---|---|---|
| in | flag-in | 印度 India | ISO 3166-1 alpha-2 `in` | https://www.india.gov.in/india-glance/national-symbols ；https://www.crwflags.com/fotw/flags/in.html | #FF9933 / #FFFFFF / #138808 / #000080 | 法轮 24 辐 → 8 辐（圆环+十字+斜线），三色与圆环位置不变 | 通过 |
| id | flag-id | 印度尼西亚 Indonesia | ISO `id` | https://www.crwflags.com/fotw/flags/id.html | #CE1126 / #FFFFFF | 上下两色，无简化 | 通过 |
| vn | flag-vn | 越南 Viet Nam | ISO `vn` | https://www.crwflags.com/fotw/flags/vn.html | #DA251D / #FFFF00 | 五角星按 60×60 重算（外接圆 16），无其他简化 | 通过 |
| pk | flag-pk | 巴基斯坦 Pakistan | ISO `pk` | https://www.crwflags.com/fotw/flags/pk.html | #01411C / #FFFFFF | 新月用两圆相减，五角星保留 | 通过 |
| au | flag-au | 澳大利亚 Australia | ISO `au` | https://www.pmc.gov.au/resource-centre/government/australian-national-symbols/australian-national-flag ；https://www.crwflags.com/fotw/flags/au.html | #012169 / #C8102E / #FFFFFF | 米字旗简化为白/红斜十字+正十字（无偏移细条）；保留 7 角星与 5 颗南十字星 | 通过 |
| ca | flag-ca | 加拿大 Canada | ISO `ca` | https://www.canada.ca/en/canadian-heritage/services/flag-canada-description.html ；https://www.crwflags.com/fotw/flags/ca.html | #FF0000 / #FFFFFF | 枫叶用折线轮廓重绘（11 尖），居中白区，比例 1:2:1 | 通过 |
| mx | flag-mx | 墨西哥 Mexico | ISO `mx` | https://www.crwflags.com/fotw/flags/mx.html | #006847 / #FFFFFF / #CE1126 | 国徽直接使用参考旗面中央图案（PNG 贴图，base64 内嵌）；保留三色竖条 | 通过（国徽细节可辨） |
| nz | flag-nz | 新西兰 New Zealand | ISO `nz` | https://www.mch.govt.nz/nz-identity-heritage/flags ；https://www.crwflags.com/fotw/flags/nz.html | #00247D / #C8102E / #FFFFFF | 米字旗同 au 简化；4 颗红星白边按参考图重画，落在南十字位置 | 通过 |
| th | flag-th | 泰国 Thailand | ISO `th` | https://www.crwflags.com/fotw/flags/th.html | #A51931 / #F4F5F8 / #2D2A4A | 五条横带（红白蓝白红，蓝带宽 2 倍），无简化 | 通过 |
| ph | flag-ph | 菲律宾 Philippines | ISO `ph` | https://www.officialgazette.gov.ph/1998/02/12/republic-act-no-8491/ ；https://www.crwflags.com/fotw/flags/ph.html | #0038A8 / #CE1126 / #FFFFFF / #FCD116 | 白三角；太阳 8 芒与 3 颗星直接使用参考旗面图案（PNG 贴图，base64 内嵌）；角星内移，圆形裁切后三颗星仍可见 | 通过（太阳/星形细节可辨） |

## 设计/核对说明

- **颜色**：采用常见官方色值近似；`pk` 绿 `#01411C`、`th` 深蓝 `#2D2A4A`、`au/nz` 深蓝 `#012169`/`#00247D` 为常见权威取色；A 可对照澳政府/新政府页面微调。
- **无装饰**：除 `mx` 国徽与 `ph` 太阳/星的 `<image>` 贴图外，所有 `<symbol>` 无渐变、无 `<style>`、无文字、无 emoji、无眼睛；球体高光/暗角只在预览页 CSS。
- **米字旗**：`au`/`nz` 左上 30×30 的 Union Jack 保留蓝底 + 白斜十字 + 红斜十字 + 白正十字 + 红正十字；为 36px 可辨，斜十字宽度取 6/2.6、正十字 9/5。
- **墨西哥国徽**：按用户要求直接使用参考旗面中央图案的 PNG 贴图（base64 内嵌），保留绿白红竖条；不再使用简化的鹰/仙人掌剪影。
- **菲律宾太阳与星**：按用户要求直接裁取参考旗面的太阳和星作透明 PNG 贴图（base64 内嵌），保留蓝红上下条与白三角；为圆形球面把左上/左下两颗星向内移，三颗星在圆形裁切后都可见。
- **参考 URL**：FOTW（Flags of the World）为国际旗帜学权威站点；官方来源用于主要国旗的可核对性，A 可补/替换。
- **预览**：`flags-B-preview.png` 为 headless Chrome 在 1280×760 下渲染的截图（54/44/38px 三档各 10 面，深色背景，圆形裁切 + 高光）。

## 自检

- [x] 10 面、无重复、无已有球皮（cn/kp/jp/kr/ru/us/fr/eu）
- [x] 每个 `<symbol>` 60×60；除 `mx` 国徽、`ph` 太阳/星贴图外仅基础图形
- [x] 除 `mx` 国徽、`ph` 太阳/星 PNG 贴图外，无位图/emoji/外部字体/脚本/渐变/阴影/装饰描边
- [x] 54/44/38px 预览可辨；截图齐全
- [x] 清单含参考 URL、代码依据、简化说明

# 行动卡 · 12·17 最新版归档

本目录汇总了 **2026-12-17** 行动卡改版（14 张策略卡收敛为 7 张行动卡、一手一张、报价板联动）中最新修改的卡牌定义、卡牌 UI 源码、交互原型、规则/接口与文档。

> 这里是交付归档目录，**不是独立可运行工程**。源码保持原文件名，下面列出了它们在原仓库中的路径，方便对照和回拷。

## 一、先看什么

| 内容 | 文件 |
| --- | --- |
| 最新打包预览（含全部行动卡 UI） | [`卡牌UI/预览/Diplomat-行动卡版.html`](卡牌UI/预览/Diplomat-行动卡版.html) |
| 7 张行动卡唯一事实来源 | [`卡牌数据/card_registry.json`](卡牌数据/card_registry.json) |
| 行动契约 v3（silence / asks） | [`卡牌数据/action_schema.json`](卡牌数据/action_schema.json) |
| 行动卡 PRD | [`文档/PRD_行动卡_1217.md`](文档/PRD_行动卡_1217.md) |
| 条件交换交互原型 | [`卡牌UI/原型/条件交换.html`](卡牌UI/原型/条件交换.html) |
| 报价板交互原型 | [`卡牌UI/原型/报价板.html`](卡牌UI/原型/报价板.html) |
| 行动卡叠牌样品（7 张，保留悬停叠牌动效） | [`卡牌UI/样品/策略卡-叠牌样品.html`](卡牌UI/样品/策略卡-叠牌样品.html) |
| 行动卡单列叠牌组件（7 张，卡宽 146px，悬停展开 + 右侧浮层） | [`卡牌UI/样品/叠牌组件.html`](卡牌UI/样品/叠牌组件.html) |
| 行动卡单卡组件（条件交换示例） | [`卡牌UI/样品/单卡组件.html`](卡牌UI/样品/单卡组件.html) |

## 二、目录结构

```
行动卡/
├─ README.md                         本清单
├─ 文档/
│  ├─ PRD_行动卡_1217.md            行动卡与报价板联动 PRD（12·17）
│  └─ GLOSSARY.md                    术语表（行动卡 / 暗线）
├─ 卡牌数据/
│  ├─ card_registry.json            7 张卡、4 族、冷却与每局次数
│  └─ action_schema.json            行动契约 v3
├─ 卡牌UI/
│  ├─ 源码/                          来自 frontend/src，按原目录组织
│  │  ├─ components/                 StrategyPanel、ClauseBoard、GlideSelect、IconSprite、NegotiationApp
│  │  ├─ domain/                     cardRegistry、cardCopy、cardState、exchange、clauses、negotiation
│  │  ├─ services/                   serverApi、adapter
│  │  ├─ stores/                     NegotiationStore
│  │  ├─ styles/                     01-tokens、07-strategy、10-dialogue、16-clauseboard、17-quoteboard
│  │  └─ main.js                    行动卡选择、报价球联动与提交
│  ├─ 原型/                          条件交换.html、报价板.html（来自 UI/）
│  ├─ 样品/                          策略卡-叠牌样品.html（悬停叠牌动效保留）、叠牌组件.html（单列 + 悬停浮层）、单卡组件.html
│  └─ 预览/                          Diplomat-行动卡版.html（frontend 最新打包产物）
├─ 相关文件/
│  ├─ 规则与后端/                    card_ledger.py、negotiation_rules.py、prompt_context.py、
│  │                                 offline_opponent.py、api.py、三指数-engine 三个文件
│  ├─ 接口/                          openapi.json
│  └─ 测试/                          test_card_integration.py、test_negotiation_rules.py、
│                                     test_latest_ui_contract.py、test_phase4_ui_contract.py
```

## 三、7 张行动卡

| 组 | 卡牌 id | 卡名 | 走报价板 | 冷却 / 每局 |
| --- | --- | --- | --- | --- |
| 报价 | `declare_position` | 表明立场 | 普通模式 | 0 / 不限 |
| 报价 | `conditional_exchange` | 条件交换 | 交换模式 | 1 / 不限 |
| 报价 | `final_plan` | 最终方案 | 普通模式（终局） | 0 / 1 次 |
| 信息 | `probe` | 试探 | 否 | 2 / 不限 |
| 承诺 | `public_pledge` | 公开承诺 | 否 | 2 / 不限 |
| 承诺 | `constructive_ambiguity` | 建设性模糊 | 否 | 2 / 不限 |
| 姿态 | `strategic_silence` | 战略沉默 | 否 | 0 / 不限 |

免费基础行动仅保留「宣布退出」（`walk_away`，无需挂卡）。

## 四、来源与自己动手看的方式

| 本目录文件 | 原仓库路径 |
| --- | --- |
| `卡牌数据/card_registry.json`、`action_schema.json` | 仓库根目录同名文件 |
| `卡牌UI/源码/**` | `frontend/src/**` 对应文件 |
| `卡牌UI/预览/Diplomat-行动卡版.html` | `frontend/Diplomat-单文件版.html`（2026-12-17 14:49 构建） |
| `卡牌UI/原型/*.html` | `UI/条件交换.html`、`UI/报价板.html` |
| `卡牌UI/样品/*.html` | `策略卡UI/策略卡-叠牌样品.html`、`策略卡UI/叠牌组件.html`、`策略卡UI/单卡组件.html`（原文件均已同步改为 12·17 行动卡版） |
| `相关文件/规则与后端/api.py` | 仓库根目录 `api.py` |
| `相关文件/规则与后端/三指数-*.py` | `C 11.12 三指数/engine/core.py`、`indices.py`、`validator.py` |
| `相关文件/接口/openapi.json` | 仓库根目录 `openapi.json` |
| `相关文件/测试/*.py` | 仓库根目录同名测试 |

- **只看界面**：直接打开 `卡牌UI/预览/Diplomat-行动卡版.html`；若浏览器限制本地资源，请在原仓库 `UI/` 不变的前提下用 `python -m http.server` 起静态服务。
- **跑完整流程**：仍从原仓库根目录双击 `启动试玩.bat`（后端 `api.py` + `UI/` 静态服务），正式入口是 `UI/play.html` 开始的页面链。
- **改完卡牌数据后**：dev 端刷新即可；单文件版需在 `frontend/` 重跑构建，再取新的 `Diplomat-单文件版.html` 覆盖本目录的预览文件。

## 五、本次改版关键口径（速览）

1. 7 张卡分 4 组（报价 / 信息 / 承诺 / 姿态），一手只能出一张卡，取消行动点钻石与多选。
2. 表明立场 → 普通报价板；条件交换 → 交换模式报价板（顶部实时回显让步/索取）；最终方案 → 普通报价板终局提交；其余四张不走报价板，直接提交。
3. 条件交换新增独立 `asks`，「我方改条款 = 让步，其他席位改条款 = 索取」，至少各一条才能提交。
4. 新增 `silence` 动作类型（战略沉默），合法但不产生新版本、不占过渡次数。
5. 除「宣布退出」外，所有谈判行动都必须挂行动卡。

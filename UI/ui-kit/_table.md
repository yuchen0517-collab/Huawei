| # | 组件 | 分组 | 选择器 | 状态 | 来源 |
|---|---|---|---|---|---|
| `01` | 设计令牌 | 基础层 | `:root` | 暗色唯一主题 | —（全站共用） |
| `02` | 基础重置与排版 | 基础层 | `html / body / .svg-defs / .grain` | — | —（全站共用） |
| `03` | 基础控件 · 按钮族 | 基础层 | `.icon-button / .outline-button / .solid-button / .secondary-button / .collapse-button` | 默认 · hover · disabled | —（被顶栏/侧栏/弹窗/签署板共用） |
| `04` | 页面骨架 · 三栏栅格 | 骨架 | `.app-shell / .workspace / .side-panel / .main-stage` | 展开 · 策略栏收起 (.strategy-collapsed) | NegotiationApp.js |
| `05` | Path B 对接层 | 骨架 | `.main-stage` | — | — |
| `06` | 侧栏收起 | 骨架 | `.workspace.strategy-collapsed .strategy-panel` | 收起态 | NegotiationApp.js |
| `07` | 隐藏滚动条 | 基础层 | `.side-panel` | — | — |
| `08` | 顶栏 · 品牌 / 全局操作 | 顶栏 | `.topbar / .brand-zone / .top-actions` | 默认 · 突发事件有红点 | Topbar.js |
| `09` | 顶栏中段 · 轮次 + 议题 | 顶栏 | `.topicbar / .topicbar-center / .round-status` | 默认 | Topicbar.js |
| `10` | 策略卡区 · 容器 | 策略卡 | `.strategy-cards / .hand-footer` | 默认 | StrategyPanel.js |
| `11` | 策略卡区 · 去外框 | 策略卡 | `.strategy-panel` | 默认 | StrategyPanel.js |
| `12` | 策略卡 · 双列叠牌 | 策略卡 | `.strategy-card / .sc-col` | ready · selected · cooldown · used · focus-visible | StrategyPanel.js |
| `13` | 悬停浮层 · 卡牌详情 | 策略卡 | `.card-detail / .cd-*` | 关闭 · 打开 (.is-on) · 左侧弹出 (.is-left) | StrategyPanel.js |
| `14` | 提交中 loader | 行动与对话 | `.submit-loader` | idle · loading · readonly · flash | StrategyPanel.js |
| `15` | 行动条 | 行动与对话 | `.action-bar / .action-bar-btn` | 默认 · 选中 (aria-pressed) · 主按钮 (.is-primary) | ActionBar.js |
| `16` | 顾问建议面板 | 态势 | `.coach-panel / .coach-item` | 收起 · 展开 · 空态 · 重试 · 过期 (.stale) | CoachPanel.js |
| `17` | 中栏对话流 | 行动与对话 | `.dialogue-scroll / .speech` | 他人发言 · 我方发言 (.self-speech) · 系统提示 (.system-speech) · 待表态条 (.status-strip / .urgent) | DialogueStage.js |
| `18` | 右侧态势栏 · 容器 | 态势 | `.situation-panel` | 默认 | SituationPanel.js |
| `19` | 态势栏 · 折叠模块 / 指标 / 关系矩阵 | 态势 | `.fold-section / .metric / .opponent-situation / .rel-matrix` | 折叠 close · 展开 open · 指标 up/down/flat · 关系矩阵空态 | SituationPanel.js |
| `20` | 错误横幅 | 反馈 | `.error-banner / .eb-*` | error · warn | ErrorBanner.js |
| `21` | 弹窗 · 壳 | 浮层与弹窗 | `.modal-overlay / .modal-card` | 关闭 · 打开 (.open) | Modal.js |
| `22` | 报价板主按钮 | 浮层与弹窗 | `.fx-submit / .modal-note` | 默认 · 提交中 (.ld) · 成功 (.ok) | ClauseBoard.js |
| `23` | 战报弹窗内容 | 浮层与弹窗 | `.report-hero / .report-stats / .report-log / .endgame-tone` | tone-gold · tone-amber · tone-neutral · tone-danger | content.js · ReportContent |
| `24` | 谈判树抽屉 | 浮层与弹窗 | `#treeDrawer / .tree-node-card / .drawer-backdrop` | 关闭 · 打开 (.open) · 当前节点 (.node-current) | Drawer.js · TreeContent |
| `25` | 协议签署板 | 浮层与弹窗 | `.clause-board / .cb-*` | 默认 · 输入脏标记 ([data-dirty]) | ClauseBoard.js |
| `26` | 报价板弹窗 | 浮层与弹窗 | `.quote-board / .quote-row / .quote-status` | decided · pending · open · changed | content.js · 报价板 |
| `27` | 报价悬浮球 | 反馈 | `.report-fab / .fab-*` | 待机 · hover · 按下 (.pressed) · 拖动 (.dragging) · 谈判树打开时隐藏 | DialogueStage.js · ReportFab |
| `28` | 轻提示 | 反馈 | `.toast` | 隐藏 · 显示 (.show) | Toast.js |
| `29` | 辅助弹窗内容 | 浮层与弹窗 | `.intel-list / .channel-room / .event-log` | 默认 · 空态 (.event-log-empty) | content.js · OpponentIntel / Channel / EventLog |
| `30` | Glide Select 下拉 | 悬浮件 | `.glide-select / .glide-select__menu` | 关闭 · 打开 (data-state=open) · 选中 (aria-selected) · 禁用 | GlideSelect.js |
| `31` | 自动演示角标 | 反馈 | `.demo-badge` | 默认 · focus-visible | app.js · demo |
| `32` | 突发事件卡 | 浮层与弹窗 | `.ec-overlay / .ec-*` | 默认 | app.js · 事件卡 |
| `33` | 索引对象 · 席位条 | 行动与对话 | `#targetBar / .target-tab / .speech-target` | 默认 · 选中 (.active) · cooldown · used | app.js renderTargetBar + index-object.js |
| `35` | 顶栏工具组 · 角色卡 / 手册 | 顶栏 | `.brand-tools / .brand-tool / .bm-overlay` | 宽屏（带文字） · ≤720px（只留图标） · 浮层打开 (.open) | topbar-tools.js |
| `37` | 对方态势 · 席位列（可展开头像组） | 态势 | `.oa-group / .oa-avatar / .oa-name` | 叠起 · 散开 ([data-expanded=true]) · 选中 (aria-pressed) · 多于 4 方 (+N) | app.js Mo() + opponent-avatars.js |
| `38` | 外交渠道 · 非正式沟通（暗线） | 态势 | `.ic-card / .ic-quota / .ic-layer / .ic-frame` | 可打开 · 已结束（只留回看） · 无席位（禁用） · 浮层：整屏 iframe / 载入中 / 兜底关闭 | app.js ko() + informal-channel.js |
| `39` | 多边报价板 · 席位并排 | 浮层与弹窗 | `.mq-matrix / .mq-seat / .mq-cell / .mq-legend` | 多边：N 席并排 · 窄屏：收起单列 · 双边：不出现 | ClauseBoard.js + multiparty-quote.js |
| `40` | 暗线邀请 · 下滑提示条 | 反馈 | `.ib-stack / .ib-item / .ib-main / .ib-close` | 单条（滑入） · 多条叠放（最多 3 条） · 收起 (.is-leaving) · 窄屏收窄 · 国旗缺失（首字圆） | invite-badge.js |
| `41` | 顶栏 · 朗读（开关 / 语速）+ 气泡原位标记 | 顶栏 | `.voice-toggle-wrap / .voice-rate / .voice-rate-menu / .speech.is-reading` | 关 · 开（待播） · 正在朗读 · 语速面板 · 不可用（无中文音色） | voice-control.js |

未上屏（放在 `unused/`，页面不加载）：
- `unused/34-role-card/34-role-card.css` — 页面已不加载（role-card.js 已下线，改由开场角色卡 iframe 承担）
- `unused/36-server-integration/36-server-integration.css` — 页面与 JS 都没引用这份样式

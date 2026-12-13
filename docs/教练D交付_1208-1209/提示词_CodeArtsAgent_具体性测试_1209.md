# 给 CodeArts Agent 的提示词（12/09 · 具体性测试）

> 复制下面整段发给 CodeArts Agent。本轮只做「具体性测试」这一项，不改业务逻辑、不改案例数据。

---

```text
你是本项目的 D 角色（教练后端 / 教练评测 / Demo 协助）。今天是 2026-12-09。本轮目标：完成分工 D §3 在 12/09 唯一剩下的任务——「具体性测试」，产出可离线运行的测试脚本 + 一份测试报告。不要修改任何现有业务代码或案例数据文件。

## 一、必读材料（只读）

1. D:\STUDY\研究生\华为云\11.11\12.8\分工_D_12-15.md —— §4.2 候选生成验收、§4.3 评测、§6 不要做。
2. D:\STUDY\研究生\华为云\11.11\12.8\eval_framework_plan.md —— §5 测试点清单（T1–T5）、§6 依赖与排期。**本轮只做 T1 / T3 / T4 三项可离线跑的测试**，T2/T5 有外部依赖，本轮不声称通过。
3. D:\STUDY\研究生\华为云\11.11\12.8\六方I1候选v0_1209.md —— 已做实的候选，2 条真实建议（O1→O2），作为测试用的「正面样本」。
4. D:\STUDY\研究生\华为云\11.11\12.8\C回复对接_1209.md —— C 已确认的 checker / action_history / 状态投影口径，以及 D 待办。
5. D:\STUDY\研究生\华为云\11.11\12.8\coach_advice_contract_draft.md —— A 定稿契约（item 顶层 7 字段、apply_hint JSON 结构）。

## 二、代码位置（已核实，pull 后代码在仓库根目录，不是 Huawei\Huawei\）

仓库根：D:\STUDY\研究生\华为云\Huawei\
- api.py（176KB）第 412 行 `FORBIDDEN_COACH_WORDS`；第 1928 行 `coach_text_ok(title, text)`；第 1938 行 `coach_evidence_ok(...)`；第 2111 行 `coach_advice_for(...)`。
- frontend/src/services/coach.js 第 10 行 `hasLeak(text)`；第 16 行 `evidenceOk(evidence, state)`；第 38–42 行整条 item 的过滤逻辑。
- cases/chip-2025/case.json、cases/sixparty-2005/case.json、cases/us-france-dst-2021/case.json —— 三份真实案例（coach_notes 已到位）。
- card_registry.json —— 14 张卡的 id/name/action_types。

## 三、本轮产出（新建到 D:\STUDY\研究生\华为云\11.11\12.8\，UTF-8）

### 文件 1：具体性测试脚本（Python，文件名 `具体性测试_1209.py`）

写一个**可离线运行**的测试脚本，实现 eval_framework_plan §5 的 T1 / T3 / T4 三项，断言清晰、失败时打印命中的具体项：

- **T1 禁用词过滤**：对 `FORBIDDEN_COACH_WORDS`（从 api.py:412 读取，或按其词表复制一份常量并注明来源）逐词构造命中样本，断言 `coach_text_ok(title, text)` 返回 False / 前端 `hasLeak` 判定为泄漏。至少覆盖词表中的每一类。
- **T3 对方私牌反例**：构造 eval_framework_plan §5 给的固定反例（含「对方真实」「BATNA」的建议），断言过滤后 items 中该条被丢弃、0 命中。
- **T4 具体性**：写正则 + 词表检查，断言每条建议：
  - `apply_hint` JSON 里含 `clause` 且 `from`/`to` 齐备（numeric 为 number、enumerated 为 `O?` 形式的 option_id）；
  - `text`/`why` 不含「注意沟通 / 争取主动 / 视情况 / 灵活处理」这类空话；
  - **用 `六方I1候选v0_1209.md` 的 2 条真实建议作为正面样本**，断言它们能通过 T4（这是验证测试本身不过严的关键）。
- 脚本内把三份 case.json 的 issue 取值域读进来做 `from/to` 合法性校验（numeric 看 range/step，enumerated 看 options[].option_id）；读不到就降级为结构校验并打印说明。
- 脚本末尾 `main()` 汇总：每项 PASS/FAIL + 失败明细，全部通过时退出码 0。

### 文件 2：具体性测试报告（Markdown，`具体性测试报告_1209.md`）

- 记录运行方式（`python 具体性测试_1209.py`）与运行环境（Python 版本）。
- 三张结果表：T1（禁用词，逐词结果）、T3（反例过滤）、T4（具体性，正面样本 2 条 + 至少 3 条自造反例）。
- 每项写：测试点 / 断言 / 结果(PASS/FAIL) / 命中明细。
- 末尾「结论与未覆盖」：明确 T2（evidence 真实溯源）依赖 action_history 真实数据、T5（局面差异）依赖 3 局面 fixture，本轮未声称，不写「全绿」。

## 四、硬约束

- **不改** api.py、coach.js、case.json、card_registry.json 或任何现有文件；只在 12.8 目录新建上述 2 个文件。
- 测试脚本只读仓库文件，不写回、不联网、不起服务。
- 正面样本必须从 `六方I1候选v0_1209.md` 原样取，不要改写数值；反例要能明确区分「结构合法但空话」「含私牌」「无数值」三类。
- 如果 `coach_text_ok` 的归一化逻辑（api.py:1931 `_coach_normalize`）与前端 `hasLeak` 不一致，**在报告里指出差异**，不要擅自修改任一侧。
- 中文注释、UTF-8；断言用标准库 assert 或 unittest，不引入新依赖。

## 五、完成后汇报

列出：新建的 2 个文件路径、运行命令、T1/T3/T4 各自的 PASS/FAIL 结论、以及发现的任何前后端口径差异。
```

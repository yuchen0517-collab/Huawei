"""RulesEngine 门面：唯一的行动提交入口与状态导出入口。"""

from __future__ import annotations

import json
from copy import deepcopy
from typing import List, Optional, Tuple

from .indices import (
    apply_effects,
    initial_indices,
    replay_indices,
)
from .endings import HARD_REDLINE_PREFIX
from .state import NegotiationState, Offer
from .terminal import (
    TERMINAL_LABELS,
    TERMINAL_TYPES,
    build_terminal,
    coverage,
    determine_terminal_type,
    evaluate,
    max_rounds_for,
)
from .validator import (
    OFFER_ACTIONS,
    apply_patch,
    clause_map,
    clause_names,
    effective_plan,
    is_redline_violation,
    is_soft_redline_violation,
    latest_offer,
    option_value,
    party_ids,
    validate_action,
)


def load_scenario(path: str) -> dict:
    with open(path, "r", encoding="utf-8") as handle:
        return json.load(handle)


class IllegalDebriefAccess(Exception):
    """未终局或未显式授权时请求复盘态上帝视角。

    对应设计说明书表 14 的可见性状态机：
    生成 → 仅系统 / 对战 → 保密态 / 复盘 → 揭晓。
    只有对局进入 `status == "ended"` 且调用方显式提供 requester 时，
    才允许打开揭晓开关；其余情况一律抛本异常。
    """


class RulesEngine:
    def __init__(self, scenario: dict, session_id: str = "demo-session"):
        self.scenario = scenario
        self.session_id = session_id

        parties = scenario.get("parties", [])
        private = {}
        if isinstance(parties, list):
            for party in parties:
                private[party["id"]] = deepcopy(party.get("private") or {})
        else:
            private = {party: {} for party in parties}

        self.state = NegotiationState(
            session_id=session_id,
            scenario_id=scenario.get("scenario_id", "unknown"),
            round=1,
            phase="opening",
            current_version=0,
            offers=[],
            agreement=None,
            open_issues=list(clause_names(scenario)),
            action_points=int(scenario.get("action_points_per_round", 3)),
            public_events=[],
            private_state_by_party=private,
            status="active",
            terminal=None,
            indices=initial_indices(scenario),
            behavior_log=[],
            seen_action_ids=[],
            rounds_without_offer=0,
            final_offer_declared_by={party: None for party in party_ids(scenario)},
        )

    # ------------------------------------------------------------------
    # 行动提交
    # ------------------------------------------------------------------
    def submit_action(
        self, action: dict
    ) -> Tuple[bool, Optional[str], str, list]:
        # v2 由 A 的场景覆盖层显式启用；C 的 v1/v1.1 场景保持原有规则与错误码。
        if self.scenario.get("action_contract_version") == 2 or self.scenario.get("clause_roles"):
            from negotiation_rules import check_card_action

            ok, code, message = check_card_action(action, self.state, self.scenario)
            if not ok:
                return False, code, message, []

        ok, code, message = validate_action(action, self.state, self.scenario)
        if not ok:
            return False, code, message, []

        action_type = action["action_type"]
        actor = action["actor"]
        patch = action["offer_patch"]
        base_plan = effective_plan(self.state, self.scenario)

        if action_type == "accept":
            new_plan = self._agreement_plan(actor)
        else:
            new_plan = apply_patch(base_plan, patch)

        events: List[dict] = []

        is_offer = action_type in OFFER_ACTIONS
        version = self.state.current_version + (1 if is_offer else 0)

        self.state.public_events.append(
            {
                "event_id": self.state.next_event_id(),
                "type": "action",
                "round": int(self.state.round),
                "action_id": action["action_id"],
                "actor": actor,
                "action_type": action_type,
                "card_id": action["card_id"],
                "offer_patch": deepcopy(patch),
                "conditions": deepcopy(action["conditions"]),
                "expected_effect": action["expected_effect"],
                "public_message": action["public_message"],
                "version": version,
                # 行动卡 12·17：公开账本保留卡牌载荷与索取，供试探记录、
                # 条件交换的 asks 账本和前端展示回溯。
                "card_payload": deepcopy(action.get("card_payload")),
                "asks": deepcopy(action.get("asks") or []),
                # 12/10 阶段二（冻结单 §4）：公开定向发言对象；None = 对全场。
                # 只进公开行动账本，不参与条款、红线、投票或终止判定。
                "target_party_id": action.get("target_party_id"),
            }
        )
        events.append(self.state.public_events[-1])

        if is_offer:
            previous = latest_offer(self.state, actor)
            clauses = deepcopy(previous.clauses) if previous else {}
            for name, entry in patch.items():
                clauses[name] = {
                    "option": entry["option"],
                    "note": entry.get("note", ""),
                }
            self.state.offers.append(
                Offer(
                    action_id=action["action_id"],
                    actor=actor,
                    version=version,
                    clauses=clauses,
                    created_round=int(self.state.round),
                    kind=action_type,
                    conditions=deepcopy(action["conditions"]),
                )
            )
            self.state.current_version = version

        if action_type == "final_offer":
            self.state.final_offer_declared_by[actor] = version
            event = {
                "event_id": self.state.next_event_id(),
                "type": "final_offer_declared",
                "round": int(self.state.round),
                "party": actor,
                "version": version,
            }
            self.state.public_events.append(event)
            events.append(event)

        effect_events, _entry = apply_effects(
            self.state,
            self.scenario,
            action,
            base_plan,
            new_plan,
        )
        events.extend(effect_events)

        self.state.action_points -= 1
        self.state.seen_action_ids.append(action["action_id"])

        if is_offer:
            self._refresh_open_issues()
            self.state.rounds_without_offer = 0

        if action_type in ("offer", "counter_offer", "conditional_exchange"):
            self.state.phase = "bargaining"
        elif action_type == "final_offer":
            self.state.phase = "closing"

        if action_type == "accept":
            self._seal_agreement(actor, action["action_id"], action["conditions"])
            covered, missing = coverage(self.state.agreement.clauses, self.scenario)
            if not missing:
                terminal_type = "FULL_AGREEMENT"
            else:
                rules = self.scenario.get("terminal_rules", {}) or {}
                # 场景禁止部分协议时不得判 PARTIAL_AGREEMENT；与
                # determine_terminal_type 保持一致改判 DEADLOCK，
                # agreement 对象保留在 state 中供审计回看。
                # validator 已先行拦截（requires_full + open_issues 非空时返回
                # AGREEMENT_HAS_OPEN_ISSUES），此处为状态被外部篡改时的兜底。
                terminal_type = (
                    "PARTIAL_AGREEMENT"
                    if rules.get("partial_agreement_allowed", True) is not False
                    else "DEADLOCK"
                )
            terminal_event = self._record_terminal(terminal_type)
            if terminal_event:
                events.append(terminal_event)
        elif action_type == "walk_away":
            terminal_event = self._record_terminal("WITHDRAWAL")
            if terminal_event:
                events.append(terminal_event)

        return True, None, "ok", events

    # ------------------------------------------------------------------
    # 回合推进与结束
    # ------------------------------------------------------------------
    def next_round(self) -> dict:
        if self.state.status == "ended":
            return {
                "round": self.state.round,
                "phase": self.state.phase,
                "rounds_without_offer": self.state.rounds_without_offer,
                "terminal": deepcopy(self.state.terminal),
            }

        parties_without_new_version = {
            party
            for party in party_ids(self.scenario)
            if not any(
                offer.actor == party and offer.created_round == self.state.round
                for offer in self.state.offers
            )
        }
        if len(parties_without_new_version) == len(party_ids(self.scenario)):
            self.state.rounds_without_offer += 1
        else:
            self.state.rounds_without_offer = 0

        self.state.round += 1
        self.state.action_points = int(
            self.scenario.get("action_points_per_round", 3)
        )
        declared = any(
            value is not None
            for value in self.state.final_offer_declared_by.values()
        )
        if declared:
            self.state.phase = "closing"
        elif self.state.offers:
            self.state.phase = "bargaining"
        else:
            self.state.phase = "opening"

        self.state.public_events.append(
            {
                "event_id": self.state.next_event_id(),
                "type": "round_advanced",
                "round": int(self.state.round),
                "rounds_without_offer": self.state.rounds_without_offer,
            }
        )

        terminal_type = None
        if int(self.state.rounds_without_offer) >= int(
            self.scenario.get("deadlock_rounds", 2)
        ):
            terminal_type = "DEADLOCK"
        elif int(self.state.round) > max_rounds_for(self.scenario):
            terminal_type = "ROUNDS_EXHAUSTED"

        if terminal_type:
            self._record_terminal(terminal_type)

        return {
            "round": self.state.round,
            "phase": self.state.phase,
            "rounds_without_offer": self.state.rounds_without_offer,
            "terminal": deepcopy(self.state.terminal),
        }

    def finish(self, terminal_type: Optional[str] = None) -> dict:
        if self.state.status == "ended" and self.state.terminal:
            return deepcopy(self.state.terminal)

        if terminal_type is None:
            resolved = determine_terminal_type(self.state, self.scenario)
            if resolved is None:
                if self.state.offers:
                    self._seal_partial_agreement()
                    resolved = determine_terminal_type(self.state, self.scenario)
                else:
                    resolved = "DEADLOCK"
        else:
            resolved = terminal_type
            if resolved in ("FULL_AGREEMENT", "PARTIAL_AGREEMENT"):
                if self.state.agreement is None and self.state.offers:
                    self._seal_partial_agreement()
            # 场景禁止部分协议时，显式指定 PARTIAL_AGREEMENT 也不得生效；
            # 与 determine_terminal_type / accept 分支保持同一口径。
            if resolved == "PARTIAL_AGREEMENT":
                rules = self.scenario.get("terminal_rules", {}) or {}
                if rules.get("partial_agreement_allowed", True) is False:
                    resolved = "DEADLOCK"

        self._record_terminal(resolved)
        return deepcopy(self.state.terminal)

    # ------------------------------------------------------------------
    # 查询与导出
    # ------------------------------------------------------------------
    def public_state(self, viewer: str = "") -> dict:
        return self.state.to_public_dict(viewer)

    def evaluate(self, viewer: str = "") -> dict:
        """内部全量评价。**禁止直接对外返回**。

        viewer 为空时 `batna_comparison` 返回双方 BATNA 真值与 net_gain，
        而 `net_gain = achieved - batna`、`achieved` 是公开指数，等价于
        把对方底牌交出去（R2）。
        对外给玩家看的评价**唯一**出口是
        `load_scenario_bridge.evaluate_for(engine, viewer)`：它先用本方法取
        全量六字段，再按 viewer 裁剪他方 `batna / net_gain / better_than_batna`。
        """
        return evaluate(self.state, self.scenario, viewer)

    def debrief_state(self, requester: str = "") -> dict:
        """复盘态上帝视角。仅当 `status == "ended"` 时可用；否则抛 IllegalDebriefAccess。

        这是打开可见性开关的**唯一**入口，对应设计说明书表 14 的「复盘→揭晓」。
        - 未终局即调用 → `IllegalDebriefAccess`；
        - 未显式提供 requester → `IllegalDebriefAccess`（复盘必须有人负责授权）；
        - 终局且显式授权 → 返回含双方 private 的全量视图，并带
          `"visibility": "debrief"` 标记，与存档用的 `"_visibility": "god_view"` 区分。

        本方法只读：不写 behavior_log、不追加 public_events、不修改任何状态。
        """
        if self.state.status != "ended":
            raise IllegalDebriefAccess(
                "复盘态仅在终局后开放："
                f"当前 status={self.state.status!r}，round={self.state.round}。"
            )
        if not requester:
            raise IllegalDebriefAccess(
                "复盘解锁必须显式指定 requester（裁判 / 复盘主持人），"
                "不得由终局自动放开。"
            )
        data = self.state.to_archive_dict()
        data["visibility"] = "debrief"
        data["requester"] = requester
        return data

    def replay(self) -> dict:
        start = initial_indices(self.scenario)
        replayed = replay_indices(self.state.public_events, start)
        return {
            "consistent": replayed == self.state.indices,
            "replayed": replayed,
            "current": deepcopy(self.state.indices),
        }

    def dump(self, path: str) -> None:
        with open(path, "w", encoding="utf-8") as handle:
            json.dump(self.state.to_archive_dict(), handle, ensure_ascii=False, indent=2)

    # ------------------------------------------------------------------
    # 内部状态推进
    # ------------------------------------------------------------------
    def _refresh_open_issues(self) -> None:
        parties = party_ids(self.scenario)
        latest = {party: latest_offer(self.state, party) for party in parties}
        open_issues = []
        for name in clause_names(self.scenario):
            stated = [
                offer.clauses[name]["option"]
                for offer in latest.values()
                if offer and name in offer.clauses
            ]
            if not stated:
                open_issues.append(name)  # 双方都未表态
            elif len(stated) == len(parties) and any(
                option != stated[0] for option in stated[1:]
            ):
                open_issues.append(name)  # 双方都已表态但取值冲突
            # 只有一方表态：视为对方暂未反对，不列为未决
        self.state.open_issues = open_issues

    def _other_party(self, actor: str) -> Optional[str]:
        others = [party for party in party_ids(self.scenario) if party != actor]
        return others[0] if others else None

    def _party_offers_by_version(self) -> List[Tuple[str, Offer]]:
        """全部参与方的最新报价，按版本升序（后出价覆盖先出价）。

        同版本时按场景 parties 顺序稳定排序，保证结果可复现。
        """
        items = []
        for order, party in enumerate(party_ids(self.scenario)):
            offer = latest_offer(self.state, party)
            if offer is not None:
                items.append((int(offer.version), order, party, offer))
        items.sort(key=lambda item: (item[0], item[1]))
        return [(party, offer) for _version, _order, party, offer in items]

    def _agreement_plan(self, actor: str) -> dict:
        plan = effective_plan(self.state, self.scenario)
        parties = party_ids(self.scenario)

        if len(parties) <= 2:
            # 两方场景保持原有语义（先本方、后对方，对方覆盖本方），
            # 保证既有回归逐字段不变。
            mine = latest_offer(self.state, actor)
            counterpart = self._other_party(actor)
            theirs = latest_offer(self.state, counterpart) if counterpart else None

            if mine:
                for name, entry in mine.clauses.items():
                    plan[name] = deepcopy(entry)
            if theirs:
                for name, entry in theirs.clauses.items():
                    plan[name] = deepcopy(entry)
            return plan

        # 三方及以上：合并全部已出价参与方，按报价版本先后覆盖。
        # 原实现只取 _other_party(actor) 一方，第三方的条款被整体丢弃，
        # 导致 coverage 假性达标（M2 多边退化）。
        for _party, offer in self._party_offers_by_version():
            for name, entry in offer.clauses.items():
                plan[name] = deepcopy(entry)
        return plan

    def _seal_agreement(self, actor: str, action_id: str, conditions: list) -> None:
        plan = self._agreement_plan(actor)
        merged_conditions: List[str] = []
        for text in list(conditions):
            if text not in merged_conditions:
                merged_conditions.append(text)

        parties = party_ids(self.scenario)
        if len(parties) <= 2:
            ordered = [self._other_party(actor), actor]
        else:
            # 三方及以上：按报价版本顺序收集全部已出价方，接受方条件后置。
            ordered = [party for party, _offer in self._party_offers_by_version()]
            ordered = [party for party in ordered if party != actor] + [actor]

        for party in ordered:
            offer = latest_offer(self.state, party) if party else None
            if not offer:
                continue
            for text in offer.conditions:
                if text not in merged_conditions:
                    merged_conditions.append(text)

        self.state.agreement = Offer(
            action_id=action_id,
            actor=actor,
            version=self.state.current_version,
            clauses=deepcopy(plan),
            created_round=int(self.state.round),
            kind="agreement",
            conditions=merged_conditions,
        )
        self.state.open_issues = []

    def _seal_partial_agreement(self) -> None:
        plan = effective_plan(self.state, self.scenario)
        covered = set()
        conditions: List[str] = []
        for party in party_ids(self.scenario):
            offer = latest_offer(self.state, party)
            if not offer:
                continue
            covered.update(offer.clauses.keys())
            for text in offer.conditions:
                if text not in conditions:
                    conditions.append(text)

        clauses = {name: deepcopy(plan[name]) for name in covered if name in plan}
        if not clauses:
            return

        self.state.agreement = Offer(
            action_id="finish-agreement",
            actor="",
            version=self.state.current_version,
            clauses=clauses,
            created_round=int(self.state.round),
            kind="agreement",
            conditions=conditions,
        )
        self.state.open_issues = [
            name for name in clause_names(self.scenario) if name not in clauses
        ]

    def _scan_redlines(self) -> bool:
        """多边终局时扫描协议条款是否触碰任一方红线，并写运行时 flag。

        冻结口径（12/09，C 侧）：
        - 硬红线**严格越界**（``<`` / ``>``，边界值 ``==`` 不算越界）→ 置
          ``redline_breached`` 与 ``redline_breached__<party>``，终局改判 WITHDRAWAL；
        - 软红线只置 ``redline_soft_touched``，不改终局、不改 ending_id；
        - 仅多边（>2 方）启用，双边旧链一字不动，避免改变既有终局语义。

        12/12 并入：本方法在 A 的集成版里缺失（``validator.redline_violations`` 的
        import 残留可证），导致「协议踩了别方硬红线仍判 FULL_AGREEMENT」。
        出价路径只校验出价方自己的红线（``validate_action`` 传 ``parties=(actor,)``），
        对别方的越界必须靠这里兜底。

        12/12 收口：**已签署最终协议的席位不再触发改判**。签署即接受——该方既然在
        ``signatures`` 里，就不该再由引擎替它「退出」；否则条款表决的 E07/E08/E09
        （维持现状 / 部分通过）在六方局里永远打不出来。未签或没签的席位照旧改判
        WITHDRAWAL，C 的原始语义（协议踩红线 → 退出）仍然生效。

        返回是否命中硬红线。
        """
        parties = party_ids(self.scenario)
        if len(parties) <= 2:
            return False
        agreement = self.state.agreement
        clauses = getattr(agreement, "clauses", None) if agreement is not None else None
        if not isinstance(clauses, dict) or not clauses:
            return False
        scenario_clauses = clause_map(self.scenario)
        signatures = getattr(self.state, "signatures", None)
        signed = set(signatures) if isinstance(signatures, dict) else set()
        flags = self.state.flags
        hard = False
        soft = False
        for name, entry in clauses.items():
            clause = scenario_clauses.get(name)
            if clause is None:
                continue
            option = option_value(entry)
            for party in parties:
                if party in signed:
                    continue
                if is_redline_violation(clause, option, party):
                    hard = True
                    flag = f"{HARD_REDLINE_PREFIX}{party}"
                    if flag not in flags:
                        flags.append(flag)
                elif is_soft_redline_violation(clause, option, party):
                    soft = True
        if hard and "redline_breached" not in flags:
            flags.append("redline_breached")
        if soft and "redline_soft_touched" not in flags:
            flags.append("redline_soft_touched")
        return hard

    def _record_terminal(self, terminal_type: str) -> Optional[dict]:
        # 硬红线优先于协议结论：无论投票/接受算出什么终局，一律改判退出。
        if self._scan_redlines():
            terminal_type = "WITHDRAWAL"
        self.state.status = "ended"
        self.state.phase = "ended"
        terminal = build_terminal(self.state, self.scenario, terminal_type)
        self.state.terminal = terminal
        event = {
            "event_id": self.state.next_event_id(),
            "type": "terminal",
            "round": int(self.state.round),
            "terminal_type": terminal_type,
        }
        self.state.public_events.append(event)
        return event

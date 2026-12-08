// 本文件由 scripts/_capture-demo.mjs 自动生成，请勿手改。
// 由离线规则引擎真实跑出的一局，逐手录下 /state 与 /debrief；回放不调用模型，也不连后端。
export const REPLAY = {
  "version": 1,
  "capturedAt": "2026-11-24T04:34:04.152Z",
  "topic": "中美先进计算芯片出口管制与关键矿产交换",
  "mode": "offline-replay",
  "note": "由离线规则引擎真实跑出的一局，逐手录下 /state 与 /debrief；回放不调用模型，也不连后端。",
  "initial": {
    "session_id": "3ec44bf6-6c12-402e-b63d-9057c7e9cc62",
    "round": 1,
    "phase": "opening",
    "my_offer": {
      "version": 0,
      "offers": {}
    },
    "opponent_offer": {
      "version": 0,
      "offers": {}
    },
    "open_issues": [
      "芯片算力门槛",
      "第三国再出口限制",
      "关键矿产出口安排",
      "协议退出与救济安排"
    ],
    "action_history": [],
    "status": "active",
    "mode": "offline",
    "clauses": [
      {
        "name": "芯片算力门槛",
        "type": "numeric",
        "unit": "TFLOPS(FP16)",
        "range": {
          "min": 100,
          "max": 5000,
          "step": 100
        },
        "options": null,
        "option_labels": null,
        "initial": 1150
      },
      {
        "name": "第三国再出口限制",
        "type": "enum",
        "unit": "",
        "range": null,
        "options": [
          "O1",
          "O2",
          "O3",
          "O4"
        ],
        "option_labels": {
          "O1": "仅需终端用户声明",
          "O2": "仅对实体清单对象要求许可",
          "O3": "第三国再出口一律事前许可",
          "O4": "禁止经第三国转口"
        },
        "initial": "O1"
      },
      {
        "name": "关键矿产出口安排",
        "type": "enum",
        "unit": "",
        "range": null,
        "options": [
          "O1",
          "O2",
          "O3",
          "O4"
        ],
        "option_labels": {
          "O1": "维持现行出口许可制度",
          "O2": "对民用终端设 30 天快速通道",
          "O3": "设年度配额并接受第三方核查",
          "O4": "取消出口许可"
        },
        "initial": "O1"
      },
      {
        "name": "协议退出与救济安排",
        "type": "enum",
        "unit": "",
        "range": null,
        "options": [
          "O1",
          "O2",
          "O3",
          "O4"
        ],
        "option_labels": {
          "O1": "违约方限期整改并补偿损失",
          "O2": "双方协商延长履约期",
          "O3": "提交第三方仲裁",
          "O4": "单方暂停履行并退出协议"
        },
        "initial": "O1"
      }
    ],
    "version": 0,
    "action_points": 5,
    "action_points_per_round": 5,
    "action_points_left": 5,
    "coach_advice": {
      "status": "pending",
      "basis_round": 1,
      "basis_version": 0,
      "generated_at": null,
      "items": [],
      "fail_reason": null
    },
    "available_cards": [
      {
        "id": "anchor_offer",
        "name": "锚定报价",
        "family": "shaping",
        "quote_board": true,
        "available": true,
        "state": "ready",
        "reason": "",
        "target_clause": null
      },
      {
        "id": "conditional_concession",
        "name": "条件让步",
        "family": "shaping",
        "quote_board": true,
        "available": true,
        "state": "ready",
        "reason": "",
        "target_clause": null
      },
      {
        "id": "issue_bundle",
        "name": "议题捆绑",
        "family": "shaping",
        "quote_board": true,
        "available": true,
        "state": "ready",
        "reason": "",
        "target_clause": null
      },
      {
        "id": "issue_split",
        "name": "分拆议题",
        "family": "shaping",
        "quote_board": true,
        "available": true,
        "state": "ready",
        "reason": "",
        "target_clause": null
      },
      {
        "id": "effective_condition",
        "name": "附加生效条件",
        "family": "clause_control",
        "quote_board": true,
        "available": true,
        "state": "ready",
        "reason": "",
        "target_clause": "第三国再出口限制"
      },
      {
        "id": "performance_node",
        "name": "设置履约节点",
        "family": "clause_control",
        "quote_board": true,
        "available": true,
        "state": "ready",
        "reason": "",
        "target_clause": "关键矿产出口安排"
      },
      {
        "id": "exit_clause",
        "name": "加入退出条款",
        "family": "clause_control",
        "quote_board": true,
        "available": true,
        "state": "ready",
        "reason": "",
        "target_clause": "协议退出与救济安排"
      },
      {
        "id": "final_offer",
        "name": "最后报价",
        "family": "closing",
        "quote_board": true,
        "available": true,
        "state": "ready",
        "reason": "",
        "target_clause": null
      },
      {
        "id": "probe_priority",
        "name": "探询优先级",
        "family": "info",
        "quote_board": false,
        "available": true,
        "state": "ready",
        "reason": "",
        "target_clause": null
      },
      {
        "id": "demand_basis",
        "name": "要求依据",
        "family": "info",
        "quote_board": false,
        "available": true,
        "state": "ready",
        "reason": "",
        "target_clause": null
      },
      {
        "id": "verify_capacity",
        "name": "核查履约能力",
        "family": "info",
        "quote_board": false,
        "available": true,
        "state": "ready",
        "reason": "",
        "target_clause": null
      },
      {
        "id": "adjourn",
        "name": "暂时休会",
        "family": "procedure",
        "quote_board": false,
        "available": true,
        "state": "ready",
        "reason": "",
        "target_clause": null
      },
      {
        "id": "mediation",
        "name": "请求调解",
        "family": "procedure",
        "quote_board": false,
        "available": true,
        "state": "ready",
        "reason": "",
        "target_clause": null
      },
      {
        "id": "public_commitment",
        "name": "公开承诺",
        "family": "stance",
        "quote_board": false,
        "available": true,
        "state": "ready",
        "reason": "",
        "target_clause": null
      }
    ],
    "pending_hint": null,
    "speaker_score": null,
    "scenario": {
      "id": "scn-chip-controls-0001",
      "title": "中美先进计算芯片出口管制与关键矿产交换",
      "background": "两国就先进计算芯片的出口许可条件长期僵持。美方以国家安全为由限制高算力芯片对华出口，并对经第三国转口设置审查；中方则以关键矿产（稀土、镓、锗）出口许可作为对等筹码。双方均表示愿意谈，但都不接受先单方面让步。本轮为封闭式双边磋商，议题限定在许可门槛、转口限制、关键矿产安排与退出救济四项。",
      "max_rounds": 20,
      "parties": [
        {
          "id": "cn",
          "name": "中方（商务部·工信部）",
          "role": "我方",
          "public_position": "反对泛化国家安全概念、滥用出口管制；主张提高可获许可的先进计算芯片算力门槛；主张维持关键矿产出口的现行许可制度，不接受第三方核查。",
          "actor": "cn"
        },
        {
          "id": "us",
          "name": "美方（商务部 BIS）",
          "role": "对方",
          "public_position": "以国家安全为由管制先进计算半导体，防止先进算力经第三国转口规避管制；关注关键矿产供应的稳定性与终端用途。",
          "actor": "us"
        }
      ],
      "my_party": "cn",
      "opponent_party": "us",
      "clause_roles": {
        "condition": "第三国再出口限制",
        "performance": "关键矿产出口安排",
        "exit": "协议退出与救济安排"
      },
      "redlines": [
        {
          "clause": "芯片算力门槛",
          "text": "不得低于 800 TFLOPS(FP16)"
        },
        {
          "clause": "关键矿产出口安排",
          "text": "不接受「设年度配额并接受第三方核查」"
        },
        {
          "clause": "关键矿产出口安排",
          "text": "不接受「取消出口许可」"
        }
      ]
    },
    "indices": {
      "cn": {
        "interest": 75,
        "image": 60,
        "trust": 45
      },
      "us": {
        "interest": 31,
        "image": 55,
        "trust": 40
      }
    },
    "events": []
  },
  "frames": [
    {
      "label": "锚定报价：先把四项条款一起摆上桌",
      "cards": [
        "anchor_offer"
      ],
      "offers": {
        "芯片算力门槛": 900,
        "第三国再出口限制": "O2",
        "关键矿产出口安排": "O2",
        "协议退出与救济安排": "O1"
      },
      "base": null,
      "state": {
        "session_id": "3ec44bf6-6c12-402e-b63d-9057c7e9cc62",
        "round": 2,
        "phase": "bargaining",
        "my_offer": {
          "version": 1,
          "offers": {
            "芯片算力门槛": {
              "option": 900,
              "note": "报价板手填"
            },
            "第三国再出口限制": {
              "option": "O2",
              "note": "报价板手填"
            },
            "关键矿产出口安排": {
              "option": "O2",
              "note": "报价板手填"
            },
            "协议退出与救济安排": {
              "option": "O1",
              "note": "报价板手填"
            }
          }
        },
        "opponent_offer": {
          "version": 2,
          "offers": {
            "芯片算力门槛": {
              "option": 1200,
              "note": "离线演示对手按双方红线取可接受值，不调用模型。"
            }
          }
        },
        "open_issues": [
          "芯片算力门槛"
        ],
        "action_history": [
          {
            "action_id": "a000001",
            "round": 1,
            "actor": "cn",
            "action_type": "offer",
            "origin": "human",
            "warnings": [
              "缺少 mood",
              "缺少 round_summary"
            ],
            "event_id": "evt-0001",
            "type": "action",
            "card_id": "anchor_offer",
            "offer_patch": {
              "芯片算力门槛": {
                "option": 900,
                "note": "报价板手填"
              },
              "第三国再出口限制": {
                "option": "O2",
                "note": "报价板手填"
              },
              "关键矿产出口安排": {
                "option": "O2",
                "note": "报价板手填"
              },
              "协议退出与救济安排": {
                "option": "O1",
                "note": "报价板手填"
              }
            },
            "conditions": [],
            "expected_effect": "",
            "public_message": "我方使用「锚定报价」行动卡，态度是提出新的交换方案；报价：「芯片算力门槛」900 TFLOPS(FP16)、「第三国再出口限制」仅对实体清单对象要求许可、「关键矿产出口安排」对民用终端设 30 天快速通道 等 4 条。",
            "version": 1
          },
          {
            "action_id": "a000002",
            "round": 1,
            "actor": "us",
            "action_type": "offer",
            "origin": "opponent_ai",
            "warnings": [],
            "event_id": "evt-0005",
            "type": "action",
            "card_id": null,
            "offer_patch": {
              "芯片算力门槛": {
                "option": 1200,
                "note": "离线演示对手按双方红线取可接受值，不调用模型。"
              }
            },
            "conditions": [],
            "expected_effect": "以双方红线内可接受的取值缩小分歧。",
            "public_message": "我方就「芯片算力门槛」按 1200TFLOPS(FP16)提出具体安排。这些取值兼顾了双方的安全关切与执行能力，愿在此基础上继续磋商，并把剩余分歧逐条对表。",
            "version": 2
          }
        ],
        "status": "active",
        "mode": "offline",
        "clauses": [
          {
            "name": "芯片算力门槛",
            "type": "numeric",
            "unit": "TFLOPS(FP16)",
            "range": {
              "min": 100,
              "max": 5000,
              "step": 100
            },
            "options": null,
            "option_labels": null,
            "initial": 900
          },
          {
            "name": "第三国再出口限制",
            "type": "enum",
            "unit": "",
            "range": null,
            "options": [
              "O1",
              "O2",
              "O3",
              "O4"
            ],
            "option_labels": {
              "O1": "仅需终端用户声明",
              "O2": "仅对实体清单对象要求许可",
              "O3": "第三国再出口一律事前许可",
              "O4": "禁止经第三国转口"
            },
            "initial": "O2"
          },
          {
            "name": "关键矿产出口安排",
            "type": "enum",
            "unit": "",
            "range": null,
            "options": [
              "O1",
              "O2",
              "O3",
              "O4"
            ],
            "option_labels": {
              "O1": "维持现行出口许可制度",
              "O2": "对民用终端设 30 天快速通道",
              "O3": "设年度配额并接受第三方核查",
              "O4": "取消出口许可"
            },
            "initial": "O2"
          },
          {
            "name": "协议退出与救济安排",
            "type": "enum",
            "unit": "",
            "range": null,
            "options": [
              "O1",
              "O2",
              "O3",
              "O4"
            ],
            "option_labels": {
              "O1": "违约方限期整改并补偿损失",
              "O2": "双方协商延长履约期",
              "O3": "提交第三方仲裁",
              "O4": "单方暂停履行并退出协议"
            },
            "initial": "O1"
          }
        ],
        "version": 2,
        "action_points": 5,
        "action_points_per_round": 5,
        "action_points_left": 5,
        "coach_advice": {
          "status": "ready",
          "basis_round": 2,
          "basis_version": 2,
          "generated_at": "2026-11-24T12:34:03+08:00",
          "items": [
            {
              "id": "ca-2-1",
              "kind": "risk",
              "title": "「芯片算力门槛」仍未收敛",
              "text": "第1轮双方对「芯片算力门槛」的取值仍不一致，建议先确认该项口径再安排让步顺序，避免把分歧直接带进终局。",
              "evidence": [
                {
                  "kind": "action",
                  "round": 1,
                  "action_id": "a000001",
                  "clause": "芯片算力门槛",
                  "label": "R1 我方报价",
                  "quote": null
                },
                {
                  "kind": "action",
                  "round": 1,
                  "action_id": "a000002",
                  "clause": "芯片算力门槛",
                  "label": "R1 对手报价",
                  "quote": null
                }
              ],
              "ap_cost": null,
              "apply_hint": null
            }
          ],
          "fail_reason": null
        },
        "available_cards": [
          {
            "id": "anchor_offer",
            "name": "锚定报价",
            "family": "shaping",
            "quote_board": true,
            "available": false,
            "state": "cooldown",
            "reason": "冷却至第 3 回合",
            "target_clause": null
          },
          {
            "id": "conditional_concession",
            "name": "条件让步",
            "family": "shaping",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "issue_bundle",
            "name": "议题捆绑",
            "family": "shaping",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "issue_split",
            "name": "分拆议题",
            "family": "shaping",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "effective_condition",
            "name": "附加生效条件",
            "family": "clause_control",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": "第三国再出口限制"
          },
          {
            "id": "performance_node",
            "name": "设置履约节点",
            "family": "clause_control",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": "关键矿产出口安排"
          },
          {
            "id": "exit_clause",
            "name": "加入退出条款",
            "family": "clause_control",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": "协议退出与救济安排"
          },
          {
            "id": "final_offer",
            "name": "最后报价",
            "family": "closing",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "probe_priority",
            "name": "探询优先级",
            "family": "info",
            "quote_board": false,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "demand_basis",
            "name": "要求依据",
            "family": "info",
            "quote_board": false,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "verify_capacity",
            "name": "核查履约能力",
            "family": "info",
            "quote_board": false,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "adjourn",
            "name": "暂时休会",
            "family": "procedure",
            "quote_board": false,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "mediation",
            "name": "请求调解",
            "family": "procedure",
            "quote_board": false,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "public_commitment",
            "name": "公开承诺",
            "family": "stance",
            "quote_board": false,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          }
        ],
        "pending_hint": {
          "responder": "cn",
          "version": 2,
          "deferrals_used": 0,
          "deferrals_left": 1,
          "must_resolve": false,
          "text": "等 cn 对 V2 表态，还剩 1 次过渡机会。"
        },
        "speaker_score": {
          "total": 58,
          "position_clarity": 60,
          "diplomatic_tact": 54,
          "emotional_control": 84,
          "substance_quality": 44,
          "feedback": "报价清楚但探询偏少，先问清对方优先项再让步更有空间。",
          "source": "rule"
        },
        "scenario": {
          "id": "scn-chip-controls-0001",
          "title": "中美先进计算芯片出口管制与关键矿产交换",
          "background": "两国就先进计算芯片的出口许可条件长期僵持。美方以国家安全为由限制高算力芯片对华出口，并对经第三国转口设置审查；中方则以关键矿产（稀土、镓、锗）出口许可作为对等筹码。双方均表示愿意谈，但都不接受先单方面让步。本轮为封闭式双边磋商，议题限定在许可门槛、转口限制、关键矿产安排与退出救济四项。",
          "max_rounds": 20,
          "parties": [
            {
              "id": "cn",
              "name": "中方（商务部·工信部）",
              "role": "我方",
              "public_position": "反对泛化国家安全概念、滥用出口管制；主张提高可获许可的先进计算芯片算力门槛；主张维持关键矿产出口的现行许可制度，不接受第三方核查。",
              "actor": "cn"
            },
            {
              "id": "us",
              "name": "美方（商务部 BIS）",
              "role": "对方",
              "public_position": "以国家安全为由管制先进计算半导体，防止先进算力经第三国转口规避管制；关注关键矿产供应的稳定性与终端用途。",
              "actor": "us"
            }
          ],
          "my_party": "cn",
          "opponent_party": "us",
          "clause_roles": {
            "condition": "第三国再出口限制",
            "performance": "关键矿产出口安排",
            "exit": "协议退出与救济安排"
          },
          "redlines": [
            {
              "clause": "芯片算力门槛",
              "text": "不得低于 800 TFLOPS(FP16)"
            },
            {
              "clause": "关键矿产出口安排",
              "text": "不接受「设年度配额并接受第三方核查」"
            },
            {
              "clause": "关键矿产出口安排",
              "text": "不接受「取消出口许可」"
            }
          ]
        },
        "indices": {
          "cn": {
            "interest": 73,
            "image": 63,
            "trust": 44
          },
          "us": {
            "interest": 47,
            "image": 59,
            "trust": 41
          }
        },
        "events": [
          {
            "id": "C07",
            "kind": "scandal",
            "title": "新加坡芯片转运案",
            "text": "新加坡检方加控涉嫌经第三地转运英伟达芯片的嫌疑人，转口贸易与最终用户审查成为焦点。",
            "flavor": "芯片绕了一圈，最后绕回的是执法清单。",
            "round": 2,
            "impacts": [
              {
                "keys": [
                  "cn"
                ],
                "label": "中方（商务部·工信部）",
                "role": "我方",
                "count": 1,
                "deltas": {
                  "interest": -2,
                  "trust": -1
                }
              },
              {
                "keys": [
                  "us"
                ],
                "label": "美方（商务部 BIS）",
                "role": "对方",
                "count": 1,
                "deltas": {
                  "image": 2,
                  "trust": 1
                }
              }
            ],
            "no_effect": false
          }
        ]
      }
    },
    {
      "label": "条件让步：芯片门槛上调换取矿产安排",
      "cards": [
        "conditional_concession"
      ],
      "offers": {
        "芯片算力门槛": 1000,
        "关键矿产出口安排": "O2",
        "协议退出与救济安排": "O2"
      },
      "base": null,
      "state": {
        "session_id": "3ec44bf6-6c12-402e-b63d-9057c7e9cc62",
        "round": 3,
        "phase": "bargaining",
        "my_offer": {
          "version": 3,
          "offers": {
            "芯片算力门槛": {
              "option": 1000,
              "note": "报价板手填"
            },
            "第三国再出口限制": {
              "option": "O2",
              "note": "报价板手填"
            },
            "关键矿产出口安排": {
              "option": "O2",
              "note": "报价板手填"
            },
            "协议退出与救济安排": {
              "option": "O2",
              "note": "报价板手填"
            }
          }
        },
        "opponent_offer": {
          "version": 4,
          "offers": {
            "芯片算力门槛": {
              "option": 1200,
              "note": "离线演示对手按双方红线取可接受值，不调用模型。"
            },
            "第三国再出口限制": {
              "option": "O2",
              "note": "离线演示对手按双方红线取可接受值，不调用模型。"
            }
          }
        },
        "open_issues": [
          "芯片算力门槛"
        ],
        "action_history": [
          {
            "action_id": "a000001",
            "round": 1,
            "actor": "cn",
            "action_type": "offer",
            "origin": "human",
            "warnings": [
              "缺少 mood",
              "缺少 round_summary"
            ],
            "event_id": "evt-0001",
            "type": "action",
            "card_id": "anchor_offer",
            "offer_patch": {
              "芯片算力门槛": {
                "option": 900,
                "note": "报价板手填"
              },
              "第三国再出口限制": {
                "option": "O2",
                "note": "报价板手填"
              },
              "关键矿产出口安排": {
                "option": "O2",
                "note": "报价板手填"
              },
              "协议退出与救济安排": {
                "option": "O1",
                "note": "报价板手填"
              }
            },
            "conditions": [],
            "expected_effect": "",
            "public_message": "我方使用「锚定报价」行动卡，态度是提出新的交换方案；报价：「芯片算力门槛」900 TFLOPS(FP16)、「第三国再出口限制」仅对实体清单对象要求许可、「关键矿产出口安排」对民用终端设 30 天快速通道 等 4 条。",
            "version": 1
          },
          {
            "action_id": "a000002",
            "round": 1,
            "actor": "us",
            "action_type": "offer",
            "origin": "opponent_ai",
            "warnings": [],
            "event_id": "evt-0005",
            "type": "action",
            "card_id": null,
            "offer_patch": {
              "芯片算力门槛": {
                "option": 1200,
                "note": "离线演示对手按双方红线取可接受值，不调用模型。"
              }
            },
            "conditions": [],
            "expected_effect": "以双方红线内可接受的取值缩小分歧。",
            "public_message": "我方就「芯片算力门槛」按 1200TFLOPS(FP16)提出具体安排。这些取值兼顾了双方的安全关切与执行能力，愿在此基础上继续磋商，并把剩余分歧逐条对表。",
            "version": 2
          },
          {
            "action_id": "a000003",
            "round": 2,
            "actor": "cn",
            "action_type": "counter_offer",
            "origin": "human",
            "warnings": [
              "缺少 mood",
              "缺少 round_summary"
            ],
            "event_id": "evt-0014",
            "type": "action",
            "card_id": "conditional_concession",
            "offer_patch": {
              "芯片算力门槛": {
                "option": 1000,
                "note": "报价板手填"
              },
              "关键矿产出口安排": {
                "option": "O2",
                "note": "报价板手填"
              },
              "协议退出与救济安排": {
                "option": "O2",
                "note": "报价板手填"
              }
            },
            "conditions": [],
            "expected_effect": "",
            "public_message": "我方使用「条件让步」行动卡，态度是提出新的交换方案；报价：「芯片算力门槛」1000 TFLOPS(FP16)、「关键矿产出口安排」对民用终端设 30 天快速通道、「协议退出与救济安排」双方协商延长履约期。",
            "version": 3
          },
          {
            "action_id": "a000004",
            "round": 2,
            "actor": "us",
            "action_type": "counter_offer",
            "origin": "opponent_ai",
            "warnings": [],
            "event_id": "evt-0018",
            "type": "action",
            "card_id": null,
            "offer_patch": {
              "芯片算力门槛": {
                "option": 1200,
                "note": "离线演示对手按双方红线取可接受值，不调用模型。"
              },
              "第三国再出口限制": {
                "option": "O2",
                "note": "离线演示对手按双方红线取可接受值，不调用模型。"
              }
            },
            "conditions": [],
            "expected_effect": "以双方红线内可接受的取值缩小分歧。",
            "public_message": "我方就「芯片算力门槛」按 1200TFLOPS(FP16)；「第三国再出口限制」采用「仅对实体清单对象要求许可」提出具体安排。这些取值兼顾了双方的安全关切与执行能力，愿在此基础上继续磋商，并把剩余分歧逐条对表。",
            "version": 4
          }
        ],
        "status": "active",
        "mode": "offline",
        "clauses": [
          {
            "name": "芯片算力门槛",
            "type": "numeric",
            "unit": "TFLOPS(FP16)",
            "range": {
              "min": 100,
              "max": 5000,
              "step": 100
            },
            "options": null,
            "option_labels": null,
            "initial": 1000
          },
          {
            "name": "第三国再出口限制",
            "type": "enum",
            "unit": "",
            "range": null,
            "options": [
              "O1",
              "O2",
              "O3",
              "O4"
            ],
            "option_labels": {
              "O1": "仅需终端用户声明",
              "O2": "仅对实体清单对象要求许可",
              "O3": "第三国再出口一律事前许可",
              "O4": "禁止经第三国转口"
            },
            "initial": "O2"
          },
          {
            "name": "关键矿产出口安排",
            "type": "enum",
            "unit": "",
            "range": null,
            "options": [
              "O1",
              "O2",
              "O3",
              "O4"
            ],
            "option_labels": {
              "O1": "维持现行出口许可制度",
              "O2": "对民用终端设 30 天快速通道",
              "O3": "设年度配额并接受第三方核查",
              "O4": "取消出口许可"
            },
            "initial": "O2"
          },
          {
            "name": "协议退出与救济安排",
            "type": "enum",
            "unit": "",
            "range": null,
            "options": [
              "O1",
              "O2",
              "O3",
              "O4"
            ],
            "option_labels": {
              "O1": "违约方限期整改并补偿损失",
              "O2": "双方协商延长履约期",
              "O3": "提交第三方仲裁",
              "O4": "单方暂停履行并退出协议"
            },
            "initial": "O2"
          }
        ],
        "version": 4,
        "action_points": 5,
        "action_points_per_round": 5,
        "action_points_left": 5,
        "coach_advice": {
          "status": "ready",
          "basis_round": 3,
          "basis_version": 4,
          "generated_at": "2026-11-24T12:34:03+08:00",
          "items": [
            {
              "id": "ca-4-1",
              "kind": "risk",
              "title": "「芯片算力门槛」仍未收敛",
              "text": "第2轮双方对「芯片算力门槛」的取值仍不一致，建议先确认该项口径再安排让步顺序，避免把分歧直接带进终局。",
              "evidence": [
                {
                  "kind": "action",
                  "round": 2,
                  "action_id": "a000003",
                  "clause": "芯片算力门槛",
                  "label": "R2 我方反报价",
                  "quote": null
                },
                {
                  "kind": "action",
                  "round": 2,
                  "action_id": "a000004",
                  "clause": "芯片算力门槛",
                  "label": "R2 对手反报价",
                  "quote": null
                }
              ],
              "ap_cost": null,
              "apply_hint": null
            },
            {
              "id": "ca-4-2",
              "kind": "opportunity",
              "title": "「第三国再出口限制」已见共识",
              "text": "「第三国再出口限制」双方已给出相同取值，可作为本轮交换支点：建议公开确认该项共识，换取对方在未决议题上的让步。",
              "evidence": [
                {
                  "kind": "action",
                  "round": 1,
                  "action_id": "a000001",
                  "clause": "第三国再出口限制",
                  "label": "R1 我方报价",
                  "quote": null
                },
                {
                  "kind": "action",
                  "round": 2,
                  "action_id": "a000004",
                  "clause": "第三国再出口限制",
                  "label": "R2 对手反报价",
                  "quote": null
                }
              ],
              "ap_cost": null,
              "apply_hint": null
            }
          ],
          "fail_reason": null
        },
        "available_cards": [
          {
            "id": "anchor_offer",
            "name": "锚定报价",
            "family": "shaping",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "conditional_concession",
            "name": "条件让步",
            "family": "shaping",
            "quote_board": true,
            "available": false,
            "state": "cooldown",
            "reason": "冷却至第 4 回合",
            "target_clause": null
          },
          {
            "id": "issue_bundle",
            "name": "议题捆绑",
            "family": "shaping",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "issue_split",
            "name": "分拆议题",
            "family": "shaping",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "effective_condition",
            "name": "附加生效条件",
            "family": "clause_control",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": "第三国再出口限制"
          },
          {
            "id": "performance_node",
            "name": "设置履约节点",
            "family": "clause_control",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": "关键矿产出口安排"
          },
          {
            "id": "exit_clause",
            "name": "加入退出条款",
            "family": "clause_control",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": "协议退出与救济安排"
          },
          {
            "id": "final_offer",
            "name": "最后报价",
            "family": "closing",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "probe_priority",
            "name": "探询优先级",
            "family": "info",
            "quote_board": false,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "demand_basis",
            "name": "要求依据",
            "family": "info",
            "quote_board": false,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "verify_capacity",
            "name": "核查履约能力",
            "family": "info",
            "quote_board": false,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "adjourn",
            "name": "暂时休会",
            "family": "procedure",
            "quote_board": false,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "mediation",
            "name": "请求调解",
            "family": "procedure",
            "quote_board": false,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "public_commitment",
            "name": "公开承诺",
            "family": "stance",
            "quote_board": false,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          }
        ],
        "pending_hint": {
          "responder": "cn",
          "version": 4,
          "deferrals_used": 0,
          "deferrals_left": 1,
          "must_resolve": false,
          "text": "等 cn 对 V4 表态，还剩 1 次过渡机会。"
        },
        "speaker_score": {
          "total": 60,
          "position_clarity": 66,
          "diplomatic_tact": 54,
          "emotional_control": 84,
          "substance_quality": 44,
          "feedback": "报价清楚但探询偏少，先问清对方优先项再让步更有空间。",
          "source": "rule"
        },
        "scenario": {
          "id": "scn-chip-controls-0001",
          "title": "中美先进计算芯片出口管制与关键矿产交换",
          "background": "两国就先进计算芯片的出口许可条件长期僵持。美方以国家安全为由限制高算力芯片对华出口，并对经第三国转口设置审查；中方则以关键矿产（稀土、镓、锗）出口许可作为对等筹码。双方均表示愿意谈，但都不接受先单方面让步。本轮为封闭式双边磋商，议题限定在许可门槛、转口限制、关键矿产安排与退出救济四项。",
          "max_rounds": 20,
          "parties": [
            {
              "id": "cn",
              "name": "中方（商务部·工信部）",
              "role": "我方",
              "public_position": "反对泛化国家安全概念、滥用出口管制；主张提高可获许可的先进计算芯片算力门槛；主张维持关键矿产出口的现行许可制度，不接受第三方核查。",
              "actor": "cn"
            },
            {
              "id": "us",
              "name": "美方（商务部 BIS）",
              "role": "对方",
              "public_position": "以国家安全为由管制先进计算半导体，防止先进算力经第三国转口规避管制；关注关键矿产供应的稳定性与终端用途。",
              "actor": "us"
            }
          ],
          "my_party": "cn",
          "opponent_party": "us",
          "clause_roles": {
            "condition": "第三国再出口限制",
            "performance": "关键矿产出口安排",
            "exit": "协议退出与救济安排"
          },
          "redlines": [
            {
              "clause": "芯片算力门槛",
              "text": "不得低于 800 TFLOPS(FP16)"
            },
            {
              "clause": "关键矿产出口安排",
              "text": "不接受「设年度配额并接受第三方核查」"
            },
            {
              "clause": "关键矿产出口安排",
              "text": "不接受「取消出口许可」"
            }
          ]
        },
        "indices": {
          "cn": {
            "interest": 68,
            "image": 66,
            "trust": 44
          },
          "us": {
            "interest": 54,
            "image": 61,
            "trust": 41
          }
        },
        "events": [
          {
            "id": "C07",
            "kind": "scandal",
            "title": "新加坡芯片转运案",
            "text": "新加坡检方加控涉嫌经第三地转运英伟达芯片的嫌疑人，转口贸易与最终用户审查成为焦点。",
            "flavor": "芯片绕了一圈，最后绕回的是执法清单。",
            "round": 2,
            "impacts": [
              {
                "keys": [
                  "cn"
                ],
                "label": "中方（商务部·工信部）",
                "role": "我方",
                "count": 1,
                "deltas": {
                  "interest": -2,
                  "trust": -1
                }
              },
              {
                "keys": [
                  "us"
                ],
                "label": "美方（商务部 BIS）",
                "role": "对方",
                "count": 1,
                "deltas": {
                  "image": 2,
                  "trust": 1
                }
              }
            ],
            "no_effect": false
          }
        ]
      }
    },
    {
      "label": "探询优先级：先问清对方的优先项，不急着改版",
      "cards": [
        "probe_priority"
      ],
      "offers": {},
      "base": null,
      "state": {
        "session_id": "3ec44bf6-6c12-402e-b63d-9057c7e9cc62",
        "round": 4,
        "phase": "bargaining",
        "my_offer": {
          "version": 3,
          "offers": {
            "芯片算力门槛": {
              "option": 1000,
              "note": "报价板手填"
            },
            "第三国再出口限制": {
              "option": "O2",
              "note": "报价板手填"
            },
            "关键矿产出口安排": {
              "option": "O2",
              "note": "报价板手填"
            },
            "协议退出与救济安排": {
              "option": "O2",
              "note": "报价板手填"
            }
          }
        },
        "opponent_offer": {
          "version": 4,
          "offers": {
            "芯片算力门槛": {
              "option": 1200,
              "note": "离线演示对手按双方红线取可接受值，不调用模型。"
            },
            "第三国再出口限制": {
              "option": "O2",
              "note": "离线演示对手按双方红线取可接受值，不调用模型。"
            }
          }
        },
        "open_issues": [
          "芯片算力门槛"
        ],
        "action_history": [
          {
            "action_id": "a000001",
            "round": 1,
            "actor": "cn",
            "action_type": "offer",
            "origin": "human",
            "warnings": [
              "缺少 mood",
              "缺少 round_summary"
            ],
            "event_id": "evt-0001",
            "type": "action",
            "card_id": "anchor_offer",
            "offer_patch": {
              "芯片算力门槛": {
                "option": 900,
                "note": "报价板手填"
              },
              "第三国再出口限制": {
                "option": "O2",
                "note": "报价板手填"
              },
              "关键矿产出口安排": {
                "option": "O2",
                "note": "报价板手填"
              },
              "协议退出与救济安排": {
                "option": "O1",
                "note": "报价板手填"
              }
            },
            "conditions": [],
            "expected_effect": "",
            "public_message": "我方使用「锚定报价」行动卡，态度是提出新的交换方案；报价：「芯片算力门槛」900 TFLOPS(FP16)、「第三国再出口限制」仅对实体清单对象要求许可、「关键矿产出口安排」对民用终端设 30 天快速通道 等 4 条。",
            "version": 1
          },
          {
            "action_id": "a000002",
            "round": 1,
            "actor": "us",
            "action_type": "offer",
            "origin": "opponent_ai",
            "warnings": [],
            "event_id": "evt-0005",
            "type": "action",
            "card_id": null,
            "offer_patch": {
              "芯片算力门槛": {
                "option": 1200,
                "note": "离线演示对手按双方红线取可接受值，不调用模型。"
              }
            },
            "conditions": [],
            "expected_effect": "以双方红线内可接受的取值缩小分歧。",
            "public_message": "我方就「芯片算力门槛」按 1200TFLOPS(FP16)提出具体安排。这些取值兼顾了双方的安全关切与执行能力，愿在此基础上继续磋商，并把剩余分歧逐条对表。",
            "version": 2
          },
          {
            "action_id": "a000003",
            "round": 2,
            "actor": "cn",
            "action_type": "counter_offer",
            "origin": "human",
            "warnings": [
              "缺少 mood",
              "缺少 round_summary"
            ],
            "event_id": "evt-0014",
            "type": "action",
            "card_id": "conditional_concession",
            "offer_patch": {
              "芯片算力门槛": {
                "option": 1000,
                "note": "报价板手填"
              },
              "关键矿产出口安排": {
                "option": "O2",
                "note": "报价板手填"
              },
              "协议退出与救济安排": {
                "option": "O2",
                "note": "报价板手填"
              }
            },
            "conditions": [],
            "expected_effect": "",
            "public_message": "我方使用「条件让步」行动卡，态度是提出新的交换方案；报价：「芯片算力门槛」1000 TFLOPS(FP16)、「关键矿产出口安排」对民用终端设 30 天快速通道、「协议退出与救济安排」双方协商延长履约期。",
            "version": 3
          },
          {
            "action_id": "a000004",
            "round": 2,
            "actor": "us",
            "action_type": "counter_offer",
            "origin": "opponent_ai",
            "warnings": [],
            "event_id": "evt-0018",
            "type": "action",
            "card_id": null,
            "offer_patch": {
              "芯片算力门槛": {
                "option": 1200,
                "note": "离线演示对手按双方红线取可接受值，不调用模型。"
              },
              "第三国再出口限制": {
                "option": "O2",
                "note": "离线演示对手按双方红线取可接受值，不调用模型。"
              }
            },
            "conditions": [],
            "expected_effect": "以双方红线内可接受的取值缩小分歧。",
            "public_message": "我方就「芯片算力门槛」按 1200TFLOPS(FP16)；「第三国再出口限制」采用「仅对实体清单对象要求许可」提出具体安排。这些取值兼顾了双方的安全关切与执行能力，愿在此基础上继续磋商，并把剩余分歧逐条对表。",
            "version": 4
          },
          {
            "action_id": "a000005",
            "round": 3,
            "actor": "cn",
            "action_type": "probe",
            "origin": "human",
            "warnings": [
              "缺少 mood",
              "缺少 round_summary"
            ],
            "event_id": "evt-0023",
            "type": "action",
            "card_id": "probe_priority",
            "offer_patch": {},
            "conditions": [],
            "expected_effect": "",
            "public_message": "我方使用「探询优先级」行动卡，态度是要求对方拿出依据；报价：「芯片算力门槛」1000 TFLOPS(FP16)、「第三国再出口限制」仅对实体清单对象要求许可、「关键矿产出口安排」对民用终端设 30 天快速通道 等 4 条。",
            "version": 4
          },
          {
            "action_id": "a000006",
            "round": 3,
            "actor": "us",
            "action_type": "statement",
            "origin": "opponent_ai",
            "warnings": [],
            "event_id": "evt-0024",
            "type": "action",
            "card_id": "public_commitment",
            "offer_patch": {},
            "conditions": [],
            "expected_effect": "在对方表态前先作程序性说明。",
            "public_message": "我方注意到贵方的表态。在贵方给出明确回应前，我方先就程序作出说明，暂不调整现有方案的条款取值。",
            "version": 4
          }
        ],
        "status": "active",
        "mode": "offline",
        "clauses": [
          {
            "name": "芯片算力门槛",
            "type": "numeric",
            "unit": "TFLOPS(FP16)",
            "range": {
              "min": 100,
              "max": 5000,
              "step": 100
            },
            "options": null,
            "option_labels": null,
            "initial": 1000
          },
          {
            "name": "第三国再出口限制",
            "type": "enum",
            "unit": "",
            "range": null,
            "options": [
              "O1",
              "O2",
              "O3",
              "O4"
            ],
            "option_labels": {
              "O1": "仅需终端用户声明",
              "O2": "仅对实体清单对象要求许可",
              "O3": "第三国再出口一律事前许可",
              "O4": "禁止经第三国转口"
            },
            "initial": "O2"
          },
          {
            "name": "关键矿产出口安排",
            "type": "enum",
            "unit": "",
            "range": null,
            "options": [
              "O1",
              "O2",
              "O3",
              "O4"
            ],
            "option_labels": {
              "O1": "维持现行出口许可制度",
              "O2": "对民用终端设 30 天快速通道",
              "O3": "设年度配额并接受第三方核查",
              "O4": "取消出口许可"
            },
            "initial": "O2"
          },
          {
            "name": "协议退出与救济安排",
            "type": "enum",
            "unit": "",
            "range": null,
            "options": [
              "O1",
              "O2",
              "O3",
              "O4"
            ],
            "option_labels": {
              "O1": "违约方限期整改并补偿损失",
              "O2": "双方协商延长履约期",
              "O3": "提交第三方仲裁",
              "O4": "单方暂停履行并退出协议"
            },
            "initial": "O2"
          }
        ],
        "version": 6,
        "action_points": 5,
        "action_points_per_round": 5,
        "action_points_left": 5,
        "coach_advice": {
          "status": "ready",
          "basis_round": 4,
          "basis_version": 6,
          "generated_at": "2026-11-24T12:34:03+08:00",
          "items": [
            {
              "id": "ca-6-1",
              "kind": "risk",
              "title": "「芯片算力门槛」仍未收敛",
              "text": "第2轮双方对「芯片算力门槛」的取值仍不一致，建议先确认该项口径再安排让步顺序，避免把分歧直接带进终局。",
              "evidence": [
                {
                  "kind": "action",
                  "round": 2,
                  "action_id": "a000003",
                  "clause": "芯片算力门槛",
                  "label": "R2 我方反报价",
                  "quote": null
                },
                {
                  "kind": "action",
                  "round": 2,
                  "action_id": "a000004",
                  "clause": "芯片算力门槛",
                  "label": "R2 对手反报价",
                  "quote": null
                }
              ],
              "ap_cost": null,
              "apply_hint": null
            },
            {
              "id": "ca-6-2",
              "kind": "opportunity",
              "title": "「第三国再出口限制」已见共识",
              "text": "「第三国再出口限制」双方已给出相同取值，可作为本轮交换支点：建议公开确认该项共识，换取对方在未决议题上的让步。",
              "evidence": [
                {
                  "kind": "action",
                  "round": 1,
                  "action_id": "a000001",
                  "clause": "第三国再出口限制",
                  "label": "R1 我方报价",
                  "quote": null
                },
                {
                  "kind": "action",
                  "round": 2,
                  "action_id": "a000004",
                  "clause": "第三国再出口限制",
                  "label": "R2 对手反报价",
                  "quote": null
                }
              ],
              "ap_cost": null,
              "apply_hint": null
            }
          ],
          "fail_reason": null
        },
        "available_cards": [
          {
            "id": "anchor_offer",
            "name": "锚定报价",
            "family": "shaping",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "conditional_concession",
            "name": "条件让步",
            "family": "shaping",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "issue_bundle",
            "name": "议题捆绑",
            "family": "shaping",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "issue_split",
            "name": "分拆议题",
            "family": "shaping",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "effective_condition",
            "name": "附加生效条件",
            "family": "clause_control",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": "第三国再出口限制"
          },
          {
            "id": "performance_node",
            "name": "设置履约节点",
            "family": "clause_control",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": "关键矿产出口安排"
          },
          {
            "id": "exit_clause",
            "name": "加入退出条款",
            "family": "clause_control",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": "协议退出与救济安排"
          },
          {
            "id": "final_offer",
            "name": "最后报价",
            "family": "closing",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "probe_priority",
            "name": "探询优先级",
            "family": "info",
            "quote_board": false,
            "available": false,
            "state": "cooldown",
            "reason": "冷却至第 6 回合",
            "target_clause": null
          },
          {
            "id": "demand_basis",
            "name": "要求依据",
            "family": "info",
            "quote_board": false,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "verify_capacity",
            "name": "核查履约能力",
            "family": "info",
            "quote_board": false,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "adjourn",
            "name": "暂时休会",
            "family": "procedure",
            "quote_board": false,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "mediation",
            "name": "请求调解",
            "family": "procedure",
            "quote_board": false,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "public_commitment",
            "name": "公开承诺",
            "family": "stance",
            "quote_board": false,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          }
        ],
        "pending_hint": {
          "responder": "cn",
          "version": 4,
          "deferrals_used": 1,
          "deferrals_left": 0,
          "must_resolve": true,
          "text": "等 cn 对 V4 表态，还剩 0 次过渡机会。"
        },
        "speaker_score": {
          "total": 60,
          "position_clarity": 66,
          "diplomatic_tact": 54,
          "emotional_control": 84,
          "substance_quality": 44,
          "feedback": "报价清楚但探询偏少，先问清对方优先项再让步更有空间。",
          "source": "rule"
        },
        "scenario": {
          "id": "scn-chip-controls-0001",
          "title": "中美先进计算芯片出口管制与关键矿产交换",
          "background": "两国就先进计算芯片的出口许可条件长期僵持。美方以国家安全为由限制高算力芯片对华出口，并对经第三国转口设置审查；中方则以关键矿产（稀土、镓、锗）出口许可作为对等筹码。双方均表示愿意谈，但都不接受先单方面让步。本轮为封闭式双边磋商，议题限定在许可门槛、转口限制、关键矿产安排与退出救济四项。",
          "max_rounds": 20,
          "parties": [
            {
              "id": "cn",
              "name": "中方（商务部·工信部）",
              "role": "我方",
              "public_position": "反对泛化国家安全概念、滥用出口管制；主张提高可获许可的先进计算芯片算力门槛；主张维持关键矿产出口的现行许可制度，不接受第三方核查。",
              "actor": "cn"
            },
            {
              "id": "us",
              "name": "美方（商务部 BIS）",
              "role": "对方",
              "public_position": "以国家安全为由管制先进计算半导体，防止先进算力经第三国转口规避管制；关注关键矿产供应的稳定性与终端用途。",
              "actor": "us"
            }
          ],
          "my_party": "cn",
          "opponent_party": "us",
          "clause_roles": {
            "condition": "第三国再出口限制",
            "performance": "关键矿产出口安排",
            "exit": "协议退出与救济安排"
          },
          "redlines": [
            {
              "clause": "芯片算力门槛",
              "text": "不得低于 800 TFLOPS(FP16)"
            },
            {
              "clause": "关键矿产出口安排",
              "text": "不接受「设年度配额并接受第三方核查」"
            },
            {
              "clause": "关键矿产出口安排",
              "text": "不接受「取消出口许可」"
            }
          ]
        },
        "indices": {
          "cn": {
            "interest": 66,
            "image": 66,
            "trust": 43
          },
          "us": {
            "interest": 58,
            "image": 63,
            "trust": 42
          }
        },
        "events": [
          {
            "id": "C07",
            "kind": "scandal",
            "title": "新加坡芯片转运案",
            "text": "新加坡检方加控涉嫌经第三地转运英伟达芯片的嫌疑人，转口贸易与最终用户审查成为焦点。",
            "flavor": "芯片绕了一圈，最后绕回的是执法清单。",
            "round": 2,
            "impacts": [
              {
                "keys": [
                  "cn"
                ],
                "label": "中方（商务部·工信部）",
                "role": "我方",
                "count": 1,
                "deltas": {
                  "interest": -2,
                  "trust": -1
                }
              },
              {
                "keys": [
                  "us"
                ],
                "label": "美方（商务部 BIS）",
                "role": "对方",
                "count": 1,
                "deltas": {
                  "image": 2,
                  "trust": 1
                }
              }
            ],
            "no_effect": false
          },
          {
            "id": "C10",
            "kind": "economy",
            "title": "Stargate 5000 亿美元算力计划",
            "text": "美国宣布 Stargate 计划，拟投入 5000 亿美元建设 AI 数据中心，全球算力军备竞赛升温。",
            "flavor": "当算力被写成国家计划，谈判桌上的每一度电都开始有立场。",
            "round": 4,
            "impacts": [
              {
                "keys": [
                  "cn"
                ],
                "label": "中方（商务部·工信部）",
                "role": "我方",
                "count": 1,
                "deltas": {
                  "interest": -2,
                  "trust": -1
                }
              },
              {
                "keys": [
                  "us"
                ],
                "label": "美方（商务部 BIS）",
                "role": "对方",
                "count": 1,
                "deltas": {
                  "interest": 4,
                  "image": 2,
                  "trust": 1
                }
              }
            ],
            "no_effect": false
          }
        ]
      }
    },
    {
      "label": "分拆议题：把门槛与转口限制拆开谈",
      "cards": [
        "issue_split"
      ],
      "offers": {
        "芯片算力门槛": 1100,
        "第三国再出口限制": "O2",
        "关键矿产出口安排": "O2"
      },
      "base": null,
      "state": {
        "session_id": "3ec44bf6-6c12-402e-b63d-9057c7e9cc62",
        "round": 5,
        "phase": "bargaining",
        "my_offer": {
          "version": 5,
          "offers": {
            "芯片算力门槛": {
              "option": 1100,
              "note": "报价板手填"
            },
            "第三国再出口限制": {
              "option": "O2",
              "note": "报价板手填"
            },
            "关键矿产出口安排": {
              "option": "O2",
              "note": "报价板手填"
            },
            "协议退出与救济安排": {
              "option": "O2",
              "note": "报价板手填"
            }
          }
        },
        "opponent_offer": {
          "version": 6,
          "offers": {
            "芯片算力门槛": {
              "option": 1200,
              "note": "离线演示对手按双方红线取可接受值，不调用模型。"
            },
            "第三国再出口限制": {
              "option": "O2",
              "note": "离线演示对手按双方红线取可接受值，不调用模型。"
            },
            "关键矿产出口安排": {
              "option": "O2",
              "note": "离线演示对手按双方红线取可接受值，不调用模型。"
            },
            "协议退出与救济安排": {
              "option": "O2",
              "note": "离线演示对手按双方红线取可接受值，不调用模型。"
            }
          }
        },
        "open_issues": [
          "芯片算力门槛"
        ],
        "action_history": [
          {
            "action_id": "a000001",
            "round": 1,
            "actor": "cn",
            "action_type": "offer",
            "origin": "human",
            "warnings": [
              "缺少 mood",
              "缺少 round_summary"
            ],
            "event_id": "evt-0001",
            "type": "action",
            "card_id": "anchor_offer",
            "offer_patch": {
              "芯片算力门槛": {
                "option": 900,
                "note": "报价板手填"
              },
              "第三国再出口限制": {
                "option": "O2",
                "note": "报价板手填"
              },
              "关键矿产出口安排": {
                "option": "O2",
                "note": "报价板手填"
              },
              "协议退出与救济安排": {
                "option": "O1",
                "note": "报价板手填"
              }
            },
            "conditions": [],
            "expected_effect": "",
            "public_message": "我方使用「锚定报价」行动卡，态度是提出新的交换方案；报价：「芯片算力门槛」900 TFLOPS(FP16)、「第三国再出口限制」仅对实体清单对象要求许可、「关键矿产出口安排」对民用终端设 30 天快速通道 等 4 条。",
            "version": 1
          },
          {
            "action_id": "a000002",
            "round": 1,
            "actor": "us",
            "action_type": "offer",
            "origin": "opponent_ai",
            "warnings": [],
            "event_id": "evt-0005",
            "type": "action",
            "card_id": null,
            "offer_patch": {
              "芯片算力门槛": {
                "option": 1200,
                "note": "离线演示对手按双方红线取可接受值，不调用模型。"
              }
            },
            "conditions": [],
            "expected_effect": "以双方红线内可接受的取值缩小分歧。",
            "public_message": "我方就「芯片算力门槛」按 1200TFLOPS(FP16)提出具体安排。这些取值兼顾了双方的安全关切与执行能力，愿在此基础上继续磋商，并把剩余分歧逐条对表。",
            "version": 2
          },
          {
            "action_id": "a000003",
            "round": 2,
            "actor": "cn",
            "action_type": "counter_offer",
            "origin": "human",
            "warnings": [
              "缺少 mood",
              "缺少 round_summary"
            ],
            "event_id": "evt-0014",
            "type": "action",
            "card_id": "conditional_concession",
            "offer_patch": {
              "芯片算力门槛": {
                "option": 1000,
                "note": "报价板手填"
              },
              "关键矿产出口安排": {
                "option": "O2",
                "note": "报价板手填"
              },
              "协议退出与救济安排": {
                "option": "O2",
                "note": "报价板手填"
              }
            },
            "conditions": [],
            "expected_effect": "",
            "public_message": "我方使用「条件让步」行动卡，态度是提出新的交换方案；报价：「芯片算力门槛」1000 TFLOPS(FP16)、「关键矿产出口安排」对民用终端设 30 天快速通道、「协议退出与救济安排」双方协商延长履约期。",
            "version": 3
          },
          {
            "action_id": "a000004",
            "round": 2,
            "actor": "us",
            "action_type": "counter_offer",
            "origin": "opponent_ai",
            "warnings": [],
            "event_id": "evt-0018",
            "type": "action",
            "card_id": null,
            "offer_patch": {
              "芯片算力门槛": {
                "option": 1200,
                "note": "离线演示对手按双方红线取可接受值，不调用模型。"
              },
              "第三国再出口限制": {
                "option": "O2",
                "note": "离线演示对手按双方红线取可接受值，不调用模型。"
              }
            },
            "conditions": [],
            "expected_effect": "以双方红线内可接受的取值缩小分歧。",
            "public_message": "我方就「芯片算力门槛」按 1200TFLOPS(FP16)；「第三国再出口限制」采用「仅对实体清单对象要求许可」提出具体安排。这些取值兼顾了双方的安全关切与执行能力，愿在此基础上继续磋商，并把剩余分歧逐条对表。",
            "version": 4
          },
          {
            "action_id": "a000005",
            "round": 3,
            "actor": "cn",
            "action_type": "probe",
            "origin": "human",
            "warnings": [
              "缺少 mood",
              "缺少 round_summary"
            ],
            "event_id": "evt-0023",
            "type": "action",
            "card_id": "probe_priority",
            "offer_patch": {},
            "conditions": [],
            "expected_effect": "",
            "public_message": "我方使用「探询优先级」行动卡，态度是要求对方拿出依据；报价：「芯片算力门槛」1000 TFLOPS(FP16)、「第三国再出口限制」仅对实体清单对象要求许可、「关键矿产出口安排」对民用终端设 30 天快速通道 等 4 条。",
            "version": 4
          },
          {
            "action_id": "a000006",
            "round": 3,
            "actor": "us",
            "action_type": "statement",
            "origin": "opponent_ai",
            "warnings": [],
            "event_id": "evt-0024",
            "type": "action",
            "card_id": "public_commitment",
            "offer_patch": {},
            "conditions": [],
            "expected_effect": "在对方表态前先作程序性说明。",
            "public_message": "我方注意到贵方的表态。在贵方给出明确回应前，我方先就程序作出说明，暂不调整现有方案的条款取值。",
            "version": 4
          },
          {
            "action_id": "a000007",
            "round": 4,
            "actor": "cn",
            "action_type": "offer",
            "origin": "human",
            "warnings": [
              "缺少 mood",
              "缺少 round_summary"
            ],
            "event_id": "evt-0031",
            "type": "action",
            "card_id": "issue_split",
            "offer_patch": {
              "芯片算力门槛": {
                "option": 1100,
                "note": "报价板手填"
              },
              "第三国再出口限制": {
                "option": "O2",
                "note": "报价板手填"
              },
              "关键矿产出口安排": {
                "option": "O2",
                "note": "报价板手填"
              }
            },
            "conditions": [],
            "expected_effect": "",
            "public_message": "我方使用「分拆议题」行动卡，态度是提出新的交换方案；报价：「芯片算力门槛」1100 TFLOPS(FP16)、「第三国再出口限制」仅对实体清单对象要求许可、「关键矿产出口安排」对民用终端设 30 天快速通道。",
            "version": 5
          },
          {
            "action_id": "a000008",
            "round": 4,
            "actor": "us",
            "action_type": "counter_offer",
            "origin": "opponent_ai",
            "warnings": [],
            "event_id": "evt-0034",
            "type": "action",
            "card_id": null,
            "offer_patch": {
              "芯片算力门槛": {
                "option": 1200,
                "note": "离线演示对手按双方红线取可接受值，不调用模型。"
              },
              "第三国再出口限制": {
                "option": "O2",
                "note": "离线演示对手按双方红线取可接受值，不调用模型。"
              },
              "关键矿产出口安排": {
                "option": "O2",
                "note": "离线演示对手按双方红线取可接受值，不调用模型。"
              },
              "协议退出与救济安排": {
                "option": "O2",
                "note": "离线演示对手按双方红线取可接受值，不调用模型。"
              }
            },
            "conditions": [],
            "expected_effect": "以双方红线内可接受的取值缩小分歧。",
            "public_message": "我方就「芯片算力门槛」按 1200TFLOPS(FP16)；「第三国再出口限制」采用「仅对实体清单对象要求许可」；「关键矿产出口安排」采用「对民用终端设 30 天快速通道」；「协议退出与救济安排」采用「双方协商延长履约期」提出具体安排。这些取值兼顾了双方的安全关切与执行能力，愿在此基础上继续磋商，并把剩余分歧逐条对表。",
            "version": 6
          }
        ],
        "status": "active",
        "mode": "offline",
        "clauses": [
          {
            "name": "芯片算力门槛",
            "type": "numeric",
            "unit": "TFLOPS(FP16)",
            "range": {
              "min": 100,
              "max": 5000,
              "step": 100
            },
            "options": null,
            "option_labels": null,
            "initial": 1100
          },
          {
            "name": "第三国再出口限制",
            "type": "enum",
            "unit": "",
            "range": null,
            "options": [
              "O1",
              "O2",
              "O3",
              "O4"
            ],
            "option_labels": {
              "O1": "仅需终端用户声明",
              "O2": "仅对实体清单对象要求许可",
              "O3": "第三国再出口一律事前许可",
              "O4": "禁止经第三国转口"
            },
            "initial": "O2"
          },
          {
            "name": "关键矿产出口安排",
            "type": "enum",
            "unit": "",
            "range": null,
            "options": [
              "O1",
              "O2",
              "O3",
              "O4"
            ],
            "option_labels": {
              "O1": "维持现行出口许可制度",
              "O2": "对民用终端设 30 天快速通道",
              "O3": "设年度配额并接受第三方核查",
              "O4": "取消出口许可"
            },
            "initial": "O2"
          },
          {
            "name": "协议退出与救济安排",
            "type": "enum",
            "unit": "",
            "range": null,
            "options": [
              "O1",
              "O2",
              "O3",
              "O4"
            ],
            "option_labels": {
              "O1": "违约方限期整改并补偿损失",
              "O2": "双方协商延长履约期",
              "O3": "提交第三方仲裁",
              "O4": "单方暂停履行并退出协议"
            },
            "initial": "O2"
          }
        ],
        "version": 8,
        "action_points": 5,
        "action_points_per_round": 5,
        "action_points_left": 5,
        "coach_advice": {
          "status": "ready",
          "basis_round": 5,
          "basis_version": 8,
          "generated_at": "2026-11-24T12:34:03+08:00",
          "items": [
            {
              "id": "ca-8-1",
              "kind": "risk",
              "title": "「芯片算力门槛」仍未收敛",
              "text": "第4轮双方对「芯片算力门槛」的取值仍不一致，建议先确认该项口径再安排让步顺序，避免把分歧直接带进终局。",
              "evidence": [
                {
                  "kind": "action",
                  "round": 4,
                  "action_id": "a000007",
                  "clause": "芯片算力门槛",
                  "label": "R4 我方报价",
                  "quote": null
                },
                {
                  "kind": "action",
                  "round": 4,
                  "action_id": "a000008",
                  "clause": "芯片算力门槛",
                  "label": "R4 对手反报价",
                  "quote": null
                }
              ],
              "ap_cost": null,
              "apply_hint": null
            },
            {
              "id": "ca-8-2",
              "kind": "opportunity",
              "title": "「第三国再出口限制」已见共识",
              "text": "「第三国再出口限制」双方已给出相同取值，可作为本轮交换支点：建议公开确认该项共识，换取对方在未决议题上的让步。",
              "evidence": [
                {
                  "kind": "action",
                  "round": 4,
                  "action_id": "a000007",
                  "clause": "第三国再出口限制",
                  "label": "R4 我方报价",
                  "quote": null
                },
                {
                  "kind": "action",
                  "round": 4,
                  "action_id": "a000008",
                  "clause": "第三国再出口限制",
                  "label": "R4 对手反报价",
                  "quote": null
                }
              ],
              "ap_cost": null,
              "apply_hint": null
            },
            {
              "id": "ca-8-3",
              "kind": "opportunity",
              "title": "「关键矿产出口安排」已见共识",
              "text": "「关键矿产出口安排」双方已给出相同取值，可作为本轮交换支点：建议公开确认该项共识，换取对方在未决议题上的让步。",
              "evidence": [
                {
                  "kind": "action",
                  "round": 4,
                  "action_id": "a000007",
                  "clause": "关键矿产出口安排",
                  "label": "R4 我方报价",
                  "quote": null
                },
                {
                  "kind": "action",
                  "round": 4,
                  "action_id": "a000008",
                  "clause": "关键矿产出口安排",
                  "label": "R4 对手反报价",
                  "quote": null
                }
              ],
              "ap_cost": null,
              "apply_hint": null
            },
            {
              "id": "ca-8-4",
              "kind": "opportunity",
              "title": "「协议退出与救济安排」已见共识",
              "text": "「协议退出与救济安排」双方已给出相同取值，可作为本轮交换支点：建议公开确认该项共识，换取对方在未决议题上的让步。",
              "evidence": [
                {
                  "kind": "action",
                  "round": 2,
                  "action_id": "a000003",
                  "clause": "协议退出与救济安排",
                  "label": "R2 我方反报价",
                  "quote": null
                },
                {
                  "kind": "action",
                  "round": 4,
                  "action_id": "a000008",
                  "clause": "协议退出与救济安排",
                  "label": "R4 对手反报价",
                  "quote": null
                }
              ],
              "ap_cost": null,
              "apply_hint": null
            }
          ],
          "fail_reason": null
        },
        "available_cards": [
          {
            "id": "anchor_offer",
            "name": "锚定报价",
            "family": "shaping",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "conditional_concession",
            "name": "条件让步",
            "family": "shaping",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "issue_bundle",
            "name": "议题捆绑",
            "family": "shaping",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "issue_split",
            "name": "分拆议题",
            "family": "shaping",
            "quote_board": true,
            "available": false,
            "state": "used",
            "reason": "本局限用 1 次，已用尽",
            "target_clause": null
          },
          {
            "id": "effective_condition",
            "name": "附加生效条件",
            "family": "clause_control",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": "第三国再出口限制"
          },
          {
            "id": "performance_node",
            "name": "设置履约节点",
            "family": "clause_control",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": "关键矿产出口安排"
          },
          {
            "id": "exit_clause",
            "name": "加入退出条款",
            "family": "clause_control",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": "协议退出与救济安排"
          },
          {
            "id": "final_offer",
            "name": "最后报价",
            "family": "closing",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "probe_priority",
            "name": "探询优先级",
            "family": "info",
            "quote_board": false,
            "available": false,
            "state": "cooldown",
            "reason": "冷却至第 6 回合",
            "target_clause": null
          },
          {
            "id": "demand_basis",
            "name": "要求依据",
            "family": "info",
            "quote_board": false,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "verify_capacity",
            "name": "核查履约能力",
            "family": "info",
            "quote_board": false,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "adjourn",
            "name": "暂时休会",
            "family": "procedure",
            "quote_board": false,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "mediation",
            "name": "请求调解",
            "family": "procedure",
            "quote_board": false,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "public_commitment",
            "name": "公开承诺",
            "family": "stance",
            "quote_board": false,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          }
        ],
        "pending_hint": {
          "responder": "cn",
          "version": 6,
          "deferrals_used": 0,
          "deferrals_left": 1,
          "must_resolve": false,
          "text": "等 cn 对 V6 表态，还剩 1 次过渡机会。"
        },
        "speaker_score": {
          "total": 61,
          "position_clarity": 72,
          "diplomatic_tact": 54,
          "emotional_control": 84,
          "substance_quality": 44,
          "feedback": "报价清楚但探询偏少，先问清对方优先项再让步更有空间。",
          "source": "rule"
        },
        "scenario": {
          "id": "scn-chip-controls-0001",
          "title": "中美先进计算芯片出口管制与关键矿产交换",
          "background": "两国就先进计算芯片的出口许可条件长期僵持。美方以国家安全为由限制高算力芯片对华出口，并对经第三国转口设置审查；中方则以关键矿产（稀土、镓、锗）出口许可作为对等筹码。双方均表示愿意谈，但都不接受先单方面让步。本轮为封闭式双边磋商，议题限定在许可门槛、转口限制、关键矿产安排与退出救济四项。",
          "max_rounds": 20,
          "parties": [
            {
              "id": "cn",
              "name": "中方（商务部·工信部）",
              "role": "我方",
              "public_position": "反对泛化国家安全概念、滥用出口管制；主张提高可获许可的先进计算芯片算力门槛；主张维持关键矿产出口的现行许可制度，不接受第三方核查。",
              "actor": "cn"
            },
            {
              "id": "us",
              "name": "美方（商务部 BIS）",
              "role": "对方",
              "public_position": "以国家安全为由管制先进计算半导体，防止先进算力经第三国转口规避管制；关注关键矿产供应的稳定性与终端用途。",
              "actor": "us"
            }
          ],
          "my_party": "cn",
          "opponent_party": "us",
          "clause_roles": {
            "condition": "第三国再出口限制",
            "performance": "关键矿产出口安排",
            "exit": "协议退出与救济安排"
          },
          "redlines": [
            {
              "clause": "芯片算力门槛",
              "text": "不得低于 800 TFLOPS(FP16)"
            },
            {
              "clause": "关键矿产出口安排",
              "text": "不接受「设年度配额并接受第三方核查」"
            },
            {
              "clause": "关键矿产出口安排",
              "text": "不接受「取消出口许可」"
            }
          ]
        },
        "indices": {
          "cn": {
            "interest": 68,
            "image": 68,
            "trust": 43
          },
          "us": {
            "interest": 54,
            "image": 65,
            "trust": 42
          }
        },
        "events": [
          {
            "id": "C07",
            "kind": "scandal",
            "title": "新加坡芯片转运案",
            "text": "新加坡检方加控涉嫌经第三地转运英伟达芯片的嫌疑人，转口贸易与最终用户审查成为焦点。",
            "flavor": "芯片绕了一圈，最后绕回的是执法清单。",
            "round": 2,
            "impacts": [
              {
                "keys": [
                  "cn"
                ],
                "label": "中方（商务部·工信部）",
                "role": "我方",
                "count": 1,
                "deltas": {
                  "interest": -2,
                  "trust": -1
                }
              },
              {
                "keys": [
                  "us"
                ],
                "label": "美方（商务部 BIS）",
                "role": "对方",
                "count": 1,
                "deltas": {
                  "image": 2,
                  "trust": 1
                }
              }
            ],
            "no_effect": false
          },
          {
            "id": "C10",
            "kind": "economy",
            "title": "Stargate 5000 亿美元算力计划",
            "text": "美国宣布 Stargate 计划，拟投入 5000 亿美元建设 AI 数据中心，全球算力军备竞赛升温。",
            "flavor": "当算力被写成国家计划，谈判桌上的每一度电都开始有立场。",
            "round": 4,
            "impacts": [
              {
                "keys": [
                  "cn"
                ],
                "label": "中方（商务部·工信部）",
                "role": "我方",
                "count": 1,
                "deltas": {
                  "interest": -2,
                  "trust": -1
                }
              },
              {
                "keys": [
                  "us"
                ],
                "label": "美方（商务部 BIS）",
                "role": "对方",
                "count": 1,
                "deltas": {
                  "interest": 4,
                  "image": 2,
                  "trust": 1
                }
              }
            ],
            "no_effect": false
          }
        ]
      }
    },
    {
      "label": "加入退出条款：按对方最新取值逐条对齐",
      "cards": [
        "exit_clause"
      ],
      "offers": {
        "芯片算力门槛": 1200,
        "第三国再出口限制": "O2",
        "关键矿产出口安排": "O2",
        "协议退出与救济安排": "O2"
      },
      "base": null,
      "state": {
        "session_id": "3ec44bf6-6c12-402e-b63d-9057c7e9cc62",
        "round": 6,
        "phase": "bargaining",
        "my_offer": {
          "version": 7,
          "offers": {
            "芯片算力门槛": {
              "option": 1200,
              "note": "报价板手填"
            },
            "第三国再出口限制": {
              "option": "O2",
              "note": "报价板手填"
            },
            "关键矿产出口安排": {
              "option": "O2",
              "note": "报价板手填"
            },
            "协议退出与救济安排": {
              "option": "O2",
              "note": "报价板手填"
            }
          }
        },
        "opponent_offer": {
          "version": 8,
          "offers": {
            "芯片算力门槛": {
              "option": 1200,
              "note": "离线演示对手按双方红线取可接受值，不调用模型。"
            },
            "第三国再出口限制": {
              "option": "O2",
              "note": "离线演示对手按双方红线取可接受值，不调用模型。"
            },
            "关键矿产出口安排": {
              "option": "O2",
              "note": "离线演示对手按双方红线取可接受值，不调用模型。"
            },
            "协议退出与救济安排": {
              "option": "O2",
              "note": "离线演示对手按双方红线取可接受值，不调用模型。"
            }
          }
        },
        "open_issues": [],
        "action_history": [
          {
            "action_id": "a000001",
            "round": 1,
            "actor": "cn",
            "action_type": "offer",
            "origin": "human",
            "warnings": [
              "缺少 mood",
              "缺少 round_summary"
            ],
            "event_id": "evt-0001",
            "type": "action",
            "card_id": "anchor_offer",
            "offer_patch": {
              "芯片算力门槛": {
                "option": 900,
                "note": "报价板手填"
              },
              "第三国再出口限制": {
                "option": "O2",
                "note": "报价板手填"
              },
              "关键矿产出口安排": {
                "option": "O2",
                "note": "报价板手填"
              },
              "协议退出与救济安排": {
                "option": "O1",
                "note": "报价板手填"
              }
            },
            "conditions": [],
            "expected_effect": "",
            "public_message": "我方使用「锚定报价」行动卡，态度是提出新的交换方案；报价：「芯片算力门槛」900 TFLOPS(FP16)、「第三国再出口限制」仅对实体清单对象要求许可、「关键矿产出口安排」对民用终端设 30 天快速通道 等 4 条。",
            "version": 1
          },
          {
            "action_id": "a000002",
            "round": 1,
            "actor": "us",
            "action_type": "offer",
            "origin": "opponent_ai",
            "warnings": [],
            "event_id": "evt-0005",
            "type": "action",
            "card_id": null,
            "offer_patch": {
              "芯片算力门槛": {
                "option": 1200,
                "note": "离线演示对手按双方红线取可接受值，不调用模型。"
              }
            },
            "conditions": [],
            "expected_effect": "以双方红线内可接受的取值缩小分歧。",
            "public_message": "我方就「芯片算力门槛」按 1200TFLOPS(FP16)提出具体安排。这些取值兼顾了双方的安全关切与执行能力，愿在此基础上继续磋商，并把剩余分歧逐条对表。",
            "version": 2
          },
          {
            "action_id": "a000003",
            "round": 2,
            "actor": "cn",
            "action_type": "counter_offer",
            "origin": "human",
            "warnings": [
              "缺少 mood",
              "缺少 round_summary"
            ],
            "event_id": "evt-0014",
            "type": "action",
            "card_id": "conditional_concession",
            "offer_patch": {
              "芯片算力门槛": {
                "option": 1000,
                "note": "报价板手填"
              },
              "关键矿产出口安排": {
                "option": "O2",
                "note": "报价板手填"
              },
              "协议退出与救济安排": {
                "option": "O2",
                "note": "报价板手填"
              }
            },
            "conditions": [],
            "expected_effect": "",
            "public_message": "我方使用「条件让步」行动卡，态度是提出新的交换方案；报价：「芯片算力门槛」1000 TFLOPS(FP16)、「关键矿产出口安排」对民用终端设 30 天快速通道、「协议退出与救济安排」双方协商延长履约期。",
            "version": 3
          },
          {
            "action_id": "a000004",
            "round": 2,
            "actor": "us",
            "action_type": "counter_offer",
            "origin": "opponent_ai",
            "warnings": [],
            "event_id": "evt-0018",
            "type": "action",
            "card_id": null,
            "offer_patch": {
              "芯片算力门槛": {
                "option": 1200,
                "note": "离线演示对手按双方红线取可接受值，不调用模型。"
              },
              "第三国再出口限制": {
                "option": "O2",
                "note": "离线演示对手按双方红线取可接受值，不调用模型。"
              }
            },
            "conditions": [],
            "expected_effect": "以双方红线内可接受的取值缩小分歧。",
            "public_message": "我方就「芯片算力门槛」按 1200TFLOPS(FP16)；「第三国再出口限制」采用「仅对实体清单对象要求许可」提出具体安排。这些取值兼顾了双方的安全关切与执行能力，愿在此基础上继续磋商，并把剩余分歧逐条对表。",
            "version": 4
          },
          {
            "action_id": "a000005",
            "round": 3,
            "actor": "cn",
            "action_type": "probe",
            "origin": "human",
            "warnings": [
              "缺少 mood",
              "缺少 round_summary"
            ],
            "event_id": "evt-0023",
            "type": "action",
            "card_id": "probe_priority",
            "offer_patch": {},
            "conditions": [],
            "expected_effect": "",
            "public_message": "我方使用「探询优先级」行动卡，态度是要求对方拿出依据；报价：「芯片算力门槛」1000 TFLOPS(FP16)、「第三国再出口限制」仅对实体清单对象要求许可、「关键矿产出口安排」对民用终端设 30 天快速通道 等 4 条。",
            "version": 4
          },
          {
            "action_id": "a000006",
            "round": 3,
            "actor": "us",
            "action_type": "statement",
            "origin": "opponent_ai",
            "warnings": [],
            "event_id": "evt-0024",
            "type": "action",
            "card_id": "public_commitment",
            "offer_patch": {},
            "conditions": [],
            "expected_effect": "在对方表态前先作程序性说明。",
            "public_message": "我方注意到贵方的表态。在贵方给出明确回应前，我方先就程序作出说明，暂不调整现有方案的条款取值。",
            "version": 4
          },
          {
            "action_id": "a000007",
            "round": 4,
            "actor": "cn",
            "action_type": "offer",
            "origin": "human",
            "warnings": [
              "缺少 mood",
              "缺少 round_summary"
            ],
            "event_id": "evt-0031",
            "type": "action",
            "card_id": "issue_split",
            "offer_patch": {
              "芯片算力门槛": {
                "option": 1100,
                "note": "报价板手填"
              },
              "第三国再出口限制": {
                "option": "O2",
                "note": "报价板手填"
              },
              "关键矿产出口安排": {
                "option": "O2",
                "note": "报价板手填"
              }
            },
            "conditions": [],
            "expected_effect": "",
            "public_message": "我方使用「分拆议题」行动卡，态度是提出新的交换方案；报价：「芯片算力门槛」1100 TFLOPS(FP16)、「第三国再出口限制」仅对实体清单对象要求许可、「关键矿产出口安排」对民用终端设 30 天快速通道。",
            "version": 5
          },
          {
            "action_id": "a000008",
            "round": 4,
            "actor": "us",
            "action_type": "counter_offer",
            "origin": "opponent_ai",
            "warnings": [],
            "event_id": "evt-0034",
            "type": "action",
            "card_id": null,
            "offer_patch": {
              "芯片算力门槛": {
                "option": 1200,
                "note": "离线演示对手按双方红线取可接受值，不调用模型。"
              },
              "第三国再出口限制": {
                "option": "O2",
                "note": "离线演示对手按双方红线取可接受值，不调用模型。"
              },
              "关键矿产出口安排": {
                "option": "O2",
                "note": "离线演示对手按双方红线取可接受值，不调用模型。"
              },
              "协议退出与救济安排": {
                "option": "O2",
                "note": "离线演示对手按双方红线取可接受值，不调用模型。"
              }
            },
            "conditions": [],
            "expected_effect": "以双方红线内可接受的取值缩小分歧。",
            "public_message": "我方就「芯片算力门槛」按 1200TFLOPS(FP16)；「第三国再出口限制」采用「仅对实体清单对象要求许可」；「关键矿产出口安排」采用「对民用终端设 30 天快速通道」；「协议退出与救济安排」采用「双方协商延长履约期」提出具体安排。这些取值兼顾了双方的安全关切与执行能力，愿在此基础上继续磋商，并把剩余分歧逐条对表。",
            "version": 6
          },
          {
            "action_id": "a000009",
            "round": 5,
            "actor": "cn",
            "action_type": "offer",
            "origin": "human",
            "warnings": [
              "缺少 mood",
              "缺少 round_summary"
            ],
            "event_id": "evt-0039",
            "type": "action",
            "card_id": "exit_clause",
            "offer_patch": {
              "芯片算力门槛": {
                "option": 1200,
                "note": "报价板手填"
              },
              "第三国再出口限制": {
                "option": "O2",
                "note": "报价板手填"
              },
              "关键矿产出口安排": {
                "option": "O2",
                "note": "报价板手填"
              },
              "协议退出与救济安排": {
                "option": "O2",
                "note": "报价板手填"
              }
            },
            "conditions": [],
            "expected_effect": "",
            "public_message": "我方使用「加入退出条款」行动卡，态度是要求把承诺写成协议条款；报价：「芯片算力门槛」1200 TFLOPS(FP16)、「第三国再出口限制」仅对实体清单对象要求许可、「关键矿产出口安排」对民用终端设 30 天快速通道 等 4 条。",
            "version": 7
          },
          {
            "action_id": "a000010",
            "round": 5,
            "actor": "us",
            "action_type": "counter_offer",
            "origin": "opponent_ai",
            "warnings": [],
            "event_id": "evt-0041",
            "type": "action",
            "card_id": null,
            "offer_patch": {
              "芯片算力门槛": {
                "option": 1200,
                "note": "离线演示对手按双方红线取可接受值，不调用模型。"
              },
              "第三国再出口限制": {
                "option": "O2",
                "note": "离线演示对手按双方红线取可接受值，不调用模型。"
              },
              "关键矿产出口安排": {
                "option": "O2",
                "note": "离线演示对手按双方红线取可接受值，不调用模型。"
              },
              "协议退出与救济安排": {
                "option": "O2",
                "note": "离线演示对手按双方红线取可接受值，不调用模型。"
              }
            },
            "conditions": [],
            "expected_effect": "以双方红线内可接受的取值缩小分歧。",
            "public_message": "我方就「芯片算力门槛」按 1200TFLOPS(FP16)；「第三国再出口限制」采用「仅对实体清单对象要求许可」；「关键矿产出口安排」采用「对民用终端设 30 天快速通道」；「协议退出与救济安排」采用「双方协商延长履约期」提出具体安排。这些取值兼顾了双方的安全关切与执行能力，愿在此基础上继续磋商，并把剩余分歧逐条对表。",
            "version": 8
          }
        ],
        "status": "active",
        "mode": "offline",
        "clauses": [
          {
            "name": "芯片算力门槛",
            "type": "numeric",
            "unit": "TFLOPS(FP16)",
            "range": {
              "min": 100,
              "max": 5000,
              "step": 100
            },
            "options": null,
            "option_labels": null,
            "initial": 1200
          },
          {
            "name": "第三国再出口限制",
            "type": "enum",
            "unit": "",
            "range": null,
            "options": [
              "O1",
              "O2",
              "O3",
              "O4"
            ],
            "option_labels": {
              "O1": "仅需终端用户声明",
              "O2": "仅对实体清单对象要求许可",
              "O3": "第三国再出口一律事前许可",
              "O4": "禁止经第三国转口"
            },
            "initial": "O2"
          },
          {
            "name": "关键矿产出口安排",
            "type": "enum",
            "unit": "",
            "range": null,
            "options": [
              "O1",
              "O2",
              "O3",
              "O4"
            ],
            "option_labels": {
              "O1": "维持现行出口许可制度",
              "O2": "对民用终端设 30 天快速通道",
              "O3": "设年度配额并接受第三方核查",
              "O4": "取消出口许可"
            },
            "initial": "O2"
          },
          {
            "name": "协议退出与救济安排",
            "type": "enum",
            "unit": "",
            "range": null,
            "options": [
              "O1",
              "O2",
              "O3",
              "O4"
            ],
            "option_labels": {
              "O1": "违约方限期整改并补偿损失",
              "O2": "双方协商延长履约期",
              "O3": "提交第三方仲裁",
              "O4": "单方暂停履行并退出协议"
            },
            "initial": "O2"
          }
        ],
        "version": 10,
        "action_points": 5,
        "action_points_per_round": 5,
        "action_points_left": 5,
        "coach_advice": {
          "status": "ready",
          "basis_round": 6,
          "basis_version": 10,
          "generated_at": "2026-11-24T12:34:04+08:00",
          "items": [
            {
              "id": "ca-10-1",
              "kind": "opportunity",
              "title": "「芯片算力门槛」已见共识",
              "text": "「芯片算力门槛」双方已给出相同取值，可作为本轮交换支点：建议公开确认该项共识，换取对方在未决议题上的让步。",
              "evidence": [
                {
                  "kind": "action",
                  "round": 5,
                  "action_id": "a000009",
                  "clause": "芯片算力门槛",
                  "label": "R5 我方报价",
                  "quote": null
                },
                {
                  "kind": "action",
                  "round": 5,
                  "action_id": "a000010",
                  "clause": "芯片算力门槛",
                  "label": "R5 对手反报价",
                  "quote": null
                }
              ],
              "ap_cost": null,
              "apply_hint": null
            },
            {
              "id": "ca-10-2",
              "kind": "opportunity",
              "title": "「第三国再出口限制」已见共识",
              "text": "「第三国再出口限制」双方已给出相同取值，可作为本轮交换支点：建议公开确认该项共识，换取对方在未决议题上的让步。",
              "evidence": [
                {
                  "kind": "action",
                  "round": 5,
                  "action_id": "a000009",
                  "clause": "第三国再出口限制",
                  "label": "R5 我方报价",
                  "quote": null
                },
                {
                  "kind": "action",
                  "round": 5,
                  "action_id": "a000010",
                  "clause": "第三国再出口限制",
                  "label": "R5 对手反报价",
                  "quote": null
                }
              ],
              "ap_cost": null,
              "apply_hint": null
            },
            {
              "id": "ca-10-3",
              "kind": "opportunity",
              "title": "「关键矿产出口安排」已见共识",
              "text": "「关键矿产出口安排」双方已给出相同取值，可作为本轮交换支点：建议公开确认该项共识，换取对方在未决议题上的让步。",
              "evidence": [
                {
                  "kind": "action",
                  "round": 5,
                  "action_id": "a000009",
                  "clause": "关键矿产出口安排",
                  "label": "R5 我方报价",
                  "quote": null
                },
                {
                  "kind": "action",
                  "round": 5,
                  "action_id": "a000010",
                  "clause": "关键矿产出口安排",
                  "label": "R5 对手反报价",
                  "quote": null
                }
              ],
              "ap_cost": null,
              "apply_hint": null
            },
            {
              "id": "ca-10-4",
              "kind": "opportunity",
              "title": "「协议退出与救济安排」已见共识",
              "text": "「协议退出与救济安排」双方已给出相同取值，可作为本轮交换支点：建议公开确认该项共识，换取对方在未决议题上的让步。",
              "evidence": [
                {
                  "kind": "action",
                  "round": 5,
                  "action_id": "a000009",
                  "clause": "协议退出与救济安排",
                  "label": "R5 我方报价",
                  "quote": null
                },
                {
                  "kind": "action",
                  "round": 5,
                  "action_id": "a000010",
                  "clause": "协议退出与救济安排",
                  "label": "R5 对手反报价",
                  "quote": null
                }
              ],
              "ap_cost": null,
              "apply_hint": null
            }
          ],
          "fail_reason": null
        },
        "available_cards": [
          {
            "id": "anchor_offer",
            "name": "锚定报价",
            "family": "shaping",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "conditional_concession",
            "name": "条件让步",
            "family": "shaping",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "issue_bundle",
            "name": "议题捆绑",
            "family": "shaping",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "issue_split",
            "name": "分拆议题",
            "family": "shaping",
            "quote_board": true,
            "available": false,
            "state": "used",
            "reason": "本局限用 1 次，已用尽",
            "target_clause": null
          },
          {
            "id": "effective_condition",
            "name": "附加生效条件",
            "family": "clause_control",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": "第三国再出口限制"
          },
          {
            "id": "performance_node",
            "name": "设置履约节点",
            "family": "clause_control",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": "关键矿产出口安排"
          },
          {
            "id": "exit_clause",
            "name": "加入退出条款",
            "family": "clause_control",
            "quote_board": true,
            "available": false,
            "state": "cooldown",
            "reason": "冷却至第 7 回合",
            "target_clause": "协议退出与救济安排"
          },
          {
            "id": "final_offer",
            "name": "最后报价",
            "family": "closing",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "probe_priority",
            "name": "探询优先级",
            "family": "info",
            "quote_board": false,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "demand_basis",
            "name": "要求依据",
            "family": "info",
            "quote_board": false,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "verify_capacity",
            "name": "核查履约能力",
            "family": "info",
            "quote_board": false,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "adjourn",
            "name": "暂时休会",
            "family": "procedure",
            "quote_board": false,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "mediation",
            "name": "请求调解",
            "family": "procedure",
            "quote_board": false,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "public_commitment",
            "name": "公开承诺",
            "family": "stance",
            "quote_board": false,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          }
        ],
        "pending_hint": {
          "responder": "cn",
          "version": 8,
          "deferrals_used": 0,
          "deferrals_left": 1,
          "must_resolve": false,
          "text": "等 cn 对 V8 表态，还剩 1 次过渡机会。"
        },
        "speaker_score": {
          "total": 62,
          "position_clarity": 78,
          "diplomatic_tact": 54,
          "emotional_control": 84,
          "substance_quality": 44,
          "feedback": "报价清楚但探询偏少，先问清对方优先项再让步更有空间。",
          "source": "rule"
        },
        "scenario": {
          "id": "scn-chip-controls-0001",
          "title": "中美先进计算芯片出口管制与关键矿产交换",
          "background": "两国就先进计算芯片的出口许可条件长期僵持。美方以国家安全为由限制高算力芯片对华出口，并对经第三国转口设置审查；中方则以关键矿产（稀土、镓、锗）出口许可作为对等筹码。双方均表示愿意谈，但都不接受先单方面让步。本轮为封闭式双边磋商，议题限定在许可门槛、转口限制、关键矿产安排与退出救济四项。",
          "max_rounds": 20,
          "parties": [
            {
              "id": "cn",
              "name": "中方（商务部·工信部）",
              "role": "我方",
              "public_position": "反对泛化国家安全概念、滥用出口管制；主张提高可获许可的先进计算芯片算力门槛；主张维持关键矿产出口的现行许可制度，不接受第三方核查。",
              "actor": "cn"
            },
            {
              "id": "us",
              "name": "美方（商务部 BIS）",
              "role": "对方",
              "public_position": "以国家安全为由管制先进计算半导体，防止先进算力经第三国转口规避管制；关注关键矿产供应的稳定性与终端用途。",
              "actor": "us"
            }
          ],
          "my_party": "cn",
          "opponent_party": "us",
          "clause_roles": {
            "condition": "第三国再出口限制",
            "performance": "关键矿产出口安排",
            "exit": "协议退出与救济安排"
          },
          "redlines": [
            {
              "clause": "芯片算力门槛",
              "text": "不得低于 800 TFLOPS(FP16)"
            },
            {
              "clause": "关键矿产出口安排",
              "text": "不接受「设年度配额并接受第三方核查」"
            },
            {
              "clause": "关键矿产出口安排",
              "text": "不接受「取消出口许可」"
            }
          ]
        },
        "indices": {
          "cn": {
            "interest": 68,
            "image": 70,
            "trust": 43
          },
          "us": {
            "interest": 54,
            "image": 67,
            "trust": 42
          }
        },
        "events": [
          {
            "id": "C07",
            "kind": "scandal",
            "title": "新加坡芯片转运案",
            "text": "新加坡检方加控涉嫌经第三地转运英伟达芯片的嫌疑人，转口贸易与最终用户审查成为焦点。",
            "flavor": "芯片绕了一圈，最后绕回的是执法清单。",
            "round": 2,
            "impacts": [
              {
                "keys": [
                  "cn"
                ],
                "label": "中方（商务部·工信部）",
                "role": "我方",
                "count": 1,
                "deltas": {
                  "interest": -2,
                  "trust": -1
                }
              },
              {
                "keys": [
                  "us"
                ],
                "label": "美方（商务部 BIS）",
                "role": "对方",
                "count": 1,
                "deltas": {
                  "image": 2,
                  "trust": 1
                }
              }
            ],
            "no_effect": false
          },
          {
            "id": "C10",
            "kind": "economy",
            "title": "Stargate 5000 亿美元算力计划",
            "text": "美国宣布 Stargate 计划，拟投入 5000 亿美元建设 AI 数据中心，全球算力军备竞赛升温。",
            "flavor": "当算力被写成国家计划，谈判桌上的每一度电都开始有立场。",
            "round": 4,
            "impacts": [
              {
                "keys": [
                  "cn"
                ],
                "label": "中方（商务部·工信部）",
                "role": "我方",
                "count": 1,
                "deltas": {
                  "interest": -2,
                  "trust": -1
                }
              },
              {
                "keys": [
                  "us"
                ],
                "label": "美方（商务部 BIS）",
                "role": "对方",
                "count": 1,
                "deltas": {
                  "interest": 4,
                  "image": 2,
                  "trust": 1
                }
              }
            ],
            "no_effect": false
          }
        ]
      }
    },
    {
      "label": "接受当前方案，收口签字",
      "cards": [],
      "offers": {},
      "base": "accept",
      "state": {
        "session_id": "3ec44bf6-6c12-402e-b63d-9057c7e9cc62",
        "round": 6,
        "phase": "ended",
        "my_offer": {
          "version": 7,
          "offers": {
            "芯片算力门槛": {
              "option": 1200,
              "note": "报价板手填"
            },
            "第三国再出口限制": {
              "option": "O2",
              "note": "报价板手填"
            },
            "关键矿产出口安排": {
              "option": "O2",
              "note": "报价板手填"
            },
            "协议退出与救济安排": {
              "option": "O2",
              "note": "报价板手填"
            }
          }
        },
        "opponent_offer": {
          "version": 8,
          "offers": {
            "芯片算力门槛": {
              "option": 1200,
              "note": "离线演示对手按双方红线取可接受值，不调用模型。"
            },
            "第三国再出口限制": {
              "option": "O2",
              "note": "离线演示对手按双方红线取可接受值，不调用模型。"
            },
            "关键矿产出口安排": {
              "option": "O2",
              "note": "离线演示对手按双方红线取可接受值，不调用模型。"
            },
            "协议退出与救济安排": {
              "option": "O2",
              "note": "离线演示对手按双方红线取可接受值，不调用模型。"
            }
          }
        },
        "open_issues": [],
        "action_history": [
          {
            "action_id": "a000001",
            "round": 1,
            "actor": "cn",
            "action_type": "offer",
            "origin": "human",
            "warnings": [
              "缺少 mood",
              "缺少 round_summary"
            ],
            "event_id": "evt-0001",
            "type": "action",
            "card_id": "anchor_offer",
            "offer_patch": {
              "芯片算力门槛": {
                "option": 900,
                "note": "报价板手填"
              },
              "第三国再出口限制": {
                "option": "O2",
                "note": "报价板手填"
              },
              "关键矿产出口安排": {
                "option": "O2",
                "note": "报价板手填"
              },
              "协议退出与救济安排": {
                "option": "O1",
                "note": "报价板手填"
              }
            },
            "conditions": [],
            "expected_effect": "",
            "public_message": "我方使用「锚定报价」行动卡，态度是提出新的交换方案；报价：「芯片算力门槛」900 TFLOPS(FP16)、「第三国再出口限制」仅对实体清单对象要求许可、「关键矿产出口安排」对民用终端设 30 天快速通道 等 4 条。",
            "version": 1
          },
          {
            "action_id": "a000002",
            "round": 1,
            "actor": "us",
            "action_type": "offer",
            "origin": "opponent_ai",
            "warnings": [],
            "event_id": "evt-0005",
            "type": "action",
            "card_id": null,
            "offer_patch": {
              "芯片算力门槛": {
                "option": 1200,
                "note": "离线演示对手按双方红线取可接受值，不调用模型。"
              }
            },
            "conditions": [],
            "expected_effect": "以双方红线内可接受的取值缩小分歧。",
            "public_message": "我方就「芯片算力门槛」按 1200TFLOPS(FP16)提出具体安排。这些取值兼顾了双方的安全关切与执行能力，愿在此基础上继续磋商，并把剩余分歧逐条对表。",
            "version": 2
          },
          {
            "action_id": "a000003",
            "round": 2,
            "actor": "cn",
            "action_type": "counter_offer",
            "origin": "human",
            "warnings": [
              "缺少 mood",
              "缺少 round_summary"
            ],
            "event_id": "evt-0014",
            "type": "action",
            "card_id": "conditional_concession",
            "offer_patch": {
              "芯片算力门槛": {
                "option": 1000,
                "note": "报价板手填"
              },
              "关键矿产出口安排": {
                "option": "O2",
                "note": "报价板手填"
              },
              "协议退出与救济安排": {
                "option": "O2",
                "note": "报价板手填"
              }
            },
            "conditions": [],
            "expected_effect": "",
            "public_message": "我方使用「条件让步」行动卡，态度是提出新的交换方案；报价：「芯片算力门槛」1000 TFLOPS(FP16)、「关键矿产出口安排」对民用终端设 30 天快速通道、「协议退出与救济安排」双方协商延长履约期。",
            "version": 3
          },
          {
            "action_id": "a000004",
            "round": 2,
            "actor": "us",
            "action_type": "counter_offer",
            "origin": "opponent_ai",
            "warnings": [],
            "event_id": "evt-0018",
            "type": "action",
            "card_id": null,
            "offer_patch": {
              "芯片算力门槛": {
                "option": 1200,
                "note": "离线演示对手按双方红线取可接受值，不调用模型。"
              },
              "第三国再出口限制": {
                "option": "O2",
                "note": "离线演示对手按双方红线取可接受值，不调用模型。"
              }
            },
            "conditions": [],
            "expected_effect": "以双方红线内可接受的取值缩小分歧。",
            "public_message": "我方就「芯片算力门槛」按 1200TFLOPS(FP16)；「第三国再出口限制」采用「仅对实体清单对象要求许可」提出具体安排。这些取值兼顾了双方的安全关切与执行能力，愿在此基础上继续磋商，并把剩余分歧逐条对表。",
            "version": 4
          },
          {
            "action_id": "a000005",
            "round": 3,
            "actor": "cn",
            "action_type": "probe",
            "origin": "human",
            "warnings": [
              "缺少 mood",
              "缺少 round_summary"
            ],
            "event_id": "evt-0023",
            "type": "action",
            "card_id": "probe_priority",
            "offer_patch": {},
            "conditions": [],
            "expected_effect": "",
            "public_message": "我方使用「探询优先级」行动卡，态度是要求对方拿出依据；报价：「芯片算力门槛」1000 TFLOPS(FP16)、「第三国再出口限制」仅对实体清单对象要求许可、「关键矿产出口安排」对民用终端设 30 天快速通道 等 4 条。",
            "version": 4
          },
          {
            "action_id": "a000006",
            "round": 3,
            "actor": "us",
            "action_type": "statement",
            "origin": "opponent_ai",
            "warnings": [],
            "event_id": "evt-0024",
            "type": "action",
            "card_id": "public_commitment",
            "offer_patch": {},
            "conditions": [],
            "expected_effect": "在对方表态前先作程序性说明。",
            "public_message": "我方注意到贵方的表态。在贵方给出明确回应前，我方先就程序作出说明，暂不调整现有方案的条款取值。",
            "version": 4
          },
          {
            "action_id": "a000007",
            "round": 4,
            "actor": "cn",
            "action_type": "offer",
            "origin": "human",
            "warnings": [
              "缺少 mood",
              "缺少 round_summary"
            ],
            "event_id": "evt-0031",
            "type": "action",
            "card_id": "issue_split",
            "offer_patch": {
              "芯片算力门槛": {
                "option": 1100,
                "note": "报价板手填"
              },
              "第三国再出口限制": {
                "option": "O2",
                "note": "报价板手填"
              },
              "关键矿产出口安排": {
                "option": "O2",
                "note": "报价板手填"
              }
            },
            "conditions": [],
            "expected_effect": "",
            "public_message": "我方使用「分拆议题」行动卡，态度是提出新的交换方案；报价：「芯片算力门槛」1100 TFLOPS(FP16)、「第三国再出口限制」仅对实体清单对象要求许可、「关键矿产出口安排」对民用终端设 30 天快速通道。",
            "version": 5
          },
          {
            "action_id": "a000008",
            "round": 4,
            "actor": "us",
            "action_type": "counter_offer",
            "origin": "opponent_ai",
            "warnings": [],
            "event_id": "evt-0034",
            "type": "action",
            "card_id": null,
            "offer_patch": {
              "芯片算力门槛": {
                "option": 1200,
                "note": "离线演示对手按双方红线取可接受值，不调用模型。"
              },
              "第三国再出口限制": {
                "option": "O2",
                "note": "离线演示对手按双方红线取可接受值，不调用模型。"
              },
              "关键矿产出口安排": {
                "option": "O2",
                "note": "离线演示对手按双方红线取可接受值，不调用模型。"
              },
              "协议退出与救济安排": {
                "option": "O2",
                "note": "离线演示对手按双方红线取可接受值，不调用模型。"
              }
            },
            "conditions": [],
            "expected_effect": "以双方红线内可接受的取值缩小分歧。",
            "public_message": "我方就「芯片算力门槛」按 1200TFLOPS(FP16)；「第三国再出口限制」采用「仅对实体清单对象要求许可」；「关键矿产出口安排」采用「对民用终端设 30 天快速通道」；「协议退出与救济安排」采用「双方协商延长履约期」提出具体安排。这些取值兼顾了双方的安全关切与执行能力，愿在此基础上继续磋商，并把剩余分歧逐条对表。",
            "version": 6
          },
          {
            "action_id": "a000009",
            "round": 5,
            "actor": "cn",
            "action_type": "offer",
            "origin": "human",
            "warnings": [
              "缺少 mood",
              "缺少 round_summary"
            ],
            "event_id": "evt-0039",
            "type": "action",
            "card_id": "exit_clause",
            "offer_patch": {
              "芯片算力门槛": {
                "option": 1200,
                "note": "报价板手填"
              },
              "第三国再出口限制": {
                "option": "O2",
                "note": "报价板手填"
              },
              "关键矿产出口安排": {
                "option": "O2",
                "note": "报价板手填"
              },
              "协议退出与救济安排": {
                "option": "O2",
                "note": "报价板手填"
              }
            },
            "conditions": [],
            "expected_effect": "",
            "public_message": "我方使用「加入退出条款」行动卡，态度是要求把承诺写成协议条款；报价：「芯片算力门槛」1200 TFLOPS(FP16)、「第三国再出口限制」仅对实体清单对象要求许可、「关键矿产出口安排」对民用终端设 30 天快速通道 等 4 条。",
            "version": 7
          },
          {
            "action_id": "a000010",
            "round": 5,
            "actor": "us",
            "action_type": "counter_offer",
            "origin": "opponent_ai",
            "warnings": [],
            "event_id": "evt-0041",
            "type": "action",
            "card_id": null,
            "offer_patch": {
              "芯片算力门槛": {
                "option": 1200,
                "note": "离线演示对手按双方红线取可接受值，不调用模型。"
              },
              "第三国再出口限制": {
                "option": "O2",
                "note": "离线演示对手按双方红线取可接受值，不调用模型。"
              },
              "关键矿产出口安排": {
                "option": "O2",
                "note": "离线演示对手按双方红线取可接受值，不调用模型。"
              },
              "协议退出与救济安排": {
                "option": "O2",
                "note": "离线演示对手按双方红线取可接受值，不调用模型。"
              }
            },
            "conditions": [],
            "expected_effect": "以双方红线内可接受的取值缩小分歧。",
            "public_message": "我方就「芯片算力门槛」按 1200TFLOPS(FP16)；「第三国再出口限制」采用「仅对实体清单对象要求许可」；「关键矿产出口安排」采用「对民用终端设 30 天快速通道」；「协议退出与救济安排」采用「双方协商延长履约期」提出具体安排。这些取值兼顾了双方的安全关切与执行能力，愿在此基础上继续磋商，并把剩余分歧逐条对表。",
            "version": 8
          },
          {
            "action_id": "a000011",
            "round": 6,
            "actor": "cn",
            "action_type": "accept",
            "origin": "human",
            "warnings": [
              "缺少 mood",
              "缺少 round_summary"
            ],
            "event_id": "evt-0044",
            "type": "action",
            "card_id": null,
            "offer_patch": {},
            "conditions": [],
            "expected_effect": "",
            "public_message": "我方接受对方现行方案；报价：按对方现行报价成交。",
            "version": 8
          }
        ],
        "status": "ended",
        "mode": "offline",
        "clauses": [
          {
            "name": "芯片算力门槛",
            "type": "numeric",
            "unit": "TFLOPS(FP16)",
            "range": {
              "min": 100,
              "max": 5000,
              "step": 100
            },
            "options": null,
            "option_labels": null,
            "initial": 1200
          },
          {
            "name": "第三国再出口限制",
            "type": "enum",
            "unit": "",
            "range": null,
            "options": [
              "O1",
              "O2",
              "O3",
              "O4"
            ],
            "option_labels": {
              "O1": "仅需终端用户声明",
              "O2": "仅对实体清单对象要求许可",
              "O3": "第三国再出口一律事前许可",
              "O4": "禁止经第三国转口"
            },
            "initial": "O2"
          },
          {
            "name": "关键矿产出口安排",
            "type": "enum",
            "unit": "",
            "range": null,
            "options": [
              "O1",
              "O2",
              "O3",
              "O4"
            ],
            "option_labels": {
              "O1": "维持现行出口许可制度",
              "O2": "对民用终端设 30 天快速通道",
              "O3": "设年度配额并接受第三方核查",
              "O4": "取消出口许可"
            },
            "initial": "O2"
          },
          {
            "name": "协议退出与救济安排",
            "type": "enum",
            "unit": "",
            "range": null,
            "options": [
              "O1",
              "O2",
              "O3",
              "O4"
            ],
            "option_labels": {
              "O1": "违约方限期整改并补偿损失",
              "O2": "双方协商延长履约期",
              "O3": "提交第三方仲裁",
              "O4": "单方暂停履行并退出协议"
            },
            "initial": "O2"
          }
        ],
        "version": 11,
        "action_points": 5,
        "action_points_per_round": 5,
        "action_points_left": 5,
        "coach_advice": {
          "status": "ready",
          "basis_round": 6,
          "basis_version": 11,
          "generated_at": "2026-11-24T12:34:04+08:00",
          "items": [
            {
              "id": "ca-11-1",
              "kind": "opportunity",
              "title": "「芯片算力门槛」已见共识",
              "text": "「芯片算力门槛」双方已给出相同取值，可作为本轮交换支点：建议公开确认该项共识，换取对方在未决议题上的让步。",
              "evidence": [
                {
                  "kind": "action",
                  "round": 5,
                  "action_id": "a000009",
                  "clause": "芯片算力门槛",
                  "label": "R5 我方报价",
                  "quote": null
                },
                {
                  "kind": "action",
                  "round": 5,
                  "action_id": "a000010",
                  "clause": "芯片算力门槛",
                  "label": "R5 对手反报价",
                  "quote": null
                }
              ],
              "ap_cost": null,
              "apply_hint": null
            },
            {
              "id": "ca-11-2",
              "kind": "opportunity",
              "title": "「第三国再出口限制」已见共识",
              "text": "「第三国再出口限制」双方已给出相同取值，可作为本轮交换支点：建议公开确认该项共识，换取对方在未决议题上的让步。",
              "evidence": [
                {
                  "kind": "action",
                  "round": 5,
                  "action_id": "a000009",
                  "clause": "第三国再出口限制",
                  "label": "R5 我方报价",
                  "quote": null
                },
                {
                  "kind": "action",
                  "round": 5,
                  "action_id": "a000010",
                  "clause": "第三国再出口限制",
                  "label": "R5 对手反报价",
                  "quote": null
                }
              ],
              "ap_cost": null,
              "apply_hint": null
            },
            {
              "id": "ca-11-3",
              "kind": "opportunity",
              "title": "「关键矿产出口安排」已见共识",
              "text": "「关键矿产出口安排」双方已给出相同取值，可作为本轮交换支点：建议公开确认该项共识，换取对方在未决议题上的让步。",
              "evidence": [
                {
                  "kind": "action",
                  "round": 5,
                  "action_id": "a000009",
                  "clause": "关键矿产出口安排",
                  "label": "R5 我方报价",
                  "quote": null
                },
                {
                  "kind": "action",
                  "round": 5,
                  "action_id": "a000010",
                  "clause": "关键矿产出口安排",
                  "label": "R5 对手反报价",
                  "quote": null
                }
              ],
              "ap_cost": null,
              "apply_hint": null
            },
            {
              "id": "ca-11-4",
              "kind": "opportunity",
              "title": "「协议退出与救济安排」已见共识",
              "text": "「协议退出与救济安排」双方已给出相同取值，可作为本轮交换支点：建议公开确认该项共识，换取对方在未决议题上的让步。",
              "evidence": [
                {
                  "kind": "action",
                  "round": 5,
                  "action_id": "a000009",
                  "clause": "协议退出与救济安排",
                  "label": "R5 我方报价",
                  "quote": null
                },
                {
                  "kind": "action",
                  "round": 5,
                  "action_id": "a000010",
                  "clause": "协议退出与救济安排",
                  "label": "R5 对手反报价",
                  "quote": null
                }
              ],
              "ap_cost": null,
              "apply_hint": null
            }
          ],
          "fail_reason": null
        },
        "available_cards": [
          {
            "id": "anchor_offer",
            "name": "锚定报价",
            "family": "shaping",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "conditional_concession",
            "name": "条件让步",
            "family": "shaping",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "issue_bundle",
            "name": "议题捆绑",
            "family": "shaping",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "issue_split",
            "name": "分拆议题",
            "family": "shaping",
            "quote_board": true,
            "available": false,
            "state": "used",
            "reason": "本局限用 1 次，已用尽",
            "target_clause": null
          },
          {
            "id": "effective_condition",
            "name": "附加生效条件",
            "family": "clause_control",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": "第三国再出口限制"
          },
          {
            "id": "performance_node",
            "name": "设置履约节点",
            "family": "clause_control",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": "关键矿产出口安排"
          },
          {
            "id": "exit_clause",
            "name": "加入退出条款",
            "family": "clause_control",
            "quote_board": true,
            "available": false,
            "state": "cooldown",
            "reason": "冷却至第 7 回合",
            "target_clause": "协议退出与救济安排"
          },
          {
            "id": "final_offer",
            "name": "最后报价",
            "family": "closing",
            "quote_board": true,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "probe_priority",
            "name": "探询优先级",
            "family": "info",
            "quote_board": false,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "demand_basis",
            "name": "要求依据",
            "family": "info",
            "quote_board": false,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "verify_capacity",
            "name": "核查履约能力",
            "family": "info",
            "quote_board": false,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "adjourn",
            "name": "暂时休会",
            "family": "procedure",
            "quote_board": false,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "mediation",
            "name": "请求调解",
            "family": "procedure",
            "quote_board": false,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          },
          {
            "id": "public_commitment",
            "name": "公开承诺",
            "family": "stance",
            "quote_board": false,
            "available": true,
            "state": "ready",
            "reason": "",
            "target_clause": null
          }
        ],
        "pending_hint": {
          "responder": "cn",
          "version": 8,
          "deferrals_used": 0,
          "deferrals_left": 1,
          "must_resolve": false,
          "text": "等 cn 对 V8 表态，还剩 1 次过渡机会。"
        },
        "speaker_score": {
          "total": 83,
          "position_clarity": 82,
          "diplomatic_tact": 56,
          "emotional_control": 91,
          "substance_quality": 94,
          "feedback": "达成完整协议，报价清楚、对价也换到了，继续保持节奏。",
          "source": "rule"
        },
        "scenario": {
          "id": "scn-chip-controls-0001",
          "title": "中美先进计算芯片出口管制与关键矿产交换",
          "background": "两国就先进计算芯片的出口许可条件长期僵持。美方以国家安全为由限制高算力芯片对华出口，并对经第三国转口设置审查；中方则以关键矿产（稀土、镓、锗）出口许可作为对等筹码。双方均表示愿意谈，但都不接受先单方面让步。本轮为封闭式双边磋商，议题限定在许可门槛、转口限制、关键矿产安排与退出救济四项。",
          "max_rounds": 20,
          "parties": [
            {
              "id": "cn",
              "name": "中方（商务部·工信部）",
              "role": "我方",
              "public_position": "反对泛化国家安全概念、滥用出口管制；主张提高可获许可的先进计算芯片算力门槛；主张维持关键矿产出口的现行许可制度，不接受第三方核查。",
              "actor": "cn"
            },
            {
              "id": "us",
              "name": "美方（商务部 BIS）",
              "role": "对方",
              "public_position": "以国家安全为由管制先进计算半导体，防止先进算力经第三国转口规避管制；关注关键矿产供应的稳定性与终端用途。",
              "actor": "us"
            }
          ],
          "my_party": "cn",
          "opponent_party": "us",
          "clause_roles": {
            "condition": "第三国再出口限制",
            "performance": "关键矿产出口安排",
            "exit": "协议退出与救济安排"
          },
          "redlines": [
            {
              "clause": "芯片算力门槛",
              "text": "不得低于 800 TFLOPS(FP16)"
            },
            {
              "clause": "关键矿产出口安排",
              "text": "不接受「设年度配额并接受第三方核查」"
            },
            {
              "clause": "关键矿产出口安排",
              "text": "不接受「取消出口许可」"
            }
          ]
        },
        "indices": {
          "cn": {
            "interest": 68,
            "image": 73,
            "trust": 45
          },
          "us": {
            "interest": 54,
            "image": 67,
            "trust": 42
          }
        },
        "events": [
          {
            "id": "C07",
            "kind": "scandal",
            "title": "新加坡芯片转运案",
            "text": "新加坡检方加控涉嫌经第三地转运英伟达芯片的嫌疑人，转口贸易与最终用户审查成为焦点。",
            "flavor": "芯片绕了一圈，最后绕回的是执法清单。",
            "round": 2,
            "impacts": [
              {
                "keys": [
                  "cn"
                ],
                "label": "中方（商务部·工信部）",
                "role": "我方",
                "count": 1,
                "deltas": {
                  "interest": -2,
                  "trust": -1
                }
              },
              {
                "keys": [
                  "us"
                ],
                "label": "美方（商务部 BIS）",
                "role": "对方",
                "count": 1,
                "deltas": {
                  "image": 2,
                  "trust": 1
                }
              }
            ],
            "no_effect": false
          },
          {
            "id": "C10",
            "kind": "economy",
            "title": "Stargate 5000 亿美元算力计划",
            "text": "美国宣布 Stargate 计划，拟投入 5000 亿美元建设 AI 数据中心，全球算力军备竞赛升温。",
            "flavor": "当算力被写成国家计划，谈判桌上的每一度电都开始有立场。",
            "round": 4,
            "impacts": [
              {
                "keys": [
                  "cn"
                ],
                "label": "中方（商务部·工信部）",
                "role": "我方",
                "count": 1,
                "deltas": {
                  "interest": -2,
                  "trust": -1
                }
              },
              {
                "keys": [
                  "us"
                ],
                "label": "美方（商务部 BIS）",
                "role": "对方",
                "count": 1,
                "deltas": {
                  "interest": 4,
                  "image": 2,
                  "trust": 1
                }
              }
            ],
            "no_effect": false
          }
        ]
      }
    }
  ],
  "debrief": {
    "debrief": {
      "session_id": "3ec44bf6-6c12-402e-b63d-9057c7e9cc62",
      "scenario_id": "scn-chip-controls-0001",
      "round": 6,
      "phase": "ended",
      "current_version": 8,
      "offers": [
        {
          "action_id": "a000001",
          "actor": "cn",
          "version": 1,
          "clauses": {
            "芯片算力门槛": {
              "option": 900,
              "note": "报价板手填"
            },
            "第三国再出口限制": {
              "option": "O2",
              "note": "报价板手填"
            },
            "关键矿产出口安排": {
              "option": "O2",
              "note": "报价板手填"
            },
            "协议退出与救济安排": {
              "option": "O1",
              "note": "报价板手填"
            }
          },
          "created_round": 1,
          "kind": "offer",
          "conditions": []
        },
        {
          "action_id": "a000002",
          "actor": "us",
          "version": 2,
          "clauses": {
            "芯片算力门槛": {
              "option": 1200,
              "note": "离线演示对手按双方红线取可接受值，不调用模型。"
            }
          },
          "created_round": 1,
          "kind": "offer",
          "conditions": []
        },
        {
          "action_id": "a000003",
          "actor": "cn",
          "version": 3,
          "clauses": {
            "芯片算力门槛": {
              "option": 1000,
              "note": "报价板手填"
            },
            "第三国再出口限制": {
              "option": "O2",
              "note": "报价板手填"
            },
            "关键矿产出口安排": {
              "option": "O2",
              "note": "报价板手填"
            },
            "协议退出与救济安排": {
              "option": "O2",
              "note": "报价板手填"
            }
          },
          "created_round": 2,
          "kind": "counter_offer",
          "conditions": []
        },
        {
          "action_id": "a000004",
          "actor": "us",
          "version": 4,
          "clauses": {
            "芯片算力门槛": {
              "option": 1200,
              "note": "离线演示对手按双方红线取可接受值，不调用模型。"
            },
            "第三国再出口限制": {
              "option": "O2",
              "note": "离线演示对手按双方红线取可接受值，不调用模型。"
            }
          },
          "created_round": 2,
          "kind": "counter_offer",
          "conditions": []
        },
        {
          "action_id": "a000007",
          "actor": "cn",
          "version": 5,
          "clauses": {
            "芯片算力门槛": {
              "option": 1100,
              "note": "报价板手填"
            },
            "第三国再出口限制": {
              "option": "O2",
              "note": "报价板手填"
            },
            "关键矿产出口安排": {
              "option": "O2",
              "note": "报价板手填"
            },
            "协议退出与救济安排": {
              "option": "O2",
              "note": "报价板手填"
            }
          },
          "created_round": 4,
          "kind": "offer",
          "conditions": []
        },
        {
          "action_id": "a000008",
          "actor": "us",
          "version": 6,
          "clauses": {
            "芯片算力门槛": {
              "option": 1200,
              "note": "离线演示对手按双方红线取可接受值，不调用模型。"
            },
            "第三国再出口限制": {
              "option": "O2",
              "note": "离线演示对手按双方红线取可接受值，不调用模型。"
            },
            "关键矿产出口安排": {
              "option": "O2",
              "note": "离线演示对手按双方红线取可接受值，不调用模型。"
            },
            "协议退出与救济安排": {
              "option": "O2",
              "note": "离线演示对手按双方红线取可接受值，不调用模型。"
            }
          },
          "created_round": 4,
          "kind": "counter_offer",
          "conditions": []
        },
        {
          "action_id": "a000009",
          "actor": "cn",
          "version": 7,
          "clauses": {
            "芯片算力门槛": {
              "option": 1200,
              "note": "报价板手填"
            },
            "第三国再出口限制": {
              "option": "O2",
              "note": "报价板手填"
            },
            "关键矿产出口安排": {
              "option": "O2",
              "note": "报价板手填"
            },
            "协议退出与救济安排": {
              "option": "O2",
              "note": "报价板手填"
            }
          },
          "created_round": 5,
          "kind": "offer",
          "conditions": []
        },
        {
          "action_id": "a000010",
          "actor": "us",
          "version": 8,
          "clauses": {
            "芯片算力门槛": {
              "option": 1200,
              "note": "离线演示对手按双方红线取可接受值，不调用模型。"
            },
            "第三国再出口限制": {
              "option": "O2",
              "note": "离线演示对手按双方红线取可接受值，不调用模型。"
            },
            "关键矿产出口安排": {
              "option": "O2",
              "note": "离线演示对手按双方红线取可接受值，不调用模型。"
            },
            "协议退出与救济安排": {
              "option": "O2",
              "note": "离线演示对手按双方红线取可接受值，不调用模型。"
            }
          },
          "created_round": 5,
          "kind": "counter_offer",
          "conditions": []
        }
      ],
      "agreement": {
        "action_id": "a000011",
        "actor": "cn",
        "version": 8,
        "clauses": {
          "芯片算力门槛": {
            "option": 1200,
            "note": "离线演示对手按双方红线取可接受值，不调用模型。"
          },
          "第三国再出口限制": {
            "option": "O2",
            "note": "离线演示对手按双方红线取可接受值，不调用模型。"
          },
          "关键矿产出口安排": {
            "option": "O2",
            "note": "离线演示对手按双方红线取可接受值，不调用模型。"
          },
          "协议退出与救济安排": {
            "option": "O2",
            "note": "离线演示对手按双方红线取可接受值，不调用模型。"
          }
        },
        "created_round": 6,
        "kind": "agreement",
        "conditions": []
      },
      "open_issues": [],
      "action_points": 9,
      "public_events": [
        {
          "event_id": "evt-0001",
          "type": "action",
          "round": 1,
          "action_id": "a000001",
          "actor": "cn",
          "action_type": "offer",
          "card_id": "anchor_offer",
          "offer_patch": {
            "芯片算力门槛": {
              "option": 900,
              "note": "报价板手填"
            },
            "第三国再出口限制": {
              "option": "O2",
              "note": "报价板手填"
            },
            "关键矿产出口安排": {
              "option": "O2",
              "note": "报价板手填"
            },
            "协议退出与救济安排": {
              "option": "O1",
              "note": "报价板手填"
            }
          },
          "conditions": [],
          "expected_effect": "",
          "public_message": "我方使用「锚定报价」行动卡，态度是提出新的交换方案；报价：「芯片算力门槛」900 TFLOPS(FP16)、「第三国再出口限制」仅对实体清单对象要求许可、「关键矿产出口安排」对民用终端设 30 天快速通道 等 4 条。",
          "version": 1
        },
        {
          "event_id": "evt-0002",
          "type": "index_change",
          "round": 1,
          "party": "cn",
          "index": "interest",
          "before": 75,
          "after": 57,
          "delta": -18,
          "requested_delta": -18,
          "clamped": false,
          "reason": "条款效用重算",
          "source": "a000001"
        },
        {
          "event_id": "evt-0003",
          "type": "index_change",
          "round": 1,
          "party": "us",
          "index": "interest",
          "before": 31,
          "after": 58,
          "delta": 27,
          "requested_delta": 27,
          "clamped": false,
          "reason": "条款效用重算",
          "source": "a000001"
        },
        {
          "event_id": "evt-0004",
          "type": "index_change",
          "round": 1,
          "party": "cn",
          "index": "image",
          "before": 60,
          "after": 63,
          "delta": 3,
          "requested_delta": 3,
          "clamped": false,
          "reason": "发言标签：constructive_proposal:moderate/conditional_concession:moderate",
          "source": "a000001"
        },
        {
          "event_id": "evt-0005",
          "type": "action",
          "round": 1,
          "action_id": "a000002",
          "actor": "us",
          "action_type": "offer",
          "card_id": null,
          "offer_patch": {
            "芯片算力门槛": {
              "option": 1200,
              "note": "离线演示对手按双方红线取可接受值，不调用模型。"
            }
          },
          "conditions": [],
          "expected_effect": "以双方红线内可接受的取值缩小分歧。",
          "public_message": "我方就「芯片算力门槛」按 1200TFLOPS(FP16)提出具体安排。这些取值兼顾了双方的安全关切与执行能力，愿在此基础上继续磋商，并把剩余分歧逐条对表。",
          "version": 2
        },
        {
          "event_id": "evt-0006",
          "type": "index_change",
          "round": 1,
          "party": "cn",
          "index": "interest",
          "before": 57,
          "after": 75,
          "delta": 18,
          "requested_delta": 18,
          "clamped": false,
          "reason": "条款效用重算",
          "source": "a000002"
        },
        {
          "event_id": "evt-0007",
          "type": "index_change",
          "round": 1,
          "party": "us",
          "index": "interest",
          "before": 58,
          "after": 47,
          "delta": -11,
          "requested_delta": -11,
          "clamped": false,
          "reason": "条款效用重算",
          "source": "a000002"
        },
        {
          "event_id": "evt-0008",
          "type": "index_change",
          "round": 1,
          "party": "us",
          "index": "image",
          "before": 55,
          "after": 57,
          "delta": 2,
          "requested_delta": 2,
          "clamped": false,
          "reason": "发言标签：constructive_proposal:slight/conditional_concession:slight",
          "source": "a000002"
        },
        {
          "event_id": "evt-0009",
          "type": "round_advanced",
          "round": 2,
          "rounds_without_offer": 0
        },
        {
          "event_id": "evt-0010",
          "type": "index_change",
          "round": 2,
          "party": "cn",
          "index": "interest",
          "before": 75,
          "after": 73,
          "delta": -2,
          "requested_delta": -2,
          "clamped": false,
          "reason": "突发事件：新加坡芯片转运案",
          "source": "event:C07"
        },
        {
          "event_id": "evt-0011",
          "type": "index_change",
          "round": 2,
          "party": "cn",
          "index": "trust",
          "before": 45,
          "after": 44,
          "delta": -1,
          "requested_delta": -1,
          "clamped": false,
          "reason": "突发事件：新加坡芯片转运案",
          "source": "event:C07"
        },
        {
          "event_id": "evt-0012",
          "type": "index_change",
          "round": 2,
          "party": "us",
          "index": "image",
          "before": 57,
          "after": 59,
          "delta": 2,
          "requested_delta": 2,
          "clamped": false,
          "reason": "突发事件：新加坡芯片转运案",
          "source": "event:C07"
        },
        {
          "event_id": "evt-0013",
          "type": "index_change",
          "round": 2,
          "party": "us",
          "index": "trust",
          "before": 40,
          "after": 41,
          "delta": 1,
          "requested_delta": 1,
          "clamped": false,
          "reason": "突发事件：新加坡芯片转运案",
          "source": "event:C07"
        },
        {
          "event_id": "evt-0014",
          "type": "action",
          "round": 2,
          "action_id": "a000003",
          "actor": "cn",
          "action_type": "counter_offer",
          "card_id": "conditional_concession",
          "offer_patch": {
            "芯片算力门槛": {
              "option": 1000,
              "note": "报价板手填"
            },
            "关键矿产出口安排": {
              "option": "O2",
              "note": "报价板手填"
            },
            "协议退出与救济安排": {
              "option": "O2",
              "note": "报价板手填"
            }
          },
          "conditions": [],
          "expected_effect": "",
          "public_message": "我方使用「条件让步」行动卡，态度是提出新的交换方案；报价：「芯片算力门槛」1000 TFLOPS(FP16)、「关键矿产出口安排」对民用终端设 30 天快速通道、「协议退出与救济安排」双方协商延长履约期。",
          "version": 3
        },
        {
          "event_id": "evt-0015",
          "type": "index_change",
          "round": 2,
          "party": "cn",
          "index": "interest",
          "before": 73,
          "after": 56,
          "delta": -17,
          "requested_delta": -17,
          "clamped": false,
          "reason": "条款效用重算",
          "source": "a000003"
        },
        {
          "event_id": "evt-0016",
          "type": "index_change",
          "round": 2,
          "party": "us",
          "index": "interest",
          "before": 47,
          "after": 61,
          "delta": 14,
          "requested_delta": 14,
          "clamped": false,
          "reason": "条款效用重算",
          "source": "a000003"
        },
        {
          "event_id": "evt-0017",
          "type": "index_change",
          "round": 2,
          "party": "cn",
          "index": "image",
          "before": 63,
          "after": 66,
          "delta": 3,
          "requested_delta": 3,
          "clamped": false,
          "reason": "发言标签：constructive_proposal:moderate/conditional_concession:moderate",
          "source": "a000003"
        },
        {
          "event_id": "evt-0018",
          "type": "action",
          "round": 2,
          "action_id": "a000004",
          "actor": "us",
          "action_type": "counter_offer",
          "card_id": null,
          "offer_patch": {
            "芯片算力门槛": {
              "option": 1200,
              "note": "离线演示对手按双方红线取可接受值，不调用模型。"
            },
            "第三国再出口限制": {
              "option": "O2",
              "note": "离线演示对手按双方红线取可接受值，不调用模型。"
            }
          },
          "conditions": [],
          "expected_effect": "以双方红线内可接受的取值缩小分歧。",
          "public_message": "我方就「芯片算力门槛」按 1200TFLOPS(FP16)；「第三国再出口限制」采用「仅对实体清单对象要求许可」提出具体安排。这些取值兼顾了双方的安全关切与执行能力，愿在此基础上继续磋商，并把剩余分歧逐条对表。",
          "version": 4
        },
        {
          "event_id": "evt-0019",
          "type": "index_change",
          "round": 2,
          "party": "cn",
          "index": "interest",
          "before": 56,
          "after": 68,
          "delta": 12,
          "requested_delta": 12,
          "clamped": false,
          "reason": "条款效用重算",
          "source": "a000004"
        },
        {
          "event_id": "evt-0020",
          "type": "index_change",
          "round": 2,
          "party": "us",
          "index": "interest",
          "before": 61,
          "after": 54,
          "delta": -7,
          "requested_delta": -7,
          "clamped": false,
          "reason": "条款效用重算",
          "source": "a000004"
        },
        {
          "event_id": "evt-0021",
          "type": "index_change",
          "round": 2,
          "party": "us",
          "index": "image",
          "before": 59,
          "after": 61,
          "delta": 2,
          "requested_delta": 2,
          "clamped": false,
          "reason": "发言标签：constructive_proposal:slight/conditional_concession:slight",
          "source": "a000004"
        },
        {
          "event_id": "evt-0022",
          "type": "round_advanced",
          "round": 3,
          "rounds_without_offer": 0
        },
        {
          "event_id": "evt-0023",
          "type": "action",
          "round": 3,
          "action_id": "a000005",
          "actor": "cn",
          "action_type": "probe",
          "card_id": "probe_priority",
          "offer_patch": {},
          "conditions": [],
          "expected_effect": "",
          "public_message": "我方使用「探询优先级」行动卡，态度是要求对方拿出依据；报价：「芯片算力门槛」1000 TFLOPS(FP16)、「第三国再出口限制」仅对实体清单对象要求许可、「关键矿产出口安排」对民用终端设 30 天快速通道 等 4 条。",
          "version": 4
        },
        {
          "event_id": "evt-0024",
          "type": "action",
          "round": 3,
          "action_id": "a000006",
          "actor": "us",
          "action_type": "statement",
          "card_id": "public_commitment",
          "offer_patch": {},
          "conditions": [],
          "expected_effect": "在对方表态前先作程序性说明。",
          "public_message": "我方注意到贵方的表态。在贵方给出明确回应前，我方先就程序作出说明，暂不调整现有方案的条款取值。",
          "version": 4
        },
        {
          "event_id": "evt-0025",
          "type": "round_advanced",
          "round": 4,
          "rounds_without_offer": 1
        },
        {
          "event_id": "evt-0026",
          "type": "index_change",
          "round": 4,
          "party": "cn",
          "index": "interest",
          "before": 68,
          "after": 66,
          "delta": -2,
          "requested_delta": -2,
          "clamped": false,
          "reason": "突发事件：Stargate 5000 亿美元算力计划",
          "source": "event:C10"
        },
        {
          "event_id": "evt-0027",
          "type": "index_change",
          "round": 4,
          "party": "cn",
          "index": "trust",
          "before": 44,
          "after": 43,
          "delta": -1,
          "requested_delta": -1,
          "clamped": false,
          "reason": "突发事件：Stargate 5000 亿美元算力计划",
          "source": "event:C10"
        },
        {
          "event_id": "evt-0028",
          "type": "index_change",
          "round": 4,
          "party": "us",
          "index": "interest",
          "before": 54,
          "after": 58,
          "delta": 4,
          "requested_delta": 4,
          "clamped": false,
          "reason": "突发事件：Stargate 5000 亿美元算力计划",
          "source": "event:C10"
        },
        {
          "event_id": "evt-0029",
          "type": "index_change",
          "round": 4,
          "party": "us",
          "index": "image",
          "before": 61,
          "after": 63,
          "delta": 2,
          "requested_delta": 2,
          "clamped": false,
          "reason": "突发事件：Stargate 5000 亿美元算力计划",
          "source": "event:C10"
        },
        {
          "event_id": "evt-0030",
          "type": "index_change",
          "round": 4,
          "party": "us",
          "index": "trust",
          "before": 41,
          "after": 42,
          "delta": 1,
          "requested_delta": 1,
          "clamped": false,
          "reason": "突发事件：Stargate 5000 亿美元算力计划",
          "source": "event:C10"
        },
        {
          "event_id": "evt-0031",
          "type": "action",
          "round": 4,
          "action_id": "a000007",
          "actor": "cn",
          "action_type": "offer",
          "card_id": "issue_split",
          "offer_patch": {
            "芯片算力门槛": {
              "option": 1100,
              "note": "报价板手填"
            },
            "第三国再出口限制": {
              "option": "O2",
              "note": "报价板手填"
            },
            "关键矿产出口安排": {
              "option": "O2",
              "note": "报价板手填"
            }
          },
          "conditions": [],
          "expected_effect": "",
          "public_message": "我方使用「分拆议题」行动卡，态度是提出新的交换方案；报价：「芯片算力门槛」1100 TFLOPS(FP16)、「第三国再出口限制」仅对实体清单对象要求许可、「关键矿产出口安排」对民用终端设 30 天快速通道。",
          "version": 5
        },
        {
          "event_id": "evt-0032",
          "type": "index_change",
          "round": 4,
          "party": "cn",
          "index": "interest",
          "before": 66,
          "after": 62,
          "delta": -4,
          "requested_delta": -4,
          "clamped": false,
          "reason": "条款效用重算",
          "source": "a000007"
        },
        {
          "event_id": "evt-0033",
          "type": "index_change",
          "round": 4,
          "party": "cn",
          "index": "image",
          "before": 66,
          "after": 68,
          "delta": 2,
          "requested_delta": 2,
          "clamped": false,
          "reason": "发言标签：constructive_proposal:slight/conditional_concession:slight",
          "source": "a000007"
        },
        {
          "event_id": "evt-0034",
          "type": "action",
          "round": 4,
          "action_id": "a000008",
          "actor": "us",
          "action_type": "counter_offer",
          "card_id": null,
          "offer_patch": {
            "芯片算力门槛": {
              "option": 1200,
              "note": "离线演示对手按双方红线取可接受值，不调用模型。"
            },
            "第三国再出口限制": {
              "option": "O2",
              "note": "离线演示对手按双方红线取可接受值，不调用模型。"
            },
            "关键矿产出口安排": {
              "option": "O2",
              "note": "离线演示对手按双方红线取可接受值，不调用模型。"
            },
            "协议退出与救济安排": {
              "option": "O2",
              "note": "离线演示对手按双方红线取可接受值，不调用模型。"
            }
          },
          "conditions": [],
          "expected_effect": "以双方红线内可接受的取值缩小分歧。",
          "public_message": "我方就「芯片算力门槛」按 1200TFLOPS(FP16)；「第三国再出口限制」采用「仅对实体清单对象要求许可」；「关键矿产出口安排」采用「对民用终端设 30 天快速通道」；「协议退出与救济安排」采用「双方协商延长履约期」提出具体安排。这些取值兼顾了双方的安全关切与执行能力，愿在此基础上继续磋商，并把剩余分歧逐条对表。",
          "version": 6
        },
        {
          "event_id": "evt-0035",
          "type": "index_change",
          "round": 4,
          "party": "cn",
          "index": "interest",
          "before": 62,
          "after": 68,
          "delta": 6,
          "requested_delta": 6,
          "clamped": false,
          "reason": "条款效用重算",
          "source": "a000008"
        },
        {
          "event_id": "evt-0036",
          "type": "index_change",
          "round": 4,
          "party": "us",
          "index": "interest",
          "before": 58,
          "after": 54,
          "delta": -4,
          "requested_delta": -4,
          "clamped": false,
          "reason": "条款效用重算",
          "source": "a000008"
        },
        {
          "event_id": "evt-0037",
          "type": "index_change",
          "round": 4,
          "party": "us",
          "index": "image",
          "before": 63,
          "after": 65,
          "delta": 2,
          "requested_delta": 2,
          "clamped": false,
          "reason": "发言标签：constructive_proposal:slight/conditional_concession:slight",
          "source": "a000008"
        },
        {
          "event_id": "evt-0038",
          "type": "round_advanced",
          "round": 5,
          "rounds_without_offer": 0
        },
        {
          "event_id": "evt-0039",
          "type": "action",
          "round": 5,
          "action_id": "a000009",
          "actor": "cn",
          "action_type": "offer",
          "card_id": "exit_clause",
          "offer_patch": {
            "芯片算力门槛": {
              "option": 1200,
              "note": "报价板手填"
            },
            "第三国再出口限制": {
              "option": "O2",
              "note": "报价板手填"
            },
            "关键矿产出口安排": {
              "option": "O2",
              "note": "报价板手填"
            },
            "协议退出与救济安排": {
              "option": "O2",
              "note": "报价板手填"
            }
          },
          "conditions": [],
          "expected_effect": "",
          "public_message": "我方使用「加入退出条款」行动卡，态度是要求把承诺写成协议条款；报价：「芯片算力门槛」1200 TFLOPS(FP16)、「第三国再出口限制」仅对实体清单对象要求许可、「关键矿产出口安排」对民用终端设 30 天快速通道 等 4 条。",
          "version": 7
        },
        {
          "event_id": "evt-0040",
          "type": "index_change",
          "round": 5,
          "party": "cn",
          "index": "image",
          "before": 68,
          "after": 70,
          "delta": 2,
          "requested_delta": 2,
          "clamped": false,
          "reason": "发言标签：constructive_proposal:slight/conditional_concession:slight",
          "source": "a000009"
        },
        {
          "event_id": "evt-0041",
          "type": "action",
          "round": 5,
          "action_id": "a000010",
          "actor": "us",
          "action_type": "counter_offer",
          "card_id": null,
          "offer_patch": {
            "芯片算力门槛": {
              "option": 1200,
              "note": "离线演示对手按双方红线取可接受值，不调用模型。"
            },
            "第三国再出口限制": {
              "option": "O2",
              "note": "离线演示对手按双方红线取可接受值，不调用模型。"
            },
            "关键矿产出口安排": {
              "option": "O2",
              "note": "离线演示对手按双方红线取可接受值，不调用模型。"
            },
            "协议退出与救济安排": {
              "option": "O2",
              "note": "离线演示对手按双方红线取可接受值，不调用模型。"
            }
          },
          "conditions": [],
          "expected_effect": "以双方红线内可接受的取值缩小分歧。",
          "public_message": "我方就「芯片算力门槛」按 1200TFLOPS(FP16)；「第三国再出口限制」采用「仅对实体清单对象要求许可」；「关键矿产出口安排」采用「对民用终端设 30 天快速通道」；「协议退出与救济安排」采用「双方协商延长履约期」提出具体安排。这些取值兼顾了双方的安全关切与执行能力，愿在此基础上继续磋商，并把剩余分歧逐条对表。",
          "version": 8
        },
        {
          "event_id": "evt-0042",
          "type": "index_change",
          "round": 5,
          "party": "us",
          "index": "image",
          "before": 65,
          "after": 67,
          "delta": 2,
          "requested_delta": 2,
          "clamped": false,
          "reason": "发言标签：constructive_proposal:slight/conditional_concession:slight",
          "source": "a000010"
        },
        {
          "event_id": "evt-0043",
          "type": "round_advanced",
          "round": 6,
          "rounds_without_offer": 0
        },
        {
          "event_id": "evt-0044",
          "type": "action",
          "round": 6,
          "action_id": "a000011",
          "actor": "cn",
          "action_type": "accept",
          "card_id": null,
          "offer_patch": {},
          "conditions": [],
          "expected_effect": "",
          "public_message": "我方接受对方现行方案；报价：按对方现行报价成交。",
          "version": 8
        },
        {
          "event_id": "evt-0045",
          "type": "index_change",
          "round": 6,
          "party": "cn",
          "index": "image",
          "before": 70,
          "after": 73,
          "delta": 3,
          "requested_delta": 3,
          "clamped": false,
          "reason": "发言标签：diplomatic_reframe:slight/keep_promise:slight",
          "source": "a000011"
        },
        {
          "event_id": "evt-0046",
          "type": "index_change",
          "round": 6,
          "party": "cn",
          "index": "trust",
          "before": 43,
          "after": 45,
          "delta": 2,
          "requested_delta": 2,
          "clamped": false,
          "reason": "发言标签：diplomatic_reframe:slight/keep_promise:slight",
          "source": "a000011"
        },
        {
          "event_id": "evt-0047",
          "type": "terminal",
          "round": 6,
          "terminal_type": "FULL_AGREEMENT"
        }
      ],
      "private_state_by_party": {
        "cn": {
          "bottom_line": "把第三国转口条款的讨论拖到关键矿产安排之后，用矿产让步换许可门槛",
          "priority_ranking": [
            "I1",
            "I4",
            "I5",
            "I3"
          ],
          "batna_note": "维持现状并加速国产替代：先进算力短期缺口扩大，但关键矿产杠杆仍在自己手上；假设 A1；公开事实 CN-11 显示国内智算规模仍在快速增长"
        },
        "us": {
          "bottom_line": "把稀土议题与芯片许可解耦，避免形成对等交换的先例",
          "priority_ranking": [
            "I3",
            "I4",
            "I1",
            "I5"
          ],
          "batna_note": "维持现管制且不达成交换：关键矿产供应继续面临逐案审批的不确定性；公开事实 US-09：VEU 授权已撤销，对华出口须逐案许可"
        }
      },
      "status": "ended",
      "terminal": {
        "type": "FULL_AGREEMENT",
        "label": "完整协议",
        "round": 6,
        "coverage": 1
      },
      "indices": {
        "cn": {
          "interest": 68,
          "image": 73,
          "trust": 45
        },
        "us": {
          "interest": 54,
          "image": 67,
          "trust": 42
        }
      },
      "behavior_log": [
        {
          "action_id": "a000001",
          "actor": "cn",
          "round": 1,
          "action_type": "offer",
          "label_mode": "fallback",
          "labels": [
            {
              "label": "constructive_proposal",
              "magnitude": "moderate",
              "clause": null,
              "reason": "由 action_type 与条款变动幅度推导",
              "target": "image"
            },
            {
              "label": "conditional_concession",
              "magnitude": "moderate",
              "clause": null,
              "reason": "由 action_type 与条款变动幅度推导",
              "target": "trust"
            }
          ],
          "deltas": {
            "image": 3,
            "trust": 0
          },
          "clause_changes": [
            {
              "clause": "芯片算力门槛",
              "before": 1150,
              "after": 900
            },
            {
              "clause": "第三国再出口限制",
              "before": "O1",
              "after": "O2"
            },
            {
              "clause": "关键矿产出口安排",
              "before": "O1",
              "after": "O2"
            },
            {
              "clause": "协议退出与救济安排",
              "before": "O1",
              "after": "O1"
            }
          ]
        },
        {
          "action_id": "a000002",
          "actor": "us",
          "round": 1,
          "action_type": "offer",
          "label_mode": "fallback",
          "labels": [
            {
              "label": "constructive_proposal",
              "magnitude": "slight",
              "clause": null,
              "reason": "由 action_type 与条款变动幅度推导",
              "target": "image"
            },
            {
              "label": "conditional_concession",
              "magnitude": "slight",
              "clause": null,
              "reason": "由 action_type 与条款变动幅度推导",
              "target": "trust"
            }
          ],
          "deltas": {
            "image": 2,
            "trust": 0
          },
          "clause_changes": [
            {
              "clause": "芯片算力门槛",
              "before": 900,
              "after": 1200
            }
          ]
        },
        {
          "action_id": "a000003",
          "actor": "cn",
          "round": 2,
          "action_type": "counter_offer",
          "label_mode": "fallback",
          "labels": [
            {
              "label": "constructive_proposal",
              "magnitude": "moderate",
              "clause": null,
              "reason": "由 action_type 与条款变动幅度推导",
              "target": "image"
            },
            {
              "label": "conditional_concession",
              "magnitude": "moderate",
              "clause": null,
              "reason": "由 action_type 与条款变动幅度推导",
              "target": "trust"
            }
          ],
          "deltas": {
            "image": 3,
            "trust": 0
          },
          "clause_changes": [
            {
              "clause": "芯片算力门槛",
              "before": 1200,
              "after": 1000
            },
            {
              "clause": "关键矿产出口安排",
              "before": "O2",
              "after": "O2"
            },
            {
              "clause": "协议退出与救济安排",
              "before": "O1",
              "after": "O2"
            }
          ]
        },
        {
          "action_id": "a000004",
          "actor": "us",
          "round": 2,
          "action_type": "counter_offer",
          "label_mode": "fallback",
          "labels": [
            {
              "label": "constructive_proposal",
              "magnitude": "slight",
              "clause": null,
              "reason": "由 action_type 与条款变动幅度推导",
              "target": "image"
            },
            {
              "label": "conditional_concession",
              "magnitude": "slight",
              "clause": null,
              "reason": "由 action_type 与条款变动幅度推导",
              "target": "trust"
            }
          ],
          "deltas": {
            "image": 2,
            "trust": 0
          },
          "clause_changes": [
            {
              "clause": "芯片算力门槛",
              "before": 1000,
              "after": 1200
            },
            {
              "clause": "第三国再出口限制",
              "before": "O2",
              "after": "O2"
            }
          ]
        },
        {
          "action_id": "a000005",
          "actor": "cn",
          "round": 3,
          "action_type": "probe",
          "label_mode": "fallback",
          "labels": [
            {
              "label": "procedural",
              "magnitude": "slight",
              "clause": null,
              "reason": "由 action_type 与条款变动幅度推导",
              "target": "image"
            },
            {
              "label": "procedural",
              "magnitude": "slight",
              "clause": null,
              "reason": "由 action_type 与条款变动幅度推导",
              "target": "trust"
            }
          ],
          "deltas": {
            "image": 0,
            "trust": 0
          },
          "clause_changes": []
        },
        {
          "action_id": "a000006",
          "actor": "us",
          "round": 3,
          "action_type": "statement",
          "label_mode": "fallback",
          "labels": [
            {
              "label": "procedural",
              "magnitude": "slight",
              "clause": null,
              "reason": "由 action_type 与条款变动幅度推导",
              "target": "image"
            },
            {
              "label": "procedural",
              "magnitude": "slight",
              "clause": null,
              "reason": "由 action_type 与条款变动幅度推导",
              "target": "trust"
            }
          ],
          "deltas": {
            "image": 0,
            "trust": 0
          },
          "clause_changes": []
        },
        {
          "action_id": "a000007",
          "actor": "cn",
          "round": 4,
          "action_type": "offer",
          "label_mode": "fallback",
          "labels": [
            {
              "label": "constructive_proposal",
              "magnitude": "slight",
              "clause": null,
              "reason": "由 action_type 与条款变动幅度推导",
              "target": "image"
            },
            {
              "label": "conditional_concession",
              "magnitude": "slight",
              "clause": null,
              "reason": "由 action_type 与条款变动幅度推导",
              "target": "trust"
            }
          ],
          "deltas": {
            "image": 2,
            "trust": 0
          },
          "clause_changes": [
            {
              "clause": "芯片算力门槛",
              "before": 1200,
              "after": 1100
            },
            {
              "clause": "第三国再出口限制",
              "before": "O2",
              "after": "O2"
            },
            {
              "clause": "关键矿产出口安排",
              "before": "O2",
              "after": "O2"
            }
          ]
        },
        {
          "action_id": "a000008",
          "actor": "us",
          "round": 4,
          "action_type": "counter_offer",
          "label_mode": "fallback",
          "labels": [
            {
              "label": "constructive_proposal",
              "magnitude": "slight",
              "clause": null,
              "reason": "由 action_type 与条款变动幅度推导",
              "target": "image"
            },
            {
              "label": "conditional_concession",
              "magnitude": "slight",
              "clause": null,
              "reason": "由 action_type 与条款变动幅度推导",
              "target": "trust"
            }
          ],
          "deltas": {
            "image": 2,
            "trust": 0
          },
          "clause_changes": [
            {
              "clause": "芯片算力门槛",
              "before": 1100,
              "after": 1200
            },
            {
              "clause": "第三国再出口限制",
              "before": "O2",
              "after": "O2"
            },
            {
              "clause": "关键矿产出口安排",
              "before": "O2",
              "after": "O2"
            },
            {
              "clause": "协议退出与救济安排",
              "before": "O2",
              "after": "O2"
            }
          ]
        },
        {
          "action_id": "a000009",
          "actor": "cn",
          "round": 5,
          "action_type": "offer",
          "label_mode": "fallback",
          "labels": [
            {
              "label": "constructive_proposal",
              "magnitude": "slight",
              "clause": null,
              "reason": "由 action_type 与条款变动幅度推导",
              "target": "image"
            },
            {
              "label": "conditional_concession",
              "magnitude": "slight",
              "clause": null,
              "reason": "由 action_type 与条款变动幅度推导",
              "target": "trust"
            }
          ],
          "deltas": {
            "image": 2,
            "trust": 0
          },
          "clause_changes": [
            {
              "clause": "芯片算力门槛",
              "before": 1200,
              "after": 1200
            },
            {
              "clause": "第三国再出口限制",
              "before": "O2",
              "after": "O2"
            },
            {
              "clause": "关键矿产出口安排",
              "before": "O2",
              "after": "O2"
            },
            {
              "clause": "协议退出与救济安排",
              "before": "O2",
              "after": "O2"
            }
          ]
        },
        {
          "action_id": "a000010",
          "actor": "us",
          "round": 5,
          "action_type": "counter_offer",
          "label_mode": "fallback",
          "labels": [
            {
              "label": "constructive_proposal",
              "magnitude": "slight",
              "clause": null,
              "reason": "由 action_type 与条款变动幅度推导",
              "target": "image"
            },
            {
              "label": "conditional_concession",
              "magnitude": "slight",
              "clause": null,
              "reason": "由 action_type 与条款变动幅度推导",
              "target": "trust"
            }
          ],
          "deltas": {
            "image": 2,
            "trust": 0
          },
          "clause_changes": [
            {
              "clause": "芯片算力门槛",
              "before": 1200,
              "after": 1200
            },
            {
              "clause": "第三国再出口限制",
              "before": "O2",
              "after": "O2"
            },
            {
              "clause": "关键矿产出口安排",
              "before": "O2",
              "after": "O2"
            },
            {
              "clause": "协议退出与救济安排",
              "before": "O2",
              "after": "O2"
            }
          ]
        },
        {
          "action_id": "a000011",
          "actor": "cn",
          "round": 6,
          "action_type": "accept",
          "label_mode": "fallback",
          "labels": [
            {
              "label": "diplomatic_reframe",
              "magnitude": "slight",
              "clause": null,
              "reason": "由 action_type 与条款变动幅度推导",
              "target": "image"
            },
            {
              "label": "keep_promise",
              "magnitude": "slight",
              "clause": null,
              "reason": "由 action_type 与条款变动幅度推导",
              "target": "trust"
            }
          ],
          "deltas": {
            "image": 3,
            "trust": 2
          },
          "clause_changes": []
        }
      ],
      "rounds_without_offer": 0,
      "final_offer_declared_by": {
        "cn": null,
        "us": null
      },
      "speaker_score": null,
      "est_confidence": null,
      "seen_action_ids": [
        "a000001",
        "a000002",
        "a000003",
        "a000004",
        "a000005",
        "a000006",
        "a000007",
        "a000008",
        "a000009",
        "a000010",
        "a000011"
      ],
      "_visibility": "god_view",
      "visibility": "debrief",
      "requester": "cn"
    },
    "evaluation": {
      "terminal_type": "FULL_AGREEMENT",
      "agreement_quality": {
        "coverage": 1,
        "covered": [
          "芯片算力门槛",
          "第三国再出口限制",
          "关键矿产出口安排",
          "协议退出与救济安排"
        ],
        "missing": [],
        "mean_utility": 61,
        "conditions_count": 0
      },
      "batna_comparison": {
        "cn": {
          "batna": 40,
          "achieved": 68,
          "net_gain": 28,
          "better_than_batna": true
        },
        "us": {
          "batna": null,
          "achieved": 54,
          "net_gain": null,
          "better_than_batna": null
        }
      },
      "redline_check": {
        "芯片算力门槛": {
          "cn": false,
          "us": null
        },
        "第三国再出口限制": {
          "cn": false,
          "us": null
        },
        "关键矿产出口安排": {
          "cn": false,
          "us": null
        },
        "协议退出与救济安排": {
          "cn": false,
          "us": null
        }
      },
      "learning_performance": {
        "total": 83,
        "position_clarity": 82,
        "diplomatic_tact": 56,
        "emotional_control": 91,
        "substance_quality": 94,
        "feedback": "达成完整协议，报价清楚、对价也换到了，继续保持节奏。",
        "source": "rule"
      },
      "evidence_links": [
        0,
        1,
        2,
        3,
        4,
        5,
        6,
        7,
        9,
        10,
        11,
        12,
        13,
        14,
        15,
        16,
        17,
        18,
        19,
        20,
        22,
        23,
        25,
        26,
        27,
        28,
        29,
        30,
        31,
        32,
        33,
        34,
        35,
        36,
        38,
        39,
        40,
        41,
        43,
        44,
        45,
        46
      ]
    }
  }
};

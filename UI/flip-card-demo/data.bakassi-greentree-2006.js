window.CASE_DATA = {
  "case": {
    "case_id": "bakassi-greentree-2006",
    "title": "2006·巴卡西格林特里协定：撤军时限、居民权利与主权移交",
    "case_type_label": "史料局·双边",
    "decision_point": "2006-06-12 纽约 Greentree 签署《格林特里协定》",
    "max_rounds": 9
  },
  "parties": [
    {
      "party_id": "ng",
      "seat": "尼日利亚联邦共和国",
      "short": "尼日利亚联邦共和国",
      "role_label": "尼日利亚",
      "public": {
        "institution": "联邦政府 / 外交部、国防部",
        "position": "要求保障巴卡西尼日利亚居民权利，撤军要有台阶与时限",
        "position_highlights": [
          "要求保障巴卡西尼日利亚居民权利",
          "撤军要有台阶与时限"
        ],
        "style": "以居民权利与体面撤军为底线，用撤军时限换监督与过渡安排",
        "public_constraints": [
          "巴卡西尼日利亚居民的权利必须写入文本",
          "撤军需要台阶与时限，不能仓促撤离",
          "国际监督不能变成对尼日利亚主权的否定",
          "国内舆论要求体面交接"
        ],
        "key_quotes": [
          {
            "text": "The agreement calls for Nigeria to withdraw its troops from the Bakassi Peninsula within a sixty day time frame",
            "cite": "Agreement between Cameroon and Nigeria (Greentree) · 2006-06-12"
          },
          {
            "text": "Land and Maritime Boundary between Cameroon and Nigeria",
            "cite": "Land and Maritime Boundary between Cameroon and Nigeria · 2002-10-10"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue": "尼日利亚撤军时限",
            "target": "90天",
            "weight": 25
          },
          {
            "issue": "主权移交与过渡行政",
            "target": "过渡期",
            "weight": 15
          },
          {
            "issue": "巴卡西居民权利保障",
            "target": "全面保障",
            "weight": 25
          },
          {
            "issue": "边界标记与地图核对",
            "target": "联合勘界",
            "weight": 15
          },
          {
            "issue": "国际见证与监督机制",
            "target": "混合委员会",
            "weight": 20
          }
        ],
        "redlines": [
          {
            "issue": "尼日利亚撤军时限",
            "reason": "撤军时限不能低于 60 天",
            "hard": true
          },
          {
            "issue": "巴卡西居民权利保障",
            "reason": "居民权利至少要是财产+居留（O2）",
            "hard": true
          },
          {
            "issue": "主权移交与过渡行政",
            "reason": "不接受立即移交、无过渡安排",
            "hard": false
          },
          {
            "issue": "国际见证与监督机制",
            "reason": "监督不能只有单方观察",
            "hard": false
          }
        ],
        "batna": {
          "utility": 35,
          "description": "拒绝签署并继续控制巴卡西，承受 ICJ 判决与国际压力。",
          "basis": "尼日利亚在巴卡西有实际控制与大量居民，但 ICJ 判决对其不利。"
        },
        "hidden_task": "在 60 天撤军框架内拿到居民权利与监督机制，实现体面交接。",
        "priority_ranking": [
          "巴卡西居民权利保障",
          "尼日利亚撤军时限",
          "国际见证与监督机制",
          "边界标记与地图核对",
          "主权移交与过渡行政"
        ],
        "win_condition": "I1 ≥ 60 且 I3 为 O2/O3，I5 为 O2/O3。"
      }
    },
    {
      "party_id": "cm",
      "seat": "喀麦隆共和国",
      "short": "喀麦隆共和国",
      "role_label": "喀麦隆",
      "public": {
        "institution": "政府 / 外交部、领土管理部",
        "position": "要求按 ICJ 判决实现主权移交，反对无限期拖延",
        "position_highlights": [
          "要求按 ICJ 判决实现主权移交",
          "反对无限期拖延"
        ],
        "style": "以 ICJ 判决与主权移交为锚，用居民保障换快速执行",
        "public_constraints": [
          "ICJ 判决必须执行，巴卡西主权归喀麦隆",
          "移交时间表不能被无限拖延",
          "过渡期不能失控",
          "居民保障不能稀释主权"
        ],
        "key_quotes": [
          {
            "text": "Land and Maritime Boundary between Cameroon and Nigeria",
            "cite": "Land and Maritime Boundary between Cameroon and Nigeria · 2002-10-10"
          },
          {
            "text": "It shall be composed of representatives of Cameroon, Nigeria, the United Nations and the witness States",
            "cite": "Greentree Agreement (AU copy) · 2006-06-12"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue": "尼日利亚撤军时限",
            "target": "30天",
            "weight": 25
          },
          {
            "issue": "主权移交与过渡行政",
            "target": "立即移交",
            "weight": 20
          },
          {
            "issue": "巴卡西居民权利保障",
            "target": "财产+居留",
            "weight": 15
          },
          {
            "issue": "边界标记与地图核对",
            "target": "按 ICJ 图",
            "weight": 20
          },
          {
            "issue": "国际见证与监督机制",
            "target": "联合国观察",
            "weight": 20
          }
        ],
        "redlines": [
          {
            "issue": "尼日利亚撤军时限",
            "reason": "撤军时限不能超过 60 天",
            "hard": true
          },
          {
            "issue": "主权移交与过渡行政",
            "reason": "不接受无限期分阶段移交",
            "hard": false
          },
          {
            "issue": "边界标记与地图核对",
            "reason": "不接受第三方核查取代 ICJ 地图",
            "hard": false
          },
          {
            "issue": "巴卡西居民权利保障",
            "reason": "居民权利安排不能演变为主权分享",
            "hard": false
          }
        ],
        "batna": {
          "utility": 40,
          "description": "执行 ICJ 判决并单方面推进移交，承受与尼日利亚的冲突风险。",
          "basis": "ICJ 判决支持喀麦隆主权，但喀麦隆需要和平交接与居民稳定。"
        },
        "hidden_task": "把主权移交与时间表锁死，避免过渡期失控。",
        "priority_ranking": [
          "尼日利亚撤军时限",
          "边界标记与地图核对",
          "主权移交与过渡行政",
          "国际见证与监督机制",
          "巴卡西居民权利保障"
        ],
        "win_condition": "I1 ≤ 60 且 I2 为 O1/O2，I4 为 O1/O2。"
      }
    }
  ]
};

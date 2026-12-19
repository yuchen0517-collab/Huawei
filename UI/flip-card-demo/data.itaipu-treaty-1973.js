window.CASE_DATA = {
  "case": {
    "case_id": "itaipu-treaty-1973",
    "title": "1973·伊泰普条约：电价、共管治理与边界和解的交换",
    "case_type_label": "史料局·双边",
    "decision_point": "1973-04-26 巴西—巴拉圭签署《伊泰普条约》",
    "max_rounds": 8
  },
  "parties": [
    {
      "party_id": "br",
      "seat": "巴西联邦共和国",
      "short": "巴西联邦共和国",
      "role_label": "巴西",
      "public": {
        "institution": "联邦政府 / 矿业与能源部、外交部",
        "position": "要确保电力供应与上游开发，主张共管公司与统一调度",
        "position_highlights": [
          "确保电力供应与上游开发",
          "主张共管公司与统一调度"
        ],
        "style": "以稳定电力与统一调度为核心，用治理对等换成本可控的电价",
        "public_constraints": [
          "工业负荷与上游开发需要稳定电力供应",
          "不接受过高电价与收益分成",
          "共管公司治理不能完全让渡控制权",
          "边界表述不能引发新的领土争议"
        ],
        "key_quotes": [
          {
            "text": "directly created by the Treaty between Brazil and Paraguay on April 26, 1973",
            "cite": "Itaipu — Legal nature / Treaty of Itaipu · 1973-04-26"
          },
          {
            "text": "partnership between the governments of Brazil and Paraguay ... started in 1974",
            "cite": "Itaipu — The company / The powerplant"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue": "售电价格与收益分配",
            "target": "0.03美元/千瓦时或指数",
            "weight": 25
          },
          {
            "issue": "装机与机组投运节奏",
            "target": "14000MW",
            "weight": 20
          },
          {
            "issue": "共管公司治理与人事",
            "target": "巴西主导",
            "weight": 20
          },
          {
            "issue": "边界与领土表述",
            "target": "维持现状",
            "weight": 15
          },
          {
            "issue": "水库环境与淹没补偿",
            "target": "最低",
            "weight": 20
          }
        ],
        "redlines": [
          {
            "issue": "售电价格与收益分配",
            "reason": "电价高于 0.040 将挤压巴西工业用电成本",
            "hard": true
          },
          {
            "issue": "装机与机组投运节奏",
            "reason": "装机不能低于 10,000 MW，否则无法保障负荷",
            "hard": true
          },
          {
            "issue": "共管公司治理与人事",
            "reason": "不接受轮值共管（O3）架空巴西调度",
            "hard": true
          },
          {
            "issue": "边界与领土表述",
            "reason": "尊重现有边界表述",
            "hard": false
          },
          {
            "issue": "水库环境与淹没补偿",
            "reason": "环境补偿不能推到巴西无法承受的水平",
            "hard": false
          }
        ],
        "batna": {
          "utility": 55,
          "description": "维持伊瓜苏纪要后的双边协商，暂不签约，继续推进本国电力项目。",
          "basis": "巴西体量大、电力需求强，但巴拉那河水能的替代成本高。"
        },
        "hidden_task": "用共管公司与统一调度锁定电力供应，同时把电价压在可承受区间。",
        "priority_ranking": [
          "售电价格与收益分配",
          "装机与机组投运节奏",
          "共管公司治理与人事",
          "边界与领土表述",
          "水库环境与淹没补偿"
        ],
        "win_condition": "I1 ≤ 0.040 且 I3 为 O1/O2，I2 ≥ 10,000。"
      }
    },
    {
      "party_id": "py",
      "seat": "巴拉圭共和国",
      "short": "巴拉圭共和国",
      "role_label": "巴拉圭",
      "public": {
        "institution": "政府 / 公共工程与外交部",
        "position": "要更高售电收益、电价与主权可见度，关注边界与淹没区",
        "position_highlights": [
          "更高售电收益、电价与主权可见度",
          "关注边界与淹没区"
        ],
        "style": "以售电收益与主权体面为锚，用边界与治理问题换电价和补偿",
        "public_constraints": [
          "电力出口收益是国内财政支柱",
          "共管公司人事必须对等或轮值",
          "边界与淹没区补偿必须写入文本",
          "国内舆论不接受只做卖电附庸"
        ],
        "key_quotes": [
          {
            "text": "partnership between the governments of Brazil and Paraguay ... started in 1974",
            "cite": "Itaipu — The company / The powerplant"
          },
          {
            "text": "Itaipu Dam ... on the Paraná River between Brazil and Paraguay",
            "cite": "Itaipu Dam"
          }
        ]
      },
      "private": {
        "goals": [
          {
            "issue": "售电价格与收益分配",
            "target": "0.05美元/千瓦时或指数",
            "weight": 30
          },
          {
            "issue": "装机与机组投运节奏",
            "target": "7000MW",
            "weight": 15
          },
          {
            "issue": "共管公司治理与人事",
            "target": "对等共管",
            "weight": 20
          },
          {
            "issue": "边界与领土表述",
            "target": "明确界河",
            "weight": 15
          },
          {
            "issue": "水库环境与淹没补偿",
            "target": "强化生态",
            "weight": 20
          }
        ],
        "redlines": [
          {
            "issue": "售电价格与收益分配",
            "reason": "电价不能低于现阶段 0.035 的示意水平",
            "hard": true
          },
          {
            "issue": "共管公司治理与人事",
            "reason": "不接受巴西单方主导（O1）",
            "hard": true
          },
          {
            "issue": "边界与领土表述",
            "reason": "边界表述至少应明确界河或设联合委员会",
            "hard": false
          },
          {
            "issue": "水库环境与淹没补偿",
            "reason": "淹没区补偿不能只给最低标准",
            "hard": false
          }
        ],
        "batna": {
          "utility": 30,
          "description": "不接受条约，继续寻求对巴拉圭更有利的电力出口安排。",
          "basis": "巴拉圭电力出口的单一最大买家是巴西，替代市场有限。"
        },
        "hidden_task": "把电价与收益抬上去，并让共管公司治理对等、边界表述明确。",
        "priority_ranking": [
          "售电价格与收益分配",
          "共管公司治理与人事",
          "水库环境与淹没补偿",
          "边界与领土表述",
          "装机与机组投运节奏"
        ],
        "win_condition": "I1 ≥ 0.040 且 I3 为 O2/O3，I4 为 O2/O3。"
      }
    }
  ]
};

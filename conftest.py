collect_ignore = [
    "C 11.12 三指数",
    "scenario agent v2",
    "Diplomat_webdemo2.0",
    "test_multiagent.py",
    # 12/10 阶段一：远端 B/C/D 的 worktree 与交付副本只作参考，不参与 A 的
    # 测试收集。它们自带旧版 test_*，有的会在 import 期直接调模型（无 Key 即
    # SystemExit），混进来会把 A 的基线全部污染。
    "_incoming",
    "_reference",
    "_tmp_checkcases",
    "Diplomat-多边谈判",
]
import os
import shutil
import tempfile

import pytest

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


@pytest.fixture(scope="session", autouse=True)
def _isolated_session_store():
    """每个 pytest 进程用一个独立的会话存储目录。

    默认目录是 ``runtime/sessions``（见 ``api._session_store``）。同时开两个 pytest
    ——或者一边跑测试、一边开着本地 demo 服务——两个进程会抢同一批会话文件；在
    Windows 上文件占用是阻塞等待，表现出来就是"某条用例卡住不动"。这里统一改成
    进程级临时目录，跑完删掉，顺带避免测试往工作区的 ``runtime/sessions`` 里写东西。

    用例自己用 ``monkeypatch.setenv("NEG_SESSION_STORE_DIR", ...)`` 的照旧优先：
    函数级 fixture 在会话级 fixture 之后执行，会临时覆盖这个名字。
    """
    if os.environ.get("NEG_SESSION_STORE_DIR", "").strip():
        yield
        return
    path = tempfile.mkdtemp(prefix="neg-sessions-")
    os.environ["NEG_SESSION_STORE_DIR"] = path
    try:
        yield
    finally:
        os.environ.pop("NEG_SESSION_STORE_DIR", None)
        shutil.rmtree(path, ignore_errors=True)


@pytest.fixture(autouse=True)
def _quiet_ai_side_talk(monkeypatch):
    """A 根用例默认关掉「AI 主动发起 / 自动应答」（W16）。

    W7–W15 的用例断言的是**自己造的那几张交易单**（账本条数、``side_talk_links``
    的整组相等、信任矩阵的逐格值）。W16 起 AI 也会在场下主动进场，账本、关系矩阵
    与投票口径都会被真实改写——旧用例不该为了这条新策略集体改断言，也没必要：
    它们验的是状态机 / 判定 / 投影 / 界面，而不是「AI 发不发单」。

    与 ``NEG_EVENT_PROB=0`` 同一做法：确定性来自环境，不给每个用例加参数。
    需要 AI 主动进场的用例在 ``test_darkline_offline.py`` 里显式打开。
    """
    monkeypatch.setenv("NEG_AI_SIDE_TALK", "0")
    yield

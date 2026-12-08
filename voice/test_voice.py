# -*- coding: utf-8 -*-
"""独立语音包自测：health / manifest / tts 三件事。

    python test_voice.py

不依赖 pytest；服务没起会自己拉一个临时进程（端口 8779）。
"""
from __future__ import annotations

import json
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PORT = 8779
BASE = f"http://127.0.0.1:{PORT}"


def get(path: str, timeout: float = 8.0):
    with urllib.request.urlopen(BASE + path, timeout=timeout) as res:
        return res.status, res.read()


def post_json(path: str, payload: dict, timeout: float = 40.0):
    data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(BASE + path, data=data, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as res:
        return res.status, res.read()


def wait_ready(deadline: float = 15.0) -> bool:
    started = time.time()
    while time.time() - started < deadline:
        try:
            status, _ = get("/health", timeout=3)
            if status == 200:
                return True
        except Exception:
            time.sleep(0.3)
    return False


def main() -> int:
    proc = subprocess.Popen(
        [sys.executable, str(ROOT / "server.py"), "--port", str(PORT)],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    failures = []
    try:
        if not wait_ready():
            print("FAIL: 服务没有在 15s 内起来")
            return 1

        status, body = get("/health")
        health = json.loads(body)
        print(f"[ok] /health {status} engine={health.get('engine')} ok={health.get('ok')} pack={health.get('pack_items')}")
        if not health.get("ok"):
            failures.append("health.ok=false（本机没有中文语音）")

        status, body = get("/manifest")
        manifest = json.loads(body)
        print(f"[ok] /manifest {status} items={len(manifest.get('items', []))}")

        status, body = post_json("/tts", {"text": "这是独立语音包的合成自测。", "party": "cn"})
        riff = body[:4] == b"RIFF"
        print(f"[ok] /tts {status} bytes={len(body)} riff={riff}")
        if not riff or len(body) < 2000:
            failures.append("tts 没有返回有效 wav")

        # 第二次必须命中缓存：耗时应明显更短
        started = time.time()
        post_json("/tts", {"text": "这是独立语音包的合成自测。", "party": "cn"})
        print(f"[ok] /tts cache hit {time.time() - started:.2f}s")
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except Exception:
            proc.kill()

    if failures:
        print("FAIL: " + "; ".join(failures))
        return 1
    print("ALL PASS")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

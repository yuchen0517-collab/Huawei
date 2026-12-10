# -*- coding: utf-8 -*-
"""Diplomat 独立语音包 · HTTP 服务

    python server.py --port 8770

接口（全部开 CORS，前端可跨端口直连）：
    GET  /health              → {"ok":true,"engine":"sapi5","voices":[...]}
    GET  /manifest            → pack/manifest.json（预录音频清单）
    GET  /audio/<file>        → pack/ 下的预录 wav
    POST /tts {text,party,...}→ audio/wav（按文本做 SHA1 缓存）
    OPTIONS *                 → 204，预检

设计原则：服务挂了/超时/没音色，前端必须能静默退回浏览器 TTS，不阻断谈判。
"""
from __future__ import annotations

import argparse
import json
import mimetypes
import os
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlparse

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))

import engine  # noqa: E402  （同目录，独立包，不依赖后端）

PACK_DIR = ROOT / "pack"
MANIFEST = PACK_DIR / "manifest.json"
MAX_TEXT = 600


def _json(handler: BaseHTTPRequestHandler, status: int, payload: dict) -> None:
    body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    handler.send_response(status)
    handler.send_header("Content-Type", "application/json; charset=utf-8")
    handler.send_header("Content-Length", str(len(body)))
    handler.send_header("Access-Control-Allow-Origin", "*")
    handler.send_header("Cache-Control", "no-store")
    handler.end_headers()
    handler.wfile.write(body)


def _bytes(handler: BaseHTTPRequestHandler, status: int, body: bytes, ctype: str) -> None:
    handler.send_response(status)
    handler.send_header("Content-Type", ctype)
    handler.send_header("Content-Length", str(len(body)))
    handler.send_header("Access-Control-Allow-Origin", "*")
    handler.end_headers()
    handler.wfile.write(body)


class Handler(BaseHTTPRequestHandler):
    server_version = "DiplomatVoice/1.0"

    def log_message(self, fmt, *args):  # 安静一点：只留错误
        if args and str(args[0]).startswith(("4", "5")):
            sys.stderr.write("[voice] " + fmt % args + "\n")

    # ------------------------------------------------------------------ CORS
    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    # ------------------------------------------------------------------ GET
    def do_GET(self):
        path = urlparse(self.path).path

        if path == "/health":
            info = engine.probe()
            try:
                pack_count = len(json.loads(MANIFEST.read_text(encoding="utf-8")).get("items", []))
            except Exception:
                pack_count = 0
            info["pack_items"] = pack_count
            info["ok"] = bool(info.get("ok"))
            return _json(self, 200, info)

        if path == "/manifest":
            if MANIFEST.exists():
                return _json(self, 200, json.loads(MANIFEST.read_text(encoding="utf-8")))
            return _json(self, 200, {"version": 1, "items": []})

        if path.startswith("/audio/"):
            name = unquote(path[len("/audio/"):])
            target = (PACK_DIR / name).resolve()
            # 只允许 pack/ 内的文件，防目录穿越
            if PACK_DIR.resolve() not in target.parents or not target.is_file():
                return _json(self, 404, {"error": "NOT_FOUND"})
            ctype = mimetypes.guess_type(str(target))[0] or "audio/wav"
            return _bytes(self, 200, target.read_bytes(), ctype)

        return _json(self, 404, {"error": "NOT_FOUND", "path": path})

    # ----------------------------------------------------------------- POST
    def do_POST(self):
        path = urlparse(self.path).path
        if path != "/tts":
            return _json(self, 404, {"error": "NOT_FOUND"})
        try:
            length = int(self.headers.get("Content-Length") or 0)
            raw = self.rfile.read(length) if length else b"{}"
            payload = json.loads(raw.decode("utf-8"))
        except Exception:
            return _json(self, 400, {"error": "BAD_JSON"})

        text = str(payload.get("text") or "").strip()
        if not text:
            return _json(self, 400, {"error": "EMPTY_TEXT"})
        if len(text) > MAX_TEXT:
            text = text[:MAX_TEXT]

        try:
            wav = engine.synthesize(
                text,
                party=str(payload.get("party") or "cn"),
                voice=payload.get("voice"),
                rate=payload.get("rate"),
                pitch=payload.get("pitch"),
            )
            return _bytes(self, 200, wav.read_bytes(), "audio/wav")
        except engine.TTSError as exc:
            # 503 让前端立刻走浏览器 TTS 兜底
            return _json(self, 503, {"error": "TTS_FAILED", "detail": str(exc)})
        except Exception as exc:  # noqa: BLE001
            return _json(self, 500, {"error": "TTS_ERROR", "detail": str(exc)})


def main() -> None:
    parser = argparse.ArgumentParser(description="Diplomat 独立语音包服务")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8770)
    args = parser.parse_args()

    engine._ensure_dirs()
    server = ThreadingHTTPServer((args.host, args.port), Handler)
    print(f"[voice] http://{args.host}:{args.port}  (Ctrl+C 停止)")
    info = engine.probe()
    print(f"[voice] engine={info.get('engine')} ok={info.get('ok')} voices={len(info.get('voices', []))}")
    if not info.get("ok"):
        print(f"[voice] 警告：{info.get('reason', '没有可用的中文语音，前端会退回浏览器 TTS')}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n[voice] 已停止")


if __name__ == "__main__":
    main()

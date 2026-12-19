# -*- coding: utf-8 -*-
"""外网试玩入口网关（纯标准库）。

同一个端口上同时提供：
    /        → UI/ 目录里的页面（/ 重定向到 /play.html）
    /api/*   → 转发到本机后端 127.0.0.1:8765（去掉 /api 前缀）
    /voice/* → 转发到本机语音包 127.0.0.1:8770（去掉 /voice 前缀）

并在所有 HTML 的 <head> 开头注入：
    window.__DIPLOMAT_API_BASE = "/api";
    window.__DIPLOMAT_VOICE_BASE = "/voice";
这样页面通过外网 HTTPS 地址打开时，后端和语音都走同一个域名，不需要
额外的端口映射，也不用手工传 ?api=。

只监听 127.0.0.1，由公网隧道（public_tunnel.py / srv.us SSH）把外网
HTTPS 流量送进来。
"""
from __future__ import annotations

import argparse
import gzip
import http.client
import mimetypes
import re
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_UI = REPO_ROOT / "UI"

BOOTSTRAP = (
    b'<script>window.__DIPLOMAT_API_BASE="/api";'
    b'window.__DIPLOMAT_VOICE_BASE="/voice";</script>'
)
HEAD_RE = re.compile(rb"<head[^>]*>", re.I)
BODY_RE = re.compile(rb"<body[^>]*>", re.I)

HOP_HEADERS = {
    "connection",
    "keep-alive",
    "proxy-authenticate",
    "proxy-authorization",
    "te",
    "trailer",
    "transfer-encoding",
    "upgrade",
}

MIME_OVERRIDES = {
    ".js": "text/javascript",
    ".mjs": "text/javascript",
    ".css": "text/css",
    ".html": "text/html",
    ".htm": "text/html",
    ".json": "application/json",
    ".svg": "image/svg+xml",
    ".woff2": "font/woff2",
    ".woff": "font/woff",
    ".ttf": "font/ttf",
    ".wasm": "application/wasm",
}

COMPRESSIBLE_PREFIXES = ("text/", "application/javascript", "application/json", "image/svg+xml")


def inject_bootstrap(data: bytes) -> bytes:
    match = HEAD_RE.search(data)
    if match:
        return data[: match.end()] + BOOTSTRAP + data[match.end():]
    match = BODY_RE.search(data)
    if match:
        return data[: match.end()] + BOOTSTRAP + data[match.end():]
    return BOOTSTRAP + data


def guess_type(path: Path) -> str:
    suffix = path.suffix.lower()
    if suffix in MIME_OVERRIDES:
        return MIME_OVERRIDES[suffix]
    return mimetypes.guess_type(str(path))[0] or "application/octet-stream"


def compressible(ctype: str) -> bool:
    ctype = (ctype or "").lower()
    return ctype.startswith(COMPRESSIBLE_PREFIXES)


class GatewayHandler(BaseHTTPRequestHandler):
    server_version = "DiplomatGateway/1.0"
    protocol_version = "HTTP/1.1"

    ui_root = DEFAULT_UI
    api_host = "127.0.0.1"
    api_port = 8765
    voice_host = "127.0.0.1"
    voice_port = 8770

    # ------------------------------------------------------------------ 入口
    def do_GET(self):  # noqa: N802
        self._dispatch("GET")

    def do_HEAD(self):  # noqa: N802
        self._dispatch("HEAD")

    def do_POST(self):  # noqa: N802
        self._dispatch("POST")

    def do_PUT(self):  # noqa: N802
        self._dispatch("PUT")

    def do_PATCH(self):  # noqa: N802
        self._dispatch("PATCH")

    def do_DELETE(self):  # noqa: N802
        self._dispatch("DELETE")

    def do_OPTIONS(self):  # noqa: N802
        self._dispatch("OPTIONS")

    def _dispatch(self, method: str) -> None:
        parsed = urlsplit(self.path)
        path = parsed.path or "/"
        query = ("?" + parsed.query) if parsed.query else ""

        if path == "/api" or path.startswith("/api/"):
            upstream_path = path[len("/api"):] or "/"
            self._proxy(method, self.api_host, self.api_port, upstream_path + query)
            return
        if path == "/voice" or path.startswith("/voice/"):
            upstream_path = path[len("/voice"):] or "/"
            self._proxy(method, self.voice_host, self.voice_port, upstream_path + query)
            return

        if method not in ("GET", "HEAD"):
            self._send_text(405, "Method Not Allowed", "静态页面只支持 GET / HEAD")
            return
        if path == "/":
            self.send_response(302)
            self.send_header("Location", "/play.html")
            self.send_header("Content-Length", "0")
            self.end_headers()
            return
        self._serve_static(method, path)

    # ------------------------------------------------------------------ 静态
    def _serve_static(self, method: str, raw_path: str) -> None:
        root = self.ui_root.resolve()
        try:
            rel = unquote(raw_path).lstrip("/")
            target = (root / rel).resolve()
            target.relative_to(root)
        except (ValueError, OSError):
            self._send_text(403, "Forbidden", "路径不在 UI 目录内")
            return

        if target.is_dir():
            if not raw_path.endswith("/"):
                self.send_response(302)
                self.send_header("Location", raw_path + "/")
                self.send_header("Content-Length", "0")
                self.end_headers()
                return
            target = target / "index.html"
        if not target.is_file():
            self._send_text(404, "Not Found", "找不到页面：" + raw_path)
            return
        try:
            data = target.read_bytes()
        except OSError as exc:
            self._send_text(500, "Read Error", str(exc))
            return

        ctype = guess_type(target)
        if target.suffix.lower() in (".html", ".htm") or ctype.startswith("text/html"):
            data = inject_bootstrap(data)
            if "charset" not in ctype:
                ctype += "; charset=utf-8"
        elif ctype.startswith("text/") or ctype in ("application/javascript", "application/json"):
            if "charset" not in ctype:
                ctype += "; charset=utf-8"

        encoding = None
        if len(data) > 512 and compressible(ctype) and "gzip" in (self.headers.get("Accept-Encoding") or "").lower():
            data = gzip.compress(data, compresslevel=6)
            encoding = "gzip"

        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-cache")
        if encoding:
            self.send_header("Content-Encoding", encoding)
            self.send_header("Vary", "Accept-Encoding")
        self.end_headers()
        if method != "HEAD":
            self.wfile.write(data)

    # ------------------------------------------------------------------ 代理
    def _proxy(self, method: str, host: str, port: int, upstream_path: str) -> None:
        body = None
        length_header = self.headers.get("Content-Length")
        if length_header:
            try:
                length = int(length_header)
            except ValueError:
                length = 0
            if length > 0:
                body = self.rfile.read(length)

        headers = {}
        for key, value in self.headers.items():
            lower = key.lower()
            if lower in HOP_HEADERS or lower in ("host", "content-length"):
                continue
            headers[key] = value
        headers["Host"] = f"{host}:{port}"

        connection = http.client.HTTPConnection(host, port, timeout=180)
        try:
            connection.request(method, upstream_path, body=body, headers=headers)
            response = connection.getresponse()
            data = response.read()
            status = response.status
            reason = response.reason
            response_headers = response.getheaders()
        except OSError as exc:
            try:
                connection.close()
            except Exception:  # noqa: BLE001
                pass
            self._send_text(502, "Bad Gateway", f"连不上本机服务 {host}:{port}：{exc}")
            return

        upstream_encoding = ""
        upstream_ctype = ""
        for key, value in response_headers:
            if key.lower() == "content-encoding":
                upstream_encoding = value
            if key.lower() == "content-type":
                upstream_ctype = value
        encoding = None
        if (
            not upstream_encoding
            and len(data) > 512
            and compressible(upstream_ctype)
            and "gzip" in (self.headers.get("Accept-Encoding") or "").lower()
        ):
            data = gzip.compress(data, compresslevel=6)
            encoding = "gzip"

        try:
            self.send_response(status, reason)
            for key, value in response_headers:
                lower = key.lower()
                if lower in HOP_HEADERS or lower in ("content-length", "connection", "keep-alive"):
                    continue
                if lower == "content-encoding" and encoding:
                    continue
                self.send_header(key, value)
            self.send_header("Content-Length", str(len(data)))
            if encoding:
                self.send_header("Content-Encoding", encoding)
                self.send_header("Vary", "Accept-Encoding")
            self.end_headers()
            if method != "HEAD":
                self.wfile.write(data)
        finally:
            try:
                connection.close()
            except Exception:  # noqa: BLE001
                pass

    # ------------------------------------------------------------------ 工具
    def _send_text(self, status: int, title: str, message: str) -> None:
        body = (
            f"<!doctype html><meta charset='utf-8'><title>{title}</title>"
            f"<h1>{title}</h1><p>{message}</p>"
        ).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def log_message(self, fmt, *args):
        # 只保留错误日志，正常请求不刷屏
        if args and str(args[0]).startswith(("4", "5")):
            sys.stderr.write("[gateway] " + (fmt % args) + "\n")


def main() -> int:
    parser = argparse.ArgumentParser(description="Diplomat 公网试玩入口网关")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8088)
    parser.add_argument("--ui", default=str(DEFAULT_UI))
    parser.add_argument("--api-host", default="127.0.0.1")
    parser.add_argument("--api-port", type=int, default=8765)
    parser.add_argument("--voice-host", default="127.0.0.1")
    parser.add_argument("--voice-port", type=int, default=8770)
    args = parser.parse_args()

    GatewayHandler.ui_root = Path(args.ui).resolve()
    GatewayHandler.api_host = args.api_host
    GatewayHandler.api_port = args.api_port
    GatewayHandler.voice_host = args.voice_host
    GatewayHandler.voice_port = args.voice_port

    server = ThreadingHTTPServer((args.host, args.port), GatewayHandler)
    server.daemon_threads = True
    print(f"[gateway] http://{args.host}:{args.port}", flush=True)
    print(f"[gateway] /api   -> http://{args.api_host}:{args.api_port}", flush=True)
    print(f"[gateway] /voice -> http://{args.voice_host}:{args.voice_port}", flush=True)
    print(f"[gateway] 静态目录：{GatewayHandler.ui_root}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n[gateway] 已停止", flush=True)
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())

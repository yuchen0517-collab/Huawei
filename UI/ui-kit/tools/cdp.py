# -*- coding: utf-8 -*-
"""最小 CDP 驱动（stdlib）：起 headless Chrome，打开 URL，eval / 截图。
供组件提取与视觉校验复用。"""
import base64
import json
import os
import socket
import struct
import subprocess
import tempfile
import time
import urllib.request
from urllib.parse import urlparse

CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"


class WS:
    def __init__(self, url, timeout=20.0):
        p = urlparse(url)
        self.sock = socket.create_connection((p.hostname, p.port or 80), timeout=timeout)
        key = base64.b64encode(os.urandom(16)).decode()
        path = p.path + ("?" + p.query if p.query else "")
        req = (
            "GET %s HTTP/1.1\r\nHost: %s:%s\r\nUpgrade: websocket\r\n"
            "Connection: Upgrade\r\nSec-WebSocket-Key: %s\r\n"
            "Sec-WebSocket-Version: 13\r\n\r\n" % (path, p.hostname, p.port, key)
        )
        self.sock.sendall(req.encode())
        buf = b""
        while b"\r\n\r\n" not in buf:
            buf += self.sock.recv(4096)
        assert b"101" in buf.split(b"\r\n")[0], buf[:120]
        self._buf = buf.split(b"\r\n\r\n", 1)[1]
        self._id = 0

    def _recv_exact(self, n):
        while len(self._buf) < n:
            chunk = self.sock.recv(1 << 16)
            if not chunk:
                raise RuntimeError("socket closed")
            self._buf += chunk
        out, self._buf = self._buf[:n], self._buf[n:]
        return out

    def _frame(self, payload, opcode=0x1):
        mask = os.urandom(4)
        n = len(payload)
        head = bytes([0x80 | opcode])
        if n < 126:
            head += bytes([0x80 | n])
        elif n < 65536:
            head += bytes([0x80 | 126]) + struct.pack("!H", n)
        else:
            head += bytes([0x80 | 127]) + struct.pack("!Q", n)
        masked = bytes(b ^ mask[i % 4] for i, b in enumerate(payload))
        return head + mask + masked

    def send(self, obj):
        self.sock.sendall(self._frame(json.dumps(obj).encode()))

    def recv(self):
        while True:
            b1, b2 = self._recv_exact(2)
            opcode = b1 & 0x0F
            length = b2 & 0x7F
            if length == 126:
                length = struct.unpack("!H", self._recv_exact(2))[0]
            elif length == 127:
                length = struct.unpack("!Q", self._recv_exact(8))[0]
            if b2 & 0x80:
                mask = self._recv_exact(4)
                data = bytes(c ^ mask[i % 4] for i, c in enumerate(self._recv_exact(length)))
            else:
                data = self._recv_exact(length)
            if opcode == 0x9:
                self.sock.sendall(self._frame(data, 0xA))
                continue
            if opcode == 0x8:
                raise RuntimeError("server closed")
            return json.loads(data.decode("utf-8"))

    def call(self, method, params=None, timeout=40.0):
        self._id += 1
        mid = self._id
        self.send({"id": mid, "method": method, "params": params or {}})
        end = time.time() + timeout
        while time.time() < end:
            msg = self.recv()
            if msg.get("id") == mid:
                if "error" in msg:
                    raise RuntimeError("cdp error: %s" % msg["error"])
                return msg.get("result", {})
        raise RuntimeError("timeout %s" % method)

    def eval(self, expr):
        r = self.call("Runtime.evaluate",
                      {"expression": expr, "returnByValue": True, "awaitPromise": True})
        res = r.get("result", {})
        if r.get("exceptionDetails"):
            raise RuntimeError("JS: %s" % json.dumps(r["exceptionDetails"])[:400])
        return res.get("value")

    def shot(self, path, full=False):
        params = {"format": "png"}
        if full:
            params["captureBeyondViewport"] = True
        data = self.call("Page.captureScreenshot", params)["data"]
        with open(path, "wb") as fh:
            fh.write(base64.b64decode(data))
        return path

    # ---------- 真实输入事件（合成事件骗不过 app 的委托监听） ----------
    def mouse_move(self, x, y):
        self.call("Input.dispatchMouseEvent", {"type": "mouseMoved", "x": x, "y": y, "buttons": 0})

    def click_at(self, x, y):
        self.mouse_move(x, y)
        for t in ("mousePressed", "mouseReleased"):
            self.call("Input.dispatchMouseEvent", {
                "type": t, "x": x, "y": y, "button": "left",
                "clickCount": 1, "buttons": 1 if t == "mousePressed" else 0,
            })

    def center(self, selector, index=0):
        return self.eval(
            "(function(){var e=document.querySelectorAll(%s)[%d];"
            "if(!e) return null;var r=e.getBoundingClientRect();"
            "return JSON.stringify([Math.round(r.left+r.width/2), Math.round(r.top+r.height/2)]);})()"
            % (json.dumps(selector), index))

    def click_sel(self, selector, index=0):
        pt = self.center(selector, index)
        if not pt:
            raise RuntimeError("找不到元素: %s[%d]" % (selector, index))
        x, y = json.loads(pt)
        self.click_at(x, y)

    def hover_sel(self, selector, index=0):
        pt = self.center(selector, index)
        if not pt:
            raise RuntimeError("找不到元素: %s[%d]" % (selector, index))
        x, y = json.loads(pt)
        self.mouse_move(x - 2, y - 2)
        self.mouse_move(x, y)


class Browser:
    def __init__(self, url, port=9333, size="1500,1000", reduced_motion=True, extra_args=()):
        self.port = port
        self.profile = tempfile.mkdtemp(prefix="dsh-cdp-")
        args = [CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars",
                "--window-size=" + size, "--remote-debugging-port=%d" % port,
                "--user-data-dir=" + self.profile,
                "--no-first-run", "--no-default-browser-check", "--disable-extensions"]
        if reduced_motion:
            args.append("--force-prefers-reduced-motion")
        args.extend(extra_args)
        args.append(url)
        self.proc = subprocess.Popen(args, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        self.ws = WS(self._page_ws())

    def _page_ws(self, timeout=30.0):
        end = time.time() + timeout
        while time.time() < end:
            try:
                data = json.load(urllib.request.urlopen(
                    "http://127.0.0.1:%d/json/list" % self.port, timeout=2))
            except Exception:
                time.sleep(0.3)
                continue
            for t in data:
                if t.get("type") == "page" and t.get("webSocketDebuggerUrl"):
                    return t["webSocketDebuggerUrl"]
            time.sleep(0.3)
        raise RuntimeError("no debuggable page on %d" % self.port)

    def close(self):
        try:
            self.proc.terminate()
            self.proc.wait(timeout=5)
        except Exception:
            self.proc.kill()


def encode_url(page):
    """把带中文的页面路径编码成可放进 URL 的形式。"""
    from urllib.parse import quote
    return quote(page, safe="/?&=%:")

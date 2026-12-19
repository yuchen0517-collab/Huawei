# -*- coding: utf-8 -*-
"""用 srv.us 的 SSH 反向隧道给本机网关生成一个公网 HTTPS 网址。

    SSH: ssh -T -i runtime/srvus_key -R 1:127.0.0.1:<local_port> srv.us
    URL: https://<由 key 派生的固定子域>.srv.us/

不需要账号，没有浏览器警告页。第一次运行会生成一把 SSH 密钥
(runtime/srvus_key)；同一把密钥 + 同一个映射号 1 会得到同一个地址。
脚本把地址写进 runtime/public_url.txt，SSH 断开时自动重连。
"""
from __future__ import annotations

import argparse
import os
import re
import shutil
import socket
import subprocess
import sys
import time
import webbrowser
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
ANSI_RE = re.compile(r"\x1b\[[0-9;?]*[A-Za-z]")
URL_RE = re.compile(r"https://[A-Za-z0-9][A-Za-z0-9.-]*\.srv\.us/?")
KNOWN_HOSTS = REPO_ROOT / "runtime" / "known_hosts_srvus"
SSH_KEY = REPO_ROOT / "runtime" / "srvus_key"
URL_FILE = REPO_ROOT / "runtime" / "public_url.txt"
LOCK_PORT = 18089


def acquire_lock() -> socket.socket | None:
    """单实例锁：端口已被另一个隧道进程占用时返回 None。"""
    lock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    try:
        lock.bind(("127.0.0.1", LOCK_PORT))
        lock.listen(1)
    except OSError:
        try:
            lock.close()
        except Exception:  # noqa: BLE001
            pass
        return None
    return lock


def find_tool(name: str, exe: str) -> str:
    found = shutil.which(name)
    if found:
        return found
    candidate = Path(os.environ.get("SystemRoot", r"C:\Windows")) / "System32" / "OpenSSH" / exe
    if candidate.is_file():
        return str(candidate)
    raise SystemExit(f"[tunnel] 找不到 {exe}（Windows 可选功能「OpenSSH 客户端」）")


def ensure_key(ssh_keygen: str) -> None:
    if SSH_KEY.is_file():
        return
    SSH_KEY.parent.mkdir(parents=True, exist_ok=True)
    print("[tunnel] 第一次运行，生成 SSH 密钥 runtime/srvus_key ...", flush=True)
    subprocess.run(
        [ssh_keygen, "-t", "ed25519", "-f", str(SSH_KEY), "-N", "", "-q"],
        check=True,
    )


def write_url_file(url: str) -> None:
    URL_FILE.parent.mkdir(parents=True, exist_ok=True)
    tmp = URL_FILE.with_suffix(URL_FILE.suffix + ".tmp")
    tmp.write_text(url + "\n", encoding="utf-8")
    tmp.replace(URL_FILE)


def spawn_tunnel(ssh: str, local_port: int) -> subprocess.Popen:
    cmd = [
        ssh,
        "-T",
        "-o", "StrictHostKeyChecking=accept-new",
        "-o", f"UserKnownHostsFile={KNOWN_HOSTS}",
        "-o", "ConnectTimeout=20",
        "-o", "ServerAliveInterval=30",
        "-o", "ServerAliveCountMax=3",
        "-o", "ExitOnForwardFailure=yes",
        "-o", "IdentitiesOnly=yes",
        "-i", str(SSH_KEY),
        "-R", f"1:127.0.0.1:{local_port}",
        "srv.us",
    ]
    return subprocess.Popen(
        cmd,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        encoding="utf-8",
        errors="replace",
        bufsize=1,
    )


def extract_url(line: str) -> str | None:
    clean = ANSI_RE.sub("", line).strip()
    if not clean or "srv.us" not in clean:
        return None
    match = URL_RE.search(clean)
    if not match:
        return None
    return match.group(0).rstrip("/")


def main() -> int:
    parser = argparse.ArgumentParser(description="Diplomat 公网隧道（srv.us SSH）")
    parser.add_argument("--local-port", type=int, default=8088, help="本机网关端口")
    parser.add_argument("--open", action="store_true", help="拿到地址后打开浏览器")
    parser.add_argument("--retry-delay", type=float, default=5.0)
    args = parser.parse_args()

    lock = acquire_lock()
    if lock is None:
        print(f"[tunnel] 已有公网隧道进程在运行（127.0.0.1:{LOCK_PORT}），本窗口退出。", flush=True)
        return 0

    ssh = find_tool("ssh", "ssh.exe")
    ssh_keygen = find_tool("ssh-keygen", "ssh-keygen.exe")
    ensure_key(ssh_keygen)
    try:
        URL_FILE.unlink()
    except FileNotFoundError:
        pass

    opened: set[str] = set()
    while True:
        print(f"[tunnel] 连接 srv.us（本机 127.0.0.1:{args.local_port}）...", flush=True)
        proc = spawn_tunnel(ssh, args.local_port)
        current_url: str | None = None
        try:
            assert proc.stdout is not None
            for raw_line in proc.stdout:
                line = ANSI_RE.sub("", raw_line).rstrip()
                url = extract_url(raw_line)
                if url and url != current_url:
                    current_url = url
                    write_url_file(url)
                    print("", flush=True)
                    print(f"=== 公网网址: {url}/play.html ===", flush=True)
                    print(f"（也可以直接用根地址：{url}/ 会自动跳到 play.html）", flush=True)
                    print("", flush=True)
                    if args.open and url not in opened:
                        opened.add(url)
                        try:
                            webbrowser.open(url + "/play.html")
                        except Exception:  # noqa: BLE001
                            pass
                elif line and ("error" in line.lower() or "denied" in line.lower()):
                    print("[tunnel] " + line, flush=True)
            code = proc.wait()
            print(f"[tunnel] SSH 已退出（code={code}），{args.retry_delay:.0f} 秒后重连...", flush=True)
        except KeyboardInterrupt:
            print("\n[tunnel] 正在关闭隧道...", flush=True)
            try:
                proc.terminate()
                proc.wait(timeout=5)
            except Exception:  # noqa: BLE001
                try:
                    proc.kill()
                except Exception:  # noqa: BLE001
                    pass
            return 0
        finally:
            if proc.poll() is None:
                try:
                    proc.terminate()
                except Exception:  # noqa: BLE001
                    pass
        time.sleep(args.retry_delay)


if __name__ == "__main__":
    sys.exit(main())

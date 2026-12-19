# -*- coding: utf-8 -*-
"""给局域网试玩用的纯标准库 TCP 转发器（不依赖任何第三方包）。

用途：当 Windows 防火墙没有放行 venv 的 python.exe 时，
用一条「已被防火墙放行」的 Python 进程对外监听 8765 / 8770，
把连接原样转给只监听 127.0.0.1 的真实服务（api.py / voice server.py）。
对 HTTP 完全透明：方法、请求体、长轮询、连接复用都原样通过。

用法：
    python scripts/lan_proxy.py --map 8765=127.0.0.1:8766 --map 8770=127.0.0.1:8771
"""
from __future__ import annotations

import argparse
import asyncio
import sys


def parse_map(text: str) -> tuple[int, str, int]:
    if "=" not in text:
        raise argparse.ArgumentTypeError("--map 格式应为 监听端口=目标主机:目标端口")
    left, right = text.split("=", 1)
    listen_port = int(left)
    target_host, _, target_port_text = right.rpartition(":")
    if not target_host:
        raise argparse.ArgumentTypeError("--map 缺少目标主机")
    return listen_port, target_host, int(target_port_text)


async def pump(reader: asyncio.StreamReader, writer: asyncio.StreamWriter) -> None:
    try:
        while True:
            data = await reader.read(65536)
            if not data:
                break
            writer.write(data)
            await writer.drain()
    except (ConnectionError, OSError, asyncio.IncompleteReadError):
        pass
    finally:
        try:
            writer.close()
        except Exception:  # noqa: BLE001 - 连接已经断了，收尾忽略
            pass


async def handle(client_reader: asyncio.StreamReader, client_writer: asyncio.StreamWriter,
                 target_host: str, target_port: int) -> None:
    try:
        remote_reader, remote_writer = await asyncio.open_connection(target_host, target_port)
    except OSError:
        try:
            client_writer.close()
        except Exception:  # noqa: BLE001
            pass
        return
    try:
        await asyncio.gather(
            pump(client_reader, remote_writer),
            pump(remote_reader, client_writer),
            return_exceptions=True,
        )
    finally:
        for writer in (client_writer, remote_writer):
            try:
                writer.close()
            except Exception:  # noqa: BLE001
                pass


async def serve(mappings: list[tuple[int, str, int]]) -> None:
    servers: list[asyncio.AbstractServer] = []
    for listen_port, target_host, target_port in mappings:
        def callback(reader, writer, th=target_host, tp=target_port):
            asyncio.create_task(handle(reader, writer, th, tp))

        server = await asyncio.start_server(callback, host="0.0.0.0", port=listen_port)
        servers.append(server)
        print(f"[proxy] 0.0.0.0:{listen_port} -> {target_host}:{target_port}", flush=True)

    await asyncio.gather(*(server.serve_forever() for server in servers))


def main() -> int:
    parser = argparse.ArgumentParser(description="Diplomat 局域网 TCP 转发器")
    parser.add_argument(
        "--map",
        action="append",
        type=parse_map,
        required=True,
        help="监听端口=目标主机:目标端口，可重复",
    )
    args = parser.parse_args()
    try:
        asyncio.run(serve(args.map))
    except KeyboardInterrupt:
        print("\n[proxy] 已停止")
    return 0


if __name__ == "__main__":
    sys.exit(main())

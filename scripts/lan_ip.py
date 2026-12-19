# -*- coding: utf-8 -*-
"""打印本机首选局域网 IPv4，给「启动试玩_局域网.bat」用。

只做只读探测，不发包、不改配置：
  1. 用 UDP connect 拿默认出网网卡的地址（connect 不会真的发数据）；
  2. 再补一遍主机名解析，覆盖多网卡 / 没有默认路由的情况。
过滤掉 127.* 与 169.254.*（APIPA），一个都找不到时输出 127.0.0.1。
"""
from __future__ import annotations

import socket


def candidates() -> list[str]:
    ips: list[str] = []
    try:
        probe = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        try:
            probe.connect(("10.255.255.255", 1))
            ip = probe.getsockname()[0]
            if ip and not ip.startswith("127."):
                ips.append(ip)
        finally:
            probe.close()
    except OSError:
        pass
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ip = info[4][0]
            if ip and ip not in ips:
                ips.append(ip)
    except OSError:
        pass
    return [ip for ip in ips if not ip.startswith(("127.", "169.254."))]


if __name__ == "__main__":
    found = candidates()
    print(found[0] if found else "127.0.0.1")

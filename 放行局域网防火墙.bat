@echo off
chcp 65001 >nul
setlocal EnableExtensions

rem 为 Diplomat 局域网试玩放行 TCP 8000 / 8765 / 8770（入站，所有网络配置文件）。
rem 直接双击：自动请求管理员权限（UAC 点「是」）；也可以在管理员 CMD 里运行。

fltmc >nul 2>&1
if errorlevel 1 (
  echo [防火墙] 需要管理员权限，正在请求 UAC 授权...
  powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
  exit /b 0
)

for %%P in (8000 8765 8770) do (
  netsh advfirewall firewall delete rule name="Diplomat LAN %%P" >nul 2>&1
  netsh advfirewall firewall add rule name="Diplomat LAN %%P" dir=in action=allow protocol=TCP localport=%%P profile=all >nul
)
echo.
echo [防火墙] 已放行本机 TCP 8000 / 8765 / 8770（规则名：Diplomat LAN *）。
echo           其他设备现在可以通过 启动试玩_局域网.bat 打印的地址访问。
echo           不再需要时，可在「高级安全 Windows Defender 防火墙」里删除这三条规则。
echo.
timeout /t 4 /nobreak >nul
exit /b 0

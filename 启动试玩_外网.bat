@echo off
chcp 65001 >nul
setlocal EnableExtensions
cd /d "%~dp0"
set "PY=%~dp0.venv\Scripts\python.exe"
set "URL_FILE=%~dp0runtime\public_url.txt"
set "PUBLIC_URL="
set "TUNNEL_LOCK_PORT=18089"

if not exist "%PY%" (
  echo [错误] 没找到 .venv\Scripts\python.exe
  echo 请先在仓库根目录执行:
  echo   py -3 -m venv .venv
  echo   .venv\Scripts\python.exe -m pip install -r requirements.txt
  pause
  exit /b 1
)

rem ---- 先确保局域网 / 本机服务已启动 ----
call "%~dp0启动试玩_局域网.bat" --service-only
if errorlevel 1 (
  echo.
  echo [错误] 局域网服务没有启动成功，外网入口已取消。
  pause
  exit /b 1
)

rem ---- 公网网关 :8088（只监听 127.0.0.1，由隧道转发）----
netstat -ano | findstr /R /C:":8088 .*LISTENING" >nul
if errorlevel 1 (
  echo [网关] 启动公网入口网关 ^(127.0.0.1:8088^)
  start "Diplomat 公网网关 :8088" /D "%~dp0" cmd /k "set PYTHONIOENCODING=utf-8&& "%PY%" scripts\public_gateway.py --port 8088"
  timeout /t 2 /nobreak >nul
) else (
  echo [网关] 8088 已在运行，跳过启动
)

rem ---- 外网隧道：srv.us SSH 反向隧道（不需要下载/安装额外程序）----
netstat -ano | findstr /R /C:":%TUNNEL_LOCK_PORT% .*LISTENING" >nul
if not errorlevel 1 (
  echo [隧道] 已有公网隧道在运行，复用当前地址
) else (
  del "%URL_FILE%" >nul 2>&1
  echo [隧道] 启动公网隧道（srv.us SSH）...
  start "Diplomat 公网隧道" /D "%~dp0" cmd /k "set PYTHONIOENCODING=utf-8&& "%PY%" scripts\public_tunnel.py --local-port 8088"
)

set "WAIT=0"
:wait_url
if exist "%URL_FILE%" goto :got_url
set /a WAIT+=1
if %WAIT% GEQ 40 goto :no_url
timeout /t 1 /nobreak >nul
goto :wait_url

:got_url
set /p PUBLIC_URL=<"%URL_FILE%"
if not defined PUBLIC_URL goto :no_url
echo.
echo 公网网址:       %PUBLIC_URL%/play.html
echo 也可以直接发:   %PUBLIC_URL%/
echo.
echo 外网提示: 地址由 runtime\srvus_key 派生，正常重启不变；关掉「Diplomat 公网隧道」窗口即断开外网。
echo 安全提醒: 外网任何人都能打开，后端没有登录口令，在线对局会消耗本机 Key；请只发给可信的人。
start "" "%PUBLIC_URL%/play.html"
pause
exit /b 0

:no_url
echo.
echo [提示] 40 秒内没拿到公网地址，请查看「Diplomat 公网隧道」窗口里的报错。
echo        局域网地址仍可用：双击 启动试玩_局域网.bat 后使用它打印的地址。
pause
exit /b 1

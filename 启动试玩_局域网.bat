@echo off
chcp 65001 >nul
setlocal EnableExtensions
cd /d "%~dp0"
set "PY=%~dp0.venv\Scripts\python.exe"
set "FRONT_PY="
set "INTERNAL_API_PORT=18765"
set "SERVICE_ONLY=0"
if /i "%~1"=="--service-only" set "SERVICE_ONLY=1"

if not exist "%PY%" (
  echo [错误] 没找到 .venv\Scripts\python.exe
  echo 请先在仓库根目录执行:
  echo   py -3 -m venv .venv
  echo   .venv\Scripts\python.exe -m pip install -r requirements.txt
  pause
  exit /b 1
)

rem ---- 找本机局域网 IP（其他设备用它访问）----
set "LAN_IP="
set "IP_TMP=%TEMP%\diplomat_lan_ip.txt"
"%PY%" "%~dp0scripts\lan_ip.py" > "%IP_TMP%" 2>nul
if exist "%IP_TMP%" (
  set /p LAN_IP=<"%IP_TMP%"
  del "%IP_TMP%" >nul 2>&1
)
if not defined LAN_IP set "LAN_IP=127.0.0.1"
if "%LAN_IP%"=="127.0.0.1" (
  echo [警告] 没检测到局域网 IP，请先用 ipconfig 确认本机地址
)

rem Key 由 api.py 自己读取（环境变量优先，其次 ..\key.txt / .\key.txt）
if defined DEEPSEEK_API_KEY (
  echo [Key] 使用环境变量 DEEPSEEK_API_KEY
) else if exist "..\key.txt" (
  echo [Key] 后端启动时会自动读取 ..\key.txt
) else (
  echo [Key] 未发现 Key，后端会以离线模式运行
)

rem ------------------------------------------------------------------
rem 对外监听方式二选一：
rem   直连：防火墙已有 Diplomat LAN 规则 → venv Python 直接监听 0.0.0.0
rem   转发：没有规则，但系统里有一个“已被防火墙放行”的 Python
rem         → 用它监听 8000/8765/8770，真实后端只监听 127.0.0.1:18765
rem ------------------------------------------------------------------
set "FW_RULE=0"
netsh advfirewall firewall show rule name="Diplomat LAN 8000" >nul 2>&1
if not errorlevel 1 set "FW_RULE=1"
if "%FW_RULE%"=="1" goto :mode_direct

set "FP_CACHE=%TEMP%\diplomat_front_python.txt"
if exist "%FP_CACHE%" set /p FRONT_PY=<"%FP_CACHE%"
if defined FRONT_PY if not exist "%FRONT_PY%" set "FRONT_PY="
if not defined FRONT_PY (
  echo [网络] 正在查找可对外监听的 Python（首次约需十几秒）...
  powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\find_front_python.ps1" > "%FP_CACHE%" 2>nul
  set /p FRONT_PY=<"%FP_CACHE%"
)
if not defined FRONT_PY goto :mode_direct
goto :mode_proxy

:mode_proxy
echo [网络] 防火墙尚未放行本项目的 Python，改用系统已放行的 Python 对外监听（无需管理员权限）
echo        对外 8000 / 8765 / 8770；真实后端只监听 127.0.0.1:%INTERNAL_API_PORT%

rem ---- 后端 8765（转发到内部后端）----
call :prep_port 8765
if errorlevel 1 goto :abort
call :port_state %INTERNAL_API_PORT%
set "INNER_STATE=%PORT_STATE%"
call :port_state 8765
if "%PORT_STATE%"=="free" (
  if not "%INNER_STATE%"=="free" (
    echo [冲突] 内部端口 %INTERNAL_API_PORT% 已被占用，请关闭旧的服务窗口后重试。
    goto :abort
  )
  echo [后端] 启动 api.py ^(127.0.0.1:%INTERNAL_API_PORT%^) + 转发 ^(0.0.0.0:8765^)
  start "Diplomat 后端 :%INTERNAL_API_PORT%" /D "%~dp0" cmd /k "set PYTHONIOENCODING=utf-8&& set NEG_HOST=127.0.0.1&& set NEG_PORT=%INTERNAL_API_PORT%&& "%PY%" api.py"
  start "Diplomat 转发 :8765" /D "%~dp0" cmd /k "set PYTHONIOENCODING=utf-8&& "%FRONT_PY%" scripts\lan_proxy.py --map 8765=127.0.0.1:%INTERNAL_API_PORT%"
) else (
  echo [后端] 8765 已在运行（局域网可访问），跳过启动
)

rem ---- 前端静态服务 8000 ----
call :prep_port 8000
if errorlevel 1 goto :abort
call :port_state 8000
if "%PORT_STATE%"=="free" (
  echo [前端] 用已放行的 Python 启动静态服务 ^(0.0.0.0:8000^)
  start "Diplomat 前端 :8000" /D "%~dp0UI" cmd /k "set PYTHONIOENCODING=utf-8&& "%FRONT_PY%" -m http.server 8000 --bind 0.0.0.0"
) else (
  echo [前端] 8000 已在运行（局域网可访问），跳过启动
)

rem ---- 语音包 8770 ----
call :prep_port 8770
if errorlevel 1 goto :abort
call :port_state 8770
if "%PORT_STATE%"=="free" (
  echo [语音] 用已放行的 Python 启动语音包 ^(0.0.0.0:8770^)
  start "Diplomat 语音包 :8770" /D "%~dp0voice" cmd /k "set PYTHONIOENCODING=utf-8&& "%FRONT_PY%" server.py --port 8770 --host 0.0.0.0"
) else (
  echo [语音] 8770 已在运行（局域网可访问），跳过启动
)
goto :ready

:mode_direct
rem ---- 后端 8765 ----
call :prep_port 8765
if errorlevel 1 goto :abort
call :port_state 8765
if "%PORT_STATE%"=="free" (
  echo [后端] 启动 api.py ^(0.0.0.0:8765，局域网可访问^)
  start "Diplomat 后端 :8765" /D "%~dp0" cmd /k "set PYTHONIOENCODING=utf-8&& set NEG_HOST=0.0.0.0&& "%PY%" api.py"
) else (
  echo [后端] 8765 已在运行（局域网可访问），跳过启动
)

rem ---- 前端静态服务 8000 ----
call :prep_port 8000
if errorlevel 1 goto :abort
call :port_state 8000
if "%PORT_STATE%"=="free" (
  echo [前端] 启动静态服务 ^(0.0.0.0:8000^)
  start "Diplomat 前端 :8000" /D "%~dp0UI" cmd /k "set PYTHONIOENCODING=utf-8&& "%PY%" -m http.server 8000 --bind 0.0.0.0"
) else (
  echo [前端] 8000 已在运行（局域网可访问），跳过启动
)

rem ---- 语音包 8770 ----
call :prep_port 8770
if errorlevel 1 goto :abort
call :port_state 8770
if "%PORT_STATE%"=="free" (
  echo [语音] 启动本地语音包 ^(0.0.0.0:8770^)
  start "Diplomat 语音包 :8770" /D "%~dp0voice" cmd /k "set PYTHONIOENCODING=utf-8&& "%PY%" server.py --port 8770 --host 0.0.0.0"
) else (
  echo [语音] 8770 已在运行（局域网可访问），跳过启动
)

rem ---- Windows 防火墙：给局域网放行 8000 / 8765 / 8770 ----
rem 网络被 Windows 标成「公用」时也必须放行，所以规则用 profile=all。
netsh advfirewall firewall show rule name="Diplomat LAN 8000" >nul 2>&1
if errorlevel 1 (
  echo [防火墙] 尚未放行 8000 / 8765 / 8770，正在请求管理员授权（会弹 UAC，请点「是」）
  echo          若没弹窗或被拒绝：右键「放行局域网防火墙.bat」→ 以管理员身份运行。
  call "%~dp0放行局域网防火墙.bat"
) else (
  echo [防火墙] 放行规则已存在（Diplomat LAN 8000 / 8765 / 8770）
)

:ready
timeout /t 3 /nobreak >nul

if "%SERVICE_ONLY%"=="1" (
  echo [就绪] 局域网服务已启动。
  exit /b 0
)

set "HOME_URL=http://%LAN_IP%:8000/play.html"
start "" "%HOME_URL%"

echo.
echo IP 入口:    %HOME_URL%  （手机 / 平板 / 另一台电脑连同一个 Wi-Fi 即可）
echo 电脑名入口: http://%COMPUTERNAME%:8000/play.html
echo 本地域名:   http://%COMPUTERNAME%.local:8000/play.html  （mDNS，部分手机浏览器可能不认，认不出就用 IP 入口）
echo 首页直达:   http://%LAN_IP%:8000/first%%20page/first%%20page%%203.0.html
echo.
echo 说明: 页面的后端/语音地址会按当前访问的主机自动解析，无需手工改 IP 或加 ?api=。
echo       其他设备打不开时，先确认防火墙已放行（见上方提示）。
pause
exit /b 0

:abort
echo.
echo 已取消：未启动局域网服务。
pause
exit /b 1

rem ---- 工具子过程 ----
rem prep_port <端口>：空闲 / 已是局域网监听 → 直接返回；
rem 被只监听 127.0.0.1 的旧服务占用 → 询问后关掉，改由本脚本以 0.0.0.0 启动。
:prep_port
call :port_state %~1
if "%PORT_STATE%"=="free" exit /b 0
if "%PORT_STATE%"=="lan" exit /b 0
set "OLD_PIDS="
for /f "tokens=5" %%p in ('netstat -ano ^| findstr /R /C:":%~1 .*LISTENING"') do set "OLD_PIDS=%%p"
echo [冲突] 端口 %~1 正被只监听 127.0.0.1 的旧服务占用（PID %OLD_PIDS%）
choice /C YN /M "关闭旧服务并改成本脚本的局域网监听吗（Y=关闭并重启 / N=退出）"
if errorlevel 2 exit /b 1
for %%p in (%OLD_PIDS%) do taskkill /PID %%p /F >nul 2>&1
timeout /t 1 /nobreak >nul
call :port_state %~1
if not "%PORT_STATE%"=="free" (
  echo [错误] 端口 %~1 仍被占用，请手动关闭后重试。
  exit /b 1
)
exit /b 0

rem 端口状态：free 没监听 / lan 已监听在 0.0.0.0 或 :: / local 只监听在回环
:port_state
set "PORT_STATE=free"
for /f "tokens=2" %%a in ('netstat -ano ^| findstr /R /C:":%~1 .*LISTENING"') do (
  set "PORT_STATE=lan"
  echo %%a | findstr /C:"127.0.0.1:%~1" >nul
  if not errorlevel 1 set "PORT_STATE=local"
  echo %%a | findstr /C:"[::1]:%~1" >nul
  if not errorlevel 1 set "PORT_STATE=local"
)
goto :eof

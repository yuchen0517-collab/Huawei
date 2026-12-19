@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
set "PY=%~dp0.venv\Scripts\python.exe"
set "HOME_URL=http://127.0.0.1:8000/first%%20page/first%%20page%%203.0.html"

if not exist "%PY%" (
  echo [错误] 没找到 .venv\Scripts\python.exe
  echo 请先在仓库根目录执行:
  echo   py -3 -m venv .venv
  echo   .venv\Scripts\python.exe -m pip install -r requirements.txt
  pause
  exit /b 1
)

rem Key 由 api.py 自己读取（环境变量优先，其次 ..\key.txt / .\key.txt）
if defined DEEPSEEK_API_KEY (
  echo [Key] 使用环境变量 DEEPSEEK_API_KEY
) else if exist "..\key.txt" (
  echo [Key] 后端启动时会自动读取 ..\key.txt
) else (
  echo [Key] 未发现 Key，后端会以离线模式运行
)

netstat -ano | findstr /R /C:":8765 .*LISTENING" >nul
if errorlevel 1 (
  echo [后端] 启动 api.py  ^(http://127.0.0.1:8765^)
  start "Diplomat 后端 :8765" /D "%~dp0" cmd /k "set PYTHONIOENCODING=utf-8&& "%PY%" api.py"
) else (
  echo [后端] 8765 已在运行，跳过启动
)

netstat -ano | findstr /R /C:":8000 .*LISTENING" >nul
if errorlevel 1 (
  echo [前端] 启动静态服务  ^(http://127.0.0.1:8000^)
  start "Diplomat 前端 :8000" /D "%~dp0UI" cmd /k "set PYTHONIOENCODING=utf-8&& "%PY%" -m http.server 8000 --bind 127.0.0.1"
) else (
  echo [前端] 8000 已在运行，跳过启动
)

netstat -ano | findstr /R /C:":8770 .*LISTENING" >nul
if errorlevel 1 (
  echo [语音] 启动本地语音包  ^(http://127.0.0.1:8770^)
  start "Diplomat 语音包 :8770" /D "%~dp0voice" cmd /k "set PYTHONIOENCODING=utf-8&& "%PY%" server.py --port 8770"
) else (
  echo [语音] 8770 已在运行，跳过启动
)

timeout /t 4 /nobreak >nul
start "" "%HOME_URL%"

echo.
echo 已打开首页: %HOME_URL%
echo 后端窗口和前端窗口请保持开启；关掉窗口即停止服务。
echo 想让同一个局域网的其他设备也能玩：双击 启动试玩_局域网.bat
pause

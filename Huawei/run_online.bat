@echo off
chcp 936 >nul
setlocal
cd /d "%~dp0"

set "PY=%~dp0.venv\Scripts\python.exe"
if not exist "%PY%" (
    echo [error] 没找到 .venv\Scripts\python.exe
    pause
    exit /b 1
)

if not defined DEEPSEEK_API_KEY (
    if exist "..\key.txt" (
        for /f "usebackq delims=" %%k in ("..\key.txt") do set "DEEPSEEK_API_KEY=%%k"
    )
)

if defined DEEPSEEK_API_KEY (
    echo [mode] online  - 对手由真模型生成，每手约 4-5 秒
) else (
    echo [mode] offline - 没读到 key.txt，使用离线对手
)

set PYTHONIOENCODING=utf-8
echo [url ] http://127.0.0.1:8765   ^(Ctrl+C 停止^)
echo.

"%PY%" api.py

echo.
echo 服务已停止。
pause

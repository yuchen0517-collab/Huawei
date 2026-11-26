@echo off
chcp 936 >nul
setlocal
cd /d "%~dp0"

set "PAGE=%~dp0Diplomat-components(1)\Diplomat-components(1)\first page\first page 2.0.html"

if not exist "%PAGE%" (
    echo [错误] 没找到首页文件：
    echo        %PAGE%
    echo.
    pause
    exit /b 1
)

echo 打开首页：%PAGE%
echo.

set "BROWSER="
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" set "BROWSER=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not defined BROWSER if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" set "BROWSER=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not defined BROWSER if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" set "BROWSER=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not defined BROWSER if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" set "BROWSER=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"

if defined BROWSER (
    start "" "%BROWSER%" "%PAGE%"
    echo 已用 %BROWSER% 打开。
) else (
    echo [提示] 没找到 Chrome/Edge，用系统默认程序打开。
    start "" "%PAGE%"
)

echo.
echo 提醒：这个页面要连后端，先把 启动Demo.bat 跑起来（那个黑窗口别关）。
echo.
timeout /t 3 >nul

@echo off
chcp 936 >nul
setlocal
cd /d "%~dp0"

echo ============================================
echo   Diplomat Demo - 一键启动
echo ============================================
echo.

set "PAGE=%~dp0Diplomat-components(1)\Diplomat-components(1)\first page\first page 2.0.html"

set "BROWSER="
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" set "BROWSER=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not defined BROWSER if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" set "BROWSER=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not defined BROWSER if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" set "BROWSER=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not defined BROWSER if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" set "BROWSER=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"

rem 注意：路径里有 (1)，绝对不能放进 if ( ... ) 这种括号块里，否则 ) 会提前闭合块。
if not exist "Huawei\.venv\Scripts\python.exe" goto LOCAL_MODE

if exist "key.txt" echo [模式] 完整版 online  - 对手由真模型生成
if not exist "key.txt" echo [模式] 完整版 offline - 对手由离线规则生成
echo [1/2] 启动后端 http://127.0.0.1:8765 ...
start "Diplomat API 8765" cmd /k "%~dp0Huawei\run_online.bat"
start "Diplomat Voice 8770" cmd /k "%~dp0voice\start.bat"
echo [2/2] 等待服务就绪 ...
timeout /t 7 >nul
goto OPEN_PAGE

:LOCAL_MODE
echo [模式] 本地演示版 - 没找到 Python 环境，使用页面内置的模拟对手
echo        五屏流程、报价、复盘都能走，只是对手不是真模型。
echo        想跑完整版：双击 安装依赖.bat（需要 Python 3.12+）
echo.

:OPEN_PAGE
if exist "%PAGE%" goto DO_OPEN
echo [错误] 没找到首页文件：
echo        %PAGE%
echo.
pause
exit /b 1

:DO_OPEN
if not defined BROWSER goto DEFAULT_OPEN
start "" "%BROWSER%" "%PAGE%"
goto DONE

:DEFAULT_OPEN
echo [提示] 没找到 Chrome/Edge，改用系统默认程序
start "" "%PAGE%"

:DONE
echo.
echo 已打开首页。若浏览器没弹出来，直接双击：
echo   %PAGE%
echo.
pause

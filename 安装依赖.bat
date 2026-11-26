@echo off
chcp 936 >nul
setlocal
cd /d "%~dp0Huawei"
echo ============================================
echo   Diplomat Demo - 安装依赖（只需运行一次）
echo ============================================
echo.

if exist ".venv\Scripts\python.exe" (
    echo [跳过] 依赖已就绪，直接双击 启动Demo.bat 即可
    echo.
    pause
    exit /b 0
)

rem 同一台机器上如果已有 Huawei\.venv，直接复制，省掉安装等待
if exist "..\..\Huawei\.venv\Scripts\python.exe" (
    echo [复用] 发现 ../Huawei/.venv，正在复制...
    robocopy "..\..\Huawei\.venv" ".venv" /E /NFL /NDL /NJH /NJS /NP >nul
    if exist ".venv\Scripts\python.exe" (
        echo [完成] 已复用现成环境
        echo.
        pause
        exit /b 0
    )
)

if not exist ".venv\Scripts\python.exe" (
    echo [1/3] 创建虚拟环境 .venv ...
    py -3 -m venv .venv 2>nul
    if not exist ".venv\Scripts\python.exe" python -m venv .venv 2>nul
)

if not exist ".venv\Scripts\python.exe" (
    echo.
    echo [错误] 没找到可用的 Python。请安装 Python 3.12+ 并勾选 Add to PATH。
    echo.
    pause
    exit /b 1
)

echo [2/3] 升级 pip ...
".venv\Scripts\python.exe" -m pip install --upgrade pip --quiet

echo [3/3] 安装 requirements.txt ...
".venv\Scripts\python.exe" -m pip install -r requirements.txt

echo.
if errorlevel 1 (
    echo [失败] 依赖安装出错，把上面的红色信息发出来。
) else (
    echo [完成] 依赖已装好。接着双击 启动Demo.bat
)
echo.
pause

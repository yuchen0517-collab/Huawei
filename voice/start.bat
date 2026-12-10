@echo off
cd /d "%~dp0"
set "PY=python"
if exist ".venv\Scripts\python.exe" set "PY=.venv\Scripts\python.exe"
set "PYTHONIOENCODING=utf-8"
echo Starting Diplomat Voice service on http://127.0.0.1:8770 ...
%PY% server.py --port 8770
pause

@echo off
rem Bấm đúp để chạy toàn bộ Vườn Xanh (MySQL XAMPP + BE + FE). Thêm --mock để chỉ chạy FE với mock API.
chcp 65001 >nul
cd /d "%~dp0"
set "PY="
if exist "BE\.venv\Scripts\python.exe" set "PY=BE\.venv\Scripts\python.exe"
if not defined PY if exist "%LOCALAPPDATA%\Programs\Python\Python312\python.exe" set "PY=%LOCALAPPDATA%\Programs\Python\Python312\python.exe"
if not defined PY where py >nul 2>nul && set "PY=py -3"
if not defined PY set "PY=python"
%PY% run.py %*

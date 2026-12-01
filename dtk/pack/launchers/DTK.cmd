@echo off
rem DTK on Windows: double-click to start (no admin rights needed).
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0dtk.ps1" %*
if errorlevel 1 pause

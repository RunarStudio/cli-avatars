@echo off
setlocal
cd /d "%~dp0"
call "%~dp0build.cmd"
if errorlevel 1 exit /b 1
"%~dp0..\Tablero3D.exe" --instalar
if errorlevel 1 exit /b 1
echo Tablero 3D queda en el menu Inicio y arrancara con Windows. Para quitarlo: windows\desinstalar.cmd

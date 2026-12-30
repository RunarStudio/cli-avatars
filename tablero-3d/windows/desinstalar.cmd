@echo off
setlocal
cd /d "%~dp0"
if exist "%~dp0..\Tablero3D.exe" (
  "%~dp0..\Tablero3D.exe" --desinstalar
) else (
  powershell -NoProfile -Command ^
    "Remove-ItemProperty -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run' -Name 'Tablero3D' -ErrorAction SilentlyContinue; $lnk=Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs\Tablero 3D.lnk'; if (Test-Path $lnk) { Remove-Item $lnk -Force }"
)
echo Inicio con Windows y acceso del menu Inicio quitados. El .exe, si estaba, sigue en la carpeta; puedes borrarlo.

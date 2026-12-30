@echo off
setlocal
cd /d "%~dp0"
set "CSC=%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if not exist "%CSC%" set "CSC=%WINDIR%\Microsoft.NET\Framework\v4.0.30319\csc.exe"
if not exist "%CSC%" (
  echo No encuentro el compilador de .NET Framework. En Windows suele estar en Microsoft.NET\Framework64\v4.0.30319\csc.exe
  exit /b 1
)
set "PNG=%~dp0..\icono-192.png"
set "ICO=%~dp0Tablero3D.ico"
powershell -NoProfile -Command ^
  "Add-Type -AssemblyName System.Drawing; $src=[System.Drawing.Image]::FromFile('%PNG%'); $b=New-Object System.Drawing.Bitmap 32,32; $g=[System.Drawing.Graphics]::FromImage($b); $g.InterpolationMode='NearestNeighbor'; $g.PixelOffsetMode='Half'; $g.DrawImage($src,0,0,32,32); $h=$b.GetHicon(); $i=[System.Drawing.Icon]::FromHandle($h); $fs=[IO.File]::Create('%ICO%'); $i.Save($fs); $fs.Close(); $g.Dispose(); $b.Dispose(); $src.Dispose()"
if not exist "%ICO%" (
  echo No pude crear el icono.
  exit /b 1
)
"%CSC%" /nologo /target:winexe /optimize+ /out:"%~dp0..\Tablero3D.exe" /win32icon:"%ICO%" /r:System.Windows.Forms.dll /r:System.Drawing.dll "%~dp0Tablero3D.cs"
if errorlevel 1 exit /b 1
echo Listo: %~dp0..\Tablero3D.exe

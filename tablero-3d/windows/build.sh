#!/bin/sh
# Compila Tablero3D.exe con Mono (mcs) para comprobar que el C# es válido. En Windows usa build.cmd.
set -e
cd "$(dirname "$0")"
python3 haz-ico.py ../icono-192.png Tablero3D.ico
mcs -nologo -target:winexe -optimize+ -out:../Tablero3D.exe -win32icon:Tablero3D.ico \
  -r:System.Windows.Forms.dll -r:System.Drawing.dll Tablero3D.cs
echo "Listo: $(cd .. && pwd)/Tablero3D.exe"

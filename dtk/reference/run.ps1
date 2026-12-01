# Uso: .\run.ps1 "C:\ruta\cancion.mp3"
# 1) Demucs separa 4 pistas en out\htdemucs\<nombre>\ (drums, bass, vocals, other)
# 2) ADTOF pasa drums.wav a MIDI en out\midi\
param([Parameter(Mandatory)][string]$Audio)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$env:PYTHONUTF8 = '1'; $env:TF_USE_LEGACY_KERAS = 'True'; $env:TF_CPP_MIN_LOG_LEVEL = '3'
$py = '.\.venv\Scripts\python'
& $py -m demucs -n htdemucs -o out $Audio
$name = [IO.Path]::GetFileNameWithoutExtension($Audio)
$drums = "out/htdemucs/$name/drums.wav"
New-Item -ItemType Directory -Force out\midi | Out-Null
& $py -c "from adtof.model.model import Model; m,hp=Model.modelFactory(modelName='Frame_RNN',scenario='adtofAll',fold=0); m.predictFolder(r'$drums','out/midi',**hp)"
Write-Host "Listo: out\htdemucs\$name\ y out\midi\drums.wav.mid"

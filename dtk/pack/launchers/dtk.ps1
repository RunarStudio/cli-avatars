# DTK on Windows: the first launch installs Python and the libraries inside this folder (uv), then serves the player.
$ErrorActionPreference = 'Continue'  # native tools report by exit code, checked below
Set-Location $PSScriptRoot
$H = Join-Path $PSScriptRoot 'runtime'
$env:UV_CACHE_DIR = "$H\uv-cache"; $env:UV_PYTHON_INSTALL_DIR = "$H\python"; $env:UV_PYTHON_PREFERENCE = 'only-managed'
$env:UV_NO_CONFIG = '1'; $env:TORCH_HOME = "$H\models\torch"; $env:HF_HOME = "$H\models\hf"
$py = "$H\env\Scripts\python.exe"
$ready = (Test-Path "$H\env\.dtk-ready") -and (Test-Path $py)
if ($ready) { & $py -c '' 2>$null; $ready = $LASTEXITCODE -eq 0 }
if (-not $ready) {
  Write-Host "DTK: preparando Python y las librerias en $H (solo la primera vez, unos minutos)..."
  if (Test-Path "$H\env") { Remove-Item -Recurse -Force "$H\env" }
  & .\bin\uv.exe venv --python 3.11 "$H\env"; if ($LASTEXITCODE) { throw 'uv venv failed' }
  $torch = if (Get-Command nvidia-smi -ErrorAction SilentlyContinue) { 'cu124' } else { 'cpu' }
  & .\bin\uv.exe pip install --python $py --index-url "https://download.pytorch.org/whl/$torch" torch==2.5.1 torchaudio==2.5.1
  if ($LASTEXITCODE) { throw 'torch install failed' }
  & .\bin\uv.exe pip install --python $py -r requirements.txt; if ($LASTEXITCODE) { throw 'requirements install failed' }
  New-Item -ItemType File "$H\env\.dtk-ready" | Out-Null
}
& $py -m dtk serve --library library --open @args

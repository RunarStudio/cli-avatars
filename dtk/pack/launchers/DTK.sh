#!/bin/sh
# DTK on Linux: the first launch installs Python and the libraries inside this folder (uv), then serves the player.
set -e
cd "$(dirname "$0")"
H="$PWD/runtime"
export UV_CACHE_DIR="$H/uv-cache" UV_PYTHON_INSTALL_DIR="$H/python" UV_PYTHON_PREFERENCE=only-managed UV_NO_CONFIG=1 \
  TORCH_HOME="$H/models/torch" HF_HOME="$H/models/hf"
PY="$H/env/bin/python"
if [ ! -f "$H/env/.dtk-ready" ] || ! "$PY" -c "" 2>/dev/null; then
  echo "DTK: preparando Python y las librerías en $H (solo la primera vez, unos minutos)..."
  rm -rf "$H/env"
  bin/uv venv --python 3.11 "$H/env"
  if command -v nvidia-smi >/dev/null 2>&1 && nvidia-smi -L >/dev/null 2>&1; then TORCH=cu124; else TORCH=cpu; fi
  bin/uv pip install --python "$PY" --index-url "https://download.pytorch.org/whl/$TORCH" torch==2.5.1 torchaudio==2.5.1
  bin/uv pip install --python "$PY" -r requirements.txt
  touch "$H/env/.dtk-ready"
fi
exec "$PY" -m dtk serve --library library --open "$@"

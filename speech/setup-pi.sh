#!/usr/bin/env bash
# Cài phần nhận giọng nói (Vosk, offline) cho Bài 1 trên Raspberry Pi.
# Chạy một lần:   bash speech/setup-pi.sh
# Cần Internet để tải thư viện vosk và mô hình tiếng Việt (~32 MB). Nếu Pi không có mạng,
# chép sẵn thư mục mô hình vào speech/model rồi chạy lại.
set -euo pipefail
cd "$(dirname "$0")"

MODEL_NAME="vosk-model-small-vn-0.4"
MODEL_URL="https://alphacephei.com/vosk/models/${MODEL_NAME}.zip"

echo "== Gói hệ thống (arecord, venv)"
if ! command -v arecord >/dev/null || ! python3 -c "import venv, ensurepip" 2>/dev/null; then
  sudo apt-get update
  sudo apt-get install -y alsa-utils python3-venv unzip
fi

echo "== Môi trường Python speech/.venv"
[ -x .venv/bin/python ] || python3 -m venv .venv
if [ -d "${WHEELS:-}" ]; then
  # Pi không có mạng: cài từ thư mục wheel tải sẵn trên laptop (WHEELS=/tmp/pi-wheels)
  .venv/bin/pip install --quiet --no-index --find-links "$WHEELS" vosk
else
  .venv/bin/pip install --quiet --upgrade vosk
fi
# glibc mới (Trixie) không nạp được libvosk.so vì cờ executable stack thừa → xóa cờ
.venv/bin/python fix_execstack.py .venv/lib/python3*/site-packages/vosk/libvosk.so
.venv/bin/python -c "import vosk" && echo "vosk OK"

echo "== Mô hình tiếng Việt"
if [ ! -f model/conf/model.conf ] && [ ! -d model/am ]; then
  tmp="$(mktemp -d)"
  curl -fL -o "$tmp/model.zip" "$MODEL_URL"
  unzip -q "$tmp/model.zip" -d "$tmp"
  rm -rf model
  mv "$tmp/$MODEL_NAME" model
  rm -rf "$tmp"
fi

echo "== Micro đang thấy"
arecord -l || true
echo "Xong. Thử nói A / Bê / Xê trong 15 giây:"
echo "  (printf '{\"cmd\":\"listen\",\"session\":1,\"grammar\":[\"a\",\"bê\",\"xê\"]}\\n'; sleep 15) | speech/.venv/bin/python -u speech/stt_server.py"

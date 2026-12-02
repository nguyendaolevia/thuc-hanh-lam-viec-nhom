#!/bin/sh
# Chưa có chứng chỉ trong deploy/certs thì tạo tạm một chứng chỉ tự ký để nginx chạy được.
# Muốn trình duyệt không cảnh báo: tạo chứng chỉ bằng mkcert (xem docs/demo.md).
set -e
CERT_DIR=/etc/nginx/certs
if [ ! -f "$CERT_DIR/cert.pem" ] || [ ! -f "$CERT_DIR/key.pem" ]; then
  echo "[taman] Chưa có chứng chỉ, tạo chứng chỉ tự ký cho localhost"
  mkdir -p "$CERT_DIR"
  openssl req -x509 -nodes -newkey rsa:2048 -days 365 \
    -keyout "$CERT_DIR/key.pem" -out "$CERT_DIR/cert.pem" \
    -subj "/CN=localhost" \
    -addext "subjectAltName=DNS:localhost,IP:127.0.0.1" >/dev/null 2>&1
fi

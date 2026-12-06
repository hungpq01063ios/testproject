#!/usr/bin/env bash
# Tải MediaPipe Tasks Vision + model Pose về thư mục vendor/ để chạy OFFLINE.
# Không bắt buộc: nếu không có vendor/, game tự tải từ CDN khi chạy.
set -euo pipefail
VER="${MP_VERSION:-0.10.14}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

mkdir -p "$ROOT/vendor/mediapipe/wasm" "$ROOT/vendor/models"
( cd "$TMP" && npm pack "@mediapipe/tasks-vision@$VER" >/dev/null && tar xzf ./*.tgz )
cp "$TMP/package/vision_bundle.mjs" "$ROOT/vendor/mediapipe/"
cp "$TMP"/package/wasm/*.js "$TMP"/package/wasm/*.wasm "$ROOT/vendor/mediapipe/wasm/"

curl -fL -o "$ROOT/vendor/models/pose_landmarker_lite.task" \
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task"
echo "Xong: vendor/ đã sẵn sàng (MediaPipe $VER)."

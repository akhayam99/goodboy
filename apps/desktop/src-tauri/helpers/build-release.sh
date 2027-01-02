#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/${1:?name the helper: transcribe or speak}"
export MACOSX_DEPLOYMENT_TARGET=13.0

case "$1" in
  transcribe)
    export GGML_NATIVE=OFF CMAKE_OSX_DEPLOYMENT_TARGET=13.0
    GGML_CPU_ARM_ARCH=armv8.2-a+dotprod+fp16 \
      cargo build --release --locked --features metal --target aarch64-apple-darwin
    GGML_AVX2=ON GGML_FMA=ON GGML_F16C=ON GGML_AVX512=OFF \
      cargo build --release --locked --features whisper --target x86_64-apple-darwin
    mkdir -p dist
    lipo -create -output dist/goodboy-transcribe \
      target/aarch64-apple-darwin/release/goodboy-transcribe \
      target/x86_64-apple-darwin/release/goodboy-transcribe
    ;;
  speak)
    cargo build --release --locked --target aarch64-apple-darwin
    mkdir -p dist
    cp target/aarch64-apple-darwin/release/goodboy-speak dist/goodboy-speak
    ;;
  *)
    echo "no helper named $1" >&2
    exit 2
    ;;
esac

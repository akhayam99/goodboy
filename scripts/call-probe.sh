#!/usr/bin/env bash
set -eu

cd "$(git rev-parse --show-toplevel)"

manifest=apps/desktop/src-tauri/Cargo.toml

echo "building the probe, the first build takes about a minute" >&2
cargo build --quiet --manifest-path "$manifest" --example call_probe
exec cargo run --quiet --manifest-path "$manifest" --example call_probe -- "$@"

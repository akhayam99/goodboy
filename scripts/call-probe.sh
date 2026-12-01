#!/usr/bin/env bash
set -eu

cd "$(git rev-parse --show-toplevel)"

exec cargo run --quiet --manifest-path apps/desktop/src-tauri/Cargo.toml --example call_probe -- "$@"

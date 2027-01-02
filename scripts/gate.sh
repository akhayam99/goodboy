#!/usr/bin/env bash
set -u

cd "$(git rev-parse --show-toplevel)" || exit 1

BASE_REF="${GATE_BASE:-origin/main}"
WORKERS="${GATE_WORKERS:-2}"
LOG_DIR=.gate-logs
TAURI_DIR=apps/desktop/src-tauri
FORMAT_GLOB='\.(ts|tsx|js|jsx|json|md|yml|yaml)$'

shared_target_dir() {
  local common
  common=$(git rev-parse --path-format=absolute --git-common-dir) || return 1
  echo "$(dirname "$common")/$TAURI_DIR/target"
}

CARGO_TARGET_DIR="${CARGO_TARGET_DIR:-$(shared_target_dir)}"
[ -n "$CARGO_TARGET_DIR" ] && export CARGO_TARGET_DIR

mode=full
case "${1:-}" in
  '') ;;
  --quick) mode=quick ;;
  *)
    echo "usage: scripts/gate.sh [--quick]" >&2
    exit 2
    ;;
esac

started=$SECONDS
mkdir -p "$LOG_DIR"
rm -f "$LOG_DIR"/*.log

if ! git rev-parse --verify --quiet "$BASE_REF^{commit}" > /dev/null; then
  echo "gate failed at base: $BASE_REF not found, run git fetch origin main"
  exit 1
fi
MERGE_BASE=$(git merge-base "$BASE_REF" HEAD 2> /dev/null || git rev-parse "$BASE_REF")

step() {
  local name=$1
  shift
  local log="$LOG_DIR/$name.log"
  if ! "$@" > "$log" 2>&1; then
    echo "gate failed at $name: $log"
    exit 1
  fi
}

changed_files() {
  {
    git diff --name-only --diff-filter=ACMR "$MERGE_BASE"
    git ls-files --others --exclude-standard
  } | sort -u | while IFS= read -r path; do
    [ -f "$path" ] && echo "$path"
  done
}

has_rust_changes() {
  ! git diff --quiet "$MERGE_BASE" -- "$TAURI_DIR" rust-toolchain.toml && return 0
  [ -n "$(git ls-files --others --exclude-standard -- "$TAURI_DIR")" ]
}

in_tauri() {
  (cd "$TAURI_DIR" && "$@")
}

ensure_frontend_dist() {
  [ -f apps/desktop/dist/index.html ] && return 0
  mkdir -p apps/desktop/dist
  echo '<!doctype html>' > apps/desktop/dist/index.html
}

check_formatting() {
  local files
  files=$(changed_files | grep -E "$FORMAT_GLOB" | grep -v 'pnpm-lock.yaml$')
  [ -z "$files" ] && return 0
  echo "$files" | tr '\n' '\0' | xargs -0 pnpm exec prettier --check
}

check_commits() {
  [ "$(git rev-list --count "$BASE_REF..HEAD")" = 0 ] && return 0
  pnpm exec commitlint --from "$BASE_REF" --to HEAD
}

check_website_drift() {
  pnpm --dir website exec node scripts/sync-icons.mjs --check
}

finish() {
  echo "gate ok"
  echo "gate $mode took $((SECONDS - started))s" >&2
  exit 0
}

check_names_lock() {
  pnpm run check:names-lock --base "$BASE_REF"
}

check_baselines() {
  pnpm run check:baselines --base "$BASE_REF"
}

if [ "$mode" = quick ]; then
  node scripts/check.mjs --whole --base "$BASE_REF" && finish
  echo "gate failed at check: $LOG_DIR/check"
  exit 1
fi

step commits check_commits
step prettier check_formatting
step rules pnpm run check:rules --diff "$BASE_REF"
step baselines check_baselines
step typecheck pnpm turbo run typecheck
step website-deps pnpm install --ignore-workspace --dir website --frozen-lockfile
step lint-ts pnpm run lint:ts
step website-drift check_website_drift
step tauri-commands pnpm run check:tauri-commands
step doc-refs pnpm run check:doc-refs
step test-scripts pnpm run test:scripts
step names-lock check_names_lock
step knip pnpm knip --include files,duplicates,unlisted,dependencies,devDependencies
step knip-production pnpm run knip:production
step test-shards node scripts/check-test-shards.mjs
step vite-build pnpm --filter @goodboy/desktop exec vite build
step packages-tests pnpm turbo run test --filter='./packages/*' --continue
step desktop-unit pnpm --filter @goodboy/desktop exec vitest run --project unit --no-passWithNoTests --maxWorkers="$WORKERS"
step a11y pnpm --filter @goodboy/desktop test:a11y --no-passWithNoTests
if has_rust_changes; then
  ensure_frontend_dist
  step cargo-fmt in_tauri cargo fmt --check
  step clippy in_tauri cargo clippy --locked --all-targets -- -D warnings
  step cargo-test in_tauri cargo test --locked
fi
finish

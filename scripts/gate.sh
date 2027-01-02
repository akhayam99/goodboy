#!/usr/bin/env bash
set -u

cd "$(git rev-parse --show-toplevel)" || exit 1

BASE_REF="${GATE_BASE:-origin/main}"
WORKERS="${GATE_WORKERS:-2}"
LOG_DIR=.gate-logs
TAURI_DIR=apps/desktop/src-tauri
FORMAT_GLOB='\.(ts|tsx|js|jsx|json|md|yml|yaml)$'
LINT_CONFIG='^(eslint\.config\.mjs|pnpm-lock\.yaml)$'
LINT_SUPPRESSIONS='^eslint-suppressions\.json$'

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
rm -f "$LOG_DIR"/*.log "$LOG_DIR/left-to-ci"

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

has_script() {
  grep -q "\"$1\":" package.json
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

check_rust_quick() {
  ensure_frontend_dist
  in_tauri cargo fmt --check && in_tauri cargo check --locked
}

check_lint_ts() {
  local files unpruned=''
  if changed_files | grep -qE "$LINT_CONFIG"; then
    pnpm run lint:ts
    return $?
  fi
  changed_files | grep -qE "$LINT_SUPPRESSIONS" && unpruned=--pass-on-unpruned-suppressions
  files=$(changed_files | grep -E '^(apps/desktop/src|packages/[^/]+/src|website/src)/.*\.tsx?$')
  [ -z "$files" ] && return 0
  echo "$files" | tr '\n' '\0' | xargs -0 node --max-old-space-size=6144 node_modules/eslint/bin/eslint.js --no-warn-ignored $unpruned
}

run_selected() {
  local name=$1
  shift
  sed -n "s#^$name ##p" | tr '\n' '\0' | xargs -0 pnpm --filter "@goodboy/$name" exec vitest run "$@" --no-passWithNoTests --maxWorkers="$WORKERS"
}

touched_paths() {
  {
    git diff --name-only "$MERGE_BASE"
    git ls-files --others --exclude-standard
  } | sort -u
}

check_full_tests() {
  local status=0
  pnpm turbo run test --filter='./packages/*' --continue || status=1
  pnpm --filter @goodboy/desktop exec vitest run --project unit --no-passWithNoTests --maxWorkers="$WORKERS" || status=1
  return $status
}

check_related_tests() {
  local plan selection name scope status=0
  plan=$(touched_paths | node scripts/ci-changes.mjs --quick "$MERGE_BASE") || return 1
  echo "$plan"
  scope=$(echo "$plan" | sed -n 's/^scope //p')
  echo "$plan" | grep -qx 'check doc-refs' && { pnpm run check:doc-refs || status=1; }
  [ "$scope" = none ] && return $status
  if [ "$scope" = full ]; then
    check_full_tests || status=1
    return $status
  fi
  echo "$plan" | sed -n 's/^left //p' > "$LOG_DIR/left-to-ci"
  selection=$(echo "$plan" | grep -vE '^(scope|check|left) ')
  [ -z "$selection" ] && return $status
  for name in $(echo "$selection" | cut -d' ' -f1 | sort -u); do
    if [ "$name" = desktop ]; then
      echo "$selection" | run_selected desktop --project unit || status=1
      continue
    fi
    echo "$selection" | run_selected "$name" || status=1
  done
  return $status
}

finish() {
  echo "gate ok"
  echo "gate $mode took $((SECONDS - started))s" >&2
  if [ "$(cat "$LOG_DIR/left-to-ci" 2> /dev/null || echo 0)" -gt 0 ]; then
    echo "$(cat "$LOG_DIR/left-to-ci") farther tests run in CI, not here" >&2
  fi
  exit 0
}

check_names_lock() {
  pnpm run check:names-lock --base "$BASE_REF"
}

check_baselines() {
  pnpm run check:baselines --base "$BASE_REF"
}

if [ "$mode" = quick ]; then
  step commits check_commits
  has_script check:rules && step rules pnpm run check:rules --diff "$BASE_REF"
  has_script check:baselines && step baselines check_baselines
  has_script check:names-lock && step names-lock check_names_lock
  step prettier check_formatting
  step typecheck pnpm turbo run typecheck --filter="...[$MERGE_BASE]"
  step lint-ts check_lint_ts
  step related-tests check_related_tests
  has_rust_changes && step rust-quick check_rust_quick
  finish
fi

step commits check_commits
step prettier check_formatting
step rules pnpm run check:rules --diff "$BASE_REF"
if has_script check:baselines; then
  step baselines check_baselines
else
  echo "gate note: check:baselines is not in this tree yet, skipped" > "$LOG_DIR/baselines.log"
fi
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

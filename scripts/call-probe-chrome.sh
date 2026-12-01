#!/usr/bin/env bash
set -eu

cd "$(git rev-parse --show-toplevel)"

chrome="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
port=9333
pages="file://$PWD/scripts/call-probe-chrome"
dir="$(mktemp -d)"
chrome_pid=""
probe_pid=""

cleanup() {
  if [ -n "$chrome_pid" ]; then
    kill "$chrome_pid" 2>/dev/null || true
  fi
  pkill -f "user-data-dir=$dir" 2>/dev/null || true
  if [ -n "$probe_pid" ]; then
    kill "$probe_pid" 2>/dev/null || true
    pkill -f "examples/call_probe" 2>/dev/null || true
  fi
  rm -rf "$dir"
}
trap cleanup EXIT

targets() {
  curl -s "http://127.0.0.1:$port/json" | awk -F'"' '/"id":/ {id=$4} /"title":/ {print id "|" $4}'
}

wait_port() {
  tries=0
  until curl -s "http://127.0.0.1:$port/json/version" >/dev/null; do
    tries=$((tries + 1))
    if [ "$tries" -gt 200 ]; then
      echo "chrome did not open its debugging port"
      exit 1
    fi
    sleep 0.1
  done
}

session() {
  plan="$1"
  limit="$2"
  first="$pages/mic.html?plan=$plan"
  if [ "$plan" = "dictate" ]; then
    first="$pages/tone.html"
  fi
  "$chrome" --user-data-dir="$dir/profile-$plan" --remote-debugging-port="$port" \
    --use-fake-ui-for-media-stream --autoplay-policy=no-user-gesture-required \
    --headless=new --no-first-run --no-default-browser-check "$first" >/dev/null 2>&1 &
  chrome_pid=$!
  wait_port
  started=$SECONDS
  last=""
  has_mic_tab=0
  while [ $((SECONDS - started)) -lt "$limit" ]; do
    if [ "$plan" = "dictate" ] && [ "$has_mic_tab" -eq 0 ] && [ $((SECONDS - started)) -ge 8 ]; then
      curl -s -X PUT "http://127.0.0.1:$port/json/new?$pages/mic.html?plan=dictate" >/dev/null
      has_mic_tab=1
    fi
    while IFS='|' read -r id title; do
      case "$title" in
        "probe: tone" | "probe: waiting") continue ;;
        "probe: "*) ;;
        *) continue ;;
      esac
      if [ "$title" = "$last" ]; then
        continue
      fi
      last="$title"
      echo "${title#probe: }" >&3
      if [ "$title" = "probe: chrome-close close" ]; then
        curl -s "http://127.0.0.1:$port/json/close/$id" >/dev/null
      fi
    done <<EOF
$(targets)
EOF
    sleep 0.1
  done
  kill "$chrome_pid" 2>/dev/null || true
  pkill -f "user-data-dir=$dir/profile-$plan" 2>/dev/null || true
  wait "$chrome_pid" 2>/dev/null || true
  chrome_pid=""
}

mkfifo "$dir/marks"
exec 3<>"$dir/marks"
scripts/call-probe.sh --seconds 180 <"$dir/marks" >"$dir/probe.txt" 2>&1 &
probe_pid=$!
sleep 2
session main 125
sleep 3
session dictate 30
wait "$probe_pid" || true
probe_pid=""
sed -n '/^summary/,$p' "$dir/probe.txt"

#!/bin/bash
set -euo pipefail

if [ "$#" -ne 1 ] || [ ! -f "$1" ]; then
  echo "usage: assemble.sh <goodboy-mail binary>" >&2
  exit 1
fi

binary="$1"
here="$(cd "$(dirname "$0")" && pwd)"
app="$here/../dist/Goodboy Mail.app"

rm -rf "$app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
cp "$binary" "$app/Contents/MacOS/goodboy-mail"
chmod 755 "$app/Contents/MacOS/goodboy-mail"
cp "$here/Info.plist" "$app/Contents/Info.plist"
cp "$here/../../../icons/icon.icns" "$app/Contents/Resources/icon.icns"

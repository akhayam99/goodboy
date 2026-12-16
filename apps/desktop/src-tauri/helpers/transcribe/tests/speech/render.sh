#!/bin/sh
set -eu

here=$(cd "$(dirname "$0")" && pwd)
out=${1:?usage: render.sh <folder>}
mkdir -p "$out"

render() {
  prefix=$1
  voice=$2
  index=0
  while IFS= read -r line; do
    index=$((index + 1))
    say -v "$voice" -o "$out/$prefix.aiff" "$line"
    afconvert -f WAVE -d LEI16@16000 -c 1 "$out/$prefix.aiff" "$out/${prefix}_$index.wav"
    rm "$out/$prefix.aiff"
  done < "$here/$prefix.txt"
  cp "$here/$prefix.txt" "$out/$prefix.txt"
}

render it "${ITALIAN_VOICE:-Alice}"
render en "${ENGLISH_VOICE:-Samantha}"
render lead "${ENGLISH_VOICE:-Samantha}"
render cmd_it "${ITALIAN_VOICE:-Alice}"
render cmd_en "${ENGLISH_VOICE:-Samantha}"
echo "rendered into $out"

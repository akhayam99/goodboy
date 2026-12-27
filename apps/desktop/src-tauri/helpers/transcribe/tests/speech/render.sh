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

render_set() {
  set=$1
  index=0
  while IFS="|" read -r kind lang line; do
    index=$((index + 1))
    case "$line" in "<"*) continue ;; esac
    voice=${ENGLISH_VOICE:-Samantha}
    if [ "$lang" = it ]; then voice=${ITALIAN_VOICE:-Alice}; fi
    say -v "$voice" -o "$out/$set.aiff" "$line"
    afconvert -f WAVE -d LEI16@16000 -c 1 "$out/$set.aiff" "$out/${set}_$index.wav"
    rm "$out/$set.aiff"
  done < "$here/$set.txt"
  cp "$here/$set.txt" "$out/$set.txt"
}

render_set cmd_mix
render_set cmd_switch
render_set cmd_loan
render_set cmd_own
render it "${ITALIAN_VOICE:-Alice}"
render en "${ENGLISH_VOICE:-Samantha}"
render lead "${ENGLISH_VOICE:-Samantha}"
render cmd_it "${ITALIAN_VOICE:-Alice}"
render cmd_en "${ENGLISH_VOICE:-Samantha}"
echo "rendered into $out"

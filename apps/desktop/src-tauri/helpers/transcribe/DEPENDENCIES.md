# Dependencies of the speech engine helper

> **Read this when** you add, upgrade or audit a crate of the helper in
> `apps/desktop/src-tauri/helpers/transcribe`. **Not for** the app's own crates,
> which live in [docs/dependencies.md](../../../../../docs/dependencies.md).

The helper is a separate crate with its own `Cargo.toml` and `Cargo.lock`. It
is not part of the app build. The release workflow builds it per slice, signs
it with the app's Team ID and ships it next to the app binary. The crate
table, the licence exception and the notices are in
[docs/dependencies.md](../../../../../docs/dependencies.md) and
[THIRD_PARTY_NOTICES.md](../../../../../THIRD_PARTY_NOTICES.md). This file keeps
the licence reading, features, build flags and how speaker labels are measured.

## Speaker model licence

The model is `Wespeaker/wespeaker-voxceleb-resnet34` on Hugging Face. Read from the repository, not downloaded:

- The weights repository front matter and API say `license: apache-2.0`. The WeSpeaker code is Apache-2.0.
- WeSpeaker's own pretrained models page says a pretrained model follows the licence of its training data, and that the
  VoxCeleb models follow CC BY 4.0. The two statements differ. Both allow commercial use with attribution.
- The sibling `Wespeaker/wespeaker-voxceleb-resnet34-LM` repository is tagged `cc-by-4.0`, so it was not chosen.
- 3D-Speaker weights are Apache-2.0 on ModelScope (`License` field). Their ONNX exports in the sherpa-onnx release
  carry no licence statement, so they were not chosen.
- The pinned file: SHA-256 `9fea6516d7ad6bf0a76c7689f5a49b65d330fad6dde96c91bb4435ffbfe056a1`, read from the
  repository file listing (`lfs.oid`) twice. The VoxCeleb dataset terms were not readable from the dataset page.

`isPublished` stays `false` in `speaker-model-manifest.json` until the owner has confirmed the licence and
mirrored the exact file, with its licence text, to the `models-speaker-v1` release. The hash rejects any other bytes.

### Speaker model size and speed

The aarch64 release binary with Metal and `speaker` is 16.8 MB stripped, against 2.2 MB before. The step is 14.5 MB, all
from tract. A universal binary is about 34 MB, under the 40 MB rule with 6 MB to spare. Speed of the real model is not
measured: the weights are not in the repository and CI does not download them.

## Speaker labels are measured, not assumed

Speaker labels are checked on generated voices with a stand-in embedder, because
the real weights are not in the repository and CI does not download them.
`tests/synthetic_voices.rs` and `tests/speaker_measure.rs` pin the floors of
every cell (`PINNED` in `tests/support/measure.rs`), and a test fails when a
cell gets fewer spans right. The stand-in shows that the features, the session,
the clustering and the turn rules work together. It says nothing about the real
model on real calls.

The pass number for the real model is 90 percent of 2 second spans labelled to
the right voice, on a real two voice run. It is the pass constant in
`tests/support/measure.rs`, and a test fails if it moves. Until a real run
reaches it, Room and the microphone owner split stay off: the app sends the
constant `ROOM_MEASURED` of `transcribe/engine.rs`, which is false, and every
microphone line stays You. The PR that records a passing real run flips it.

Run the stand-in, which needs no human and no weights:

```
cargo test --locked --test speaker_measure
cargo run --locked --features speaker --example measure_speakers -- --stand-in
```

Run the real model on recorded pieces or on one labelled recording. Every file
is a 16 kHz mono 16 bit PCM WAV (`afconvert -f WAVE -d LEI16@16000 -c 1
call.m4a call.wav`). Pieces are named `NN_<speaker>.wav` and join in name
order. A recording takes `--wav call.wav --labels call.json`, where `who` is
the zero based index in `speakers` and times are in milliseconds:

```
{"speakers":["You","Call"],"said":[{"start_ms":1200,"end_ms":6400,"who":0},{"start_ms":7100,"end_ms":11800,"who":1}]}
```

It prints PASS or FAIL on the 2 second line. Never commit a real person's
recording.

```
cargo run --release --features speaker --example measure_speakers -- --model <voxceleb_resnet34.onnx> --pieces pieces
```

## Speech accuracy

Render the mock lines once, then run the real model over them. It prints PASS or FAIL per case and exits with a failure when any case fails: Italian, English, a short English reply before Italian, Italian over a fan, silence and a steady fan.

```
tests/speech/render.sh /tmp/goodboy-speech
cargo run --release --features metal --example measure_speech -- <ggml-large-v3-turbo-q5_0.bin> /tmp/goodboy-speech
```

## Features

- `whisper`: links whisper.cpp and turns on `speaker`. Off by default so a plain `cargo test` does not need CMake or a C++ toolchain.
- `speaker`: links `tract-onnx` for the speaker model. Its tests run on a one node ONNX graph built in the test.
- `metal`: turns on `whisper` and the Metal backend. Used by release builds for the Apple silicon slice. The x86_64 slice runs on the CPU: the decoder never asks for the GPU there.

## Build flags for a portable binary

whisper.cpp builds for the host CPU by default. A release binary must not do that.
Pass these environment variables to `cargo build`. `whisper-rs-sys` forwards every `GGML_*`
and `CMAKE_*` variable to CMake.

| Slice                | Variables                                                                                                               |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| aarch64-apple-darwin | `GGML_NATIVE=OFF`, `GGML_CPU_ARM_ARCH=armv8.2-a+dotprod+fp16`, `CMAKE_OSX_DEPLOYMENT_TARGET=13.0`                       |
| x86_64-apple-darwin  | `GGML_NATIVE=OFF`, `GGML_AVX2=ON`, `GGML_FMA=ON`, `GGML_F16C=ON`, `GGML_AVX512=OFF`, `CMAKE_OSX_DEPLOYMENT_TARGET=13.0` |

## Speed on the build machine

Apple silicon, release build, `ggml-base-q5_1.bin`, one 30 second window of
synthetic voiced audio through voice activity and the decoder.
`examples/spike.rs` reproduces it:
`cargo run --release --features metal --example spike -- <model> 4 en`.

| Backend             | Seconds per 30 s window                 | Real-time factor | CPU cores busy |
| ------------------- | --------------------------------------- | ---------------- | -------------- |
| CPU with Accelerate | 1.24 to 1.39                            | 0.041 to 0.046   | 5.2            |
| Metal               | 0.35 to 0.40 (0.80 on the first window) | 0.012 to 0.013   | 0.22           |

The audio is synthetic, so the decoder produced no text: the figures cover the
encoder, the voice activity and the start of a decode, not the cost per
decoded token. First load with Metal takes 5.9 seconds. The aarch64 release binary with Metal
is 2.2 MB stripped, so the helper ships inside the app and not as a second
download.

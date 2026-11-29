# Dependencies of the speech engine helper

> **Read this when** you add, upgrade or audit a crate of the helper in
> `apps/desktop/src-tauri/helpers/transcribe`. **Not for** the app's own crates,
> which live in [docs/dependencies.md](../../../../../docs/dependencies.md).

The helper is a separate crate with its own `Cargo.toml` and `Cargo.lock`. It
is not part of the app build. The release workflow builds it per slice, signs
it with the app's Team ID and ships it next to the app binary. U-REL merges
this table into `docs/dependencies.md`.

## Crates

| Crate            | Version                       | Licence           | Why                                       | Feature   |
| ---------------- | ----------------------------- | ----------------- | ----------------------------------------- | --------- |
| `serde`          | 1.0                           | MIT OR Apache-2.0 | frame headers                             | always    |
| `serde_json`     | 1.0                           | MIT OR Apache-2.0 | frame headers                             | always    |
| `whisper-rs`     | 0.16.0 (pinned with `=`)      | Unlicense         | Rust binding of whisper.cpp               | `whisper` |
| `whisper-rs-sys` | 0.15.0 (through `whisper-rs`) | Unlicense         | builds the bundled whisper.cpp with CMake | `whisper` |

| `tract-onnx` | 0.23.11 (pinned with `=`) | MIT OR Apache-2.0 | pure Rust ONNX runtime for the speaker model | `speaker` |

`tract-onnx` brings about 110 crates (`tract-*`, `ndarray`, `rayon`, `prost`, `rustfft`, `half` and their
dependencies). Every licence in the lockfile is MIT, Apache-2.0, Unlicense, Zlib, BSD-2-Clause or BlueOak-1.0.0, alone
or in an `OR` choice with MIT or Apache-2.0. The `whisper` feature turns `speaker` on, so each engine build carries it.
tract has no native library, no C++ and no build script that needs CMake.

Build tools used by `whisper-rs-sys` only, never linked into the binary: `bindgen`, `cmake`, `cc`, `clang-sys`,
`regex`, `syn` and their dependencies.

## Licence exception

`docs/dependencies.md` allows only the licences of its list. `whisper-rs` is
Unlicense (public domain). The owner approved this exception for the helper
(G-DEPS). It applies to `whisper-rs` and `whisper-rs-sys` only.

## Third party notices

The signed helper carries code and data that is not ours. The notices ship in
the app's third party notices file.

| Component                                                                         | Licence                                                                   | Where it comes from                     |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | --------------------------------------- |
| whisper.cpp and ggml                                                              | MIT                                                                       | bundled by `whisper-rs-sys`             |
| OpenAI Whisper model weights, converted to ggml (large-v3-turbo, quantized q5_0)  | MIT                                                                       | downloaded after install, never bundled |
| WeSpeaker ResNet34 speaker embedding, `voxceleb_resnet34.onnx` (26,534,127 bytes) | Apache-2.0 as tagged on its Hugging Face repo; see the licence note below | downloaded after install, never bundled |

The model download carries its licence file next to the weights.

### Speaker model licence

The model is `Wespeaker/wespeaker-voxceleb-resnet34` on Hugging Face. Read from the repository, not downloaded:

- The weights repository front matter and API say `license: apache-2.0`. The WeSpeaker code is Apache-2.0.
- WeSpeaker's own pretrained models page says a pretrained model follows the licence of its training data, and that the
  VoxCeleb models follow CC BY 4.0. The two statements differ. Both allow commercial use with attribution.
- The sibling `Wespeaker/wespeaker-voxceleb-resnet34-LM` repository is tagged `cc-by-4.0`, so it was not chosen.
- 3D-Speaker weights are Apache-2.0 on ModelScope (`License` field). Their ONNX exports in the sherpa-onnx release
  carry no licence statement, so they were not chosen.
- The pinned file: SHA-256 `9fea6516d7ad6bf0a76c7689f5a49b65d330fad6dde96c91bb4435ffbfe056a1`, read from the
  repository file listing (`lfs.oid`) twice. The VoxCeleb dataset terms were not readable from the dataset page.

`isPublished` stays `false` in `speaker-model-manifest.json` until the owner has confirmed the licence at G-LEGAL and
mirrored the exact file, with its licence text, to the `models-speaker-v1` release. The hash rejects any other bytes.

### Speaker model size and speed

The aarch64 release binary with Metal and `speaker` is 16.8 MB stripped, against 2.2 MB before. The step is 14.5 MB, all
from tract. A universal binary is about 34 MB, under the 40 MB rule with 6 MB to spare. Speed of the real model is not
measured: the weights are not in the repository and CI does not download them.

## Spike C: synthetic voices

`tests/synthetic_voices.rs` builds calls of 2 and 3 generated voices. A voice is a harmonic source with its own pitch
and vocal tract scale, five vowel shapes that change every 120 to 300 ms, a 5 Hz pitch wobble, syllable swell and noise.
Each call has 14 or 18 utterances of 2.5 to 9 seconds with 0.4 to 1.6 second pauses. The stand-in embedder is the mean
of the first 12 cepstral coefficients of `fbank.rs`, minus the mean of a 12 voice population. It goes through `Session`
and `cluster.rs` unchanged. Share of speech time labelled right over 6 calls:

| Case                                  | Mean                   | Worst |
| ------------------------------------- | ---------------------- | ----- |
| 2 voices (pitch 110 and 190 Hz)       | 0.932                  | 0.793 |
| 3 voices (110, 150 and 190 Hz)        | 0.833                  | 0.543 |
| 2 close voices (pitch 110 and 120 Hz) | 0.614                  | n/a   |
| 1 voice said twice                    | no speakers, as wanted | n/a   |

A synthetic voice has no accent, no breath, no room and no overlap, and the stand-in embedder was written for these
voices. So the numbers show that the features, the session, the clustering and the turn rules work together and where
the stand-in breaks (close voices). They say nothing about the accuracy of the real model on real calls, and the
clustering threshold of 0.6 was not tuned on them. The five recorded mixed calls of the original plan are still needed
for that, and the real model must be run on them before `isPublished` is set.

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

## Measured on the build machine (G-SPIKE)

Apple silicon, release build, `ggml-base-q5_1.bin`, one 30 second window of synthetic voiced audio
through the full pipeline (voice activity, decoder). `examples/spike.rs` reproduces it:
`cargo run --release --features metal --example spike -- <model> 4 en`.

| Backend             | Seconds per 30 s window                 | Real-time factor | CPU cores busy |
| ------------------- | --------------------------------------- | ---------------- | -------------- |
| CPU with Accelerate | 1.24 to 1.39                            | 0.041 to 0.046   | 5.2            |
| Metal               | 0.35 to 0.40 (0.80 on the first window) | 0.012 to 0.013   | 0.22           |

First load with Metal takes 5.9 seconds (shader setup). Load without Metal takes 0.03 seconds.

The audio is synthetic and voiced, so the decoder produced no text. The figures are the cost of the encoder and the
voice activity, plus the start of a decode. The cost per decoded token is not in them.

The aarch64 release binary with Metal is 2.2 MB, stripped, with thin LTO. A universal binary is about twice that.
The 40 MB helper rule is met by a wide margin, so the helper ships inside the app and not as a second download.

large-v3-turbo has a 32 layer, 1280 wide encoder against 6 layers and 512 wide for base. That is 15 to 33 times the
encoder work, so one 30 second window should take about 5 to 12 seconds on Metal and about 1.4 times real time on the
CPU. Confirm it with `examples/spike.rs` and the real model on the rc.1 build.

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

Build tools used by `whisper-rs-sys` only, never linked into the binary: `bindgen`, `cmake`, `cc`, `clang-sys`,
`regex`, `syn` and their dependencies.

## Licence exception

`docs/dependencies.md` allows only the licences of its list. `whisper-rs` is
Unlicense (public domain). The owner approved this exception for the helper
(G-DEPS). It applies to `whisper-rs` and `whisper-rs-sys` only.

## Third party notices

The signed helper carries code and data that is not ours. The notices ship in
the app's third party notices file.

| Component                                                                        | Licence | Where it comes from                     |
| -------------------------------------------------------------------------------- | ------- | --------------------------------------- |
| whisper.cpp and ggml                                                             | MIT     | bundled by `whisper-rs-sys`             |
| OpenAI Whisper model weights, converted to ggml (large-v3-turbo, quantized q5_0) | MIT     | downloaded after install, never bundled |

The model download carries its licence file next to the weights.

## Features

- `whisper`: links whisper.cpp. Off by default so a plain `cargo test` does not need CMake or a C++ toolchain.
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

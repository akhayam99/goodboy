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
the licence reading, features, build flags and measurements.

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

`isPublished` stays `false` in `speaker-model-manifest.json` until the owner has confirmed the licence at G-LEGAL and
mirrored the exact file, with its licence text, to the `models-speaker-v1` release. The hash rejects any other bytes.

### Speaker model size and speed

The aarch64 release binary with Metal and `speaker` is 16.8 MB stripped, against 2.2 MB before. The step is 14.5 MB, all
from tract. A universal binary is about 34 MB, under the 40 MB rule with 6 MB to spare. Speed of the real model is not
measured: the weights are not in the repository and CI does not download them.

## Spike C: synthetic voices

`tests/synthetic_voices.rs` (its voices and stand-in embedder live in `tests/support/`) builds calls of 2 and 3 generated voices. A voice is a harmonic source with its own pitch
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

## Speaker measure (unit 9a)

One question: can the speaker model tell two voices apart on spans of 1 to 3 seconds? The answer decides whether the
Room label (unit 9b) is built.

**Pass number, written before any run: 90 percent of 2 second spans labelled to the right voice**, on the real two voice
run (`--pieces` or `--wav`). The two generated fixtures are not speech: with the real model they are printed as info
and never decide PASS or FAIL. If the real model is under the number, 9b is not built and the plan says so. The number
is the pass constant in `tests/support/measure.rs`, and a test fails if it moves.

How it is measured. Each labelled utterance is cut into back to back spans of 1, 2 and 3 seconds (a remainder shorter
than the span is dropped, a span never crosses two utterances). Every span goes through `Session` and `cluster.rs`
unchanged, so the production embedder path and clustering rules are what is scored. A span is right when the turn that
holds its middle belongs to the cluster that best matches its true voice. No diarization code changed.

Two fixtures, 18 utterances each, 2.5 to 9 seconds, about two minutes a call:

| Fixture       | Voices                         | Reads as                              |
| ------------- | ------------------------------ | ------------------------------------- |
| `you_vs_call` | You (105 Hz) and Call (210 Hz) | the owner against a guest on the call |
| `speaker_a_b` | Speaker A (120 Hz), B (195 Hz) | two guests on the call, a closer pair |

Both are generated in code (`tests/support/fixtures.rs`, the harmonic voices of Spike C), seeded, with mock voices
only. They are not macOS `say` recordings and no file was downloaded. Nothing binary is committed:
`cargo run --features speaker --example measure_speakers -- --stand-in --write <folder>` writes them as 16 kHz mono WAV
with a labels JSON, for listening or for another tool.

Floors pinned by `tests/speaker_measure.rs`, on the stand-in embedder of Spike C (the real weights are not in the
repository and CI does not download them):

| Fixture       | 1 s spans (right of all) | 2 s spans        | 3 s spans        | Floor at 2 s |
| ------------- | ------------------------ | ---------------- | ---------------- | ------------ |
| `you_vs_call` | 48 of 101 = 0.475        | 47 of 47 = 1.0   | 28 of 28 = 1.0   | 0.95         |
| `speaker_a_b` | 55 of 92 = 0.598         | 30 of 41 = 0.732 | 15 of 23 = 0.652 | 0.65         |

Every miss in this table is a wrong voice: `unheard` (a span whose middle no turn covers, because `Session` dropped
it or the call had no turn there) is 0 in every cell. A real run can differ, so the example prints `wrong voice` and
`unheard` apart, and an unheard span stays in the denominator. That tells a model that is wrong from one that is
silent. The 3 second share of `speaker_a_b` sits under its 2 second share because each length cuts a different set of
spans (41 at 2 s, 23 at 3 s, remainders dropped): 8 wrong of 23 against 11 wrong of 41 is a difference of about two
spans, noise and not a regression. A voice is matched to the cluster that gives the best total over all voices (an
exhaustive search, at most 8 voices), so the result does not depend on the order of the voices.

The floors guard the measure and the stand-in. They are not the pass number. The stand-in reaches 90 percent only on the
wide pair, and at 1 second it is wrong on more than a third of the spans on both fixtures. Real model result: not
measured yet.

### Run sheet

The agent step needs no human and no model weights:

```
cargo test --locked --test speaker_measure
cargo run --locked --features speaker --example measure_speakers -- --stand-in
```

The second line ends in `stand-in, not the real model: its floors hold` and exits 0. It never prints PASS or FAIL, so
it says nothing about 9b. If a floor broke it says so and exits 1. CI builds the example with `cargo check --locked
--features whisper --all-targets`, and `tests/speaker_measure.rs` covers its option parsing, verdict and exit codes.

With the real model, `--model` takes the file named in `speaker-model-manifest.json` (`voxceleb_resnet34.onnx`, checked against its hash):

```
cargo run --release --features speaker --example measure_speakers -- --model <voxceleb_resnet34.onnx>
```

It prints the pass number, one line per fixture and span length (spans right, wrong voice, unheard), then `PASS` or
`FAIL`, and exits 0, 1 or 2 (a bad argument, a file it cannot read, or no recording given). Only the 2 second line of a
`--pieces` or `--wav` fixture counts. With the generated fixtures alone it prints `no verdict` and exits 2.

Fixtures from two macOS `say` voices. Make 12 or more pieces of 5 seconds or more, named `NN_<speaker>.wav`, in a
folder of their own. The part after the first underscore is the speaker, and pieces join in name order with 0.6 second
gaps:

```
mkdir pieces
say -v Samantha --file-format=WAVE --data-format=LEI16@16000 -o pieces/01_you.wav "Harborline is on track for Thursday, and the ledger-core migration finished without a single error last night."
say -v Daniel --file-format=WAVE --data-format=LEI16@16000 -o pieces/02_call.wav "Good to hear. Northwind asked whether the notify-relay retries are capped, so I will check the config today."
cargo run --release --features speaker --example measure_speakers -- --model <voxceleb_resnet34.onnx> --pieces pieces
```

Real voices, 3 minutes, one other person speaking short phrases. Record the call or the room as one file, convert it
with `afconvert -f WAVE -d LEI16@16000 -c 1 call.m4a call.wav`, listen through once and write the labels file:

```
{"speakers":["You","Call"],"said":[{"start_ms":1200,"end_ms":6400,"who":0},{"start_ms":7100,"end_ms":11800,"who":1}]}
```

`who` is the index in `speakers`. Run it with `--wav call.wav --labels call.json`. A label outside the audio, an
unknown speaker or a file that is not mono 16 kHz 16 bit is refused. Never commit a real person's recording.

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

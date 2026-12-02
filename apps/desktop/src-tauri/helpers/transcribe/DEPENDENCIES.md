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

| Case                                  | Mean                                       | Worst |
| ------------------------------------- | ------------------------------------------ | ----- |
| 2 voices (pitch 110 and 190 Hz)       | 1.000                                      | 1.000 |
| 3 voices (110, 150 and 190 Hz)        | 0.801                                      | 0.617 |
| 2 close voices (pitch 110 and 120 Hz) | no speakers: the pair is read as one voice | n/a   |
| 1 voice said twice                    | no speakers, as wanted                     | n/a   |

Before unit 9b the three voice mean was 0.833 (worst 0.543) and the close pair gave 0.614 with labels that were wrong
more often than not. The 9b clustering picks the cluster count by silhouette, so a close or a middle voice is merged
more often: the 3 voice mean fell by 0.032 and its worst call rose by 0.074, and the close pair now gets no labels
instead of mixed ones. Per call, three voices went from 0.907, 0.793, 1.000, 0.877, 0.877, 0.543 to 0.617, 0.846,
1.000, 0.877, 0.634, 0.835: two calls lost about 0.25 where the middle voice (150 Hz) was merged into a neighbour,
two calls gained 0.05 and 0.29. The fixtures of unit 9a, the number this unit answers to, rose or held in every cell and the
You vs Call cells never fell. The mean fall is accepted on the stand-in, whose middle voice sits close to both
neighbours, and the real model is not measured. The test floors are pinned to the new numbers with a margin of 0.005
(2 voices: mean and worst 0.999; 3 voices: mean 0.795, worst 0.61), and a test asserts that the close pair is never
split into two voices.

A synthetic voice has no accent, no breath, no room and no overlap, and the stand-in embedder was written for these
voices. So the numbers show that the features, the session, the clustering and the turn rules work together and where
the stand-in breaks (close voices). They say nothing about the accuracy of the real model on real calls, and the
clustering threshold of 0.6 was not tuned on them. The five recorded mixed calls of the original plan are still needed
for that, and the real model must be run on them before `isPublished` is set.

## Speaker measure (unit 9a)

One question: can the speaker model tell two voices apart on spans of 1 to 3 seconds? The answer decides whether the
Room label (unit 9b) stays on.

**Pass number, written before any run: 90 percent of 2 second spans labelled to the right voice**, on the real two voice
run (`--pieces` or `--wav`). The two generated fixtures are not speech: with the real model they are printed as info
and never decide PASS or FAIL. If the real model is under the number, the Room label of 9b stays off and the plan says so. The number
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
repository and CI does not download them). `PINNED` in `tests/support/measure.rs` holds every cell and a test fails if
a cell gets fewer spans right. The column before is the number of unit 9a, before the 9b clustering:

| Fixture       | 1 s spans (right of all) | before | 2 s spans      | before | 3 s spans      | before |
| ------------- | ------------------------ | ------ | -------------- | ------ | -------------- | ------ |
| `you_vs_call` | 101 of 101 = 1.0         | 48     | 47 of 47 = 1.0 | 47     | 28 of 28 = 1.0 | 28     |
| `speaker_a_b` | 91 of 92 = 0.989         | 55     | 41 of 41 = 1.0 | 30     | 23 of 23 = 1.0 | 15     |

The floor at 2 s is now 1.0 on both fixtures (it was 0.95 and 0.65). `you_vs_call` never fell in any cell. What changed
in `cluster.rs`: the first pass still opens a cluster below a cosine of 0.6, but the clusters are then merged one pair
at a time down to two, each step re-assigns the voices to the nearest centre, and the cluster count with the best
silhouette is kept. Two clusters left at 0.6 or more are one voice. Dropping a small cluster into its neighbour was
tried and changed no cell, so it is not in the code. Merging fragments by a fixed centroid similarity (0.2 to 0.3) gave
the same numbers on these two fixtures but turned the 3 voice Spike C call into two voices, so it was not kept.

Every miss in this table is a wrong voice: `unheard` (a span whose middle no turn covers, because `Session` dropped
it or the call had no turn there) is 0 in every cell. A real run can differ, so the example prints `wrong voice` and
`unheard` apart, and an unheard span stays in the denominator. That tells a model that is wrong from one that is
silent. A voice is matched to the cluster that gives the best total over all voices (an exhaustive search, at most 8
voices), so the result does not depend on the order of the voices.

The floors guard the measure and the stand-in. They are not the pass number. The stand-in separates the two voices of
each fixture by a wide margin, which a real model on real calls will not do. Real model result: not measured yet. Unit
9b was built on the stand-in before that run, so the guided run with `--pieces` or `--wav` is still owed. Room and the
microphone owner split are therefore off in the app: the helper is told `can_hear_room` on `load_speaker`, and the app
sends true only when the measured list of `presence/families.rs` is not empty, the same gate the presence pause uses.
The list is empty, so the helper does not clone or embed a single microphone window and every microphone line stays
You. The PR that records a real run at or over the pass number fills the list. If a real run comes back under the
number, the list stays empty and the clustering is kept only if its numbers hold. The added cost of the microphone
embedding on the 20 second window of the decode path is not measured either, and is zero while the gate is closed:
record it from the same real run before the gate opens.

### Room (unit 9b)

`You` means the owner only. The mic channel, after the echo gate, is clustered the same way as the call. `owner.rs`
takes the cluster with the most speech as the owner when it holds 20 seconds and at least 1.5 times the next cluster
(two voices close in size, or a tie, give no owner and no Room), and marks a span of 2 seconds or more
from a cluster with 6 seconds in all as `room`. `tests/speaker_measure.rs` measures it on two generated mic fixtures
(`you_vs_room`: owner 105 Hz and a colleague at 165 Hz, 4 of 18 lines; `you_alone`: the owner only), by time:

| Fixture       | Owner kept as You | Room found | Before 9b                     |
| ------------- | ----------------- | ---------- | ----------------------------- |
| `you_vs_room` | 1.000             | 1.000      | owner 1.000, room found 0.000 |
| `you_alone`   | 1.000             | no room    | no room                       |

The floors are 1.0 for both numbers. Never calling the owner Room is the one that matters, and a mic with a single
voice gets no Room at all. A colleague whose voice is close to the owner's is the weak spot, as the close pair of Spike
C shows: it is read as one voice and stays You. The other limit is a colleague who speaks more than 1.5 times as much
as the owner (a muted or quiet owner): that voice is read as the owner and the owner's lines become Room. A test
names this case, and it is one more reason the gate stays closed until a real run.

### Run sheet

The agent step needs no human and no model weights:

```
cargo test --locked --test speaker_measure
cargo run --locked --features speaker --example measure_speakers -- --stand-in
```

The second line prints the six call cells, then the two mic lines (`you_vs_room mic: owner kept 1.000, room found 1.000`
and `you_alone mic: ...`, generated fixtures only). It ends in `stand-in, not the real model: its floors hold` and exits 0. It never prints PASS or FAIL, so it says nothing about the real model. If a floor broke it says so and exits 1. CI builds the example with `cargo check --locked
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

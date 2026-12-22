# Dependencies of the reply voice helper

> **Read this when** you add, upgrade or audit a crate of the helper in
> `apps/desktop/src-tauri/helpers/speak`, change its messages, or measure it.
> **Not for** the app's own crates, which live in
> [docs/dependencies.md](../../../../../docs/dependencies.md).

The helper is a separate crate with its own `Cargo.toml` and `Cargo.lock`. It
is not part of the app build and no release ships it yet: the app does not
start it. CI checks it on Linux (`speak` job in `.github/workflows/rust.yml`).
The notices are in
[THIRD_PARTY_NOTICES.md](../../../../../THIRD_PARTY_NOTICES.md).

It turns text into speech with the `italian_24l` weights of Kyutai's Pocket
TTS and the voice `giovanni`, on the CPU, offline. It opens no network
connection and reads only the three files a `load` names.

## Direct dependencies

| Crate         | Version                  | Licence           | Why                                                        |
| ------------- | ------------------------ | ----------------- | ---------------------------------------------------------- |
| `candle-core` | 0.9.2 (pinned with `=`)  | MIT OR Apache-2.0 | tensors and their math, pure Rust                          |
| `candle-nn`   | 0.9.2 (pinned with `=`)  | MIT OR Apache-2.0 | layer norm, linear, convolution and softmax over candle    |
| `tokenizers`  | 0.21.4 (pinned with `=`) | Apache-2.0        | reads `tokenizer.json`, with `fancy-regex` and no defaults |
| `rand`        | 0.9                      | MIT OR Apache-2.0 | the seed of each line's noise                              |
| `rand_distr`  | 0.5                      | MIT OR Apache-2.0 | the normal noise the flow step starts from                 |
| `rayon`       | 1                        | MIT OR Apache-2.0 | threads of the half precision product                      |
| `regex`       | 1                        | MIT OR Apache-2.0 | the rules that turn written text into spoken text          |
| `serde`       | 1.0                      | MIT OR Apache-2.0 | frame headers and the weights file header                  |
| `serde_json`  | 1.0                      | MIT OR Apache-2.0 | frame headers and the weights file header                  |
| `libc`        | 0.2 (dev, Unix only)     | MIT OR Apache-2.0 | peak memory in `measure_speak`, never in the helper        |

`rand`, `rand_distr`, `rayon`, `regex`, `serde_json` and `libc` are already in
the tree of candle or tokenizers, so naming them adds no crate. On macOS
candle takes its `accelerate` feature, which links the system Accelerate
framework through `accelerate-src` (Apache-2.0 or MIT). On other systems candle
uses its own Rust math.

The lockfile resolves 124 crates for Apple silicon. Every licence is MIT,
Apache-2.0 or a choice that includes one of them, with these exceptions, all
permissive and none copyleft: `foldhash` is Zlib only, `yoke`, `zerofrom` and
their derive crates are Unicode-3.0 only, and `unicode-ident` adds Unicode-3.0
to its MIT or Apache-2.0 choice. They come through candle. The app's rule
names MIT, Apache 2.0, BSD and ISC, so the owner confirms these three names
before a release ships the helper.

No build script compiles C or C++, and none opens the network. Left out on
purpose: the C regex engine (`onig`), the hub client and its TLS stack, Intel
MKL, YAML, the audio resampler and the WAV writer.

## Where the model code comes from

`src/model` and `src/text/prepare.rs`, `src/text/split.rs` are written for this
helper after two sources. Their notices are in `THIRD_PARTY_NOTICES.md`.

- Kyutai's Python package `pocket-tts` 4.0.1 (MIT): the text preparation, the
  sentence split, the generation loop and its constants.
- The crate `pocket-tts` 0.6.2 (MIT OR Apache-2.0, taken under MIT): how the
  language model, the flow step and the codec decoder are laid out over
  candle.

Only what speaks is here. There is no encoder, no voice cloning, no wasm and
no Python binding. The shape of `italian_24l` is written as constants in
`src/model`.

## Messages

Each frame is a 4 byte little endian length, a JSON header, and for `audio`
the samples as little endian `f32`. `tests/fixtures/wire.json` pins every
header.

| Line       | Direction     | Fields                                                            |
| ---------- | ------------- | ----------------------------------------------------------------- |
| `load`     | app to helper | `id`, `model_path`, `tokenizer_path`, `voice_path`                |
| `loaded`   | helper to app | `id`                                                              |
| `say`      | app to helper | `id`, `language`, `text`                                          |
| `audio`    | helper to app | `id`, `sequence` from 0, `sample_count` (1,920), then the samples |
| `done`     | helper to app | `id`, `pieces`, `duration_ms`, `reason`                           |
| `stop`     | app to helper | `id` of the `say`                                                 |
| `ping`     | app to helper | `id`, answered by `pong` at once, also while a line is spoken     |
| `shutdown` | app to helper | `id`, answered by `pong`, then the helper ends                    |
| `failed`   | helper to app | `id`, `reason`, `message`                                         |

- Sound is mono, 24 kHz. One piece is 80 ms.
- `reason` of `done` is `finished`, `stopped` or `cut_short`. `cut_short` means
  the line reached its length limit with no end of speech, or the model asked
  to end before 1.3 pieces for each token. Sound already sent stays sent.
- A `say` for a new id stops the one that runs. The old one answers
  `done` with `stopped`, then the new one starts. A `stop` for an id that is
  not the latest `say` changes nothing and gets no answer.
- `reason` of `failed` is `bad_model` (a file of `load` is missing or has
  another shape, the message names which), `not_loaded` (a `say` before a
  `load` that worked), `speak` (the model failed on a line) or `bad_request`
  (a frame that does not parse: the helper answers with id 0 and ends).
- A `load` that fails keeps the voice that was loaded.
- Text with nothing to say, such as a code block alone, answers `done` with 0
  pieces.
- The helper ends when its input closes.

## What is said

`src/text/spoken.rs` turns the written text into the spoken one before the
split. Every rule has a test on the text alone.

- Three spellings, the ones that were tested by ear: `checkout`,
  `pull request` and `payments-api`, as whole words.
- A name with a dash or a slash is read as words. A file path is read as its
  file name. A link is read as its site. `#12` is read as "numero 12".
- Markdown marks are removed. A heading or a list item becomes a sentence. A
  code block is left out.

The words depend on the `language` of the `say`, read from its first part
(`it-IT` is `it`). Italian says "punto" and "numero" and uses the three
spellings. English says "dot" and "number" and has no spelling. Any other
language gets a space for the dot and the bare number.

## Features and build

There is no feature flag. `cargo build --release` gives the helper. The
release profile strips the binary and aborts on panic, as the speech engine
helper does.

| Target               | State                                                           |
| -------------------- | --------------------------------------------------------------- |
| macOS, Apple silicon | built, tested and measured                                      |
| macOS, x86_64        | not built: the target is not installed on the build machine     |
| Linux                | CI builds and tests it (`speak` job), with candle's own math    |
| Windows              | not built. The crate has no platform code and no native library |

Speed outside Apple silicon is not measured. Measure it before a release
ships the helper there.

## Measured on the build machine

One Apple silicon laptop, release build, 4 threads, the ten lines of the voice test.
`examples/measure_speak.rs` reproduces it:

```
cargo run --release --example measure_speak -- <model.safetensors> <tokenizer.json> <giovanni.safetensors> <lines.json>
```

| What                                            | Value          |
| ----------------------------------------------- | -------------- |
| First sound after a `say`, slowest of ten lines | 0.10 to 0.12 s |
| Speed against speech, 2 threads                 | 3.6x           |
| Speed against speech, 4 threads                 | 4.0 to 4.2x    |
| Load, files in the system cache                 | 0.1 s          |
| Memory after load                               | 750 MB         |
| Memory after ten lines, and the peak            | 870 MB         |
| A `stop` until `done`                           | 10 ms          |
| Program size, stripped, Apple silicon           | 3.9 MB         |

The weights hold 336 million numbers in half precision. The 96 large matrices
of the language model stay in half precision in memory and are widened to
`f32` inside the product, so the helper holds about half of what a full
`f32` copy needs (1.39 GB before). A half precision number widens to the same
`f32` the full copy held, so the sound does not change.

With the noise off and the text as written, the helper gives the same number
of samples as the Python package on all ten lines, and a correlation of 0.981
to 1.000 with its sound:

```
cargo run --release --example measure_speak -- <model> <tokenizer> <voice> <lines.json> temperature=0 as_written=1 reference=<folder of the Python WAV files>
```

It prints PASS or FAIL. The weights are not in the repository and CI does not
download them, so CI runs the protocol, the stop, the text rules, the split,
the floor and the limit on a fake model.

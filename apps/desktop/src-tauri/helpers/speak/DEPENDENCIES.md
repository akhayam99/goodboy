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

It turns text into speech with Kyutai's Pocket TTS, on the CPU, offline, in
Italian, English, Spanish, French or German. It opens no network connection and
reads only the three files a `load` names.

## Direct dependencies

| Crate         | Version                  | Licence           | Why                                                        |
| ------------- | ------------------------ | ----------------- | ---------------------------------------------------------- |
| `candle-core` | 0.11.1 (pinned with `=`) | MIT OR Apache-2.0 | tensors and their math, pure Rust                          |
| `candle-nn`   | 0.11.1 (pinned with `=`) | MIT OR Apache-2.0 | layer norm, linear, convolution and softmax over candle    |
| `tokenizers`  | 0.23.1 (pinned with `=`) | Apache-2.0        | reads `tokenizer.json`, with `fancy-regex` and no defaults |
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

candle also brings `zip`, for the PyTorch and NumPy files it can read. The
helper never calls that part: `src/model/weights.rs` reads the safetensors
files itself. The app checks the SHA-256 of all three files after the download,
and again before a `load` when a file changed. The locked `zip` stays at 9.0.5 or later, the first version with no
known advisory. `tokenizers` stays on the minor candle uses, so the tree holds
one copy.

The lockfile resolves 139 crates for Apple silicon. Every licence is MIT,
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
no Python binding. The shape of the weights is written as constants in
`src/model`, except the number of layers: the helper counts them in the weights
header and refuses anything but 6 (the English weights) or 24 (the other four).
The voice file must hold the same count, or the `load` fails with `bad_model`.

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
  file name. A link is read as its site.
- `src/text/numbers` writes every number as words, because the voices read
  digits as noise in four of the five languages. One module per language
  (`english.rs`, `italian.rs`, `spanish.rs`, `french.rs`, `german.rs`) holds the
  number words, the gender rules and the names of units, months and letters.
  `worded` is the one way in.
- It understands whole numbers up to the millions, decimals, times, durations,
  percentages, money, dates, ordinals, versions, `#12`, issue keys, ranges,
  negative numbers, sizes and model names. A date that can be two days, such as
  `3/5` in English, is read as it is written.
- A commit hash is said as "commit", or left out after that word. A long id is
  left out.
- A number it does not understand is said digit by digit. No digit reaches the
  voice: a test checks ten thousand generated texts per language, and another
  one checks that the time grows with the length.
- No crate is used for this: none that covers the five languages with gender
  passes the rules in [docs/dependencies.md](../../../../../docs/dependencies.md),
  and the grammar needed is small.
- Markdown marks are removed. A heading or a list item becomes a sentence. A
  code block is left out.

The text rules depend on the `language` of the `say`, read from its first part
(`it-IT` is `it`), and follow the config of that language in the Python
package: English keeps quotes and brackets and only turns curly apostrophes
straight. Italian drops quotes and brackets and turns an en dash into a comma.
Spanish also drops the inverted exclamation and question marks. French
turns a colon into a comma and a semicolon into a comma. German turns a
semicolon and an em dash into commas. Any other language reads like English.

The spoken words depend on the language too: each one has its own words for a
dot, a number and a version, and says `api` letter by letter. Only Italian uses the
three spellings.

## Features and build

There is no feature flag. `cargo build --release` gives the helper. The
release profile strips the binary and aborts on panic, as the speech engine
helper does.

| Target               | State                                                           |
| -------------------- | --------------------------------------------------------------- |
| macOS, Apple silicon | built, tested and measured                                      |
| macOS, x86_64        | not built, by choice: the app answers `unsupported` on Intel    |
| Linux                | CI builds and tests it (`speak` job), with candle's own math    |
| Windows              | not built. The crate has no platform code and no native library |

Speed outside Apple silicon is not measured. Measure it before a release
ships the helper there.

## The app side

`apps/desktop/src-tauri/src/speak` owns the voice files, the helper process
and the sound output. No screen calls it yet.

- The release: `release.yml` builds the helper for `aarch64-apple-darwin`
  only, checks that the file holds one arm64 slice, and signs it in the same
  step as the speech engine helper. `tauri.conf.json` copies
  `helpers/speak/dist/goodboy-speak` to `Contents/MacOS` of the universal app.
  The x86_64 half of the app carries no helper code: on an Intel Mac
  `support_of` answers `unsupported`, and the app neither looks for the helper
  nor starts it. A local `tauri build` needs the file built first. In a debug
  build `GOODBOY_SPEAK_HELPER` names the helper to use.
- The voices: `voices-manifest.json` lists one voice per language, with three
  files pinned by size and SHA-256 and served from the `models-voice-v1`
  release, each under its own release name (`model-<language>.safetensors`,
  `voice-<language>.safetensors`, `tokenizer-<language>.json`) and one shared
  `LICENSE-pocket-tts.txt`. On disk the names stay `model.safetensors`, the
  voice name and `tokenizer.json` inside the folder of the language. The voices of Italian (`giovanni`), English (`alba`), Spanish (`lola`)
  and German (`juergen`) have `isPublished` `true`. French (`estelle`) has
  `false`, so the app offers no download for it and its replies stay written.
  A published voice needs its files and the licence text on that release. `local_model/manager.rs` downloads, resumes, checks and removes them,
  the same code the speech model uses. Files land in
  `models/reply-voice-<language>`.
- The commands: `voice_reply_status`, `voice_reply_speak`, `voice_reply_stop`,
  `voice_reply_model_download`, `voice_reply_model_cancel` and
  `voice_reply_model_remove`. A window speaks and stops only its own line.
- The states: `voice-reply-state` goes to the window that asked, with
  `loading`, `speaking`, `finished`, `stopped` or `failed`. `speaking` is sent
  when the first sample reaches the device, and `finished` when the last one
  was played, device delay included. A new line stops the one that runs, and a
  closed window stops its line.
- The reasons of `failed`: `no_voice`, `voice_not_downloaded`,
  `voice_damaged`, `helper_missing`, `helper_stopped`, `speak_failed`,
  `no_output_device` and `output_failed`.
- The process: `core.rs` is a state machine fed by messages and a clock. It
  starts the helper on the first line, ends it after 5 minutes with no line,
  and starts it again once when it dies or gives no answer for 60 seconds
  before the line made a sound. A second death, or one after the first sound,
  fails the line with `helper_stopped`.
- The stop: `Remote::stop` empties the player first and tells the helper
  second. Sound of a stopped line that arrives later is dropped by its id.
- The sound: `player.rs` holds at most 2 seconds and makes the reader wait
  past that. `output/system.rs` opens the default output with `cpal` and
  resamples 24 kHz mono to the rate and channels of the device. When the
  device goes away the stream is opened again on the new default, and with no
  device the line fails with `no_output_device`.
- The real check: the ignored test
  `the_real_helper_speaks_to_a_file_at_the_pace_of_a_device` in
  `speak/tests.rs` runs the real helper and weights and writes the sound to a
  file. It reads `GOODBOY_SPEAK_HELPER`, `GOODBOY_SPEAK_MODEL`,
  `GOODBOY_SPEAK_TOKENIZER`, `GOODBOY_SPEAK_VOICE` and `GOODBOY_SPEAK_OUT`.
  On the build machine the first sound came 0.50 s after the first line, load
  included, and a stop took effect in under 1 ms.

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
| Program size, stripped, Apple silicon           | 4.1 MB         |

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

An upgrade of candle is checked the same way against the version before it, with
28 lines in each of the five languages. From 0.9.2 to 0.11.1 every line kept its
number of samples, and with the noise off the correlation was 0.997 or more. With
the noise on and a fixed seed, one French line of 140 drifted in its last second
(0.79).

It prints PASS or FAIL. The weights are not in the repository and CI does not
download them, so CI runs the protocol, the stop, the text rules, the split,
the floor and the limit on a fake model.

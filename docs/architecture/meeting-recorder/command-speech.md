# Speech of a short command

> **Read this when** a phrase said to Fido is heard wrong, in the wrong
> language, or as words nobody said, or you measure a change to that. **Not
> for** the lines of a call, see [speech-engine.md](speech-engine.md), or the
> microphone and the talk key, see
> [microphone.md](../voice-commands/microphone.md).

Every held phrase and every phrase of the open microphone goes through
`transcribe_command`, never as a meeting window, so a running meeting keeps its
language and its pipeline. The code is
`apps/desktop/src-tauri/helpers/transcribe/src/command.rs` and the files beside
it.

## The request

- **Command mode.** The `command` request and the `command_text` answer carry
  the language, `sample_count`, `vocabulary`, `words`, `is_partial`, the
  `offered` languages and the `settled` one.
  `apps/desktop/src-tauri/helpers/transcribe/src/command.rs` never uses
  `LanguageLock` or the meeting `Guard`. It drops silence and pure noise before
  decoding. `without_sounds` drops what the model writes for a sound, like
  `*click*` or `[music]`. A mark that never closes, or one around more than
  `SOUND_NAME_WORDS` words, keeps its words. `spoken_of` drops a stock phrase on
  quiet audio, or when the detector could not place the phrase.
- **The queue.** `WhisperEngine::transcribe_command` waits in `engine/turn.rs`.
  A command runs before waiting windows and never cuts a decode in progress. A
  newer command drops a partial still waiting.
- **The prompt.** `prompt_for` writes the initial prompt of one decode. It is
  the first `PROMPT_WORDS` of `words` for the language of that decode that have
  `PROMPT_WORD_LETTERS` or more, then the names in `vocabulary`, up to
  `PROMPT_TOKEN_CAP`. A name that does not fit is skipped. The app builds
  `words` with `commandWordsOf` in `apps/desktop/src/features/commands`: for
  each offered language, the words only its catalog phrases use, and everyday
  ones. `apps/desktop/src/features/commands/commandWordsOf.test.ts` holds
  `command_words.json` equal to it.

`endpoint.rs` in the app keeps its own copy of the frame size and thresholds of
`vad.rs`, because the helper is a separate crate. Change both.

## Words nobody said

- **Invented words.** `is_invented` in `evidence.rs` drops a decode by measure,
  with no list. `whisper.rs` gives each segment the mean log probability of its
  text tokens. `voiced_ms` in `vad.rs` counts the voiced frames. Under
  `LITTLE_VOICE_MS` of them, a decode below `LOW_LOG_PROBABILITY` is dropped. A
  decode below `HOPELESS_LOG_PROBABILITY` is dropped whatever the voice. The
  shipped model answers zero for `no_speech` on every clip, so no rule reads it.
  A short command the model is sure of stays:
  `a_real_short_command_survives_the_noise_measure` proves it.
- **Too many letters.** `is_invented` also drops a decode below
  `DOUBTED_LOG_PROBABILITY` with more letters than the voice had time to say. A
  letter takes `FASTEST_LETTER_MS`. This is how key clicks heard as a sentence
  go.
- **The window.** `spoken_range` in `vad.rs` leaves a silent start and end out,
  with a margin of half a second. `padded` never passes the 30 seconds of one
  window, because past it the model invented a "Grazie." at the end.
- **Subtitle credits.** `without_credits` cuts a subtitle credit such as the
  QTSS one, also after real words. A said "grazie" stays.
- **Said twice or written twice.** A final text of more than about five seconds
  that repeats itself is read again by `decode_in` over the whole window
  (`MAX_FRAMES`). A sentence written twice goes and one really said twice stays.
  When it still repeats, it is read once more without the names.
- **A wider read.** The encoder window follows the phrase, which is fast and
  clips words ("apri" as "Atri"). A final text is doubtful when it is less
  likely than `CLEAR_LOG_PROBABILITY` and has a word outside the command words
  and the names. `look_again` decodes a doubtful text once more at
  `WIDE_FRAMES`, about 0.4 seconds. A second text that is much less likely than
  the first is dropped. Live words never wait for it.

## Which language

- **The prior of the workspace.** With `auto` the helper keeps a `Prior`
  (`prior.rs`). The app sends the `settled` language, the one of the last
  phrases of the workspace, and gets the current one back. `seed` fills an empty
  `Prior`, or replaces it when the app sends another language than before, as
  after a change of workspace. `command_guesses` in `whisper.rs` runs
  `lang_detect` on the phrase before any decode, and `ranked_offered` ranks the
  `offered` languages, or all five when none is given. A held language that is
  no longer offered is ignored.
- **The choice.** A top language at `SURE_DETECTION` or more of the whole
  detector gets one decode. When it is not the held language, that holds only
  for a phrase of `BRIEF_MS` or more whose text is not in the words of another
  language (`lean_of`). In every other case the phrase is first decoded in the
  top language with no prompt, and an empty text ends it: noise gives nothing
  there. Then `rivals_of` names two languages, each is decoded with its own
  prompt, and `strongest` in `evidence.rs` picks.
- **The evidence.** A decode scores its mean log probability, plus the
  detector's word for its language, plus `lean_of`, plus a little for the held
  language (`HELD_WEIGHT`). `lean_of` is the share of its words that are words
  of that language, less the share that are words of another one. So a text in
  Italian words never wins as English. The detector weighs less on a phrase
  under `SHORT_PHRASE_MS` of voice, and less again when most of its mass went to
  languages that are not offered. A tie goes to the detected language.
- **When it moves.** A doubtful first phrase leaves the `Prior` empty. It moves
  after `LEAVE_STREAK` confident phrases in a row, the same count to leave a
  language and to come back. A phrase is confident when the detector was sure,
  or when the winner is the top language at `MIN_CONFIDENCE` or more. A doubtful
  phrase in the held language does not reset the count. A language seeded from
  before a restart moves on the first confident phrase. So does one held through
  `COMMAND_REST` without a command (`Pipeline::run_command_at`). A partial in
  `auto` decodes in the prior and returns nothing while there is none.
- **Near languages.** The helper adds the weight of a language nobody offered to
  the strongest offered one of its family (`closest_offered`). Without it,
  Italian heard as Portuguese was written in English.

## Measure it

`measure_command.rs` in `helpers/transcribe/examples/` reads phrases that
`render.sh` made and prints the word error rate, the names recalled, the
language picked and the time of each phrase. Audio files are never committed.

- **Speed.** The same file sizes `audio_ctx` and `max_tokens` from the phrase
  and decodes greedy with `no_context`. `WhisperDecoder::load` runs one decode
  of silence (`warm`), so the first phrase is not slow.
- **Switching languages.** `--set=cmd_switch` reads
  `tests/speech/cmd_switch.txt`. It holds 40 short Italian phrases and 20
  English ones that change language back and forth. It ends with 15 clips of
  only noise, made in the example. `--noise=` adds a light floor under each
  phrase and `--offered=it,en` sends the offered languages. `--only=it` keeps
  the phrases of one language. `--words=` names the file of command words,
  `tests/speech/command_words.json` when left out. The last lines print the
  language right, the word error rate, the noise clips that gave text and the
  milliseconds per phrase, then the odd and the even lines apart.
- **English words in Italian.** `--set=cmd_loan` reads
  `tests/speech/cmd_loan.txt`, 24 Italian phrases with English words, 18 plain
  ones and 8 short ones. `--names=tests/speech/names_loan.json` sends the names
  the app would send, and `--settled=it` the language of the last phrases. Each
  group prints how many of its English words were heard.
- **Messages for an agent.** `--set=cmd_own` reads `tests/speech/cmd_own.txt`,
  13 Italian and 6 English phrases said to the Lead or to an agent.

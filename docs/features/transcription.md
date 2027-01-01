# Transcription

Turn a call into text on your own Mac, with a speech model that downloads once.

Transcription runs on macOS.

### The speech model

Goodboy downloads the speech model once, in the background, the first time it starts after the install. You click nothing and nothing asks you. The model lives in your Goodboy folder and not in the app, so updates stay small.

A second model, about 27 MB, comes down the same way. It tells the voices on a call apart. Without it the call stays **Call**.

A quiet line shows the progress on the meeting page and in Settings, under **Meetings**. It says the percent and the size. Settings adds **Cancel download**, which deletes what was fetched so far. Goodboy tries again the next time it starts.

The **Meetings** part of Settings always shows the speech model. When it is ready, the row says so with the model name and its size on disk. After a cancelled download it offers **Start download**, which runs the same download as **Retry download**.

A download that stops picks up where it left off. After three tries the line says what went wrong and offers **Retry download**. When the disk is too full, the line says so before anything is fetched.

Goodboy checks the model against a fixed checksum after the download and again when the file changes. A damaged file is deleted. The line then says **Speech engine stopped**, and **Retry download** fetches the model again.

### The speech engine

The engine runs on this Mac, in a separate process, so a crash in it never ends a recording. If it stops, Goodboy starts it again and decodes the window of speech it was on. If it stops twice in a row, that window is skipped and the recording goes on.

The same engine hears short spoken commands. A command keeps words a call would drop, such as "stop" or "yes". It goes ahead of the windows waiting in line and never cuts one short. Its language comes from your choice or from the phrase. Auto picks among Italian, English and any other language you chose once and spoke.

On Auto, Goodboy never starts in English. It keeps the language you spoke last, also after a restart, and changes it only after two clear phrases in another one. When it is not sure, it reads the phrase in the two likeliest languages and keeps the text with more command words of its own language. A phrase in Italian with English words, such as "mergia la pull request", stays Italian.

Goodboy loads the model when you open the Fido pane, or press the talk key. Opening the app loads nothing. A command the model starts to repeat is read again without your names, and the clean reading wins.

The call is never sent anywhere to be turned into text. The only network calls are the two model downloads.

### What it writes

Your microphone and the call are decoded apart, in windows of up to 30 seconds. Each window ends in a pause, so a sentence is not cut in two. Inside a window the speech is cut at the pauses, with a little overlap. A channel with no voice makes no lines, even after ten silent minutes. A steady noise such as a fan makes no lines either. Goodboy drops a line the model repeats.

The transcript reads in the order the lines were said, even though each channel is written as it finishes. On a tie, **You** comes before **Call**. A call you paused and resumed keeps its parts in the order they were recorded.

When the call comes out of your speakers and your microphone hears it, the echo isn't written a second time. A line of yours that repeats the call at the same moment isn't written twice. Your own words stay, and a short reply such as "okay" or "sounds good" is never dropped.

On Auto, Goodboy picks the language from the last 30 seconds of speech, for your microphone and for the call apart. It keeps the language until the next meeting and changes it only when the speech clearly moves to another one. A short reply such as "okay" never decides it, and silence, music and noise never do. If a meeting is always in one language, pick it with **Calls are in**, in Settings under **Meetings**. The choice stays after a restart. Goodboy saves the language with the transcript.

### Who said what

When a meeting ends, Goodboy can tell the voices on the call apart and label them Speaker A, Speaker B and so on. The match runs once the call is over, so the labels show a moment after you stop. **You** means your own voice and nothing else. If the match fails or the call is too short, the lines stay **Call**. A call you paused and resumed stays **Call**.

A voice on your microphone that is clearly not yours, such as a colleague next to you, can be **Room**. This is off for now. Goodboy turns it on only once the voice model is measured on real calls. Until then every microphone line stays **You**.

When it is on, Goodboy needs about 20 seconds of your voice. Your voice must also run at least one and a half times as long as the next voice on the microphone. Otherwise every microphone line stays **You**. A colleague who talks far more than you can be taken for you.

A line under 2 seconds is never **Room**, and a voice that speaks for under 6 seconds in all stays **You**. You can't pick a name for **Room**.

Every Speaker label is marked automatic on the meeting page. A note above the transcript says the match can be wrong, and the copied Markdown carries it too. The note shows when a call line was labelled. Goodboy compares voices in memory during one run and throws them away, so nothing about a voice is stored.

Goodboy splits a line that holds two voices where the speaker changes. Each part takes its words in proportion to its time.

Click a label and choose **Name this speaker**. The picker lists the people invited to the event, with **Someone else** to type a name. **Undo** puts the earlier label back. A name belongs to one meeting only.

### When it ends

A transcript ends by itself, so a call that ran late doesn't keep writing. Stop on the chip works at any time, and Goodboy keeps the text.

Four clocks run, and the first to run out wins. Before it ends, the chip becomes a card that counts down and says why, with **Keep going** and **Stop transcript**. When you paused it yourself, the card shows **Resume transcript** instead of **Keep going**.

- **The event ends.** Ten minutes after the end the transcript stops, and the card counts the last minute. While people still talk, or a call app known to Goodboy still holds the call, it doesn't stop there. A transcript you start after that point stops after 20 minutes with nothing written.
- **The next call starts.** The card says the next call started and the transcript stops 30 seconds later, so the next call gets its own transcript. A call with no event watches for the next calendar call from the moment it started. A call you declined is never the next call.
- **Nothing is written for 20 minutes.** The card says it, and the transcript stops two minutes later. Music with words can keep it going, so the event end, plus an hour, stays the limit.

- **A call with no event** stops four hours after it started, with two minutes of warning.
- **You leave the call.** Today this ends nothing, as the next section tells.

A window reload drops an event deadline that has already passed, so a reload never stops a call at once.

**Keep going** cancels the cut that is coming. The same cut can come back ten minutes later, with its own warning.

### When you leave the call

Today leaving a call doesn't pause or stop the transcript, in any app. Use pause or stop on the chip. The time limits above still end a call.

Goodboy follows a leave only for an app it measures, and no app is measured yet. For such an app it pauses the transcript 15 seconds after you leave. The chip says **You left the call** and **Stops in 2:00**. The cross on that card gives the paused pill back, with resume and stop. If you come back inside the two minutes, it resumes by itself. If you don't, it stops and saves the text, as **Stop transcript** does. **Keep going** resumes now and ignores the leave for ten minutes.

After the two minutes a call that starts is a new call. It gets its own offer, and the old text never grows with it.

A transcript you paused yourself is never resumed by a rejoin. If another call app starts after you left, the paused transcript stops at once. Some apps only pause: the card says **You left the call** and **Paused.** and waits for **Keep going** or **Stop transcript**. After the two minutes it still captures nothing, and the next call you start is offered as a new one.

After your Mac wakes from sleep with the app gone, a live transcript is paused first and gets the two minutes, with **Keep going** on screen. Goodboy ends a paused one at once only when two reads five seconds apart both say you are gone. A transcript you paused yourself, and an app that only pauses, are never ended this way.

Turning call detection off, or a model state that flickers, never counts as leaving the call.

A second part of the same meeting, started after a stop, continues the times of the first part, so the lines never overlap. Time spent paused counts too: after a rejoin, the lines carry the minutes you were away.

### Where it works

Transcription works on a Mac with Apple silicon. Every other system doesn't offer it, and the line says why.

A call needs no calendar event. When Goodboy hears a call in an app or a browser it knows, the call chip says so and offers **Transcribe call**. The first transcript ever shows the message for the others first, and starts when you press **Start transcribing**. After that, **Transcribe call** starts at once. Hearing a call captures nothing: Goodboy reads which apps use sound, never the sound.

## Under the hood

- The manifest: `apps/desktop/src-tauri/src/transcribe/model-manifest.json` holds the file name, the address, the SHA-256, the size and the licence file. The file is mirrored on the `models-whisper-v1` release and `isPublished` is `true`. A manifest with `isPublished` set to `false` reads `unpublished` and asks no network.
- The manifest check: `manifest.rs` refuses a published manifest without a 64 digit checksum, a size, plain file names and a `github.com` address.
- The download: `src-tauri/src/local_model/manager.rs` holds `ModelManager`, and `transcribe/model.rs` turns the manifest into its plan. `begin` does nothing while a worker runs, so a second window joins the same download. It reuses `meeting_recorder/download.rs` for the resume, the size check and the SHA-256 check.
- The request: `local_model/http.rs` follows redirects only over https to `github.com` and `githubusercontent.com`. It asks for the stable release address again on every resume, so an expired signed address never matters.
- The disk: the space needed is the model size minus the part already held, plus 256 MB. `storage::disk_free_blocking` reads it.
- The status: `ModelSnapshot` has a `revision` that only goes up, a state, a failure kind and the bytes. The states are `not-offered`, `unpublished`, `idle`, `verifying`, `downloading`, `ready` and `failed`. The kinds are `low-disk`, `network`, `checksum`, `corrupt` and `disk`.
- The wire: the status goes out as the `transcribe-model` event and comes back from `transcribe_model_status`. `transcribe_model_retry` and `transcribe_model_cancel` change it. The webview keeps the highest revision in `useModelStatus`, a shared hook in `apps/desktop/src/shared/hooks/` that the Fido pane reads too. Its status type, parser, commands and events live in `apps/desktop/src/shared/speechModel/`.
- The line: `ModelStatusLine` in `apps/desktop/src/features/transcribe/` is drawn by `MeetingPage`. `modelStatusLineOf` writes the sentence from the failure kind.
- The Settings row: `ModelSettingsRow` in `apps/desktop/src/features/transcribe/` reads `useModelStatus` and takes its copy from `modelSettingsRowOf`. The Meetings band in Settings draws it. That function reuses `modelStatusLineOf` for downloading, failed and cancelled, and writes the ready row. The row is empty outside the desktop app. The cancelled action calls the same `retry` as the meeting page.
- The end: `callEndOf` in `apps/desktop/src/features/calendar/chip/` owns every number of When it ends, kept in `callEndLimits.ts`. It takes the event end, the next call start, the time of the last line, `leftAt`, `leaveEndAt` and `keepGoingUntil` from the recorder snapshot.
- The left warning: it starts at `leftAt` and the stop is `leaveEndAt`, so the webview writes no second grace. It answers the earliest `{ reason, warnAt, stopAt }`, with the reasons `over`, `long`, `no-line`, `next-call` and `left`. A calendar deadline at or before the moment the hook began watching the meeting is dropped. The `left` deadline is not, so a reload keeps the grace. The no line rule (20 minutes, then two) is on: `CALL_END_LIMITS.isNoLineEndOn` is `true` since Keep going is a button.
- The ending card: `isEndingOf` is true from `warnAt`, and `chipDecisionOf` makes it a decision keyed by `stopAt`, so the window and the automatic end read one `CallEnd`. `transcribeViewOf` drops the clock while the text is written, so Stop ends the countdown.
- The floor: a line written in the two minutes before the floor (`stillTalkingMs`) drops it, and the cap, 60 minutes after the end, applies. A floor already passed when the watch began stays dropped.
- Keep going: `keepGoingUntil` moves every calendar deadline whose warning starts before it to start there, with the same warning. `keep-going` is a `ChipAction`, run by Rust in `Recorder::keep_going` through `calendar_chip_act`, so no command was added.
- The leave: `trackedFamilyOf` picks the measured app of the call, `leaveOf` answers `left-call`, `back-in-call`, `end` or `none`, and `useCallEnd` sends the first two through `calendar_chip_act`.
- The leave guards: `leaveOf` answers `none` while the presence watcher is off (`isWatching`) and rejoins only before `rejoinUntil`.
- Another app: it counts as started after the leave from the own `goneAtMs` or, when the service forgot the family, from `leftAt`.
- The wake: `isWakeEndOf` is the two reads after a wake and ends only a `left` pause of an app that can end. Only the main window holds the leave and the wake.
- The late stop: before any automatic stop, `isAutoStopDueOf` reads the recorder again and drops the stop when Keep going already landed in Rust. `useCallEnd` moves the line clock when the fresh `segmentCount` grew. It then recomputes the deadline with `callEndOfClock` from the fresh snapshot, so a line that landed during the read cancels the stop. `transcribingFaceOf` words the chip.
- Declined: `callsOf` sets `isDeclined` when the guest who is you declined, and `nextCallStartOf` skips it.
- The hold: `isCallHeldOf` says a presence family the measured table allows still holds the call, and the event deadline then moves to the cap, 60 minutes after the end. The table is empty, so it is always false.
- The line clock: `useCallEnd` reads `segmentCount` from the recorder snapshot, which counts the store. `lineClockOf` restarts the clock on a new line, on Resume transcript and after a gap of five minutes between two checks.
- The stop: `useCallEnd` runs one 15 second check for as long as a meeting records, reads the latest deadline from a ref, stops through `meeting_recorder_stop` and writes no line. The check never restarts when a line lands. The line clock is cleared when the transcript ends, so a restart on the same meeting begins a new watch. A window reload restarts the clock, so a deadline already passed is dropped and the end never comes earlier. The event deadlines come from the meeting row. `endingLineOf` words the chip line from the reason.
- The ad hoc call: `readMeetingFacts` says `isAdHoc` through `isAdHocMeetingOf`: the row has no calendar source and its event id starts with `AD_HOC_UID_PREFIX`. A reload keeps the rule, and a meeting whose calendar was disconnected keeps the calendar rules. `useCallEnd` then takes the next calendar call from the start of the transcript, not from its four hour end.
- The helper: `apps/desktop/src-tauri/helpers/transcribe/` is a separate crate with its own `Cargo.lock`. `whisper.rs` binds whisper.cpp through `whisper-rs` behind the `whisper` feature, so a plain `cargo test` needs no CMake.
- The frames: a frame is a 4 byte header length, a JSON header and little endian f32 samples. `protocol.rs` and `src-tauri/src/transcribe/wire.rs` both parse `tests/fixtures/wire.json`, and the app reads and writes a frame in `proc/helper_frames.rs`.
- The process: `proc/engine_helper.rs` starts the helper with a spawn tag, records it in the process ledger, drains its stderr and ends it on drop. `link.rs` kills it after 300 seconds without an answer.
- Command mode: the `command` request and the `command_text` answer carry the language, `sample_count`, `vocabulary`, `words`, `is_partial`, the `offered` languages and the `settled` one. `apps/desktop/src-tauri/helpers/transcribe/src/command.rs` never uses `LanguageLock` or the meeting `Guard`. It drops silence and pure noise before decoding. `without_sounds` drops what the model writes for a sound, like `*click*` or `[music]`. A mark that never closes, or one around more than `SOUND_NAME_WORDS` words, keeps its words. `spoken_of` drops a stock phrase on quiet audio, or when the detector could not place the phrase.
- Subtitle credits: `without_credits` cuts a subtitle credit such as the QTSS one, also after real words. A said "grazie" stays.
- Invented words: `is_invented` in `evidence.rs` drops a decode by measure, with no list. `whisper.rs` gives each segment the mean log probability of its text tokens. `voiced_ms` in `vad.rs` counts the voiced frames. Under `LITTLE_VOICE_MS` of them, a decode below `LOW_LOG_PROBABILITY` is dropped. A decode below `HOPELESS_LOG_PROBABILITY` is dropped whatever the voice. The shipped model answers zero for `no_speech` on every clip, so no rule reads it. A short command the model is sure of stays: `a_real_short_command_survives_the_noise_measure` proves it.
- Too many letters: `is_invented` also drops a decode below `DOUBTED_LOG_PROBABILITY` with more letters than the voice had time to say. A letter takes `FASTEST_LETTER_MS`. This is how key clicks heard as a sentence go.
- Command window: `spoken_range` in `vad.rs` leaves a silent start and end out, with a margin of half a second. `padded` never passes the 30 seconds of one window, because past it the model invented a "Grazie." at the end.
- Said twice or written twice: a final text of more than about five seconds that repeats itself is read again by `decode_in` over the whole window (`MAX_FRAMES`). A sentence written twice goes and one really said twice stays. When it still repeats, it is read once more without the names.
- Command speed: the same file sizes `audio_ctx` and `max_tokens` from the phrase and decodes greedy with `no_context`. `WhisperDecoder::load` runs one decode of silence (`warm`), so the first phrase is not slow. `apps/desktop/src-tauri/helpers/transcribe/examples/measure_command.rs` renders no audio itself. It reads the 40 phrases of `tests/speech/cmd_mix.txt` that `render.sh` made, and prints the word error rate, the name recall, the language picked and the milliseconds per phrase. Audio files are never committed.
- The switching set: `--set=cmd_switch` reads `tests/speech/cmd_switch.txt`. It holds 40 short Italian phrases and 20 English ones that change language back and forth. It ends with 15 clips of only noise, made in the example. `--noise=` adds a light floor under each phrase and `--offered=it,en` sends the offered languages. `--only=it` keeps the phrases of one language. `--words=` names the file of command words, `tests/speech/command_words.json` when left out. The last lines print the language right, the word error rate, the noise clips that gave text and the milliseconds per phrase, then the odd and the even lines apart.
- The English word set: `--set=cmd_loan` reads `tests/speech/cmd_loan.txt`, 24 Italian phrases with English words, 18 plain ones and 8 short ones. `--names=tests/speech/names_loan.json` sends the names the app would send, and `--settled=it` the language of the last phrases. Each group prints how many of its English words were heard.
- Messages for an agent: `--set=cmd_own` reads `tests/speech/cmd_own.txt`, 13 Italian and 6 English phrases said to the Lead or to an agent.
- Command language: with `auto` the helper keeps a `Prior` (`prior.rs`). The app sends the `settled` language, the one of the last phrases of the workspace, and gets the current one back. `seed` fills an empty `Prior`, or replaces it when the app sends another language than before, as after a change of workspace. `command_guesses` in `whisper.rs` runs `lang_detect` on the phrase before any decode, and `ranked_offered` ranks the `offered` languages, or all five when none is given. A held language that is no longer offered is ignored.
- The prompt: `prompt_for` writes the initial prompt of one decode. It is the first `PROMPT_WORDS` of `words` for the language of that decode that have `PROMPT_WORD_LETTERS` or more, then the names in `vocabulary`, up to `PROMPT_TOKEN_CAP`. A name that does not fit is skipped. The app builds `words` with `commandWordsOf` in `apps/desktop/src/features/commands`: for each offered language, the words only its catalog phrases use, and everyday ones. `apps/desktop/src/features/commands/commandWordsOf.test.ts` holds `command_words.json` equal to it.
- The choice: a top language at `SURE_DETECTION` or more of the whole detector gets one decode. When it is not the held language, that holds only for a phrase of `BRIEF_MS` or more whose text is not in the words of another language (`lean_of`). In every other case the phrase is first decoded in the top language with no prompt, and an empty text ends it: noise gives nothing there. Then `rivals_of` names two languages, each is decoded with its own prompt, and `strongest` in `evidence.rs` picks.
- The wider read: the encoder window follows the phrase, which is fast and clips words ("apri" as "Atri"). A final text is doubtful when it is less likely than `CLEAR_LOG_PROBABILITY` and has a word outside the command words and the names. `look_again` decodes a doubtful text once more at `WIDE_FRAMES`, about 0.4 seconds. A second text that is much less likely than the first is dropped. Live words never wait for it.
- The evidence: a decode scores its mean log probability, plus the detector's word for its language, plus `lean_of`, plus a little for the held language (`HELD_WEIGHT`). `lean_of` is the share of its words that are words of that language, less the share that are words of another one. So a text in Italian words never wins as English. The detector weighs less on a phrase under `SHORT_PHRASE_MS` of voice, and less again when most of its mass went to languages that are not offered. A tie goes to the detected language.
- The prior: a doubtful first phrase leaves the `Prior` empty. It moves after `LEAVE_STREAK` confident phrases in a row, the same count to leave a language and to come back. A phrase is confident when the detector was sure, or when the winner is the top language at `MIN_CONFIDENCE` or more. A doubtful phrase in the held language does not reset the count. A language seeded from before a restart moves on the first confident phrase. So does one held through `COMMAND_REST` without a command (`Pipeline::run_command_at`). A partial in `auto` decodes in the prior and returns nothing while there is none.
- Command queue: `WhisperEngine::transcribe_command` waits in `engine/turn.rs`. A command runs before waiting windows and never cuts a decode in progress. A newer command drops a partial still waiting.
- Voice listening: `src-tauri/src/voice/session/listen.rs` cuts the mic stream into phrases with `voice/endpoint.rs`. Each finished phrase goes through `transcribe_command` like a held one, in order. A phrase still being said gets a partial every `PARTIAL_EVERY_MS` from the step loop, after the waiting finals. `endpoint.rs` keeps its own copy of the frame size and thresholds of `helpers/transcribe/src/vad.rs`, because the helper is a separate crate. The helper still drops silence, pure noise and stock phrases.
- Voice capture: `src-tauri/src/voice/whisper.rs` sends every held phrase through `transcribe_command`, never as a meeting window, so a running meeting keeps its language and pipeline. While the key is held, `Captures::partial` sends a partial every 700 ms in the chosen language, or as `auto` so the helper uses its prior. `voice_engine_warm` calls `WhisperEngine::warm` on a press, when listening starts and when the Fido pane opens, never at launch. `verify` writes a `.verified` file next to the model with the checksum, size and modified time, and skips the hash while they match.
- The engine: `engine.rs` is the `TranscriptionEngine`. It checks the model hash before each load and loads the helper once. On a lost helper it starts a new one and sends the same window again, once.
- The cuts: `vad.rs` finds speech by frame level against a floor measured on the window. It merges gaps under 600 ms, drops spans under 200 ms and pads 400 ms on each side. A span whose loud frames are under 2.5 times its quiet ones (`STEADY_RATIO`) is steady noise and is dropped. A span past 28 seconds is split at its quietest frame.
- The window end: `quiet_cut` in `windower.rs` ends a full window at the quietest 200 ms of its last 8 seconds, and the next window starts there.
- The speech check: `apps/desktop/src-tauri/helpers/transcribe/tests/speech/render.sh` renders the mock lines with the Mac voices. `apps/desktop/src-tauri/helpers/transcribe/examples/measure_speech.rs` runs them through the real model. It fails over 15 percent of wrong words, or on a line from silence or a fan. See `DEPENDENCIES.md`.
- The guard: `guard.rs` drops noise markers, short lines the model doubts, and a repeat on the same channel. It also drops a whole line that is a stock whisper phrase, in any case. `STOCK_PHRASES` and `STOCK_PREFIXES` list them, such as thank you, music or subtitles by. A sentence that only starts with "sottotitoli" stays. The same phrase inside a longer line stays.
- The echo gate: `echo.rs` drops a microphone span when the call is active for 60 percent of it. It also needs one of two things. Either the microphone is under 80 percent of the call level, or its level tracks the call level at a lag of 0 to 300 ms.
- The echo tracking: it means a Pearson correlation of 0.85 or more over the frames where the microphone is above 0.01. It needs at least 25 frames, and both envelopes must swing 15 percent around their mean. The second rule catches speaker bleed above 80 percent. Your voice over the call does not follow the call envelope and stays. The numbers are constants to tune on a signed build with speakers.
- The echo text pass: `meeting_recorder/transcript/echo_text.rs` runs inside `TranscriptStore::append`, in the same transaction. It reads the held lines of the capture within 5 seconds of the batch. A mic line under 4 words is never dropped here, because only the acoustic gate may judge a short line. From 4 words, a mic line equal to a call line within 5 seconds is dropped. Otherwise it needs at least 3 content words, with a short list of English and Italian function words ignored. A call line, or a run of call lines less than 1 second apart, within 3 seconds must then contain 75 percent of them in the same order. A call line is never dropped.
- The echo order: a call window that lands after the mic window deletes the held mic echo by its row. A held mic line is judged again only against the call lines of the new batch, so an unrelated later window cannot delete it. The other rows keep their ids and their `seq`, and the next `seq` is read before the delete, so a deleted `seq` is never given to another line. At 75 percent, one wrong word in four still counts as an echo.
- The order: `seq` is only the insert order. `SqliteTranscript::segments` and `readMeetingTranscript` in `packages/db/src/queries/meetingText.ts` both read by capture start, capture id, start, end, channel (`mic` first) and `seq`, and `Segment::time_key` and `MemoryTranscript` follow the same key. Views never sort; a line is addressed by its segment id.
- The language: `transcribe_set_language` takes `auto` or a two letter code. The app setting is `transcribe.language`.
- The language setting: `TranscriptionLanguageRow` sets the engine first and saves second. `useApplyTranscribeLanguage` in `ChipRecorderFeed` hands the saved value to the engine at launch.
- The language lock: with `auto`, `pipeline.rs` keeps 30 seconds (`CONTEXT_SAMPLES`) of heard speech per channel. `Decoder::detect` runs once per window on it plus the window's spans. `LanguageLock` in `language_lock.rs` decides, one per channel. Until it locks, a window decodes in the language detected for it.
- The lock rule: a window counts only when the guard kept a line under the no speech limit and the channel holds 6 seconds of heard speech (`LOCK_SPEECH_MS`). One counted window at 0.8 or more locks, and so do two in a row that agree at 0.5 or more. Two counted windows in a row at 0.8 or more in another language move the lock. Forcing English on Italian speech makes the model translate and invent, so one short English reply must never lock a meeting: `a_short_english_reply_first_does_not_lock_an_italian_meeting_on_english` proves it.
- The new meeting: a window that starts at or before the last one of its channel begins a new meeting, and `pipeline.rs` forgets the language.
- The saved language: the helper reports the locked or chosen language, `WhisperEngine::take_language` hands it over once, and the recorder writes it to `meeting_captures.language` when the capture stops.
- The bundle: `tauri.conf.json` copies `helpers/transcribe/dist/goodboy-transcribe` to `Contents/MacOS`. `release.yml` builds it per slice, joins the slices with `lipo` and its `sign` job signs it before `tauri bundle` runs.
- A local build: `tauri build` needs the helper built first. In a debug build `GOODBOY_TRANSCRIBE_HELPER` names the helper to use.
- The voices: `helpers/transcribe/src/diarize/session.rs` keeps one `Voice` per span of call audio for one run and zeroes it on drop. `cluster.rs` first joins voices at a cosine similarity of 0.6, with 8 clusters at most. It then merges the two closest clusters one by one. Each merge re-assigns the voices to the nearest centre, in 4 rounds. It keeps the cluster count with the best silhouette. Two clusters that end at 0.6 or more are one voice. It needs 4 voices and 60 seconds of call, and folds a turn under 1.5 seconds into its neighbour. The `Embedder` trait is the seam for the embedding model.
- The voice model: `src-tauri/src/transcribe/speaker-model-manifest.json` pins WeSpeaker `voxceleb_resnet34.onnx` (26,534,127 bytes, SHA-256 from the Hugging Face file listing). A second `ModelManager` downloads it into `models/transcribe-speaker`, begins at launch next to the speech model, and only logs a failure. No window shows it. The file is mirrored on the `models-speaker-v1` release with its licence, and `isPublished` is `true`. Until the voice model is ready, every call line stays `Call`.
- The embedder: `diarize/fbank.rs` computes 80 bin Kaldi style log mel features (25 ms Hamming frames every 10 ms, pre-emphasis 0.97, 20 Hz floor, then mean removal). `diarize/embed.rs` runs 200 frame chunks, up to 3 per utterance, through `tract-onnx` (pure Rust, behind the `speaker` feature that `whisper` turns on). The unit tests run a real ONNX graph; the real model is not in CI.
- The listener: `diarize/listener.rs` embeds each call (system) utterance and each microphone utterance that the echo gate kept, in memory, as `server.rs` decodes it. Requests `load_speaker` and `turns` are in `protocol.rs` and `wire.rs`. `turns` clusters, answers and forgets. It answers the call `turns` and a `room` list. The microphone is heard only when `load_speaker` carries `can_hear_room`. The app sets it from `ROOM_MEASURED` in `transcribe/engine.rs`, which is false until a real voice run passes. With the gate closed no microphone window is cloned or embedded. A call that fails or restarts its clock keeps a `room` list that was computed.
- The room: `diarize/owner.rs` takes the cluster with the most microphone speech as your voice. It must hold 20 seconds and at least 1.5 times the next cluster. A tie or a near tie gives no owner and no `room`. A span of 2 seconds or more in another cluster with 6 seconds in all goes to `room`, and touching spans join.
- The room write: `speaker_store.rs` `apply` writes the call letters and the `mic` segments in one transaction. A segment is `room` when more than half of it lies in a `room` span. A failure leaves the old labels, and `transcribe-speakers` is not emitted. `match_speakers` also applies `room` when the capture has no call line.
- A resume: a clock that restarts inside one call makes the helper answer no call turns, so a shifted timeline never labels a line. A `room` list the helper already computed is kept.
- The hook: `TranscriptionEngine::call_ended` is called by `Recorder::stop`. `speakers.rs` wraps the engine, runs `match_speakers` on a thread after the stop and emits `transcribe-speakers` when lines were labelled; `useMeetingPageRefresh` reads the open meeting again on it. The meeting key is passed as the capture id. `match_speakers` also refuses turns that start more than 5 seconds before the first call line.
- `helpers/transcribe/tests/synthetic_voices.rs` clusters generated voices with a stand-in embedder. It proves the plumbing and the clustering rules, not accuracy on real speech. Measures are in `helpers/transcribe/DEPENDENCIES.md`.
- The alignment: `src-tauri/src/transcribe/diarize.rs` cuts a call line at every speaker turn edge and fills gaps from the last known speaker. It folds runs under 1.5 seconds. It then labels the line by majority, or splits it when the line has 4 words or more.
- The writer: `speaker_store.rs` is the only writer of `speaker_key` on segments, a letter on `call` segments and `room` on `mic` segments. It checks the capture is `stopped` inside the transaction, so a run that ends after the meeting was deleted writes nothing. A split rewrites the capture with unique ids and a gapless `seq`.
- The names: `nameMeetingSpeaker` in the meetings slice writes `meeting_speakers` after checking the meeting still exists. The picker is `components/transcript/SpeakerName.tsx` and `SpeakerPicker.tsx`; the invite list comes from `speakerInviteesOf` and is empty when the event is not loaded.
- The measures and the licences: `helpers/transcribe/DEPENDENCIES.md`.

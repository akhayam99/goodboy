# The microphone, the talk key and listening

> **Read this when** you change the talk key, a hold, the listening mode, what
> closes the microphone, or how heard words reach the app. **Not for** words
> written into a field, see [dictation.md](dictation.md), or how sound becomes
> text, see [command-speech.md](../meeting-recorder/command-speech.md).

`VoiceControlBridge` mounts `useVoiceControl` once. Rust
(`src-tauri/src/voice/`) owns the microphone. Nothing opens it or loads the
speech model at launch: `warmSpeechEngine` runs on a press, when listening
starts and when the Fido pane opens. Each window hears only its own events
(`listenVoiceEvents`). When macOS blocks the microphone, window focus asks again
(`recheckMicPermission`).

## Tap or hold

One gesture has two meanings, and `tapOrHoldOf` tells them by time.

- **A press** arms the microphone at once (`voice_capture_start` with
  `isQuiet`), so the first word is not lost. Rust keeps the sound and tells the
  window nothing. A reply that is read aloud stops at the press. A quiet start
  never asks for the microphone permission.
- **At `TAP_MAX_MS`** the card shows and `voice_capture_keep` makes the capture
  a hold. When the quiet start failed, the hold starts the capture again, and
  that one says why.
- **An earlier release** is a tap: it turns listening on, or off when it was on.
  Another key or a blur cancels the capture. A release that comes from a window
  blur is never a tap.
- **At `HOLD_WARN_MS`** the card warns, and at `HOLD_MAX_MS` the page ends the
  hold.
- **A hold nobody ends**: `watch_hold` in Rust drops a capture older than
  `MAX_HOLD_MS` with no call from the page, since the window may have died. A
  page that wakes up gets a failed final, so its card does not stay on Working.
  Listening has no such limit.
- **A second hold** before the words of the last one: a final that lands while
  the new hold is down is dropped, and the card says so. Two dictations in a row
  both keep their words.

## The fn key

WebKit sends no key event for fn alone. `platform/key_monitor.rs` adds a local
`NSEvent` monitor that hears only Goodboy's own windows, so it needs no macOS
permission.

`platform/fn_hold.rs` decides, and it is pure. Fn alone is `Down`. Another
modifier or key while it is held is `Broken`, and so is a hold that is too old,
such as a stuck fn after sleep. A focus loss ends the hold. `FocusGained` reads
the keys again, so an fn already held on the way back starts nothing until it
comes up.

`voice/fn_key.rs` sends `voice-fn-hold` to the window in front, and
`useVoiceTalkKey` feeds the same gesture from fn and from the web key.
`pressHold` leaves a key made only of control to a focused terminal.

## Listening

`voice_listen_start`, `_pause`, `_resume` and `_stop` keep the microphone open
for one window. `voiceListening` holds the listen id, and an event of any other
id is dropped. A start whose token is no longer current stops the listen it
opened.

- **A phrase** ends after `PHRASE_END_SILENCE_MS` of silence
  (`voice/endpoint.rs`), or at 30 seconds on the quietest frame. 400 ms before
  it are kept. Short bursts and a steady fan are dropped.
- **Order**: a waiting final is decoded before the next partial. A partial still
  decoding when its phrase ends is dropped. A final with no words after a shown
  partial means the phrase was nothing, so the bubble goes.
- **The quiet minute**: `LISTEN_QUIET_MS` without a phrase that gave words ends
  listening. Noise does not restart it. It never ends while a phrase is said or
  decoded, unless `LISTEN_WORDLESS_MS` of sound gave no word yet.
- **While Fido works** the minute stands still. `useListeningWait` sends
  `voice_listen_wait` while a phrase is in work, a final waits or a confirm
  waits, for at most `LISTEN_WAIT_CAP_MS`. A choice is not a wait: it gets one
  fresh minute.
- **Other ends**: a lost device, a blocked microphone, another window or a
  meeting recording. `voice-listen-state` says which. A meeting that is being
  recorded refuses a start, and a hold still works.
- **Another app in front** pauses it. `watchWindowInFront` follows the app
  window, so a click in the built-in browser changes nothing. `syncMicPause` is
  the one place that pauses the microphone, for another app and for the voice
  that reads aloud.
- **A stop** drops the phrase being said, the ones not decoded and the answer of
  one being decoded. Finals already in `voiceSpoken` stay and run.

### A hold while it listens

A hold in the same window pauses listening and gives the microphone back after.
`Phrase::until` cuts what listening heard since the press, so the two never both
send one sound. The phrase it cut is kept until the hold is
`LISTEN_HOLD_SETTLE_MS` old, so a tap drops it. A hold in another window ends a
paused listening with `moved`, and is refused while that one really listens.

A pause made during a hold stays after it. A pause that lands while the
microphone is opening leaves it closed.

### After a reload

`useVoiceControl` calls `voice_window_release` when it mounts, unless the store
already holds a listening or a hold. `startListening` and the talk key wait for
it, so it never cancels a start made right after.

## From words to a phrase

- **Partials**: `Commits` (`voice/commit.rs`) commits a word once two partials
  in a row agree on it, and a committed word never moves before the final.
  `pendingWords` is the rest, drawn fainter by `HeardText`. Its live region
  reads only the committed words.
- **Finals**: `hearTranscript` sends the text through `snapNamesOf` and then to
  `submitUtterance` with `source: 'voice'`. The box sends `source: 'typed'`.
- **The queue**: `pumpSpoken` sends the finals of the open microphone in order,
  with `isOpenMic`. `spokenStepOf` picks one of three: run, wait, or join the
  phrase in work. One whose workspace is no longer in front is dropped with a
  line. `stopVoiceWork`, the Stop of the box, empties the queue.
- **The name**: `withoutCallOf` drops Fido at the start of a sentence, also
  after a hey and in the spellings the engine writes that are no other word. It
  runs before everything else. The old name goes only with a comma or a hey, so
  "Goodboy pull request 318" stays whole. The prompt has a second
  `ASSISTANT_NAME`, because core can't read the app, and a test holds the two
  equal.

## Names the engine knows

`vocabularyOf` gives the speech helper the names: projects, Fido,
`DEVELOPER_WORDS`, some learned words, session titles, open task titles, agent
roles and branches, up to `MAX_VOCABULARY_NAMES`. A long title gives its words
instead (`titleWordsOf`). `commandWordsOf` adds the command words of each
offered language. A capture that starts before they are loaded starts without
them.

`snapNamesOf` then joins up to five adjacent words and snaps them to a name
within a small edit distance. A name under five letters never snaps by sound.
`isSafeSwap` leaves an everyday phrase alone, so a name never respells a normal
word.

While a plan waits, `waitingWordOf` maps a lone short word such as `c` or
`annul` to yes or cancel, and `waitingYesOf` reads a yes with filler around it.
A step whose risk is `confirm` keeps its own word.

## The language of a phrase

`setVoiceLanguage` keeps the old choice when the save fails. `noteVoiceLanguage`
saves what a final taught: the last language and the ones spoken.
`offeredLanguagesOf` adds those to Italian and English, and `languageHintsOf`
sends the language of most of the last six phrases as settled. How the helper
then picks is in
[command-speech.md](../meeting-recorder/command-speech.md#which-language).

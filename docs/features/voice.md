# Voice control

Say or type what you want done, check the steps, confirm and undo.

### The Voice page

Voice sits after Calendar in the left column, in the Go menu and in Search or run. The head shows the mic state in a word, with a dot: Ready, Listening, Working, Microphone blocked or Speech model downloading. Beside it, the speech language reads **Auto · Italian** once Goodboy has heard you. Its menu sets Auto, English, Italian, Spanish, French or German.

- With nothing said yet, the page shows example phrases by area. Click one to put it in the box.
- **See every command** lists what the voice can run, with the count in its name.
- **Earlier** keeps one row per phrase, newest first, with what happened and one action: **Undo**, **Retry** or none. An undone phrase says **Undone**.

### Hold to talk

Hold **⌥ Space** anywhere in the app. Goodboy opens the Voice page and listens while you hold. Let go to send. On the page you can also hold the round mic button, with the mouse or with Space or Enter when it has focus.

- Your words show as you speak. The last two words stay grey until Goodboy is sure of them.
- You can type instead. Enter sends the line, Esc clears it.
- When macOS blocks the microphone, the page says so and **Open System Settings** opens the Microphone pane. Typing still works.
- While the speech model downloads, the mic waits and typing works.
- The sound never leaves your Mac and is never saved.

### Confirm and undo

**What I understood** lists the steps, each with a word for its state: Waiting, Running, Done, Needs you, Failed or Skipped.

- When a name fits more than one thing, Goodboy asks which one and numbers the choices. Press **1**, **2** or **3**, or say the number.
- A step that merges, sends, deletes or spends waits for you. The card has one button that says what it does, and **Cancel**. Enter confirms and Esc cancels.
- A failed step says why in plain words, and **Retry** runs only that step again. The steps after it are skipped.
- **Undo** on a finished phrase undoes its steps in reverse order. It still works after a restart, as long as what it changed is still there.
- You can also say it: yes, cancel, the second one, try again or undo that.
- When what the card showed changes before your yes, the step stops and says so.

## Under the hood

This part is for contributors and agents who change the feature.

- Page: `VoiceStudio` and `VoicePage` in `apps/desktop/src/features/voice/components/`, a `column` page named `voice` in `packages/ui/src/frameGeometry.ts`. The place is `voice` in `DESTINATIONS`, the Go menu row is `menu.voice`, and `CHORD_PLACE_ORDER` leaves it without a ⌃ chord.
- One controller: `VoiceControlBridge` in `ShellBridges` mounts `useVoiceControl` once. It loads the history and registers the `voice.talk` hold through `useVoiceTalkKey`. A press opens the page and calls `voiceListen`. It listens to `voice-transcript` and `voice-mic-state` on its own window (`listenVoiceEvents`) and hands each transcript to `hearTranscript`. Faults map through `voiceFaultOf`. The mic button shares the same hold through `voiceTalkPort`.
- Words in: partials land in `voiceHearPartial` with the last two words apart. A final goes to `submitUtterance` with `source: 'voice'`; the box sends `source: 'typed'`. The vocabulary sent to the speech helper comes from `vocabularyOf`.
- Steps: `PlanView`, `PlanStepItem`, `ClarifyBlock` (listbox, keys 1 to n) and `ConfirmCard` (focus on the verb, `actionIntentOf` for its intent). Mic words come from `micLookOf`, step words from `stepLookOf`, the count from `commandCountOf`, the row action from `historyActionOf`.
- History: the `voice_history` table, read and written only by `@goodboy/db/voice-history`, one row per phrase with its steps and their inverse calls. No audio is stored. See [voice commands](../architecture/voice-commands.md).
- Tests: `VoicePage.sqlite.test.tsx`, `hearTranscript.sqlite.test.ts`, `voiceHistory.sqlite.test.ts`, and the `voice-*` scenes in `MockScene/scenes/surfaces/voice/`.

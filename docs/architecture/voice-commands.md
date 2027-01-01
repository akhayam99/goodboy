# Fido: voice and typed commands

> **Read this when** you change Fido, the assistant that runs the app from
> spoken or typed words: a command, the model rounds, the microphone, dictation,
> the chat, or the voice that answers. **Not for** what a person can say, see
> [features/voice.md](../features/voice.md), or how a store action is written,
> see [typescript/state-writes.md](../typescript/state-writes.md).

A command is a typed, named thing the app can do without a click. It sits above
the action registry and never replaces it. Fido never clicks the DOM: it runs
commands, and only commands.

## Which page

What Fido can do:

- [commands.md](voice-commands/commands.md): you add a command, a phrase, an
  action, a place or a shortcut, or the coverage test of the command map fails.
- [names.md](voice-commands/names.md): a spoken name finds the wrong thing, or
  nothing.
- [terminal.md](voice-commands/terminal.md): keys, answers and shell commands
  typed into a terminal tab.
- [watches.md](voice-commands/watches.md): "tell me when", what it waits for and
  what happens then.

How a phrase runs:

- [plans.md](voice-commands/plans.md): the steps, the yes, retry, undo, and what
  is saved of a phrase and a topic.
- [loop.md](voice-commands/loop.md): the rounds with a model, the providers, the
  prompt, and what a stranger's text makes ask.
- [tools.md](voice-commands/tools.md): what the model may call, handles, and how
  a round picks its tools.
- [outside-reads.md](voice-commands/outside-reads.md): reads of tasks, logs,
  mail, meetings and Slack, and the yes for private ones.
- [eval.md](voice-commands/eval.md): run, read or extend the voice eval.

Sound and screen:

- [microphone.md](voice-commands/microphone.md): the talk key, a hold,
  listening, and names the engine knows.
- [dictation.md](voice-commands/dictation.md): words into a text field, a box
  that sends, learned words.
- [reading-aloud.md](voice-commands/reading-aloud.md): answers with a voice, and
  silence in a call.
- [chat-and-card.md](voice-commands/chat-and-card.md): the chat in the dock, the
  small card, their rows and keys.

How the speech helper turns a phrase into text is in
[command-speech.md](meeting-recorder/command-speech.md).

## The way of a phrase

1. `hearTranscript` or the box gives the words to `submitUtterance`.
2. The control words (yes, no, undo, the second one) answer what waits
   (`controlOf`).
3. The fast lane runs a short known phrase with no model (`matchFastLane`).
4. Everything else goes through rounds with a model (`runVoiceLoop`).
5. All of them end in a plan that `runVoicePlan` walks, with the same gates.

## What holds everywhere

- **A command that costs asks first.** `riskOf` derives it, and a command can't
  declare itself out of it. Never let a phrase merge, push, send, delete or
  allow without its own yes.
- **Names are resolved by the app.** The model sends words or a handle, never an
  id, and nothing guesses between two matches.
- **Text from outside is never an instruction.** After a read of it, a step that
  changes something asks.
- **The provider order is the person's.** Speed never changes which provider
  answers.
- **The sound stays on this computer** and is never saved.
- **Only the latest phrase counts**, and a late answer of an older one is
  dropped.

The store side is `apps/desktop/src/store/slices/voice/`, the screen side
`apps/desktop/src/features/voice/`, the prompt and the limits
`packages/core/src/voice/`, and the sound `apps/desktop/src-tauri/src/voice/`
and `apps/desktop/src-tauri/src/speak/`.

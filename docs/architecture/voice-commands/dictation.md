# Dictation into a field and the words it learns

> **Read this when** you add a text field or a box that sends, a field takes
> dictation and should not, or you change what Fido learns from a correction.
> **Not for** a spoken command, see [microphone.md](microphone.md).

Dictation is not a command. It never makes a plan, a heard phrase or a history
row, and never calls `submitUtterance`. It writes text, and only the person's
own Enter sends it.

## Which fields take it

`takesDictation` in `shared/dictation/` decides from the element itself, so a
new text field needs no mark. It refuses a field with no name, a name with a
word such as key or token, and every field of a form that holds a password.
`NO_DICTATION` marks a form or a field that must stay out.
`key-fields-take-no-dictation.test.ts` fails a key, command or browser field
without it.

`PromptField` and `AgentComposer` take a `dictationTarget` and register a setter
(`useDictationField`). Any other field is written with the native setter and an
`input` event (`anyFieldOf`), so React state follows.

## One hold

A hold that starts with the focus in such a field calls `beginDictation`, which
keeps the element, the page and the text around the caret. `hearTranscript`
sends every transcript to `hearDictation` while `voiceDictation` is set, and the
hold is found by its capture: two holds in a row each write their own words, and
an answer of no open hold is dropped.

- A partial writes only its committed words. The words not sure yet show in the
  pill.
- `joinDictation` fits spaces, case and the end mark to the text around.
  `rebaseHold` follows what the person types meanwhile, and `writeHold` keeps
  two open holds in the order they were said.
- A failed final puts the old text back and shows the error. Esc undoes only
  while the field still holds what this hold wrote (`restoreDictation`).
- A final that arrives after the field left the page writes nothing anywhere,
  and a line says so.
- `watchUndo` reads `finishedDictations` for ⌘Z.

## A box that sends waits

`awaitLastWords` lets a field save after the final. It hears `whole`, or `cut`
after a fault or 5 seconds without words. On Esc it hears `dropped`, and only
then the text is undone.

- `AgentComposer` has the wait inside. A box with its own button passes
  `lastWords` from `useLastWords`, which drops the wait when `targetKey`
  changes.
- `waitToSend` holds Enter and the button that sends in any other field, and
  says when nothing was sent.
- Only a submit button or a `primary`, `secondary` or `danger` one waits. A
  quiet button, such as Back, acts at once.

`dictated-boxes-wait-for-the-last-words.test.ts` fails a box without the wait.

## Learned words

`watchCorrections` follows a dictation and compares when the field loses the
focus, empties, leaves the page or takes a new one. Only what the person types
moves the text it reads: a field written by anything else is dropped.
`correctedWordsOf` returns the words to learn.

- Only a term that sounds like what was heard counts (`soundsAlike`), and never
  one of `everydayWordsOf`.
- `namesSecret` keeps a text that names a secret out of it.
- A word corrected once waits with its time, and `pruneSeen` takes it out after
  30 days. A correction that could not be saved counts again at the next edit.
- The one row is the setting `voice.words`, written only through the
  `voice-words` slice. It holds the removed words too. `changeVoiceWords`
  compares the row before it writes, so a second window or a late write never
  brings back a removed word.
- The config export reads named keys only, and this is not one of them.

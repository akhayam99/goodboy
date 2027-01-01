# The rounds with a model

> **Read this when** you change how a phrase reaches a provider, what the prompt
> of a round holds, when a provider is given up, or what ends the loop. **Not
> for** the tools, see [tools.md](tools.md), or how the steps then run, see
> [plans.md](plans.md).

A phrase the fast lane cannot place runs a loop of rounds in
`store/slices/voice/runVoiceLoop.ts`. One phrase gets at most 4 rounds and 8
tool calls (`VOICE_LOOP_LIMITS`). A round is one model call through the
`voice_coordinator` task through `runHelperTask`. A round that fails moves to
the next provider the workspace order has On or Backup, and the answering model
lands in `voiceAnsweredBy`.

Only the latest phrase counts (`createLatestOnly`, keys `voice-loop` and
`voice-plan`).

## How a round reaches the model

`voiceModelComplete` asks a `VoicePhrase` (`warm/createVoicePhrase.ts`) first
and falls back to `runAuxOneShot`. The provider is always the one the user's
order picks for `voice_coordinator`; speed never changes it. One function,
`voiceModelOf`, resolves that model for the loop, the spare, the folds and the
model picker, and `voiceWorkspaceIdOf`, in a file of its own, gives the look
tools the same workspace: the open session's workspace, else the phrase's, else
the current one. A phrase said on the Board, Home or the Fido chat follows the
order of its workspace, never a default provider.

Each provider carries a `warmTransport` in `providerFlags` and `isWarmable`
reads it:

- `streamJson` (`voice_warm/stream_json.rs`): Claude.
- `acp` (`voice_warm/acp.rs`): Copilot, OpenCode, OpenRouter and Moonshot.
- None, so each round is one shot: Cursor, because no live run has shown that
  its tools stay off; Codex, because its app-server can start a read-only
  command before a stop reaches it; Gemini, because its ACP is not verified;
  `custom` and `acp`, because the start carries no endpoint or agent command.

- **A limit on every call.** `withCallLimit` gives one call 25 seconds
  (`VOICE_CALL_LIMIT_MS`), the warm try included. The slowest good answer
  measured on any provider took 24, and 99 of 100 took under 10. At the limit it
  sends the same two cancels as Stop, drops a late answer and counts as a
  timeout, so `runHelperTask` moves to the next provider. A chain starts no new
  call after 45 seconds, which leaves a second provider its full 25.
  `voiceSilentProviders` then keeps the silent one off the front for 3 minutes.
- **One warm process per phrase.** Rust (`voice_warm.rs`) owns the child and a
  `WarmAdapter` per transport: `open` (handshake), `ask` (one message, one reply
  with first byte and total). The commands are `voice_warm_start`,
  `voice_warm_ask`, `voice_warm_close` and `voice_warm_cancel` (by `runId`,
  which Stop sends next to `summarize_cancel`). An adapter that cannot open
  fails the start and the round runs one-shot.
- **Stream JSON** starts `claude` with
  `--input-format stream-json --output-format stream-json --verbose` and the
  lean flags of `warm_voice_args`: `--strict-mcp-config`,
  `--no-session-persistence`, `--disable-slash-commands`, `--tools ""`. One user
  line, then the `result` line. The one-shot side jobs carry the same lean
  flags.
- **ACP** starts the agent (`opencode acp`, `copilot --acp`) in a scratch
  directory, runs `initialize` and `session/new`, and keeps the one session for
  the phrase. ACP has no system prompt field, so the persona rides the first
  `session/prompt` only. After `session/new` the adapter sets, from its config
  options (or the older mode and model lists), the read-only mode, the model the
  user's order picked and the effort when the agent exposes one. A model the
  agent does not offer fails the start. Every `session/request_permission` is
  answered with a reject option. A sign-in error at `session/new` fails the
  start; the adapter never calls `authenticate`.
- **A model that reads your words has no tool of its own.** A round can carry
  text somebody else wrote, so a CLI must not read a file or open an address for
  it. Tools are off at launch, warm or one-shot: `--tools ""` for Claude, an
  empty `--available-tools=` for Copilot, and for the opencode family and Cursor
  the rules of `tools_off_env`
  ([cli-flags.md](../../providers/cli-flags.md#a-side-job-without-tools)). As a
  second guard the ACP adapter stops the process on any `tool_call` or
  `tool_call_update`, whatever its kind, and the round runs one-shot.
- **Round 1 sends the whole prompt, later rounds the delta.** `buildVoiceTurn`
  returns `followUp` when given `sentResults`: the round line and the results
  the model has not seen. The process keeps the earlier rounds. The retry after
  an invalid answer appends its reason to the follow up.
- **A spare hides the start.** `createWarmPool` keeps at most one spare process,
  keyed by provider, model, effort and system prompt (`voiceSystemPromptOf`
  needs no do tool, so it is known before a phrase). The loop and
  `ensureVoiceSpare` take the closed looks from the same function, or the spare
  would not fit. `ensureVoiceSpare` loads the prompt on demand
  (`sparePromptOf`), and only the newest ask starts a spare: `closeVoiceSpare`
  cancels one still loading. A spare starts only on intent: `useVoiceSpare` when
  the Fido pane opens, `useVoiceControl` on the hold, and a phrase that ends
  closes its process and asks for the next spare. App start spawns nothing. A
  model change replaces the spare on the next start. The spare closes after 10
  idle minutes and when voice unmounts. A phrase never sees the context of an
  earlier one.
- **A dead or silent process falls back.** No `result` inside
  `WARM_ROUND_BUDGET_MS`, an exit or a failed start closes the process, logs a
  warning and runs that round and the rest of the phrase one-shot with the whole
  prompt. A provider error in a `result` line is not a fallback: it is the error
  of the round, like the one-shot exit code.

### When a provider fails

A failed round moves along the providers the workspace order has On or Backup,
also when the person picked the model. The quiet line is a `standIn` item of the
turn, written once per provider and time (`isNewStandIn`) and never read aloud.
`voiceWorkingBy` holds the model of the attempt that runs and `voiceAnsweredBy`
the one that answered.

### Time the warm adapters

The command below, run from `apps/desktop/src-tauri` (optional
`VOICE_WARM_LIVE_MODEL_<PROVIDER>` and `VOICE_WARM_LIVE_ROUNDS`, default 3)
times the real adapters against the one-shot path
(`voice_warm/live_probe_tests.rs`).

```
VOICE_WARM_LIVE=1 VOICE_WARM_LIVE_PROVIDERS=anthropic,opencode cargo test --lib voice_warm::live_probe -- --ignored --nocapture
```

## What a round sends and reads

`buildVoiceTurn` writes the round prompt. Its size does not grow with the
thread: the topic summary, the last 6 turns, the focus refs, the screen, the
open watches, the open confirm and the results of this phrase only. A turn is
one line from `turnLineOf`: its day and hour, what was said, the one line
conclusion of each read, the result of each step, the answer shown (400
characters at most) and a question asked back with its options and its pick.
Every part is cut by `VOICE_MEMORY_LIMITS`, and `turnLineOf.test.ts` checks that
60 turns give the same prompt size as 12. The whole block stays inside
`untrustedBlock`, and a `Now:` line follows it.

`parseVoiceTurn` reads the answer, `{ "calls": [...], "final": true }`. A round
holds look calls and do calls, or one `ask`, or one `say`. It refuses an id, an
unknown tool, a look call that names an object in words and a ninth call. A look
tool takes handles only. The old `{ "steps": [...] }` shape still parses as
final do calls. One invalid answer gets one retry with the reason.

`replyLanguageOf` picks the `Language:` line: the language of the phrase at five
words or more, else the most common one of the last six phrases.

With the microphone open the model may answer `notForMe`. `submitUtterance`
keeps that verdict only when `isOpenMic` is true. For a held or a typed phrase
`askVoiceTurn` refuses it and asks the model again.

## What happens in a round

- **Looks** of a round all read one snapshot of the store. A look that fails
  becomes a result line, never the end of the phrase. A look with the same
  meaning as an earlier one is not read again: `newLooksOf` points back to that
  result, until a do step ran in between.
- **Outside text makes later steps ask.** A read of untrusted text sets
  `isTainted` on the loop, and `gateStep` then asks before every do step of the
  phrase that changes something, through `PlanRun.isTainted`. A step that only
  opens a place of the app runs at once.

  `browser.open` asks when `isLeaving` says the address is not on this computer,
  because an address can carry words out. It also asks, in a clean conversation
  too, for an address the person did not say (`isSaid`): a known site by its
  name, or the address itself, runs.

  The answer of such a phrase stays in the memory, so the taint is carried:
  while a tainted turn is among the turns the model gets (`isMemoryTainted`), a
  do step of a later loop asks when its command has no undo and is not `read`,
  or leaves this computer. A step forced this way carries
  `reason: 'outsideText'` on its pending confirm, and the card says so. A fast
  lane plan is not gated: no model read the memory to make it.

  A pressed option is sent as a phrase of the person, so `afterOutsideTextOf`
  turns a question with options into a plain answer while the loop or the memory
  is tainted.

  Free text fields of a look result (titles) come back inside `untrustedBlock`.

- **A loop that stops short is a failure.** After two answers that do not parse,
  a `notForMe` after a look, or a limit, `missedLineOf` writes the line and
  `foundItemsOf` keeps the rows the looks brought. The `end` item carries
  `isStopped` when steps ran before, so `cardViewOf` never draws it green. A
  last round of steps without `final` is a limit too: the model still had
  something to say.
- **Dos** become steps of one plan, appended round after round, and run by
  `runVoicePlan` with every gate. `onlyIf` on a step names an earlier step and
  `ok` or `failed`. A step that waits on an outcome stays waiting after a
  failure, and a condition that is not met writes Skipped with its reason.
- **A confirm or a choice pauses the loop.** `runVoicePlan` calls
  `PlanRun.onSettled` only when the plan has no step left to wait for, so a yes
  through `confirmStep` resumes the loop from the paused round. `cancelPlan`
  ends it with a `Cancelled.` line. `cancelVoiceLoop` does the same for Esc.
- **One answer is kept.** A new phrase takes `LOOP_KEY` and `PLAN_KEY` and
  cancels the model run of the older loop. A model answer that lands after a
  newer phrase took the loop is dropped. A new heard line alone does not end the
  loop. A plan waiting for a yes keeps its own claim, so a yes still runs it
  after a newer phrase answered.
- **Heard.** The first answer may carry `"heard"`, the sentence as it was meant.
  `heardFixOf` takes it only for a spoken phrase, when at most 30 percent of the
  letters changed and at most one word was added. The turn and the memory then
  keep the fixed sentence and a `heard` item keeps the raw words. The shortlist,
  the control lane and `settleGuessedSteps` read the raw words, so a fix never
  picks a command or skips a yes.
- **Own words.** An arg with `ownWords` never keeps the text of the model.
  `withOwnWords` takes the raw phrase without the opening said to the assistant
  or a false start before it (`withoutFalseStartOf`), and the whole phrase when
  in doubt. A correction drops what stood before it only when that reads as a
  short request, never a fact or a prohibition. Fillers and repeats go only from
  spoken words, and never inside quotes. Words are cut, never changed. When the
  phrase is only a yes, it takes the one in `voiceAskedAbout`, set when the
  question was asked and dropped by the next phrase, by a yes on the card and
  after ten minutes. With none, the text is the assistant's and says so. The
  model may add a `note` on `lead.send` and `agent.message`; it goes under the
  words with the name of the assistant (`withAssistantPart`), inside the message
  text, so queues and history keep it. A step that lost more than its opening
  asks first (`isReworded`).
- **Turn items** sit on `voiceLoop` for the UI: `read` (tool, label, one-line
  conclusion, `isUntrusted`), `action` (the step index), `choice`, `answer`
  (markdown, refs, `asOf`), `heard` and `end`. Reads have no number and no undo.
  The history and the thread record one turn when the phrase ends.

A failed step does not end the phrase: the next round sees `Failed: <reason>`. A
retry of a step runs through the same plan and never runs a done step again.

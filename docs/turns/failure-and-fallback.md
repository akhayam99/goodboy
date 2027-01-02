# Failure and fallback

> **Read this when** you change how a failed provider run is read and worded,
> which model a fallback moves to, the usage-limit stop, or how a background
> helper call (summarizer, step summary, titles, voice) retries. **Not for** a lost
> admission ([recovery.md](recovery.md#turn-admission)) or which errors end a
> stream ([stream.md](stream.md#when-a-turn-ends)).

## One failure, one reading

`providerRunFailureOf` (`packages/core/src/providers/failure/`) turns the raw end
of a run (exit code, stdout, stderr, timeout) into one `ProviderFailure`: the
provider, the cause with the reset time when the provider named one, the reason
in the provider's words, and the raw text apart. `runAuxOneShot` throws it as a
`ProviderRunError`, so a side job never reads an exit code of its own.

- **The provider's own event wins.** A Codex `turn.failed` or `error` event, a
  Claude or Cursor result with `is_error` and an opencode `error` come before
  stderr. A Codex `Reconnecting...` event is not a failure when the turn then
  completes.
- **A log line is never the reason.** `withoutCliNoise` drops lines with a time
  stamp and a level, anything a connector (MCP, `rmcp`) prints, update notices
  and deprecation warnings. `classifyProviderError` reads only what is left, so
  a connector that wants a sign-in never marks its provider as signed out.
- **The words live in one place.** `providerFailureLineOf`
  (`apps/desktop/src/features/providers/failure/`) writes the sentence for each
  cause, and `formatErrorForHumans` uses it for a stored message. The raw text
  goes to **Details**, redacted, never into the sentence. An unknown end reads
  "Codex stopped without a reason." In a chat turn, a short plain line of the
  provider that no cause covers stays as the sentence.
- The recorded shapes of each CLI are the fixtures in
  `failure/testing/providerRunEnds.ts` (`@goodboy/core/provider-run-ends`). A new
  wording starts there.

## A failed turn

`classifyProviderError` names the failure. A usage limit puts the provider on
cooldown until its reset. `planTurnFallback` then plans at most two fallback
attempts. An unclassified failure or a cancelled turn never falls back.

It reads only what the CLI said about itself: a stream `error` event, or plain
stdout and stderr when the CLI exits without an answer. Assistant text and tool
results are other events and stay out of it. `withoutCliNoise` also drops the
lines a Codex tool logs. A status code counts only next to a word such as
`status` or `Error`, or at the start of a line (`httpStatusesOf`), so a token
count or a message index is not a refusal. A full context is not a rate limit.

| Failure                             | Fallback                                                                                  |
| ----------------------------------- | ----------------------------------------------------------------------------------------- |
| Any, on the first attempt           | The role's configured fallback, unless the failure is a usage limit on that same provider |
| Usage limit, authentication failure | Another provider at the same cost tier                                                    |
| Unreachable provider                | Retried once on the same model                                                            |
| Rate limit                          | A tier down on the same provider                                                          |
| Unavailable model, outdated CLI     | A sibling model on the same provider                                                      |
| Full context                        | None: a new session on the same model ([below](#a-provider-that-lost-its-session))        |
| Anything else                       | Another provider                                                                          |

Candidates are connected, enabled for the session, not cooling down and runnable
on the installed CLI, in the order of the workspace: On first, then Backup.

An authentication, usage limit, rate limit or unreachable failure also marks the
provider (`providerFailureOf`, `markProviderFailure`) so its
[availability](../providers/sign-in-checks.md#availability) reads it at once. A
helper of the Lead gets no fallback of its own here: the Lead engine moves it
([providers.md](../auto/providers.md#a-provider-that-stops-mid-work)).

A fallback marks the failed run, posts the original error plus a notice naming
the move, and reruns the same input on the same mount target, with a notice of
the work already done ([below](#a-retry-of-work-already-started)). An agent pinned
to a signed-out provider tries it on every turn, so the transcript keeps the
first error banner and notice and drops a later identical pair (same provider,
same move). A different move shows again.

### A retry of work already started

A turn with `retry` sends a request again: a fallback, the one retry of an
unreachable provider or of a failed Lead resume, or **Continue at** after a
usage limit. `startTurnRun` then reads the agent's stored transcript, joined with
the live events not stored yet, after the last `user_text`
(`readEarlierWorkNotice`), so a chain of attempts adds up. If the stored rows
cannot be read, the notice says what the window still holds.

- When an earlier attempt used a tool, edited a file or wrote text, the prompt
  gains "this request was already started" after the request. When it did
  nothing, the request goes out unchanged.
- The notice lists only recorded events: the files, the commands and other tool
  calls with how each ended ("no result recorded" when none came), a count of
  the reads and searches, and the end of the text. All of it sits in one
  `untrustedBlock`, and commands and text pass through `redactSecrets`.
- A provider that gets the prior turns as text already has the earlier text, so
  the notice leaves it out.
- Markers and blocks count only in a finished reply, so the notice asks for
  them again.
- A Lead child gets the notice when it retries on its own route. When the Lead
  engine moves it, `composeFailoverKickoff` says the same in its own words.

`store.fallback-tells-progress.test.ts` holds these paths.

### A provider that lost its session

When a provider no longer has the session a turn resumes, `recoverTurnFailure`
sends the same request once more on the same model with no session to resume
(`retry.isSessionLost`). The prompt then carries the stored turns, within the
same limit as a move
([routing-and-prompt.md](routing-and-prompt.md#history-for-a-turn-that-resumes-no-session)),
also for a turn Auto delivers. The new session is stored when it opens, and a
note in the chat says it. `isLostSessionError` knows the words of Claude and of
the opencode family. Claude writes them in the `errors` list of its result.
Copilot's words are not known, so there the error shows.

A chat that is full (`context_full`) goes the same way, once, also when the run had
already worked: resuming it again would fail for ever. With no session to leave, the
message alone is too long and the error says so. The Lead gets its whole text in the
new session. Every new session puts one line in the chat (`newSessionNoteOf`).

### Usage limit with no fallback

Claude's limit texts ("You've hit your session limit") count as a usage limit,
the ones of a single model too. The cooldown covers the whole provider.

A usage limit with no fallback notifies. The reset time is the latest reset of
the full windows Goodboy last read for that provider, else the time in the
error text (`limitResetAtOf`), and the provider cooldown uses the same one.
With a reset time, `recordLimitStop` (`store/slices/limitStops/`) saves the
request in `limit_continuations`, and only once it is saved the error row
offers **Continue at** that time next to **Retry**. Nothing is scheduled until
the person clicks. Starting it, and what drops it, is in
[recovery.md](recovery.md#a-continue-after-a-usage-limit).

A turn that the run of a Lead owns records no stop: `origin: 'delegation'`, or the
turn that follows a project a Lead or a working helper asked for. A turn sent beside
the tree would reach neither its budget nor its results. What a helper does instead is in
[providers.md](../auto/providers.md#a-provider-that-stops-mid-work).

Any other failure leaves the agent in `error` with a retryable error event.

### An app exception is not a provider failure

An exception thrown while Goodboy applies a stream event (a store write, a
subscriber, the transcript) is logged and the run keeps reading
(`readTurnStream`). An exception in the settle step that is not a
`CommandError` is an app error: `recoverTurnFailure` stops the run by id first
(`cancelTurn`), then stores the run `failed` with "Goodboy hit an internal
error and stopped this run" and Retry. It never falls back, never touches the
provider cooldown or sign-in state, and never learns from the CLI text.

The cause is `app_error`. A fix attempt stores it as `failure_cause`
(`RESOLVE_FAILURE_CAUSES`), and a Lead child reports it as the reason
`app_error`, an infrastructure reason: the Lead reads "not a fault of its agent
or the brief" and starts no replacement for the brief. An older build reads
the new cause as no recorded reason (`failureCauseOf` maps an unknown word to
`null`).

## Helper retry chain

Background model calls that nobody waits on retry on their own: the session
summarizer, the workflow step summary, the learnings, the titles, the branch
names, the issue brief and the voice rounds. They all go through
`runHelperTask` (`store/slices/providerLimits`), which wraps
`runWithModelFallback` (`packages/core/src/providers/background-retry.ts`). The
jobs a person asks for by hand (workflow generation, the four polish buttons,
the reply style note) use the store action `runSideJob`, which throws the
sentence when nobody answered. A meeting report runs on Claude only, so it says
why and does not move.

### Order and bounds

1. The task's own model goes first: an explicit task model setting, or the one
   a retry with another model picked. A provider known to be out
   (`providerOutageOf`: a used up limit, a cooldown, a sign-in it asked for) is
   not tried while another one can answer, also when its model was picked by
   hand. The pick stays saved. With nobody else left it is tried once, unless it
   refused and named the time it comes back.
2. A generic failure (non-zero exit, empty or unparseable output, network)
   retries the same model once after 1.5 seconds. A timeout, a quota or rate
   limit, an authentication or model error moves straight to the next
   provider.
3. Fallbacks are one aligned model per other provider, in the order of the
   workspace. They
   stay inside the session's enabled providers, skip a provider that already
   failed in this chain or is cooling down, and never pick a hidden model.

The chain is bounded at 4 attempts and 6 minutes. When the work is discarded
meanwhile (the orchestrator's restart or stop), it stops.

### Provider memory

- A provider that failed twice in one chain before another model answered is
  kept off the front of later chains for 3 minutes (`helperProviderFailures`),
  so each summary does not pay two failed spawns first.
- A provider that let a voice call run out its limit is kept off the front of
  voice calls only, for the same 3 minutes (`voiceSilentProviders`).
- That memory is never written to `providerCooldowns`, so turns are
  unaffected.
- A usage or rate limit records the provider cooldown and the failure with its
  reset time (`markProviderFailure`), so the picker says **At limit until** that
  time. A sign-in failure records the mark only, and it goes when the provider
  signs in again.
- A usage reading newer than the refusal that shows room opens the provider
  again before its time.

### Notices

A chain that succeeded on another provider after a limit or a sign-in leaves one
line in the notification list, already read and with no toast: "Codex is at its
limit until 16:00. Claude answered." (`noteStandIn`, once per provider and
time). Voice puts the same line in its chat instead. A chain that ran out of
models raises one notice, with Retry, that says who is out and who comes back
first (`providersOutLineOf`). A later success clears it, and
rows that were resolved while the app was closed are cleared when
notifications load.

| Task                              | Notice                                 | Key                                 |
| --------------------------------- | -------------------------------------- | ----------------------------------- |
| Session summarizer                | Summarizer failed                      | `summarizer-failed:<sessionId>`     |
| Step summary                      | Step summary unavailable               | `step-summary-degraded:<sessionId>` |
| Orchestrator reply not a decision | Couldn't read the orchestrator's reply | `orchestrator-unreadable:<runId>`   |
| Orchestrator call failed          | The orchestrator failed                | `orchestrator-failed:<runId>`       |

- The step summary notice is one per session, not per step. Its Retry retries
  every degraded step of the session.
- An orchestrator Retry asks the orchestrator again for that run.
- A model that is no longer available to the account still raises
  **Summarizer model ... is unavailable** once per model, because the setting
  needs fixing.
- **Orchestrated run blocked** is not a failure: the orchestrator chose to stop
  and needs you. It raises once per run with **Open agent**, reads as plain
  text (the reason's markdown marks are dropped), and clears when the run moves
  on.

### The workflow agent's own handoff

A workflow agent's own handoff (`summarizeAgentOutput`) runs once per agent at
a time with a 90 second timeout. A failure goes through the chain, and only
when every allowed model failed does it fall back to the deterministic summary
flagged `degraded`.

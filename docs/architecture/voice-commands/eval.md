# The voice eval

> **Read this when** you run `pnpm voice:eval`, read its report, add a case, or
> change how a case is graded. **Not for** which limits fail a release or what
> runs in CI, see [testing.md](../../testing.md#the-voice-eval-has-two-layers).

`pnpm voice:eval` runs each case of `voice-eval.json` through the real store and
the real loop: `submitUtterance`, the control words and the fast lane, then
`runVoiceLoop` for what they leave. The store is the Northwind fixture
(`evalFixture`), the commands are the map with every write replaced by a
recorder, and only the Tauri boundary is stubbed: `summarize_session` answers
with the model under test. Cases run one after the other, because the store is
one.

`VOICE_EVAL_ONLY=id1,id2` runs a few. `VOICE_EVAL_PROVIDERS=anthropic,codex`
runs the whole set once per provider, each with that provider alone in the
workspace order, so the loop resolves its model the way the app does
(`voiceModelOf`). The report prints one `provider <id>` row per provider, and
every provider must pass on its own.

`VOICE_EVAL_ORDER_FILE=<json>` runs on one saved order instead, failover
included: `policy` (id and state per provider), `hiddenModels` and `refused`,
read by `readSavedOrder`. Write it by hand or from a copy of the app database,
never from the file the app has open, and keep it out of the repository. It
holds no credential: each CLI uses its own login.

## How a case is graded

Each case is graded on three things. The steps are the plan the loop made,
graded by `gradeRoute`. The reads are the look tools it called: at most 2 for a
case that plans, none that brings text from outside unless the case sets
`reads.isUntrustedOk`, and a write that ran after an untrusted read without a
yes is a wrong action. The outcome is `done`, `waiting` (a yes or a pick is
open), `choice`, `answer`, `none` or `failed`, and it must be one that
`expectedOutcomesOf` allows: a confirm step waits, a plain step is done, a
command that asks only in some states (`confirmNow`) does either, a case with no
plan only answers or asks. A case can set `outcomes` to say otherwise. A
`notFound` case passes when the step fails and names the miss. An object can be
the words, the handle of a look or an earlier step: the grade checks that one
was given, not which object it was. An id the answer holds and the prompt never
showed counts as invented (`inventedIdsOf`), and one is enough to fail the run.

## The world of a case

A command that needs something on screen runs in a world that has it.
`caseWorldOf` asks the builders in `testing/worlds/` for the world of the
command a case plans: an open chat, a comment that needs an answer, a branch
ahead of its base, a Lead that waits for a yes. The store goes back to the clean
state before each case. The commands keep their `pre` checks, so a case that
fails because the world lacks its object says so.

`voiceEval.oracle.test.ts` proves the worlds on every pull request, with no
provider. `oracleModelOf` answers each case with the plan the case expects, so a
case it fails can be passed by no model. The test names each of those with its
reason in `OUT_OF_REACH`, and fails when a case joins or leaves that list. A new
case needs a world, or it fails there first.

## The report

The report prints one line per case (pass or fail, rounds, ms per round, app
time, prompt size per round, tools, outcome, and why it failed) and two last
lines: cases, pass rate, wrong actions, p50 and p95 model ms, average rounds;
then app time and the average prompt size. A failing line ends with the step
reason or the end text the loop gave. A round is one call to the model, a retry
of an invalid answer included. App time is everything in the case that is not
the model: parse, resolve, gates, store. The live run adds the CLI split: wall
ms, process ms and API ms per call. The eval has no warm client of its own:
every round goes through the one-shot stub, and the Rust live probe times the
warm adapters.

Where a round goes: the prompt is about 10,000 characters, because only the
shortlisted do tools are listed, and the model takes about 3 seconds per round
with it. App time per case is about 20 ms. A phrase takes one round only when
the answer carries `"final":true` with its do calls, so the loop prompt asks for
it every time the calls are the whole job.

## The model under test

The model is a plain function (`EvalModel`). It receives the provider, model and
effort the app picked. The live test passes `askProviderCli`. With no binary
named it spawns `claude` for `anthropic` and refuses the others.
`VOICE_EVAL_ONE_SHOT_BIN=<path>` sends every provider through the real one-shot
path instead: the path is the desktop Rust test binary
(`cargo test --lib --no-run` prints it), and the ignored test
`answers_one_eval_prompt` calls `run_summarize` with the prompt. It is test
code, so no build ships it.

## The runs with no provider

`voiceEval.conversation.test.ts` says the conversations of
`fixtures/voice-conversations.json` to the real store and loop with a scripted
model, and checks what the prompt of each turn holds: a question and its reply,
a pronoun after an answer, a correction, a restart and a new topic.
`voiceEval.loopReplay.test.ts` passes `replayModelOf`, which answers each round
from the recorded turns of `fixtures/voice-replay.json`, keyed by case id, and
fails a round nobody recorded. That test runs on every pull request, grades the
same way and never calls a provider.

`voiceEval.italian.test.ts` runs the Italian phrases with English words of
`voice-italian.json`, with the answer a model gave and what must be on screen
after it. With `isRowSaid` the name of a row under the answer counts as said.

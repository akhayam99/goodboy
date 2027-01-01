# Jobs of a Lead

> **Read this when** you change the jobs a Lead can start: the `JOBS` table, a
> permission set, the table in the Lead's prompt, the brief a job reads, or a name
> that starts the nearest job. **Not for** what a role is
> ([concepts.md](../concepts.md)) or which provider a child runs on
> ([providers.md](providers.md)).

## Pages

- [roles/lead.md](roles/lead.md): what the Lead does itself, its model, its tools,
  and the small change that ends a run without it.
- [roles/tools.md](roles/tools.md): which commands each job holds, and a job that
  needed more.
- [roles/reviewer.md](roles/reviewer.md): when a review pays, and its answers.
- [roles/marked-actions.md](roles/marked-actions.md): the Scribe, the Git job
  and what the app does for them on the host.
- [roles/branch-facts.md](roles/branch-facts.md): facts of a pull request read
  for a Scout before it starts.

## The JOBS table

One record per job, `JOBS` in `packages/core/src/auto/jobs.ts`. Ten jobs: scout,
planner, investigator, reviewer, implementer, tester, docs, scribe, ci-fixer and
git. A record holds the permission set, the model tier, when the Lead picks the
job, what is its own and what is not, the artifact it owes, its default done-when
and expected output, and where to send work that is not its own. Everything below
is generated from it, so nothing drifts: the tool flags, the brief a child reads,
the menu in the Lead's prompt, the marked actions a job may write and the rung of
its model.

Thirteen names start a job: the ten, plus `reader` (scout), `builder`
(implementer) and `rewriter` (git). `developer`, `debugger`, `qa` and the other
aliases, and a name one or two letters off, start the nearest job, and the start
line says "started as X, you wrote Y" (`nearestAutoDelegationRole`). A wrong job
name is never refused. A stored `rewriter` row reads as git (`autoJobOf`).

Four permission sets, held by the app on every provider:

| Set       | A job holds                                                              | Marked actions                                                  |
| --------- | ------------------------------------------------------------------------ | --------------------------------------------------------------- |
| `read`    | Read, search, read commands, run checks                                  | none                                                            |
| `text`    | The same, plus the text the app publishes                                | pull request title and body, comment, reply, resolve            |
| `write`   | `read` plus edit, commit; a push goes through the publish path           | none                                                            |
| `history` | `read` plus history and branch commands, run by the job in its own shell | retarget, close, remote branch delete, branch rename, area drop |

| Job                           | Set       | Tier     |
| ----------------------------- | --------- | -------- |
| scout                         | `read`    | light    |
| investigator                  | `read`    | checker  |
| planner                       | `read`    | planner  |
| reviewer                      | `read`    | reviewer |
| implementer, tester, ci-fixer | `write`   | builder  |
| docs                          | `write`   | light    |
| scribe                        | `text`    | light    |
| git                           | `history` | light    |

A tier turns into a rung by step size, and a rung into a model and an effort per
provider ([providers.md](providers.md)).

## Prompt rules

These are prompt rules: a test proves the prompt holds each row, not that the
model follows it. The set flags and the marked-action check are what the code
enforces.

### CAPABILITY TABLE

The system prompt (`packages/core/src/auto/prompt.ts`) carries one table of the
jobs the Lead can start (`autoCapabilityTable`, built by `jobsMenuOf`): one line
per job with its set and when to pick it, then one line per set. Diagnosing a
failure goes to an investigator, tests to a tester, text about code to docs, code
changes to an implementer, the pull request to a scribe, a failing check to a CI
fixer, and a rebase, squash, reword, retarget, pull request close, remote branch
delete or force push to git. A line above the rows says that a reviewer always
joins a force push. The prompt stays under 1,500 words at every level, which
`leadVoice.test.ts` holds. Next to the never-stop rule, the prompt says no agent
does every job: asked for one, the Lead says so in one line and splits the work by
job.

The Lead never reads code: a scout reads, and a small change goes to one writer
([the Lead's tools](roles/lead.md#its-tools)). When it says what
happens next it names the hand over by its job. It writes as "I" and follows the
six rules of the Lead voice ([tone-of-voice.md](../tone-of-voice.md#lead-voice)).

### The brief of a job

A child reads one block generated from its row (`jobBriefOf`): a line with the
job and the area, what is its own, what is not, and what its set lets it do. The
last line says that work needing what is not its own is not done and does not
fail: the child does its own part, closes with `needs="role:<job>"` and one line
saying what is needed and where, and names the jobs the row sends it to. The
child returns, its work and report are kept, and the Lead decides the next job.
Nothing about a crossing can fail a child.

A `write` job brief carries `AUTO_DEPENDENCIES_RULE`: the app already installed
the mount from its lockfile
([new-worktree.md](../mounts/new-worktree.md#what-a-new-worktree-lacks)), and when a check still
reports missing dependencies the job installs from the lockfile with the
project's package manager in its own mount, even if its task or guidance says
not to install, and writes one note line saying so. It never links or copies
`node_modules` or a `.env` from another checkout, and never passes `--no-verify`
to a commit. When the dependencies row asks, the launch guard adds its section
after it ([launch-guard.md](launch-guard.md#the-brief-and-the-ask)). The
expected output names the marked actions the job may write and no other
(`jobExpectedOf`).

Guidance in a brief never beats the Task: the kickoff has a `Precedence` section
(`GUIDANCE_OVERRULED_NOTE`) that makes the child follow the Task where the
Guidance forbids it and write one note line saying the brief was overruled.

## A job is not guessed from words

The app does not scan the words of a task for a narrower job. An implementer
briefed to write tests starts as an implementer, and the brief tells it to hand
what is not its own to the right job. A scout told to run the tests starts and
runs them, since every set holds checks. A child marked `"userAsked":true` is
started as written.

## The same work twice

The same job on the same brief (same task, case and spacing aside) and the same
mount and branch runs at most twice when it came back short: failed, blocked,
timed out or done with a note. Earlier proposals, continues and revises are left
out of the count. A third start, fresh or with `replaces`, still starts and the
Lead gets the advice `same_brief_relaunch`, with the count and the last reason,
to change the brief or the job and say so in one line
(`sameBriefRelaunchRefusalOf`). A continue, a revise and a proposal the user
decides are not checked either.

A revise goes to the job that made the artifact. A different job named on a
revise starts as the producer, with the note "started as X, you wrote Y"
(`reviseTargetOf`).

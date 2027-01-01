# Identifiers

> **Read this when** you need the code name behind a stage, an attention reason,
> a pull request state, a provider or a kind, or the file that owns a concept.
> **Not for** what the words mean on screen ([vocabulary.md](vocabulary.md)) or
> the agent kinds table ([agents.md](agents.md#agent-kinds)).

## Session stages

Session stages, in `SessionStage`: `attention` (**needs you**), `running`,
`review` (**in review**), `building` (**open**), `done`.

A fix run raises `attention` too:

- a comment that **Needs you** gives the reason `fix-needs-you` (it opens the
  Comments tab)
- a comment that **Couldn't fix** (not one you stopped, not a failed push) gives
  `fix-couldnt-fix`
- a push that failed gives `push-failed`, in red, and sends its own notification

All of them also send one notification when the count rises
(`projectResolveRows`), with an action that opens Activity, where the Needs you
row waits.

### Attention reasons

`SessionAttentionReason` holds them, and `ATTENTION_PRIORITY` in
`attentionFactsOf.ts` ranks them: what holds an agent or failed, then what asks
a person, then the pull request, an unread reply last.

`attentionFactsOf` lists every reason that holds in that order.
`deriveSessionStage` takes the first as `attention` and keeps the rest as
`otherReasons`, and `SessionStageInfo.isRunning` tells a session in needs you
that an agent still works.

- `plan-approval` comes from a workflow run whose `orchestrationStop` is
  `plan-approval` and opens that run's page.
- `ATTENTION_REASON_META` gives each reason its mark, tone and words for the
  sidebar, the switcher, the hover card, the Board card, the Now chip and Search
  or run. Red is only an agent error, a run that stopped, a push that failed and
  failing checks.
- `pr-queued` ("In merge queue", a pull request GitHub is set to merge) is not a
  needs-you reason. When it wins, the stage is `review` and `attention` still
  carries it, so the marks and words read it while the session stays out of
  Needs you. A queued pull request is never also `pr-approved`.
- The reason text of a stage says "checks", never "CI".

## Pull request state

A pull request has one state word, from `pullRequestKindOf` in
`shared/utils/pullRequestKind.ts`, and every surface that names it reads that
function: the Branch header and menus, the pull request pane and strip, the
detail facts and the ask pack. The order is merged, closed, queued, approved, in
review, draft.

GitHub keeps `isDraft` true on a closed or merged draft, so the flag alone never
makes a word: a closed or merged pull request never reads Draft.

## Other identifiers

- Project kinds: `repo`, `folder`
- `ProviderId`, in `packages/types/src/provider-registry.ts`: `anthropic` is
  Claude on screen, `custom` a service that answers like the OpenAI API, `acp`
  an agent that speaks the Agent Client Protocol
- `ArtifactKind` and `ArtifactStatus`, and the plan and artifact markers:
  [artifacts.md](artifacts.md#markers)
- A review conversation is a `resolve_threads` row, a fix attempt a
  `resolve_attempts` row ([branch-comments.md](../navigation/branch-comments.md))

## Where things live

- Stages: `deriveSessionStage.ts` and `attentionFactsOf.ts` in
  `apps/desktop/src/store/slices/session-view/`
- What is live now: `selectLiveWork` in `store/runtime/live-work/`, the one
  answer
- Roles and their default models: `packages/core/src/roles.ts`
- Agent kinds, their labels and prompts: `features/session/agent-kind.ts`
- Plan markers: `packages/core/src/context/marker-parsing.ts`

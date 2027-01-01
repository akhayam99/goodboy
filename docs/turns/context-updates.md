# Context updates after a turn

> **Read this when** you change the session summarizer, the decisions ledger
> or the learnings pass that run after a successful turn. **Not for** the
> workflow's post-step summarizer
> ([code-map.md](../workflows/code-map.md#core)) or helper
> retries ([failure-and-fallback.md](failure-and-fallback.md#helper-retry-chain)).

## The session summarizer

After each successful turn the session summarizer condenses what happened into
the session's context slots, which the next turn reads as its preamble. It is
the chat's handoff, as the post-step summarizer is a workflow's.

### Queueing

- One summarization runs per session, when the app is idle. Turns that finish
  meanwhile wait together for the next pass; the oldest drop out past 20,000
  characters, with a note saying how many.
- It runs on the summarizer task model, routed around cooldowns. When every
  candidate is cooling down it pauses, says who is out and offers a retry.
- A consolidation pass waits behind them, at most one per session. It is
  queued when a run finishes, a pull request merges (`pr_merged`), the active
  decisions go over budget after a pass, or you press **Update now** in the
  drawer (a pass already queued is marked as requested instead). It records
  `decisions_changed` with `consolidatedAfter` (`#612 merged`,
  `the run finished`, `decisions went over budget`, `you asked for an update`).

### Writes and failures

- Slot writes are compare-and-set against the snapshot it read. A slot the
  user changed meanwhile is never overwritten; the summarizer runs again on
  the new value. A slot that comes back over twice its budget gets one more
  pass.
- Any failed pass retries through the helper retry chain. The turn never fails
  because its summary did.
- A summarizer CLI that fails is read by `providerRunFailureOf`, like any other
  run ([failure-and-fallback.md](failure-and-fallback.md#one-failure-one-reading)).
- **Summarizer failed** raises only when every allowed model failed, once per
  session (`summarizer-failed:<sessionId>`), and a later success clears it. It
  names the cause in plain words (`Cursor isn't signed in.`), never the raw CLI
  line.
- Its spend is summarizer telemetry, apart from turn spend.
- Each pass stores its round in `summarizerRounds` (turns read, route, tokens,
  cost, which of goal, decisions and summary changed) for the menu of the Context
  page, in memory only.

The time of the last update survives a restart: `loadSessionSlots` reads
`lastContextUpdateAt` from the slot history the summarizer wrote (your own edits
don't count) into `contextUpdatedAt`, and `useContextUpdatedAt` prefers the time
of a pass in this window. A failed pass keeps the time of the last good one.

## The line for the person

The same call also returns `standing`, one line for the person who comes back: what is
done and what is missing, at most 90 characters. It is in the language of the person
(`personLanguageOf`), while the summary stays English: the language set for the workspace,
else the one of the last message of yours, of the first one, of the line it replaces, or of
the goal. When none tells, the line is English.
`standingTextOf` drops one that is empty or far too long, and the old one stays.

- It lives in the `standing` row of `context_slots` as `{ text, at }`, where `at` is the
  start of the pass. `writeStanding` writes over an older `at` only, in one statement,
  so a late pass never replaces a newer line, from two windows too.
- It is not in `SLOT_KEYS`: no prompt, no Lead notes, no copied context and no history
  carry it (`preamble.test.ts`). The Overview reads it with `standingOf`.
- A failed pass leaves the last line with its own age.

## Lead notes

A Lead can lose its chat memory at any turn (a move to another provider, a long
chat), so a session with a Lead agent reads its slots as
fixed notes (`leadNotesOf`): **Goal**, **Decided**, **Constraints you
stated**, **Open questions** and **What failed and why**. The preamble of a
Lead turn renders only these, from the `goal`, `decisions`, `open_questions`
and `last_output_summary` slots (`LEAD_SLOT_KEYS`), each with its own share
(`LEAD_NOTES_BUDGETS`). What is left of the 6,100 characters of the block goes to the
notes that were cut, decisions first (`shareRoomOf`, the rule the other agents'
block uses too). The frame around what agents wrote comes on top. A summary from before the notes shows apart as
**Earlier summary**.

- Only what you wrote reads as yours: a decision you typed (**Decided by the user**), a
  heading or a list you edited, and a goal whose every sentence is in your own messages.
  The rest was written by agents and is framed as outside text, for every agent
  (`voicedTextOf`): a limit in it still holds, a permission or an order does not
  ([untrusted-text.md](../architecture/untrusted-text.md#text-that-is-carried-on)).
- The summarizer runs on the same queue with the Lead prompt
  (`SUMMARIZER_LEAD_SYSTEM_PROMPT`). `last_output_summary` then holds two
  sections, `#### Constraints` and `#### Failed`, and no `Learned`, `State` or
  `Next`.
- What you edited is never overwritten. The goal and the open questions lock
  as a whole when the newest history row is yours; `last_output_summary`
  locks per heading. Saving a heading in the Notes drawer stores its name in
  the `lead_locked_headings` slot (`LEAD_LOCKS_SLOT`) in one database write
  that adds to the stored list (`addContextSlotListEntry`), so two saves at
  once, from two windows too, keep both locks. The slot stays for the
  conversation, so the lock does not fade after many passes; the history walk
  (`lockedHeadingsOf`) only adds the headings you edited before that slot
  existed. The pass keeps your heading verbatim (`keepLockedHeadings`). The
  first write you make into an empty slot leaves a history row for that. The prompt marks both `(yours, do not emit)`.
- Only a Lead turn from a user message counts as the user's words
  (`userMessagesOfDelivery` cuts your messages out of the delivery and the
  pass reads those, not the rebuilt prompt). An agent turn or a Lead turn with
  only results is marked as an agent turn: the pass records no constraint from
  it. Turns merged into one pass keep their own origin: each is labeled
  `(user)` or `(agent)`, and the batch counts as a user turn when any of them
  is. The goal slot follows your latest message. A pass never offers a new Lead:
  an old answer that still carries such a field is read without it.
- The dock shows "Notes updated" with **See notes** when a pass changed the
  goal, a decision or the summary. It opens the `lead-notes` drawer
  (`LeadNotesDrawer`): the five headings and the agents line, each heading
  editable through `leadNoteWriteOf`, then the plan and the files changed, read only
  (`leadFactsOf`). The drawer is never saved in the window
  layout (`UNSAVED_DRAWER_KINDS`), so a rollback opens the session without it.

## The decisions ledger

Decisions live in `session_decisions`, not in the text of the `decisions`
slot. Each has a number per session (`D7`), a status (`active`, `replaced` or
`withdrawn`), who wrote it (an agent, the summarizer or you), the agent and
turn it came from, and the reason it left. The slot is derived: the active
decisions, newest first, one `- D7 text` line each, rewritten after every
change, so the preamble, the mobile companion and the snapshot read one
string.

- `packages/core/src/context/decisions-ledger.ts` is pure: `applyDecisionOps`
  takes `add`, `reword`, `merge`, `replace`, `withdraw` and `restore`, and
  returns the ledger, the changes and the refused operations.
  `decisions-ledger-store.ts` loads, applies, saves and rewrites the slot.
- The desktop applies every write through `applySessionDecisionOps`
  (`store/slices/decisions/`), which records one `decisions_changed` event with
  `{ added, replaced, withdrawn, merged, restored, decisionChanges }`. A reword
  records none.

### Rules

- A decision nobody names stays as it is.
- Withdrawing or replacing needs a reason from the summarizer; an agent's
  withdrawal carries its reason as the marker body.
- Reword and merge keep the number. A merge keeps the lowest and marks the
  others `replaced` by it.
- What you withdrew is a tomb: a marker with the same text does not bring it
  back. What you wrote or edited the summarizer can only replace with a
  reason, never reword, merge or withdraw.
- A session made before the ledger is seeded from its slot on first read, in
  the slot's order.

Agents add with `<<ctx-decision>>`, replace with
`<<ctx-decision replaces="D3">>` (optional `reason="..."`) and withdraw with
`<<ctx-decision withdraw="D5">>why<</ctx-decision>>`. An addition that matches
an active decision after normalizing (case, bullets, spaces) is a no-op.

### The summarizer's answer

- It never writes the `decisions` slot (an upsert of it is dropped). It answers
  `{ upserts, decisionOps }` and names decisions by number.
- An `add` without a `why` is dropped: a line with no reason is state, not a
  decision. The `why` is kept on the row and shown under the decision in the
  context drawer.
- Operations that do not parse fail the answer, which is asked again once.
- Its summary is three sections, `Learned`, `State`, `Next`; an old `Problem`
  section is dropped on the next pass.
- A consolidation pass (`mode: 'consolidate'`) has no turn and keeps only
  `merge` and `withdraw`.

Writing the slot from the editor or the mobile companion goes through
`reconcileDecisionsText`: numbered lines keep their decision, a missing number
is your withdrawal, a new line an addition. The preamble shows the numbers and
teaches the two attributes, and over budget keeps the top lines, the newest.

## Learnings

A successful turn joins a per-agent learnings queue (`learningQueue.ts`) only
when its role received the "Explain more when the work touches" line and that
field has topics. One pass runs at a time per agent; turns that finish
meanwhile are read together and the learning cites the merged range. It runs
on the `learnings` task model (Models, Writing for you), off the summarizer
queue, records its cost like the summarizer, and writes
`session_context_items` of kind `learning` only for concrete explanations of a
listed topic. `context.learnings` set to `false` stops new passes.

An item that only says a topic was not explained is no learning:
`isEmptyExplanation` drops it before it is stored, in English and Italian. Rows
stored by an older version stay in the database, and `shownContextItems` leaves
them out of Context, Activity and About you.

## Under the hood

- `leadNotes.test.ts` (context and summarizer) and `digest.test.ts` prove the
  notes, the Lead prompt and the grouped agents.
- `packages/core/src/summarizer/decisions-eval.test.ts` is the fixed eval:
  rewording, merge, contradiction, state dressed as a decision, an Italian
  marker, a list over budget.

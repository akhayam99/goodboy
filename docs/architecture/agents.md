# The code behind agents and chats

> **Read this when** you change the workspace chat and its queue, where the text
> you typed is kept, files and images in a message, the image viewer, which
> provider an agent starts on, or how a message approves or changes a waiting
> plan. **Not for** what an agent is and how it ends, see
> [concepts/agents.md](../concepts/agents.md), or the Lead, see
> [auto.md](../auto.md).

What a person sees is in [features/agents.md](../features/agents.md). Other
subjects have a page of their own:

- the session composer and a send that is refused:
  [turns/composer.md](../turns/composer.md);
- scroll, anchoring and the rows of a transcript:
  [turns/chat-view.md](../turns/chat-view.md);
- the rows of the agents of a Lead: [auto/chat.md](../auto/chat.md);
- the cards that ask something in a chat: [auto/chat.md](../auto/chat.md).

## What waits for a read

- **Mark done** waits for the open questions: the `agent.done` action needs
  `record`, and `AgentFacts.read` says when it is there.
- `loadAutoTrees` stores an empty list for a session with no run, so "no run" and
  "not read" differ. The head of a Lead draws an `ActionSlotSkeleton` until
  `autoTreeViews[sessionId]` exists.
- The composer draws an `ActionSlotSkeleton` in place of Send and Stop until
  `isTurnReadOf` says the turn of the agent is known. A light agent row is not the
  turn.

## The provider of an agent

`agentProviderOf` answers for an agent with no choice of its own: the default of
the session, then the first provider that is on in Provider order, then the
default of the workspace.

`modelLineOf` is the one formatter for provider, model name and effort. An id the
catalog does not know keeps its own words, so a retired model still reads by name.
"Unknown model" is only for an id with no known provider.

When a pick moved because the account can't run the model (`no-access`),
`childRoutingReason` writes the sentence once: `notedNoAccessOf` reads the earlier
delegations of the tree, and a later agent moved off the same model gets the plain
line.

## The queue of the workspace chat

- `submitChatMessage` queues when `chatStreams` holds the chat, and sends
  otherwise. The queue is `chatQueues` (`store/slices/chatQueue`), keyed by chat,
  so a switch of chats keeps each list and a late answer drains only its own chat.
- `sendChatMessage` drains the queue after a reply that ended `done`, and removes a
  row only when it accepted it. A stopped or failed reply drains nothing. A send
  that does not start leaves the row `failed` with its reason.
- Every archive of a chat goes through `offerArchiveUndo`. The undo drops itself
  once the chats left Archived. `nextChatAfter` picks the chat below, then above,
  in the order of the list on screen.
- The first visit focuses the message box only when `isUserActivated` says a click
  or a key opened the page, so a restore at launch leaves the focus alone.

## The text you typed

`storedAgentDraft`, `storedSessionDraftText` and `storedQuestionDrafts` keep the
three boxes in local storage. A read never writes over typed text.

- Archive keeps the draft of an agent, a delete sweeps it. `deleteTask` reads the
  agents and the open questions from the database first, so a session that was never
  opened loses its drafts too.
- `storedQuestionDrafts` writes one question into the stored map, so a second
  window keeps its own drafts.
- `useAttachments` merges the stored draft into what the box holds, and clears the
  box only when the agent changes. An image pasted before the worktree is known, or
  during the read, stays.

## Files and images

- A `PromptField` without `files` has no paperclip, is no drop target and ignores a
  pasted image. `AgentComposer` is the one composer over it, and `attach` says
  `images`, `files` or `none`.
- A paste reads `clipboardData.items` when the file list is empty
  (`pastedFilesOf`).
- `useFileDropTarget` counts a composer as a target only when the user can see it.
  The page kept under an agent page, a section page or a drawer has a box too, and
  a drop must not land there.

`AttachmentStrip` is the one row of images, for a message and for a goal. It lives
in `features/attachments/AttachmentStrip/`, outside `components/` and `hooks/`, so
other features import it without growing the cross-feature count.

- `splitStripImages` is the one split into thumbnails and `+N`. A strip with a
  removable image never folds.
- `useAttachmentThumbnails` numbers every read and drops a late answer for an old
  path or an earlier opening. It releases the entry of an image that left the list.
- The viewer keeps the shown image by id when the list changes, and closes, which
  frees the page scroll, when that image leaves the list. The `Dialog` reads the
  arrow keys, not a window listener.
- A thumbnail that failed to read stays a button, so focus has a target. The strip
  hands the viewer a `returnFocusTo` that finds the thumbnail again.

## A message and a waiting plan

What the Lead may do with a plan is in
[auto/workflows-and-plans.md](../auto/workflows-and-plans.md), and the `approve`
block in [auto/blocks.md](../auto/blocks.md). What holds for a message:

- `submitUserMessage` gives a bare message the neutral fact `waitingPlan`
  (`waitingPlanOf`), never an `explicitChange`. It names nothing when two plans
  wait. Only a caller that passes `explicitChange` orders a revise.
- `buildDeliveryMessage` drops either fact once the plan moved past that version.
- While such a message is not answered, the plan counts as being read, and
  `planApprovalInViewOf` hides it from the voice and the phone.
- `approveAutoArtifact` approves the latest version and ends an open revise in the
  same transaction. A revise that waits settles as declined, one that runs is
  cancelled, and its late landing is refused.
- `finishedRevise` fails a revise whose text equals its base, as `no_new_version`.
- An approval is announced to every window right after the write, before the turn
  that tells the Lead.

## Questions, states and focus

- `agentStateOf` is the one word of an agent, for the grid, the page count and the
  running card. `useEndedRunIds` names the runs that a later try replaced or a
  settled session ended.
- An ask that is not one of the decisions of the dock keeps its card in the last
  turn. That is how a second window answers one. The answer reaches this window
  through `goodboy:data-changed`. A stopped agent or a later message lapses the ask.
- An agent of a Lead has one Retry and one Stop. `AutoChildEnd` leaves both to the
  dock whenever the dock draws them (`isAgentStopInDockOf`).
- After an answer, `useDeskDecision` sends a focus that fell to the body to the
  message field of the same chat.
- `linkAgentMentions` turns the first role word of a Lead message into a chip. It
  picks the one running agent of the role, or the only one when none runs, and never
  guesses.

# The end of the Lead chat

> **Read this when** you change what the end of the Lead chat says while the Lead
> works: the live row, Stop, a failure with Retry, or a message that waits. **Not
> for** the tail of a plain agent chat
> ([live-state.md](../../turns/live-state.md)) or how a queued message is stored
> ([messages.md](../messages.md#one-queue)).

## The live row

While the Lead itself works, one live row sits under the last message of the
chat (`AutoLiveRowView`, placed by `useAutoLiveRow` as a tail insertion). It
says the most specific live fact and changes as the Lead works: what the Lead's
tool does (**Reading checkout.ts**, **Running pnpm test**), else **Thinking** or
**Writing the answer**, else what the phase is (**Deciding what to do next**,
**Starting agents**, **The Lead is reading the results**, a refused hand over in
the user voice). The clock is in the head. The row goes away when the next
message lands, when the tree rests, stops, waits at the limit or fails, and it
asks nothing.

- While agents run there is no live row: their rows are the live part
  (`areAgentRowsLiveOf`). The one exception is an agent whose row sits above
  your last message, because the Lead sent it more work. Then the end of the
  chat says **Waiting for Implementer**, so it never looks idle.
- The text comes from `autoLiveRowOf`: the tool and thinking phrases from
  `workingPhraseOf` and `livePhraseOf`, the phase phrases from `waitingTextOf`.
  No second phrase mapper.
- The status is said once, here. `autoDockStopOf` returns an empty sentence for
  a Lead, so the tail of the chat (`ConversationTail`) adds no second one.
- Stop is one button for the Lead and its agents (`autoDockStopOf`), in the box
  and in the menu of the head. Esc twice presses it, with **Esc again to stop**
  beside the button.
- Stop shows whenever a delegation is open, a plan that waits for approval and a
  blocked tree included (`openDelegationCountOf`). A tree stopped while the root
  was idle reads **Stopped by you** (`AutoDockLive`).
- The row follows the end of the chat while the chat is scrolled to the bottom
  (`useScrollPin` watches the content size).
- An agent on its own page says its live phrase in the same place
  (`ConversationLiveRow`), and its end line (`AutoChildEnd`) stays quiet
  meanwhile, so the page says once that it runs.

## The end of the chat

`ConversationTail` draws what is about this moment into a slot after the last
message (`data-chat-tail`, a portal from the composer, so typing never renders
the transcript): the branches with changes once the run is over, a failure with
its Retry, a stopped answer, what the agent waits for, the live row, and the
messages the Lead has not read.

- `AgentDockChanges` is one line: the row of the branch when there is one, else
  "9 files changed in 2 projects", which opens the branches. Conflicts are said
  first.
- `QueuedBubbles` draws a waiting message as a grey bubble with its state,
  **Send now**, **Edit** and **Remove**. One that was not delivered says why,
  with **Retry**.

## What runs and what stopped

What runs is said once, in the rows of the agents or in the live row of the Lead
(phrases from `autoTreeLive`). What stops the run is a card in the chat: the
limit (`LeadLimit`, [limits.md](../limits.md#at-the-limit)), which names the
agents still running when there are any, and a block with **Retry**
(`LeadRetry`). A block caused by two refused hand overs asks **No agent could
start. Try again?** with one line per reason and **Retry the request**. The
steps of the failed turn open from the **N steps** line of the chat, in the Tool
calls drawer.

- Only `deciding` reads **Deciding what to do next**. A resting tree
  (`answering`, `done`, `finished`) draws no tail and no Stop.
- A failed Stop or Retry says why in the chat, never only in the notifications.
- While Auto's turn runs, the live row speaks with the tool or thinking phrase.
  No separate strip lists running children.

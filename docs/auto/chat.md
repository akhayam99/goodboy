# The Lead chat

> **Read this when** you change the conversation page of a Lead and do not know
> which page below holds your part, or you change how the screens read a tree.
> **Not for** the page of an agent the Lead started ([children.md](children.md)),
> the Agents view ([lead-page.md](lead-page.md)) or what happens to a message you
> send ([messages.md](messages.md)).

## Pages

- [chat/page.md](chat/page.md): the head, the message box, the spend chip, the
  composer, the run's row in the Overview, **Mark done**, comments quoted at the
  top.
- [chat/agents.md](chat/agents.md): the rows of the agents, what line two says,
  the ring, tries, when a group folds, the trace of a plan or a chain.
- [chat/decisions.md](chat/decisions.md): every card that asks you something, its
  order, its keys, the line over the box.
- [chat/plan.md](chat/plan.md): the plan card and its states.
- [chat/live-row.md](chat/live-row.md): what the end of the chat says while the
  Lead works, Stop, messages that wait.

## What the screens read

The screens read the registry through the `auto-view` slice (`loadAutoTrees`).
`useAutoTrees` polls while a session has a live Auto agent or an unfinished
tree, through one shared poll per session (`startSharedPoll` in
`features/auto/useAutoTrees/sharedPoll.ts`): every 2 seconds, every 10 while the
window is hidden. The poll is the only way a window learns of a change.

## What holds for the whole chat

- A status is said once. The rows of the agents and the live row share their
  phrases (`workingPhraseOf`, `livePhraseOf`, `waitingTextOf`). Never add a second
  phrase mapper.
- A card with a border means that we need you. Everything else is plain rows.
- Every state word comes from one map (`autoTreeWordOf` for the Lead,
  `delegationCardOf` for a child).
- The text Auto builds for its own agent is never drawn.

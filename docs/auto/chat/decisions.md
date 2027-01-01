# Decisions in the chat

> **Read this when** you change a card that asks the person something in a chat:
> its shape, its order, its keys, where it shows, or the line over the box.
> **Not for** the states of the plan card ([plan.md](plan.md)) or how an answer
> is stored ([asks.md](../permissions/asks.md)).

## Decisions

Everything that asks the person has one shape, in `features/decisions`.

- `DecisionAsk` is the open card: who asks, the question, the answers, one
  filled verb. A yes or no has buttons, a choice has numbered rows and marks the
  preset one.
- `DecisionListContext` says which decision is open and how many wait. The
  others are one line each at their own place (`DecisionWaiting`), and a click
  opens that one.
- `DecisionLine` is what an answer folds to, and what a decision that is on hold
  or gone says.
- Pushes that wait in one group are one card and one entry (`waitingPushesOf`,
  `pushDecisionIdOf`). The pill over the box names only a question of an agent
  outside this run (`decisionIds`).
- `leadDecisionsOf` lists what the Lead asks: a merged branch, nothing started,
  a block with Retry, a held run, the limit, the plan, the next step, a project,
  a grant, a push. `useAskDecisions` adds the permissions and the questions of
  the Lead, of its agents and of the helpers of an agent. `useDecisionRows`
  orders them (what stops the whole run first, then the oldest; a retry comes
  right after the last ask of an agent, because that answer lets the work go
  on), opens one and places each at the time it was asked. That one list gives
  the card, the `1 of 2` and the count of the line over the box.
- A next step waits behind a plan that waits. One that revises the plan is the one
  decision, because the plan is on hold then.
- When a decision leaves the list, its line stays where it was, with the answer
  given in this window (`DecisionPast`). One that went away by itself, because
  the run went on or another window answered, leaves no line. The plan, a
  question and a permission keep a line of their own, from what is stored.
- A decision shows while the transcript still loads, and when it could not be
  read. Being sent to a question from another page opens that one, though an
  older ask waits.
- A new decision is read aloud once (`sayDecision`): who asks, the question, how
  many choices, how many wait. `useNeedsYouAnnouncement` leaves the open run to
  it.
- The keys live in one place, the decision desk (`createDecisionDesk`, rules in
  `decisionKeyActionOf`). They work only with an empty box, and only after the
  card has been in view for 800 ms (`DECISION_KEYS_AFTER_MS`), counted again
  when another decision takes its place. A number marks a row. Enter sends the
  mark, or the one main verb. Esc takes the mark away and never says no: it is a
  layer of the shared Esc stack, so a run is not armed to stop by the same
  press. A number followed by a letter becomes the start of the message.
- A push, a pull request, a deletion and money pass `isKeyAllowed={false}`:
  Enter never answers them and their button shows no key.
- An answer gives the focus back to the box, with no scroll.

### Under the agent that asks

A permission, a question or a push of an agent opens in the row of that agent
(`AgentAsks`, `PublishPushAsk`, `look="row"`), and the row says **Waits for your
answer**. The list keeps its entry with an empty node, so the count and the
order stay one.

- `askOwnersOf` says which row draws the asks of an agent: its latest
  delegation, unless a later try took over. `useAskDecisions` and the rows read
  the same map, so an ask is drawn once, and an ask with no row, such as one of
  an adopted agent, goes to the end of the chat.
- A helper asks in the row of the agent that started it (`agentRunIdsOf`). The
  card names the helper, and **Open agent** goes to its page.
- An answer folds to one line in the row while the agent works
  (`AnsweredPermission` reads the stored decision, `AnsweredQuestion` the stored
  answer). Once the agent is done the row is two lines again, and its own page
  keeps the record.
- An agent that still asks keeps its group whole and its step out of a fold
  (`useAskingAgentIds`).
- Pushes that wait together in one group are one card at the end of the group
  (`publishSlotsOf`). One push alone sits under its agent, and so does its result.
- The page of the agent draws the same cards at the end of its chat, its push
  too (`AgentPush`). There the end line of the child (`AutoChildEnd`) doesn't
  repeat that it waits.

### The line over the box

When the open decision is out of view, one line floats over the box
(`DecisionHook`, as wide as the box): what is needed, how many more wait, and an
arrow up or down. A click scrolls the card to the middle and puts the focus on
it. It takes the place of **Scroll to latest** while it shows, and it moves
neither the text nor the box.

- `useDecisionOffscreen` measures the card the desk holds, on a scroll and when
  the chat or the card changes size. `isDecisionInView` is the rule: the
  question and the buttons must both show. A card taller than the view counts
  while its buttons show.
- The same measure starts the 800 ms of the keys, so Enter never answers a card
  nobody sees.

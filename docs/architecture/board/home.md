# Home

> **Read this when** you change what Home says, which request it opens, its
> counts, the start box or Pick up where you left off. **Not for** how an answer
> waits and goes out, see [answers.md](answers.md), or when Home shows instead
> of the Board, see [home-and-drawer.md](../../navigation/home-and-drawer.md).

`HomeBriefing` reads `useHomeModel`, which holds no number of its own. The code
is in `features/home/`.

## What holds

- **One count.** What waits is `useNeedsYou`, the cards of the Board, put in
  order by `waitingOf`, without the sessions whose lane is not known yet.
- **Nothing moves by itself.** `useRequestPager` keeps the order and the open
  request. A new one joins the end. The open list keeps its height and scrolls
  inside.
- **A late read only adds at the end.** `restSentenceOf` holds back what follows
  a read that has not ended.
- **A read that failed has its own line.** Home never says that nothing waits
  while something could not be read.
- **Home writes nothing of other pages.** `useNextUpEvents` reads three days of
  events and never touches the day of the Calendar page. `homeNotes` is the one
  place it reads the reminders from.

## The two sentences

`waitingSentenceOf` and `restSentenceOf` write them from counts and hours only,
so no title can overflow them. `useSentenceRoom` measures the second one and
takes the next of `SENTENCE_ROOMS` while it passes four lines.

- What happened comes from `listWorkspaceTrace`: requests, merged links, failed
  runs and reports since a time, 200 at most. `traceOf` keeps the last step of
  each request and leaves out a failed run that still waits for you. `sinceOf`
  picks the start from the last day the person was here (`homeDays`).
- What comes next is `aheadOf`: meetings, reminders and the return of a provider
  that is out (`useProviderOutages`).

## The open request

- `SessionNeed` mounts the reads of that one session and takes what waits from
  `useOverviewModel`. `heldNeedOf` keeps what it shows until the person acts.
  `PlainQuestion` draws a question, and the other kinds use the card of the
  Overview.
- `needsOfReason` puts first the move that fits the reason, also when the
  Overview files it under Next, such as failed checks.
- **Early presses are dropped.** `usePressGuard` ignores a press that began
  before the card was shown for the time of `useSettledKey`, the hook that holds
  **Allow** too. A double click on an answer would otherwise press the next
  card.
- Drafts live in local storage, one per question (`storedQuestionDrafts`).
- Voice: the open card registers in `homeDeck`, which answers only while Home is
  on screen. The model gets the kind and the number of answers, never the text
  (`lookScreen`). `homeAloudOf` goes to the voice of the Mac, to no model and to
  no history.

## The start box and the last sessions

- `HomeStart` renders `SessionKickoff` with `fold`, so there is one form and one
  field, which never mounts again. `isStartDraftHeld` keeps it open while the
  draft holds something.
- `pickUpOf` picks the rows without those that wait above and puts an unread one
  first among those of the same age. `standingViewOf` gives the line, shared
  with the Overview. `readSessionLines` reads the lines of sessions not in
  memory in one query and loads no transcript.
- `TrackerFeed` counts new tasks whatever page shows, so Home never imports the
  reads of Tasks.

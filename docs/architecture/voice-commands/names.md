# How a spoken name becomes an id

> **Read this when** a phrase acts on the wrong session, pull request or task, a
> name is not found, or you add a kind of object a command can name. **Not for**
> how the speech engine is told your names, see
> [microphone.md](microphone.md#names-the-engine-knows), or the handles a model
> uses, see [tools.md](tools.md#handles).

`resolveSpokenArgs` in `features/commands/resolve/` is the real `ResolveArgs`.
The model only sends the words. The app reads one index per kind from the store
snapshot the step was given, scores it, and decides:

- **One match** with a clear margin over the second resolves. Two or three close
  ones stop the step with a clarify (up to three candidates, each with its
  project and last activity). With none, `nearEntriesOf` looks for a title that
  shares a rare word, by letters or by sound (`soundScoreOf`), and the step asks
  with those names (`isNear`). The fast lane reads a near name as no match. When
  none is near, the step fails in plain words ("No session matches
  "webhooks"."). The resolver never guesses between two.
- **Risk** is part of the request. A `confirm` command clarifies whenever more
  than one name matches, even when the first is far ahead.
- **Matching** folds case and accents, joins and splits words ("legger core",
  "ledgercore"), compares a phonetic key, takes a word that only sounds close
  when the name has another word that agrees, reads number words in Italian,
  English, Spanish, French and German, and knows place and lens aliases in the
  same languages. A number is tried on pull requests first.
- **A pull request** is keyed by owner and name and number
  (`northwind/ledger-core#42`). The bare name is only its label and spoken
  alias, so "ledger-core 42" clarifies when two owners have one. The resolved
  pull request keeps the mount that holds it, and its confirm card, head check,
  write and retry read that mount, never the active one.
- **"This"** (and "questa", "qui", "current") is the session on screen, read
  once when the plan starts and stored on the plan. **"That"** and "it" (also
  "that PR", "quella card", "la sua PR") are what the latest step touched, then
  the newest thing of that kind in the conversation focus (`focusValueOf`, the
  step marks `fromEarlier`), then the screen. "This" falls back to the focus
  when the screen has nothing. `{ from: "stepN" }` is the outcome of step N.
  When there is nothing to point at, the step asks instead of guessing.
- **The screen default.** An argument marked `isScreenDefault` takes the object
  on screen when the phrase names none: the session, the pull request that
  session shows, the review comment open in the drawer, the branch the session
  shows, the terminal tab in front and the file open in the file drawer. The
  workspace is the one on screen when the plan was made
  (`ScreenContext.workspaceId`), so a switch while an earlier step waits moves
  nothing. A review comment with none open is the only open one of the session,
  or a clarify.
- **What only the screen says.** An argument marked `fromScreen` takes a key of
  `ScreenContext`, read once when the phrase starts and kept on the plan. The
  model never sees it and can't fill it. `list.ask` uses it for the Slack thread
  or the mail that is open (`askKeyOnScreenOf`). The page on screen puts its own
  press in `openAsks` (`useOpenAsk`), and the command calls the one with that
  key. So a spoken question has the limits of a typed one, and a thread left in
  the meantime gets a refusal, never the next thread. `list.look` does the same
  for a thread, with the key of `lookKeyOf`. `pre` also gets what was said, so
  both refuse when the person names the other kind (`openKindSaidOf`), such as
  "this mail" with a thread open. Both listen right after the verb. `list.look`
  then listens in the whole sentence, and `list.ask` doesn't, since a question
  can name a mail.
- **A branch action that pushes, closes or deletes** reads the git status again
  when you say yes and refuses when it changed since the card.
- **Settings keys, models and lenses** come from the `choices` the command
  declares for the argument, so a command that takes one must declare them.
- A spoken ordinal ("la prima", "the second one", "2") is read by `ordinalOf`.

Two cases are easy to get wrong:

- When the focus and the screen disagree on "it", `askEarlierOrScreen` asks
  first for a confirm step. Tied matches come newest activity first
  (`decideMatches`).
- "This Lead" and "the other Lead" are read from `shownLeadIdOf`
  (`pointedLeadOf`). `isNamedApart` wants a session named as a place, outside
  the words of the goal, before work may start there without a yes.

A test uses `resolveArgsDouble` and `voiceTestKit` in `src/test/storyHarness/`,
or `northwindFixture` there for the real resolver.

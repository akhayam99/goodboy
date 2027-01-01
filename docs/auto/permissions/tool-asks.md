# When an agent may not run a tool

> **Read this when** you change what happens after an agent of a Lead asks for a
> tool: how long the Lead waits, which asks close by themselves, which reads
> share a card. **Not for** the commands a job holds
> ([tools.md](../roles/tools.md)) or an agent with no Lead
> ([concepts/permissions.md](../../concepts/permissions.md)).

## The ask and its card

A child that meets a tool it may not run asks, and its ask waits as one card in
**Needs you** with the child's other asks.

## The Lead waits for the answer

While a settled child has an open ask (`openAsksOf`), its results row is held
(`holdForAsks`): it is not delivered, it counts as open work and the phase stays
`waiting`. A message of the person still wakes the Lead. Its digest then says
which command waits, and `openAskRefusalOf` refuses a `retryOf` or a `replaces`
of that child. `finish` is refused too. The answer, yes or no, continues the
same child (`continueChild`). One transaction starts it, drops the held row and
declines every proposal that would have done the same work (`proposalsOver`). It
also takes a `blocked` tree out of its block. In a window that does not own the
tree the answer is stored and the owner starts the child.

The Lead is held only while the card can be drawn. `readRunAsks` reads both from
the database, so a restart changes nothing: the agent row is still `running`,
and its last run has an undecided ask. A run that failed, was stopped or was
tried again without asking holds nothing. When a run ends in an error,
`finishAttempt` moves the work to another provider or returns it to the Lead,
and `closeLeftAsks` closes its asks.

An answer that finds the folder of the child gone closes the ask too
(`isPlaceLost`). While the folder can still come back, a yes keeps the card and
offers the restore, and a no closes it.

When the Lead lets the child go or the tree stops, `retireAsks` closes the ask,
and no ask dies unseen.

## What each ask is told

`childAskVerdictOf` (`packages/core/src/auto/childAskVerdictOf.ts`) sorts each
open ask by the job that asked:

1. The job's own grants cover it. `childAskVerdictOf` reads the very list
   `roleToolFlagsOf` gives the turn (`bashGrantMatches` is the one matcher), so
   covered means the grant list holds it and no deny does. Each grant of `git`
   also exists as `git -C <mount root> <verb>` for every mount of the session,
   never for another path. Never covered: a push, a command chained with another,
   `git worktree`, and `git -C` on any path that is not a mount.
   A `gh api graphql` ask gets the bridge reads (`query github pr`,
   `pr-checks`, `pr-comments`) as its fact line.
2. A read outside the mounts (read, grep, glob of an absolute path the mounts do
   not hold), for any path except a key or `.env` file.
3. Anything else.

Nothing here runs the command: the ask ends as a `deny` made by `engine`, and no
ask is ever marked allowed or granted. For 1, 2 and the graphql line the Lead
gets one app fact line that says the command was not run, why, and to continue
the agent. For 3 the fact line carries the exact command and says it was denied
(a `noted` row, `joinKey` `ask-denied:<id>`), so a force push is carded or
handed over, never lost. The level does not change this check.

## No ask waits for a yes that can't work

When a child's turn ends, `refuseHopelessAsks` closes at once every ask that
`hopelessAskFactOf` (`packages/core/src/auto/hopelessAskFactOf.ts`) knows no yes
can serve: a command its job denies, a command outside the grants of a job that
only has grants, or a file change of a job that changes no file. A chained
command is read part by part, and the fact line names the part that stopped it.
A `query mount fork`, `switch` or `attach` sends the Lead to its own mount
block. The line reaches the Lead in the wake of that child. It only ever
refuses, so a push, a merge, a delete and a path outside the mounts are as
strict as before.

## When an ask closes

An ask closes when its agent is stopped, let go by the Lead, or a later attempt
took its work (`isAskTakenOver`). A proposal that waits for a yes takes nothing
over. A no to a closed ask passes in silence; a yes says that the request is
already closed. Once the closed ask is saved and the turn has settled,
`refreshClosedAsks` reads the agent again here and in the other windows, so it
stops showing as waiting for a permission.

## One card for the same request

Reads of one folder by one agent, and the very same command asked twice, are one
card with one answer (`sameAskKeyOf`). The card lists every file. A key or an
`.env` file, a command that differs and a request kept only in part stay on
their own. A saved rule also answers the open asks of that agent that it covers,
never a chained command, and a yes never a key or an `.env` file
(`answerCoveredAsks`, `isSecretPath`). In later turns the provider applies a
saved read rule, and there it covers every file of that folder, a key and an
`.env` too. The app's own `query` tool can't be forbidden from a card, because
every agent reads through it.

# Team reader

> **Read this when** you change how Goodboy reads Slack for Team, how fast it
> may ask, or how it notes what an agent posts. **Not for** what a row is
> ([team-rows.md](team-rows.md)) or what an agent may ask for
> ([query-bridge.md](../query-bridge.md)).

One task per person on one Slack reads for every window
(`apps/desktop/src-tauri/src/slack/reader.rs`). It lives in the main process and
keeps what it read in memory. It writes nothing: the page saves how far it got.

## What a window does

`teamReader` (`apps/desktop/src/features/team/teamReader.ts`) is the door.

- `watch` says which workspace the window shows. The answer is the person of
  `auth.test`, never the one in the config. The key of an app is refused. The
  first ask starts the reader, so nothing reads Slack before that.
- `onChanged` hears `slack-changed` with a revision, then `snapshot` gives that
  channel. Revisions only grow in one run of the app: drop an older one.
- `openThread` names the thread on screen. It is read at once, then again with
  the ones that wait. When it can't be read, `threadFailures` of the snapshot
  holds the kind of the error, `not_found` when Slack says the thread is gone,
  until the thread is read or closed.
- Call `watch` again after the followed channels change. Without it the change
  arrives with the next pass. The same call reads a channel that failed at once.
- `lookAtTeamAgain` in the store starts the watch of a window over: a new key,
  **Retry** with nothing read yet, and each try after a failure go through it.

A closed window takes its workspace and its thread away. With no window left the
reader stops before its next call. The channel it was reading is read again when
a window comes back.

## What a pass reads

A pass starts every minute while a window is in front, every five when none is.

- **The first time** (`read_ts` missing or `0`): the newest 200 messages of each
  channel with `conversations.info` beside them, then the threads that moved in
  the last seven days, newest first. When that pass was cut (`start_ts` is there,
  `read_ts` is `0`), the next start goes back to `start_ts`, and takes the threads
  that moved from seven days before it.
- **Every later start**: `conversations.info` once for each channel, because only
  Slack knows what was read elsewhere. Back in pages of 999 until `read_ts` or 90 days, then
  the threads with a `later` or `waiting` mark by their own id, then the ones that
  moved after `read_ts`, oldest first.
- **While it runs**: the newest 200 again, then each thread that moved. A channel
  with a message in the last day goes every minute, the others every ten. Ten
  held threads are read again in each pass, the one read longest ago first,
  because a reaction does not move `latest_reply`.

A page counts only when it is whole, so a failure leaves the channel as it was.
`repliesReadTo` stops before the oldest thread still to read, and it is empty
until the first pass of that channel is over. Save it as `read_ts` and a quit at
any point loses nothing.

`failure` is the kind of the error (`auth`, `not_found`, `scope`, `blocked`), never
a sentence. `readAt` is empty until the channel was read once: start no channel
before that.

## What a key may read

The rights come from the `x-oauth-scopes` header of `auth.test` and live in
memory (`slack/rights.rs`). With no header, or half of a permission, the key
reads public channels only. `missing_scope` closes that one room.

- A followed private channel is read like a public one. Without the right it is
  listed with its kind and no messages.
- Direct messages need no choice. A first pass asks each one once at a slow
  pace, and `talksRead` says how far it is. Then the ones with a message in the
  last seven days go every minute, the others every 30. They have a share of the
  pace of their own, so hundreds of them never slow a followed channel.
- With `isToldWhenNamed` on, the other public channels I joined get one history
  call every 30 minutes (`slack/reader/look.rs`). It looks for my name in the
  page and in threads that moved. A thread with my name is held, the rest of the
  text is dropped at once. A thread that did not answer, or that got an error of
  Slack's own such as `internal_error`, is asked again at the next pass. One that
  Slack says is gone is let go.
- The groups I am in come from `usergroups.list`.

A reply to a talk is posted with no `thread_ts`.

## What a key may write

`canReply` and `canReact` have three values: yes, no and not known, when Slack
sends no scopes header. Never draw not known as no. They belong to the key of
the workspace, not to the person, because two workspaces may hold two keys of
one person. `watch` learns them (`PersonReader::learn`), so a key connected
again counts at once, and a change is told to every window with an empty
channel id. Another key with the same rights is a change too: `keyTurn` in the
snapshot goes up, and a window frees the replies the old key held.

A write that fails keeps its own kind (`slack/write_outcome.rs`): `auth` is a
key that Slack no longer takes, `scope` is a good key with no such right, and
`blocked` is a 401 or 403 whose body is not Slack's. Something between this Mac
and Slack answered, so Slack may still have the message: treat it like a lost
answer, and look in the thread before you post again.

## Two limits, two jobs

| Limit                            | Rules                                                |
| -------------------------------- | ---------------------------------------------------- |
| `limitSlackRead` in the webview  | how many reads one window has on their way: two      |
| `Pace` in Rust (`slack/pace.rs`) | how many calls a minute, per person and Slack method |

The pace gives 50 calls a minute to each method and 20 to `reactions.remove`. All
windows, agents and the reader share it, and two keys of one person count as one.
The reader takes at most four fifths, so a person and an agent find room.

A `Retry-After` closes that one method. A read then waits and asks once more, a
write is never sent twice. The reader waits as long as Slack says. A person or an
agent waits ten seconds in all, then hears "Slack is busy, try again in N
seconds". The clock is passed in, so no test sleeps.

## What an agent posts

A reply or a reaction of an agent is noted in `team_agent_writes` before it goes
out, because it carries the key of the person and Slack cannot tell them apart.

1. The thread is read. If it can't be read, nothing is posted.
2. The note is written. If it can't be written, nothing is posted.
3. Slack takes it: the note gets its time. Slack refuses: the note goes.
4. No answer: the note stays open.

An open note is checked at once, two minutes later, in each pass, and before the
person posts in that thread. Only the notes of the person whose key asks are
checked. The words are in memory only. After a restart the
first message of that person sent through an app is taken as the agent's. A note
whose message is not there after two minutes is deleted, so the next message of
the person counts as theirs.

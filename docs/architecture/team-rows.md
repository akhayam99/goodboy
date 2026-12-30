# Team rows

> **Read this when** you change what waits for a person in Slack: who counts
> as someone, what is new, where a row goes, or what the reader of Slack hands
> over. **Not for** what the page shows
> ([team.md](../features/team.md)), the tables ([architecture.md](../architecture.md)) or how
> a message is drawn ([traps/ui.md](../traps/ui.md)).

Every row and every number of Team comes from the pure functions in
`apps/desktop/src/features/team/rows/`. They take what Slack said
(`TeamSnapshot`), what the database keeps (`team_marks`, `team_channels`,
`team_agent_writes`) and the hour, and they write nothing. `teamRowsOf` is the
door. `teamWaitingOf` gives the one count, `teamChannelsOf` the channels.

## Words

- **Time**: a time compared with Slack is a `ts` Slack gave, as text. The clock
  of the Mac only says how old a thing is (7 and 90 days) and if Later is over.
- **Mine**: a message or a reaction with the user id of `auth.test`, never the
  one in the config, that is not in `team_agent_writes`. With an empty id
  nothing is mine.
- **Touch**: my newest message, or the message with my newest reaction other
  than `eyes`. A reaction has no time, so it takes the one of its message.
- **Someone**: a person who is not me. A robot gives no reason and never ends
  Later. Slackbot and a deleted message count as robots.
- **Reason**: the newest message of someone that names me or a group of mine, or
  the first answer of each person after a message in my name, an agent's
  included. An answer I have not touched stays a reason when an agent answers
  after it. In a direct message every message of someone is a reason.
- **Talk**: a direct message, with one person or a few. What is written outside
  a thread is one conversation, with `0` as its `threadTs` (`TEAM_TALK`). A
  thread inside a talk is a row of its own.
- **Found**: a channel I don't follow, in the snapshot only for a thread that
  names me. It gives that row and nothing else: no count, no name in the list.

## What is new

A row is new when its newest message by others is newer than
`teamReadUpToOf` and less than 90 days old. That is the latest of: what Slack
says I read of the thread, the `seen` and `done` marks, my newest message or
reaction (`eyes` too), what Slack says I read of the channel (for the first
message only) and the start of the channel.

An agent posts with my key, so Slack may move my read time to its message. A
read time that is exactly an agent's message is replaced by the `read_ts` of
that write, again and again until it is really mine (`teamOwnReadOf`).

Slack says how far I read a thread only with the thread itself. That time is
saved as `seen` when it is there, so a restart draws no dot for what I read in
Slack.

A channel with no row in `team_channels` starts at the newest time in the
snapshot (`teamStartTsOf`), so a first read has no dot. A talk younger than 30
days starts at `0`, because its first message is news. A found channel never
gets a row in `team_channels`, or following it later would start at `0`.

## Where a row goes

`teamPlaceOf` asks in this order:

1. `later`, its hour is ahead and nobody wrote after it: Later.
2. `later` that is over, with no touch after it: For you, as `back`. It never
   leaves by itself.
3. A reason less than 90 days old, newer than `done` and than my touch, and
   not both read and seven days old: For you.
4. Else its channel.

## What the bell is told

`tellTeamCalls` writes one notification of kind `team` for each row of For you
that is new and names me, names a group of mine or is a direct message. It runs
before the read is saved, only while `isToldWhenNamed` is on.

- The key is `team:<workspace>:<team>:<channel>:<thread>`, so a thread has one
  line in each workspace. The marks belong to the person, not to the workspace:
  a second workspace knows the news by the unread line of the first one.
- The line holds the name of the person, the channel, and the ids that open the
  thread. Never the words: the row is stored.
- `quietTeamCalls` marks the line read when the row leaves For you, when the
  thread was read here or in Slack, and when the switch or Slack goes off. Being
  on screen in the bell does not.

The bell counts what was not opened, Team counts who still waits. They differ,
and both are right.

## What the reader must give

- One `TeamMessage` per `ts`. A message that is both in the page of the channel
  and in a thread is the same reading in both places. When they differ the page
  wins.
- `threads` holds only threads whose replies were read, whole, the first message
  included. For any other thread `latestReplyTs` on the first message is enough:
  an answer known only by its time counts as somebody else's.
- `readToTs` of a thread is how far its replies were read. It can be newer than
  the last message, because a message Goodboy hides or a deleted one still moves
  it. A thread with a `readToTs` is read, whatever `replyCount` says.
- `latestReplyTs`, `lastReadTs` and `ts` are the text of Slack, never a date.
- `isRobot` is true for a message with no user or whose user is a robot in
  `users.list`. A `bot_id` alone does not say it: a person who posts with a key
  has one too.
- `text` and `fileNames` are raw. The page draws the text with
  `slackPlainTextOf`, so the emoji table loads only there.
- A number is true only when `isFirstPassOver` is true on every channel.

An agent write with no `messageTs` takes the first message in my name after
its `afterTs`. That lasts two minutes at most while Slack answers: then the
write has its time or is gone ([team-reader.md](team-reader.md)).

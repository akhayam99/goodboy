# Permission rules

> **Read this when** you change how a tool call is allowed, denied or asked
> for, how an answer reaches the agent, or how a rule matches. **Not for** the
> permission modes each provider honors
> ([../providers.md](../providers.md#permission-modes-per-cli)) or where rules
> sit among other settings ([settings.md](settings.md)).

A **permission rule** matches a tool and says **allow**, **deny** or **ask**. It
matches the whole tool or, for a command, its first words ("pnpm test"), so
approving one command never approves the rest of the shell. It can be global or on a
workspace, project or session, and the most specific rule that fits wins.

`commandToolOf` names the tools that run a command, `Bash` and `PowerShell`, and
`askedCommandOf` reads the command of a call. A rule belongs to one tool: an allow
for Bash is never an allow for PowerShell. A denied command is denied in both,
whichever one the rule names, on every system (`deny_list`).

## What a rule reaches

- Rules reach Claude only. The session's permission mode reaches every
  provider, and a mode a provider can't honor runs as a stricter one, which the
  agent's row says (`Read only · Ask first isn't available on Codex`).
- The engine audits a call after Claude ran it. The audit log records what the
  rules would have decided; what blocks a call is the permission mode and the
  tool flags the CLI receives. Your own answer is written when you give it
  (`recordPermissionDecision`): `decided_by` is `user`, the decision is allow or
  deny, and a rule you saved is the row's `rule_id`, which carries its scope. A
  once answer has no rule.
- A call denied in a run with no one watching stops the turn. The agent's row,
  its session card and the top bar's Needs you read **Needs permission** until
  you answer.
- A denied workflow step pauses the run instead of finishing with whatever the
  model wrote meanwhile.
- A glob is matched in linear time. `*` stays inside one command and does not
  cross `/`, `:`, `;`, `&`, `|`, a backtick or a line break, so `Bash(git *)`
  matches `git status` and not `git status && rm -rf ~`. Only `**` crosses them.
- A deny or ask rule for a command holds when any command of the line fits it
  (`holdsCommand`), as the CLI does. Each one is read with and without its
  redirects, `*` crosses every character, and `make *` holds for `make` alone too.
  The lines after a here-document's first are not read.
- A path is resolved before it is compared (`rulePathOf`), so `/work/a/../b` is
  `/work/b`. A Windows path is written `//c/work/...`, as the CLI compares it, and
  a rule finds it in any spelling and case. `/c/Work` is read without its case only
  in a call from Windows (`isWindows` of the engine): elsewhere it is a folder.
- A name that is no plain place of this computer (a share, a relative path, a
  stream, a part that ends in a dot) matches no allow with a path. While its tool
  has a deny on a path, the call is recorded as denied (`holdsUnplacedPath`),
  whatever the other rules say. A plain name inside the folder of the run (`src`)
  is left to the other rules (`isPlainRelativePath`).

## Answering an ask

- **Allow and continue** grants that exact call once and resumes the turn by
  itself. The "Always allow" actions (this workspace, everywhere, this session)
  write a rule and resume the same way: a command prefix for a command (the provider
  and the verb too for the app's own query tool, so one verb is allowed at a
  time, and the label drops the shell quotes), the whole tool
  for an edit, a scoped read of the folder for Read, Grep and Glob
  (`Read(//dir/**)`, the only form a read-only role keeps).
- The grant covers the act on the card and nothing more (`oncePatternText`). A
  command or a read path with none of `*`, `?`, `(`, `)`, `[`, `]`, `,`, a
  backslash or a line break has a plain text. Any other one is an exact act
  that no rule text can say. Both go through a hook that compares the whole
  text and says yes once ([permission-modes.md](../providers/permission-modes.md#an-exact-allow-on-claude)).
  An edit and a call of any other tool are named by their whole input the same
  way, so another change to the same file asks again.
- Where no rule names the call, the allow lasts until the turn ends, and the
  button, the voice and the phone say so with the same words, from `onceWordsOf`:
  "Allow reads in apps/billing until this turn ends". That is a search in a
  folder, a tool with an odd name, in Read only a command or any other tool, since
  the CLI ignores the hook there, and every tool of an ACP agent, whose turn only
  compares names (`onceLimitsOf`).
- A yes is for the agent that asked (`onceGrantOf`). If the next turn runs on
  another one, another ACP agent included, `grantsForTurnOf` drops it and the card
  asks again. For an ACP agent it covers that one title and no longer or shorter
  one.
- An agent that only reads throws away a yes for anything but a read. Its card has
  no Allow and says why (`isReadingAgentOf`).
- After an allowed edit the agent is told to make exactly that change, since
  another one asks again.
  A command call with no command or an edit with no path is never granted.
- When an act can't be allowed (`onceRefusalOf`: it names no target, or the
  session is Read only, where a hook can't allow a change), the card has no
  Allow and says in one sentence what to do instead. The phone and the voice
  command get the same sentence.
- No rule is saved for a program that can run any other, such as `bash`, `sudo`,
  `cmd`, `winpty` or `rundll32` (`RUNS_ANYTHING`), by name or by path, under any
  ending a program has on Windows (`withoutProgramEnding`), in any case. None for a program with a space in its path, for a command
  that starts by setting a variable, for words that hold a variable, a chain or a
  redirect, or with a bracket, a comma or a line break in it, since each would
  allow far more than it says (`ruleRefusalOf`). In PowerShell the whole command
  has to be plain (`isPlainPowerShell`). The card leaves out **Always allow**
  there, and the Add rule form says why. A rule saved before this stays until you
  remove it, unless it would split the CLI's list.
- When the command, the file or the folder of an ask can't be read, no rule is
  offered for it: not for the workspace, not for the session. The whole disk
  (`/`, `C:\`) counts as no folder.
- On an agent that Auto started, the grant travels with the continue into the
  retried child's start (`permissionOnceAllows`), and the answer counts as a
  retry: after `returnsPerDelegation` it is refused and the card stays with the
  reason. The decision is written once the turn is accepted, so a refused turn
  leaves the card open. A card of a run that finished, or of an agent a later
  attempt took over, is closed by the app (`retireAsks`).
- The words follow the tool (`toolClassOf`): "commands" only for a shell, "edits"
  only for an edit tool, "reads in <folder>" for Read, Grep and Glob, the tool
  name for the rest.
- Only when the turn could not resume does the card say "Stopped before your
  answer." and the dock offer a filled **Continue** (`stoppedAnswerOf`), held
  while another ask of the batch is open. A record line keeps **Continue** on an
  always allow whose turn never started (`useIsStoppedBeforeAnswer`).
- A once allow of a Read is scoped to its file: `Read(//absolute/path)`; one of a
  Grep or Glob with an absolute `path` is scoped to that folder
  (`Read(//absolute/dir/**)`). A relative file is an exact act, since the CLI
  reads `Read(notes.md)` as that name at any depth. When the call names no folder
  that can be read from it, the allow covers that whole call and nothing more. A
  PowerShell command is always an exact act, since the CLI reads `ls` and `dir` in
  a rule as one. On the
  Lead it goes through the `permissionOnceAllows` of the `user` outbox row, since
  the Lead's turn starts from the runtime, not the message.
- **Deny**, and **Deny and tell why**, answer this call only: a once decision, no
  rule, and the agent is told so it carries on another way. The session-wide ban
  is a separate overflow item, **Never allow "pnpm test" in this session**, which
  names the command prefix (the whole tool for an edit), never the bare tool.
  The prefix ends at the first redirect, so a no to `make 2>&1 | tail` is a no to
  `make`. **Always allow** is left out when a redirect cuts the prefix.

### What the card shows

`CommandToAllow` draws the request on every card that can allow one: the docked
and the inline `PermissionRequestCard`, the Overview tile (`NeedsYouPermission`)
and the asks of the Lead for a package, a protected file or a branch
(`LeadGrant`). `useCommandReading` holds what was shown and says when an answer
can allow. `allow-shows-what-runs.test.ts` lists each place that allows, so a
new one can't skip it.

- The text is the one that runs (`requestToReadOf`): the command for a shell, the
  whole input for any other tool. Nothing is trimmed. Above it stand the folder
  and the branch (`runSpotOf`). Under it one line says that a command runs
  in the background or with a timeout (`commandNoteOf`), and one in the warning
  colour that it runs outside the sandbox. A command call with a field nobody
  knows shows its whole input.
- `drawnLinesOf` cuts the text into lines as drawn, so one line of 1,200
  characters is long too. A wrapped line has a mark at its start.
- Up to 12 drawn lines show whole. A longer request shows its first 5 lines, how
  many are not shown and its last 4. No answer that allows is on the card then,
  **Always allow** and the menu included; **Deny** is. After **Show all** they
  come. Above 200 lines the text scrolls, and they come once its last line was in
  view. The scroller takes the focus then, so the keys can do it.
- **Show all** counts for one request and one text (`shownKey`). Another text in
  the same card starts again.
- Allow works 400 ms after this very request came in view, whole
  (`isSettling`). In view means it can be read: most of a short one, the end of
  one taller than the window (`useIsTextInView`). A request that waited folded, came next in its place or was
  scrolled away starts again, so a press meant for the one before allows nothing.
  A key held down never allows, and Enter allows only a request that was whole
  from the start, holds no marks and stays in the sandbox.
- Marked with their code: control characters, zero width and direction
  characters, blank signs, codes with no meaning, spaces other than the plain
  one, four combining marks or more in a row, and 24 plain spaces or more between
  two words (`commandPartsOf`). Allow is gray then. A tab is marked without a
  warning, and spaces that start or end a line are not marked. The text is always
  drawn left to right in the order it runs.
- Letters that look like other letters are **not** marked. Read the names in a
  command you don't expect.
- `turn-event.ts` keeps no input when an event is over 64 KB, only
  `TURN_EVENT_CUT_MARK`. `onceRefusalOf` and `allowWithRule` refuse such a
  request, and the card says that only a part was kept.
- By voice, `lead.allow` asks for its yes only when the request fits whole in the
  sentence or is whole and in view in that window (`isAskReadWhole`). It checks
  again after the yes. Otherwise it says to look at it.
- From a phone, an allow is refused when the phone's text isn't the text that
  runs (`phoneRequestOf`, [companion.md](../companion.md#decisions-from-the-phone)).
- An allow has no Undo: the command may have run already.

### A change to a file

An `Edit`, `Write` or `MultiEdit` is drawn as its changed lines under the path
(`editChangesOf`), not as JSON. One of another shape shows its whole input.

- A change that Changes can take back shows up to 40 changed lines, then how many
  are not shown with **Show all**, and Allow is there without it. Over a text Git
  doesn't have as it is now, Allow waits until no changed line is hidden.
- Any other change follows the rule of a command, whole first. So does every
  change until the answer came, and one whose check failed.
- `worktree_change_facts` says which it is. Changes can't take back a file outside
  the folder of the run with links followed, one Git ignores, one of `.git`, of a
  submodule or of a repository inside the folder, and a `Write` over a text that
  Git doesn't have as it is now.
- It says so too of a file that acts by itself: the settings and hooks of the
  agents, git hooks and pipelines. The list is `acts_by_itself.rs`, on top of the
  files the trust of a repository counts. It holds for a hooks folder that is not
  there yet, for the file or folder such a path links to, and for a name the disk
  reads as one of them (`as_the_disk_reads`). A script of `package.json` is
  ordinary code.
- A `Write` over a file shows the lines that go away. Where the text there can't
  be read, or may hold secrets, the card says that they aren't shown.
- Lines far from a change fold to how many stay the same. A screen reader hears
  "Added" or "Removed" before a line.

### A message while the ask is open

A message you type while the ask is open denies it with your text as the reason
(`Denied Bash. <text>`). Only a typed message (origin `operator`) does this, and
a send that never starts leaves the ask open.

- `startTurnRun` does it right before the user text, reading the asks again so
  an ask answered during the writer wait stays answered (`turnBeforeLease` keeps
  it readable while that wait shows `starting`).
- On the Lead's own ask `routeAutoUserTurn` does the same, since its confined
  turns run in default mode and a read outside its folder can ask.
- A queued message never denies. `drainAgentQueue` holds while an ask is open
  and goes on once it is answered or lapses. Before it holds it asks the
  database (`refreshAgentAsks`), so an answer or a stop from another window
  counts. Every decision and settled turn sends `agent-turn` on
  `goodboy:data-changed`, and the other windows refresh and drain.

### Pressing an answer

`usePermissionAsk` is the one hook of the docked ask, the inline ask and the
Overview tile. The pressed button shows `isBusy` at once, the other
actions are disabled, and a second press while one is in flight is ignored
(`isInFlight`). The buttons that allow show disabled for their first 400 ms
(`isAllowHeld`) instead of dropping a press silently; **Deny** works at once. A refused answer keeps
the ask with one error (a `ReportedError` is not reported twice) and a press
works again. A landed answer collapses the ask to a line such as `Allowed: gh api
graphql -f query=…` (the command on one line, clipped, or the file path). To a Lead child that is mid-turn the answer waits for the turn to settle
([auto/children.md](../auto/children.md#talking-to-a-child)).

### Several asks and owed answers

Several asks of one agent are answered in turn (the dock shows `1 of 2`). An
answer that leaves another ask open starts no turn (`askBatchAfterAnswer`); the
last one starts one turn carrying every answer (`withHeldAnswers`,
`heldOnceAllowsOf`), because `user_text` closes an open ask and an earlier send
would drop the second undecided.

An answer stays owed until a turn writes its `user_text`. If its turn was
refused (a writer timeout, say), the decisions are saved and the next turn of
any origin carries them (`resolvedAsksAtWrite`), after a reload too. The answers
read at the write are `resolvedAsks`, which the fallback and limit retries of
`recoverTurnFailure` and Retry on a failed turn (`retryAsksOf`) resend with the
once grants. If the failed attempt already called a tool, the once grants stay
behind and the card asks again (`answersLeftOf`). The answer paths and the Lead's delivered turn pass
`NO_RESOLVED_ASKS`, since their text already says it.

## The Permissions page

**Workspace › Rules › Permissions** lists the rules, adds one inline (`Add
rule`: Allow or Deny, a command prefix, this workspace or all), and shows the
last 50 decisions of the workspace's sessions from the audit log
(`permission_audit_list`).

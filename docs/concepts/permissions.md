# Permission rules

> **Read this when** you change how a tool call of any agent is allowed, denied or
> asked for, how an answer reaches the agent, or how a rule matches. **Not for**
> how a Lead waits for an ask of its agents
> ([tool-asks.md](../auto/permissions/tool-asks.md)), the permission modes each
> provider honors ([permission-modes.md](../providers/permission-modes.md)) or
> where rules sit among other settings ([settings.md](settings.md)).

A **permission rule** matches a tool and says **allow**, **deny** or **ask**. It
matches the whole tool or, for Bash, a command prefix ("pnpm test"), so
approving one command never approves the rest of Bash. It can be global or on a
workspace, project or session, and the most specific rule that fits wins.

## What a rule reaches

- A rule on a command reaches the CLI of Claude only. A deny or an ask rule also reaches
  Goodboy itself in a run, on any provider: it asks before its own push, before it opens a
  pull request and before it turns on a merge, when a rule names the command for it
  ([pushing.md](../auto/pushing.md#a-permission-rule-that-says-no)). Outside a run it stops
  an agent that asks Goodboy for the same acts
  ([rules.md](../query-bridge/rules.md#a-permission-rule-holds-a-publishing-verb)). The session's permission mode reaches every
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

## Answering an ask

- **Allow and continue** grants that exact call once and resumes the turn by
  itself. The "Always allow" actions (this workspace, everywhere, this session)
  write a rule and resume the same way: a command prefix for Bash (the provider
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
  another one asks again. A Bash call with no command or an edit with no path is never granted.
- When an act can't be allowed (`onceRefusalOf`: it names no target, or the
  session is Read only, where a hook can't allow a change), the card has no
  Allow and says in one sentence what to do instead. The phone and the voice
  command get the same sentence.
- No rule is saved for `bash`, `sh`, `zsh`, `env`, `sudo`, `xargs`, `eval`,
  `exec`, `nohup` or `time`, for a command that starts by setting a variable, or
  with a bracket, a comma or a line break in it, since each would allow far more
  than it says (`ruleRefusalOf`). The card leaves out **Always allow** there, and
  the Add rule form says why. A rule saved before this stays until you remove it,
  unless it would split the CLI's list.
- On an agent that Auto started, the grant travels with the continue into the
  retried child's start (`permissionOnceAllows`). The Lead waits for the answer
  ([tool-asks.md](../auto/permissions/tool-asks.md#the-ask-and-its-card)), and an answer
  to an open ask is never refused for too many returns. The decision is written
  once the turn is accepted, so a refused turn leaves the card open. A card of a
  run that was stopped, or of an agent a later attempt took over, is closed by the
  app (`retireAsks`).
- The words follow the tool (`toolClassOf`): "commands" only for Bash, "edits"
  only for an edit tool, "reads in <folder>" for Read, Grep and Glob, the tool
  name for the rest.
- Only when the turn could not resume does the card say "Stopped before your
  answer." and the dock offer a filled **Continue** (`stoppedAnswerOf`), held
  while another ask of the batch is open. A record line keeps **Continue** on an
  always allow whose turn never started (`useIsStoppedBeforeAnswer`).
- A once allow of a Read is scoped to its file: `Read(//absolute/path)`; one of a
  Grep or Glob with an absolute `path` is scoped to that folder
  (`Read(//absolute/dir/**)`), and without one it stays the bare tool, which a
  read-only role drops. On the
  Lead it goes through the `permissionOnceAllows` of the `user` outbox row, since
  the Lead's turn starts from the runtime, not the message.
- **Deny**, and **Deny and tell why**, answer this call only: a once decision, no
  rule, and the agent is told so it carries on another way. The session-wide ban
  is a separate overflow item, **Never allow "pnpm test" in this session**, which
  names the command prefix (the whole tool for an edit), never the bare tool.

### More pages

- [ask-card.md](permissions/ask-card.md): what the card draws, when Allow works,
  a change to a file.
- [windows.md](permissions/windows.md): two shells, paths and the rules nobody
  can save there.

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

## Where the rules are

**Workspace › Rules › Initiative** lists the rules, adds one inline (`Add
rule`: Allow or Never, a command prefix, this workspace or all), and shows the
last 50 decisions of the workspace's sessions from the audit log
(`permission_audit_list`).

A rule is for the commands an agent runs. In a run with a Lead the agents never
push: Goodboy does ([pushing.md](../auto/pushing.md)). At level 1 or 2 of **Runs with
a Lead** it always asks first, so search and Help answer "git push" with that row.

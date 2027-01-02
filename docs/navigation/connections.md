# Accounts (providers and integrations)

> **Read this when** you change the Accounts page: its rows, a provider or tool page, a key check, or a link that opens one of them. **Not for** the provider lifecycle itself ([providers.md](../providers.md)) or the sidebar around it ([surfaces.md](surfaces.md#the-sidebar)).

Accounts (`features/connections`, place id `connections`) is the page of the providers
on this Mac and the integrations of the workspace, and the one home of both. Its door is
at the foot of the sidebar, its key is `place.7`, and it answers to Providers,
Integrations and its former names in ⌘K.

## The index

- One page, no tabs: Agents, Code and tasks (for the open workspace), Calendars
  and Mail (`ConnectionsIndex`,
  `AccountsSection`). One scroll memory per workspace (`useScrollMemory`).
- The head is the title. It adds a line only when no agent is ready
  (`connectionsSubtitle`).
- One row per account, in a fixed place (`connectionGroups`, `AccountListRow`):
  logo, name, who, usage, state word, one button. Health changes the word and the
  button, never the place.
- The row opens the page of the account. The button repairs it where it is:
  **Update** runs the update of the agent, **Sign in** opens its sign in,
  **Renew** opens the connect frame under the row. A failed update keeps the button
  and says so under the row.
- **Add an agent** opens `AddProviderGrid` in the page: first the agents found on
  this Mac and not signed in, then four kinds that open one at a time,
  each with its tiles by the alphabet (`addTilesOf`). It is open by itself when no agent is ready.
- **Also connects to** lists the tools that aren't connected (`AlsoConnects`). A
  press opens the connect frame in the page.
- With no workspace open, Code and tasks says how to get one.
- The word of a row and the word in a provider page's head both come from
  `connectionStateOf`, which takes a tool's word from `toolStateOf`, the same
  word the tool page's head shows.
- A calendar and a mailbox read Connected only while the last read of them worked.
  - A mailbox whose password the server refused reads **Password refused** in red.
    **Connect again** opens the guide of Mail under the row, with the address filled
    in (`MailReconnect`). **Close** puts the draft away.
  - A mailbox that needs the person for another reason reads **Can't read it**, and the
    open row says why. One that Mail tries again by itself stays Connected
    (`mailStateOf`, `isMailTriedSoon`).
  - A calendar that failed reads **Couldn't read it**, with **Retry**. One that lost
    the access of the system reads **Access is off**, with **Reconnect** under the row
    (`calendarStateOf`).
  - The row knows what Mail and Calendar last read. It checks nothing by itself.
- A tool connects through [the connect frame](connect-frame.md).
- Only workspace bindings count as connected tools, on the index, the door and
  the tool page alike (`workspaceBindingsOf`).
- GitHub signs in through its own tool ([the connect frame](connect-frame.md#github-signs-in-by-itself)). It has no key: whether it is connected comes from `isGithubConnected`
  alone.
- Calendars lists the connected calendars and the ways to add one
  (`CalendarAccounts`, built from the calendar connect parts). A row opens its
  calendars under it. The Calendar page still asks right there when none is
  connected ([calendar.md](../features/calendar.md#your-day-and-your-week)).
- A mailbox row opens its settings under it (`MailRows`). With none
  connected the section offers to connect one (`MailAccounts`).

## Key checks

- Each key check lives in memory in the store, one entry per key with its time
  (`integrationKeyChecks`, written by `checkIntegrationKey`, latest only).
- A check asks the host with the saved key, through the same validate command
  Connect uses (`verifyKey` with no typed key). The host's no
  (`failureKind` `bad_credentials`) reads Key refused in red, like Key missing,
  and the page offers a new key in place.
- Nothing else blames the key. No network, a timeout, a rate limit or an error
  of the host keeps the last answer. The row then reads Couldn't check, with the
  time it last worked (`failedAt`, written by `noteKeySilence`). A key no host has answered for reads Not
  checked, never Works.
- The index checks every key of the workspace at most once a minute unless its
  refresh forces it (`checkTools`).
- A token with an end date turns amber a week before, on its row and on the
  Accounts door, before any check (`toolStateOf`, `toolEndsAtOf`). Only GitLab says
  the date. An account saved before the date was kept reads it with the next check
  (`refreshViewerIdentity`).
- A failed check keeps the last answer and shows the error on the refresh
  button. That error is the newest check of the workspace it names
  (`toolCheckErrors`, latest only per workspace): Refresh clears it once the
  check answers, and a late check of another workspace never shows.

## Detail pages

A row pushes its detail page through `openConnection`:

- studio focus `{ kind: 'provider', provider }`, with the install or sign in
  step, or `{ kind: 'tool', tool }` (`IntegrationDetail`);
- under one back button that reads Back to Accounts;
- the button and Esc go back to the index, at the
  scroll it had (`useScrollMemory`), and the door always lands on the index.

An agent's page has its usage, its monthly limit (`MonthlyLimit`, the same
`CapEditor` as Impact, one value for every workspace), its models and its account.

The tool page says what the tool does in the workspace, one row per use with
its count and a link to Tasks. The counts are the open records Tasks last
loaded (`toolUseCountsOf`, read through `selectToolUseCount`); nothing shows
before Tasks loaded them. A tool whose key is missing reads Paused.

A missing or bad key is renewed in place: **Renew** opens
[the connect frame](connect-frame.md) at the top of the page. The new key takes the
keychain slot of the binding and the binding is kept (`saveToolConnection`). A key
check asked before the save is dropped. A key of somebody else gets its own slot,
after the person picks it.

## Links into Connections

Every link to a provider or a tool, from a notification, an error, the usage
chips or ⌘K (`connectionPaletteEntries`), opens its page through
`openConnection`, as a link that stacks. Settings has no providers or tools
scope (`SettingsStudioScope` is home, app, workspace), and the Settings rail has
no row to Accounts: Search or run answers Providers and Integrations with
Accounts.

Old links keep working:

- a stored notification action on scope providers or tools opens Accounts
  (`mapRecoveryAction`);
- a restored window on a provider or tool page lands on its Accounts page
  (`withoutRemovedPages`);
- a remembered Settings page lands on This Mac, Look and alerts, or on This
  workspace, Models for the old Models page (`resolveSettingsFocus`).

The saved window layout is the one place the old scopes stay: it stores an
Accounts page as the Settings provider or tools page 0.36 opens
(`storedStudioOf`), and restore folds it back. The Calendar place itself is
never saved, since the previous release has no such page: a restored window
opens the place behind it.

## Tests

- `settings-has-no-connection-scopes.test.ts` keeps new code from opening
  Settings on the providers or tools scopes.

# Connections

> **Read this when** you change the Connections page: its tiles, a provider or tool page, a key check, or a link that opens one of them. **Not for** the provider lifecycle itself ([providers.md](../providers.md)) or the places rail around it ([surfaces.md](surfaces.md#the-places-rail)).

Connections (`features/connections`) is the page of the providers on this Mac
and the integrations of the workspace. It sits after Chat on the places rail,
reads Connect there, has no shortcut and answers to Providers and Integrations
in ⌘K. It is the one home of providers and integrations.

## The index

- Three tabs, Providers, Calendar and Integrations (`ACCOUNTS_TABS`). The tab
  lives in `ConnectionsFocusView`, so it survives a detail page: a provider page
  comes back to Providers and a tool page to Integrations. Each tab keeps its
  own scroll (`useScrollMemory`, keyed by workspace and tab).
- The head is the title and the tabs. It adds a line only when no provider is
  ready (`connectionsSubtitle`).
- One tile per provider and integration that is set up, in a fixed order
  (`connectionGroups`), and under them an Add a provider section of compact tiles by domain
  (Coding agents, Model APIs, Cloud platforms, Local models; a group with no addable tile is hidden, and Cloud platforms is empty until a native adapter exists), each a logo, a name
  and Add (`AddProviderGrid`, `addTilesOf`). Add turns a preset tile into its
  setup with Check connection. Integrations keep a Not set up group 32 with the
  verb that sets it up (`ConnectionTile`, `SetupTile`).
- Health changes a tile's word and border, never its place.
- The tile word and the word in a provider page's head both come from
  `connectionStateOf`, which takes a tool's word from `toolStateOf`, the same
  word the tool page's head shows.
- A tool connects through [the connect frame](connect-frame.md). The tools that
  don't use it yet keep `ConnectForm`, which says in its footer that the key is
  kept in the keychain.
- Only workspace bindings count as connected tools, on the index, the door and
  the tool page alike (`workspaceBindingsOf`).
- GitHub signs in through its own tool ([the connect frame](connect-frame.md#github-signs-in-by-itself)). It has no key: whether it is connected comes from `isGithubConnected`
  alone.
- The Calendar tab lists the connected calendars and the ways to add one
  (`CalendarAccounts`, built from the calendar connect parts). The Calendar
  page still asks right there when none is connected
  ([calendar.md](../features/calendar.md#your-day-and-your-week)).

## Key checks

- Each key check lives in memory in the store, one entry per key with its time
  (`integrationKeyChecks`, written by `checkIntegrationKey`, latest only).
- A check asks the host with the saved key, through the same validate command
  Connect uses (`verifyKey` with no typed key). The host's no
  (`failureKind` `bad_credentials`) reads Key refused in red, like Key missing,
  and the page offers a new key in place.
- Nothing else blames the key. No network, a timeout, a rate limit or an error
  of the host keeps the last answer. A key no host has answered for reads Not
  checked, never Connected.
- Replace key names the reason of a failure through `keyFailureLineOf`.
- The index checks every key of the workspace at most once a minute unless its
  refresh forces it (`checkTools`).
- A failed check keeps the last answer and shows the error on the refresh
  button. That error is the newest check of the workspace it names
  (`toolCheckErrors`, latest only per workspace): Refresh clears it once the
  check answers, and a late check of another workspace never shows.

## Detail pages

A tile, or a Not set up row, pushes its detail page through `openConnection`:

- studio focus `{ kind: 'provider', provider }`, with the install or sign in
  step, or `{ kind: 'tool', tool }` (`IntegrationDetail`);
- under one back button that reads Back to Accounts;
- the button and Esc go back to the index, on the tab of the page and at the
  scroll it had (`useScrollMemory`), and the door always lands on the index.

The tool page says what the tool does in the workspace, one row per use with
its count and a link to Tasks. The counts are the open records Tasks last
loaded (`toolUseCountsOf`, read through `selectToolUseCount`); nothing shows
before Tasks loaded them. A tool whose key is missing reads Paused.

A missing or bad key is renewed in place, with **Renew**. GitLab opens [the
connect frame](connect-frame.md). The other tools ask for the new key
(`replaceIntegrationKey`):

1. The host checks the new key first.
2. The keychain slot of the binding is rewritten, and the binding is kept.
3. A key check asked while the new key was checked is dropped once it is saved.

## Links into Connections

Every link to a provider or a tool, from a notification, an error, the usage
chips or ⌘K (`connectionPaletteEntries`), opens its page through
`openConnection`, as a link that stacks. Settings has no providers or tools
scope (`SettingsStudioScope` is home, app, workspace), and the Settings rail has
no row to Connections: Search or run answers Providers and Integrations with
Go to Connections (`settingsPaletteEntries`).

Old links keep working:

- a stored notification action on scope providers or tools opens Connections
  (`mapRecoveryAction`);
- a restored window on a provider or tool page lands on its Connections page
  (`withoutRemovedPages`);
- a remembered Settings page lands on This Mac, Look and alerts, or on This
  workspace, Models for the old Models page (`resolveSettingsFocus`).

The saved window layout is the one place the old scopes stay: it stores a
Connections page as the Settings provider or tools page 0.36 opens
(`storedStudioOf`), and restore folds it back. The Calendar place itself is
never saved, since the previous release has no such page: a restored window
opens the place behind it.

## Tests

- `settings-has-no-connection-scopes.test.ts` keeps new code from opening
  Settings on the providers or tools scopes.

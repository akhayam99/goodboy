# The top bar

> **Read this when** you change what the top bar shows: the arrows, the command center, Now, the provider rings, the bell, the workspace switcher, or how the bar behaves in a narrow window. **Not for** the tools, see [session-tools.md](../session-tools.md), or the sidebar, see [surfaces.md](../surfaces.md#the-sidebar).

The bar says what is happening now. Every chip opens the home of its number: Now ends
on Monitoring, a provider opens its page in Accounts, the bell its own popover. A bar
drawn in the chrome is always a provider window; money is always a figure.

## Frame

- `AppTopBar` is one row, a three column grid with equal sides, so the centre group is
  truly centred on the window. When the right group outgrows its column the grid grows
  it, never clips it, and the left column shrinks first.
- On macOS the traffic lights sit inside the bar (`--titlebar-inset`, 0 in full screen
  and on other systems). The bar is a deep drag region: any spot that is not a control
  moves the window, a double click zooms it, and controls never drag.
- Left: the sidebar toggle (⌘B, `sessions.toggle`). While the sidebar is hidden the
  workspace tile (`CompactWorkspace`) and a compact New session (`CompactNewSession`)
  follow it, so neither action is ever lost.
- Centre: Back, Forward, the command center, the listen button where talking is offered,
  the pen for notes.
- Right: Now, the provider rings, the theme switch, the glass switch and the bell, last
  in the corner. Both switches are in Settings and in Search or run too.

There is no storage chip: a control that appears at a threshold breaks the model, and
"Free 7 GB" read as free disk. "N GB can go" lives on the Storage row of Settings.

## Movement and the command center

- `Back` and `Forward` name their destination in the label and the tooltip, with the
  session on a second line. They are dimmed, with the reason, on an empty history, and
  open the last 12 entries on right click or a hold.
- The command center opens the palette and shows ⌘K; it never takes typing.

## Chat

- The door opens the chat you had open last in this workspace (`lastChatByWorkspace`,
  memory only, `selectChatDoor`), else the most recent by activity, else a new chat.
  After New chat it opens a new one until you pick a chat again. The sidebar and the
  palette share the rule.
- Archiving or deleting the open chat lands on the next most recent one.
- **Start** in a chat's Start work from chat panel creates the session, and **Add to
  session** picks one. Both call `openStartRun` with the brief, which pushes that
  session's Runs and fills the start form: nothing starts until Start. Back returns to
  the chat because `captureLocation` keeps `appStudio`.

## Now

One button carries what is live (`NowChip`): a dot with the number of sessions and
scripts running, and the clock of a transcript while one records. At rest it draws a
faint ring and no word.

- Running and scripts come from `deriveSessionStage` through `useNowSessions`, so a
  running session that needs you does not count as running. The tooltip names the unit
  ("2 sessions running, 1 script running").
- A live transcript is a segment of this one button, never a new pill
  (`useNowRecording`).
- The popover groups Transcribing, Running, Scripts and This Mac, draws no empty group,
  and says so when nothing runs. A session row opens what it needs (`attentionPlace`)
  and its hover card after the pointer rests; a script row opens its output.
- The ports row (`NowThisMacGroup`) counts `monitoringSignalOf`, the function of the
  Monitoring tool, and opens Monitoring. A second row says the worst alert of
  `monitoringAttentionOf`. Both are absent until the first scan.
- The iPhone row (`IphoneEntry`) shows the link state from `useCompanionLink`.

Sessions that need you are not in Now: the Board door carries the count. Needs you
counts three units, and each tooltip names its own: sessions ("2 sessions need you") on
the Board door, the dock badge and Search or run; questions ("3 questions") in the
Needs you list of the session Overview; items ("4 items need you") on the Overview card
and the Runs group. The bell is unchanged.

## The provider rings

`ProvidersChip` draws one logo for every connected provider, in the provider order, and
no text.

- `useLimitsChips` reads `selectLimitsChips`, which keeps a provider that reports no
  limits with the state `none`. `gaugeChipsOf` keeps six rings, a provider that is out
  first, and "+N" for the rest.
- `ProviderGauge` hands the `UsageGauge` primitive its share and its tone from
  `windowTone`: neutral, warning from `LIMITS_WARNING_FRACTION`, danger when the
  provider is out. A provider that reports no usage keeps an empty neutral ring.
- A provider with no brand logo (`hasBrandLogo` in `PROVIDER_FLAGS`) shows its initial
  through `ProviderMark`. Each ring has an `aria-label` from `usageRingLabelOf`.
- The popover lists only providers (`ProviderRow`), one line per window from
  `usageWindowFactsOf`. A row opens that provider's page in Accounts
  (`openProviderUsage`). With no provider connected the button is one **Connect a
  provider** icon.
- `app/components/ProvidersMenu` is another menu and not a door: it changes the provider
  order in place, on the same `ProviderPolicyList` as the Models page
  (`setProviderPolicy`). It holds no usage figure and reads the cached providers without
  refreshing them.

## The bell

Its unread count is `notificationBadgeOf`, drawn like a tab count, in the warning tone
when an unread item carries an action. It opens the notification popover and stays
pressed while Notifications is open ([studios.md](../studios.md#notifications)).

## Narrow widths

The bar is an `@container/topbar` and degrades on its own width, never the viewport, so
app zoom acts like a narrow window.

1. Below `chrome-wide` the command center narrows. The footer bar is its own
   `@container/footer` and drops the names of the tools at the same tier.
2. Below `chrome-labels` the command center becomes an icon with ⌘K, and the signal
   words (`running`) drop. Counts, dots and glyphs stay, their tooltips carrying the
   words.

The traffic lights, the arrows, the command center, Now, the bell and the tools never
hide. `chrome-labels` sits below the minimum window, so words only drop under zoom.

## The workspace switcher

`WorkspaceIdentityRow` is mounted once: the name at the top of the sidebar, or its tile
in the bar while the sidebar is hidden. A press or ⌘O opens its one popover.

- **It holds workspaces only** (`WorkspaceSwitcher`): this one with a tick, the others
  by last use, the disconnected with `Reconnect`, then **New workspace** and **Workspace
  settings**.
- A row says what waits there in words with the yellow dot, or `In another window`, or
  `New activity` (`workspaceWaitOf`). The dot on the name reads the same count
  (`useAttentionElsewhere`), which the database answers for a workspace that was never
  opened here. A disconnected workspace never counts, since nobody can answer there.
- **Keys** (`useSwitcherFocus`): the focus starts on the workspace used last, or in the
  search field, which shows from seven workspaces up. Typing searches by name and folder
  path at any size. Enter opens, ⌘Enter opens a new window, Escape closes and gives the
  focus back.
- Opening over running agents asks first, under the row: the primary keeps them going in
  a new window, **Stop them and switch** stops them and opens here.

### Projects behind

- They show on the Projects tab of the Workspace page, on the one list of projects
  (`ProjectLinkList`), never as a second list. A row carries its state, **Pull** or
  **Retry**, and the reason under it when a pull can't do it (`RepoStateMark`,
  `RepoStateAction`, `RepoStateNote`, `useRepoStatus`). The projects that need something
  come first in their group (`repoAttentionRankOf`).
- Beside the **Workspace** row sits a button of its own (`RepoPullBadge`), named "N
  repositories behind" (`repoEntryFactsOf`), that opens the pull list. The row itself
  always opens the page. With the sidebar hidden the button sits in the top bar.
- A pull goes on after the list closes, and a failure then turns the count amber and
  writes one bell line (`reportPullFailures`).
- The background check is `useRepoDivergenceCheck` over `checkRepoDivergence`, mounted
  by `FolderGitWatch`.

## Theme

The bar's switch flips light and dark. The three-way choice with System is in Settings,
Look and alerts, and the palette answers **Theme**. All call `switchTheme({ to })` in
`shared/lib/theme.ts`, the only writer, and the swap is one paint
(`theme-switch-is-one-paint`). No shortcut is bound to it.

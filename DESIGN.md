# Goodboy: Design

> **Read this when** you're judging whether a screen or flow is right, against the three questions. **Not for** concrete tokens and primitives (`packages/ui/DESIGN-SYSTEM.md`), Tailwind mechanics (`docs/styling.md`), or nav structure (`docs/navigation.md`).

This file says how Goodboy should look and read. These are rules, not
suggestions. When a screen feels off, it has broken one of them. The
primitives, tokens and visual building blocks that carry these rules live in
[packages/ui/DESIGN-SYSTEM.md](./packages/ui/DESIGN-SYSTEM.md).

## The three questions

Every work item must answer **what do I see, what can I do to it, where does it
take me next**. If it does not, it is rejected. The non-coder view matters as
much as the coder view. A release must not break the path where a PM
understands the same task without ever seeing a raw diff.

## The editorial line

Goodboy is a professional developer tool. It is intentional, fast and
opinionated, and dense without being noisy. Playfulness has a place: the
splash, onboarding and the marketing site. The working screens are not playful.
Each surface has one register (one tone of voice and look). The other register
only adds texture.

### Register taxonomy

There are four registers. They share **one** primitive family and **one** tone
vocabulary. They differ only in density grade, layout, and which internals they
show:

- **Dashboard**: metric tiles. Totals you read at a glance, no drill-in.
- **Board**: the stage board, the runs board, columns and lanes. Built for
  scanning. You select a card to navigate.
- **Reading-surface**: chat transcript, plans, PR body. Comfortable density.
  It is a destination you reach from a card.
- **Devtool**: diff hunks, terminal, raw tool JSON. The deepest drill-in. It
  is monospace, and you never land in it by default.

Conversation reads as conversation. Tool calls read as a devtool. Never let the
two share the same look.

## Voice & copy

- **Speak the domain language.** Agent, session, workspace, workflow, plan. No
  synonyms, no aliases. Internal words (a mount as a noun, spawn, cluster, lens, studio,
  handoff, materialize) never reach the screen: the table of what the screen
  says instead lives in [docs/concepts.md](./docs/concepts.md) → Vocabulary
  rules.
- [docs/tone-of-voice.md](./docs/tone-of-voice.md) owns the language of
  product copy. [CONVENTIONS.md](./CONVENTIONS.md) owns the language of the
  repository.
- **An action label is a verb and an object in the developer's words**
  (Rebase on main, Merge pull request, Discard changes), never a metaphor, and a
  copy action exists only where the content is not already selectable. The rule
  and its guard are in [docs/concepts.md](./docs/concepts.md) → Vocabulary rules.
- **Terse and direct.** Labels are nouns or verbs, not sentences. Help text
  must earn its place, or it is cut. No exclamation marks, no cheerleading.
- **Sentence case** for buttons, headings, menu items. Never Title Case, never
  ALL CAPS except tiny eyebrow labels.
- **Say what a thing does, not how it feels.** "No plans yet" beats "Looks
  empty in here!".

## Density

Density is a graded token. Each register gets one grade. Never guess it per
surface.

**Chrome pays rent.** Chrome is the frame around the content: bars, headers,
toolbars. Above a session pane there is one chrome row and a hairline, and
nothing else. No workspace bar, no pane header band, no lens toolbar. If a band
only repeats what the pane already says, cut it.

## Readability

**Every text in the app is written and set to be read.** Density applies to
chrome and metadata, never to prose. The bar is the same whether a human or a
model wrote the text.

- **Measure beats width.** Measure is the line length. Prose sits in 45 to 75
  characters. A pane is not a measure. Limit the column width, do not stretch
  the paragraph.
- **Structure is not decoration.** A body longer than a few lines has
  headings, short paragraphs and lists that follow what it says.
- **Prose is rendered, never dumped.** Source syntax (fences, heading hashes,
  HTML comments, marker tags) never shows up on screen as text, anywhere.
- **Rhythm follows the register.** Prose set at scanning density is a defect.
- **Generated text has a contract.** When a model writes something for the
  user to read, its prompt tells it the shape and length. An unbounded
  paragraph is a prompt bug, not a rendering problem.
- **Truncation is honest.** A clamp says there is more, and offers a way to
  see it.

The one exception is the artifact the user opened on purpose: a diff, a
terminal, a plan body, a stack trace. It is shown whole. The full list is
below.

## Compaction: lists stay dense, artifacts don't

Six rules, written so you can check a diff against them directly.

- **Prose clamps in lists.** Any prose inside a list, popover or card row goes
  through a line clamp (3 lines or fewer) or a collapsed disclosure. An
  unbounded markdown render or `whitespace-pre-wrap` is allowed only in a pane
  or detail view whose title names that content.
- **Three tiers per list item**: a title, one status or chip row, one meta row.
  If an item needs a fourth stacked block, it needs a focused view.
- **Terminal state hides behind a count.** Items that are completed, answered,
  resolved, dismissed or discarded never show inline by default. Use a header
  toggle with a count, or a collapsed disclosure row. On a session page the
  finished group is the exception: it sits last and is always open, with no
  chevron (Questions "Answered" like Artifacts "Consumed"). Runs by branch
  keeps the rule instead: finished branches fold under one closed **Finished**
  row with its count, since a branch holds a whole body of work.
- **The row is the button.** A list row opens its object (the run graph is the exception: a row opens its short story in place, under the row, because the story is a few lines about that row); it carries no faint
  `⋯` at rest, icon wall or bordered button. Its verbs live in the right click
  menu and Shift+F10 (the action registry), in the opened object's header or pane, and on a `⋯` in a `row-actions` cell that is empty at rest and shown on hover, focus, an open menu and the current row (the Folders tree branch rows). At most
  one trailing control stays on the row, only when it is the row's own toggle
  and differs from opening it (Run or Stop on a script, Viewed on a diff file,
  the selection box), in a fixed cell at the same x on every row. Nothing
  appears only on hover (`no-hover-only-actions.test.ts`): a
  hover reveal is allowed when focus, the right click menu or the palette
  reaches the same verb. The cue is taught three times and never drawn at rest:
  the first time the pointer enters a list every row shows its cell until the
  pointer leaves (once per install), the `⋯` tooltip reads "Right click or
  Shift+F10", and the Shortcuts page says so in its header.
- **Empty sections collapse.** When a surface is the whole body of where the
  user navigated (a pane, or a wizard step), it shows an `EmptyState`. A
  section inside a composite page shows its header at most, never a
  placeholder card.
- **No off-scale type.** The type scale lives in
  [packages/ui/DESIGN-SYSTEM.md](./packages/ui/DESIGN-SYSTEM.md).

### The exemption: never compress the artifact

None of the rules above are absolute. A rule with no stated exception gets
applied in the wrong place. The main line is this: compress metadata, chrome
and history without limit, but never compress the artifact the user navigated
to.

The test is what the user came for, not which component draws it:

| what is exempt                              | why                                                   |
| ------------------------------------------- | ----------------------------------------------------- |
| a plan body                                 | the plan is the artifact the user opened              |
| a document pane (goal, decisions, summary)  | the pane's own title already names the content        |
| a pull request or merge request description | click-to-edit, a clamp fights the editor              |
| the text of a question being answered       | clamping the thing being decided causes wrong answers |
| a diff                                      | the diff is the artifact                              |
| terminal output                             | raw process output, not summarizable                  |
| a file preview                              | file contents, not metadata                           |
| a stack trace and its breadcrumbs           | the trace is the artifact under investigation         |
| a guide body                                | the guide is the artifact                             |

A scroll region with a fixed height is fine on these. Truncation is not. A new
surface qualifies by answering the "why" column, not by being added to this
list.

## One frame for every page

How a page is built and how the user moves between pages. A screen that breaks
one of these rules reads as a different product. Tokens are in
[packages/ui/DESIGN-SYSTEM.md](./packages/ui/DESIGN-SYSTEM.md), the navigation
model in [docs/navigation/model.md](./docs/navigation/model.md).

- **Air on top.** Every page head starts 24px below its page, so the title sits
  on one line from page to page. A condensed head, a drawer and a side rail stay
  at 8px.
- **One session head.** A session page draws one head: the title row (title on
  the left, its actions on the right) and under it the tab strip. No page draws
  a title of its own; the tab names the page. A tool opened from the footer bar
  opens in the dock beside the page, and nothing in the dock repeats the title
  or a way back.
- **The head never changes height.** Job and error banners (a rebase stop, a
  failed rebase) live in the body under the head, never in it, so the title and
  the tabs stay where they are while a job starts, stops or is dismissed.
- **Back goes where you came from, and says so.** Below a tab (an artifact,
  a pull request, a run, an agent) the head starts with one back button, on a
  row of its own above the title. It says "Back to" and the kind of page it lands
  on: the page shown just before in this session, else the parent. Esc and ⌘↑ do
  the same. Nothing sits left of the title, a tab has no back button, and the page is named
  once, on one line. Under it sits one quiet line of plain text (state, model,
  progress, number, kind, date), never a chip or a button. A page inside a studio wears the
  same head, and its word is the parent's name. Close is drawn on a tab and in a split pane.
- **A document is named once.** An artifact page (a report, a plan, a
  wireframe) draws its title in the page head only. The document below starts
  with its kind and date, and never repeats the title, a footer line or a raw id.
  The exported file has no head, so it carries the title once at the top.
- **The title leads.** The page title is 22px, clearly the biggest text on the
  page, on the same line height as before, so no head grows. In a narrow pane it
  is 18px.
- **One left edge and one centred column per page.** The title, the tab labels,
  the headings and the rows start on one left edge, and a hover or tab fill
  grows outward from it. All of it sits in one centred column. A page picks its
  width from the tiers (form, measure, column, full), never its own.
- **A setting is one group.** The help sits right under its label, more space
  separates it from the next one, and the control stays near its name, in a
  column of 600px.
- **Side rails on the left drive the centre.** A list that changes what the
  centre shows (the Files of a pull request) is a rail on
  the left of the content, with its own first row, scroll and remembered width.
  It folds to a toggle on a narrow window.
- **The Agents of a run are a view, not a rail.** A Chat | Agents switch in the run head swaps the chat for the run graph in the page column; a lane takes the tint of the role that opened it; the view is in the address.
- **Panels keep one order.** Page content, then the detail panel (an artifact, a
  check analysis), then the tool dock (Terminal, Browser, Monitoring, Ask,
  Fido). `DrawerColumn` leaves 12px between shell containers (`DRAWER_GUTTER`).
  The content slides to re-centre when a panel opens or closes, and every dock
  follows the same push or overlay rule. A tool dragged to the page's foot sits
  in a bottom region under the page instead, up to two side by side.
- **Tools share one grid and give way in one order.** The dock holds
  `DOCK_GRID_CAP` columns and rows at most, each tool its own card. When room
  runs out, panes narrow first, then two stack in one column, then the detail
  lies over the page, and only then does everything lie over it. The page never
  drops under its minimum (`dockLayoutOf`).
- **Nothing floating touches the window edge.** A popover, a menu or a card
  keeps 12px from every window edge (`SHELL_GUTTER_PX`), caps its height at
  the room left and scrolls inside. It can be large, never edge to edge.
- **One fact, said once per row.** A row never repeats a state in two columns
  or in its title and its status. One function decides which cell says it.
- **One state word per thing, from one source.** A run, an agent and a pull
  request read their word from one function; the head, the list, the rail and
  the composer cannot disagree.
- **A run page says a step in one word.** The tail of a run reads only the
  word from `runStateOf` (Needs you, Needs approval, Stopped, Running) and its
  verb. The sentence that explains why (no output for a while, the plan waits
  for approval, what comes next) sits at the top of the agent's page, with its
  Retry or Continue. A run is a list you scan; the reason is read where you
  act on it.
- **Air between blocks, density inside rows.** The head, the blocks of a page
  header and the transcript turns breathe through tokens. A row, a rail and a
  list stay dense.
- **One overflow menu per scope.** A page, a row or a panel has at most one `⋯`,
  of five rows or fewer, and its right click lists the same rows, six at most. A detail page shows the menu of what it shows, the
  session menu is on the session tabs. A row enters a menu only when no visible
  control on the same screen already offers its verb, and a repair verb
  (refresh, resync) stays out when a key already runs it. The screen's primary
  action is never in its own `⋯`. Order, names and shape are in
  [controls.md](packages/ui/design/controls.md#menus).
- **One filled button per row and per header, and every verb has an intent.**
  Primary is the one next step. Rebase, force push and reset are caution;
  delete, discard and Stop are destructive and quiet; filled only inside a
  confirm. Success is a state, never a button. A page that lists moves keeps one
  filled button for the whole page: the move that waits on you, else the first
  next move (the session Overview: Needs you, else Next).
- **One surface per section at most, and never a card inside a card.** A list
  of rows sits bare on the page under its label (the Overview's Now, Next and
  Activity). Only a section that holds a decision or an object you read as one
  unit gets a fill (Needs you). Sections are told apart by type
  roles: the state line in `text-prose`, labels by `SectionLabel`, rows in
  `text-ui`, facts in `text-meta`.
- **A reading page stays in the column level; the wide screen is for tools.**
  The Overview reads at column width at 1920 too, because long lines read badly.
  A grid is a tool surface: the Calendar fills the stage like the Board and
  loses days before it loses column width.
- **Never a raw id or an internal word.** An artifact reads by its title, an
  agent by its role and task, a worktree by its branch or folder. Failed calls
  say it in plain words with a way to retry, never the exception text.

## The contract of an action

What a surface promises and what it then does. Each rule exists because a
shipped defect broke it. A screen that reads well but lies
about its effect is a worse defect than one that reads badly.

- **Show the destination beside anything that writes.** When a surface sends a
  turn, runs a command or edits a file, it names where it will write. The
  destination is worked out at send time, not at render time. That means the
  project, plus its worktree and branch when they exist. When they do not, it
  is the real path: a folder project with no branch, or the scratch folder of
  a session with no project yet. When the whole session shares the
  destination, changing it says so. A control that moves the destination as a
  side effect of looking at something (opening a terminal, a popover or a
  diff) is a defect.
- **One term per concept, one canonical home per object.** A concept keeps a
  single name in chat, board, rail and docs. An object has one surface that
  manages it. Every other surface links there instead of growing a second set
  of actions. Two surfaces with different powers over the same object are a
  defect, not a convenience.
- **The user's name survives.** A link, an import or a heuristic never
  overwrites a title the user typed. Automatic naming proposes and waits. It
  does not apply the name and then tell the user.
- **Every state carries its object and its reason.** A status word alone is not
  a state. Tell apart unknown from clean, local from published, closed from
  merged, stopped from failed. Unknown is never drawn as the good case. If a
  state is worked out in more than one place, the copies will disagree one
  day. Work it out once and pass it along, and make the field impossible to
  leave out.
- **Teach the shortcut where the control is.** A key chord belongs in the
  control's own tooltip or menu row, not only in a settings page. The key row
  under a composer shows only on an empty box with the focus, and stays when
  the keys changed or Enter adds a line; a screen reader always reads it with
  the box. Advertise
  only what the user can really reach. If a flag turns off a prefix, command or
  destination, remove it from the placeholder and the palette too, not only
  from the handler.
- **Start, then activity, then outcome.** Show that the work began, name the
  phase while it runs, and end on a result. Show only phases you can observe.
  No invented percentages, no made-up estimates. A failure keeps the input,
  states the cause, puts the technical detail behind a disclosure, and leaves a
  way to retry.
- **Estimates come only from measured machine time.** A duration or cost
  estimate is allowed only when it is built from machine time observed in this
  workspace, or for the same model and effort in your other workspaces (the
  turns an agent actually ran, never the wall clock between its start and its
  end). It needs at least 5 comparable samples, reads with `~`
  or as a range, and names its basis in the tooltip ("Based on 23 finished
  implementer steps on Sonnet 5 medium, last 90 days"). Progress toward an
  estimate moves only while the machine works, so a step that waits on you
  stops where it was. Unknown shows a dash or nothing, never a guess.
- **Reversible acts immediately, definitive asks first.** Archive, close and
  removing a local setting (a spend limit) act at once, with Undo in the toast
  through `undoable`, so ⌘Z takes them back too. Archive asks only when it would
  stop an agent that runs. Stop, of one agent or of many, never asks: it acts
  and its toast offers Resume, which restarts the stopped turns through
  `resumeStoppedAgents`. Esc twice stays the keyboard guard. Only three things
  ask first, in a popover anchored to the trigger: deleting for good, anything
  sent to a host (push, force push, disconnect), and throwing away text the user
  typed. The confirm states exactly what is lost or sent, including what stays
  on disk. The same action behaves the same way from every entry point, and
  every Undo and every Resume has a test.
- **Durable changes land in the timeline.** A change of destination, an archive
  or restore, a discard, a closed workflow, an answer, a publication outcome:
  each one is recorded and linked to the object it concerns. Transcript traffic
  is not. A fact does not arrive twice saying two different things.

## Color & theme

- **Dark by default**, light fully supported, and System as a third choice that
  follows the OS. The top bar has a switch between dark and light, Settings
  keeps the three-way choice, and Search or run offers each one by name
  ([docs/navigation/shell.md](docs/navigation/shell.md)).
- **Glass is the frame, never a control.** With Glass on, the desktop shows
  through the left column and the bars, and what floats is frosted. The page is
  solid and flat: a button, a tab, a row, a field and a card look the same with
  glass on and off. On the controls it was the wrong layer: with every control
  shining, nothing came first. Its switch is in the top bar beside the theme,
  and in Settings and Search or run too.
- **You are here is one light pill.** One row of the left column is a solid light
  pill with dark ink, on every page, Home included. Never two, and nothing else
  in the app uses that look.
- **More contrast is one switch, not a slider.** `data-contrast="more"` on the
  root, set by `prefers-contrast: more` or by the More contrast switch on the
  same Settings page, moves the soft border to the control border value, lifts the hover and
  selected washes one step, draws idle marks and disabled text at the faint
  text color and the frame edge at 2:1. It overrides tokens only, in both
  themes; `more-contrast-tokens.test.ts` holds the floors for each.
- **The frame draws no brand mark.** The sidebar foot is the row of the person,
  and the top bar is status and controls. The mark belongs to the boot splash
  and the workspace launcher ([docs/brand.md](docs/brand.md)).
- Color comes from **semantic tokens**: `success`, `warning`, `danger`, `info`,
  `merged`, the elevation ramp, per-provider accents. A raw hex or `oklch` in a
  component is a bug. Raw colors are allowed in one place only, because it
  paints content the app does not theme: the wireframe content palette
  (`wireframePalette.ts`), low-fidelity placeholder included. The terminal
  reads its colors from the palette scales. `no-token-bypass.test.ts` rejects
  hex anywhere else.
- **Calm is no decoration, not no colour.** A colour that says a state stays, and a
  state has the same colour everywhere: draft gray, in review green, in the queue
  amber, merged purple, closed or failed red, running blue, waits for you yellow. It
  sits on the icon and on the word of the state, never on a whole box, a border or a
  side bar. Lines added are green and lines removed red. What has no state stays gray.
  The one map is `WORK_STATE_TONE`
  ([rail-and-work.md](packages/ui/design/rail-and-work.md)).
- **The stage palette tracks the life of the work**, not its mood. Done uses
  the merged purple on purpose. A finished session is almost always a merged
  pull request, and one outcome must not show in two colors.
- **A card says what it is with a bar, never with a fill.** The kind of an
  element lives in a `ToneBar` inside the surface and its icon: info for a
  file, danger for a failure. A card that waits for you (the Next step card in
  the Auto chat) uses a 6px warning `StatusDot` instead, on a neutral surface. The surface behind it stays
  the app background. A column of cards reads as one dark page with a colored
  bar on each row, not a stack of tinted blocks. Three things still get a
  fill: the neutral elevation ramp (`bg-elevated` panels and insets), a choice
  the user made (the picked answer), and a badge or pill small enough to read
  as a label.
- **A row that needs you or went wrong carries a tone bar. A neutral row
  carries no bar: its kind lives in the icon column.** The transcript's
  status column (`packages/ui/design/rail-and-work.md` → WorkNode) is where this
  applies: a small `WorkNode` in the icon slot carries a lifecycle (running,
  done, failed, waiting on your approval, stopped, denied), or a muted type
  icon when the row has none. The bar stays for a Notice, an open question
  and a pending permission, because their tone is the thing that matters.

## Status & signals

- **Errors, warnings, tips and toasts are Notices.** An inner tone line and a
  tone icon on a neutral surface, neutral text, the raw output behind Details. A
  danger or warning tint never fills a message: `tone-is-a-rail-not-a-fill.test.ts`
  allows it only on chips, small controls and diff cells, and its debt list
  only shrinks. The anatomy and placements live in
  [packages/ui/design/feedback.md](packages/ui/design/feedback.md) → Notices.

- **The element is the signal.** A running session shows a moving signal, not a
  spinner placed beside it. On a Board card it is the info dot on the line that
  says what happens now, and it breathes. A Board card has one dot and no bar:
  yellow waits for you, blue works, red failed, green is ready, and a card where
  nothing happens has none. Its pull request icon, its checks and its line counts
  carry their own state. A card never gets a tinted box around it.
- **One filled primary per surface.** A page header, a drawer, a card and a
  confirm each hold at most one filled button. While a header's own confirm is
  open, the header primary steps down to secondary and the confirm holds the
  filled button. A confirm is neutral with a tone line, never a tinted
  box ([packages/ui/design/layout.md](packages/ui/design/layout.md) → Action
  zones).
- **Tone only for risk.** A button has an intent: rebase and force push are
  caution, remove worktree and delete branch are destructive, both outline or
  quiet at rest and filled only in a confirm; every other verb is neutral or
  the one primary ([packages/ui/DESIGN-SYSTEM.md](packages/ui/DESIGN-SYSTEM.md#action-intent)).
- **One signal hierarchy.** Toasts and inline nudges are _previews_. The
  notification inbox is the _log_. Nothing lives only in a toast.
- **A toast says what already happened.** `success` means finished. `info`
  means started, or neutral. `warning` means done with a caveat, or input the
  user sees refused right now (attachment limit, refused drop). Toast copy is
  written as a sentence. Nothing capitalizes it for you.
- **A start offers Follow.** An action that starts work or creates something
  elsewhere shows one `info` toast per start, with a past-tense title and a
  `Follow` action that drops when the user already sees the target
  ([docs/navigation.md](docs/navigation/model.md#follow-toasts)).
- **An error lands in the log first.** When something the user asked for did
  not happen, it becomes a notification row (`reportError`) with a title that
  names the action ("Couldn't prune archived transcripts"). The toast is only
  its preview. `showToast` has no error kind.
- **An error names its way out, or says nothing was lost.** `reportError` takes
  a `recovery`. With an `action` the row and its toast offer the fix as a
  button (Retry push, Reconnect GitLab, Open settings, Show in Finder); a
  retry is a debt, a link is a pointer, as in Needs action. With a `clause` the
  body ends in one sentence: "Nothing was changed." for a write that did not
  happen, "Your work is still on the branch." for a push. Say the clause only
  where the code makes it true, and promise an action only when a test runs
  it. An error with neither stays a plain log line, which is a defect to fix
  when the site is touched.
- **Three shapes for an error, chosen by what failed.** A field you are typing
  in shows `FieldError` under it: a danger glyph and the cause in plain text,
  with `aria-invalid` on the field and `aria-describedby` pointing at the
  error. A one-click action (a row verb, a chip, a menu row, a switch) calls
  `reportError`, and the row stays as it was. Apply and Discard on a ready fix
  keep a refusal beside the fix instead, as `FieldError`. A load that failed is
  `ErrorStrip`. A form the user is still looking at (link project, create
  merge request, confirm notes) keeps its error next to its actions, through
  `FormActions`. A red sentence is none of these: `red-alert-text.test.ts`
  counts a `role="alert"` painted `text-danger`, and its baseline only falls.
  No inline banner stays on screen after its cause is gone. There is one
  exception, and it is also the exception to the budget-alert rule: the
  composer's pre-send routing line. It is live state on an unsent turn, not an
  alert, and it clears the moment routing changes.
- **Unknown is never zero.** A failed load draws a dash with a muted "not
  loaded" hint, or an error state with Retry. Never 0, and never "nothing".
- **Every action answers twice.** Pending shows at once on the control that
  started it, then the new state shows without a reload, or the failure lands
  in the log. `packages/ui/design/feedback.md` → Action feedback has the
  mechanics.
- **No echo toasts.** A control that already shows its new value (switch,
  select, a field saved on blur) saves silently.
- **Chips carry a word.** Use icon-only chips only where there is truly no
  space, and then keep the label as a tooltip. The one standing exception is
  the role of an agent on an Activity row: a tinted glyph chip before the
  title, with its word in the hover card and in the accessible name, because
  the same role would otherwise repeat down every row of a run.
- **Empty means no active item.** A lens with nothing running keeps its empty
  state, even after a completed group is shown under it. Its primary action
  moves to the header only when there is live work. The copy matches: an empty
  state above a visible list says "No active agents", never "No agents
  yet".
- **Control markers render, never leak.** Tool calls, clusters and plans show
  up as structured cards and chips, all from one shared accent mapping. A raw
  marker never reaches the transcript.
- **Subagents render through one tree.** A curated graph on top. Outcome words
  with a moving border in the middle. Internals behind a disclosure at the
  bottom. Orchestration is a runs board, not a transcript to scroll.

## Spend

Money sits beside the work it paid for, and never in the frame of the window. A
session says its spend in its own head, a Lead beside its message box, the month
is on the Workspace page, and Impact has every figure by range, agent and session.
The top bar carries no money (`AppTopBar/index.test.tsx`).

- **One number, one function.** Every figure comes from `spendFigures` and names
  its window ([docs/concepts/spend.md](docs/concepts/spend.md)).
- **Money is a figure, never a bar.** A bar or a ring in the chrome is always the
  window of a provider. Figures are `tabular-nums`, an estimate reads with `~`,
  and unknown is a dash, never zero.
- **A limit is edited on the surface that shows it.** Limits steer where work goes
  and never lock the person out. Budget alerts follow the rule with the exception
  in Status & signals.

## Components & interaction

### Doors and tools

There are three kinds of things, and each has one place in the window. Before you
add a surface, say which kind it is.

- **A place is a row of the sidebar.** You go there and read it full width. The
  sidebar starts with the workspace and New session, then the work (Home, Board,
  Tasks, Chat), the people (Mail, Team, Calendar) and the workspace itself, then
  the sessions, and ends with Accounts, Settings and you. The order is
  `RAIL_ORDER`, and every row has one plain sentence that says what it is for.
- **A tool is a button of the footer bar.** You hold it beside your work, and it
  opens in the dock next to the page: Terminal, Browser, Monitoring, Ask, Fido
  (`RAIL_TOOLS`). Its head names what it looks at, the session or the workspace.
  No tool has a page of its own.
- **The top bar says what is happening now**: what runs, how much of each
  provider is left, the bell. It also holds movement, search, notes, listening
  and the theme and glass switches. It carries no place, no tool and no money.

What each place is for, so a new screen lands in the right one:

- **Home**: what waits for you today, what runs, what is left. It reads like a few
  sentences, not like a dashboard.
- **Board**: every session of the workspace, by stage.
- **Tasks**: what your tools send you, and the way from an issue to a session.
- **Chat**: questions about the workspace, without starting a session.
- **Mail**: the mail that needs you, apart from the rest. It reads and prepares
  drafts, and never sends.
- **Team**: the threads that wait for you, and your channels. A reply leaves only
  with a press of yours.
- **Calendar**: your time, with meetings and reminders. A call becomes a transcript
  here.
- **Workspace**: projects, workflows, rules, models, and the month.

An area around the core serves the task. What a person reads there ends in a
session, a reply or a decision.

**Fido is the assistant you talk to, and Goodboy is the app.** Spoken or typed,
Fido runs actions the app already has, says what it did and offers Undo. The Lead
is neither: it coordinates one run
([docs/concepts/vocabulary.md](docs/concepts/vocabulary.md)).

You move between sessions from the sidebar, where each row says what waits on you.

An object the app connects to has one home, and Settings is not it. Providers and
tools live in Accounts, and every link to one of them opens its page there. The
models, rules and workflows of a workspace are on its Workspace page. Settings
keeps only how the app behaves.

Every session row ends on one trailing column: one `StatusMark` per row, 16px,
centred on the row. A ring means still moving, a bare glyph means it asks you,
a circled glyph means settled, a dot means something new, a number counts
([packages/ui/DESIGN-SYSTEM.md](packages/ui/DESIGN-SYSTEM.md#status-marks)).

### Action zones

Actions sit with the object they affect. The slots that carry each zone are in
[layout.md](./packages/ui/design/layout.md#action-zones).

- **Object actions live on the context row.** The fixed
  object-title row holds generic object actions (open folder, archive,
  restore, delete) at its far end. Lifecycle actions (close, reopen) sit
  there too, because they change the object, not the current section. A
  destructive action confirms in a popover anchored to its trigger.
- **The focused object's primary action sits in the fixed header.** It is the
  action that moves the object forward.
- **A creation or edit flow commits in the flow.** Its one action row follows
  the last section, at the width of the content it commits, the way the new
  workflow form ends with Discard and Start workflow on the right. There is no
  footer bar and no divider above it. A chat composer is the only row that
  stays pinned under content.
- **Section actions stay in their section.** Row and card actions follow the
  card action grammar.

Object actions never scroll away with the content. They do not belong at the
bottom of a transcript, a detail body or a long form, and a footer is not a
second home for them.

- **Tabs when you return, accordion when you'd forget.** Studio detail panels
  are tabs.
- **Read inline, edit on a focused surface.** The transcript is for reading.
- **One creation grammar, one card action grammar.** There is only one of each.
  A second shape for either is a defect, not a variant. A stepper is only for
  information that truly does not fit one screen.
- **The first run is one page.** Three steps in one list, all on screen from the
  start: an agent, your code, your first task. The current step is open, a done one
  is a line you can change, a later one waits in its place. **Set up later** is
  always there (`FirstLaunch`).
- **Empty states teach the board model.** They say what the thing is, why it
  matters, and offer one action to create it. Teach the board, not the chat.
  Never a dead end, never a "start chatting" prompt. An empty board says
  what a session is, with the single New session button. An empty Activity shows the shape work will
  take: a ghost run of three queued steps (Scout, Planner, Implementer), no
  model and no estimate, because nothing is chosen yet. No tour and no
  onboarding popup: an empty state teaches every time it is needed and leaves
  on its own.
- **A card in a collection keeps that grammar. The sole occupant of a pane gets
  a header toolbar.** When a record is shown alone, it is a pane, not a card.
  Its lifecycle and destructive actions move up beside the title.
- **One status owner per card.** When a card has a state strip, the strip owns
  the live sentence. The title pill goes back to showing the run outcome, and
  the meta line repeats neither.
- **Automation owns its advance.** When a hands-free mode is on, manual advance
  controls do not render. Offering a click that automation is about to make
  teaches the user that the mode does not work. Exception: when automation has
  stopped for good and says why, the recovery control stays.

## Motion

- All motion is `motion-safe:` gated and respects `prefers-reduced-motion`.
- Motion **confirms** (a value rolled, a panel slid, a turn started). It never
  decorates.
- **Motion names who is working, and for how long.** There are three cases.
  Generating right now (seconds): moving border plus pulsing dot. Idle on
  purpose while something else runs (minutes to hours): no motion. It stays
  alive through information instead: it names the step it waits on and ticks
  its measured active time. Waiting on the user: no motion at all, `warning` tone,
  and a clear ask. Motion means the machine is working, so animating "waiting
  for you" puts the work on the wrong party. A surface that shimmers for hours
  teaches that its motion means nothing.
- **A new arrival may breathe three times.** The update mark at the foot of the
  rail breathes slowly, three times, when it first appears, then holds still. It
  reuses the `soft-pulse` keyframes with an iteration count of 3, so it adds no
  animation to the closed list. Reduced motion keeps the tint and drops the
  breath. Nothing else in the app is allowed a finite repeat.
- **One animation, one meaning.** The list of animations is closed, and a test
  fails on a keyframe the Motion registry does not name. Adding one is a
  design-system change, not a feature decision. Time is closed too: the
  durations and curves of the Motion registry, no other value.
- **Loading is a skeleton. Running is a moving border. Spinners are forbidden.**
  No `Loader2`, `LoaderCircle` or `animate-spin` anywhere in the app or in
  `packages/ui`. `no-token-bypass.test.ts` enforces that in CI. The skeleton
  copies the real layout and is part of the component. If you change the
  layout, update the skeleton in the same change. The word "Loading" lives in
  the `aria-label` of the skeleton, never on screen as text;
  `loading-is-a-skeleton.test.ts` counts it. The skeleton fill is the
  `skeleton` token (10% white in dark, 8% black in light), one step above
  `fill` so it shows on every surface.
  A page, a drawer or a lazy boundary that is still loading draws `PlaceSkeleton`
  (`shared/components/PlaceSkeleton`) in the shape of what lands: it shows after
  150 ms and only when the code or data is not cached, and a lazy boundary never
  falls back to nothing.
- **A control waits for its fact, and a list holds still under the pointer.** A
  button, a label or an intent that depends on a fact is drawn only after the
  fact is read (rule 20 on the rules card). While the pointer is over the Next
  or Needs you region, or within 400 ms of a press, the slots keep their order
  and their place: their text still updates, a move that goes away stays in its
  place and draws disabled, and a move or a notice that lands later waits until
  the pointer leaves (`useHeldSlots`, `usePointerHold`).
- **Disabled is one string.** `DISABLED` from `@goodboy/ui` (the
  `disabled-foreground` label and a not-allowed cursor) styles a disabled
  control. Opacity steps are not a disabled state: `disabled-opacity.test.ts`
  holds a baseline that only falls.

## Accessibility

- Every icon-only button has a `Tooltip` and an `aria-label`. You can reach every interactive
  element with the keyboard, and it shows a visible `focus-visible` ring.
- Color is never the only carrier of meaning. Pair it with an icon, a word, or
  a shape.

### What a screen reader hears

- **One polite live region for the whole app** (`AnnouncementRegion`, fed
  through `announce`). Nothing else on screen is a live region: a list that
  grows, such as the transcript, is never `aria-live`, so a screen reader does
  not read every tool row as it lands.
- **A finished turn is one sentence**, `Turn finished: ` plus the turn's
  summary line and its error count, said once when the turn on screen stops.
  Opening a finished transcript says nothing.
- **A session that starts to need you is announced once**, with its title and
  the reason (`<title> needs you: <reason>`). A session that already needed you
  at launch, or a workspace you switch to, stays quiet.
- A new announcement replaces the last one; a sentence is short enough to hear
  whole. Not yet tried with a screen reader: the policy is held by
  `useTurnEndAnnouncement.test.tsx` and `useNeedsYouAnnouncement.test.tsx`.

## Scales

Every pixel is intentional: if it carries no meaning, cut it.

- Icons, rows, gaps and numbers sit on one ladder each (`ICON_SIZE`, 24 to 48px rows, 4/8/12/16/24/32 gaps, sans numbers with mono for code only), held by `scale-rules.test.ts` and `row-heights-on-the-scale.test.ts`; see [DESIGN-SYSTEM.md](packages/ui/DESIGN-SYSTEM.md#icon-ladder-and-row-scale).

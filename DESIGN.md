# Goodboy: Design

> **Read this when** you're judging whether a screen or flow is right, against the three questions. **Not for** concrete values and primitives (see [DESIGN-SYSTEM.md](packages/ui/DESIGN-SYSTEM.md)), Tailwind mechanics (see [styling.md](docs/styling.md)) or where a page sits (see [navigation.md](docs/navigation.md)).

These are rules, not suggestions. When a screen feels off, it has broken one of
them. Every value they speak of has its page in
[DESIGN-SYSTEM.md](./packages/ui/DESIGN-SYSTEM.md).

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
  synonyms, no aliases. Internal words (spawn, cluster, lens, studio, handoff)
  never reach the screen: [docs/concepts.md](./docs/concepts.md) has the word the
  screen says instead.
- [docs/tone-of-voice.md](./docs/tone-of-voice.md) owns the language of
  product copy. [CONVENTIONS.md](./CONVENTIONS.md) owns the language of the
  repository.
- **An action label is a verb and an object in the developer's words** (Rebase on
  main, Discard changes), never a metaphor, and a copy action exists only where
  the content is not already selectable.
- **Terse and direct.** Help text must earn its place, or it is cut. Say what a
  thing does, not how it feels. Sentence case everywhere.

## Density

Each register gets one density grade. Never guess it per surface.

**Chrome pays rent.** Chrome is the frame around the content: bars, headers,
toolbars. Above a session pane there is one chrome row and a hairline, and
nothing else. No workspace bar, no pane header band, no lens toolbar. If a band
only repeats what the pane already says, cut it.

## Compaction: lists stay dense, artifacts don't

Every text in the app is set to be read: density applies to chrome and metadata,
never to prose. A list clamps its prose, keeps three tiers per item and hides
what is finished behind a count. The artifact the person opened (a plan, a diff,
a question being answered, a terminal) is never cut. The rules and the
exceptions are in [density.md](packages/ui/design/density.md).

## One frame for every page

A screen that breaks one of these rules reads as a different product. The values
are in [layout.md](packages/ui/design/layout.md), the navigation model in
[docs/navigation/model.md](./docs/navigation/model.md).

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
- **Back goes where you came from, and says so.** Below a tab (an artifact, a
  pull request, a run, an agent) the head starts with one back button on a row
  of its own above the title. It says "Back to" and the kind of page it lands
  on: the page shown just before in this session, else the parent. Esc and ⌘↑ do
  the same. The page is named once, on one line, with nothing left of the title
  and one quiet line of plain text under it, never a chip or a button.
- **A document is named once.** An artifact page draws its title in the page head
  only. The document below starts with its kind and date. The exported file has
  no head, so it carries the title once at the top.
- **One left edge and one centred column per page.** The title, the tab labels,
  the headings and the rows start on one left edge, and a hover or tab fill grows
  outward from it. A page picks its width from the tiers, never its own.
- **A setting is one group.** The help sits right under its label, more space
  separates it from the next one, and the control stays near its name, in a
  column of 600px.
- **Side rails on the left drive the centre.** A list that changes what the centre
  shows (the Files of a pull request) is a rail on the left of the content, with
  its own scroll and remembered width.
- **The Agents of a run are a view, not a rail.** A Chat | Agents switch in the
  run head swaps the chat for the run graph in the page column.
- **Panels keep one order.** Page content, then the detail panel (an artifact, a
  check analysis), then the tool dock. The content slides to re-centre when a
  panel opens or closes. A tool dragged to the page's foot sits in a bottom
  region under the page instead.
- **Tools give way in one order.** When room runs out, panes narrow first, then
  two stack in one column, then the detail lies over the page, and only then does
  everything lie over it. The page never drops under its minimum
  (`dockLayoutOf`).
- **Nothing floating touches the window edge.** It keeps the shell gutter
  (`SHELL_GUTTER_PX`) and scrolls inside. It can be large, never edge to edge.
- **One fact, said once per row.** A row never repeats a state in two columns
  or in its title and its status. One function decides which cell says it.
- **One state word per thing, from one source.** A run, an agent and a pull
  request read their word from one function; the head, the list, the rail and
  the composer cannot disagree.
- **A run page says a step in one word.** The tail of a run reads only the word
  of its state and its verb. The sentence that explains why sits at the top of
  the agent's page, with its Retry or Continue. A run is a list you scan; the
  reason is read where you act on it.
- **Air between blocks, density inside rows.** The head, the blocks of a page
  header and the transcript turns breathe through tokens. A row, a rail and a
  list stay dense.
- **One overflow menu per scope.** A page, a row or a panel has at most one `⋯`,
  short, with the same rows as its right click. A row enters a menu only when no
  visible control on the same screen already offers its verb, and the screen's
  primary action is never in its own `⋯`
  ([menus.md](packages/ui/design/menus.md#menus)).
- **One filled button per row and per header, and every verb has an intent.**
  Primary is the one next step. Caution and destructive verbs are quiet, and
  filled only inside a confirm. Success is a state, never a button. A page that
  lists moves keeps one filled button for the whole page: the move that waits on
  you, else the first next move
  ([actions.md](packages/ui/design/actions.md#action-intent)).
- **One surface per section at most, and never a card inside a card.** A list of
  rows sits bare on the page under its label. Only a section that holds a
  decision or an object you read as one unit gets a fill (Needs you).
- **A reading page stays in its column; the wide screen is for tools.** Long lines
  read badly on a wide window too. A grid is a tool surface: the Calendar fills
  the stage like the Board and loses days before it loses column width.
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
  control's own tooltip or menu row, not only in a settings page. Advertise only
  what the user can really reach: if a flag turns off a prefix, command or
  destination, remove it from the placeholder and the palette too, not only from
  the handler.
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
  follows the OS.
- **Glass is the frame, never a control.** With Glass on, the desktop shows
  through the left column and the bars, and what floats is frosted. The page is
  solid and flat, and every control looks the same with glass on and off: with
  every control shining, nothing came first.
- **You are here is one light pill.** One row of the left column is a solid light
  pill with dark ink, on every page, Home included. Never two, and nothing else
  in the app uses that look.
- **The frame draws no brand mark.** The sidebar foot is the row of the person,
  and the top bar is status and controls. The mark belongs to the boot splash
  and the workspace launcher ([docs/brand.md](docs/brand.md)).
- Color comes from **semantic tokens**. A raw hex or `oklch` in a component is a
  bug, with one exception: the wireframe content palette (`wireframePalette.ts`),
  which paints content the app does not theme.
- **Calm is no decoration, not no colour.** A colour that says a state stays,
  and a state has the same colour everywhere: draft gray, in review green, in
  the queue amber, merged purple, closed or failed red, running blue, waits for
  you yellow. It sits on the icon and on the word of the state, never on a whole
  box, a border or a side bar. Lines added are green and lines removed red. What
  has no state stays gray. The one map is `WORK_STATE_TONE`
  ([rail-and-work.md](packages/ui/design/rail-and-work.md)).
- **The stage palette tracks the life of the work**, not its mood. Done uses
  the merged purple on purpose. A finished session is almost always a merged
  pull request, and one outcome must not show in two colors.
- **A card says what it is with a bar or a dot, never with a fill.** The kind of an
  element lives in its icon and, where its tone is the thing that matters (an
  open question, a pending permission), in a `ToneBar` inside the surface. Three
  things still get a fill: the neutral elevation ramp, a choice the user made,
  and a badge small enough to read as a label.
- **A row that needs you or went wrong carries its tone. A neutral row carries
  none: its kind lives in the icon column**
  ([work-rows.md](packages/ui/design/work-rows.md)).

## Status & signals

- **Errors, warnings and tips are Notices.** A tone icon on a neutral surface,
  neutral text, the raw output behind Details. A danger or warning tint never
  fills a message ([feedback.md](packages/ui/design/feedback.md#notices)).
- **The element is the signal.** A running session shows a moving signal, not a
  spinner placed beside it. A Board card has one dot and no bar: yellow waits for
  you, blue works, red failed, green is ready, and a card where nothing happens
  has none.
- **One filled primary per surface.** A page header, a drawer, a card and a
  confirm each hold at most one filled button. While a header's own confirm is
  open, the header primary steps down and the confirm holds the filled button.
- **An error lands in the log first, and names its way out.** When something the
  user asked for did not happen, it becomes a notification row with a title that
  names the action, and a fix to press or a sentence that says what is safe. Say
  that sentence only where the code makes it true. The toast is only its preview.
- **An error takes the shape of what failed**, in the field, in the row, in the
  strip or next to the actions, and never as a red sentence
  ([feedback.md](packages/ui/design/feedback.md#three-shapes-for-an-error)).
- **Nothing lives only in a toast.** A toast says what already happened, and the
  notification inbox is the log. A control that already shows its new value saves
  silently ([feedback.md](packages/ui/design/feedback.md#toasts-and-the-log)).
- **Unknown is never zero.** A failed load draws a dash with a muted "not
  loaded" hint, or an error state with Retry. Never 0, and never "nothing".
- **Chips carry a word.** An icon-only chip is for where there is truly no space,
  and keeps its label as a tooltip. The role of an agent on an Activity row is the
  standing exception, because the same role would repeat down every row of a run.
- **Control markers render, never leak.** Tool calls, clusters and plans show
  up as structured cards and chips, all from one shared accent mapping. A raw
  marker never reaches the transcript.
- **Every action answers twice.** Pending shows at once on the control that
  started it, then the new state shows without a reload, or the failure lands in
  the log ([feedback.md](packages/ui/design/feedback.md#action-feedback)).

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
- **A limit is edited on the surface that shows it.** Limits steer where work
  goes and never lock the person out.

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

You move between sessions from the sidebar, where each row says what waits on
you with one mark ([icons.md](packages/ui/design/icons.md#status-marks)).

### Action zones

Actions sit with the object they affect, and never scroll away with the content.
The object's own actions live on its title row, the primary one in the fixed
header, a section's in its section. A flow commits at the end of its content, and
there is no footer bar: a chat composer is the only row that stays pinned
([actions.md](packages/ui/design/actions.md#action-zones)).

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
  matters, and offer one action to create it. Never a dead end, never a "start
  chatting" prompt. No tour and no onboarding popup: an empty state teaches every
  time it is needed and leaves on its own
  ([empty-states.md](packages/ui/design/empty-states.md)).
- **A card in a collection keeps one grammar. The sole occupant of a pane gets a
  header toolbar.** When a record is shown alone, it is a pane, not a card.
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
- **A new arrival may breathe three times.** The update mark does it when it first
  appears, then holds still. Nothing else in the app is allowed a finite repeat.
- **One animation, one meaning.** The list of animations, durations and curves is
  closed ([motion.md](packages/ui/design/motion.md)). Adding one is a
  design-system change, not a feature decision.
- **Loading is a skeleton. Running is a moving border. Spinners are forbidden.**
  The skeleton copies the real layout and is part of the component, and the word
  "Loading" is only in its accessible name
  ([motion.md](packages/ui/design/motion.md#loading-states)).
- **A control waits for its fact, and a list holds still under the pointer.** A
  button that depends on a fact is drawn after the fact is read, and nothing
  moves under a hand that is about to press.

## Accessibility

- Every icon-only button has a `Tooltip` and an `aria-label`. You can reach
  every interactive element with the keyboard, and it shows a visible
  `focus-visible` ring.
- Color is never the only carrier of meaning. Pair it with an icon, a word, or
  a shape.

What a screen reader hears, and how little, is in
[feedback.md](packages/ui/design/feedback.md#what-a-screen-reader-hears).

## Scales

Every pixel is intentional: if it carries no meaning, cut it. Icons, rows, gaps
and numbers sit on one ladder each, in
[DESIGN-SYSTEM.md](packages/ui/DESIGN-SYSTEM.md).

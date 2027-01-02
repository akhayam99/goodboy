# Help: the Guide and What's new

> **Read this when** you change the Help page, the Guide, its chapters and the links that open one, or the What's new reader. **Not for** the sidebar foot ([shell/sidebar.md](shell/sidebar.md#the-sidebar-foot)) or release notes themselves ([release.md](../release.md)).

**The Help panel** is the one door. A "?" in a page head (`PageGuideButton`) and the **?**
key (`help.toggle`, ignored in a text field and in the terminal) open and close a
panel on the right (`features/help/HelpPanel`), beside the page, as its own framed
column in `AppShell` (`help`). Its open state is `isHelpOpen` (`store/slices/help`).
The panel holds a search over the Guide chapters (`Search help`), a lead for the
page you are on and its keys read from the registry (`helpPageOf`, `pageKeysOf`),
three points to read next, and four links: Open the full guide, What's new, All
shortcuts and Report a bug. The profile menu holds only the name field.
The "?" button carries one dot (`IconButton` `mark="dot"`, `useHelpMark`) while release
notes are unseen or a bug report draft is saved, and its name says why ("Help, new
release notes", "Help, draft saved"). Inside the panel the What's new link shows a dot
for unseen release notes and Report a bug for a saved draft.

**Help the page** (`app/components/HelpStudio`) has two tabs, Guide and
What's new, and one search (`RailSearch`, "Search help") over both: a result
opens its tab and its chapter or release.

- A tab is a studio kind, `guide` or `changelog`, so switching tabs is a
  `navigate({ studio, mode: 'replace' })` and the tab you read is the history entry. The band title reads
  "Guide" or "What's new".
- The band holds `Back to app` with the Esc chip at the top left and there is no
  Close (`close: 'back'`, pinned by `StudioFrame/index.test.tsx`). Its one other
  control is "Sponsor on GitHub", which leaves the app (`SponsorLink`): beside
  Back to app, or, when Help takes the whole window on Workspaces, at the end of the
  title row (`DetachedStudio`).
- Help in the menu bar and the palette open it on the Guide, and the palette
  rows open either tab. While a Help tab is open the workspace row
  is lit (`railRowOf`).
- **The Guide** shows one chapter per page on the `guideChapter` reader frame,
  with Previous and Next. The Help search (`shared/components/RailSearch.tsx`)
  lists chapters and points; Enter opens the first hit and flashes its point,
  Escape clears it.
- Three links open the Guide on a chapter and Back returns: the session hover
  card's "What do these marks mean?" (Legend), Impact's Spend tab "How cost is
  counted" (Tokens and cost) and the Storage worktree row's "What is a
  worktree?" (Words). They share `features/settings/openGuideChapter.ts`. An id
  the Guide no longer has opens What is Goodboy; a renamed chapter keeps its old
  id as an alias in `resolveGuideChapter.ts`.
- Start here follows one piece of work: what Goodboy is, start a session, the Lead
  and its agents, approve, answer, stop, review and merge. Pages, Working and
  Reference come after. A chapter never repeats a list that Settings draws.
- A chapter that was cut keeps its id as an alias of the one that took its words
  (`models`, `storage`, `listens`, `tips`).
- `guideControls.test.ts` fails when a chapter names a control that is in no other
  file of the app. `__tests__/helpers/guideControls.ts` lists them by chapter.
- The Pages group holds one chapter per place of the sidebar, in `RAIL_ORDER`, each
  with its `place` and a lead that is the place meaning
  (`shared/navigation/placeMeaning.ts` reads `destinations.ts`). `placeChapters.ts`
  holds them, and `guideChapters.test.ts` pins the order and the lead. Each place
  page opens the Help panel from the "?" in its head (`PageGuideButton`), and the
  panel reads the page's chapter from `guidePages.ts`. The chapter ids `updates` and
  `providers` keep working: `updates` is an alias of `help` in
  `resolveGuideChapter.ts`.
- The Keyboard shortcuts chapter ends with one table of prefixes (`PrefixTable`, read from
  `quick-actions/grammar.ts`). The chapter "Rail, Sessions and session pages"
  restates this shell in `workChapters.ts`, and `guideChapters.test.ts` pins
  its names against `COLUMN_DOORS`, the page registry and `NEW_DRAWER_FORMS`,
  and pins the word budget. The Legend draws its session marks through
  `sessionNodeOf`, so a new mark appears there without a second table. The
  addresses live in `shared/lib/productLinks.ts`.
- **What's new** is a rail of releases grouped by minor, with an Older group
  below 0.4 (`ChangelogRail`), and a reader beside it. `CatchUpReader`
  (`page="whatsNew"`) opens first and sums up everything since the version you
  last read; `ReleaseReader` (`page="release"`) shows one release. A release that
  is the pending update shows `UpdateActions`, the same verbs as the update card,
  and never a confirm of its own.

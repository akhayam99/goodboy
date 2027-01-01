# Type

> **Read this when** you set text: a role, a size, a weight, mono or a number.
> **Not for** the words (see [tone-of-voice.md](../../../docs/tone-of-voice.md))
> or a rendered Markdown body (see [markdown.md](markdown.md)).

## Type scale

Features name a **type role**, never a size, a leading, a weight and a
tracking one by one. Each role is a `--text-*` token in `styles.css`, or an
`@utility` when it also sets case or family, and fixes size, a whole-pixel line
box, weight and tracking together. `cn` reads every role as a font size, so a
later role or grade replaces an earlier one and a text colour never drops it.
The list is `TYPE_ROLES` in `typeRoles.ts`.

The family is Inter: the variable Latin file in
`apps/desktop/src/assets/fonts/`, declared once as a global face in `styles.css`
and first in `--font-sans`, with the system stack behind it as the fallback.
`--font-mono` stays the system mono stack, for code only: a model name is a
name, so the routing picker trigger (`TriggerLabel`) and the inline
`RoutingLabel` set it in the sans family, the same as the Runs on row and the
Defaults rows. The body turns on `calt` and sets `font-optical-sizing: auto`, so
the drawing tightens along the file's optical axis (14 to 32) as the size grows.
Tabular figures are not global: Inter's `tnum` also widens the hyphen, which set
`storefront-web` apart as `storefront - web`. `text-meta` and `text-chip` do not
force them. A number that lines up in a column (a time, a cost, a count, a size)
adds `tabular-nums` itself: `RelativeTime`, the count slots, the
`WORK_META_COLUMN` time and cost cells and every `isNumeric` `ListGrid` column
carry it, and `numbers-are-tabular.test.ts` lists the files that must. The file
has no character variants and no stylistic sets, so `cv11` or `ss01` would
change nothing. `app-font-is-inter.test.ts` reads the file's feature list and
fails on a feature the file lacks. The face is upright only, so emphasis gets a
synthetic slant. The boot shell in `apps/desktop/index.html` stays on
`system-ui`, because it paints before the stylesheet loads, and the exported
report embeds the same file as a data URI.

| role           | measure              | used for                                                                                                                  |
| -------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `text-display` | 24/32, 600, -0.01em  | onboarding titles, the Impact title and the two sentences of Home                                                         |
| `text-page`    | 22/28, 600, -0.018em | level 1: the title (h1) of a page, through `PAGE_TITLE_CLASS`                                                             |
| `text-title`   | 18/28, 600, -0.012em | the same title in a pane under 560px, the title of a drawer or a question, and the sentence over the agents of a run      |
| `text-heading` | 15/24, 600           | level 2: a group title (`SectionLabel`), the title of a list surface, a popover title, h1 to h3 inside a message          |
| `text-prose`   | 15/24                | level 3, the one reading size: what a person or an agent says, markdown, artifacts, goals, comments                       |
| `text-body`    | 14/20                | running text; text with no class inherits it from the body                                                                |
| `text-ui`      | 13/20                | level 4: a row label, a field label, a card title, a control, every line of a list surface that is not its title or prose |
| `text-meta`    | 12/16                | level 5: a row help, a tooltip, a status, a time, an ordinal, a cost, a count, a second line                              |
| `text-block`   | 13/16, regular       | the title of a calendar block, on one or two lines                                                                        |
| `text-chip`    | 11/16, 500           | the label inside a chip, a badge, a key cap, a count pill, a caption under an icon                                        |
| `text-code`    | mono 12.5/20         | branch, path, command, inline code; signs such as `>=` are never joined                                                   |
| `document`     | 15/25                | the report document body (screen and file); a reading exception, not a `--text-*` role                                    |

A group is a `SectionLabel` title and its rows on the page background: `Band` is
flat by default, with 8 between title and rows and between rows, and
`variant="card"` is the one filled surface, for a true list, with no border and
no shadow. `SectionHeader` shows its `hint` as a tooltip on the title, never as
a line. A `FieldRow` reads label `text-ui` in foreground over help `text-meta`
in muted, 2px apart, with 16px to the next field. It is at most 600px wide
(`--form`), so the control stays near its name on any window.

Ten roles, no more. What an agent says is `text-prose`; what the machine
reports about it is one `text-meta` line under it.

Mono is for code: a branch, a path, a command, a sha and code. Money, counts,
durations, percentages, ages and key letters are the sans stack with
`tabular-nums`. A file whose `font-mono` is code is listed with a one-word
reason in `regressions/scale-rules.mono-code.json`; any other `font-mono` fails
`scale-rules.test.ts`.

`document` is the one exception to "a role, never a size": it lives in
`artifactDocument.css`'s own `--print-*` tokens, not `typeRoles.ts`, because
the report reads the same way in the app, on disk and on paper, and the paper
medium shrinks every one of its tokens under `@media print`. It never appears
outside `ArtifactDocument`.

### Five levels

Every text on a page has one of five levels. They step by size and weight
first, and by colour second.

| level | role           | measure    | colour                              |
| ----- | -------------- | ---------- | ----------------------------------- |
| 1     | `text-page`    | 22/28, 600 | foreground                          |
| 2     | `text-heading` | 15/24, 600 | foreground                          |
| 3     | `text-prose`   | 15/24, 400 | foreground                          |
| 4     | `text-ui`      | 13/20, 400 | foreground                          |
| 5     | `text-meta`    | 12/16, 400 | muted, or faint for time and counts |

`PaneTitleRow` owns level 1 for every page but Home, where `PageSentence` does:
its title is a sentence that wraps and holds buttons. It draws
`PAGE_TITLE_CLASS`: 22px, and 18 (`text-title`) when the row is under 560px
wide, as in a split cell or a side panel. The line is 28px in both, so no head
changes height, and a field that edits the title takes the same class.

`text-strong` is the one weight modifier, 600, owned by the type system
(`TYPE_WEIGHTS` in `typeRoles.ts`): `text-ui text-strong` is a name that leads
its row, such as the author of an activity or the host of a stand-in. It sets no
size, `cn` keeps it beside a role and a colour, and the font-weight guards do
not count it. A run's steps are activity rows and all read `text-ui`: the node
and the state word carry the live one. `SectionLabel` draws a section label at
level 2 with its count faint after it, as a span or as an `h2` or `h3`, and
`PANE_RHYTHM.stack` spaces the groups of a page 32px apart.

A page uses the five levels: its title is level 1 (or `text-heading` in
a list surface), its sections are level 2, its prose is level 3, its names are
level 4 (`text-ui`) and its second lines, times, counts and costs are level 5.
Weight is 400, 500 or 600 and comes with the role, never a `font-*` utility.
Colour follows the three grays of the text hierarchy. A branch or a path in such
a surface is `text-ui font-mono`, listed in `scale-rules.mono-code.json` like
any other code. `levels.test.ts` reads the five sizes from `styles.css` and
fails when a file that renders `ListGrid` reaches for `text-display`,
`text-body` or `text-meta`. Scene `u31-text-levels` shows the five levels on a
title, a list with times, counts and costs, a chip and a meta line.

`text-prose` is the only reading size, and `levels.test.ts` fails on a
`text-read`. `text-chip` (11/16) stays for tags. The sidebar has three steps. A
door and a session row are one 32px row in `text-ui` (13, 400), with
`ICON_SIZE.row` icons, and one mark at the right end: a state, or a dot with a
quiet number. The place you are on is the light pill, never a heavier weight. A
group label (Projects, Linked) is level 5, `text-meta` in faint, with 16px
between groups; a project name is level 4, `text-ui` in foreground. A branch row
stays mono in `text-code` in muted, never louder than the project name. Nothing
appears on hover; a shortcut lives in the tooltip.

A role carries its weight: `text-chip` is a chip at 500. Weights are 400, 500
and 600, and 600 belongs to display, title, heading and `text-strong`.
`text-chip` carries 500 itself, so a weight utility next to a role is redundant,
and `forbidden-patterns.test.ts` counts it (`raw-font-weight`). Tracking lives
only inside the roles. A leading utility still composes with a role (`text-chip
leading-none` for a one-line badge), because the role reads the leading before
its own line box.

The raw grades (`3xs` to `2xl`) stay defined as theme tokens, each on a
whole-pixel line box, but no class reaches for them: `no-token-bypass.test.ts`
fails on any `text-xs`, `text-sm`, `text-lg` and the rest, and
`forbidden-patterns.test.ts` counts raw weights, leadings and tracking per file,
where the count only goes down. `scripts/codemods/type-roles.mjs` (`pnpm
codemod:type-roles`) rewrites the combinations that map one to one (`text-sm
font-medium` to `text-ui`, `text-3xs` to `text-chip`, `text-sm leading-relaxed`
to `text-prose`). Arbitrary sizes are covered by
[docs/styling.md](../../../docs/styling.md).

The `html` root stays 15px while any `rem` remains. `body` and `#root` are
14/20, so text with no class lands on the body role instead of 15/23.25.

### One role per job

The role follows what a thing **is**, not which file draws it. A row label is a
row label in the activity feed and in a brief, so it takes the same role in
both. The session Overview is the reference surface. Its density was tuned on
purpose. Window zoom scales every surface at once. So if another surface uses a
larger role for the same thing, the user has to choose between a comfortable
Overview and a comfortable everything else.

**Prose is the one exception. It is a reading grade, not drift.** Human and
assistant transcript messages, a markdown body and any artifact the reader came
for stay on `text-prose` or `text-body`. Making those smaller makes the app
worse. An agent conversation and the chat room read in the centred 720px
measure: assistant messages take the column and a user card keeps at least 96px
free at its start (`PANE_RHYTHM.message.user`). The chrome around prose still
takes the role its job asks for. A document pane's section label is an eyebrow
even when the body under it is prose, because `DESIGN.md` compresses chrome
without limit and never the artifact.

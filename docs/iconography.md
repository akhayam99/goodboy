# Iconography

> **Read this when** you put an icon on a surface, add a glyph, or look for the
> glyph a concept already owns. **Not for** the tone a colour carries
> (`packages/ui/DESIGN-SYSTEM.md`) or the mascot and the logo
> (see [brand.md](brand.md)).

One meaning, one glyph. The registry is
[`conceptIcons.ts`](../apps/desktop/src/shared/components/conceptIcons.ts):
`CONCEPT_ICONS` maps a concept to its glyph and `CONCEPT_TONE` maps the same
concept to its tone. Read it there: this page holds the rules and the reasons,
never a copy of the list.

Rules that hold everywhere:

- Carbon only (the IBM Carbon Design System icon library), imported from
  `@goodboy/ui/icons`. That module re-exports each Carbon glyph under the name
  the code uses (`Ellipsis` draws Carbon `overflow-menu--horizontal`, served as
  `OverflowMenuHorizontal`), one generated file each in
  `packages/ui/src/icons/generated/`, so a glyph lands only in the chunk that
  draws it. Brand marks come from `@goodboy/ui` (`GithubIcon`, `GitlabIcon`,
  `LinearIcon`, `JiraIcon`, `SentryIcon`, `SlackIcon`, `BitbucketIcon`) or from
  `IntegrationGlyph`, never from a look-alike glyph.
- `Sparkles`, `Sparkle`, `Wand2` and `WandSparkles` are banned by
  `apps/desktop/src/__tests__/regressions/no-ai-sparkle-glyphs.test.ts`. An AI
  control uses the glyph of its concept (`orchestrator`, `enhance`,
  `suggestion`, `autorun`, `agents`), not a vague sparkle. Auto in the model
  picker uses `autoRouting` (`Route`).
- Spinners are banned ([DESIGN.md](../DESIGN.md#motion) owns the rule), so no
  concept has a glyph for running: it is a ring or a dot that moves.
- An icon-only control carries a `Tooltip`, enforced by
  `icon-only-controls-carry-a-tooltip.test.ts`.
- Emoji never appear in the UI.

## Drawing a glyph

An icon takes one of the five `ICON_SIZE` tokens and the weight that goes with
it, never a number. The sizes, the weights and the place of each are in
[DESIGN-SYSTEM.md](../packages/ui/DESIGN-SYSTEM.md#icon-ladder-and-row-scale).

To add a glyph, add its line to `packages/ui/src/icons/index.ts` and run
`pnpm icons:glyphs`. `pnpm check:glyphs` fails when a generated file is stale.
The generator reads the 32 unit Carbon artboard, scales it to the 256 grid (a
Carbon line of 2 units becomes 16) and joins every shape of a glyph into one
path, rounded to whole units. Bold is the regular outline widened by a round 8
unit stroke. Only `Star` carries fill: any other glyph asked for fill draws
regular, and a new fill use adds its Carbon filled icon to `FILL_SOURCES` in
`scripts/generate-glyphs.mjs`. Carbon has no duotone, so the emphasized timeline
marker (plan, report, wireframe) draws bold. A generated svg carries no class,
so a test asks `findGlyph` (`@goodboy/ui/icons/testing/findGlyph`) whether an
svg draws a glyph.

Import one spelling per glyph: `TriangleAlert`, `CircleAlert`, `CircleX`,
`CircleCheck` and `SquareArrowOutUpRight`. Their older aliases fail
`lucide-one-spelling-per-glyph.test.ts`. Failure has three glyphs, one place
each: `CircleAlert` in a `Notice` of tone danger, `TriangleAlert` in a danger
zone, `CircleX` for a failed run. `ArrowUpRight` means open in a larger view and
never an external link: that is `SquareArrowOutUpRight`.

## Choosing a glyph

A surface never picks its own glyph: it reads the registry, or the map of its
kind, which reads the registry.

| For                            | Map                                                           |
| ------------------------------ | ------------------------------------------------------------- |
| a session page                 | `LENS_ICON`, its name in `LENS_LABEL`                         |
| a suggestion, a Next row       | `SUGGESTION_ICONS`                                            |
| a search hit                   | `SEARCH_KIND_META`                                            |
| a Settings page                | `APP_SECTIONS` (the Settings rail draws no glyph)             |
| a project                      | `projectGlyph({ kind })`, the only choice of repo over folder |
| an agent role                  | `AGENT_KIND_PALETTE` (see [Agent kinds](#agent-kinds))        |
| a quiet final state of a row   | `statePresentation.ts` in `features/workTreeModel/`           |
| the state column of a Task row | `INBOX_STATE_PRESENTATION`                                    |

`one-glyph-per-concept.test.ts` fails when two concepts, or a concept and an
agent kind, draw the same glyph without a written reason. Each pair that stays
is an entry in its `TWINS` list with the reason beside it.

Choices with a reason, so nobody undoes them:

- **Board and session.** The Board is `SquareKanban`, lanes side by side. A
  session is a `Dashboard`, so the Overview of one session never shares the
  Board glyph.
- **Tasks** draw a checked page, never an envelope: that is Mail.
- **Activity** draws `List`, because three vertical dots are the overflow menu.
- **What's new** draws `Milestone`: `GitGraph` and history belong to git, and
  rewriting history never draws a clock.
- **A reply from an agent** draws the `message` bubble, not `Bot`, which means
  the agent itself.
- **A pull request closed unmerged** draws `GitPullRequest` in the neutral tone,
  never the circled cross of a failed run.
- **Refresh and rerun** draw `RefreshCw`. The Browser address row alone keeps
  `RotateCw`, the arrow every browser draws for reload. Retry draws `RotateCcw`.
- **Rename** draws `SquarePen`. Where a plain pencil fits, its one spelling is
  `Pencil`.
- **A script** draws `ListVideo`. `ScrollText` stays for a check log, a step
  transcript and the open transcript verb. A Run menu row has no category glyph:
  `Play` runs, `Square` stops and `Star` pins.
- **Restore** draws `ArchiveRestore`, the arrow out of a box that mail apps draw
  for unarchive, and its control always says Restore in a tooltip or a label.
- **Overflow** draws `Ellipsis`, the only overflow glyph.
- **Fido** draws `Microphone`, and `ConciergeBell` where nobody can talk to it.
- **A Task row** leads with the brand glyph of its tool, never a kind icon. The
  kind icons live on the Type facets.

## Session stages

A session's state is one `StatusMark` (`sessionMarkOf`), never a concept icon
and never a `WorkNode`, so a state has one glyph and one tone. The drawings are
in [DESIGN-SYSTEM.md](../packages/ui/DESIGN-SYSTEM.md#status-marks), the words
and the tones of each reason in
[rail-and-work.md](../packages/ui/design/rail-and-work.md#session-row-hover-card-and-switcher).

On the Board a stage is the tone of the column heading. The stage glyph
(`SESSION_STAGE_ICON`) is only for surfaces that explain the stage in prose,
such as the Guide.

## Agent kinds

Each agent kind has one glyph and one tone, both on its entry in
`AGENT_KIND_PALETTE` (`features/session/agent-kind.ts`), read through
`agentKindPalette({ kind })`. The tone comes from `agentToneOf`: five tones
shared by roles of one kind of work, listed in
[DESIGN-SYSTEM.md](../packages/ui/DESIGN-SYSTEM.md#agent-tones). A kind the app
does not know falls back to `Bot` in the muted tone. Where a kind means the same
thing as a concept, it reuses the concept glyph. Kinds have no mascot drawing
and no bare coloured dot.

A kind always renders through `AgentKindChip`
(`shared/components/AgentKindChip`), one tinted recipe at two densities:

- `label` (default): the app `Chip`, tinted in the kind tone, with the kind
  glyph and the name, hugging its word (tree rows, step and library cards,
  question rows, the spend list, the quick actions). `label` can change the text
  where a surface names the role instead of the kind.
- `glyph`: the kind glyph alone in an 18px tinted circle, with the label in a
  tooltip and the accessible name, for dense strips such as preset cards. It
  is also the role mark of every agent row in the Activity feed (launch, step,
  subagent and chained child), before the title and at every row width. The
  word, with the step position, the model and the effort, lives in the hover
  card that opens after the pointer rests 500ms on the glyph (`i` on the
  focused row opens it) and in the accessible name of the row ("Implementer,
  Sonnet 5.5, High"). A step with no role, whose name no role fits, draws no
  glyph: a guessed Generalist is worse than none.

A workflow row in the feed carries the same circle in a neutral tint with the
glyph the New menu uses: `workflows` (`Waypoints`) for a preset or custom run,
`orchestrator` (`Network`) for one the Lead runs, and never the word Workflow.
The origin (Preset run, Custom run) is the tooltip and the accessible name. The
scouts', reviewers' and testers' tints sit close together, so the shape of the
icon has to carry the difference, not the colour.

A picker that already prints the kind name (the role select, the create-agent
tiles) leads with the bare kind glyph in the kind tone instead of a chip.
Never build a colored role word or an outlined kind chip by hand.

## Integrations and providers

Brand marks only, never a glyph stand-in. An integration reads its mark through
`IntegrationGlyph`: in brand colour when it is connected, muted when it is not.
`providers` (`Blocks`) and `integrations` (`Plug`) name the categories, not a
vendor.

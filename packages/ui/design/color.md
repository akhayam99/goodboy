# Colour and tone

> **Read this when** you choose a colour, a tone or a text step, or you add a
> tone. **Not for** which surface or border sits behind it (see
> [surface-ladder.md](surface-ladder.md)) or the colour of a person, a run or an
> agent (see [identity.md](identity.md)).

## Text hierarchy

Text uses four opaque semantic steps. `foreground` is primary content,
`muted-foreground` is supporting content, and `faint-foreground` is metadata,
placeholders and trailing hints. `disabled-foreground` is reserved for disabled
controls. Opacity modifiers do not create additional text steps.

The four steps are named by what the text does, in `TEXT_ROLE`
(`packages/ui/src/textRoles.ts`): `label` is `foreground`, `secondary` is
`muted-foreground`, `hint` (time, id, hint, separator) is `faint-foreground` and
`disabled` is `disabled-foreground`. `MetaRow`, `Eyebrow` and a neutral `Chip`
take their colour from the table, so a role changes in one place. A call site
that picks a colour for a role the table names uses the role constant. The
token values themselves are not part of the table.

`Input`, `Textarea` and `SearchField` print their placeholder in
`faint-foreground`, the same as every hand-built field, so an empty field reads
apart from a filled one. `placeholder:text-muted-foreground` is forbidden by
`no-token-bypass.test.ts`. A `provider-*` token is a logo colour: it paints a
glyph (`IntegrationGlyph`), never text, because the brand hues clear only the
3:1 glyph floor. A chip that names a provider keeps its label in `foreground`
and its glyph in the brand colour; `text-provider-*` is forbidden by the same
test.

`faint-foreground` clears 4.5:1 on every surface step and on a `fill` chip sunk
into `background`, `subtle` or `muted`, in both themes, and the syntax tokens
clear 4.5:1 on the plain diff background and on an added or removed line, word
fill included, while the line number clears it on the diff gutter. Each syntax
token keeps one hue in both themes. `text-contrast.test.ts` reads the tokens
from `styles.css` and fails when one drifts under. The terminal reads every
ANSI color from a scale step (step 11 for a hue, grays for black and white);
each clears 4.5:1 on the terminal background, except dark black and light
bright white (3:1), pinned by `terminal-ansi-contrast.test.ts`. Its search
highlights use the amber steps and its selection the `selection` token.

Text sits above AA with margin. `foreground` and `muted-foreground` clear 7:1
and `faint-foreground` 5:1 on every surface step, and the six status tones
(`primary`, `info`, `success`, `warning`, `danger`, `merged`) clear 5.5:1, in
both themes. A status keeps 5:1 inside its own chip (`<tone>-subtle`), whose
fill has real chroma so the chip reads as the colour and not as a grey. A
filled status button keeps its label at 5.5:1 at rest and 4.5:1 on hover.
Blue, cyan and violet sit apart: in dark `info` leans cyan (hue 200) and
`merged` violet (hue 317), so a list of states never blurs into one blue
(`token-contrast-floor.test.ts`).

## Color and tone resolution

- **One tint helper, one stage map.** Tones go through `tintClasses(tone)`.
  Stage colors go through `STAGE_TONE`. No per-file tone maps.
- The stage tones: attention `warning`, running `info`, in review `success`,
  done `merged`, building neutral.
- Each tone keeps one job: `primary` (blue) is the one accent for the main
  action, a link, a selection and focus, `warning` (amber) only says something
  needs you, `danger` (red) only marks stop and destructive, and `info` (cyan)
  marks a neutral fact or work in progress, such as a setting that differs from
  its default (**Changed**). Cyan sits 44 degrees from the action blue, so the
  two never read as one. `merged` (purple) is merged and done, `draft` is a
  quiet gray. `warning-mark` clears 3:1 as a dot on every surface.
- Each tone token (`danger`, `primary` ...) is step 11 of its scale: text, an
  icon, a dot, a bar (`draft`, a step quieter, is gray step 10). A fill that
  carries a label is `T-solid` (step 9) with `on-T` on it, never the bare tone.
  `on-T` is white in both themes, except on amber, which takes a dark ink. The
  focus ring has its own `focus-ring` value, a stronger blue than `primary`
  text, and an open menu's trigger draws the same ring. Find highlights
  (`find-match`, `find-current`) are opaque amber steps.
- Surfaces follow the six roles of [surface-ladder.md](surface-ladder.md). To
  lift something, move it to the role it plays; to sink something inside a
  parent, use `fill`. Never invent a shade.
- Tone variants have fixed names, all owned by `tintClasses`: `solid` (`T-solid`
  plus `on-T`, only the primary CTA and confirmed destructive buttons), `bg`
  (`T-subtle`, never a signal on its own), `text` (tone text, readable on its
  own wash), `border` (`T-edge`, decoration, never the only signal), `rail`
  (full tone left border, for a card or strip whose edge carries meaning;
  neutral is `border-l-border`) and `bgSoft` (`T-wash`, only for washing a whole
  card). The neutral `bg`, `bgSoft` and `solid` sit on `fill`, so a neutral chip
  sinks one step into any parent.
- Seven raw scales of twelve steps each, per theme, sit outside the `--color-`
  namespace so Tailwind makes no class from them: `--gray-1` to `--gray-12`, and
  the same for `blue`, `green`, `amber`, `red`, `purple` and `cyan`. Steps 1 and
  2 are backgrounds, 3 to 5 component fills, 6 to 8 borders, 9 and 10 solids, 11
  and 12 text. Only `styles.css` and the terminal read them; code speaks in
  roles. A hex or an `oklch(`, `rgb(` or `hsl(` literal in product code is
  counted by the `raw-color` rule, and that count only falls. Text steps on
  background steps and the ink on each solid clear 4.5:1 and an APCA floor (Lc
  60 for content, 45 for labels), pinned by `palette-scales-contrast.test.ts`.
- Each tone also has step tokens: `T-wash`, `T-subtle`, `T-edge`, `T-solid`,
  `T-solid-hover` and `on-T`, plus `border-control`, `selection` and the six
  `diff-` line tokens. Each tone step is opaque and equals its scale step
  (`danger-subtle` is red step 3), so a chip reads the same on every surface. A
  `::selection` rule paints selected text with `selection`. `tintClasses`,
  `Button` and the solid marks read the steps: rings and soft borders on
  `T-edge`, strong and hover rings on `T-solid`, and `unread` fills on the
  primary steps. `tone-opacity.test.ts` counts what is left on opacity. That
  count only falls. The text fields, checkboxes and listbox fields use
  `border-control`. The diff paints added and removed lines, line numbers and
  words with the opaque `diff-` steps (line, gutter, word, each a step darker in
  light and lighter in dark), and the selected line with `primary-subtle` and a
  `primary-solid` rail.

## Icon and tone vocabulary

One module holds two maps with the same keys. One maps a concept to its icon,
the other maps it to its tone. The second map's type comes from the first, so a
concept cannot get an icon without a tone, or a tone without an icon.

- **One icon per concept.** If a concept already has an entry, never import a
  glyph for it locally. Add the concept to the map instead.
- **One tone per concept, passed alongside the icon** as a pair where it is
  used.
- **Tone is meaning, not decoration.** `questions` is `warning` because a
  question blocks someone. `decisions` is `success` because it is settled.
  `plans` is `draft` because a plan is a proposal, not a settled fact. `sentry`
  is `danger` because it is errors. `terminal` and `settings` are `neutral`
  because they are plumbing. Giving a concept a new color changes what it
  claims.
- **A concept has one tone everywhere.** The nav, the lens switcher, search and
  the palette read the same `CONCEPT_TONE` entry. There is no second map for
  the nav. Agents and Auto agents are `primary`, plans and artifacts are
  `draft`, and `merged` stays the color of a merged pull request and a done
  stage.
- **An agent color is not a state color.** No `--color-agent-*` token equals
  another agent token, `primary` or a tone, in either theme
  (`identity-palette-avoids-state-hues.test.ts`). The five agent tones are
  listed under [Agent tones](identity.md#agent-tones).
- **On an artifact, colour says the state, never the kind.** `plan`, `report`
  and `wireframe` are `neutral`: the glyph and the word name the kind. A plan
  nobody ran is `warning` (the next click is yours), one that ran is `success`,
  a replaced or discarded one is `neutral`, and `merged` never appears on an
  artifact. In the report kit, `decision`, `summary`, `goal` and `note` are
  neutral structure, `risk` and `question` are `warning`. A kit callout is a
  neutral surface with a tone line and a toned icon, never a tinted fill.

Eight tones (`success`, `info`, `warning`, `danger`, `primary`, `merged`,
`draft`, `neutral`). Each one resolves through the single accessor
`tintClasses(tone)`. Components take a `Tone` and call it. They never
hand-write `bg-warning/10`. Every solid semantic fill takes its own tone's ink,
`on-T` on `T-solid` (`on-danger` on `danger-solid`).

An icon inside a solid fill, a `primary` or `danger` button or a `ghost-danger`
button takes the label colour (`[&_svg]:text-current` in `tintClasses(tone).solid`
and `BUTTON_VARIANT_CLASSES`), so a toned icon passed in never draws a dim tint
on the fill. `ButtonIconColor.test.tsx` pins it per variant and per tone; the
`on-T` contrast on `T-solid` and on `T-solid-hover`, for every tone in both
themes, is pinned by `token-contrast-floor.test.ts`.

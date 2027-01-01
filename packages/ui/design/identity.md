# People, runs and agents

> **Read this when** you draw a person, or the colour of a run, a workspace, a
> calendar or an agent role. **Not for** the colour of a state (see
> [color.md](color.md)).

## Avatar

`Avatar` never gives a remote address to an `img`: the content policy refuses
it. It asks `RemoteImageAvatarLoaderContext` for the picture and shows the
returned data uri. Without a loader, on a refusal or on a late answer for an
address no longer on screen, it shows a monogram: the first letter on a hue from
`personHueOf`, which hashes the login onto eight hues from 120 to 330 degrees so
a person never reads as danger or warning. One login keeps one hue in every
surface. The monogram takes its lightness and chroma from the theme
(`--avatar-fill-*` and `--avatar-ink-*`): a deep fill with light initials in
dark, a pale fill with dark initials in light, the initials at 4.5:1 on every
hue (`avatar-tone-contrast.test.ts`). The app wires `loadAvatarImage`, which
keeps one request per address per run.

Seven sizes: `xs` 16, `sm` 20, `md` 24, `lg` 28, `xl` 32, `2xl` 40 and `3xl` 48.
`shape` says what the sender is before the name is read: `round` for a person,
`square` for a company or a tool. `picture` takes a picture the app already
holds as a `data:image/` uri, such as a certified logo, and any other value
falls back to the initials.

`Person` (in the app's `shared/components/Person`) is the one chip for a person:
the picture and the login, `Someone` when the login is missing, said once.
Three sizes: `xs` at 16 in a meta line, `sm` at 20 in the properties rail, `md`
at 24 in a timeline row or a comment. A bot is a square glyph tile of the same
size, never a round picture.

## Identity palettes

Identity colour names an object instead of describing its state. Two workflows
running at once are both `info`, and that is exactly the pair a reader needs to
tell apart. So a run and a workspace get a colour that says "this one" and
nothing more.

One set serves every object that needs a name: `--color-identity-1` to
`--color-identity-8` in `apps/desktop/src/styles.css`, one lightness and one
chroma per theme on eight hues (0.74 and 0.1 in dark, 0.51 and 0.11 in light,
less chroma where the gamut ends), so no slot weighs more than another. No red
and no amber, so a lane never reads as failed or waiting
(`identity-palette-avoids-state-hues.test.ts` keeps every hue 30 degrees or
more from the danger and warning hues). Three accessors read it, and nothing
else does:

- `runIdentity` in `apps/desktop/src/features/session/timeline/runIdentity.ts`
  picks a start slot per session from a hash of the session id. Then it walks
  the set with stride 3 across workflow runs and agent chains, ordered by
  creation time and id. 3 and 8 share no factor, so every slot is used before
  one repeats. It gives two versions of one slot: `stroke` for an SVG lane and
  `spin` for the running border. The run's glyph stays neutral, so a lane colour
  never lands on a chip. `runIdentityStroke`, next to it, turns the index the
  rail geometry carries back into a stroke.
- `workspaceAccent` in `apps/desktop/src/features/workspace/color.ts` hashes a
  workspace id onto the same eight slots for its sidebar dot.
- `calendarIdentity` in
  `apps/desktop/src/features/session/timeline/calendarIdentity.ts` hashes a
  calendar (its source and calendar ids) onto the same eight slots through
  `runIdentitySeed` and `runIdentityStroke`, for the dot of a Calendar row and a
  `WeekGrid` block. A calendar never takes amber or red.

Three limits keep identity small:

- Identity never reads as a tone. `token-contrast-floor.test.ts` keeps every
  identity colour at oklab delta e 4.5 or more from every tone, and at 4.5:1
  as text on every surface. A violet lane is not a plan. A lane colour says
  nothing beyond "these rows are one run".
- Identity colours the lane, the running border, the workspace dot and the
  calendar dot, nothing else. A dot takes it through `StatusDot`'s `color`.
  Stage stays in the marker on top of the lane, which still goes through
  `tintClasses(tone)` like everything else.

Agent kinds (`--color-agent-*`) and provider glyphs (`--color-provider-*`) are
identity palettes of their own. Each has a single accessor and is held to the
same floor test. Anything else that reaches for an identity colour is a bug.
Add a tone instead.

## Agent tones

An agent role shows five tones, not one hue per role, so a paragraph of chips
stays calm. `agentToneOf({ kind })` in `features/session/agentKindTone.ts` is the
one function that maps a role to a tone, and `agentTintOf` returns its classes.
`AGENT_KIND_PALETTE` reads them, so the chip, the glyph, the timeline row, the
role picker and the agents list never pick a colour at a call site.

| Tone      | Roles                                               |
| --------- | --------------------------------------------------- |
| `lead`    | Lead (auto), Generalist                             |
| `build`   | Implementer, Debugger, Resolver, Rewriter, CI fixer |
| `check`   | Reviewer, PR reviewer, Tester, CI debugger          |
| `explore` | Scout, Planner                                      |
| `write`   | Scribe, Docs, Report, Wireframe                     |

- The tint goes on the icon. A labelled chip adds a faint wash (8%) and a faint
  ring (25%) of the same tone. The label stays neutral text.
- The five tokens (`--color-agent-lead`, `-build`, `-check`, `-explore`,
  `-write`) sit at least 40 degrees apart in hue and share one lightness and
  chroma per theme (0.78 and 0.12 in dark, 0.465 in light), so none shouts
  louder than another and each reads on both themes (`agentKindTone.test.ts`).
- A kind the app does not know, and an agent that left the session, stay in the
  muted grey with no ring.
- A tone is a kind of work, never a state. `success`, `warning` and `danger`
  keep the state meanings.

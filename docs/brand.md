# Brand

> **Read this when** you are drawing the mascot, the lockup, an app icon, a
> social image or anything else that carries Goodboy's identity. **Not for**
> in-product color, spacing and component rules (see [DESIGN.md](../DESIGN.md))
> or the words on any of it (see [writing.md](./writing.md)).

This file covers the identity: the mascot, the lockup, and how both hold up on
screens nobody here controls. `DESIGN.md` covers how the product looks while you
use it.

## The mascot

The one true asset is a **white-on-transparent PNG**. The same file lives in
two places:

- `packages/ui/src/assets/mascot.png`
- `website/src/assets/mascot.png`

It is never drawn as a coloured image. It is a **mask**: the surface
underneath fills it with colour. `DogMascot` does this with a CSS mask, and
every rendered card uses the same mask in CSS.

The drawing inside that PNG sits in the exact middle of its canvas. In the
512px square, the visible part leaves 25px on the left and right, and 92px at
the top and bottom. Centre the mask box and the mark is centred. Nothing that
uses it may nudge it.

That single rule keeps the dog the same dog in the app, on the site, in an
avatar and in a favicon. It also means a colour change is a token change,
never a new file.

- **Never recolour by exporting a new PNG.** Change the fill.
- **Never rotate, skew, add a shadow, outline or gradient to it.** At 24 px,
  where it shows up most often, the mask has no room for any of that.
- **Never place the glyph beside the wordmark when the mascot is already
  present** in the same frame, as a watermark or as the avatar next to it.

## The lockup

`website/src/components/Logo.tsx` is the lockup: the mask in white on a black
tile, then the word `Goodboy`. It has no tagline, no registered mark and no
second line.

The app draws the mark as the same black tile in three places, all through
`BrandTile` (`shared/components/BrandTile.tsx`) with the shared ratios and
`--color-brand`:

- the boot splash, 84px, drawn by `BootBrand`;
- the launcher on Workspaces, 40px;
- the setup header, 24px.

It is always the whole tile. Empty states inside a workspace and agent kinds
use a concept tile (`ConceptTile`), the stage chips or
the kind chip. `dog-mascot-only-marks-the-brand.test.ts` keeps `DogMascot`
inside `BrandTile` alone and pins the importers of `BrandTile` to
`BootBrand.tsx`, `WizardHeader.tsx` and
`WorkspaceLauncher/index.tsx`.

The tile has one shape everywhere except the three exceptions below:

| Ratio       | Value   | Meaning                             |
| ----------- | ------- | ----------------------------------- |
| Mark scale  | `0.76`  | Mask box against the tile side      |
| Tile radius | `0.28`  | Corner radius against the tile side |
| Mark inset  | derived | `(1 - 0.76) / 2` on **both** axes   |

The inset is calculated, never typed in. An offset that differs between the
two axes is a bug: it puts the mark off centre on every surface.

**The app icon is the one deliberate exception.** It uses
`APP_ICON_MARK_SCALE_EXCEPTION` in `website/scripts/brand-assets/tileMetrics.mjs`,
which is a smaller `0.66`. The dock shows the icon between 32 and 64px, and at
that size the dog's outline needs space around it to stay readable. Nothing
else changes: the badge uses the shared `0.76`, and the
inset is still calculated on both axes.

**The favicon is the second deliberate exception.** It uses
`FAVICON_TILE_RADIUS_EXCEPTION`, a radius of `0`, so the tile fills its whole
square. Google search results crop the favicon into a circle on a white plate:
a rounded tile left a white ring around a small dog, while a full square
becomes a black disc. The favicon mark scale is `FAVICON_MARK_SCALE_EXCEPTION`,
`1`: at 16 to 28px in a results page the dog needs the whole disc to read, and
its outline still clears the circle because the dog is wider than it is tall.

**The site logo is the third deliberate exception.** It is a circle, because it
sits in a bar of round shapes, next to its own word in a pill. In the bar the
circle and the pill take the same glass as the links and the GitHub button; in
the footer, on the dark page, the circle is the plain black tile. The mark
scale is `0.62`, in `website/src/components/Logo.tsx`, so the ears stay clear of the
edge. A fourth exception needs a reason as concrete as these three.

The word is always **Goodboy**: one word, capital G. Never `GoodBoy`, never
`goodboy` in running text, never an abbreviation. `GB` is not a short form of
anything here.

## Colour

The identity colour of the product is `--color-primary`. The website keeps its
own `--accent` token for the same role. Read the tokens, do not retype them.

The tile behind the mark is **black, never the primary colour**. It is the same
value on the site, in the favicon and in the app icon: `--brand-tile` in
`website/src/styles/base.css` and `--color-brand` in `apps/desktop/src/styles.css`.
The generator refuses to run when those two disagree.

The tile is the same `#0b0b0d` square with the white dog in the dark and the
light theme, drawn flat on the background. Glass shows in two places only: the
social pictures and the README logo have a glass top
([Social formats](#social-formats)), and the circle in the site's bar is all
glass, like the shapes around it. The boot splash, Workspaces and the
setup header show it alone, where it reads as the app icon. The working chrome
(top bar, sidebar) draws no mark.
On the favicon and the dock the tile stands alone.
`brand-mark-is-centered-in-its-tile.test.ts` checks the centring and the tile
ratios.

The background is white on the site and charcoal in the app, and both are
correct. An asset made for one does not automatically work on the other. So a
social image says which background it was built for.

## Type

The app is set in **Inter**, one variable Latin file with weights 100 to 900
and an optical axis from 14 to 32. It ships once, in
`apps/desktop/src/assets/fonts/`, and the exported report embeds the same bytes
as a data URI. `app-font-is-inter.test.ts` fails when the two copies differ.
Another surface that sets Inter uses this exact file, never a different cut or
a second subset.

The file carries `calt`, `tnum`, fractions and kerning, and no character
variants or stylistic sets. The single-storey `a` and the open digits that
Inter is known for are not in it, so they are not part of the brand. Code stays
in the system mono stack. The type roles and where each feature is on live in
[DESIGN-SYSTEM.md](../packages/ui/DESIGN-SYSTEM.md#type-scale).

## Provider and integration marks

When an asset shows what Goodboy works with, the logos come from the code, not
from a designer's memory. The agents come from `PROVIDER_IDS` in
`packages/types/src/provider-registry.ts`. The rest come from the integration
union in `packages/types/src/workspace.ts`. The glyphs themselves live in
`packages/ui/src/components/brandIcons.tsx`, and the colours in the
`--color-provider-*` tokens in `apps/desktop/src/styles.css`. `CopilotIcon`
(`packages/ui/src/components/CopilotIcon.tsx`) is the 24 pixel mark of the
MIT-licensed Primer Octicons (`@primer/octicons` 19.42.0, copyright GitHub
Inc.), copied path for path, and its token is the neutral of the GitHub mark in
both themes.

Two rules stop a row of logos from looking like a partner page:

- **Show a category completely or not at all.** Showing four providers out of
  all of them claims that those four are the ones
  that matter.
- **Label the rows.** With `Agents` and `Your work` as labels, a grid of logos
  reads like a sentence. Without labels, the same logos look like integrations
  we got permission to display.

An asset with such a row carries a date, because the lists change. When a new
provider is added, the asset is out of date until someone regenerates it.

## Social formats

The sizes below are what each platform really shows, not what its help page
suggests. Every one of these is generated, never cropped by hand.

| Surface                     | Size                      | Keep clear                                                                 |
| --------------------------- | ------------------------- | -------------------------------------------------------------------------- |
| Avatar                      | 1024x1024                 | The corners, because of the circle crop                                    |
| og-image                    | 1200x630, rendered at 2x  | The bottom left corner, where X writes the domain                          |
| GitHub social preview       | 1280x640, rendered at 2x  | The top and bottom 80 px, which GitHub cuts in its lists                   |
| X header                    | 1500x600, rendered at 2x  | Bottom left, under the avatar. X asks for 1500x500 but crops to this shape |
| X post                      | 1600x900, rendered at 2x  | Nothing, X shows all of it                                                 |
| LinkedIn company cover      | 1128x191, rendered at 2x  | The left 270 px, under the company logo                                    |
| X logo                      | 800x800, rendered at 2x   | The corners, because of the circle crop                                    |
| README logo                 | 176x176, rendered at 2x   | Nothing, it is drawn at 88 px with its own rounded corners                 |
| LinkedIn logo               | 800x800, rendered at 2x   | The top half sits over the cover, the corners are rounded                  |
| LinkedIn profile background | 1584x396, rendered at 2x  | The left third, under the profile photo                                    |
| LinkedIn post               | 1080x1350, rendered at 2x | Nothing, it also fits an Instagram post                                    |
| Story                       | 1080x1920, rendered at 2x | The top 250 px and the bottom 300 px, under the buttons of the app         |
| Product Hunt gallery        | 1270x760, rendered at 2x  | Nothing                                                                    |

Every picture but the avatar and the three logos is one card with its own layout, never a crop of
another: `website/scripts/brand-assets/social/LAYOUTS.mjs` places the words and
the window for each surface. They share the same words, which say what Goodboy
is, and the whole app, flat and never tilted, on the website's sunrise. The X
header and the LinkedIn covers have no lockup, because the picture next to them
already shows it.

The window is wider than the space it gets and runs off the right edge, like on
a real desk. The model names fall outside the picture, so a white row above it shows
every agent and tool with a mark (`website/scripts/brand-assets/readers/readLogoPaths.mjs` reads them from the README
row `docs/readme/readme-logos-dark.svg`).

The X, LinkedIn and README logos are the avatar with a glass top: a blurred piece
of a cover, fading to the black tile, with a light rim that follows the shape
each page cuts. X shows a circle, LinkedIn rounds the corners to 13% of the
width, and the README logo carries its own corners.
`website/scripts/brand-assets/social/GLASS_LOGOS.mjs` holds the piece and the
rim of each one. They only fit the current covers, so draw them again after a
cover changes. The logo next to the name on the cards is the same glass, over
the sky of the card itself. The avatar stays black, for every place where
nothing sits behind it.

The pictures live in `website/scripts/brand-assets/source/`: `window.avif` is
the Agents view shot at 1280x640 with a transparent shell, to retake when that
view changes. `sky-card.avif` and `sky-tall.avif` come from
`website/scripts/draw-landscape.mjs` with the `card` hour of
`website/scripts/landscape/HOURS.mjs`, the sun behind the window. `mascot-large.png`
is the outline of `packages/ui/src/assets/mascot.png` redrawn at 2048 px, because
the original looks soft at the size of a logo.

They are JPEG at twice their size: at 1x the text looks soft
on the screens people have. Keep the og-image under 600 KB, some chat apps skip
a heavier one, and the GitHub one under its 1 MB limit. The URL in the page heads (`website/src/prerender/pageHead.ts`)
carries a `?v=` suffix. Bump it whenever the file changes, because scrapers
cache by URL. `/og-image.png`, the address before the JPEG, redirects to it. The
GitHub preview is uploaded by hand in the repository settings, under Social
preview.

A banner shows up much smaller than it is made. 1500 px wide becomes about 600
on desktop and 440 on mobile. Anything under about 40 px in the source can't be
read where people actually see it. That is why the thin LinkedIn cover has no
logos at all.

## Rendering

Assets are rendered with **system Chrome headless**, from an HTML card that
uses the real tokens and the real mask. `ffmpeg` then writes the final file, so
the project needs no image library.

```
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --headless=new --disable-gpu --no-sandbox --hide-scrollbars \
  --allow-file-access-from-files --force-device-scale-factor=1 \
  --window-size=WxH --screenshot=out.png file:///path/card.html
```

Chrome renders `oklch()` and CSS masks exactly, so the card uses the same
colour space the product ships in. Some surfaces compress images hard. For
those, render at `--force-device-scale-factor=2` and let the platform scale it
down. The LinkedIn cover needs this.

`website/scripts/build-brand-assets.mjs` owns every generated surface (its modules sit in `website/scripts/brand-assets/`): the
social formats above, plus `favicon` and `app-icon`. To rebuild one
surface and leave the rest alone, pass its slug:

```
node scripts/build-brand-assets.mjs app-icon
```

`favicon` writes the whole of `website/public/favicon.svg`, tile and glyph
together, so nobody edits any attribute in it by hand. It then renders that SVG
to PNGs at 48, 96 and 192px, an `apple-touch-icon.png` at 180px and a
`favicon.ico` holding 16, 32 and 48px. Google stores a small raster of an
SVG-only favicon and enlarges it in results, so the dog came out blocky; the
PNGs give it a sharp source at a multiple of 48px. The sizes live in
`FAVICON_PNG_FILES` and `FAVICON_ICO_SIZES`, and the organization logo in the
structured data points at `favicon-192.png`. Every page links the whole set from
`website/head.html`. `app-icon` renders a
1024px card and hands it to the Tauri CLI. The CLI writes the PNG set, the
`.icns` and the `.ico` into `apps/desktop/src-tauri/icons`. The CLI writes the
`.icns` chunks in a random order. So the script compares the chunk contents,
not the raw bytes, and leaves the file alone when only the order changed.
Never paste a binary into that directory by hand: rerun the surface.

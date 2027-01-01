# Drag and drop

> **Read this when** you drag a row, a panel or a session, or draw where it will
> land. **Not for** the resize handle of a split (see [shell.md](shell.md)).

## Panels and sessions

### Drop marks

One component, `DropMarks` (`dropRoom/`), draws every drop in the stage and the
dock with four marks and no words. The **edge bar** is a line on the edge a
panel can go to: 2px at 56% of the text colour (`drop-edge`) while quiet, 3px
primary (`drop-edge-armed`) when the pointer is in its hit area, a 1px halo of
the background colour on both sides, 12px short of each end and 4px inside the
cell (`dropEdgeBarOf`). The **landing** (`drop-landing`) is the exact rectangle
the commit produces, from the same function the drop runs: a 2px primary stroke
inside, an opaque `landing-wash` fill (14% primary over the background, so it
reads in light as in dark), the `--radius-frame` radius, a 1px background ring.
The **insert line** (`drop-insert`) is 2 by 24px in a tab strip, and as thin as
its rect when it lies between two rows, with the head under it washed
(`drop-wash`, primary at 14% over the head, so the tabs stay readable through
it; none under forced colors). A **replace** is the landing inset 4px inside the
target cell, with the radius reduced by 4px. Only a target the layout model can
honour is drawn (`paneMarksOf` asks the judge), only the ones near the pointer
(`paneNearMarksOf`), and the edges that face each other across a gap are one bar
in the gap, and every mark is at least 3:1 on the background, the drawer and the
shell in both themes (`drop-marks.test.ts`). Under forced colors the bars and
the line are `Highlight` (the quiet bar `CanvasText`) and the landing is a 2px
`Highlight` border on `Canvas`. Marks fade in by opacity in `--duration-quick`,
quiet to armed is a colour change, and nothing animates `left`, `top`, `width`
or `height`; under reduced motion they appear in place. Dashed borders stay for
files dragged from the system (`drop-zone`).

### Make room

The cell under the pointer is not marked by a card: after 80 ms of hover intent
the cells move to the rect the drop will really give them (in the dock the
places the next layout solves, the lifted panel included; on the stage the exact
landing rects of the tree, also for a dock guest) and the landing sits in the
space they open. `useDropMakeRoom` is the one owner of that move for the stage
and the dock (the dock calls it through `useDockLiveRooms`, which moves the dock
panes, the page and the session cells to the places the next layout gives them;
a torn Terminal shell calls it through `useDockPaneRoom`): a `transform` plus
width and height in `--duration-base` and `--ease-enter`, put back when the
pointer leaves, on Esc or when the cell goes, and applied with no transition
under reduced motion. No feature writes its own copy of it.

### Drop chip

`DropChip` is the one chip, glued to the pointer 12px right and 16px below it
and flipping near the window edges: the title of what is dragged, and under it
the result in the developer's words once a target is armed, each on one line cut
with an ellipsis at 288px; the chip takes its own width, so a flip at the right
edge never squeezes it. It sits on the `drop-chip` utility (opaque `floating`, a
`CanvasText` hairline under forced colors) with `shadow-lg` and `floating-edge`.
The one live region (`data-drop-live`) carries the same words for a screen
reader, for the pointer and the keyboard alike.

### One grid shows several sessions

`paneRectsOf` places a tree of cells (`PaneNode`: a leaf is a session, a split
is a row or a column with weights that add up to 1). Between two cells sits a
`SplitHandle` in an 8px gap, with a 400px minimum width and a 320px minimum
height per cell, at most three in a row, two in a column and four in all
(`PANE_LIMITS`, `paneFitOf`). The pure helpers (`paneInsertBeside`,
`paneRemove`, `paneSwap`, `paneReplace`, `paneWithWeights`, `paneNeighbourOf`)
never mutate the tree. A drag from any row, or from the head of a placed cell
(`StageCellGrip`, a button that also moves it with the arrow keys through
`moveStageCell`), starts through `usePaneDrag`, the stage registers its cells
with `paneDropRegistry`, and `PaneDropGhost` draws the near edge bars
(`paneMarksOf` asks the judge, so a side that would not fit is not drawn, and
the two edges that face each other across a gap become one bar in the gap), the
landing or the replace mark, and the chip, all through `DropMarks`. A side
splits (top, bottom, left or right), the middle of a cell swaps or replaces, and
the refusals say why (`paneFitSentenceOf`). The zones are measured once at the
lift (`PaneDragView.cells`), so the cells that make room never move the hit
areas. The drag uses the dock's chip surface, escape layer and
`SPLIT_DRAG_ATTRIBUTE`, never a second engine, and no feature draws its own drop
zone or its own make-room move.

## Rows

### Row drag

A list whose rows change place uses `@goodboy/ui/row-drag`, never a mark over
its names. `RowLift` is the row itself at the pointer (`row-lift`: `floating`
under the row, `shadow-md`, 102%), with one word beside it only when the place
does not say the result. The list renders the order the drop will give, with the
dragged row as an empty slot (`row-slot`, 7% of the text colour), and
`rowsMakeRoom` slides every row that moved by `transform` in `--duration-base`,
also when the list changes during the drag. On drop the lifted row travels to
its slot in `--duration-base`, then the real row takes its place; on Esc it
travels back. Off every place its content fades to half. `dragEdgeScroll`
scrolls a list while the pointer rests near its end. The sidebar sessions are
its user.

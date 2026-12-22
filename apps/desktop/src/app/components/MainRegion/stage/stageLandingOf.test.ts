import { PANE_LIMITS, type PaneNode } from '@goodboy/ui';
import { shellFrameOf, type DockFrameAnswer } from '@goodboy/ui/dock-frame';
import { describe, expect, it } from 'vitest';
import { stageLandingOf } from './stageLandingOf';

const TREE: PaneNode = { kind: 'leaf', id: 'ledger-core' };

const GUTTER = PANE_LIMITS.gapPx;

const DOCK_GUTTER = 12;

const BOX = { x: 40, y: 20, width: 1000, height: 600 };

const COLUMN = { width: 400, dragMax: 600, panes: [{ key: 'terminal', weight: 1 }] };

const SECOND = { width: 400, dragMax: 600, panes: [{ key: 'browser', weight: 1 }] };

const STACKS: DockFrameAnswer = {
  grid: { x: 1052, y: 20, width: 400, height: 600 },
  now: { boxes: [COLUMN], mode: 'push' },
  next: { boxes: [COLUMN, SECOND], mode: 'push' },
};

const FLOATS: DockFrameAnswer = {
  ...STACKS,
  next: { boxes: [COLUMN], mode: 'over' },
};

type AnswerParams = {
  readonly answer: DockFrameAnswer;
};

const landingOf = ({ answer }: AnswerParams) =>
  stageLandingOf({
    tree: TREE,
    anchorId: 'ledger-core',
    draggedId: 'notify-relay',
    zone: {
      kind: 'edge',
      anchorId: 'ledger-core',
      side: 'right',
      rect: { x: 0, y: 0, width: 0, height: 0 },
    },
    origin: { x: BOX.x, y: BOX.y },
    width: BOX.width,
    height: BOX.height,
    pageWidthOf: ({ width, height }) =>
      shellFrameOf({
        grid: answer.grid,
        boxes: answer.next.boxes,
        page: {
          rect: { x: 0, y: 0, width, height },
          now: answer.now,
          next: answer.next,
        },
      }).page?.width ?? width,
  }) ?? [];

describe('the landing of a session on the stage', () => {
  it('is drawn at the page width the dock leaves once the new cell makes it stack a column', () => {
    const cells = landingOf({ answer: STACKS });
    const total = cells.reduce((sum, cell) => sum + cell.rect.width, 0) + GUTTER;

    expect(total).toBe(BOX.width - 400 - DOCK_GUTTER);
  });

  it('is drawn at the page width the dock gives back when it floats', () => {
    const cells = landingOf({ answer: FLOATS });
    const total = cells.reduce((sum, cell) => sum + cell.rect.width, 0) + GUTTER;

    expect(total).toBe(BOX.width + 400 + DOCK_GUTTER);
  });

  it('keeps the measured width when no dock answers', () => {
    const cells = stageLandingOf({
      tree: TREE,
      anchorId: 'ledger-core',
      draggedId: 'notify-relay',
      zone: {
        kind: 'edge',
        anchorId: 'ledger-core',
        side: 'right',
        rect: { x: 0, y: 0, width: 0, height: 0 },
      },
      origin: { x: BOX.x, y: BOX.y },
      width: BOX.width,
      height: BOX.height,
    });
    const total = (cells ?? []).reduce((sum, cell) => sum + cell.rect.width, 0) + GUTTER;

    expect(total).toBe(BOX.width);
  });
});

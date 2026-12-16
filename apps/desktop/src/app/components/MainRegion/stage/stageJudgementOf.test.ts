import { describe, expect, it } from 'vitest';
import type { PaneNode } from '@goodboy/ui';
import { stageJudgementOf } from './stageJudgementOf';

const PAIR: PaneNode = {
  kind: 'split',
  axis: 'row',
  weights: [0.5, 0.5],
  children: [
    { kind: 'leaf', id: 'ledger-core' },
    { kind: 'leaf', id: 'notify-relay' },
  ],
};

const RECT = { x: 0, y: 0, width: 100, height: 100 } as const;

const base = {
  tree: PAIR,
  anchorId: 'ledger-core',
  draggedId: 'payments-api',
  isDraggedKnown: true,
  zoneTitle: 'Payout delay notice',
  hints: { isTerminalOpen: false, isSidebarShown: true },
  width: 1440,
  height: 900,
} as const;

describe('what a drop on the stage means', () => {
  it('opens beside on an edge with room, and says where', () => {
    const judged = stageJudgementOf({
      ...base,
      zone: { kind: 'edge', anchorId: 'notify-relay', side: 'right', rect: RECT },
    });

    expect(judged).toEqual({ isAllowed: true, label: 'Right of Payout delay notice' });
  });

  it('names both sessions when the target is the gap between them', () => {
    const judged = stageJudgementOf({
      ...base,
      zoneTitle: 'Stop retried webhooks',
      twinTitle: 'Payout delay notice',
      zone: { kind: 'edge', anchorId: 'ledger-core', side: 'right', rect: RECT },
    });

    expect(judged).toEqual({
      isAllowed: true,
      label: 'Between Stop retried webhooks and Payout delay notice',
    });
  });

  it('refuses a fourth cell in a row at a narrow window', () => {
    const judged = stageJudgementOf({
      ...base,
      width: 1100,
      zone: { kind: 'edge', anchorId: 'notify-relay', side: 'right', rect: RECT },
    });

    expect(judged).toEqual({ isAllowed: false, sentence: 'Hide the sidebar to make room.' });
  });

  it('names the Terminal in a refusal only when it is open', () => {
    const zone = { kind: 'edge', anchorId: 'notify-relay', side: 'right', rect: RECT } as const;
    const open = stageJudgementOf({
      ...base,
      width: 1100,
      zone,
      hints: { isTerminalOpen: true, isSidebarShown: false },
    });
    const closed = stageJudgementOf({
      ...base,
      width: 1100,
      zone,
      hints: { isTerminalOpen: false, isSidebarShown: false },
    });

    expect(open).toEqual({ isAllowed: false, sentence: 'Close the Terminal to make room.' });
    expect(JSON.stringify(closed)).not.toContain('Terminal');
  });

  it('swaps a session already on the stage, and shows one that is not', () => {
    const onStage = stageJudgementOf({
      ...base,
      draggedId: 'notify-relay',
      zone: { kind: 'swap', targetId: 'ledger-core', rect: RECT },
    });
    const other = stageJudgementOf({
      ...base,
      zone: { kind: 'swap', targetId: 'ledger-core', rect: RECT },
    });

    expect(onStage).toEqual({ isAllowed: true, label: 'Swap with Payout delay notice' });
    expect(other).toEqual({ isAllowed: true, label: 'Replace Payout delay notice' });
  });

  it('refuses a session of another workspace and the cell itself', () => {
    const foreign = stageJudgementOf({
      ...base,
      isDraggedKnown: false,
      zone: { kind: 'edge', anchorId: 'ledger-core', side: 'left', rect: RECT },
    });
    const same = stageJudgementOf({
      ...base,
      draggedId: 'ledger-core',
      zone: { kind: 'edge', anchorId: 'ledger-core', side: 'left', rect: RECT },
    });

    expect(foreign.isAllowed).toBe(false);
    expect(same.isAllowed).toBe(false);
  });

  it('lets a drop open the session when nothing is open', () => {
    const judged = stageJudgementOf({
      ...base,
      tree: null,
      anchorId: null,
      zone: { kind: 'swap', targetId: 'ledger-core', rect: RECT },
    });

    expect(judged.isAllowed).toBe(true);
  });

  it('refuses a move that would leave the layout as it is', () => {
    const judged = stageJudgementOf({
      ...base,
      draggedId: 'ledger-core',
      zone: { kind: 'edge', anchorId: 'notify-relay', side: 'left', rect: RECT },
    });

    expect(judged.isAllowed).toBe(false);
  });
});

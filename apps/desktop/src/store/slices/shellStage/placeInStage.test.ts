import { describe, expect, it } from 'vitest';
import type { PaneNode } from '@goodboy/ui';
import { parseShellStage } from './parseShellStage';
import { serializeShellStage } from './serializeShellStage';
import { stageTreeWithoutGone } from './stageTreeWithoutGone';

const LEDGER: PaneNode = { kind: 'leaf', id: 'session-ledger-core' };
const BOARD: PaneNode = { kind: 'leaf', id: '@board' };
const TERMINAL: PaneNode = { kind: 'tool', key: 'terminal' };

const row = (...children: ReadonlyArray<PaneNode>): PaneNode => ({
  kind: 'split',
  axis: 'row',
  weights: children.map(() => 1 / children.length),
  children,
});

const versionOf = (tree: PaneNode): unknown => JSON.parse(serializeShellStage({ tree })).v;

describe('the saved grid of a page', () => {
  it('has its own version only while a page is in it, so an older build sees no grid', () => {
    expect(versionOf(row(LEDGER, { kind: 'leaf', id: 'session-notify-relay' }))).toBe(1);
    expect(versionOf(row(LEDGER, TERMINAL))).toBe(2);
    expect(versionOf(row(LEDGER, BOARD))).toBe(3);
    expect(versionOf(row(TERMINAL, LEDGER, BOARD))).toBe(3);
  });

  it('comes back as it was saved', () => {
    const tree = row(LEDGER, BOARD);

    expect(parseShellStage({ raw: serializeShellStage({ tree }) })).toEqual(tree);
  });

  it('drops a page this build does not know and keeps the rest', () => {
    const tree = row(LEDGER, { kind: 'leaf', id: '@later' }, BOARD);
    const raw = JSON.stringify({ v: 3, tree });

    expect(parseShellStage({ raw })).toMatchObject({
      axis: 'row',
      children: [LEDGER, BOARD],
    });
  });

  it('never counts the Board as a session that is gone', () => {
    const { tree, goneCount } = stageTreeWithoutGone({
      tree: row(LEDGER, BOARD),
      liveIds: new Set(['session-ledger-core']),
    });

    expect(goneCount).toBe(0);
    expect(tree).toEqual(row(LEDGER, BOARD));
  });
});

import { describe, expect, it } from 'vitest';
import { dockLayoutAfterMove } from '../dockLayoutAfterMove';
import type { DockMoveTarget } from '../dockMoveTarget';

type MoveParams = {
  readonly columns: ReadonlyArray<ReadonlyArray<string>>;
  readonly bottom?: ReadonlyArray<string>;
  readonly key: string;
  readonly target: DockMoveTarget;
};

const move = ({ columns, bottom = [], key, target }: MoveParams) =>
  dockLayoutAfterMove({ columns, groups: {}, bottom, key, unit: 'panel', target });

describe('a panel sent under the page', () => {
  it('leaves the dock and joins the region', () => {
    expect(
      move({
        columns: [['terminal'], ['browser']],
        key: 'browser',
        target: { at: 'bottom', index: 0 },
      }),
    ).toMatchObject({ columns: [['terminal']], bottom: ['browser'] });
  });

  it('lands before or after a cell already there by its index', () => {
    const base: Omit<MoveParams, 'target'> = {
      columns: [['terminal']],
      bottom: ['browser'],
      key: 'terminal',
    };

    expect(move({ ...base, target: { at: 'bottom', index: 0 } })).toMatchObject({
      bottom: ['terminal', 'browser'],
    });
    expect(move({ ...base, target: { at: 'bottom', index: 1 } })).toMatchObject({
      bottom: ['browser', 'terminal'],
    });
  });

  it('reorders inside a full region', () => {
    expect(
      move({
        columns: [['ask']],
        bottom: ['terminal', 'browser'],
        key: 'browser',
        target: { at: 'bottom', index: 0 },
      }),
    ).toMatchObject({ bottom: ['browser', 'terminal'] });
  });

  it('comes back beside the page', () => {
    expect(
      move({ columns: [['ask']], bottom: ['terminal'], key: 'terminal', target: { at: 'page' } }),
    ).toMatchObject({ bottom: [] });
  });
});

// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook } from '@testing-library/react';
import type { DockGridCell } from '@goodboy/ui';
import { restoreShellPanel } from '../../../shared/shellFocus/restoreShellPanel';
import { useRestoreDockOnChange } from '../useRestoreDockOnChange';
import { openKeysOf } from './openKeysOf';

vi.mock('../../../shared/shellFocus/restoreShellPanel', () => ({
  restoreShellPanel: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const cell = ({
  key,
  tabKeys,
}: {
  readonly key: string;
  readonly tabKeys?: ReadonlyArray<string>;
}) =>
  ({
    key,
    sizing: 'side',
    ...(tabKeys === undefined ? {} : { tabs: { keys: tabKeys, active: key, members: [] } }),
  }) satisfies DockGridCell;

type Props = {
  readonly maximized: string | null;
  readonly tabKeys: ReadonlyArray<string>;
};

const useHosted = ({ maximized, tabKeys }: Props): void =>
  useRestoreDockOnChange({
    maximized,
    open: openKeysOf({
      dockGrid: {
        columns: [[cell({ key: 'terminal', tabKeys })]],
        bottom: { cells: [cell({ key: 'browser' })], height: null },
      },
    }),
  });

describe('openKeysOf', () => {
  it('lists the lead of a column, every tab of its group and the bottom cells once', () => {
    expect(
      openKeysOf({
        dockGrid: {
          columns: [[cell({ key: 'terminal', tabKeys: ['terminal', 'monitor'] })]],
          bottom: { cells: [cell({ key: 'browser' })], height: null },
        },
      }),
    ).toEqual(['terminal', 'monitor', 'browser']);
  });

  it('keeps a maximized second tab and restores when it closes', () => {
    const initialProps: Props = { maximized: null, tabKeys: ['terminal', 'monitor'] };
    const { rerender } = renderHook((props: Props) => useHosted(props), { initialProps });
    rerender({ maximized: 'monitor', tabKeys: ['terminal', 'monitor'] });
    expect(restoreShellPanel).not.toHaveBeenCalled();

    rerender({ maximized: 'monitor', tabKeys: ['terminal'] });
    expect(restoreShellPanel).toHaveBeenCalledTimes(1);
  });
});

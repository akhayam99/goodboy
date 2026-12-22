// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook } from '@testing-library/react';
import { restoreShellPanel } from '../../../shared/shellFocus/restoreShellPanel';
import { useRestoreDockOnChange } from './index';

vi.mock('../../../shared/shellFocus/restoreShellPanel', () => ({
  restoreShellPanel: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

type Props = {
  readonly maximized: string | null;
  readonly open: ReadonlyArray<string>;
};

const untouched: Props = { maximized: null, open: ['terminal', 'browser'] };

describe('useRestoreDockOnChange', () => {
  it('leaves a maximized tool alone while the open tools stay the same', () => {
    const { rerender } = renderHook((props: Props) => useRestoreDockOnChange(props), {
      initialProps: untouched,
    });
    rerender({ maximized: 'terminal', open: ['terminal', 'browser'] });

    expect(restoreShellPanel).not.toHaveBeenCalled();
  });

  it('restores when the maximized tool closes', () => {
    const { rerender } = renderHook((props: Props) => useRestoreDockOnChange(props), {
      initialProps: { maximized: 'terminal', open: ['terminal', 'browser'] },
    });
    rerender({ maximized: 'terminal', open: ['browser'] });

    expect(restoreShellPanel).toHaveBeenCalledTimes(1);
  });

  it('restores when another tool opens, so the new tool is not hidden', () => {
    const { rerender } = renderHook((props: Props) => useRestoreDockOnChange(props), {
      initialProps: { maximized: 'terminal', open: ['terminal'] },
    });
    rerender({ maximized: 'terminal', open: ['terminal', 'ask'] });

    expect(restoreShellPanel).toHaveBeenCalledTimes(1);
  });

  it('keeps a tool maximized in the same moment it opens', () => {
    const { rerender } = renderHook((props: Props) => useRestoreDockOnChange(props), {
      initialProps: { ...untouched, open: ['terminal'] },
    });
    rerender({ maximized: 'assistant', open: ['terminal', 'assistant'] });

    expect(restoreShellPanel).not.toHaveBeenCalled();
  });

  it('does nothing when nothing is maximized', () => {
    const { rerender } = renderHook((props: Props) => useRestoreDockOnChange(props), {
      initialProps: { maximized: null, open: ['terminal'] },
    });
    rerender({ maximized: null, open: [] });

    expect(restoreShellPanel).not.toHaveBeenCalled();
  });
});

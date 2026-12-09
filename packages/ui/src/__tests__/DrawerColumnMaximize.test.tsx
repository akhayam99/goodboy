// @vitest-environment happy-dom

import { useContext, useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { DockCellContext } from '../dockCellContext';
import { DrawerColumn } from '../components/DrawerColumn';
import type { DockGridCell, DockGridSpec } from '../dockGridSpec';

type ObserverCallback = (entries: ReadonlyArray<{ contentRect: { width: number } }>) => void;

const mounts: string[] = [];

const unmounts: string[] = [];

const TERMINAL: DockGridCell = { key: 'terminal', sizing: 'side' };

const BROWSER: DockGridCell = { key: 'browser', sizing: 'tool' };

const SCRIPTS: DockGridCell = { key: 'scripts', sizing: 'tool' };

const stubColumn = () => {
  class Observer {
    private readonly callback: ObserverCallback;
    constructor(callback: ObserverCallback) {
      this.callback = callback;
    }
    observe() {
      this.callback([{ contentRect: { width: 2600 } }]);
    }
    disconnect() {}
  }
  vi.stubGlobal('ResizeObserver', Observer);
};

const Probe = () => {
  const key = useContext(DockCellContext) ?? 'none';
  useEffect(() => {
    mounts.push(key);
    return () => {
      unmounts.push(key);
    };
  }, [key]);
  return <p data-probe={key}>{`${key} body`}</p>;
};

type SpecParams = {
  readonly maximized: string | null;
};

const specOf = ({ maximized }: SpecParams): DockGridSpec => ({
  columns: [[TERMINAL], [BROWSER]],
  bottom: { cells: [SCRIPTS], height: null },
  focus: 'terminal',
  maximized,
  onFocus: vi.fn(),
  onMaximize: vi.fn(),
  onRestore: vi.fn(),
});

const columnOf = ({ spec }: { readonly spec: DockGridSpec }) => (
  <DrawerColumn
    main={<p>board</p>}
    drawer={<Probe />}
    dockGrid={spec}
    ariaLabel="Side panel"
    resizeLabel="Resize side panel"
  />
);

const probeOf = ({ key }: { readonly key: string }): Element | null =>
  document.querySelector(`[data-probe="${key}"]`);

const hiddenOf = ({ key }: { readonly key: string }): boolean => {
  const holder = probeOf({ key })?.closest('[data-dock-parked], [data-dock-foot-parked]') ?? null;
  return holder !== null;
};

beforeEach(() => {
  localStorage.clear();
  mounts.length = 0;
  unmounts.length = 0;
  stubColumn();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('maximizing a dock panel', () => {
  it('keeps every panel mounted on the same element while one fills the area, then restores', () => {
    const view = render(columnOf({ spec: specOf({ maximized: null }) }));
    const before = {
      terminal: probeOf({ key: 'terminal' }),
      browser: probeOf({ key: 'browser' }),
      scripts: probeOf({ key: 'scripts' }),
    };
    expect(before.terminal).not.toBeNull();
    expect(before.browser).not.toBeNull();
    expect(before.scripts).not.toBeNull();
    const mountedBefore = [...mounts].sort();

    view.rerender(columnOf({ spec: specOf({ maximized: 'browser' }) }));

    expect(probeOf({ key: 'terminal' })).toBe(before.terminal);
    expect(probeOf({ key: 'browser' })).toBe(before.browser);
    expect(probeOf({ key: 'scripts' })).toBe(before.scripts);
    expect(hiddenOf({ key: 'terminal' })).toBe(true);
    expect(hiddenOf({ key: 'scripts' })).toBe(true);
    expect(hiddenOf({ key: 'browser' })).toBe(false);

    view.rerender(columnOf({ spec: specOf({ maximized: 'terminal' }) }));

    expect(probeOf({ key: 'terminal' })).toBe(before.terminal);
    expect(probeOf({ key: 'browser' })).toBe(before.browser);
    expect(hiddenOf({ key: 'browser' })).toBe(true);
    expect(hiddenOf({ key: 'terminal' })).toBe(false);

    view.rerender(columnOf({ spec: specOf({ maximized: null }) }));

    expect(probeOf({ key: 'terminal' })).toBe(before.terminal);
    expect(probeOf({ key: 'browser' })).toBe(before.browser);
    expect(probeOf({ key: 'scripts' })).toBe(before.scripts);
    expect([...mounts].sort()).toEqual(mountedBefore);
    expect(unmounts).toEqual([]);
  });

  it('keeps a bottom panel and the panels above it mounted when the bottom panel fills the area', () => {
    const view = render(columnOf({ spec: specOf({ maximized: null }) }));
    const before = {
      terminal: probeOf({ key: 'terminal' }),
      browser: probeOf({ key: 'browser' }),
      scripts: probeOf({ key: 'scripts' }),
    };

    view.rerender(columnOf({ spec: specOf({ maximized: 'scripts' }) }));

    expect(probeOf({ key: 'terminal' })).toBe(before.terminal);
    expect(probeOf({ key: 'browser' })).toBe(before.browser);
    expect(probeOf({ key: 'scripts' })).toBe(before.scripts);
    expect(document.querySelector('[data-dock-foot-covering]')).not.toBeNull();

    view.rerender(columnOf({ spec: specOf({ maximized: null }) }));

    expect(probeOf({ key: 'scripts' })).toBe(before.scripts);
    expect(probeOf({ key: 'terminal' })).toBe(before.terminal);
    expect(document.querySelector('[data-dock-foot-covering]')).toBeNull();
    expect(unmounts).toEqual([]);
  });
});

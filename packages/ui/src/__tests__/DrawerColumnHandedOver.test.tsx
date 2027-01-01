// @vitest-environment happy-dom

import { useContext } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { DrawerColumn } from '../components/DrawerColumn';
import { DrawerFrame } from '../components/DrawerFrame';
import { DockCellContext } from '../dockCellContext';
import type { DockGridSpec } from '../dockGridSpec';

const Panel = () => {
  const key = useContext(DockCellContext) ?? 'none';
  return (
    <DrawerFrame title={key} onClose={vi.fn()}>
      {key}
    </DrawerFrame>
  );
};

type SpecParams = {
  readonly keys: ReadonlyArray<string>;
};

const onFocus = vi.fn();

const specOf = ({ keys }: SpecParams): DockGridSpec => ({
  columns: keys.map((key) => [{ key, sizing: 'side' }]),
  focus: 'page',
  onFocus,
});

type HostProps = {
  readonly dockGrid: DockGridSpec | null;
};

const Host = ({ dockGrid }: HostProps) => (
  <>
    <button type="button">Team</button>
    <DrawerColumn
      main={<p>Page</p>}
      drawer={dockGrid === null ? null : <Panel />}
      dockGrid={dockGrid}
      ariaLabel="Side panel"
      resizeLabel="Resize side panel"
    />
  </>
);

const pressPlace = (): HTMLElement => {
  const place = screen.getByRole('button', { name: 'Team' });
  place.focus();
  return place;
};

describe('a dock that is built again', () => {
  afterEach(() => {
    cleanup();
    onFocus.mockClear();
  });

  it('leaves the focus where it is when the dock comes back from another host', () => {
    const { rerender } = render(<Host dockGrid={null} />);
    const place = pressPlace();
    rerender(<Host dockGrid={specOf({ keys: ['terminal', 'browser'] })} />);

    expect(screen.getByRole('region', { name: 'terminal' }).contains(place)).toBe(false);
    expect(document.activeElement).toBe(place);
  });

  it('leaves the focus where it is when the dock goes to another host', () => {
    const { rerender } = render(<Host dockGrid={specOf({ keys: [] })} />);
    pressPlace();
    rerender(<Host dockGrid={specOf({ keys: ['browser'] })} />);
    const place = pressPlace();
    rerender(<Host dockGrid={null} />);

    expect(document.activeElement).toBe(place);
  });

  it('marks the page as the focused panel, since no panel has the keys', () => {
    const { rerender } = render(<Host dockGrid={null} />);
    pressPlace();
    rerender(<Host dockGrid={specOf({ keys: ['terminal', 'browser'] })} />);

    expect(onFocus).toHaveBeenCalledWith({ key: 'page' });
  });

  it('still gives the focus to a tool that a person opens', () => {
    const { rerender } = render(<Host dockGrid={specOf({ keys: ['terminal'] })} />);
    pressPlace();
    rerender(<Host dockGrid={specOf({ keys: ['terminal', 'browser'] })} />);

    expect(screen.getByRole('region', { name: 'browser' }).contains(document.activeElement)).toBe(
      true,
    );
  });
});

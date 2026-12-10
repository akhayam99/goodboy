// @vitest-environment happy-dom

import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, renderHook } from '@testing-library/react';
import { registerEscapeLayer } from '@goodboy/ui';
import { useListSelection } from './index';

const IDS = ['a', 'b', 'c', 'd'] as const;
type Id = (typeof IDS)[number];

const click = (
  overrides: Partial<Record<'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey', boolean>>,
) => ({
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  ...overrides,
});

const key = ({
  key: name,
  isShift = false,
}: {
  readonly key: string;
  readonly isShift?: boolean;
}) => ({
  key: name,
  shiftKey: isShift,
  target: document.body,
  stopPropagation: () => undefined,
  preventDefault: () => undefined,
});

const setup = () =>
  renderHook(() => useListSelection<Id>({ orderedIds: [...IDS], containerRef: { current: null } }));

describe('useListSelection', () => {
  it('leaves a plain click to the caller while nothing is selected', () => {
    const { result } = setup();

    let isHandled = true;
    act(() => {
      isHandled = result.current.onRowClick({ id: 'a', event: click({}) });
    });

    expect(isHandled).toBe(false);
    expect(result.current.hasSelection).toBe(false);
  });

  it('toggles with the command key and then turns a plain click into a toggle', () => {
    const { result } = setup();

    act(() => {
      result.current.onRowClick({ id: 'a', event: click({ metaKey: true }) });
    });
    let isHandled = false;
    act(() => {
      isHandled = result.current.onRowClick({ id: 'c', event: click({}) });
    });

    expect(isHandled).toBe(true);
    expect(result.current.selectedIds).toEqual(['a', 'c']);
    expect(result.current.containerProps['data-selecting']).toBe(true);
  });

  it('selects a range with the shift key', () => {
    const { result } = setup();

    act(() => {
      result.current.onRowClick({ id: 'a', event: click({ metaKey: true }) });
    });
    act(() => {
      result.current.onRowClick({ id: 'c', event: click({ shiftKey: true }) });
    });

    expect(result.current.selectedIds).toEqual(['a', 'b', 'c']);
  });

  it('selects every row and clears on Escape', () => {
    const { result } = setup();

    act(() => result.current.selectAll());
    expect(result.current.selectedIds).toEqual(['a', 'b', 'c', 'd']);

    fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });
    expect(result.current.hasSelection).toBe(false);
  });

  it('closes a menu open above the selection first and clears the selection on the next Escape', () => {
    const { result } = setup();
    const onCloseMenu = vi.fn();

    act(() => result.current.selectAll());
    const unregister = registerEscapeLayer(onCloseMenu);
    fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });

    expect(onCloseMenu).toHaveBeenCalledTimes(1);
    expect(result.current.selectedIds).toEqual(['a', 'b', 'c', 'd']);

    unregister();
    fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });

    expect(result.current.hasSelection).toBe(false);
  });

  it('extends the range with shift and the arrow keys', () => {
    const { result } = setup();

    act(() => {
      result.current.onRowClick({ id: 'b', event: click({ metaKey: true }) });
    });
    act(() => result.current.containerProps.onKeyDown(key({ key: 'ArrowDown', isShift: true })));
    act(() => result.current.containerProps.onKeyDown(key({ key: 'ArrowDown', isShift: true })));

    expect(result.current.selectedIds).toEqual(['b', 'c', 'd']);
  });

  it('does nothing on Escape when nothing is selected', () => {
    const { result } = setup();

    fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });

    expect(result.current.hasSelection).toBe(false);
  });
});

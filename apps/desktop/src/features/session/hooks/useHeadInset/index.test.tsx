// @vitest-environment happy-dom

import { useContext, useLayoutEffect } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { HEAD_INSET_VAR, PANE_RHYTHM, UnderHeadContext } from '@goodboy/ui';
import { SessionHeadFrame } from '../../components/SessionHeadFrame';
import { CondensedHeadContext } from '../../condensedHeadContext';

const observers: Array<() => void> = [];

class FakeResizeObserver {
  private readonly callback: () => void;
  constructor(callback: () => void) {
    this.callback = callback;
    observers.push(callback);
  }
  observe() {}
  disconnect() {
    observers.splice(observers.indexOf(this.callback), 1);
  }
}

afterEach(() => {
  cleanup();
  observers.length = 0;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

type ProbeProps = {
  readonly label: string;
};

const Probe = ({ label }: ProbeProps) => {
  const isUnderHead = useContext(UnderHeadContext);
  return <span data-testid={label}>{isUnderHead ? 'under' : 'free'}</span>;
};

const Condense = () => {
  const setIsCondensed = useContext(CondensedHeadContext)?.setIsCondensed;
  useLayoutEffect(() => setIsCondensed?.(true), [setIsCondensed]);
  return null;
};

const bandClasses = (container: HTMLElement): ReadonlyArray<string> =>
  container.querySelector('[data-session-head-band]')?.className.split(' ') ?? [];

type HeightParams = {
  readonly px: number;
};

const sizeHead = ({ px }: HeightParams) => {
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function heightOf(
    this: HTMLElement,
  ) {
    return this.hasAttribute('data-session-head-band') ? px : 0;
  });
};

const renderFrame = () =>
  render(
    <SessionHeadFrame head={<Probe label="head" />}>
      <Probe label="page" />
    </SessionHeadFrame>,
  );

describe('useHeadInset', () => {
  it('writes the head height as the inset its page reaches under, and follows it when it grows', () => {
    vi.stubGlobal('ResizeObserver', FakeResizeObserver);
    sizeHead({ px: 92 });
    const { container } = renderFrame();
    const column = container.querySelector('[data-session-head-band]')?.parentElement ?? null;

    expect(column?.style.getPropertyValue(HEAD_INSET_VAR)).toBe('92px');

    sizeHead({ px: 128 });
    act(() => observers.forEach((callback) => callback()));

    expect(column?.style.getPropertyValue(HEAD_INSET_VAR)).toBe('128px');
  });

  it('follows a change inside the head before any observer callback, in the same task', async () => {
    vi.stubGlobal('ResizeObserver', FakeResizeObserver);
    sizeHead({ px: 92 });
    const { container } = renderFrame();
    const head = container.querySelector('[data-session-head-band]');
    const column = head?.parentElement ?? null;

    sizeHead({ px: 208 });
    head?.appendChild(document.createElement('div'));
    await Promise.resolve();

    expect(column?.style.getPropertyValue(HEAD_INSET_VAR)).toBe('208px');
  });

  it('gives an open head the page inset, and takes a condensed one back to the small one', () => {
    const open = renderFrame();

    expect(bandClasses(open.container)).toEqual(
      expect.arrayContaining(PANE_RHYTHM.head.inset.split(' ')),
    );
    open.unmount();

    const condensed = render(
      <SessionHeadFrame head={<Condense />}>
        <Probe label="page" />
      </SessionHeadFrame>,
    );

    expect(bandClasses(condensed.container)).toContain(PANE_RHYTHM.head.condensedInset);
    expect(bandClasses(condensed.container)).not.toContain(PANE_RHYTHM.headerInset);
  });

  it('puts the page under the head, never the head under itself', () => {
    vi.stubGlobal('ResizeObserver', FakeResizeObserver);
    renderFrame();

    expect(screen.getByTestId('page').textContent).toBe('under');
    expect(screen.getByTestId('head').textContent).toBe('free');
  });
});

// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useGroupFold } from '.';

type Props = {
  readonly isFoldable: boolean;
  readonly isOpenAtStart?: boolean;
};

const Group = ({ isFoldable, isOpenAtStart = true }: Props) => {
  const { groupRef, look, toggle } = useGroupFold({ isFoldable, isOpenAtStart });
  return (
    <div data-scroll-viewport="">
      <section ref={groupRef} aria-label="group">
        <button type="button" onClick={toggle}>
          {look}
        </button>
      </section>
    </div>
  );
};

type PlaceParams = {
  readonly bottom: number;
};

const place = ({ bottom }: PlaceParams) => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function measure(
    this: Element,
  ) {
    return this.tagName === 'SECTION'
      ? new DOMRect(0, bottom - 100, 600, 100)
      : new DOMRect(0, 0, 600, 400);
  });
};

const scroll = () => {
  const viewport = document.querySelector('[data-scroll-viewport]');
  if (viewport === null) {
    throw new Error('The group has no viewport.');
  }
  fireEvent.scroll(viewport);
};

const rest = ({ ms }: { readonly ms: number }) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });

const look = () => screen.getByRole('button').textContent;

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('useGroupFold', () => {
  it('stays whole while any part of the group is in view', () => {
    place({ bottom: 20 });
    render(<Group isFoldable />);

    scroll();
    rest({ ms: 1_000 });

    expect(look()).toBe('whole');
  });

  it('folds above the view, and only once the scroll rests', () => {
    place({ bottom: 20 });
    render(<Group isFoldable />);
    rest({ ms: 1_000 });
    place({ bottom: -40 });

    scroll();
    rest({ ms: 100 });
    scroll();
    rest({ ms: 100 });
    expect(look()).toBe('whole');

    rest({ ms: 100 });
    expect(look()).toBe('folded');
  });

  it('folds a group that ends while it is already above the view', () => {
    place({ bottom: -40 });
    const { rerender } = render(<Group isFoldable={false} />);
    rest({ ms: 1_000 });
    expect(look()).toBe('whole');

    rerender(<Group isFoldable />);
    rest({ ms: 200 });

    expect(look()).toBe('folded');
  });

  it('never folds a group again that you opened', () => {
    place({ bottom: -40 });
    render(<Group isFoldable isOpenAtStart={false} />);
    expect(look()).toBe('folded');

    fireEvent.click(screen.getByRole('button'));
    scroll();
    rest({ ms: 1_000 });

    expect(look()).toBe('opened');
  });

  it('never folds under the keyboard focus', () => {
    place({ bottom: -40 });
    render(<Group isFoldable />);
    screen.getByRole('button').focus();

    scroll();
    rest({ ms: 1_000 });

    expect(look()).toBe('whole');
  });

  it('is whole again when an agent of a folded group runs again', () => {
    place({ bottom: 20 });
    const { rerender } = render(<Group isFoldable isOpenAtStart={false} />);
    expect(look()).toBe('folded');

    rerender(<Group isFoldable={false} isOpenAtStart={false} />);

    expect(look()).toBe('whole');
  });
});

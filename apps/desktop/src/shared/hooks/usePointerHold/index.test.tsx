// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { usePointerHold } from '.';

type Props = {
  readonly names: ReadonlyArray<string>;
};

const Page = ({ names }: Props) => {
  const hold = usePointerHold();
  return (
    <main>
      <output>{hold.isHeld ? 'held' : 'free'}</output>
      {names.map((name) => (
        <section key={name} aria-label={name} {...hold.handlers} />
      ))}
    </main>
  );
};

const sectionOf = (name: string): HTMLElement => screen.getByRole('region', { name });
const held = (): string | null => screen.getByRole('status').textContent;

describe('usePointerHold', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('holds while the pointer is over and lets go on leave', () => {
    render(<Page names={['Needs you']} />);

    fireEvent.pointerEnter(sectionOf('Needs you'));
    expect(held()).toBe('held');
    fireEvent.pointerLeave(sectionOf('Needs you'));

    expect(held()).toBe('free');
  });

  it('lets go when the section leaves the page under the pointer', () => {
    const view = render(<Page names={['Needs you', 'Next']} />);

    fireEvent.pointerEnter(sectionOf('Needs you'));
    view.rerender(<Page names={['Next']} />);

    expect(held()).toBe('free');
  });

  it('keeps the hold of the section under the pointer when another one goes', () => {
    const view = render(<Page names={['Needs you', 'Next']} />);

    fireEvent.pointerEnter(sectionOf('Next'));
    view.rerender(<Page names={['Next']} />);

    expect(held()).toBe('held');
  });

  it('holds for 400 ms after a press even when the pointer already left', () => {
    render(<Page names={['Needs you']} />);

    fireEvent.pointerDown(sectionOf('Needs you'));
    act(() => {
      vi.advanceTimersByTime(399);
    });
    expect(held()).toBe('held');
    act(() => {
      vi.advanceTimersByTime(1);
    });

    expect(held()).toBe('free');
  });

  it('lets go on request while the pointer is still there', () => {
    const { result } = renderHook(() => usePointerHold());
    const section = document.createElement('section');

    act(() => result.current.handlers.onPointerEnter({ currentTarget: section }));
    expect(result.current.over).toBe(section);
    act(() => result.current.release());

    expect(result.current.isHeld).toBe(false);
  });
});

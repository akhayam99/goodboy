// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AnchoredPopover } from '../components/AnchoredPopover';
import { Button } from '../components/Button';
import { HeightMotion } from '../components/HeightMotion';
import { IconButton } from '../components/IconButton';
import { ListItemMotion } from '../components/ListItemMotion';
import { Popover } from '../components/Popover';
import { Reveal } from '../components/Reveal';
import { DURATION_QUICK_MS } from '../motionTimings';
import { PRESS_MOTION } from '../pressMotion';
import { RefreshCw } from '../icons';
import { useDropdown } from '../useDropdown';

const LAID_OUT = {
  width: 200,
  height: 120,
  top: 0,
  left: 0,
  right: 200,
  bottom: 120,
  x: 0,
  y: 0,
  toJSON: () => ({}),
} satisfies DOMRect;

const layOut = () => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(LAID_OUT);
};

const reduceMotion = () => {
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
};

const Harness = () => {
  const dropdown = useDropdown({ width: 'w-52' });
  return (
    <AnchoredPopover
      dropdown={dropdown}
      role="menu"
      ariaLabel="Test menu"
      trigger={
        <button type="button" onClick={dropdown.toggle}>
          Open
        </button>
      }
    >
      <button type="button">Item</button>
    </AnchoredPopover>
  );
};

const advance = ({ ms }: { readonly ms: number }) => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};

const toggle = () => fireEvent.click(screen.getByRole('button', { name: 'Open' }));

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('a popover enters and leaves through the primitive', () => {
  it('enters with popover-in without the caller adding a class', () => {
    render(<Harness />);
    toggle();
    const menu = screen.getByRole('menu');
    expect(menu.className).toContain('motion-safe:animate-popover-in');
    expect(menu.getAttribute('data-state')).toBe('open');
  });

  it('stays mounted in popover-out for the quick duration, inert, then unmounts', () => {
    layOut();
    render(<Harness />);
    toggle();
    toggle();
    const menu = screen.getByRole('menu');
    expect(menu.getAttribute('data-state')).toBe('closing');
    expect(menu.className).toContain('motion-safe:animate-popover-out');
    expect(menu.className).toContain('pointer-events-none');
    expect(menu.hasAttribute('inert')).toBe(true);
    advance({ ms: DURATION_QUICK_MS - 1 });
    expect(screen.queryByRole('menu')).not.toBeNull();
    advance({ ms: 1 });
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('comes back in place when reopened during its exit', () => {
    layOut();
    render(<Harness />);
    toggle();
    toggle();
    toggle();
    const menu = screen.getByRole('menu');
    expect(menu.getAttribute('data-state')).toBe('open');
    advance({ ms: DURATION_QUICK_MS * 2 });
    expect(screen.queryByRole('menu')).not.toBeNull();
  });

  it('unmounts at once under reduced motion', () => {
    layOut();
    reduceMotion();
    render(<Harness />);
    toggle();
    toggle();
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('unmounts at once when nothing is laid out', () => {
    render(<Harness />);
    toggle();
    toggle();
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('marks a leaving Popover closed and inert on its own', () => {
    render(
      <Popover role="menu" ariaLabel="Leaving" isLeaving>
        Row
      </Popover>,
    );
    const menu = screen.getByRole('menu');
    expect(menu.getAttribute('data-state')).toBe('closing');
    expect(menu.className).not.toContain('animate-popover-in');
  });
});

describe('a control hovers and presses through its primitive', () => {
  it('gives Button and IconButton the press motion', () => {
    render(
      <>
        <Button>Save</Button>
        <IconButton icon={RefreshCw} label="Refresh" />
      </>,
    );
    expect(screen.getByRole('button', { name: 'Save' }).className).toContain(PRESS_MOTION);
    expect(screen.getByRole('button', { name: 'Refresh' }).className).toContain(PRESS_MOTION);
    expect(PRESS_MOTION).toContain('motion-safe:active:scale-97');
    expect(PRESS_MOTION).toContain('motion-safe:transition-');
  });
});

describe('the height and list primitives run on the named duration', () => {
  it('runs Reveal on duration-base behind motion-safe', () => {
    render(<Reveal open>Body</Reveal>);
    const frame = screen.getByText('Body').closest('[data-state]');
    expect(frame?.className).toContain('motion-safe:duration-base');
    expect(frame?.className).not.toMatch(/duration-\d/);
  });

  it('runs HeightMotion on duration-base behind motion-safe', () => {
    render(<HeightMotion>Body</HeightMotion>);
    const frame = document.querySelector('[data-height-motion]');
    expect(frame?.className).toContain('motion-safe:duration-base');
    expect(frame?.className).not.toMatch(/duration-\d/);
  });

  it('runs ListItemMotion on duration-base while it moves and enters and leaves in keyframes', () => {
    const { rerender } = render(<ListItemMotion phase="leaving">Row</ListItemMotion>);
    const frame = document.querySelector('[data-list-motion]');
    expect(frame?.className).toContain('motion-safe:duration-base');
    expect(screen.getByText('Row').className).toContain('motion-safe:animate-item-out');
    rerender(<ListItemMotion phase="entering">Row</ListItemMotion>);
    expect(screen.getByText('Row').className).toContain('motion-safe:animate-pane-in');
  });
});

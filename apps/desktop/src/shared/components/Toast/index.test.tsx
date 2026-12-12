// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stillMotion } from '../../../__tests__/helpers/stillMotion';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { ToastProvider, useToast, useToastLift, type ToastAction } from './index';
import type { ToastKind } from './types';

type Shot = {
  readonly kind: ToastKind;
  readonly message: string;
  readonly opts?: {
    readonly title?: string;
    readonly persist?: boolean;
    readonly action?: ToastAction;
  };
};

let fire: (shot: Shot) => void = () => undefined;

const Harness = () => {
  const { showToast, previewNotification } = useToast();
  fire = ({ kind, message, opts }) => {
    if (kind === 'error') {
      previewNotification({
        severity: kind,
        title: opts?.title ?? '',
        message,
        persist: opts?.persist === true,
        action: opts?.action,
      });
      return;
    }
    showToast({ kind, message, ...opts });
  };
  return null;
};

const mount = () =>
  render(
    <ToastProvider>
      <Harness />
    </ToastProvider>,
  );

const show = (shot: Shot) => {
  act(() => {
    fire(shot);
  });
};

const advance = (ms: number) => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};

const settle = () => {
  advance(150);
  advance(250);
};

beforeEach(() => {
  stillMotion();
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('ToastProvider', () => {
  it('dismisses a plain toast after five seconds', () => {
    mount();
    show({ kind: 'success', message: 'Config exported' });
    expect(screen.getByText('Config exported')).toBeTruthy();
    advance(4900);
    expect(screen.queryByText('Config exported')).not.toBeNull();
    advance(200);
    settle();
    expect(screen.queryByText('Config exported')).toBeNull();
  });

  it('keeps a toast with an action for ten seconds', () => {
    mount();
    show({
      kind: 'info',
      message: 'Agent started',
      opts: { action: { label: 'Open agent', onClick: () => undefined } },
    });
    advance(9000);
    expect(screen.queryByText('Agent started')).not.toBeNull();
    advance(1100);
    settle();
    expect(screen.queryByText('Agent started')).toBeNull();
  });

  it('never dismisses a persisted preview on its own', () => {
    mount();
    show({ kind: 'error', message: 'disk full', opts: { title: 'Build failed', persist: true } });
    advance(60000);
    expect(screen.getByText('Build failed')).toBeTruthy();
  });

  it('closes a toast from its dismiss button', () => {
    mount();
    show({ kind: 'info', message: 'Copied' });
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss notification' }));
    settle();
    expect(screen.queryByText('Copied')).toBeNull();
  });

  it('runs the action and closes the toast', () => {
    const onClick = vi.fn();
    mount();
    show({
      kind: 'info',
      message: 'Agent started',
      opts: { action: { label: 'Open agent', onClick } },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Open agent' }));
    expect(onClick).toHaveBeenCalledTimes(1);
    settle();
    expect(screen.queryByText('Agent started')).toBeNull();
  });

  it('lists toasts in the order they arrived, each with its own live role', () => {
    mount();
    show({ kind: 'error', message: 'First', opts: { title: 'Push failed', persist: true } });
    show({ kind: 'success', message: 'Second' });
    show({ kind: 'warning', message: 'third' });
    const cards = [...document.body.querySelectorAll('[role="alert"], [role="status"]')];
    expect(cards.map((card) => card.textContent)).toEqual([
      expect.stringContaining('First'),
      expect.stringContaining('Second'),
      expect.stringContaining('third'),
    ]);
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(screen.getAllByRole('status')).toHaveLength(2);
  });

  it('coalesces a repeat into one card with a count and restarts its timer', () => {
    mount();
    show({ kind: 'warning', message: 'Too many files' });
    advance(4000);
    show({ kind: 'warning', message: 'Too many files' });
    expect(screen.getAllByText('Too many files')).toHaveLength(1);
    expect(screen.getByText('×2')).toBeTruthy();
    advance(4000);
    expect(screen.queryByText('Too many files')).not.toBeNull();
    advance(1100);
    settle();
    expect(screen.queryByText('Too many files')).toBeNull();
  });

  it('pauses the timer while hovered and resumes on leave', () => {
    mount();
    show({ kind: 'info', message: 'Session archived' });
    advance(3000);
    fireEvent.mouseEnter(screen.getByRole('status'));
    advance(20000);
    expect(screen.queryByText('Session archived')).not.toBeNull();
    fireEvent.mouseLeave(screen.getByRole('status'));
    advance(1900);
    expect(screen.queryByText('Session archived')).not.toBeNull();
    advance(200);
    settle();
    expect(screen.queryByText('Session archived')).toBeNull();
  });

  it('pauses the timer while focus is inside the card', () => {
    mount();
    show({ kind: 'info', message: 'Session archived' });
    fireEvent.focus(screen.getByRole('button', { name: 'Dismiss notification' }));
    advance(20000);
    expect(screen.queryByText('Session archived')).not.toBeNull();
    fireEvent.blur(screen.getByRole('button', { name: 'Dismiss notification' }));
    advance(5100);
    settle();
    expect(screen.queryByText('Session archived')).toBeNull();
  });

  it('shows three persisted previews and folds the rest into a chip that opens the log', () => {
    const opened = vi.fn();
    window.addEventListener('goodboy:open-notifications', opened);
    mount();
    ['one', 'two', 'three', 'four', 'five'].forEach((name) =>
      show({ kind: 'error', message: name, opts: { title: `Failed ${name}`, persist: true } }),
    );
    settle();
    expect(screen.queryByText('Failed one')).toBeNull();
    settle();
    expect(screen.queryByText('Failed two')).toBeNull();
    expect(screen.getByText('Failed five')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '+2 more in notifications' }));
    expect(opened).toHaveBeenCalledTimes(1);
    settle();
    screen.getByRole('button', { name: '+2 more in notifications' });
    expect(screen.getAllByRole('alert')).toHaveLength(3);
    window.removeEventListener('goodboy:open-notifications', opened);
  });

  const Composer = () => {
    const ref = useRef<HTMLDivElement>(null);
    useToastLift({ ref });
    return <div ref={ref} data-testid="composer" />;
  };

  type ComposerParams = {
    readonly composer: { readonly left: number; readonly right: number; readonly top?: number };
  };

  const rectsOf = ({ composer }: ComposerParams) =>
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      if (this.dataset['testid'] === 'composer') {
        return new DOMRect(
          composer.left,
          composer.top ?? window.innerHeight - 140,
          composer.right - composer.left,
          140,
        );
      }
      return new DOMRect(0, 0, 0, 0);
    });

  it('lifts the stack above a composer under the column and drops back when it unmounts', () => {
    const rect = rectsOf({ composer: { left: 300, right: window.innerWidth - 16 } });
    const view = render(
      <ToastProvider>
        <Harness />
        <Composer />
      </ToastProvider>,
    );
    show({ kind: 'info', message: 'Copied' });
    expect(
      screen.getByRole('status').closest<HTMLElement>('[data-toast-stack]')?.style.bottom,
    ).toBe('148px');
    view.rerender(
      <ToastProvider>
        <Harness />
      </ToastProvider>,
    );
    expect(
      screen.getByRole('status').closest<HTMLElement>('[data-toast-stack]')?.style.bottom,
    ).toBe('');
    rect.mockRestore();
  });

  it('keeps the stack at the bottom when the composer is measured in the top half', () => {
    const rect = rectsOf({ composer: { left: 300, right: window.innerWidth - 16, top: 40 } });
    render(
      <ToastProvider>
        <Harness />
        <Composer />
      </ToastProvider>,
    );
    show({ kind: 'info', message: 'Copied' });
    expect(
      screen.getByRole('status').closest<HTMLElement>('[data-toast-stack]')?.style.bottom,
    ).toBe('');
    rect.mockRestore();
  });

  it('keeps the stack at the bottom when the composer is not under the column', () => {
    const rect = rectsOf({ composer: { left: 100, right: 700 } });
    render(
      <ToastProvider>
        <Harness />
        <Composer />
      </ToastProvider>,
    );
    show({ kind: 'info', message: 'Copied' });
    expect(
      screen.getByRole('status').closest<HTMLElement>('[data-toast-stack]')?.style.bottom,
    ).toBe('');
    rect.mockRestore();
  });

  describe('over the panels of the window', () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it.each(['push', 'overlay'] as const)(
      'stays in the corner of the window beside a %s drawer, Terminal included',
      (mode) => {
        render(
          <ToastProvider>
            <Harness />
            <aside data-drawer-mode={mode}>
              <div data-drawer-card="" />
            </aside>
          </ToastProvider>,
        );
        show({ kind: 'info', message: 'Copied' });

        expect(
          screen.getByRole('status').closest<HTMLElement>('[data-toast-stack]')?.style.right,
        ).toBe('');
      },
    );
  });

  describe('beside the browser page view', () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    type ViewParams = {
      readonly left: number;
      readonly top: number;
      readonly bottom: number;
      readonly stackHeight?: number;
    };

    const mountWithView = ({ left, top, bottom, stackHeight = 0 }: ViewParams) => {
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: HTMLElement,
      ) {
        if (this.hasAttribute('data-browser-view')) {
          return new DOMRect(left, top, window.innerWidth - left, bottom - top);
        }
        return new DOMRect(0, 0, 0, this.hasAttribute('data-toast-stack') ? stackHeight : 0);
      });
      render(
        <ToastProvider>
          <Harness />
          <div data-browser-view="" />
        </ToastProvider>,
      );
      show({ kind: 'info', message: 'Copied' });
    };

    it('stops left of a side pane view when the whole card fits there, one gutter away', () => {
      mountWithView({ left: 400, top: 0, bottom: window.innerHeight });

      expect(
        screen.getByRole('status').closest<HTMLElement>('[data-toast-stack]')?.style.right,
      ).toBe(`${window.innerWidth - 400 + 16}px`);
    });

    it('stays in the corner when a cover is drawn inside the view', () => {
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: HTMLElement,
      ) {
        if (this.hasAttribute('data-browser-view')) {
          return new DOMRect(400, 0, window.innerWidth - 400, window.innerHeight);
        }
        return new DOMRect(0, 0, 0, 0);
      });
      render(
        <ToastProvider>
          <Harness />
          <div data-browser-view="">
            <div data-browser-cover="panel" />
          </div>
        </ToastProvider>,
      );
      show({ kind: 'info', message: 'Copied' });

      expect(
        screen.getByRole('status').closest<HTMLElement>('[data-toast-stack]')?.style.right,
      ).toBe('');
    });

    it('stays in the corner when the view sits in a hidden branch', () => {
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: HTMLElement,
      ) {
        if (this.hasAttribute('data-browser-view')) {
          return new DOMRect(400, 0, window.innerWidth - 400, window.innerHeight);
        }
        return new DOMRect(0, 0, 0, 0);
      });
      render(
        <ToastProvider>
          <Harness />
          <div aria-hidden="true">
            <div data-browser-view="" />
          </div>
        </ToastProvider>,
      );
      show({ kind: 'info', message: 'Copied' });

      expect(
        screen.getByRole('status').closest<HTMLElement>('[data-toast-stack]')?.style.right,
      ).toBe('');
    });

    it('stays in the corner when the native view is not under it', () => {
      mountWithView({ left: 400, top: 0, bottom: window.innerHeight - 300 });

      expect(
        screen.getByRole('status').closest<HTMLElement>('[data-toast-stack]')?.style.right,
      ).toBe('');
    });

    it('leaves the corner when the real stack is tall enough to reach the view', () => {
      mountWithView({ left: 400, top: 0, bottom: window.innerHeight - 300, stackHeight: 320 });

      expect(
        screen.getByRole('status').closest<HTMLElement>('[data-toast-stack]')?.style.right,
      ).toBe(`${window.innerWidth - 400 + 16}px`);
    });

    it('goes to the top right over a full page view and shows only the newest card', () => {
      mountWithView({ left: 64, top: 100, bottom: window.innerHeight });
      show({ kind: 'info', message: 'Second' });
      show({ kind: 'info', message: 'Third' });

      const cards = screen.getAllByRole('status');
      expect(cards).toHaveLength(1);
      expect(cards[0]?.textContent).toContain('Third');
      expect(cards[0]?.closest<HTMLElement>('[data-toast-stack]')?.style.top).toBe('8px');
    });

    it('brings a waiting card back when the visible one is dismissed', () => {
      mountWithView({ left: 64, top: 100, bottom: window.innerHeight });
      show({ kind: 'info', message: 'Second' });

      fireEvent.click(screen.getByRole('button', { name: 'Dismiss notification' }));

      expect(screen.getByRole('status').textContent).toContain('Copied');
    });

    it('marks the stack as a cover of the view when not even one card fits above it', () => {
      mountWithView({ left: 64, top: 20, bottom: window.innerHeight });

      expect(
        screen.getByRole('status').closest('[data-toast-stack]')?.hasAttribute('data-toast-cover'),
      ).toBe(true);
    });
  });
});

describe('calendar notices in the provider', () => {
  type ProbeProps = { readonly mode: 'show' | 'update' };

  const Probe = ({ mode }: ProbeProps) => {
    const { showCalendarNotice, removeCalendarNotice, showToast } = useToast();
    return (
      <>
        <button
          type="button"
          onClick={() =>
            showCalendarNotice({
              key: 'meeting:1',
              at: 100,
              title: 'Harborline sync',
              announce: 'Harborline sync starts at 10:00',
              message: mode === 'update' ? 'in 1 min' : 'in 5 min',
              onDismiss: () => undefined,
            })
          }
        >
          calendar
        </button>
        <button type="button" onClick={() => removeCalendarNotice({ key: 'meeting:1' })}>
          drop
        </button>
        <button type="button" onClick={() => showToast({ kind: 'success', message: 'Pushed' })}>
          normal
        </button>
      </>
    );
  };

  const press = (name: string) => {
    act(() => {
      fireEvent.click(screen.getByRole('button', { name }));
    });
  };

  it('updates one card in place, never a second, and keeps it without a timer', () => {
    render(
      <ToastProvider>
        <Probe mode="show" />
      </ToastProvider>,
    );
    press('calendar');
    press('calendar');
    advance(60000);

    expect(screen.getAllByText('Harborline sync')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Dismiss notification' })).not.toBeNull();
  });

  it('stays under a toast that arrives after it', () => {
    render(
      <ToastProvider>
        <Probe mode="show" />
      </ToastProvider>,
    );
    press('calendar');
    press('normal');

    const ids = [...document.querySelectorAll('[data-toast-id]')].map((node) =>
      node.hasAttribute('data-toast-calendar'),
    );
    expect(ids).toEqual([false, true]);
  });

  it('removes the card when the notice no longer makes sense', () => {
    render(
      <ToastProvider>
        <Probe mode="show" />
      </ToastProvider>,
    );
    press('calendar');
    press('drop');

    settle();
    expect(screen.queryByText('Harborline sync')).toBeNull();
  });
});

describe('a calendar notice as a live region', () => {
  const Ticker = () => {
    const { showCalendarNotice } = useToast();
    return (
      <>
        <button
          type="button"
          onClick={() =>
            showCalendarNotice({
              key: 'meeting:1',
              at: 100,
              title: 'Harborline sync',
              announce: 'Harborline sync starts at 10:00',
              message: 'in 4m',
              onDismiss: () => undefined,
            })
          }
        >
          first
        </button>
        <button
          type="button"
          onClick={() =>
            showCalendarNotice({
              key: 'meeting:1',
              at: 100,
              title: 'Harborline sync',
              announce: 'Harborline sync starts at 10:00',
              message: 'in 41s',
              onDismiss: () => undefined,
            })
          }
        >
          tick
        </button>
        <button
          type="button"
          onClick={() =>
            showCalendarNotice({
              key: 'meeting:1',
              at: 100,
              title: 'Harborline sync',
              announce: 'Harborline sync starts in one minute',
              message: 'in 59s',
              onDismiss: () => undefined,
              onOpen: opened,
            })
          }
        >
          minute
        </button>
      </>
    );
  };

  const opened = vi.fn();

  const press = (name: string) => {
    act(() => {
      fireEvent.click(screen.getByRole('button', { name }));
    });
  };

  it('keeps the ticking text out of the live region and announces only the two moments', () => {
    render(
      <ToastProvider>
        <Ticker />
      </ToastProvider>,
    );
    press('first');
    const region = screen.getByRole('status');
    expect(region.textContent).toBe('Harborline sync starts at 10:00');

    press('tick');
    expect(screen.getByRole('status').textContent).toBe('Harborline sync starts at 10:00');
    expect(screen.getByText('in 41s').closest('[role="status"]')).toBeNull();

    press('minute');
    expect(screen.getByRole('status').textContent).toBe('Harborline sync starts in one minute');
  });

  it('opens from a click on the card body or on its title, once each', () => {
    opened.mockClear();
    render(
      <ToastProvider>
        <Ticker />
      </ToastProvider>,
    );
    press('minute');

    fireEvent.click(screen.getByText('in 59s'));
    expect(opened).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByText('Harborline sync'));
    expect(opened).toHaveBeenCalledTimes(2);
  });
});

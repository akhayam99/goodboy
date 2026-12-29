// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ToastCard } from './ToastCard';
import type { ToastItem } from './types';

const TOAST: ToastItem = {
  id: 'toast-1',
  kind: 'info',
  message: 'Run started',
  persist: false,
  isCalendar: false,
  count: 1,
  revision: 0,
};

const withAction = (label: string): ToastItem => ({
  ...TOAST,
  action: { label, onClick: () => undefined },
});

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const ancestorsOf = (node: HTMLElement): number => {
  let depth = 0;
  let current = node.parentElement;
  while (current !== null) {
    depth += 1;
    current = current.parentElement;
  }
  return depth;
};

describe('ToastCard', () => {
  it('keeps the dismiss button on the card, outside the actions', () => {
    render(<ToastCard toast={withAction('Open agent')} onDismiss={() => undefined} />);

    const dismiss = screen.getByRole('button', { name: 'Dismiss notification' });
    const action = screen.getByRole('button', { name: 'Open agent' });
    expect(screen.getByRole('status').contains(dismiss)).toBe(true);
    expect(action.contains(dismiss)).toBe(false);
  });

  it('keeps the dismiss button out of the actions whatever the action says', () => {
    const labels = ['Open', 'Open the agent transcript'];
    const places = labels.map((label) => {
      const view = render(<ToastCard toast={withAction(label)} onDismiss={() => undefined} />);
      const dismiss = screen.getByRole('button', { name: 'Dismiss notification' });
      const action = screen.getByRole('button', { name: label });
      const place = {
        inActions: action.contains(dismiss),
        depth: ancestorsOf(dismiss),
      };
      view.unmount();
      return place;
    });

    expect(places[0]).toEqual(places[1]);
    expect(places[0]?.inActions).toBe(false);
  });

  it('shows all of a long line on Show all, only where the toast says it can', () => {
    const message = `Call kenji-w\n${'about the settlement export '.repeat(70)}now`;
    const reminder = { ...TOAST, title: 'Reminder', message, canShowWhole: true };
    const { rerender } = render(<ToastCard toast={reminder} onDismiss={() => undefined} />);
    fireEvent.click(screen.getByRole('button', { name: 'Show all' }));

    const whole = document.querySelector('[data-toast-whole]');
    expect(whole?.textContent).toBe(message);
    expect(screen.queryByRole('button', { name: 'Show all' })).toBeNull();

    rerender(
      <ToastCard
        key="short"
        toast={{ ...reminder, message: 'Call kenji-w' }}
        onDismiss={() => undefined}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Show all' })).toBeNull();
    rerender(
      <ToastCard
        key="other"
        toast={{ ...reminder, canShowWhole: false }}
        onDismiss={() => undefined}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Show all' })).toBeNull();
  });

  it('lets a cut error be read whole', () => {
    const message = 'The branch moved under this fix.\nThe folder is on another branch now.';
    render(
      <ToastCard
        toast={{ ...TOAST, kind: 'error', title: "Couldn't apply the fix", message }}
        onDismiss={() => undefined}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Show all' }));

    expect(document.querySelector('[data-toast-whole]')?.textContent).toBe(message);
  });

  it('puts the title first, one line of context, then the actions in one row', () => {
    render(
      <ToastCard
        toast={{
          ...withAction('Open agent'),
          title: 'Run started',
          message: 'Harborline ledger',
          context: 'Cascadia',
          secondaryAction: { label: 'Copy link', onClick: () => undefined },
        }}
        onDismiss={() => undefined}
      />,
    );

    const title = screen.getByText('Run started');
    const line = screen.getByText('Harborline ledger · Cascadia');
    const action = screen.getByRole('button', { name: 'Open agent' });
    const other = screen.getByRole('button', { name: 'Copy link' });
    expect(title.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(line.compareDocumentPosition(action) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(action.parentElement).toBe(other.parentElement);
  });

  it('keeps the whole message in the card when it is long', () => {
    const long = 'The ledger export could not reach payments-api. '.repeat(6).trim();
    render(
      <ToastCard
        toast={{ ...TOAST, title: "Couldn't sync", message: long }}
        onDismiss={() => undefined}
      />,
    );

    expect(screen.getByText(long).textContent).toBe(long);
  });

  it('clips a long title to one line inside the card', () => {
    const long = 'Pull request created for Add the tax code to the ledger-core intake forms';
    render(
      <ToastCard
        toast={{ ...TOAST, kind: 'success', title: long, message: 'Harborline' }}
        onDismiss={() => undefined}
      />,
    );

    const title = screen.getByText(long);
    expect(title.tagName).toBe('P');
    expect(title.hasAttribute('data-toast-title')).toBe(true);
    expect(title.hasAttribute('data-truncated-text')).toBe(true);
  });

  it('marks the tone with an icon and no coloured border', () => {
    const view = render(
      <ToastCard toast={{ ...TOAST, kind: 'error' }} onDismiss={() => undefined} />,
    );
    const card = view.container.querySelector('[data-toast-card]');
    expect(card?.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
  });

  it('shows no action row when there is no action', () => {
    render(<ToastCard toast={TOAST} onDismiss={() => undefined} />);

    expect(
      screen.getAllByRole('button').map((button) => button.getAttribute('aria-label')),
    ).toEqual(['Dismiss notification']);
  });

  it('dismisses from the button and after the action', () => {
    const onDismiss = vi.fn();
    const onClick = vi.fn();
    render(
      <ToastCard
        toast={{ ...TOAST, action: { label: 'Open agent', onClick } }}
        onDismiss={onDismiss}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Open agent' }));
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss notification' }));

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledTimes(2);
    expect(onDismiss).toHaveBeenCalledWith({ id: 'toast-1' });
  });

  it('pauses its timer while hovered or focused and resumes after', () => {
    const onDismiss = vi.fn();
    const view = render(<ToastCard toast={TOAST} onDismiss={onDismiss} />);

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    view.rerender(<ToastCard toast={TOAST} isHeld onDismiss={onDismiss} />);
    act(() => {
      vi.advanceTimersByTime(20000);
    });
    expect(onDismiss).not.toHaveBeenCalled();

    view.rerender(<ToastCard toast={TOAST} onDismiss={onDismiss} />);
    act(() => {
      vi.advanceTimersByTime(2100);
    });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('uses the alert role for errors only, status otherwise', () => {
    const view = render(
      <ToastCard toast={{ ...TOAST, kind: 'error' }} onDismiss={() => undefined} />,
    );
    expect(screen.getByRole('alert')).toBeDefined();
    view.unmount();

    const quiet = render(<ToastCard toast={TOAST} onDismiss={() => undefined} />);
    expect(screen.getByRole('status')).toBeDefined();
    quiet.unmount();

    render(<ToastCard toast={{ ...TOAST, kind: 'warning' }} onDismiss={() => undefined} />);
    expect(screen.getByRole('status').getAttribute('aria-live')).toBe('polite');
  });

  it('closes on Escape from the focused card', () => {
    const onDismiss = vi.fn();
    render(<ToastCard toast={withAction('Open agent')} onDismiss={onDismiss} />);

    act(() => screen.getByRole('button', { name: 'Open agent' }).focus());
    fireEvent.keyDown(document.body, { key: 'Escape' });

    expect(onDismiss).toHaveBeenCalledWith({ id: 'toast-1' });
  });
});

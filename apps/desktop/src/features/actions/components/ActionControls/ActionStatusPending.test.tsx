// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { Copy } from '@goodboy/ui/icons';
import type { ActionControls } from '../../useActionControls';
import type { ActionSlot, ResolvedAction } from '../../types';
import { ActionStatusLine } from './ActionStatusLine';

afterEach(cleanup);

const actionOf = ({ slot }: { readonly slot: ActionSlot }): ResolvedAction => ({
  id: 'session.stopAgents',
  label: 'Stop all agents',
  shortLabel: 'Stop all',
  ariaLabel: null,
  icon: Copy,
  iconClassName: null,
  group: 'act',
  slot,
  pendingLabel: 'Stopping agents…',
  doneLabel: null,
  shortcut: null,
  preview: null,
  description: null,
  blockedReason: null,
  confirm: null,
  isUndoable: false,
  choices: null,
  isBusy: false,
});

const controlsOf = ({ slot }: { readonly slot: ActionSlot }): ActionControls => ({
  target: null,
  actions: [actionOf({ slot })],
  inSlot: () => [],
  pendingId: 'session.stopAgents',
  heldId: 'session.stopAgents',
  pendingSeconds: 4,
  confirming: null,
  failure: null,
  outcome: null,
  trigger: () => undefined,
  confirm: async () => undefined,
  cancel: () => undefined,
  retry: () => undefined,
  retrySettled: () => Promise.resolve({ kind: 'skipped' as const }),
  dismissFailure: () => undefined,
  dismissOutcome: () => undefined,
});

describe('ActionStatusLine pending word', () => {
  it('says the pending word with the seconds when a menu row owns the run', () => {
    render(<ActionStatusLine controls={controlsOf({ slot: 'menu' })} showReasons={false} />);

    const line = screen.getByRole('status');
    expect(line.textContent).toBe('Stopping agents… 4s');
    expect(line.getAttribute('aria-busy')).toBeNull();
    expect(line.querySelector('[aria-hidden="true"]')?.textContent).toBe(' 4s');
  });

  it('says nothing more when the page draws the menu action as its own button', () => {
    render(
      <ActionStatusLine
        controls={controlsOf({ slot: 'menu' })}
        shownIds={['session.stopAgents']}
        showReasons={false}
      />,
    );

    expect(screen.queryByRole('status')).toBeNull();
  });

  it('says nothing more when a drawn button already shows the run', () => {
    render(<ActionStatusLine controls={controlsOf({ slot: 'primary' })} showReasons={false} />);

    expect(screen.queryByRole('status')).toBeNull();
  });

  it('draws no line for a result the page tells elsewhere, and still draws the others', () => {
    const outcome = { actionId: 'session.stopAgents', message: 'Agents stopped.' };
    const controls = { ...controlsOf({ slot: 'primary' }), outcome };
    const { rerender } = render(<ActionStatusLine controls={controls} showReasons={false} />);
    expect(screen.getByRole('status').textContent).toContain('Agents stopped.');

    rerender(
      <ActionStatusLine
        controls={controls}
        showReasons={false}
        toldElsewhereIds={['session.stopAgents']}
      />,
    );
    expect(screen.queryByRole('status')).toBeNull();
  });
});

// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { QueuedRow } from '../queuedRow';
import type { QueuedRows } from '../queuedRows';
import { QueuedBubbles } from '.';

afterEach(cleanup);

const rowOf = (over: Partial<QueuedRow> = {}): QueuedRow => ({
  id: 'one',
  source: 'auto',
  content: 'Keep the flag off on ledger-core',
  images: [],
  imageCount: 0,
  override: undefined,
  status: 'waits',
  statusText: 'Waits for 2 agents',
  reason: null,
  action: 'sendNow',
  ...over,
});

type MountParams = {
  readonly rows: ReadonlyArray<QueuedRow>;
  readonly failure?: QueuedRows['failure'];
  readonly canEdit?: boolean;
};

const mount = ({ rows, failure = null, canEdit = true }: MountParams) => {
  const queued = {
    rows,
    failure,
    onEdit: vi.fn(),
    onRemove: vi.fn(),
    onSendNow: vi.fn(),
    onRetry: vi.fn(),
    onRaiseLimit: vi.fn(),
  };
  render(<QueuedBubbles queued={queued} canEdit={canEdit} retryLabel="Retry" />);
  return queued;
};

describe('QueuedBubbles', () => {
  it('says what a message waits for, and sends, edits or removes it', () => {
    const queued = mount({ rows: [rowOf()] });

    const list = screen.getByRole('list', { name: 'Queued messages' });
    within(list).getByText('Keep the flag off on ledger-core');
    within(list).getByText('Waits for 2 agents');
    fireEvent.click(within(list).getByRole('button', { name: 'Send now' }));
    fireEvent.click(within(list).getByRole('button', { name: 'Edit' }));
    fireEvent.click(within(list).getByRole('button', { name: 'Remove' }));
    expect(queued.onSendNow).toHaveBeenCalledWith('one');
    expect(queued.onEdit).toHaveBeenCalledWith('one');
    expect(queued.onRemove).toHaveBeenCalledWith('one');
  });

  it('says why a message was not delivered, in the open, with Retry', () => {
    const queued = mount({
      rows: [
        rowOf({
          status: 'notDelivered',
          statusText: 'Not delivered',
          reason: 'The Lead was stopped.',
          action: 'retry',
        }),
      ],
    });

    screen.getByText('Not delivered. The Lead was stopped.');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(queued.onRetry).toHaveBeenCalledWith('one');
  });

  it('opens the limit for a message the limit holds', () => {
    const queued = mount({ rows: [rowOf({ status: 'notDelivered', action: 'raiseLimit' })] });

    fireEvent.click(screen.getByRole('button', { name: 'Change limit' }));
    expect(queued.onRaiseLimit).toHaveBeenCalledWith('one');
  });

  it('locks a message on its way, and every Send now with it', () => {
    mount({
      rows: [rowOf({ status: 'sending', statusText: 'Sending now' }), rowOf({ id: 'two' })],
    });

    const [first, second] = screen.getAllByTestId('queued-message-row');
    if (first === undefined || second === undefined) {
      throw new Error('two rows expected');
    }
    expect(within(first).queryByRole('button', { name: 'Send now' })).toBeNull();
    expect(within(first).getByRole('button', { name: 'Remove' }).hasAttribute('disabled')).toBe(
      true,
    );
    expect(within(second).getByRole('button', { name: 'Send now' }).hasAttribute('disabled')).toBe(
      true,
    );
  });

  it('never takes a message back over typed text', () => {
    mount({ rows: [rowOf()], canEdit: false });

    expect(screen.getByRole('button', { name: 'Edit' }).hasAttribute('disabled')).toBe(true);
  });

  it('counts attachments it cannot show, and says a failure of its own', () => {
    mount({
      rows: [rowOf({ content: '', imageCount: 2 })],
      failure: { title: "Couldn't take the message back", message: 'The file is gone' },
    });

    screen.getByText('2 attachments');
    expect(screen.getByRole('alert').textContent).toContain('The file is gone');
  });
});

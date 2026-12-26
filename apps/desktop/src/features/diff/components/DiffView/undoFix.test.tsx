// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { brandId, type SessionId } from '@goodboy/types';
import { ThreadFold } from './ThreadFold';
import type { DiffComments, DiffThread } from './types';

afterEach(cleanup);

const TARGET = { sessionId: brandId<SessionId>({ value: 'session' }), threadId: 'note:1' };

const THREAD: DiffThread = {
  id: 'note-1',
  filePath: 'src/ledger.ts',
  anchor: null,
  body: 'Say which event failed',
  tone: 'success',
  author: 'You',
  isAgent: false,
  source: 'note',
  host: null,
  createdAt: '2026-12-24T09:00:00.000Z',
  statusLabel: 'Applied, not committed',
  isResolved: true,
  fixTarget: TARGET,
  canEdit: false,
  canReopen: false,
  canUndo: true,
};

type DrawParams = {
  readonly thread?: Partial<DiffThread>;
  readonly comments?: Partial<DiffComments>;
};

const draw = ({ thread = {}, comments = {} }: DrawParams): void => {
  render(
    <ThreadFold
      thread={{ ...THREAD, ...thread }}
      comments={{
        threads: [],
        submitLabel: 'Add comment',
        composerLabel: 'Comment',
        allowFileLevel: true,
        onSubmit: async () => undefined,
        ...comments,
      }}
      label="Your comment, applied"
      onOpen={null}
      onReopen={null}
    />,
  );
};

const undoButton = (): HTMLElement | null => screen.queryByRole('button', { name: 'Undo' });

describe('Undo on the line of an applied fix', () => {
  it('takes the fix of that comment back', async () => {
    const onUndoFix = vi.fn(async () => undefined);
    draw({ comments: { onUndoFix } });
    screen.getByText('Applied, not committed');

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));

    await waitFor(() => expect(onUndoFix).toHaveBeenCalledWith(TARGET));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('says why on the line when it is refused, and can be pressed again', async () => {
    const reason = 'You changed these lines after the fix, so Undo would lose them.';
    draw({ comments: { onUndoFix: vi.fn().mockRejectedValue(new Error(reason)) } });

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));

    expect((await screen.findByRole('alert')).textContent).toBe(reason);
    expect(undoButton()).not.toBeNull();
  });

  it.each([
    ['the fix is no longer in reach', { thread: { canUndo: false } }],
    ['the branch is read only', { comments: { isReadOnly: true } }],
  ])('is not there when %s', (_name, params) => {
    const onUndoFix = vi.fn(async () => undefined);
    draw({ ...params, comments: { onUndoFix, ...('comments' in params ? params.comments : {}) } });
    expect(undoButton()).toBeNull();
  });
});

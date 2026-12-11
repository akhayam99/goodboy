// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { FileDiff } from '@goodboy/types';
import { DiffView } from '.';
import type { DiffComments, DiffThread } from './types';

const { fileRenders } = vi.hoisted(() => ({ fileRenders: { current: 0 } }));

vi.mock('../../hooks/useDiffTokens', () => ({
  useDiffTokens: () => {
    fileRenders.current += 1;
    return null;
  },
  tokensForLine: () => null,
}));

const FILE: FileDiff = {
  path: 'ledger-core/src/rows/LedgerRow.tsx',
  status: 'modified',
  additions: 1,
  deletions: 0,
  binary: false,
  hunks: [
    {
      header: '@@ -10,2 +10,3 @@',
      oldStart: 10,
      oldLines: 2,
      newStart: 10,
      newLines: 3,
      lines: [
        { kind: 'context', oldLine: 10, newLine: 10, text: 'export const LedgerRow = () => {' },
        { kind: 'add', oldLine: null, newLine: 11, text: '  const label = format(row);' },
        { kind: 'context', oldLine: 11, newLine: 12, text: '};' },
      ],
    },
  ],
};

const LONG = 'x'.repeat(10000);

const THREAD: DiffThread = {
  id: 'note-1',
  filePath: FILE.path,
  anchor: { side: 'new', lineNumber: 11 },
  body: LONG,
  tone: 'neutral',
  author: 'You',
  isAgent: false,
  source: 'note',
  host: null,
  createdAt: '2026-10-10T09:00:00.000Z',
  statusLabel: 'Open',
  isResolved: false,
  canEdit: true,
  canClose: true,
  canReopen: false,
};

const commentsWith = (threads: ReadonlyArray<DiffThread>): DiffComments => ({
  threads,
  submitLabel: 'Add comment',
  composerLabel: 'Comment',
  allowFileLevel: true,
  onSubmit: vi.fn(),
  onClose: vi.fn(),
  onReopen: vi.fn(),
  onDelete: vi.fn(),
});

beforeEach(() => {
  localStorage.clear();
  fileRenders.current = 0;
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(cleanup);

const turnWrapOff = (): void => {
  fireEvent.click(screen.getByRole('button', { name: /Display/ }));
  fireEvent.click(screen.getByRole('switch', { name: /Wrap/ }));
  fireEvent.keyDown(document.body, { key: 'Escape' });
};

const openComposer = (): HTMLElement => {
  fireEvent.pointerDown(screen.getByRole('button', { name: 'Comment on new line 11' }), {
    button: 0,
  });
  act(() => {
    window.dispatchEvent(new Event('pointerup'));
  });
  return screen.getByRole('textbox', { name: 'Comment on line 11' });
};

describe('an inline comment with the code wrap off', () => {
  it('pins the composer to the scroller width and forces its text to wrap', () => {
    render(<DiffView files={[FILE]} comments={commentsWith([])} />);
    turnWrapOff();
    const box = openComposer();
    fireEvent.change(box, { target: { value: LONG } });
    const cell = box.closest<HTMLElement>('[data-slot="diff-line-block"]');
    expect(cell?.getAttribute('data-pinned')).toBe('true');
    expect(cell?.firstElementChild?.getAttribute('data-slot')).toBe('diff-block-text');
  });

  it('pins a posted thread the same way', () => {
    render(<DiffView files={[FILE]} comments={commentsWith([THREAD])} />);
    turnWrapOff();
    const cell = document.querySelector<HTMLElement>('[data-slot="diff-line-block"]');
    expect(cell?.getAttribute('data-pinned')).toBe('true');
    expect(cell?.firstElementChild?.getAttribute('data-slot')).toBe('diff-block-text');
  });

  it('keeps the thread in normal flow while the code wraps', () => {
    render(<DiffView files={[FILE]} comments={commentsWith([THREAD])} />);
    const cell = document.querySelector<HTMLElement>('[data-slot="diff-line-block"]');
    expect(cell?.getAttribute('data-pinned')).toBe('false');
  });
});

describe('typing in the inline comment composer', () => {
  it('does not render the diff file again on any keystroke', () => {
    render(<DiffView files={[FILE]} comments={commentsWith([])} />);
    turnWrapOff();
    const box = openComposer();
    const before = fileRenders.current;
    let text = '';
    for (let index = 0; index < 20; index += 1) {
      text += 'a';
      fireEvent.change(box, { target: { value: text } });
    }
    expect(fileRenders.current).toBe(before);
    expect(box).toHaveProperty('value', text);
  });
});

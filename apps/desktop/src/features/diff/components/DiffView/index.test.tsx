// @vitest-environment happy-dom

import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { FileDiff, IsoDateTime } from '@goodboy/types';
import { pressShortcut } from '../../../../__tests__/helpers/pressKey';
import { installFakeIntersectionObserver } from '../../../../__tests__/helpers/fakeIntersectionObserver';
import { DiffView } from '.';
import type { DiffBodies, DiffBodyState, DiffComments, DiffThread, SinceMark } from './types';

const { fileRenders } = vi.hoisted(() => ({ fileRenders: { current: 0 } }));

vi.mock('../../hooks/useDiffTokens', () => ({
  useDiffTokens: () => {
    fileRenders.current += 1;
    return null;
  },
  tokensForLine: () => null,
}));

const LEDGER: FileDiff = {
  path: 'ledger-core/src/allocation/allocate.ts',
  status: 'modified',
  additions: 3,
  deletions: 1,
  binary: false,
  hunks: [
    {
      header: '@@ -38,3 +38,5 @@ export const allocate',
      oldStart: 38,
      oldLines: 3,
      newStart: 38,
      newLines: 5,
      lines: [
        { kind: 'context', oldLine: 38, newLine: 38, text: 'export const allocate = () => {' },
        { kind: 'del', oldLine: 39, newLine: null, text: '  return raw.map(Math.round);' },
        { kind: 'add', oldLine: null, newLine: 39, text: '  const rounded = raw.map(floor);' },
        {
          kind: 'add',
          oldLine: null,
          newLine: 40,
          text: '  const residual = total - sum(rounded);',
        },
        { kind: 'add', oldLine: null, newLine: 41, text: '  return applyResidual(rounded);' },
        { kind: 'context', oldLine: 40, newLine: 42, text: '};' },
      ],
    },
  ],
};

const RELAY: FileDiff = {
  path: 'notify-relay/src/retry/skipSettled.ts',
  status: 'added',
  additions: 1,
  deletions: 0,
  binary: false,
  hunks: [
    {
      header: '@@ -0,0 +1,1 @@',
      oldStart: 0,
      oldLines: 0,
      newStart: 1,
      newLines: 1,
      lines: [{ kind: 'add', oldLine: null, newLine: 1, text: 'export const skip = true;' }],
    },
  ],
};

const thread = (overrides: Partial<DiffThread> = {}): DiffThread => ({
  id: 'n1',
  filePath: LEDGER.path,
  anchor: { side: 'new', lineNumber: 40 },
  body: 'Guard the residual when a weight is zero',
  tone: 'primary',
  author: 'You',
  isAgent: false,
  source: 'note',
  host: null,
  createdAt: '2026-09-25T10:00:00.000Z' as IsoDateTime,
  statusLabel: 'Open note',
  isResolved: false,
  canEdit: false,
  canReopen: false,
  ...overrides,
});

const commentsWith = (threads: ReadonlyArray<DiffThread>): DiffComments => ({
  threads,
  submitLabel: 'Add comment',
  composerLabel: 'Comment',
  allowFileLevel: true,
  onSubmit: vi.fn(),
  onFixNow: vi.fn(async () => undefined),
  onReopen: vi.fn(),
  onDelete: vi.fn(),
});

beforeEach(() => {
  localStorage.clear();
  (Element.prototype as unknown as { scrollIntoView: unknown }).scrollIntoView = vi.fn();
});
afterEach(cleanup);

type WidthCallback = (entries: ReadonlyArray<{ readonly contentRect: { width: number } }>) => void;

const codeCells = () =>
  screen
    .getAllByRole('row')
    .filter((row) => row.getAttribute('data-line-kind') !== null)
    .map((row) => row.lastElementChild as HTMLElement);

const focused = (): HTMLElement => {
  const node = document.activeElement;
  if (!(node instanceof HTMLElement)) {
    throw new Error('nothing has the focus');
  }
  return node;
};

const commentOnFile = (): void => {
  const [more = document.body] = screen.getAllByRole('button', { name: /^More for/ });
  fireEvent.click(more);
  fireEvent.click(screen.getByRole('menuitem', { name: 'Comment on this file' }));
};

const showTwoColumns = (): void => {
  fireEvent.click(screen.getByRole('button', { name: 'Show old and new side by side' }));
};

describe('DiffView rendering', () => {
  it('draws rows as a grid, not a table', () => {
    render(<DiffView files={[LEDGER]} />);
    expect(document.querySelector('table')).toBeNull();
    screen.getByRole('grid', { name: `Changes in ${LEDGER.path}` });
    expect(screen.getAllByRole('row').length).toBeGreaterThan(6);
  });

  it('draws a hunk row only when the hunk has a function context to show', () => {
    const { unmount } = render(<DiffView files={[LEDGER]} />);
    const hunks = document.querySelectorAll('[data-slot="diff-hunk"]');
    expect(hunks).toHaveLength(1);
    expect(hunks[0]?.textContent).toBe('export const allocate');
    unmount();

    render(<DiffView files={[RELAY]} />);
    expect(document.querySelector('[data-slot="diff-hunk"]')).toBeNull();
    const rows = within(screen.getByRole('grid')).getAllByRole('row');
    expect(rows.map((row) => row.getAttribute('aria-rowindex'))).toEqual(
      rows.map((_, index) => String(index + 2)),
    );
  });

  it('anchors the reading position in script on the file scroller, never in css', () => {
    render(<DiffView files={[LEDGER, RELAY]} />);
    const viewport = document
      .querySelector('[data-file-card]')
      ?.closest<HTMLElement>('.overflow-y-auto');
    expect(viewport?.style.overflowAnchor).toBe('none');
  });

  it('always wraps long lines, whatever was saved before', () => {
    localStorage.setItem('goodboy:diff-wrap', '0');
    render(<DiffView files={[LEDGER]} />);
    expect(codeCells()[0]?.className).toContain('whitespace-pre-wrap');
  });

  it('pairs old and new lines side by side from one button, and back', () => {
    render(<DiffView files={[LEDGER]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Show old and new side by side' }));
    expect(screen.getByRole('grid').innerHTML).toContain(
      'grid-cols-[44px_minmax(0,1fr)_44px_minmax(0,1fr)]',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Show in one column' }));
    expect(screen.getByRole('grid').innerHTML).toContain('grid-cols-[48px_48px_16px');
  });

  it('puts the column button and the controls it is given together, and the head over the code', () => {
    render(
      <DiffView
        files={[LEDGER]}
        head={<p>Only what is not committed</p>}
        controls={<button type="button">Review</button>}
      />,
    );
    const columns = screen.getByRole('button', { name: 'Show old and new side by side' });
    const controls = screen.getByRole('button', { name: 'Review' });
    expect(columns.closest('div')?.contains(controls)).toBe(true);
    const head = screen.getByText('Only what is not committed');
    expect(
      head.compareDocumentPosition(screen.getByRole('grid')) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('collapses a file once viewed', () => {
    const viewed = new Set<string>();
    const onToggle = vi.fn((file: FileDiff, next: boolean) => {
      if (next) {
        viewed.add(file.path);
      }
    });
    const { rerender } = render(
      <DiffView
        files={[LEDGER, RELAY]}
        viewed={{ stateOf: (file) => (viewed.has(file.path) ? 'viewed' : 'none'), onToggle }}
      />,
    );
    const header = screen.getByRole('region', { name: RELAY.path });
    fireEvent.click(within(header).getByRole('checkbox', { name: /Viewed/ }));
    expect(onToggle).toHaveBeenCalledWith(RELAY, true);
    rerender(
      <DiffView
        files={[LEDGER, RELAY]}
        viewed={{ stateOf: (file) => (viewed.has(file.path) ? 'viewed' : 'none'), onToggle }}
      />,
    );
    expect(within(header).queryByRole('grid')).toBeNull();
  });

  it('follows a Viewed set from outside: closes the file, and opens it again when unset', () => {
    const stateOf = (path: string | null) => (file: FileDiff) =>
      file.path === path ? ('viewed' as const) : ('none' as const);
    const viewedFor = (path: string | null) => ({ stateOf: stateOf(path), onToggle: vi.fn() });
    const { rerender } = render(<DiffView files={[LEDGER, RELAY]} viewed={viewedFor(null)} />);
    const header = screen.getByRole('region', { name: RELAY.path });
    expect(within(header).queryByRole('grid')).not.toBeNull();

    rerender(<DiffView files={[LEDGER, RELAY]} viewed={viewedFor(RELAY.path)} />);
    expect(within(header).queryByRole('grid')).toBeNull();

    rerender(<DiffView files={[LEDGER, RELAY]} viewed={viewedFor(null)} />);
    expect(within(header).queryByRole('grid')).not.toBeNull();
  });

  it('keeps generated files collapsed until asked', () => {
    const lock: FileDiff = { ...RELAY, path: 'pnpm-lock.yaml' };
    render(<DiffView files={[lock]} />);
    expect(screen.queryByRole('grid')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show file' }));
    screen.getByRole('grid');
  });
});

describe('DiffView comments', () => {
  it('opens the composer on a line number and submits with cmd+enter', async () => {
    const comments = commentsWith([]);
    render(<DiffView files={[LEDGER]} comments={comments} />);
    const gutter = screen.getByRole('button', { name: 'Comment on new line 39' });
    fireEvent.pointerDown(gutter, { button: 0 });
    act(() => {
      window.dispatchEvent(new Event('pointerup'));
    });
    const box = screen.getByRole('textbox', { name: 'Comment on line 39' });
    fireEvent.change(box, { target: { value: 'Name this floorToCents' } });
    await act(async () => {
      fireEvent.keyDown(box, { key: 'Enter', metaKey: true });
    });
    expect(comments.onSubmit).toHaveBeenCalledWith(
      LEDGER.path,
      { side: 'new', lineNumber: 39 },
      'Name this floorToCents',
    );
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('selects a range by dragging across line numbers', () => {
    const comments = commentsWith([]);
    render(<DiffView files={[LEDGER]} comments={comments} />);
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Comment on new line 39' }), {
      button: 0,
    });
    fireEvent.pointerEnter(screen.getByRole('button', { name: 'Comment on new line 41' }));
    act(() => {
      window.dispatchEvent(new Event('pointerup'));
    });
    const box = screen.getByRole('textbox', { name: 'Comment on lines 39 to 41' });
    fireEvent.change(box, { target: { value: 'Early return hides the zero weight path' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add comment' }));
    expect(comments.onSubmit).toHaveBeenCalledWith(
      LEDGER.path,
      { side: 'new', lineNumber: 39, endLineNumber: 41 },
      'Early return hides the zero weight path',
    );
  });

  it('is one tab stop per file, moves by line and marks lines with Shift', () => {
    render(<DiffView files={[LEDGER]} comments={commentsWith([])} />);
    const grid = screen.getByRole('grid');
    expect(within(grid).queryAllByRole('button', { name: /^Comment on/ })).not.toHaveLength(0);
    expect(grid.querySelectorAll('[data-gutter][tabindex="0"]')).toHaveLength(0);

    act(() => grid.focus());
    const first = focused();
    expect(first.dataset.gutter).toMatch(/^new:/);
    expect(grid.tabIndex).toBe(-1);
    fireEvent.keyDown(first, { key: 'ArrowDown' });
    fireEvent.keyDown(focused(), { key: 'ArrowDown', shiftKey: true });
    pressShortcut({ id: 'diff.comment' });

    screen.getByRole('textbox', { name: /^Comment on lines \d+ to \d+$/ });
  });

  it('stays on the grid when a press inside it brings the focus there, until an arrow', async () => {
    render(<DiffView files={[LEDGER]} comments={commentsWith([])} />);
    const grid = screen.getByRole('grid');
    fireEvent.keyDown(screen.getByRole('button', { name: 'Comment on new line 41' }), {
      key: 'Enter',
    });

    fireEvent.mouseDown(screen.getByRole('button', { name: 'Add comment' }));
    act(() => grid.focus());
    expect(focused()).toBe(grid);

    fireEvent.keyDown(grid, { key: 'ArrowDown' });
    expect(focused().dataset.gutter).toMatch(/^new:/);
    act(() => focused().blur());
    await act(async () => {
      await new Promise((resolve) => {
        window.setTimeout(resolve, 0);
      });
    });
    act(() => grid.focus());
    expect(focused().dataset.gutter).toMatch(/^new:/);
  });

  it('leaves the code with Escape, to the header of the file', () => {
    render(<DiffView files={[LEDGER]} comments={commentsWith([])} />);
    act(() => screen.getByRole('grid').focus());

    fireEvent.keyDown(focused(), { key: 'Escape', code: 'Escape' });

    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: `Collapse ${LEDGER.path}` }),
    );
    expect(screen.getByRole('grid').tabIndex).toBe(0);
  });

  it('extends the selection with shift-click', () => {
    render(<DiffView files={[LEDGER]} comments={commentsWith([])} />);
    fireEvent.keyDown(screen.getByRole('button', { name: 'Comment on new line 39' }), {
      key: 'Enter',
    });
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Comment on new line 42' }), {
      button: 0,
      shiftKey: true,
    });
    screen.getByRole('textbox', { name: 'Comment on lines 39 to 42' });
  });

  it('cancels the composer with escape', () => {
    render(<DiffView files={[LEDGER]} comments={commentsWith([])} />);
    fireEvent.keyDown(screen.getByRole('button', { name: 'Comment on new line 39' }), {
      key: 'Enter',
    });
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Escape' });
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('opens the composer under its line with focus in it, scrolled into view, and Esc gives focus back to the gutter', () => {
    render(<DiffView files={[LEDGER]} comments={commentsWith([])} />);
    const gutter = screen.getByRole('button', { name: 'Comment on new line 39' });
    const scrolled = vi.mocked(Element.prototype.scrollIntoView);
    scrolled.mockClear();

    fireEvent.keyDown(gutter, { key: 'Enter' });

    const box = screen.getByRole('textbox', { name: 'Comment on line 39' });
    expect(document.activeElement).toBe(box);
    expect(scrolled).toHaveBeenCalledWith({ block: 'nearest' });
    const lineRow = gutter.closest('[role="row"]') as HTMLElement;
    expect(lineRow.nextElementSibling?.contains(box)).toBe(true);

    fireEvent.keyDown(box, { key: 'Escape' });

    expect(screen.queryByRole('textbox')).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Comment on new line 39' }),
    );
  });

  it('gives focus back to the gutter after the comment is saved', async () => {
    render(<DiffView files={[LEDGER]} comments={commentsWith([])} />);
    fireEvent.keyDown(screen.getByRole('button', { name: 'Comment on new line 40' }), {
      key: 'Enter',
    });
    const box = screen.getByRole('textbox', { name: 'Comment on line 40' });
    fireEvent.change(box, { target: { value: 'Guard a zero weight' } });
    await act(async () => {
      fireEvent.keyDown(box, { key: 'Enter', metaKey: true });
    });

    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Comment on new line 40' }),
    );
  });

  it('gives focus back to the file header when the file composer closes', () => {
    render(<DiffView files={[LEDGER]} comments={commentsWith([])} />);
    commentOnFile();
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Escape' });

    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: `Collapse ${LEDGER.path}` }),
    );
  });

  it.each([
    [600, false],
    [700, true],
  ] as const)('with %ipx for the code, two columns can be chosen: %s', (width, canSplit) => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        private readonly callback: WidthCallback;
        constructor(callback: WidthCallback) {
          this.callback = callback;
        }
        observe() {
          this.callback([{ contentRect: { width } }]);
        }
        unobserve() {}
        disconnect() {}
      },
    );
    render(<DiffView files={[LEDGER]} />);
    const button = screen.getByRole('button', { name: 'Show old and new side by side' });
    expect(button.hasAttribute('disabled')).toBe(!canSplit);
    fireEvent.click(button);

    expect(
      screen
        .getByRole('grid')
        .innerHTML.includes('grid-cols-[44px_minmax(0,1fr)_44px_minmax(0,1fr)]'),
    ).toBe(canSplit);
    vi.unstubAllGlobals();
  });

  it('spans both halves with the composer in split view', () => {
    render(<DiffView files={[LEDGER]} comments={commentsWith([])} />);
    showTwoColumns();
    fireEvent.keyDown(screen.getByRole('button', { name: 'Comment on old line 39' }), {
      key: 'Enter',
    });

    const cell = screen.getByRole('textbox').closest('[data-slot="diff-line-block"]');
    expect(cell?.getAttribute('data-span')).toBe('both');
  });

  it('starts a fix with the text and the line, and adds nothing beside it', async () => {
    const comments = commentsWith([]);
    render(<DiffView files={[LEDGER]} comments={comments} />);
    fireEvent.keyDown(screen.getByRole('button', { name: 'Comment on new line 40' }), {
      key: 'Enter',
    });
    fireEvent.change(screen.getByRole('textbox', { name: 'Comment on line 40' }), {
      target: { value: '  Rebuild this from the intro question.  ' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Fix now' }));
    });
    expect(comments.onFixNow).toHaveBeenCalledWith(
      LEDGER.path,
      { side: 'new', lineNumber: 40 },
      'Rebuild this from the intro question.',
    );
    expect(comments.onSubmit).not.toHaveBeenCalled();
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('keeps the text of a line when Esc closes the box, and Cancel throws it away', () => {
    render(<DiffView files={[LEDGER]} comments={commentsWith([])} />);
    const open = (): HTMLElement => {
      fireEvent.keyDown(screen.getByRole('button', { name: 'Comment on new line 40' }), {
        key: 'Enter',
      });
      return screen.getByRole('textbox', { name: 'Comment on line 40' });
    };
    fireEvent.change(open(), { target: { value: 'Guard a zero weight' } });
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Escape' });
    expect(screen.queryByRole('textbox')).toBeNull();

    expect(open()).toHaveProperty('value', 'Guard a zero weight');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(open()).toHaveProperty('value', '');
  });

  describe('a comment that is being saved', () => {
    const typeOnLine = (body: string): void => {
      fireEvent.keyDown(screen.getByRole('button', { name: 'Comment on new line 40' }), {
        key: 'Enter',
      });
      fireEvent.change(screen.getByRole('textbox', { name: 'Comment on line 40' }), {
        target: { value: body },
      });
    };
    const field = () => screen.queryByRole<HTMLTextAreaElement>('textbox');

    it('keeps the box until the save is done, then closes it', async () => {
      let done = (): void => undefined;
      const onSubmit = vi.fn(
        () =>
          new Promise<void>((resolve) => {
            done = resolve;
          }),
      );
      render(<DiffView files={[LEDGER]} comments={{ ...commentsWith([]), onSubmit }} />);
      typeOnLine('Guard the residual');
      fireEvent.click(screen.getByRole('button', { name: 'Add comment' }));

      expect(field()?.value).toBe('Guard the residual');
      fireEvent.click(screen.getByRole('button', { name: 'Add comment' }));
      expect(onSubmit).toHaveBeenCalledTimes(1);

      await act(async () => done());
      expect(field()).toBeNull();
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Comment on new line 40' }),
      );
    });

    it('keeps the box, the text and the reason when the save fails, and saves on the next try', async () => {
      const onSubmit = vi
        .fn<DiffComments['onSubmit']>()
        .mockRejectedValueOnce(new Error('The database is locked'))
        .mockResolvedValueOnce(undefined);
      render(<DiffView files={[LEDGER]} comments={{ ...commentsWith([]), onSubmit }} />);
      typeOnLine('Guard the residual');
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Add comment' }));
      });

      expect(field()?.value).toBe('Guard the residual');
      expect(screen.getByRole('alert').textContent).toContain('The database is locked');

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Add comment' }));
      });
      expect(onSubmit).toHaveBeenCalledTimes(2);
      expect(field()).toBeNull();
    });

    it('does the same for a comment on the file', async () => {
      const onSubmit = vi
        .fn<DiffComments['onSubmit']>()
        .mockRejectedValue(new Error('The database is locked'));
      render(<DiffView files={[LEDGER]} comments={{ ...commentsWith([]), onSubmit }} />);
      commentOnFile();
      fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Split this file' } });
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Add comment' }));
      });

      expect(field()?.value).toBe('Split this file');
      expect(screen.getByRole('alert').textContent).toContain('The database is locked');
    });

    it('keeps the text when Fix now cannot save, and says why', async () => {
      const onFixNow = vi.fn(async () => {
        throw new Error('The database is locked');
      });
      render(<DiffView files={[LEDGER]} comments={{ ...commentsWith([]), onFixNow }} />);
      typeOnLine('Why a second credit?');
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Fix now' }));
      });

      expect(field()?.value).toBe('Why a second credit?');
      expect(screen.getByRole('alert').textContent).toContain('The database is locked');
    });
  });

  it('shows a comment under its line, and no control says Close comment or Resolve', () => {
    render(<DiffView files={[LEDGER]} comments={commentsWith([thread()])} />);
    screen.getByText('Guard the residual when a weight is zero');
    expect(screen.queryByRole('button', { name: 'Close comment' })).toBeNull();
    expect(screen.queryAllByRole('button', { name: /^Resolve/ })).toEqual([]);
  });

  it('says why a fix did not start, on the comment that was saved', () => {
    const reason = "The comment is saved, but the fix didn't start. No agent is set up";
    render(<DiffView files={[LEDGER]} comments={commentsWith([thread({ error: reason })])} />);
    expect(screen.getByRole('alert').textContent).toBe(reason);
  });

  it('never folds a file while a comment in it waits for the person, not even a viewed one', () => {
    const viewed = (threads: ReadonlyArray<DiffThread>) => (
      <DiffView
        files={[LEDGER]}
        comments={commentsWith(threads)}
        viewed={{ stateOf: () => 'viewed', onToggle: vi.fn() }}
      />
    );
    const { rerender } = render(viewed([thread()]));
    expect(screen.queryByText('Guard the residual when a weight is zero')).toBeNull();

    rerender(viewed([thread({ waiting: 'question' })]));
    screen.getByText('Guard the residual when a weight is zero');
  });

  describe('a file that changed since it was viewed', () => {
    const mark = (read: SinceMark['read'], isKept = true): SinceMark => ({
      at: Date.now() - 12 * 60_000,
      isKept,
      read,
    });
    const stale = (since: SinceMark, threads: ReadonlyArray<DiffThread> = []) => (
      <DiffView
        files={[LEDGER]}
        comments={commentsWith(threads)}
        viewed={{ stateOf: () => 'stale', onToggle: vi.fn(), sinceOf: () => since }}
      />
    );
    const NEW_LINE: FileDiff = {
      ...LEDGER,
      hunks: [
        {
          header: '@@ -80,0 +81,1 @@',
          oldStart: 80,
          oldLines: 0,
          newStart: 81,
          newLines: 1,
          lines: [{ kind: 'add', oldLine: null, newLine: 81, text: 'const late = true;' }],
        },
      ],
    };

    it('opens on the new lines only, says so, and gives the whole change back in one press', async () => {
      const observer = installFakeIntersectionObserver();
      render(
        stale(
          mark(async () => NEW_LINE),
          [thread()],
        ),
      );
      observer.show({ attribute: 'data-file-path', keys: [LEDGER.path] });

      await screen.findByText('New since you looked, 12m ago');
      screen.getByText('1 comment in the whole change');
      expect(screen.getAllByRole('row')).toHaveLength(1);
      fireEvent.click(screen.getByRole('button', { name: 'Show the whole change' }));

      expect(screen.getAllByRole('row').length).toBeGreaterThan(1);
      screen.getByText('Guard the residual when a weight is zero');
      expect(screen.queryByText(/^New since you looked/)).toBeNull();
      observer.restore();
    });

    it.each([
      ['git cleaned the saved version away', mark(async () => null)],
      ['the read fails', mark(async () => Promise.reject(new Error('no such folder')))],
      ['the mark is an old one', mark(async () => NEW_LINE, false)],
    ])('shows the whole change and says it changed when %s', async (_name, since) => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      const observer = installFakeIntersectionObserver();
      render(stale(since));
      observer.show({ attribute: 'data-file-path', keys: [LEDGER.path] });

      await screen.findByText('Changed since you looked, 12m ago');
      expect(screen.getAllByRole('row').length).toBeGreaterThan(1);
      observer.restore();
    });
  });

  it('folds a comment on a line that is gone at the end of its file, and says if it waits', () => {
    const lost = thread({ anchor: { side: 'new', lineNumber: 9_000 }, waiting: 'fix' });
    render(<DiffView files={[LEDGER]} comments={commentsWith([lost])} />);
    screen.getByText('1 comment on lines that are gone, 1 waiting for you');
    expect(screen.queryByText('Guard the residual when a weight is zero')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show' }));
    screen.getByText('Guard the residual when a weight is zero');
  });

  it('collapses a resolved thread to one line with reopen', () => {
    const comments = commentsWith([
      thread({ isResolved: true, statusLabel: 'Closed', canReopen: true }),
    ]);
    render(<DiffView files={[LEDGER]} comments={comments} />);
    const resolved = document.querySelector('[data-thread-state="resolved"]');
    expect(resolved?.textContent).toContain('Closed');
    fireEvent.click(screen.getByRole('button', { name: 'Reopen' }));
    expect(comments.onReopen).toHaveBeenCalledWith('n1');
  });

  it('asks in a popover beside Delete before deleting a thread it cannot restore', () => {
    const comments = commentsWith([thread()]);
    const { container } = render(<DiffView files={[LEDGER]} comments={comments} />);
    const before = container.innerHTML;

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

    const dialog = screen.getByRole('dialog', { name: 'Delete this comment?' });
    expect(dialog.closest('[data-dropdown-portal]')).not.toBeNull();
    const still = (html: string): string => html.replace(/ (aria-expanded|tabindex)="[^"]*"/g, '');
    expect(still(container.innerHTML)).toBe(still(before));
    expect(comments.onDelete).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete comment' }));
    expect(comments.onDelete).toHaveBeenCalledWith('n1');
  });

  it('deletes at once a thread the provider can restore, with no question', () => {
    const comments = commentsWith([thread({ canRestore: true })]);
    render(<DiffView files={[LEDGER]} comments={comments} />);

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(comments.onDelete).toHaveBeenCalledWith('n1');
  });
});

describe('DiffView navigation', () => {
  it('reports the file it lands on', async () => {
    const onActivePathChange = vi.fn();
    const { rerender } = render(
      <DiffView files={[LEDGER, RELAY]} onActivePathChange={onActivePathChange} />,
    );
    rerender(
      <DiffView
        files={[LEDGER, RELAY]}
        onActivePathChange={onActivePathChange}
        focusPath={RELAY.path}
      />,
    );
    await waitFor(() => expect(onActivePathChange).toHaveBeenCalledWith(RELAY.path));
  });

  describe('landing with estimated heights', () => {
    const PLACEHOLDER = 480;
    const VIEWPORT = 600;
    const MANY = Array.from({ length: 30 }, (_, index): FileDiff => ({
      ...RELAY,
      path: `ledger-core/src/f${String(index).padStart(2, '0')}.ts`,
    }));
    const realHeight = (index: number) => 120 + ((index * 337) % 1100);
    let scrollTop = 0;
    let painted = new Set<number>();
    const indexOf = (element: Element) =>
      MANY.findIndex((entry) => entry.path === element.getAttribute('data-file-path'));
    const heightOf = (index: number) => (painted.has(index) ? realHeight(index) : PLACEHOLDER);
    const offsetOf = (index: number) =>
      Array.from({ length: index }, (_, k) => heightOf(k)).reduce((sum, h) => sum + h, 0);
    const paint = (from: number, to: number) => {
      let top = 0;
      MANY.forEach((_, index) => {
        if (top < to + VIEWPORT && top + heightOf(index) > from) {
          painted.add(index);
        }
        top += heightOf(index);
      });
    };
    const headerTop = (path: string) =>
      document.querySelector(`[data-file-path="${path}"]`)?.getBoundingClientRect().top;

    beforeEach(() => {
      vi.useFakeTimers({
        toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame'],
      });
      scrollTop = 0;
      painted = new Set();
      paint(0, 0);
      (Element.prototype as unknown as { scrollIntoView: unknown }).scrollIntoView = vi.fn(
        function (this: Element) {
          const index = indexOf(this);
          if (index < 0) {
            return;
          }
          const from = scrollTop;
          const target = offsetOf(index);
          scrollTop = target;
          paint(Math.min(from, target), Math.max(from, target));
        },
      );
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
      ) {
        const index = indexOf(this);
        const top = index < 0 ? 0 : offsetOf(index) - scrollTop;
        const height = index < 0 ? VIEWPORT : heightOf(index);
        return new DOMRect(0, top, 800, height);
      });
    });
    afterEach(() => {
      vi.useRealTimers();
      vi.restoreAllMocks();
    });

    const pickIn = (view: ReturnType<typeof render>, index: number) => {
      view.rerender(<DiffView files={MANY} focusPath={MANY[index]?.path ?? null} />);
      act(() => {
        vi.advanceTimersByTime(1000);
      });
    };

    it('puts the picked file header at the top once the heights settle', () => {
      const view = render(<DiffView files={MANY} />);
      pickIn(view, 17);
      expect(headerTop(MANY[17]?.path ?? '')).toBe(0);
      pickIn(view, 25);
      expect(headerTop(MANY[25]?.path ?? '')).toBe(0);
      pickIn(view, 3);
      expect(headerTop(MANY[3]?.path ?? '')).toBe(0);
    });

    it('lands the next file header at the top after the picked one', () => {
      const view = render(<DiffView files={MANY} />);
      pickIn(view, 17);
      pickIn(view, 18);
      expect(headerTop(MANY[18]?.path ?? '')).toBe(0);
    });
  });

  it('keeps the peek free of the toolbar', () => {
    render(<DiffView files={[LEDGER, RELAY]} presentation="peek" />);
    expect(screen.queryByRole('button', { name: /side by side/ })).toBeNull();
  });
});

describe('DiffView file-level comments', () => {
  const fileThread = (): DiffThread =>
    thread({ id: 'file-note', anchor: null, body: 'Split this file before it grows' });

  it('has Comment on this file in the menu of every file', () => {
    render(<DiffView files={[LEDGER, RELAY]} comments={commentsWith([])} />);

    expect(screen.getAllByRole('button', { name: /^More for/ })).toHaveLength(2);
    commentOnFile();
    screen.getByRole('textbox', { name: 'Comment on this file' });
  });

  it('opens a composer under the header and saves the text against the file with no anchor', () => {
    const comments = commentsWith([]);
    render(<DiffView files={[LEDGER]} comments={comments} />);

    commentOnFile();
    fireEvent.change(screen.getByRole('textbox', { name: 'Comment on this file' }), {
      target: { value: 'Split this file' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add comment' }));

    expect(comments.onSubmit).toHaveBeenCalledWith(LEDGER.path, null, 'Split this file');
  });

  it('uses the file composer wording when the comments carry one, such as a review draft', () => {
    render(
      <DiffView
        files={[LEDGER]}
        comments={{
          ...commentsWith([]),
          fileComposer: { label: 'Draft on this file', submitLabel: 'Add draft' },
        }}
      />,
    );

    commentOnFile();

    screen.getByRole('textbox', { name: 'Draft on this file' });
    expect(screen.getByRole('button', { name: 'Add draft' })).toBeDefined();
  });

  it('opens the composer on a collapsed file from its Comment control', () => {
    const viewed = {
      stateOf: (file: FileDiff) =>
        file.path === LEDGER.path ? ('viewed' as const) : ('none' as const),
      onToggle: vi.fn(),
    };
    render(<DiffView files={[LEDGER]} viewed={viewed} comments={commentsWith([])} />);
    expect(screen.queryByRole('grid')).toBeNull();

    commentOnFile();

    screen.getByRole('textbox', { name: 'Comment on this file' });
    screen.getByRole('grid');
  });

  it('shows a file-level note under the header', () => {
    render(<DiffView files={[LEDGER]} comments={commentsWith([fileThread()])} />);

    const section = screen.getByRole('region', { name: LEDGER.path });
    expect(within(section).getByText('Split this file before it grows')).toBeDefined();
  });

  it('has no Comment on file action when the comments do not allow file level', () => {
    render(<DiffView files={[LEDGER]} comments={{ ...commentsWith([]), allowFileLevel: false }} />);

    fireEvent.click(screen.getByRole('button', { name: /^More for/ }));
    expect(screen.queryByRole('menuitem', { name: 'Comment on this file' })).toBeNull();
  });
});

describe('DiffView file renders', () => {
  it('leaves the file bodies alone when only the active file changes', async () => {
    const { rerender } = render(<DiffView files={[LEDGER, RELAY]} />);
    fileRenders.current = 0;

    rerender(<DiffView files={[LEDGER, RELAY]} focusPath={RELAY.path} />);
    await act(async () => {
      await new Promise((resolve) => requestAnimationFrame(resolve));
    });

    expect(fileRenders.current).toBe(0);
  });

  it('leaves the file bodies alone when the parent re-renders with the same props', () => {
    const comments = commentsWith([thread()]);
    const { rerender } = render(<DiffView files={[LEDGER, RELAY]} comments={comments} />);
    fileRenders.current = 0;

    rerender(<DiffView files={[LEDGER, RELAY]} comments={comments} footer={<p>Footer</p>} />);

    screen.getByText('Footer');
    expect(fileRenders.current).toBe(0);
  });
});

describe('DiffView window', () => {
  const FILE_COUNT = 100;
  const sectionOf = (path: string) => document.querySelector(`[data-file-path="${path}"]`);
  const sections = () => Array.from(document.querySelectorAll('[data-file-path]'));
  const many = (count: number, folder = 'f'): ReadonlyArray<FileDiff> =>
    Array.from({ length: count }, (_, index) => ({
      ...RELAY,
      path: `ledger-core/src/${folder}${String(index).padStart(3, '0')}.ts`,
    }));
  const mountAll = async (files: ReadonlyArray<FileDiff>) => {
    const view = render(<DiffView files={files} />);
    await waitFor(() => expect(sections()).toHaveLength(files.length), { timeout: 5000 });
    return view;
  };
  const recordScrolls = () => {
    const calls: Array<string | null> = [];
    Object.defineProperty(Element.prototype, 'scrollIntoView', {
      configurable: true,
      writable: true,
      value: function (this: Element) {
        calls.push(this.getAttribute('data-file-path'));
      },
    });
    return calls;
  };

  it('keeps every mounted file when the list is replaced by one with the same paths', async () => {
    const files = many(FILE_COUNT);
    const { rerender } = await mountAll(files);
    const before = sections();

    rerender(<DiffView files={files.map((file) => ({ ...file }))} />);

    expect(sections()).toHaveLength(FILE_COUNT);
    expect(sections().every((node, index) => node === before[index])).toBe(true);
  });

  it('starts over at the first batch when the list of paths changes', async () => {
    const { rerender } = await mountAll(many(FILE_COUNT));

    rerender(<DiffView files={many(FILE_COUNT, 'g')} />);

    expect(sections()).toHaveLength(20);
    expect(screen.getByText('20 of 100 files')).toBeDefined();
  });

  it('scrolls to a file through the registered scroller, mounting its batch first', async () => {
    const files = many(FILE_COUNT);
    const target = files[70]?.path ?? '';
    const calls = recordScrolls();
    let scroll: ((path: string) => void) | null = null;
    render(
      <DiffView
        files={files}
        registerScroller={(next) => {
          scroll = next;
        }}
      />,
    );
    expect(scroll).not.toBeNull();

    act(() => scroll?.(target));

    await waitFor(() => expect(calls).toContain(target));
    expect(sectionOf(target)).not.toBeNull();
  });

  it('forgets the scroller when it unmounts', () => {
    const register = vi.fn();
    const { unmount } = render(<DiffView files={many(3)} registerScroller={register} />);

    unmount();

    expect(register).toHaveBeenLastCalledWith(null);
  });

  it('still scrolls to the focus path when the parent clears it at once', async () => {
    const files = many(40);
    const target = files[30]?.path ?? '';
    const calls = recordScrolls();
    const Host = () => {
      const [focus, setFocus] = useState<string | null>(target);
      return <DiffView files={files} focusPath={focus} onFocusHandled={() => setFocus(null)} />;
    };

    render(<Host />);

    await waitFor(() => expect(calls).toContain(target));
  });
});

describe('DiffView with bodies on demand', () => {
  const LEDGER_LIST: FileDiff = { ...LEDGER, hunks: [] };
  const RELAY_LIST: FileDiff = { ...RELAY, hunks: [] };

  const bodiesOf = (states: Readonly<Record<string, DiffBodyState>>) => {
    const request = vi.fn();
    const retry = vi.fn();
    const bodies: DiffBodies = {
      wholePatch: null,
      patchRead: 'reading',
      stateOf: ({ path }) => states[path] ?? 'pending',
      request,
      retry,
    };
    return { bodies, request, retry };
  };

  it('fetches a file when it enters the viewport and not before', () => {
    const observer = installFakeIntersectionObserver();
    const { bodies, request } = bodiesOf({});
    render(<DiffView files={[LEDGER_LIST, RELAY_LIST]} bodies={bodies} />);

    expect(request).not.toHaveBeenCalled();

    observer.show({ attribute: 'data-file-path', keys: [LEDGER.path] });
    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith({ path: LEDGER.path });

    observer.show({ attribute: 'data-file-path', keys: [LEDGER.path, RELAY.path] });
    expect(request).toHaveBeenCalledWith({ path: RELAY.path });
    observer.restore();
  });

  it('asks again for a file already seen when the bodies hand out a new request', () => {
    const observer = installFakeIntersectionObserver();
    const first = bodiesOf({});
    const { rerender } = render(<DiffView files={[LEDGER_LIST]} bodies={first.bodies} />);
    observer.show({ attribute: 'data-file-path', keys: [LEDGER.path] });
    const second = bodiesOf({});

    rerender(<DiffView files={[LEDGER_LIST]} bodies={second.bodies} />);

    expect(second.request).toHaveBeenCalledWith({ path: LEDGER.path });
    observer.restore();
  });

  it('never asks for a file that is loaded', () => {
    const { bodies, request } = bodiesOf({ [LEDGER.path]: 'loaded' });
    render(<DiffView files={[LEDGER]} bodies={bodies} />);

    expect(request).not.toHaveBeenCalled();
    expect(screen.queryByRole('status', { name: 'Loading diff' })).toBeNull();
  });

  it('holds a placeholder where the body is on its way', () => {
    const { bodies } = bodiesOf({ [LEDGER.path]: 'pending' });
    render(<DiffView files={[LEDGER_LIST]} bodies={bodies} />);

    screen.getByRole('status', { name: 'Loading diff' });
    screen.getByText('+3');
  });

  it('says a body failed and retries it from the button', () => {
    const { bodies, retry } = bodiesOf({ [LEDGER.path]: 'failed' });
    render(<DiffView files={[LEDGER_LIST]} bodies={bodies} />);

    screen.getByText("Couldn't load this diff");
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(retry).toHaveBeenCalledWith({ path: LEDGER.path });
  });
});

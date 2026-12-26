// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { useMemo, useState } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { parseUnifiedDiff } from '@goodboy/core/github';
import type { DiffHunk, FileDiff } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { FindInViewController } from '../../../search/findInView/FindInViewController';
import { DiffView } from '.';
import type { DiffBodies } from './types';

const FILES = 60;
const LATE = 55;

const pathOf = (index: number): string => `src/ledger/entry${String(index).padStart(2, '0')}.ts`;

const sectionOf = (index: number): string => {
  const path = pathOf(index);
  const word = index === LATE ? 'residual' : 'amount';
  return [
    `diff --git a/${path} b/${path}`,
    'index 1111111..2222222 100644',
    `--- a/${path}`,
    `+++ b/${path}`,
    '@@ -1,2 +1,2 @@',
    ' export const total = 1;',
    '-const before = 1;',
    `+const ${word} = 2;`,
    '',
  ].join('\n');
};

const PATCH = Array.from({ length: FILES }, (_, index) => sectionOf(index)).join('');
const PARSED = parseUnifiedDiff(PATCH);
const LISTED: ReadonlyArray<FileDiff> = PARSED.map((file) => ({ ...file, hunks: [] }));

type Props = {
  readonly wholePatch: string | null;
  readonly collapsed?: ReadonlyArray<string>;
  readonly isFailed?: boolean;
};

const LazyDiff = ({ wholePatch, collapsed = [], isFailed = false }: Props) => {
  const [loaded, setLoaded] = useState<ReadonlyMap<string, ReadonlyArray<DiffHunk>>>(new Map());
  const bodies = useMemo<DiffBodies>(() => {
    const request = ({ path }: { readonly path: string }): void => {
      const hunks = PARSED.find((file) => file.path === path)?.hunks ?? [];
      window.setTimeout(() => setLoaded((previous) => new Map(previous).set(path, hunks)), 5);
    };
    return {
      wholePatch,
      patchRead: isFailed ? 'failed' : wholePatch === null ? 'reading' : 'read',
      stateOf: ({ path }) => (loaded.has(path) ? 'loaded' : 'pending'),
      request,
      retry: request,
    };
  }, [isFailed, loaded, wholePatch]);
  const files = useMemo(
    () => LISTED.map((file) => ({ ...file, hunks: loaded.get(file.path) ?? [] })),
    [loaded],
  );
  return (
    <>
      <DiffView
        files={files}
        bodies={bodies}
        viewed={{
          stateOf: (file) => (collapsed.includes(file.path) ? 'viewed' : 'none'),
          onToggle: () => undefined,
        }}
      />
      <FindInViewController />
    </>
  );
};

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  localStorage.clear();
  Element.prototype.scrollIntoView = () => undefined;
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return [];
      }
    },
  );
  vi.stubGlobal('requestIdleCallback', () => 1);
  vi.stubGlobal('cancelIdleCallback', () => undefined);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const cardText = (index: number): string =>
  document.querySelector(`[data-file-path="${pathOf(index)}"]`)?.textContent ?? '';

const field = (): HTMLInputElement =>
  screen.getByRole<HTMLInputElement>('textbox', { name: 'Find in view' });

const summary = (): string | null =>
  screen.getByRole('search', { name: 'Find in view' }).querySelector('[role="status"]')
    ?.textContent ?? null;

const find = (query: string): void => {
  act(() => useAppStore.getState().openViewFind());
  fireEvent.change(field(), { target: { value: query } });
};

describe('find on a change whose files are not all drawn', () => {
  it('counts the matches of every file, drawn or not', async () => {
    render(<LazyDiff wholePatch={PATCH} />);
    expect(cardText(LATE)).toBe('');

    find('total');
    await waitFor(() => expect(summary()).toBe(`1 of ${FILES}`));

    find('entry55');
    await waitFor(() => expect(summary()).toBe('1 of 1'));
  });

  it('draws the file of the match it jumps to, and keeps the count', async () => {
    render(<LazyDiff wholePatch={PATCH} />);
    expect(document.querySelector(`[data-file-path="${pathOf(LATE)}"]`)).toBeNull();

    find('residual');

    await waitFor(() => expect(cardText(LATE)).toContain('const residual = 2;'));
    expect(summary()).toBe('1 of 1');
  });

  it('opens a folded file to show the match', async () => {
    render(<LazyDiff wholePatch={PATCH} collapsed={[pathOf(LATE)]} />);

    find('residual');

    await waitFor(() => expect(cardText(LATE)).toContain('const residual = 2;'));
  });

  it('steps to the match after the last drawn one and back', async () => {
    render(<LazyDiff wholePatch={PATCH} />);
    find('total');
    await waitFor(() => expect(summary()).toBe(`1 of ${FILES}`));

    fireEvent.keyDown(field(), { key: 'Enter', shiftKey: true });

    await waitFor(() => expect(summary()).toBe(`${FILES} of ${FILES}`));
    await waitFor(() =>
      expect(
        document.querySelector(`[data-file-path="${pathOf(FILES - 1)}"] [role="grid"]`),
      ).not.toBeNull(),
    );
    expect(summary()).toBe(`${FILES} of ${FILES}`);
  });

  it('says it is reading while the change is not read, never a wrong count', async () => {
    const { rerender } = render(<LazyDiff wholePatch={null} />);
    find('total');
    await waitFor(() => expect(summary()).toBe('Reading files'));

    rerender(<LazyDiff wholePatch={PATCH} />);
    await waitFor(() => expect(summary()).toBe(`1 of ${FILES}`));
  });

  it('says the count is not of all files when the change could not be read', async () => {
    render(<LazyDiff wholePatch={null} isFailed />);

    find('entry55');

    await waitFor(() => expect(summary()).toBe('1 of 1, not all files read'));
  });

  it('still finds text of the page around the files', async () => {
    render(
      <>
        <p>Harborline settlement</p>
        <LazyDiff wholePatch={PATCH} />
      </>,
    );
    find('settlement');
    await waitFor(() => expect(summary()).toBe('1 of 1'));
  });

  it('counts a line once in both layouts, and the words around the code not at all', async () => {
    localStorage.setItem('goodboy:diff-layout-mode', 'split');
    render(
      <>
        <DiffView files={PARSED.slice(0, 1)} />
        <FindInViewController />
      </>,
    );
    find('total');
    await waitFor(() => expect(summary()).toBe('1 of 1'));
    find('viewed');
    await waitFor(() => expect(summary()).toBe('No match'));
  });

  it('shows a match past the lines a long file draws at first', async () => {
    const path = 'src/ledger/long.ts';
    const lines = Array.from({ length: 1500 }, (_, index) => `+const row${index} = ${index};`);
    const files = parseUnifiedDiff(
      `diff --git a/${path} b/${path}\nnew file mode 100644\n--- /dev/null\n+++ b/${path}\n@@ -0,0 +1,1500 @@\n${lines.join('\n')}\n`,
    );
    render(
      <>
        <DiffView files={files} />
        <FindInViewController />
      </>,
    );
    expect(document.body.textContent).not.toContain('const row1400');

    find('row1400');

    await waitFor(() => expect(summary()).toBe('1 of 1'));
    await waitFor(() => expect(document.body.textContent).toContain('const row1400'));
  });

  it('finds the words of a comment next to the code', async () => {
    render(
      <>
        <DiffView
          files={PARSED.slice(0, 1)}
          comments={{
            threads: [
              {
                id: 'n1',
                filePath: pathOf(0),
                anchor: { side: 'new', lineNumber: 1 },
                body: 'Guard the settlement here',
                tone: 'primary',
                author: 'You',
                isAgent: false,
                source: 'note',
                host: null,
                createdAt: '2026-09-25T10:00:00.000Z',
                statusLabel: 'Open',
                isResolved: false,
                canEdit: false,
                canReopen: false,
              },
            ],
            submitLabel: 'Add comment',
            composerLabel: 'Comment',
            allowFileLevel: true,
            onSubmit: async () => undefined,
          }}
        />
        <FindInViewController />
      </>,
    );
    find('settlement');
    await waitFor(() => expect(summary()).toBe('1 of 1'));
  });
});

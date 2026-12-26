// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import type { FileDiff } from '@goodboy/types';
import type { DiffThread } from '../../components/DiffView/types';
import { groupedTreeOf } from '../../lib/groupedTreeOf';
import type { ViewedState } from '../../lib/reviewedFiles';
import { useDiffSteps } from '.';

afterEach(cleanup);

type FileParams = {
  readonly path: string;
  readonly text: string | null;
};

const fileOf = ({ path, text }: FileParams): FileDiff => ({
  path,
  status: 'modified',
  additions: 1,
  deletions: 0,
  binary: false,
  hunks:
    text === null
      ? []
      : [
          {
            header: '@@ -1 +1 @@',
            oldStart: 1,
            oldLines: 0,
            newStart: 1,
            newLines: 1,
            lines: [{ kind: 'add', oldLine: null, newLine: 1, text }],
          },
        ],
});

const STEPS = ['a', 'b', 'c', 'd', 'e'].map((name) => `src/${name}.ts`);
const READ = [
  fileOf({ path: 'src/settle.ts', text: 'total' }),
  ...STEPS.map((path) => fileOf({ path, text: 'round(cents)' })),
];
const UNREAD = READ.map((file) => ({ ...file, hunks: [] }));

type SetupParams = {
  readonly files?: ReadonlyArray<FileDiff>;
  readonly states?: Readonly<Record<string, ViewedState>>;
  readonly threads?: ReadonlyArray<DiffThread>;
  readonly activePath?: string | null;
};

const setup = ({ files = READ, states = {}, threads = [], activePath = null }: SetupParams) => {
  const onToggle = vi.fn();
  const onToggleAll = vi.fn();
  const viewed = {
    stateOf: (file: FileDiff): ViewedState => states[file.path] ?? 'none',
    onToggle,
    onToggleAll,
  };
  const trees = new Map([
    [files, groupedTreeOf({ files })],
    [READ, groupedTreeOf({ files: READ })],
  ]);
  const hook = renderHook(
    ({ shown }: { readonly shown: ReadonlyArray<FileDiff> }) =>
      useDiffSteps({
        tree: trees.get(shown) ?? groupedTreeOf({ files: shown }),
        threads,
        viewed,
        activePath,
      }),
    { initialProps: { shown: files } },
  );
  const paths = (): ReadonlyArray<string> => hook.result.current.steps.map((file) => file.path);
  return { ...hook, paths, onToggle, onToggleAll };
};

const threadOn = (path: string): DiffThread => ({
  id: `note-${path}`,
  filePath: path,
  anchor: null,
  body: 'Round half to even',
  tone: 'neutral',
  author: 'You',
  isAgent: false,
  source: 'note',
  host: null,
  createdAt: '2026-10-10T09:00:00.000Z',
  statusLabel: '',
  isResolved: false,
  canEdit: true,
  canReopen: false,
});

describe('useDiffSteps', () => {
  it('makes a repeated edit one stop, whose tick marks every file of it', () => {
    const { result, paths, onToggle, onToggleAll } = setup({});
    expect(paths()).toEqual(['src/settle.ts', 'src/a.ts']);

    const lead = result.current.steps[1];
    expect(lead).toBeDefined();
    act(() => {
      if (lead !== undefined) {
        result.current.viewed.onToggle(lead, true);
      }
    });

    expect(onToggle).not.toHaveBeenCalled();
    expect(onToggleAll).toHaveBeenCalledTimes(1);
    expect(onToggleAll.mock.calls[0]?.[0].files).toHaveLength(5);
  });

  it('reads as viewed only when every file of it is, and as changed when one is', () => {
    const all = Object.fromEntries(STEPS.map((path) => [path, 'viewed' as const]));
    const stateOf = (states: Readonly<Record<string, ViewedState>>): ViewedState | undefined => {
      const { result } = setup({ states });
      return result.current.steps.slice(1).map(result.current.viewed.stateOf)[0];
    };

    expect(stateOf(all)).toBe('viewed');
    expect(stateOf({ ...all, 'src/c.ts': 'none' })).toBe('none');
    expect(stateOf({ ...all, 'src/c.ts': 'stale' })).toBe('stale');
  });

  it('draws a file with an open comment on its own', () => {
    const { paths } = setup({ threads: [threadOn('src/c.ts')] });

    expect(paths()).toEqual(['src/settle.ts', 'src/a.ts', 'src/c.ts']);
  });

  it('draws the file that is asked for', () => {
    const { result, paths } = setup({});
    act(() => {
      expect(result.current.landingOf({ path: 'src/d.ts' })).toBe('src/d.ts');
    });

    expect(paths()).toContain('src/d.ts');
  });

  it('never takes the file in view away when the groups appear', () => {
    const { rerender, paths } = setup({ files: UNREAD, activePath: 'src/d.ts' });
    expect(paths()).toHaveLength(6);

    rerender({ shown: READ });

    expect(paths()).toEqual(['src/settle.ts', 'src/a.ts', 'src/d.ts']);
  });
});

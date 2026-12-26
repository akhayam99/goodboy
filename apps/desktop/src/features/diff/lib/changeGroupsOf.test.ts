import { describe, expect, it } from 'vitest';
import type { DiffHunkLine, FileDiff } from '@goodboy/types';
import { changeGroupsOf } from './changeGroupsOf';

type FileParams = {
  readonly path: string;
  readonly changed?: ReadonlyArray<string>;
  readonly status?: FileDiff['status'];
};

const fileOf = ({ path, changed = [], status = 'modified' }: FileParams): FileDiff => ({
  path,
  status,
  additions: changed.length,
  deletions: 0,
  binary: false,
  hunks: [
    {
      header: '@@ -1 +1 @@',
      oldStart: 1,
      oldLines: 0,
      newStart: 1,
      newLines: changed.length,
      lines: changed.map((text, index): DiffHunkLine => ({
        kind: 'add',
        oldLine: null,
        newLine: index + 1,
        text,
      })),
    },
  ],
});

const steps = ({ count }: { readonly count: number }): ReadonlyArray<FileDiff> =>
  Array.from({ length: count }, (_, index) =>
    fileOf({
      path: `ledger-core/src/step${index}.ts`,
      changed: [`${' '.repeat(index)}round(cents);`],
    }),
  );

const shapeOf = (files: ReadonlyArray<FileDiff>) =>
  changeGroupsOf({ files }).map((group) => [group.label, group.files.length]);

describe('changeGroupsOf', () => {
  it('puts code first, most changed lines first, then tests, repeats, config, moves and generated', () => {
    const groups = changeGroupsOf({
      files: [
        fileOf({ path: 'pnpm-lock.yaml', changed: ['a'] }),
        fileOf({ path: 'src/old/name.ts', status: 'renamed' }),
        fileOf({ path: 'docs/ledger.md', changed: ['b'] }),
        ...steps({ count: 5 }),
        fileOf({ path: 'src/settle.test.ts', changed: ['c'] }),
        fileOf({ path: 'src/a.ts', changed: ['d'] }),
        fileOf({ path: 'src/settle.ts', changed: ['e', 'f', 'g'] }),
      ],
    });

    expect(groups.map((group) => group.label)).toEqual([
      'Code',
      'Tests',
      'Same edit',
      'Config and docs',
      'Moved, nothing edited',
      'Generated',
    ]);
    expect(groups[0]?.files.map((file) => file.path)).toEqual(['src/settle.ts', 'src/a.ts']);
  });

  it('calls five equal files the same edit, whatever their indent, and not four', () => {
    expect(shapeOf(steps({ count: 5 }))).toEqual([['Same edit', 5]]);
    expect(shapeOf(steps({ count: 4 }))).toEqual([['Code', 4]]);
  });

  it('lets go of a file as soon as it differs', () => {
    const [first, ...rest] = steps({ count: 6 });
    const changed = fileOf({ path: first?.path ?? '', changed: ['round(cents, 2);'] });

    expect(shapeOf([changed, ...rest])).toEqual([
      ['Code', 1],
      ['Same edit', 5],
    ]);
  });

  it('keeps two different repeats apart, the bigger one first', () => {
    const others = Array.from({ length: 7 }, (_, index) =>
      fileOf({ path: `notify-relay/src/hook${index}.ts`, changed: ['retry(3);'] }),
    );

    expect(shapeOf([...steps({ count: 5 }), ...others])).toEqual([
      ['Same edit', 7],
      ['Same edit', 5],
    ]);
  });

  it('keeps a line break of Markdown apart from the same line without it', () => {
    const files = Array.from({ length: 6 }, (_, index) =>
      fileOf({
        path: `src/step${index}.ts`,
        changed: [index < 3 ? 'First line  ' : 'First line'],
      }),
    );

    expect(shapeOf(files).some(([label]) => label === 'Same edit')).toBe(false);
  });

  it('groups no repeat while the lines are not read yet', () => {
    const unread = steps({ count: 9 }).map((file) => ({ ...file, hunks: [] }));

    expect(shapeOf(unread)).toEqual([['Code', 9]]);
  });
});

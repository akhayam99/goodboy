import { describe, expect, it } from 'vitest';
import type { FileDiff } from '@goodboy/types';
import type { ChangeGroup } from './changeGroupsOf';
import { diffStepsOf } from './diffStepsOf';

type PathParams = {
  readonly path: string;
};

const fileOf = ({ path }: PathParams): FileDiff => ({
  path,
  status: 'modified',
  additions: 1,
  deletions: 1,
  binary: false,
  hunks: [],
});

const settle = fileOf({ path: 'src/settle.ts' });
const one = fileOf({ path: 'src/a.ts' });
const two = fileOf({ path: 'src/b.ts' });
const three = fileOf({ path: 'src/c.ts' });
const FILES = [settle, one, two, three];
const SAME: ChangeGroup = {
  id: 'group:same:0',
  kind: 'same',
  label: 'Same edit',
  files: [one, two, three],
};
const CODE: ChangeGroup = { id: 'group:code', kind: 'code', label: 'Code', files: [settle] };
const NONE: ReadonlySet<string> = new Set();

const pathsOf = (files: ReadonlyArray<FileDiff>): ReadonlyArray<string> =>
  files.map((file) => file.path);

describe('diffStepsOf', () => {
  it('draws a repeated edit once, as one stop that stands for all its files', () => {
    const steps = diffStepsOf({
      files: FILES,
      groups: [CODE, SAME],
      openIds: NONE,
      alonePaths: NONE,
    });

    expect(pathsOf(steps.files)).toEqual(['src/settle.ts', 'src/a.ts']);
    expect(pathsOf(steps.units.get('src/a.ts')?.members ?? [])).toEqual([
      'src/a.ts',
      'src/b.ts',
      'src/c.ts',
    ]);
    expect(steps.leadOf.get('src/c.ts')).toBe('src/a.ts');
  });

  it('draws a file of its own when it has a comment or was asked for, the first one too', () => {
    const steps = diffStepsOf({
      files: FILES,
      groups: [CODE, SAME],
      openIds: NONE,
      alonePaths: new Set(['src/a.ts']),
    });

    expect(pathsOf(steps.files)).toEqual(['src/settle.ts', 'src/a.ts', 'src/b.ts']);
    expect(steps.units.has('src/a.ts')).toBe(false);
    expect(pathsOf(steps.units.get('src/b.ts')?.members ?? [])).toEqual(['src/b.ts', 'src/c.ts']);
  });

  it('draws every file once the group is open', () => {
    const steps = diffStepsOf({
      files: FILES,
      groups: [CODE, SAME],
      openIds: new Set([SAME.id]),
      alonePaths: NONE,
    });

    expect(steps.files).toEqual(FILES);
    expect(steps.units.size).toBe(0);
    expect(steps.openAt.get('src/a.ts')).toBe(SAME);
  });
});

// @vitest-environment node
import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { DESKTOP_SRC, desktopSources, isTestSource } from '../helpers/sourceImports';

type CallerParams = {
  readonly name: string;
};

const callersOf = ({ name }: CallerParams): ReadonlyArray<string> =>
  desktopSources()
    .filter((path) => !isTestSource(path))
    .filter((path) => readFileSync(join(DESKTOP_SRC, path), 'utf8').includes(`${name}({`))
    .sort();

describe('setup files travel only when the person asks', () => {
  it('has two doors into an existing branch: the menu action and the command', () => {
    expect(callersOf({ name: 'copySetupFiles' })).toEqual([
      'features/actions/kinds/copySetupFilesAndTell.ts',
      'features/commands/map/mountCopySetupFiles.ts',
    ]);
    expect(callersOf({ name: 'copySetupFilesAndTell' })).toEqual([
      'features/actions/kinds/diff.ts',
      'features/actions/kinds/sessionWorktreeActions.ts',
    ]);
  });

  it('copies elsewhere only while a new worktree is made', () => {
    expect(callersOf({ name: 'carryIntoWorktree' })).toEqual([
      'features/worktree/copySetupFiles.ts',
      'store/slices/project-mounts/prepareNewWorktree/index.ts',
    ]);
  });
});

import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const FOLDER = join(homedir(), 'Projects', 'Progetti città', 'ledger-core');

export const stageProject = () => {
  const git = (...args) => execFileSync('git', args, { cwd: FOLDER, encoding: 'utf8' });
  mkdirSync(FOLDER, { recursive: true });
  writeFileSync(join(FOLDER, 'README.md'), '# ledger-core\n\nDouble entry ledger.\n');
  git('init', '--quiet', '--initial-branch=main');
  git('config', 'user.name', 'Rowan');
  git('config', 'user.email', 'rowan@harborline.test');
  git('add', '.');
  git('commit', '--quiet', '--message=start');
  return {
    folder: FOLDER,
    worktrees: () =>
      git('worktree', 'list', '--porcelain')
        .split('\n')
        .filter((line) => line.startsWith('worktree '))
        .map((line) => line.slice('worktree '.length).replaceAll('/', '\\')),
    changes: () => git('status', '--porcelain').trim(),
  };
};

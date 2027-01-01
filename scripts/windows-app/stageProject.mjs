import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const stageProject = ({ place, name, origin }) => {
  const folder = join(homedir(), 'Projects', place, name);
  const git = (...args) => execFileSync('git', args, { cwd: folder, encoding: 'utf8' });
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, 'README.md'), `# ${name}\n\nDouble entry ledger.\n`);
  git('init', '--quiet', '--initial-branch=main');
  git('config', 'user.name', 'Rowan');
  git('config', 'user.email', 'rowan@harborline.test');
  git('add', '.');
  git('commit', '--quiet', '--message=start');
  if (origin !== null) {
    git('init', '--quiet', '--bare', '--initial-branch=main', origin);
    git('remote', 'add', 'origin', origin);
    git('push', '--quiet', '--set-upstream', 'origin', 'main');
  }
  return {
    folder,
    worktrees: () =>
      git('worktree', 'list', '--porcelain')
        .split('\n')
        .filter((line) => line.startsWith('worktree '))
        .map((line) => line.slice('worktree '.length).replaceAll('/', '\\')),
    changes: () => git('status', '--porcelain').trim(),
  };
};

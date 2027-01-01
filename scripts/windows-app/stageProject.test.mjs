import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { stageProject } from './stageProject.mjs';

const HOME_NAMES = ['HOME', 'USERPROFILE'];

const remoteBranchesOf = ({ folder }) =>
  execFileSync('git', ['for-each-ref', '--format=%(refname)', 'refs/remotes/'], {
    cwd: folder,
    encoding: 'utf8',
  }).trim();

describe('stageProject', () => {
  const homes = HOME_NAMES.map((name) => [name, process.env[name]]);
  let root = '';

  before(() => {
    root = realpathSync.native(mkdtempSync(join(tmpdir(), 'goodboy-stage-')));
    for (const name of HOME_NAMES) {
      process.env[name] = join(root, 'home');
    }
  });

  after(() => {
    for (const [name, value] of homes) {
      if (value === undefined) {
        delete process.env[name];
      } else {
        process.env[name] = value;
      }
    }
    rmSync(root, { recursive: true, force: true });
  });

  it('makes a project that is online, so a session gets a worktree', () => {
    const origin = join(root, 'origin', 'ledger-core.git');
    const project = stageProject({ place: 'Progetti città', name: 'ledger-core', origin });
    assert.equal(project.folder, join(homedir(), 'Projects', 'Progetti città', 'ledger-core'));
    assert.equal(remoteBranchesOf({ folder: project.folder }), 'refs/remotes/origin/main');
    assert.equal(project.changes(), '');
  });

  it('makes a project with no remote, so a session works in the folder itself', () => {
    const project = stageProject({ place: 'Bozze città', name: 'notify-relay', origin: null });
    assert.equal(remoteBranchesOf({ folder: project.folder }), '');
    assert.equal(project.worktrees().length, 1);
  });
});

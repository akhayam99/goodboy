import { describe, expect, it } from 'vitest';
import type { StorageFolder } from '../../store/slices/storage/types';
import type { WorktreeFolderFacts } from '../worktree/worktree';
import { folderRemoveCopyOf } from './folderRemoveCopyOf';
import { folderStatusLabel, keptReasonPhrase } from './storageCopy';
import { worktreeRemoveIntentOf } from './worktreeRemoveIntentOf';

const PATH = '/repos/ledger-core/.goodboy/worktrees/fx-rates';

type FactsParams = {
  readonly facts: Partial<WorktreeFolderFacts>;
};

const folderWith = ({ facts }: FactsParams): StorageFolder => ({
  path: PATH,
  repoRoot: '/repos/ledger-core',
  branch: 'goodboy/fx-rates',
  origin: 'ledger',
  why: 'deleted-session',
  sessionId: null,
  sessionGoal: null,
  mountId: null,
  revision: null,
  ledgerId: 'ledger-1',
  workspaceId: null,
  sessionActivityAt: null,
  sizeBytes: 2048,
  sizedAt: null,
  keptAt: null,
  keptUntil: null,
  facts: {
    path: PATH,
    exists: true,
    isRegistered: true,
    branch: 'goodboy/fx-rates',
    lastCommitAt: null,
    localOnlyCommits: 0,
    changedFiles: 0,
    changedSample: null,
    ignoredFiles: 0,
    ignoredSample: null,
    reasons: [],
    verdict: 'dirty',
    ...facts,
  },
});

const copyOf = ({ facts }: FactsParams) =>
  folderRemoveCopyOf({ folder: folderWith({ facts }), intent: 'force' });

describe('what a confirmed folder removal says it deletes', () => {
  it('names an ignored file and never calls it a changed one', () => {
    const copy = copyOf({ facts: { ignoredFiles: 1, ignoredSample: '.env.local' } });

    expect(copy.title).toBe('Remove anyway? 1 ignored file will be lost.');
    expect(copy.description).toBe(
      '.env.local is ignored by git and exists only here. The branch goodboy/fx-rates stays.',
    );
    expect(copy.mode).toBe('confirmed');
  });

  it('counts changed and ignored files apart', () => {
    const copy = copyOf({
      facts: {
        changedFiles: 2,
        changedSample: 'src/rounding.rs',
        ignoredFiles: 3,
        ignoredSample: 'local.db',
      },
    });

    expect(copy.title).toBe('Remove anyway? 2 changed files and 3 ignored files will be lost.');
    expect(copy.description).toBe(
      "src/rounding.rs and 1 more aren't committed. local.db and 2 more are ignored by git and exist only here. The branch goodboy/fx-rates stays.",
    );
  });

  it('says a folder was not checked instead of counting one changed file', () => {
    const copy = copyOf({ facts: { verdict: 'unavailable', reasons: ['status-unavailable'] } });

    expect(copy.title).toBe("Remove anyway? This folder couldn't be checked.");
    expect(copy.description).toContain('Changes and ignored files in it will be lost.');
  });
});

describe('why a folder with ignored files stays', () => {
  it('says so in the row and in the notice', () => {
    const folder = folderWith({ facts: { ignoredFiles: 1, ignoredSample: '.env.local' } });

    expect(folderStatusLabel({ folder, status: 'dirty', liveTerminals: 0 })).toBe(
      '1 ignored file only here',
    );
    expect(keptReasonPhrase({ reasons: ['ignored-files'], message: null })).toBe(
      'it has files git ignores that exist only there',
    );
  });
});

describe('a folder that may belong to another repository', () => {
  const foreign = folderWith({
    facts: { isRegistered: false, reasons: ['different-repository'], verdict: 'not-tracked' },
  });

  it('says so in the row and in the notice', () => {
    expect(folderStatusLabel({ folder: foreign, status: 'not-tracked', liveTerminals: 0 })).toBe(
      'May belong to another repository',
    );
    expect(keptReasonPhrase({ reasons: ['different-repository'], message: null })).toBe(
      'the folder may belong to another repository',
    );
  });

  it('is never offered for removal, while one git forgot still is', () => {
    const forgotten = folderWith({
      facts: { isRegistered: false, reasons: ['not-registered'], verdict: 'not-tracked' },
    });

    expect(worktreeRemoveIntentOf({ folder: foreign, status: 'not-tracked' })).toBeNull();
    expect(worktreeRemoveIntentOf({ folder: forgotten, status: 'not-tracked' })).toBe('untracked');
  });
});

describe('a folder a project uses', () => {
  const used = folderWith({
    facts: {
      changedFiles: 1,
      reasons: ['unstaged-changes', 'used-by-project'],
      verdict: 'unavailable',
    },
  });

  it('says so in the row and in the notice, and is never offered for removal', () => {
    expect(folderStatusLabel({ folder: used, status: 'unavailable', liveTerminals: 0 })).toBe(
      'A project uses this folder',
    );
    expect(
      keptReasonPhrase({ reasons: ['unstaged-changes', 'used-by-project'], message: null }),
    ).toBe('a project uses this folder');
    expect(worktreeRemoveIntentOf({ folder: used, status: 'unavailable' })).toBeNull();
  });
});

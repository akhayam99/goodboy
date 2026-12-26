// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { MountId, ProjectId, SessionId } from '@goodboy/types';
import { matrixOf, slotCount } from '../../../__tests__/helpers/actionMatrix';
import { resolveActions } from '../resolveActions';
import { DIFF_KIND, type DiffFacts } from './diff';

const NO_PR = {
  pr: null,
  requestLabel: null,
  requestNumber: null,
  requestProvider: null,
} as const;

const facts = (overrides: Partial<DiffFacts>): DiffFacts => ({
  sessionId: 'session-harborline' as SessionId,
  mountId: 'mount-payments' as MountId,
  projectId: 'project-payments' as ProjectId,
  label: 'hl/fix-duplicate-credit',
  branch: 'hl/fix-duplicate-credit',
  baseBranch: 'main',
  mountBaseBranch: null,
  worktreePath: '/work/payments-api',
  keptPath: '/work/payments-api',
  isRepo: true,
  isClosed: false,
  isBranchGone: false,
  canRestoreBranch: false,
  pr: 'open',
  requestLabel: 'PR #318',
  requestNumber: 318,
  requestProvider: 'github',
  createProvider: 'github',
  ahead: 5,
  unpushed: 0,
  behind: 0,
  dirty: 0,
  isDiverged: false,
  onlyOnline: null,
  isRebasing: false,
  rebaseConflict: null,
  autoBlockedReason: null,
  comments: 0,
  isScribeWriting: false,
  blockers: [],
  editors: [],
  patch: 'diff --git a/src/credit.ts b/src/credit.ts',
  rebaseConflicts: 0,
  ...overrides,
});

const TOOLS = ['diff.openTerminal menu', 'diff.openInEditor menu'];
const COPIES = ['diff.copyBranch menu', 'diff.copyPatch menu'];
const OPEN_COPIES = ['diff.copySetupFiles menu', ...COPIES];
const DIRTY_2 = "2 files have changes that aren't committed. Commit or stash them first.";

const STATES: ReadonlyArray<{
  readonly name: string;
  readonly facts: DiffFacts;
  readonly expected: ReadonlyArray<string>;
}> = [
  {
    name: 'On origin, PR open',
    facts: facts({}),
    expected: [
      ...TOOLS,
      'diff.rebaseOnto menu',
      'diff.rewriteHistory secondary',
      'diff.restoreBackup menu',
      ...OPEN_COPIES,
    ],
  },
  {
    name: '3 not pushed, no PR',
    facts: facts({ ...NO_PR, ahead: 3, unpushed: 3 }),
    expected: [
      ...TOOLS,
      'diff.rebaseOnto menu',
      'diff.push menu',
      'diff.createPullRequest primary',
      'diff.rewriteHistory secondary',
      'diff.changeBase menu',
      'diff.restoreBackup menu',
      ...OPEN_COPIES,
    ],
  },
  {
    name: '2 not pushed, PR open',
    facts: facts({ ahead: 6, unpushed: 2 }),
    expected: [
      ...TOOLS,
      'diff.rebaseOnto menu',
      'diff.push primary',
      'diff.rewriteHistory secondary',
      'diff.restoreBackup menu',
      ...OPEN_COPIES,
    ],
  },
  {
    name: 'Behind main by 4',
    facts: facts({ behind: 4 }),
    expected: [
      ...TOOLS,
      'diff.rebase primary',
      'diff.rebaseOnto menu',
      'diff.rewriteHistory secondary',
      'diff.restoreBackup menu',
      ...OPEN_COPIES,
    ],
  },
  {
    name: '2 uncommitted',
    facts: facts({ behind: 4, dirty: 2 }),
    expected: [
      ...TOOLS,
      `diff.rebase primary (${DIRTY_2})`,
      `diff.rebaseOnto menu (${DIRTY_2})`,
      `diff.rewriteHistory secondary (${DIRTY_2})`,
      `diff.restoreBackup menu (${DIRTY_2})`,
      ...OPEN_COPIES,
    ],
  },
  {
    name: 'Diverged',
    facts: facts({ unpushed: 1, isDiverged: true }),
    expected: [
      ...TOOLS,
      'diff.rebaseOnto menu',
      'diff.push primary',
      'diff.rewriteHistory secondary',
      'diff.restoreBackup menu',
      ...OPEN_COPIES,
    ],
  },
  {
    name: 'Rebase stopped',
    facts: facts({ dirty: 3, isRebasing: true }),
    expected: [
      'diff.continueRebase primary',
      'diff.openInEditor menu',
      'diff.abortRebase secondary',
      'diff.rewriteHistory secondary (Finish or abort the rebase first.)',
      "diff.restoreBackup menu (3 files have changes that aren't committed. Commit or stash them first.)",
      ...OPEN_COPIES,
    ],
  },
  {
    name: 'Merged',
    facts: facts({ pr: 'merged', requestLabel: 'PR #318' }),
    expected: [
      ...TOOLS,
      'diff.restoreBackup menu',
      ...COPIES,
      'diff.removeWorktree primary',
      'diff.archiveSession menu',
    ],
  },
  {
    name: 'Merged and removed',
    facts: facts({ pr: 'merged', isClosed: true, worktreePath: null }),
    expected: [...TOOLS, 'diff.restoreBackup menu', ...COPIES, 'diff.archiveSession primary'],
  },
  {
    name: 'Merged with uncommitted work',
    facts: facts({ pr: 'merged', blockers: ['Uncommitted work in payments-api.'] }),
    expected: [
      ...TOOLS,
      'diff.restoreBackup menu',
      ...COPIES,
      'diff.removeWorktree primary (Uncommitted work in payments-api.)',
      'diff.archiveSession menu',
    ],
  },
  {
    name: 'No changes',
    facts: facts({ ...NO_PR, ahead: 0, patch: '' }),
    expected: [
      ...TOOLS,
      'diff.rebaseOnto menu',
      'diff.changeBase menu',
      'diff.copySetupFiles menu',
      'diff.copyBranch menu',
    ],
  },
];

const definitions = DIFF_KIND.actions;

describe('diff.removeWorktree confirm', () => {
  const removal = resolveActions({
    definitions,
    facts: facts({ pr: 'merged', requestLabel: 'PR #318' }),
  }).find((action) => action.id === 'diff.removeWorktree');

  it('names the local branch and never promises the origin branch stays', () => {
    expect(removal?.confirm?.goes).toBe('Its folder and the local branch hl/fix-duplicate-credit');
    expect(removal?.confirm?.stays).toContain('unless your after-merge setting removes it');
    expect(removal?.confirm?.description).not.toMatch(/origin branch/);
  });
});

describe.each(STATES)('diff, $name', ({ facts: state, expected }) => {
  it('offers exactly the planned actions', () => {
    expect(matrixOf({ definitions, facts: state })).toEqual(expected);
  });

  it('stays in budget', () => {
    expect(slotCount({ definitions, facts: state, slot: 'primary' })).toBeLessThanOrEqual(1);
    expect(slotCount({ definitions, facts: state, slot: 'secondary' })).toBeLessThanOrEqual(3);
  });
});

describe('diff, the rebase label', () => {
  it('offers Resolve with the count when the prediction or the host finds a conflict', () => {
    const resolve = ({ overrides }: { readonly overrides: Parameters<typeof facts>[0] }) =>
      resolveActions({ definitions, facts: facts(overrides) }).find(
        (action) => action.id === 'diff.resolveConflicts',
      );

    expect(resolve({ overrides: { behind: 4, rebaseConflicts: 2 } })?.label).toBe(
      'Resolve 2 conflicts',
    );
    expect(resolve({ overrides: { hasHostConflict: true } })?.label).toBe('Resolve the conflicts');
    expect(resolve({ overrides: { behind: 4 } })).toBeUndefined();
    expect(resolve({ overrides: { rebaseConflicts: 2, pr: 'merged' } })).toBeUndefined();
  });

  it('offers to add commits of others only when there are some', () => {
    const bringIn = ({ overrides }: { readonly overrides: Parameters<typeof facts>[0] }) =>
      resolveActions({ definitions, facts: facts(overrides) }).find(
        (action) => action.id === 'diff.bringOriginIn',
      );
    const theirs = { sha: 'e4', subject: 'Round the fee once', author: 'omar-t' };

    expect(bringIn({ overrides: { isDiverged: true, onlyOnline: [theirs] } })?.label).toBe(
      'Add it under yours',
    );
    expect(
      bringIn({ overrides: { isDiverged: true, onlyOnline: [theirs], dirty: 2 } })?.blockedReason,
    ).not.toBeNull();
    expect(bringIn({ overrides: { isDiverged: true, onlyOnline: [] } })).toBeUndefined();
    expect(bringIn({ overrides: { isDiverged: true, onlyOnline: null } })).toBeUndefined();
  });

  it('counts own commits with the same word once the branch differs from origin', () => {
    const push = ({ overrides }: { readonly overrides: Parameters<typeof facts>[0] }) =>
      resolveActions({ definitions: DIFF_KIND.actions, facts: facts(overrides) }).find(
        (action) => action.id === 'diff.push',
      );

    expect(push({ overrides: { ahead: 5, unpushed: 83, isDiverged: true } })?.label).toBe(
      'Push 5 commits',
    );
    expect(push({ overrides: { ahead: 1, unpushed: 9, isDiverged: true } })?.label).toBe(
      'Push 1 commit',
    );
    expect(push({ overrides: { ahead: 6, unpushed: 2 } })?.label).toBe('Push 2 commits');
    expect(push({ overrides: { ahead: 5, unpushed: 83, isDiverged: true } })?.description).toBe(
      'Replaces the copy on origin. A backup is kept here.',
    );
    expect(push({ overrides: { ahead: 6, unpushed: 2 } })?.description).toBeNull();
  });

  it('asks only when a commit of others could go, or origin is not read', () => {
    const push = ({ overrides }: { readonly overrides: Parameters<typeof facts>[0] }) =>
      resolveActions({ definitions: DIFF_KIND.actions, facts: facts(overrides) }).find(
        (action) => action.id === 'diff.push',
      );

    const forced = push({ overrides: { ahead: 5, unpushed: 83, isDiverged: true } });
    expect(forced?.blockedReason).toBeNull();
    expect(forced?.confirm).toEqual({
      title: 'Replace the branch on origin?',
      description: "This machine hasn't checked origin yet. Anything pushed there since is lost.",
      confirmLabel: 'Replace it',
      role: 'danger',
    });
    expect(
      push({ overrides: { ahead: 5, unpushed: 83, isDiverged: true, onlyOnline: [] } })?.confirm,
    ).toBeNull();
    expect(
      push({
        overrides: {
          ahead: 5,
          unpushed: 83,
          isDiverged: true,
          onlyOnline: ['Fix rounding', 'Add retry', 'Drop flag', 'Bump deps', 'Tidy'].map(
            (subject, index) => ({ sha: `sha-${index}`, subject }),
          ),
        },
      })?.confirm,
    ).toEqual({
      title: 'Replace the branch on origin and drop 5 commits?',
      description: 'These exist only online and are lost if you replace it.',
      notes: ['Fix rounding', 'Add retry', 'Drop flag', 'and 2 more'],
      confirmLabel: 'Replace it anyway',
      role: 'danger',
    });
    expect(
      push({
        overrides: {
          ahead: 5,
          unpushed: 83,
          isDiverged: true,
          onlyOnline: [{ sha: 'sha-0', subject: 'Fix rounding' }],
        },
      })?.confirm?.title,
    ).toBe('Replace the branch on origin and drop 1 commit?');
    expect(push({ overrides: { ahead: 0, unpushed: 2, isDiverged: true } })?.blockedReason).toBe(
      'Origin has a commit this branch lacks. Add it under yours first.',
    );
    expect(push({ overrides: { ahead: 6, unpushed: 2 } })?.confirm).toBeNull();
    expect(push({ overrides: { ahead: 6, unpushed: 2 } })?.blockedReason).toBeNull();
  });
});

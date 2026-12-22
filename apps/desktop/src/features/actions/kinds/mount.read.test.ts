// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type MountId, type ProjectId, type SessionId } from '@goodboy/types';
import type { FactRead, FactReads } from '../../../shared/lib/factRead';
import { isActionDrawn } from '../isActionDrawn';
import { readingActionsOf } from '../readingActionsOf';
import { resolveActions } from '../resolveActions';
import { runReadsOf } from '../runReadsOf';
import { MOUNT_KIND } from './mount';
import type { MountFacts } from './mountFacts';

const facts = (overrides: Partial<MountFacts>): MountFacts => ({
  sessionId: brandId<SessionId>({ value: 'session-harborline' }),
  mountId: brandId<MountId>({ value: 'mount-payments' }),
  projectId: brandId<ProjectId>({ value: 'project-payments' }),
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
  pr: null,
  requestLabel: null,
  requestNumber: null,
  requestProvider: null,
  createProvider: 'github',
  ahead: 3,
  unpushed: 3,
  behind: 2,
  dirty: 1,
  isDiverged: false,
  onlyOnline: null,
  isRebasing: false,
  rebaseConflict: null,
  autoBlockedReason: null,
  comments: 0,
  isScribeWriting: false,
  blockers: [],
  editors: [],
  ...overrides,
});

const GIT_ACTIONS = ['mount.openDiff', 'mount.rebase', 'mount.push', 'mount.rewriteHistory'];

const HOST_ACTIONS = ['mount.createPullRequest'];

const MERGED = { pr: 'merged' as const, unpushed: 0, ahead: 0, behind: 0 };

const READS: ReadonlyArray<FactRead> = ['reading', 'read', 'failed'];

const idsAt = ({
  reads,
  overrides = {},
}: {
  readonly reads: FactReads;
  readonly overrides?: Partial<MountFacts>;
}): ReadonlyArray<string> =>
  resolveActions({ definitions: MOUNT_KIND.actions, facts: facts(overrides), reads }).map(
    (action) => action.id,
  );

describe('mount actions that depend on a read', () => {
  it.each(READS.flatMap((git) => READS.map((host) => ({ git, host }))))(
    'draws the git actions by git=$git host=$host',
    ({ git, host }) => {
      const ids = idsAt({ reads: { git, host } });
      for (const id of GIT_ACTIONS) {
        expect(ids.includes(id)).toBe(git === 'read' && host !== 'reading');
      }
    },
  );

  it.each(READS.flatMap((git) => READS.map((host) => ({ git, host }))))(
    'draws create pull request only when both are read, git=$git host=$host',
    ({ git, host }) => {
      const ids = idsAt({ reads: { git, host } });
      for (const id of HOST_ACTIONS) {
        expect(ids.includes(id)).toBe(git === 'read' && host === 'read');
      }
    },
  );

  it.each(READS.flatMap((git) => READS.map((host) => ({ git, host }))))(
    'draws clean up only when both are read, git=$git host=$host',
    ({ git, host }) => {
      const ids = idsAt({ reads: { git, host }, overrides: MERGED });
      expect(ids.includes('mount.cleanUp')).toBe(git === 'read' && host === 'read');
    },
  );

  it('keeps push when the host failed and git answers', () => {
    expect(idsAt({ reads: { git: 'read', host: 'failed' } })).toEqual(
      expect.arrayContaining(['mount.push', 'mount.rebase', 'mount.openDiff']),
    );
  });

  it('keeps the facts that need no read while reading', () => {
    const ids = idsAt({ reads: { git: 'reading', host: 'reading' } });
    expect(ids).toContain('mount.browseFiles');
    expect(ids).toContain('mount.copyBranch');
  });

  it('holds a skeleton for every action while a read is pending, none for a failed one', () => {
    const reading = readingActionsOf({
      definitions: MOUNT_KIND.actions,
      reads: { git: 'read', host: 'reading' },
    });
    expect(reading.map((slot) => slot.id)).toEqual(
      expect.arrayContaining([...GIT_ACTIONS, ...HOST_ACTIONS, 'mount.cleanUp']),
    );
    expect(reading.find((slot) => slot.id === 'mount.push')?.slot).toBe('inline');
    expect(reading.find((slot) => slot.id === 'mount.rewriteHistory')?.slot).toBe('menu');
    expect(
      readingActionsOf({
        definitions: MOUNT_KIND.actions,
        reads: { git: 'read', host: 'read' },
      }),
    ).toEqual([]);
    expect(
      readingActionsOf({
        definitions: MOUNT_KIND.actions,
        reads: { git: 'failed', host: 'reading' },
      }),
    ).toEqual([]);
    expect(
      readingActionsOf({
        definitions: MOUNT_KIND.actions,
        reads: { git: 'read', host: 'failed' },
      }),
    ).toEqual([]);
  });
});

describe('what a command or a voice request may run', () => {
  const createPullRequest = () => {
    const found = MOUNT_KIND.actions.find((action) => action.id === 'mount.createPullRequest');
    if (found === undefined) {
      throw new Error('the Create pull request action is missing');
    }
    return found;
  };

  const isRunnable = ({
    reads,
    overrides,
  }: {
    readonly reads: FactReads;
    readonly overrides: Partial<MountFacts>;
  }): boolean =>
    isActionDrawn({
      definition: createPullRequest(),
      facts: facts(overrides),
      viewing: null,
      reads: runReadsOf({ reads }),
    });

  it('ignores an unread host when git is read', () => {
    expect(isRunnable({ reads: { git: 'read', host: 'reading' }, overrides: {} })).toBe(true);
  });

  it('refuses a second request when one exists', () => {
    expect(isRunnable({ reads: { git: 'read', host: 'read' }, overrides: { pr: 'open' } })).toBe(
      false,
    );
  });

  it('refuses when git is not read', () => {
    expect(isRunnable({ reads: { git: 'reading', host: 'read' }, overrides: {} })).toBe(false);
    expect(isRunnable({ reads: { git: 'failed', host: 'read' }, overrides: {} })).toBe(false);
  });
});

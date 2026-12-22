// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type MountId, type ProjectId, type SessionId } from '@goodboy/types';
import type { FactRead } from '../../../shared/lib/factRead';
import { readingActionsOf } from '../readingActionsOf';
import { resolveActions } from '../resolveActions';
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

const GUARDED = [
  'mount.openDiff',
  'mount.rebase',
  'mount.push',
  'mount.createPullRequest',
  'mount.rewriteHistory',
];

const idsAt = ({ read }: { readonly read: FactRead }): ReadonlyArray<string> =>
  resolveActions({ definitions: MOUNT_KIND.actions, facts: facts({}), read }).map(
    (action) => action.id,
  );

describe('mount actions that depend on a read', () => {
  it('draws none of them while the git status and the host are being read', () => {
    const ids = idsAt({ read: 'reading' });
    for (const id of GUARDED) {
      expect(ids).not.toContain(id);
    }
  });

  it('draws none of them when the read failed, never a guessed verb', () => {
    const ids = idsAt({ read: 'failed' });
    for (const id of GUARDED) {
      expect(ids).not.toContain(id);
    }
  });

  it('draws them once the facts are read', () => {
    const ids = idsAt({ read: 'read' });
    for (const id of GUARDED) {
      expect(ids).toContain(id);
    }
  });

  it('keeps the facts that need no read while reading', () => {
    const ids = idsAt({ read: 'reading' });
    expect(ids).toContain('mount.browseFiles');
    expect(ids).toContain('mount.copyBranch');
  });

  it('names the slots it holds while reading, and none once read', () => {
    const reading = readingActionsOf({ definitions: MOUNT_KIND.actions, read: 'reading' });
    expect(reading.map((slot) => slot.id)).toEqual(expect.arrayContaining(GUARDED));
    expect(reading.find((slot) => slot.id === 'mount.push')?.slot).toBe('inline');
    expect(reading.find((slot) => slot.id === 'mount.rewriteHistory')?.slot).toBe('menu');
    expect(readingActionsOf({ definitions: MOUNT_KIND.actions, read: 'read' })).toEqual([]);
    expect(readingActionsOf({ definitions: MOUNT_KIND.actions, read: 'failed' })).toEqual([]);
  });
});

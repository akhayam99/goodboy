// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type MountId, type ProjectId, type SessionId } from '@goodboy/types';
import { resolveActions } from '../resolveActions';
import { DIFF_KIND, type DiffFacts } from './diff';
import { MOUNT_KIND } from './mount';
import type { MountFacts } from './mountFacts';

const mountFacts = (overrides: Partial<MountFacts>): MountFacts => ({
  sessionId: brandId<SessionId>({ value: 'session-harborline' }),
  mountId: brandId<MountId>({ value: 'mount-notify-relay' }),
  projectId: brandId<ProjectId>({ value: 'project-notify-relay' }),
  label: 'hl/retry-queue',
  branch: 'hl/retry-queue',
  baseBranch: 'main',
  mountBaseBranch: null,
  worktreePath: '/work/notify-relay',
  keptPath: '/work/notify-relay',
  isRepo: true,
  isClosed: false,
  isBranchGone: false,
  canRestoreBranch: false,
  pr: 'open',
  requestLabel: 'PR #77',
  requestNumber: 77,
  requestProvider: 'github',
  createProvider: 'github',
  ahead: 3,
  unpushed: 2,
  behind: 2,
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
  ...overrides,
});

const diffFacts = (overrides: Partial<MountFacts>): DiffFacts => ({
  ...mountFacts(overrides),
  patch: '',
  rebaseConflicts: 0,
});

const IDS = ['push', 'rebase'] as const;

const idsOf = (resolved: ReadonlyArray<{ readonly id: string }>) => resolved.map(({ id }) => id);

describe('a branch the Lead is pushing', () => {
  it('offers Push and Rebase when nobody is pushing it', () => {
    const mount = idsOf(resolveActions({ definitions: MOUNT_KIND.actions, facts: mountFacts({}) }));
    const diff = idsOf(resolveActions({ definitions: DIFF_KIND.actions, facts: diffFacts({}) }));

    for (const id of IDS) {
      expect(mount).toContain(`mount.${id}`);
      expect(diff).toContain(`diff.${id}`);
    }
  });

  it('offers no Push, Force push or Rebase while the Lead pushes it', () => {
    const overrides = { isLeadPushing: true, isDiverged: true };
    const mount = idsOf(
      resolveActions({ definitions: MOUNT_KIND.actions, facts: mountFacts(overrides) }),
    );
    const diff = idsOf(
      resolveActions({ definitions: DIFF_KIND.actions, facts: diffFacts(overrides) }),
    );

    for (const id of IDS) {
      expect(mount).not.toContain(`mount.${id}`);
      expect(diff).not.toContain(`diff.${id}`);
    }
  });
});

// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type MountId, type ProjectId, type SessionId } from '@goodboy/types';
import { resolveActions } from '../resolveActions';
import { MOUNT_KIND } from './mount';
import type { MountFacts } from './mountFacts';

type AskingParams = Readonly<{
  overrides: Partial<MountFacts>;
}>;

const asking = ({ overrides }: AskingParams): MountFacts => ({
  sessionId: brandId<SessionId>({ value: 'session-harborline' }),
  mountId: brandId<MountId>({ value: 'mount-ledger' }),
  projectId: brandId<ProjectId>({ value: 'project-ledger' }),
  label: 'hl/ledger',
  branch: 'hl/ledger',
  baseBranch: 'main',
  mountBaseBranch: null,
  worktreePath: '/work/ledger-core',
  keptPath: '/work/ledger-core',
  isRepo: true,
  isClosed: false,
  isBranchGone: false,
  canRestoreBranch: false,
  pr: null,
  requestLabel: null,
  requestNumber: null,
  requestProvider: null,
  createProvider: null,
  ahead: 2,
  unpushed: 0,
  behind: 1,
  dirty: 0,
  isDiverged: false,
  onlyOnline: null,
  isRebasing: true,
  rebaseConflict: { isWithAuto: false, count: 2 },
  autoBlockedReason: null,
  comments: 0,
  isScribeWriting: false,
  blockers: [],
  editors: [],
  ...overrides,
});

type VerbParams = Readonly<{
  facts: MountFacts;
}>;

const rebaseVerbOf = ({ facts }: VerbParams) =>
  resolveActions({ definitions: MOUNT_KIND.actions, facts }).find(
    (action) => action.id === 'mount.resolveRebaseWithAuto',
  );

describe('the rebase conflict verb', () => {
  it('says Start new Lead when the session has no Lead', () => {
    expect(rebaseVerbOf({ facts: asking({ overrides: { hasLead: false } }) })?.shortLabel).toBe(
      'Start new Lead',
    );
    expect(rebaseVerbOf({ facts: asking({ overrides: {} }) })?.pendingLabel).toBe(
      'Starting the Lead…',
    );
  });

  it('says Send to Lead when the session has one', () => {
    const verb = rebaseVerbOf({ facts: asking({ overrides: { hasLead: true } }) });

    expect(verb?.shortLabel).toBe('Send to Lead');
    expect(verb?.label).toBe('Send to Lead for the rebase conflicts');
    expect(verb?.pendingLabel).toBe('Sending…');
  });
});

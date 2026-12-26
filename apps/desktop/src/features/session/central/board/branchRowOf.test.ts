// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId } from '@goodboy/types';
import type {
  IsoDateTime,
  MountId,
  ProjectId,
  Session,
  SessionId,
  WorkspaceId,
} from '@goodboy/types';
import type { BranchFacts, BranchRequestFacts } from '../branches/branchFactsOf';
import { branchEntriesOf } from '../branches/branchStoryOf';
import { NAMES } from '../../../../shared/utils/names';
import { branchBoardOf } from './branchBoardOf';
import { branchRowOf } from './branchRowOf';

const DATE = brandId<IsoDateTime>({ value: '2026-08-04T00:00:00.000Z' });

const session: Session = {
  id: brandId<SessionId>({ value: 'session-1' }),
  workspaceId: brandId<WorkspaceId>({ value: 'workspace-1' }),
  goal: 'Fix the settlement export',
  state: { kind: 'idle', lastActivityAt: DATE },
  contextSlots: [],
  providerPreference: { defaultProvider: 'anthropic', allowTurnOverride: false },
  permissionMode: 'bypassPermissions',
  workflowRuns: [],
  autoRun: false,
  titleUserEdited: false,
  createdAt: DATE,
  updatedAt: DATE,
};

type BranchParams = {
  readonly checks?: 'success' | 'failure' | 'pending' | null;
  readonly state?: 'open' | 'merged' | 'closed' | 'queued';
  readonly hasRequest?: boolean;
  readonly noun?: '#' | '!';
  readonly isDraft?: boolean;
  readonly isMergeable?: boolean;
  readonly reviewDecision?: BranchRequestFacts['reviewDecision'];
  readonly behind?: number | null;
  readonly isRebasing?: boolean;
  readonly push?: 'not-pushed' | 'pushed';
  readonly ahead?: number;
};

const branchOf = ({
  checks = null,
  state = 'open',
  hasRequest = true,
  noun = '#',
  isDraft = false,
  isMergeable = true,
  reviewDecision = null,
  behind = null,
  isRebasing = false,
  push = 'not-pushed',
  ahead = 2,
}: BranchParams): BranchFacts => ({
  mountId: brandId<MountId>({ value: 'ledger' }),
  mountPath: '/wt/ledger',
  projectId: brandId<ProjectId>({ value: 'project-ledger-core' }),
  projectName: 'ledger-core',
  branch: 'nw/ledger-rounding',
  baseBranch: 'main',
  request: hasRequest
    ? {
        noun,
        number: 57,
        url: 'https://example.test/pull/57',
        isDraft,
        state,
        checksWord: null,
        checks,
        reviewDecision,
        isMergeable,
        isChecksAbsent: false,
        isReviewOptional: false,
      }
    : null,
  behind,
  isStale: false,
  checkedAgo: null,
  liveCount: 0,
  liveTitle: null,
  isFinished: state === 'merged' || state === 'closed',
  status: hasRequest
    ? null
    : {
        ahead,
        changedFiles: 0,
        isRebasing,
        push: push === 'pushed' ? { kind: 'in-sync' } : { kind: 'not-pushed', commits: 2 },
      },
  series: null,
});

type RowParams = {
  readonly branch: BranchFacts;
  readonly isRebaseStopped?: boolean;
  readonly failingChecks?: ReadonlyArray<string>;
  readonly overlap?: { readonly fileCount: number; readonly otherName: string } | null;
};

const rowFor = ({
  branch,
  isRebaseStopped = false,
  failingChecks = [],
  overlap = null,
}: RowParams) => {
  const board = branchBoardOf({ session, branches: [branch], asks: [], agents: [], leads: [] });
  const [row] = board.rows;
  const entries = branchEntriesOf({ facts: [branch], detailByMountId: new Map() });
  const [entry] = [...entries.live, ...entries.finished];
  if (row === undefined || entry === undefined) {
    throw new Error('no row');
  }
  return branchRowOf({ row, entry, isRebaseStopped, failingChecks, overlap });
};

describe('branchRowOf', () => {
  it('says Merged in purple or Closed in red, whatever the checks say', () => {
    expect(rowFor({ branch: branchOf({ state: 'merged', checks: 'failure' }) })).toEqual({
      rung: 'settled',
      word: { word: 'Merged', tone: 'merged' },
      fact: null,
      behind: null,
      hoverFacts: [],
    });
    expect(rowFor({ branch: branchOf({ state: 'closed' }) }).word).toEqual({
      word: 'Closed',
      tone: 'danger',
    });
  });

  it('says Rebase stopped over every other state and opens the rebase', () => {
    expect(
      rowFor({ branch: branchOf({ checks: 'failure' }), isRebaseStopped: true }),
    ).toMatchObject({
      rung: 'stopped',
      word: { word: NAMES.rebaseStopped, tone: 'warning' },
      fact: 'rebasing',
    });
  });

  it('counts the failed checks, names them on hover and opens the checks', () => {
    expect(
      rowFor({ branch: branchOf({ checks: 'failure' }), failingChecks: ['lint', 'integration'] }),
    ).toEqual({
      rung: 'blocked',
      word: { word: '2 checks failed', tone: 'danger' },
      fact: 'checks-failing',
      behind: null,
      hoverFacts: ['lint', 'integration'],
    });
    expect(
      rowFor({ branch: branchOf({ checks: 'failure' }), failingChecks: ['lint'] }).word.word,
    ).toBe('1 check failed');
  });

  it('says Checks failed while the checks are not read one by one', () => {
    expect(rowFor({ branch: branchOf({ checks: 'failure' }) }).word.word).toBe('Checks failed');
  });

  it.each([
    [{ checks: 'success', isMergeable: false }, 'Conflicts', 'warning', 'conflicts'],
    [
      { checks: 'success', reviewDecision: 'changes_requested' },
      'Changes requested',
      'warning',
      'changes-requested',
    ],
    [{ checks: 'pending' }, 'Checks run', 'info', 'checks-running'],
    [{ checks: 'success' }, 'Ready to merge', 'success', null],
    [{ isDraft: true }, 'Draft', 'draft', null],
    [{ reviewDecision: 'review_required' }, 'Waits for a review', 'success', null],
    [{}, 'No review yet', 'success', null],
    [{ state: 'queued' }, 'In merge queue', 'warning', null],
    [{ noun: '!', checks: 'success' }, 'Ready to merge', 'success', null],
    [{ hasRequest: false }, '2 commits ahead', 'neutral', null],
    [{ hasRequest: false, push: 'pushed', ahead: 1 }, '1 commit ahead', 'neutral', null],
    [{ hasRequest: false, push: 'pushed', ahead: 0 }, NAMES.noPullRequest, 'neutral', null],
  ] satisfies ReadonlyArray<readonly [BranchParams, string, string, string | null]>)(
    'reads %j as %s',
    (params, word, tone, fact) => {
      expect(rowFor({ branch: branchOf(params) })).toMatchObject({ word: { word, tone }, fact });
    },
  );

  it('asks nothing of an open branch that only fell behind, and says so beside the word', () => {
    expect(rowFor({ branch: branchOf({ behind: 4 }) })).toMatchObject({
      rung: 'waiting',
      word: { word: 'No review yet' },
      behind: '4 behind main',
      hoverFacts: [],
    });
  });

  it('says how far it fell behind beside the failed checks too, never once it is settled', () => {
    expect(
      rowFor({ branch: branchOf({ checks: 'failure', behind: 2 }), failingChecks: ['lint'] }),
    ).toMatchObject({ behind: '2 behind main', hoverFacts: ['lint'] });
    expect(rowFor({ branch: branchOf({ state: 'merged', behind: 2 }) }).behind).toBeNull();
  });

  it('warns about shared files on a branch that can merge, and only there', () => {
    const overlap = { fileCount: 3, otherName: 'Northwind invoice cleanup' };

    expect(rowFor({ branch: branchOf({ checks: 'success' }), overlap }).hoverFacts).toEqual([
      '3 shared files. Merge Northwind invoice cleanup first.',
    ]);
    expect(rowFor({ branch: branchOf({ checks: 'failure' }), overlap }).hoverFacts).toEqual([]);
    expect(rowFor({ branch: branchOf({ state: 'merged' }), overlap }).hoverFacts).toEqual([]);
  });
});

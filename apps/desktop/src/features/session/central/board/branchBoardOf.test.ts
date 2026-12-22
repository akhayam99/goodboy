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
import type { BranchFacts } from '../branches/branchFactsOf';
import type { BoardAgent, BoardAsk, BoardLead } from './boardTypes';
import { branchBoardOf, MERGED_FOLD_LIMIT } from './branchBoardOf';
import { runningByRowIdOf } from './runningByRowIdOf';
import { sessionKpisOf } from './sessionKpisOf';

const DATE = brandId<IsoDateTime>({ value: '2026-08-04T00:00:00.000Z' });

const session: Session = {
  id: brandId<SessionId>({ value: 'session-1' }),
  workspaceId: brandId<WorkspaceId>({ value: 'workspace-1' }),
  goal: 'Ship the ledger export',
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

type BranchOptions = {
  readonly state?: 'open' | 'merged' | 'closed';
  readonly checks?: 'success' | 'failure' | 'pending' | null;
  readonly hasRequest?: boolean;
  readonly mountPath?: string | null;
};

const branchOf = (id: string, options: BranchOptions = {}): BranchFacts => {
  const {
    state = 'open',
    checks = 'success',
    hasRequest = true,
    mountPath = `/wt/${id}`,
  } = options;
  return {
    mountId: brandId<MountId>({ value: id }),
    mountPath,
    projectId: brandId<ProjectId>({ value: 'project-ledger-core' }),
    projectName: 'ledger-core',
    branch: `feat/${id}`,
    baseBranch: 'main',
    request: hasRequest
      ? {
          noun: '#',
          number: 10,
          url: 'https://example.test/pull/1',
          isDraft: false,
          state,
          checksWord: null,
          checks,
          reviewDecision: null,
          isMergeable: true,
          isChecksAbsent: false,
          isReviewOptional: false,
        }
      : null,
    behind: null,
    isStale: false,
    checkedAgo: null,
    liveCount: 0,
    liveTitle: null,
    isFinished: state !== 'open',
    status: null,
    series: null,
  };
};

const askOf = (id: string, mountId: string | null, leadId: string | null = 'lead-1'): BoardAsk => ({
  id,
  mountId,
  leadId,
});

const agentOf = (
  id: string,
  mountId: string | null,
  spendUsd = 1,
  leadId = 'lead-1',
): BoardAgent => ({
  id,
  leadId,
  mountId,
  spendUsd,
  elapsedMs: 1000,
  isRunning: false,
  isBlocked: false,
  isFailed: false,
});

const leadOf = (id: string, mountIds: ReadonlyArray<string>, spendUsd = 2): BoardLead => ({
  id,
  mountIds,
  spendUsd,
  elapsedMs: 500,
  isRunning: false,
  isBlocked: false,
  isFailed: false,
});

type Inputs = {
  readonly branches?: ReadonlyArray<BranchFacts>;
  readonly asks?: ReadonlyArray<BoardAsk>;
  readonly agents?: ReadonlyArray<BoardAgent>;
  readonly leads?: ReadonlyArray<BoardLead>;
  readonly recencyByMountId?: ReadonlyMap<string, number>;
};

const boardOf = ({ branches = [], asks = [], agents = [], leads = [], recencyByMountId }: Inputs) =>
  branchBoardOf({ session, branches, asks, agents, leads, recencyByMountId });

describe('branchBoardOf', () => {
  it('keeps a merged branch as a row', () => {
    const board = boardOf({ branches: [branchOf('a'), branchOf('b', { state: 'merged' })] });
    const merged = board.rows.find((row) => row.id === 'b');
    expect(merged?.group).toBe('merged');
    expect(merged?.isMerged).toBe(true);
    expect(board.rows).toHaveLength(2);
  });

  it('puts a closed request in Closed, never in Merged', () => {
    const board = boardOf({
      branches: [
        branchOf('a'),
        branchOf('b', { state: 'merged' }),
        branchOf('c', { state: 'closed' }),
      ],
    });
    const closed = board.rows.find((row) => row.id === 'c');
    expect(closed?.group).toBe('closed');
    expect(closed?.isClosed).toBe(true);
    expect(closed?.isMerged).toBe(false);
    expect(closed?.isSettled).toBe(true);
    expect(closed?.checks).toBeNull();
    expect(closed?.needsYouIds).toEqual([]);
    expect(board.groups.map((group) => group.id)).toEqual(['in-progress', 'merged', 'closed']);
    expect(board.groups.find((group) => group.id === 'merged')?.rowIds).toEqual(['b']);
    expect(board.groups.find((group) => group.id === 'closed')?.rowIds).toEqual(['c']);
    expect(board.groups.find((group) => group.id === 'closed')?.label).toBe('Closed');
  });

  it('keeps a merged request in Merged', () => {
    const board = boardOf({ branches: [branchOf('b', { state: 'merged' })] });
    const merged = board.rows[0];
    expect(merged?.group).toBe('merged');
    expect(merged?.isMerged).toBe(true);
    expect(merged?.isClosed).toBe(false);
  });

  it('counts a closed request as a branch but not as merged', () => {
    const board = boardOf({
      branches: [branchOf('b', { state: 'merged' }), branchOf('c', { state: 'closed' })],
    });
    expect(sessionKpisOf({ board }).branches).toEqual({ merged: 1, total: 2 });
  });

  it('moves a request out of Closed when it is reopened', () => {
    const closed = boardOf({ branches: [branchOf('c', { state: 'closed' }), branchOf('a')] });
    expect(closed.rows.find((row) => row.id === 'c')?.group).toBe('closed');
    const reopened = boardOf({ branches: [branchOf('c', { state: 'open' }), branchOf('a')] });
    const row = reopened.rows.find((candidate) => candidate.id === 'c');
    expect(row?.group).toBe('in-progress');
    expect(row?.isClosed).toBe(false);
    expect(row?.isSettled).toBe(false);
    expect(reopened.groups.some((group) => group.id === 'closed')).toBe(false);
  });

  it('folds closed to the 3 newest while other groups have rows, apart from merged', () => {
    const closed = ['c1', 'c2', 'c3', 'c4', 'c5'].map((id) => branchOf(id, { state: 'closed' }));
    const board = boardOf({
      branches: [branchOf('a'), branchOf('m1', { state: 'merged' }), ...closed],
      recencyByMountId: new Map([
        ['c1', 1],
        ['c2', 5],
        ['c3', 3],
        ['c4', 4],
        ['c5', 2],
      ]),
    });
    const group = board.groups.find((candidate) => candidate.id === 'closed');
    expect(group?.visibleRowIds).toEqual(['c2', 'c4', 'c3']);
    expect(group?.hiddenCount).toBe(2);
    expect(board.groups.find((candidate) => candidate.id === 'merged')?.hiddenCount).toBe(0);
  });

  it('leaves the stage of branch B alone when branch A has a question', () => {
    const board = boardOf({
      branches: [branchOf('a'), branchOf('b')],
      asks: [askOf('q1', 'a')],
    });
    const a = board.rows.find((row) => row.id === 'a');
    const b = board.rows.find((row) => row.id === 'b');
    expect(a?.stage.stage).toBe('attention');
    expect(a?.group).toBe('needs-you');
    expect(b?.stage.stage).not.toBe('attention');
    expect(b?.group).toBe('in-progress');
  });

  it('gives a Lead on two branches two rows and one count', () => {
    const board = boardOf({
      branches: [branchOf('a'), branchOf('b')],
      agents: [agentOf('g1', 'a'), agentOf('g2', 'b')],
      leads: [leadOf('lead-1', ['a'])],
    });
    expect(board.rows.filter((row) => row.leadIds.includes('lead-1'))).toHaveLength(2);
    expect(sessionKpisOf({ board }).leadCount).toBe(1);
  });

  it('counts one ask once', () => {
    const board = boardOf({
      branches: [branchOf('a'), branchOf('b')],
      asks: [askOf('q1', 'a'), askOf('q1', 'a')],
      leads: [leadOf('lead-1', ['a'])],
    });
    expect(sessionKpisOf({ board }).needsYou.askCount).toBe(1);
  });

  it('keeps the row of a removed worktree by its stored id', () => {
    const board = boardOf({ branches: [branchOf('a', { mountPath: null })] });
    expect(board.rows.map((row) => row.id)).toEqual(['a']);
  });

  it('folds merged to the 3 newest while other groups have rows', () => {
    const merged = ['m1', 'm2', 'm3', 'm4', 'm5'].map((id) => branchOf(id, { state: 'merged' }));
    const board = boardOf({
      branches: [branchOf('a'), ...merged],
      recencyByMountId: new Map([
        ['m1', 1],
        ['m2', 5],
        ['m3', 3],
        ['m4', 4],
        ['m5', 2],
      ]),
    });
    const group = board.groups.find((candidate) => candidate.id === 'merged');
    expect(MERGED_FOLD_LIMIT).toBe(3);
    expect(group?.visibleRowIds).toEqual(['m2', 'm4', 'm3']);
    expect(group?.hiddenCount).toBe(2);
  });

  it('shows every merged row when merged is the only group', () => {
    const merged = ['m1', 'm2', 'm3', 'm4'].map((id) => branchOf(id, { state: 'merged' }));
    const board = boardOf({ branches: merged });
    const group = board.groups.find((candidate) => candidate.id === 'merged');
    expect(group?.visibleRowIds).toHaveLength(4);
    expect(group?.hiddenCount).toBe(0);
  });

  it('draws no groups for one branch', () => {
    const board = boardOf({ branches: [branchOf('a')] });
    expect(board.isAlone).toBe(true);
    expect(board.isGrouped).toBe(false);
  });

  it('draws one group when there is no branch', () => {
    const board = boardOf({ asks: [askOf('q1', null)] });
    expect(board.groups.map((group) => group.id)).toEqual(['not-on-branch']);
    expect(board.rows).toHaveLength(1);
    expect(board.rows[0]?.stage.stage).toBe('attention');
  });

  it('draws one empty row when there is nothing at all', () => {
    const board = boardOf({});
    expect(board.groups.map((group) => group.id)).toEqual(['not-on-branch']);
  });

  it('does not draw an empty group', () => {
    const board = boardOf({ branches: [branchOf('a'), branchOf('b')] });
    expect(board.groups.map((group) => group.id)).toEqual(['in-progress']);
  });

  it('sends work on an unknown mount to the group without a branch', () => {
    const board = boardOf({
      branches: [branchOf('a')],
      asks: [askOf('q1', 'gone')],
    });
    expect(board.rows.map((row) => row.id)).toEqual(['a', 'no-branch']);
    expect(board.groups.map((group) => group.id)).toEqual(['in-progress', 'not-on-branch']);
  });

  it('draws no row for a finished run with no branch when every branch is merged', () => {
    const board = boardOf({
      branches: [branchOf('a', { state: 'merged' }), branchOf('b', { state: 'merged' })],
      agents: [agentOf('g1', null, 2)],
      leads: [leadOf('lead-2', [], 1)],
    });
    const kpis = sessionKpisOf({ board });
    expect(board.rows.map((row) => row.id)).toEqual(['a', 'b']);
    expect(board.groups.map((group) => group.id)).toEqual(['merged']);
    expect(kpis.spendUsd).toBeCloseTo(3);
    expect(kpis.agentCount).toBe(1);
    expect(kpis.leadCount).toBe(2);
  });

  it('keeps the row for an agent running with no project', () => {
    const running = { ...agentOf('g1', null), isRunning: true };
    const board = boardOf({ branches: [branchOf('a', { state: 'merged' })], agents: [running] });
    const loose = board.rows.find((row) => row.id === 'no-branch');
    expect(loose?.group).toBe('not-on-branch');
    expect(loose?.agentIds).toEqual(['g1']);
    expect(board.settled.agentIds).toEqual([]);
  });

  it('keeps the row for a failed Lead with no branch', () => {
    const failed = { ...leadOf('lead-2', []), isFailed: true };
    const board = boardOf({ branches: [branchOf('a')], leads: [failed] });
    expect(board.rows.map((row) => row.id)).toEqual(['a', 'no-branch']);
  });
});

describe('sessionKpisOf', () => {
  const fixtures: ReadonlyArray<Readonly<{ name: string; inputs: Inputs }>> = [
    { name: 'empty', inputs: {} },
    {
      name: 'mixed',
      inputs: {
        branches: [
          branchOf('a', { checks: 'failure' }),
          branchOf('b', { checks: 'pending' }),
          branchOf('c', { state: 'merged' }),
          branchOf('d', { hasRequest: false }),
        ],
        asks: [askOf('q1', 'a'), askOf('q2', 'a'), askOf('q3', null)],
        agents: [agentOf('g1', 'a', 1.5), agentOf('g2', 'b', 2.25), agentOf('g3', 'gone', 0.5)],
        leads: [leadOf('lead-1', ['a'], 3), leadOf('lead-2', [], 1)],
      },
    },
    {
      name: 'all merged',
      inputs: {
        branches: [branchOf('a', { state: 'merged' }), branchOf('b', { state: 'merged' })],
        agents: [agentOf('g1', 'a', 4)],
        leads: [leadOf('lead-1', ['b'], 1)],
      },
    },
  ];

  it.each(fixtures)('rows sum to each tile for $name', ({ inputs }) => {
    const board = boardOf(inputs);
    const kpis = sessionKpisOf({ board });
    const sourceSpend =
      (inputs.agents ?? []).reduce((sum, agent) => sum + agent.spendUsd, 0) +
      (inputs.leads ?? []).reduce((sum, lead) => sum + lead.spendUsd, 0);
    const sourceElapsed =
      (inputs.agents ?? []).reduce((sum, agent) => sum + agent.elapsedMs, 0) +
      (inputs.leads ?? []).reduce((sum, lead) => sum + lead.elapsedMs, 0);
    expect(kpis.spendUsd).toBeCloseTo(sourceSpend);
    expect(kpis.elapsedMs).toBe(sourceElapsed);
    expect(kpis.agentCount).toBe((inputs.agents ?? []).length);
    expect(kpis.needsYou.askCount).toBe(new Set((inputs.asks ?? []).map((ask) => ask.id)).size);
    expect(kpis.branches.total).toBe((inputs.branches ?? []).length);
    expect(kpis.branches.merged).toBe(
      (inputs.branches ?? []).filter((branch) => branch.isFinished).length,
    );
    expect(board.rows.reduce((sum, row) => sum + row.spendUsd, board.settled.spendUsd)).toBeCloseTo(
      kpis.spendUsd,
    );
  });

  it('puts the Lead turns on its one branch and each agent on its own', () => {
    const board = boardOf({
      branches: [branchOf('a'), branchOf('b')],
      agents: [agentOf('g1', 'b', 1)],
      leads: [leadOf('lead-1', ['a'], 3)],
    });
    expect(board.rows.find((row) => row.id === 'a')?.spendUsd).toBe(3);
    expect(board.rows.find((row) => row.id === 'b')?.spendUsd).toBe(1);
  });

  it('counts a running agent on every worktree its turns touched, once on each', () => {
    const agents = [{ ...agentOf('g1', 'a', 1), isRunning: true }];
    const board = boardOf({ branches: [branchOf('a'), branchOf('b')], agents });

    expect(
      runningByRowIdOf({
        rows: board.rows,
        agents,
        leads: [],
        touchedMountIds: new Map([['g1', ['a', 'b', 'b']]]),
      }),
    ).toEqual(
      new Map([
        ['a', 1],
        ['b', 1],
      ]),
    );
  });

  it('shows a running Lead with no children as running on its branch, counted as a Lead', () => {
    const leads = [{ ...leadOf('lead-1', ['a']), isRunning: true }];
    const board = boardOf({ branches: [branchOf('a'), branchOf('b')], leads });
    const kpis = sessionKpisOf({ board });

    expect(board.rows.find((row) => row.id === 'a')?.stage.reason).toBe('agent running');
    expect(board.rows.find((row) => row.id === 'b')?.stage.reason).not.toBe('agent running');
    expect(runningByRowIdOf({ rows: board.rows, agents: [], leads })).toEqual(new Map([['a', 1]]));
    expect(kpis.leadCount).toBe(1);
    expect(kpis.agentCount).toBe(0);
  });

  it('puts a failed Lead in the attention of its branch', () => {
    const board = boardOf({
      branches: [branchOf('a'), branchOf('b')],
      leads: [{ ...leadOf('lead-1', ['a']), isFailed: true }],
    });
    const a = board.rows.find((row) => row.id === 'a');

    expect(a?.stage.stage).toBe('attention');
    expect(a?.group).toBe('needs-you');
    expect(board.rows.find((row) => row.id === 'b')?.group).toBe('in-progress');
  });

  it('counts a merged branch in the Branches tile', () => {
    const board = boardOf({ branches: [branchOf('a'), branchOf('b', { state: 'merged' })] });
    const kpis = sessionKpisOf({ board });
    expect(kpis.branches).toEqual({ merged: 1, total: 2 });
  });
});

describe('a Lead that worked on several branches', () => {
  const branches = [branchOf('a'), branchOf('b')];

  it('sits on every row it worked on and is one Lead', () => {
    const lead = { ...leadOf('lead-1', ['a', 'b'], 4), isRunning: true };
    const board = boardOf({
      branches,
      agents: [agentOf('g1', 'a'), agentOf('g2', 'b')],
      leads: [lead],
    });

    expect(board.rows.map((row) => row.leadIds)).toEqual([['lead-1'], ['lead-1']]);
    expect(sessionKpisOf({ board }).leadCount).toBe(1);
    expect(runningByRowIdOf({ rows: board.rows, agents: [], leads: [lead] })).toEqual(
      new Map([
        ['a', 1],
        ['b', 1],
      ]),
    );
  });

  it('keeps its own spend and time off the rows so rows plus the settled line sum to the total', () => {
    const agents = [agentOf('g1', 'a', 1), agentOf('g2', 'b', 2)];
    const board = boardOf({ branches, agents, leads: [leadOf('lead-1', ['a', 'b'], 4)] });
    const kpis = sessionKpisOf({ board });

    expect(board.rows.find((row) => row.id === 'a')?.spendUsd).toBe(1);
    expect(board.rows.find((row) => row.id === 'b')?.spendUsd).toBe(2);
    expect(board.settled.spendUsd).toBe(4);
    expect(kpis.spendUsd).toBeCloseTo(7);
    expect(kpis.elapsedMs).toBe(2500);
    expect(board.rows.reduce((sum, row) => sum + row.elapsedMs, board.settled.elapsedMs)).toBe(
      2500,
    );
  });

  it('files the Lead on the child row, not under no branch, when the project came late', () => {
    const board = boardOf({
      branches,
      agents: [agentOf('g1', 'b')],
      leads: [leadOf('lead-1', ['b'], 3)],
    });

    expect(board.rows.map((row) => row.id)).toEqual(['a', 'b']);
    expect(board.rows.find((row) => row.id === 'b')?.spendUsd).toBe(4);
    expect(board.settled.spendUsd).toBe(0);
  });

  it('keeps a Lead whose branch was removed under no branch', () => {
    const board = boardOf({
      branches,
      agents: [],
      leads: [{ ...leadOf('lead-1', ['gone'], 3), isRunning: true }],
    });

    expect(board.rows.find((row) => row.id === 'no-branch')?.leadIds).toEqual(['lead-1']);
  });
});

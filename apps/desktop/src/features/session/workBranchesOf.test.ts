// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type MountId } from '@goodboy/types';
import { aProject, anAgent, nextSessionId, nextWorkflowRunId } from '@goodboy/types/testing';
import { aMountView } from './testing/aMountView';
import { workBranchesOf } from './workBranchesOf';

const SESSION = nextSessionId();
const PAYMENTS = aProject({ name: 'payments-api' });
const NOTIFY = aProject({ name: 'notify-relay' });
const DUP = aMountView({
  key: 'dup',
  sessionId: SESSION,
  projectId: PAYMENTS.id,
  projectName: 'payments-api',
  branch: 'fix/duplicate-credit',
});
const RETRY = aMountView({
  key: 'retry',
  sessionId: SESSION,
  projectId: NOTIFY.id,
  projectName: 'notify-relay',
  branch: 'feat/retry-budget',
});
const PROJECTS = [PAYMENTS, NOTIFY];
const RUN = nextWorkflowRunId();

describe('workBranchesOf', () => {
  it('reads the branch of an agent through its mount', () => {
    const agent = anAgent({ sessionId: SESSION, mountId: DUP.id });
    const branches = workBranchesOf({
      agentIds: [agent.id],
      agents: [agent],
      mounts: [DUP, RETRY],
      projects: PROJECTS,
    });
    expect(branches).toEqual([
      {
        mountId: DUP.id,
        projectId: PAYMENTS.id,
        projectName: 'payments-api',
        branch: 'fix/duplicate-credit',
        worktreePath: DUP.worktreePath,
      },
    ]);
  });

  it('lets a step without a mount inherit the mount of the step before it', () => {
    const first = anAgent({ sessionId: SESSION, workflowRunId: RUN, ordinal: 0, mountId: DUP.id });
    const second = anAgent({ sessionId: SESSION, workflowRunId: RUN, ordinal: 1 });
    const branches = workBranchesOf({
      agentIds: [second.id],
      agents: [first, second],
      mounts: [DUP],
      projects: PROJECTS,
    });
    expect(branches.map((branch) => branch.branch)).toEqual(['fix/duplicate-credit']);
  });

  it('counts a read only agent as work on its branch', () => {
    const reviewer = anAgent({ sessionId: SESSION, mountId: RETRY.id, kind: 'reviewer' });
    const branches = workBranchesOf({
      agentIds: [reviewer.id],
      agents: [reviewer],
      mounts: [RETRY],
      projects: PROJECTS,
    });
    expect(branches.map((branch) => branch.branch)).toEqual(['feat/retry-budget']);
  });

  it('lists one branch once however many agents touch it and keeps the order of agents', () => {
    const first = anAgent({ sessionId: SESSION, mountId: RETRY.id });
    const second = anAgent({ sessionId: SESSION, mountId: DUP.id });
    const third = anAgent({ sessionId: SESSION, mountId: RETRY.id });
    const branches = workBranchesOf({
      agentIds: [first.id, second.id, third.id],
      agents: [first, second, third],
      mounts: [DUP, RETRY],
      projects: PROJECTS,
    });
    expect(branches.map((branch) => branch.branch)).toEqual([
      'feat/retry-budget',
      'fix/duplicate-credit',
    ]);
  });

  it('ignores agents outside the run', () => {
    const mine = anAgent({ sessionId: SESSION, mountId: DUP.id });
    const other = anAgent({ sessionId: SESSION, mountId: RETRY.id });
    const branches = workBranchesOf({
      agentIds: [mine.id],
      agents: [mine, other],
      mounts: [DUP, RETRY],
      projects: PROJECTS,
    });
    expect(branches).toHaveLength(1);
  });

  it('leaves a run without a branch when its mount was detached or never existed', () => {
    const detached = aMountView({
      key: 'gone',
      sessionId: SESSION,
      projectId: PAYMENTS.id,
      projectName: 'payments-api',
      branch: 'fix/gone',
      isAttached: false,
    });
    const onDetached = anAgent({ sessionId: SESSION, mountId: detached.id });
    const onUnknown = anAgent({
      sessionId: SESSION,
      mountId: brandId<MountId>({ value: 'mount-unknown' }),
    });
    const branches = workBranchesOf({
      agentIds: [onDetached.id, onUnknown.id],
      agents: [onDetached, onUnknown],
      mounts: [detached],
      projects: PROJECTS,
    });
    expect(branches).toEqual([]);
  });

  it('leaves an agent without a mount under no branch even when the session has one mount', () => {
    const older = anAgent({ sessionId: SESSION });
    const branches = workBranchesOf({
      agentIds: [older.id],
      agents: [older],
      mounts: [DUP],
      projects: PROJECTS,
    });
    expect(branches).toEqual([]);
  });

  it('names the branch the agent recorded, not the branch its mount holds now', () => {
    const switched = { ...DUP, branch: 'fix/credit-v2' };
    const agent = anAgent({
      sessionId: SESSION,
      mountId: DUP.id,
      branch: 'fix/duplicate-credit',
      projectId: PAYMENTS.id,
    });
    const params = {
      agentIds: [agent.id],
      agents: [agent],
      mounts: [switched],
      projects: PROJECTS,
    };

    expect(workBranchesOf(params)).toEqual([]);
    const [gone] = workBranchesOf({ ...params, isDetachedIncluded: true });
    expect(gone).toMatchObject({
      branch: 'fix/duplicate-credit',
      projectId: PAYMENTS.id,
      projectName: 'payments-api',
      worktreePath: null,
    });
    expect(gone?.mountId).not.toBe(DUP.id);
  });

  it('keeps the runs of a forgotten mount off the mount that is left', () => {
    const agent = anAgent({
      sessionId: SESSION,
      branch: 'fix/duplicate-credit',
      projectId: PAYMENTS.id,
    });
    const params = {
      agentIds: [agent.id],
      agents: [agent],
      mounts: [RETRY],
      projects: PROJECTS,
    };

    expect(workBranchesOf(params)).toEqual([]);
    expect(
      workBranchesOf({ ...params, isDetachedIncluded: true }).map((branch) => branch.branch),
    ).toEqual(['fix/duplicate-credit']);
  });

  it('follows the mount that holds the recorded branch again', () => {
    const agent = anAgent({
      sessionId: SESSION,
      branch: 'feat/retry-budget',
      projectId: NOTIFY.id,
    });
    const branches = workBranchesOf({
      agentIds: [agent.id],
      agents: [agent],
      mounts: [DUP, RETRY],
      projects: PROJECTS,
    });

    expect(branches.map((branch) => branch.mountId)).toEqual([RETRY.id]);
  });

  it('gives a run the branch its head recorded first, then the others its agents worked on', () => {
    const lead = anAgent({
      sessionId: SESSION,
      mountId: DUP.id,
      branch: 'fix/duplicate-credit',
      projectId: PAYMENTS.id,
    });
    const child = anAgent({ sessionId: SESSION, mountId: RETRY.id, parentAgentId: lead.id });
    const branches = workBranchesOf({
      agentIds: [lead.id, child.id],
      agents: [lead, child],
      mounts: [DUP, RETRY],
      projects: PROJECTS,
    });

    expect(branches.map((branch) => branch.branch)).toEqual([
      'fix/duplicate-credit',
      'feat/retry-budget',
    ]);
  });

  it('files nothing for an agent without a mount when the only mount has no branch', () => {
    const older = anAgent({ sessionId: SESSION });
    const branches = workBranchesOf({
      agentIds: [older.id],
      agents: [older],
      mounts: [{ ...DUP, branch: '' }],
      projects: PROJECTS,
    });
    expect(branches).toEqual([]);
  });

  it('files nothing for an agent without a mount when two mounts share the session', () => {
    const older = anAgent({ sessionId: SESSION });
    const branches = workBranchesOf({
      agentIds: [older.id],
      agents: [older],
      mounts: [DUP, RETRY],
      projects: PROJECTS,
    });
    expect(branches).toEqual([]);
  });

  it('falls back to the mount name when the project is unknown', () => {
    const agent = anAgent({ sessionId: SESSION, mountId: DUP.id });
    const branches = workBranchesOf({
      agentIds: [agent.id],
      agents: [agent],
      mounts: [DUP],
      projects: [],
    });
    expect(branches[0]?.projectName).toBe('payments-api');
  });

  it('adds the worktrees an agent touched to the one it was started on', () => {
    const agent = anAgent({ sessionId: SESSION, mountId: DUP.id });
    const branches = workBranchesOf({
      agentIds: [agent.id],
      agents: [agent],
      mounts: [DUP, RETRY],
      projects: PROJECTS,
      touchedMountIds: new Map([[agent.id, [DUP.id, RETRY.id]]]),
    });
    expect(branches.map((branch) => branch.mountId)).toEqual([DUP.id, RETRY.id]);
  });

  it('reads the worktree of an agent with no mount from its touched ones', () => {
    const agent = anAgent({ sessionId: SESSION });
    const branches = workBranchesOf({
      agentIds: [agent.id],
      agents: [agent],
      mounts: [DUP, RETRY],
      projects: PROJECTS,
      touchedMountIds: new Map([[agent.id, [RETRY.id]]]),
    });
    expect(branches.map((branch) => branch.mountId)).toEqual([RETRY.id]);
  });

  it('keeps the recorded branch of a child whose worktree was removed', () => {
    const lead = anAgent({ sessionId: SESSION, mountId: DUP.id });
    const first = anAgent({
      sessionId: SESSION,
      parentAgentId: lead.id,
      branch: 'feat/retry-budget',
      projectId: NOTIFY.id,
    });
    const second = anAgent({
      sessionId: SESSION,
      parentAgentId: lead.id,
      branch: 'feat/retry-budget',
      projectId: NOTIFY.id,
    });
    const orphan = anAgent({
      sessionId: SESSION,
      parentAgentId: lead.id,
      branch: 'fix/old-ledger',
      projectId: PAYMENTS.id,
    });
    const params = {
      agentIds: [lead.id, first.id, second.id, orphan.id],
      agents: [lead, first, second, orphan],
      mounts: [DUP, RETRY],
      projects: PROJECTS,
    };

    expect(workBranchesOf(params).map((branch) => branch.mountId)).toEqual([DUP.id, RETRY.id]);
    const withGone = workBranchesOf({ ...params, isDetachedIncluded: true });
    expect(withGone.map((branch) => branch.branch)).toEqual([
      'fix/duplicate-credit',
      'feat/retry-budget',
      'fix/old-ledger',
    ]);
    expect(withGone[2]?.mountId).toBe(`gone:${PAYMENTS.id}:fix/old-ledger`);
  });

  it('shows a child recorded branch as gone when its mount now holds another branch', () => {
    const lead = anAgent({ sessionId: SESSION, mountId: DUP.id });
    const child = anAgent({
      sessionId: SESSION,
      parentAgentId: lead.id,
      mountId: RETRY.id,
      branch: 'feat/old-retry',
      projectId: NOTIFY.id,
    });
    const params = {
      agentIds: [lead.id, child.id],
      agents: [lead, child],
      mounts: [DUP, RETRY],
      projects: PROJECTS,
    };

    expect(workBranchesOf(params).map((branch) => branch.branch)).toEqual(['fix/duplicate-credit']);
    expect(
      workBranchesOf({ ...params, isDetachedIncluded: true }).map((branch) => branch.branch),
    ).toEqual(['fix/duplicate-credit', 'feat/old-retry']);
  });
});

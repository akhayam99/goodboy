// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { brandId, type AgentId, type MeasuredTurnSpan } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { WorkTimeContext, type WorkTimeSource } from '../../workTreeModel/workTimeSource';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { registerDelegationDecisionPort } from '../delegationDecisionPort';
import { registerPublishPort, type PublishPort } from '../publishPort';
import {
  aDelegation,
  anArtifactRow,
  aPlanRow,
  aView,
  FIXTURE_SESSION,
} from '../testing/autoViewFixtures';
import { AutoDelegationLines } from './AutoDelegationLines';

afterEach(cleanup);

const SESSION_ID = FIXTURE_SESSION;

const SETTLED_PLAN = aDelegation({
  key: 'planner',
  role: 'planner',
  state: 'settled',
  outcome: 'completed',
  settledAt: 1_000,
  result: {
    declared: { summary: 'A three part plan.' },
    artifacts: [
      { id: 'artifact-plan', kind: 'plan', title: 'Retry-safe credit retries', revision: 1 },
    ],
    cost: { usd: 0.12, basis: 'reported' },
  },
});

type RenderParams = {
  readonly view: AutoTreeView;
  readonly onOpenChild?: () => void;
};

const renderLines = ({ view, onOpenChild = vi.fn() }: RenderParams) => {
  useAppStore.setState({ autoTreeViews: { [SESSION_ID]: [view] } });
  return render(
    <AutoDelegationLines
      sessionId={SESSION_ID}
      view={view}
      delegations={view.delegations}
      agents={[]}
      onOpenChild={onOpenChild}
      onOpenArtifact={vi.fn()}
    />,
  );
};

describe('AutoDelegationLines', () => {
  it('shows a running child as a live card: role, task, news, opening by the card', () => {
    const onOpenChild = vi.fn();
    renderLines({
      view: aView({
        phase: 'waiting',
        delegations: [aDelegation({ key: 'impl', role: 'implementer', state: 'running' })],
      }),
      onOpenChild,
    });

    const line = screen.getByRole('listitem');
    expect(within(line).queryByText('Delegated to')).toBeNull();
    expect(within(line).getByText('Implementer')).toBeDefined();
    expect(within(line).getByText('work for impl')).toBeDefined();
    expect(within(line).queryByText(/Reserved up to/)).toBeNull();
    within(line).getByText('Working');
    fireEvent.click(within(line).getByRole('button', { name: /^Open / }));
    expect(onOpenChild).toHaveBeenCalledWith('agent-impl');
  });

  it('draws the active work of a resumed child, as Working now and the Agents row do', () => {
    const agentId = brandId<AgentId>({ value: 'agent-impl' });
    const span = (startedAtMs: number, endedAtMs: number): MeasuredTurnSpan => ({
      agentId,
      parentAgentId: null,
      agentStatus: null,
      workflowRunId: null,
      isOrchestratedRunDone: false,
      stepRole: 'implementer',
      provider: 'anthropic',
      model: 'claude-sonnet-5-5',
      effort: null,
      startedAtMs,
      endedAtMs,
      endReason: 'succeeded',
      costUsd: null,
      touchedMountIds: null,
    });
    const start = Date.parse('2026-10-16T09:00:00.000Z');
    const minute = 60_000;
    const source: WorkTimeSource = {
      nowMs: start + 30 * minute,
      spans: [span(start, start + 2 * minute), span(start + 20 * minute, start + 21 * minute)],
      history: null,
      liveStartMs: new Map(),
      childrenOf: new Map(),
    };
    const view = aView({
      phase: 'waiting',
      delegations: [aDelegation({ key: 'impl', role: 'implementer', state: 'running' })],
    });
    useAppStore.setState({ autoTreeViews: { [SESSION_ID]: [view] } });

    render(
      <WorkTimeContext.Provider value={source}>
        <AutoDelegationLines
          sessionId={SESSION_ID}
          view={view}
          delegations={view.delegations}
          agents={[]}
          onOpenChild={vi.fn()}
          onOpenArtifact={vi.fn()}
        />
      </WorkTimeContext.Provider>,
    );

    expect(within(screen.getByRole('listitem')).getByText('3m').textContent).toBe('3m');
  });

  it('names two agents of one role apart by their task, as their result cards do', () => {
    renderLines({
      view: aView({
        phase: 'waiting',
        delegations: [
          aDelegation({ key: 'review-a', role: 'reviewer', state: 'running' }),
          aDelegation({ key: 'review-b', role: 'reviewer', state: 'running' }),
        ],
      }),
    });

    const lines = screen.getAllByRole('listitem');
    expect(within(lines[0] ?? document.body).getByText('work for review-a')).toBeDefined();
    expect(within(lines[1] ?? document.body).getByText('work for review-b')).toBeDefined();
    expect(within(lines[1] ?? document.body).getByText('Reviewer')).toBeDefined();
  });

  it('draws no plan ask in the transcript, the dock owns it', () => {
    renderLines({
      view: aView({ phase: 'waiting', delegations: [SETTLED_PLAN], artifacts: [aPlanRow()] }),
    });

    expect(screen.queryByText(/needs your approval/)).toBeNull();
    expect(screen.queryByText('View plan')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Open plan / })).toBeNull();
  });

  it('draws no row for another artifact, the result card owns them', () => {
    const reviewer = aDelegation({
      key: 'reviewer',
      role: 'reviewer',
      state: 'settled',
      outcome: 'completed',
      settledAt: 1_000,
      result: {
        declared: { summary: 'Comparing the branch.' },
        artifacts: [
          { id: 'artifact-report', kind: 'report', title: 'Certify ledger-core', revision: 2 },
        ],
        cost: { usd: 0.2, basis: 'reported' },
      },
    });
    renderLines({
      view: aView({
        phase: 'waiting',
        delegations: [SETTLED_PLAN, reviewer],
        artifacts: [
          aPlanRow({ approvalState: 'approved', approvedRevision: 1 }),
          anArtifactRow({ id: 'artifact-report', kind: 'report', title: 'Certify ledger-core' }),
        ],
      }),
    });

    expect(screen.queryByRole('button', { name: /^Open report / })).toBeNull();
    expect(screen.queryByText('Approved')).toBeNull();
  });

  it('shows a revision on the same producer line', () => {
    const revising = aDelegation({
      key: 'planner',
      role: 'planner',
      state: 'running',
      reviseOf: 'artifact-plan',
      baseRevision: 1,
    });
    renderLines({
      view: aView({
        phase: 'waiting',
        delegations: [revising],
        artifacts: [aPlanRow({ approvalState: 'revising', openRevise: 'delegation-planner' })],
      }),
    });

    expect(screen.getByText('Revising v2')).toBeDefined();
  });
});

type WaitingPushParams = {
  readonly key: string;
  readonly branch: string;
  readonly differingFiles?: number | null;
  readonly unseenCommits?: number | null;
};

const waitingPush = ({
  key,
  branch,
  differingFiles = null,
  unseenCommits = null,
}: WaitingPushParams) =>
  aDelegation({
    key,
    role: 'implementer',
    state: 'settled',
    outcome: 'completed',
    settledAt: 1_000,
    result: {
      declared: { summary: 'Squashed.' },
      verified: {
        changedFiles: [],
        checks: [],
        publish: {
          mode: 'force',
          state: 'awaiting_confirm',
          branch,
          sha: 'abc1234',
          leaseSha: 'remote111',
          backupRef: 'refs/goodboy/backup/b-6b/keep-1',
          message: null,
          isRetryable: false,
          isConfirmed: false,
          tries: 0,
          reviewerReportId: null,
          differingFiles,
          unseenCommits,
        },
      },
      cost: { usd: 0.1, basis: 'reported' },
    },
  });

describe('the one confirm row of a batch of force pushes', () => {
  afterEach(() => registerPublishPort({ port: null }));

  const renderPushes = () =>
    renderLines({
      view: aView({
        phase: 'waiting',
        delegations: [
          waitingPush({ key: 'impl-a', branch: 'harborline/fix-ledger' }),
          waitingPush({ key: 'impl-b', branch: 'harborline/fix-notify' }),
        ],
      }),
    });

  it('names every branch once and offers one Force push and one Do not push', () => {
    renderPushes();

    expect(screen.getAllByRole('group', { name: 'Confirm the force push' })).toHaveLength(1);
    expect(
      screen.getByText(
        'harborline/fix-ledger, harborline/fix-notify. Each earlier version is kept as a backup.',
      ),
    ).toBeDefined();
    screen.getByText('Force push 2 branches?');
  });

  it('says on the row what differs for one branch', () => {
    renderLines({
      view: aView({
        phase: 'waiting',
        delegations: [
          waitingPush({
            key: 'impl-a',
            branch: 'harborline/fix-ledger',
            differingFiles: 3,
            unseenCommits: 2,
          }),
        ],
      }),
    });

    screen.getByText('Force push harborline/fix-ledger?');
    screen.getByText(
      '3 files differ from the start, 2 commits on origin are not in this branch. The earlier version is kept as a backup.',
    );
  });

  it('keeps the facts of each branch beside its own name', () => {
    renderLines({
      view: aView({
        phase: 'waiting',
        delegations: [
          waitingPush({ key: 'impl-a', branch: 'harborline/fix-ledger', differingFiles: 1 }),
          waitingPush({ key: 'impl-b', branch: 'harborline/fix-notify', unseenCommits: 1 }),
        ],
      }),
    });

    screen.getByText(
      'harborline/fix-ledger (1 file differs from the start), harborline/fix-notify (1 commit on origin is not in this branch). Each earlier version is kept as a backup.',
    );
  });

  it('sends one confirm covering both branches', async () => {
    const port = vi.fn<PublishPort>(async () => ({ kind: 'done', rows: [] }));
    registerPublishPort({ port });
    renderPushes();

    fireEvent.click(screen.getByRole('button', { name: 'Force push' }));

    await waitFor(() => expect(port).toHaveBeenCalledOnce());
    expect(port).toHaveBeenCalledWith({
      act: 'confirm',
      delegationIds: ['delegation-impl-a', 'delegation-impl-b'],
    });
  });

  it('sends one decline for the whole batch', async () => {
    const port = vi.fn<PublishPort>(async () => ({ kind: 'done', rows: [] }));
    registerPublishPort({ port });
    renderPushes();

    fireEvent.click(screen.getByRole('button', { name: "Don't push" }));

    await waitFor(() =>
      expect(port).toHaveBeenCalledWith({
        act: 'decline',
        delegationIds: ['delegation-impl-a', 'delegation-impl-b'],
      }),
    );
  });

  it('shows no row when no push waits', () => {
    renderLines({
      view: aView({
        phase: 'waiting',
        delegations: [aDelegation({ key: 'impl', role: 'implementer', state: 'running' })],
      }),
    });

    expect(screen.queryByRole('group', { name: 'Confirm the force push' })).toBeNull();
  });
});

const REVISE_ASKING = aDelegation({
  key: 'planner-2',
  role: 'planner',
  state: 'awaiting_confirm',
  reviseOf: 'artifact-plan',
  baseRevision: 2,
});

const renderAsking = () =>
  renderLines({
    view: aView({
      phase: 'waiting',
      delegations: [REVISE_ASKING],
      artifacts: [{ ...aPlanRow({ revision: 2 }), title: 'Retry-safe credit retries' }],
    }),
  });

describe('a delegation that waits for an OK', () => {
  afterEach(() => registerDelegationDecisionPort({ port: null }));

  it('leaves the next step to the dock, nothing in the card needs you', () => {
    renderAsking();

    expect(screen.queryByRole('region', { name: 'Next step' })).toBeNull();
    expect(screen.queryByRole('group', { name: 'Confirm this work' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Confirm' })).toBeNull();
  });
});

describe('the live child card', () => {
  const RUNNING = aDelegation({ key: 'impl', role: 'implementer', state: 'running' });
  const renderRunning = (delegation = RUNNING) =>
    renderLines({ view: aView({ phase: 'waiting', delegations: [delegation] }) });

  it('has no Stop button, the card opens the child and Stop lives in its menu', () => {
    renderRunning();

    expect(screen.queryByRole('button', { name: /^Stop / })).toBeNull();
    expect(screen.getAllByRole('button', { name: /^Open / })).toHaveLength(1);
  });

  it('keeps the same row shape and shows the outcome once the delegation settles', () => {
    renderRunning(
      aDelegation({ key: 'impl', role: 'implementer', state: 'settled', outcome: 'completed' }),
    );

    expect(screen.queryByRole('button', { name: /^Stop / })).toBeNull();
    expect(screen.queryByText('Running')).toBeNull();
  });
  it('opens a settled child from its one row and shows its report on one line', () => {
    const onOpenChild = vi.fn();
    renderLines({ view: aView({ phase: 'done', delegations: [SETTLED_PLAN] }), onOpenChild });
    const row = screen.getByRole('listitem');
    within(row).getByText('A three part plan.');
    expect(row.querySelector('[data-agents-row]')?.getAttribute('data-state')).toBe('done');
    expect(within(row).getAllByRole('button', { name: /^Open / })).toHaveLength(1);
    expect(within(row).queryByText('Open')).toBeNull();
    fireEvent.click(within(row).getByRole('button', { name: /^Open / }));
    expect(onOpenChild).toHaveBeenCalledWith(SETTLED_PLAN.childAgentId);
  });
});

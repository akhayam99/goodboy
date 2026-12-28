// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { AutoDelegation } from '@goodboy/db';
import { brandId, type IsoDateTime, type ProviderRunId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../store/storyHarness';
import type { AutoGuideView, AutoTreeView } from '../../../../../store/slices/auto-view/state';
import { traceHeadOf } from '../../../../auto/chat/trace/traceHeadOf';
import { traceSegmentsOf } from '../../../../auto/chat/trace/traceSegmentsOf';
import {
  FIXTURE_ROOT,
  FIXTURE_SESSION,
  aDelegation,
  aView,
} from '../../../../auto/testing/autoViewFixtures';
import { aLeadPlanRow, aStep } from '../../../../auto/testing/traceFixtures';
import { LeadSteps } from './index';

let useAppStore: StoryStore;

const GUIDE: AutoGuideView = {
  workflowId: 'workflow-feature',
  name: 'Ship a feature',
  check: 'passed',
  steps: [
    { name: 'Find what it touches', role: 'scout' },
    { name: 'Build it', role: 'implementer' },
    { name: 'Review it', role: 'reviewer' },
  ],
  deviations: [
    { change: 'skipped', step: 'Find what it touches', reason: 'findings carried over' },
    { change: 'added', step: 'Add a rounding mode flag', reason: 'Both modes are needed.' },
  ],
};

type ShowParams = {
  readonly view: AutoTreeView;
};

const show = ({ view }: ShowParams) => {
  useAppStore.setState({ autoTreeViews: { [FIXTURE_SESSION]: [view] } });
  return render(<LeadSteps sessionId={FIXTURE_SESSION} rootAgentId={FIXTURE_ROOT} />);
};

type PlanParams = {
  readonly count: number;
  readonly delegations: ReadonlyArray<AutoDelegation>;
  readonly dropped?: string;
  readonly phase?: 'waiting' | 'finished';
};

const planViewOf = ({
  count,
  delegations,
  dropped,
  phase = 'waiting',
}: PlanParams): AutoTreeView => {
  const row = aLeadPlanRow({
    revision: 1,
    steps: Array.from({ length: count }, (_, index) => ({
      id: String(index + 1),
      title: `Part ${index + 1}`,
    })),
  });
  const sourceText =
    dropped === undefined ? row.sourceText : `${row.sourceText}\n\n## Dropped\n\n${dropped}`;
  return aView({ phase, delegations, artifacts: [{ ...row, sourceText }] });
};

const factOf = (): HTMLElement => {
  const fact = document.querySelector<HTMLElement>('[data-run-steps]');
  if (fact === null) {
    throw new Error('no plan in the head');
  }
  return fact;
};

const cardTextOf = (): string => {
  const id = factOf().getAttribute('aria-describedby') ?? '';
  return document.getElementById(id)?.textContent ?? '';
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

describe('LeadSteps', () => {
  it('says how far the plan is, with no name of a step and no button', () => {
    show({
      view: planViewOf({
        count: 6,
        delegations: [
          aStep({ key: 'a', step: '1', at: 1_000, planRevision: 1 }),
          aStep({ key: 'b', step: '2', at: 2_000, state: 'running', planRevision: 1 }),
        ],
      }),
    });

    expect(factOf().textContent).toBe('Plan, 1 of 6 done');
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('counts a step that came back blocked as one that needs you, never as failed', () => {
    show({
      view: planViewOf({
        count: 6,
        delegations: [
          aStep({ key: 'a', step: '1', at: 1_000, state: 'running', planRevision: 1 }),
          aStep({ key: 'b', step: '2', at: 2_000, outcome: 'blocked', planRevision: 1 }),
        ],
      }),
    });

    expect(factOf().textContent).toBe('Plan, 0 of 6 done, 1 needs you');
    expect(screen.getByText('1 needs you').getAttribute('data-tone')).toBe('warning');
    expect(cardTextOf()).toContain('Needs you, ');
  });

  it('counts a failed step in red', () => {
    show({
      view: planViewOf({
        count: 2,
        delegations: [
          aStep({ key: 'a', step: '1', at: 1_000, planRevision: 1 }),
          aStep({ key: 'b', step: '2', at: 2_000, verdict: 'not_ok', planRevision: 1 }),
        ],
      }),
    });

    expect(factOf().textContent).toBe('Plan, 1 of 2 done, 1 failed');
    expect(screen.getByText('1 failed').getAttribute('data-tone')).toBe('danger');
  });

  it('says a failed step the Lead still works on is in its hands, not that it never started', () => {
    show({
      view: planViewOf({
        count: 2,
        delegations: [
          aStep({ key: 'a', step: '1', at: 1_000, outcome: 'failed', planRevision: 1 }),
        ],
      }),
    });

    expect(factOf().textContent).toBe('Plan, 0 of 2 done');
    expect(cardTextOf()).toContain('Lead is handling it, ');
  });

  it('stays when every step is done', () => {
    show({
      view: planViewOf({
        count: 2,
        phase: 'finished',
        delegations: [
          aStep({ key: 'a', step: '1', at: 1_000, planRevision: 1 }),
          aStep({ key: 'b', step: '2', at: 2_000, planRevision: 1 }),
        ],
      }),
    });

    expect(factOf().textContent).toBe('Plan, 2 of 2 done');
  });

  it.each([
    { step: 'at work', state: 'running', before: 'Plan, 0 of 3 done' },
    { step: 'already done', state: 'settled', before: 'Plan, 1 of 3 done' },
  ] as const)('counts a step $step whose agent asks you as one that needs you', (row) => {
    const asking = aStep({ key: 'a', step: '1', at: 1_000, state: row.state, planRevision: 1 });
    show({ view: planViewOf({ count: 3, delegations: [asking] }) });
    expect(factOf().textContent).toBe(row.before);

    act(() => {
      useAppStore.setState({
        agentTurnState: {
          [asking.childAgentId]: {
            kind: 'blocked',
            runId: brandId<ProviderRunId>({ value: 'run-asking' }),
            blockedAt: brandId<IsoDateTime>({ value: '2026-10-13T12:04:00.000Z' }),
          },
        },
      });
    });

    expect(factOf().textContent).toBe('Plan, 0 of 3 done, 1 needs you');
  });

  it('says the same count as the head of the plan in the chat', () => {
    const view = planViewOf({
      count: 4,
      delegations: [
        aStep({ key: 'a', step: '1', at: 1_000, planRevision: 1 }),
        aStep({ key: 'b', step: '2', at: 2_000, outcome: 'blocked', planRevision: 1 }),
        aStep({ key: 'c', step: '3', at: 3_000, outcome: 'stopped', planRevision: 1 }),
      ],
    });
    const plan = traceSegmentsOf({ view }).find((segment) => segment.model.isPlan);
    if (plan === undefined) {
      throw new Error('no plan trace');
    }
    show({ view });

    const { counts } = traceHeadOf({ trace: plan.model, isPlanStarted: true, askingIds: [] });
    expect(counts).toBe('1 of 4 done, 1 needs you, 1 stopped');
    expect(factOf().textContent).toBe(`Plan, ${counts}`);
  });

  it('keeps the blocked step among the six of a long plan, and counts the rest', () => {
    show({
      view: planViewOf({
        count: 12,
        delegations: [
          ...Array.from({ length: 8 }, (_, index) =>
            aStep({
              key: `d${index}`,
              step: String(index + 1),
              at: (index + 1) * 1_000,
              planRevision: 1,
            }),
          ),
          aStep({ key: 'stuck', step: '9', at: 9_000, outcome: 'blocked', planRevision: 1 }),
        ],
      }),
    });

    fireEvent.pointerDown(factOf(), { pointerType: 'touch' });
    fireEvent.click(factOf());

    const card = screen.getByTestId('fact-card');
    const labels = [...card.querySelectorAll('dt')].map((label) => label.textContent);
    expect(labels).toHaveLength(6);
    expect(labels).toContain('Needs you');
    expect(card.textContent).toContain('6 more steps');
  });

  it('is reached with Tab and read with its steps', () => {
    show({
      view: planViewOf({
        count: 2,
        delegations: [aStep({ key: 'a', step: '1', at: 1_000, planRevision: 1 })],
      }),
    });

    expect(factOf().tabIndex).toBe(0);
    expect(cardTextOf()).toContain('Not started, Part 2.');
  });

  it('leaves a dropped step out of the count and keeps its reason in the card', () => {
    show({
      view: planViewOf({
        count: 2,
        delegations: [aStep({ key: 'a', step: '1', at: 1_000, planRevision: 1 })],
        dropped: '- 3 Fix the client: not needed after the api fix',
      }),
    });

    expect(factOf().textContent).toBe('Plan, 1 of 2 done');
    expect(cardTextOf()).toContain('Fix the client. Dropped: not needed after the api fix');
  });

  it('counts the usual steps of a workflow without the skipped and the added ones', () => {
    const view = aView({
      delegations: [
        aDelegation({
          key: 'build',
          role: 'implementer',
          state: 'settled',
          outcome: 'completed',
        }),
      ],
    });
    show({ view: { ...view, guide: GUIDE } });

    expect(factOf().textContent).toBe('Usual steps, 1 of 2 done');
    expect(cardTextOf()).toContain('Find what it touches. Skipped: findings carried over');
    expect(cardTextOf()).toContain('Add a rounding mode flag. Added: Both modes are needed.');
  });

  it('draws nothing for a run with no plan and no workflow', () => {
    const { container } = show({ view: { ...aView(), guide: null } });

    expect(container.textContent).toBe('');
  });
});

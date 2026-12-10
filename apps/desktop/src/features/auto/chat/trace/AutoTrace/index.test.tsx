// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { AutoDelegation } from '@goodboy/db';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { installFakeResizeObserver } from '../../../../../test/fakeResizeObserver';
import { aView, FIXTURE_SESSION } from '../../../testing/autoViewFixtures';
import { aLeadPlanRow, aStep } from '../../../testing/traceFixtures';
import { AutoTrace } from '.';
import { scrollToTrace } from '../scrollToTrace';
import { traceSegmentsOf } from '../traceSegmentsOf';

let useAppStore: StoryStore;

beforeAll(async () => {
  installFakeResizeObserver();
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

type RenderParams = {
  readonly delegations: ReadonlyArray<AutoDelegation>;
  readonly phase?: 'waiting' | 'done';
  readonly onOpenChild?: () => void;
  readonly planSteps?: ReadonlyArray<Readonly<{ id: string; title: string }>>;
};

const renderTrace = ({
  delegations,
  phase = 'waiting',
  onOpenChild = vi.fn(),
  planSteps,
}: RenderParams) => {
  const view = aView({
    phase,
    delegations,
    artifacts: planSteps === undefined ? [] : [aLeadPlanRow({ revision: 1, steps: planSteps })],
  });
  useAppStore.setState({ autoTreeViews: { [FIXTURE_SESSION]: [view] } });
  const segment = traceSegmentsOf({ view })[0];
  if (segment === undefined) {
    throw new Error('no trace');
  }
  return render(
    <AutoTrace
      sessionId={FIXTURE_SESSION}
      view={view}
      trace={segment.model}
      segmentKey={segment.key}
      onOpenChild={onOpenChild}
      onOpenArtifact={vi.fn()}
    />,
  );
};

const FIFTEEN: ReadonlyArray<AutoDelegation> = [
  ...Array.from({ length: 6 }, (_, i) =>
    aStep({ key: `d${i}`, step: String(i + 1), at: (i + 1) * 1_000, notes: [`handed ${i + 1}`] }),
  ),
  aStep({ key: 'r1', step: '7a', at: 7_000, state: 'running' }),
  aStep({ key: 'r2', step: '7b', at: 7_001, state: 'running' }),
  aStep({ key: 'w8', step: '8', at: 8_000, state: 'accepted' }),
  aStep({ key: 'w9', step: '9', at: 9_000, state: 'accepted' }),
];

type NodesParams = {
  readonly container: HTMLElement;
};

const nodesOf = ({ container }: NodesParams): number =>
  container.querySelectorAll('[data-agents-row]').length;

const stateOf = ({ container, key }: { readonly container: HTMLElement; readonly key: string }) =>
  container
    .querySelector(`[data-trace-row="delegation-${key}"]`)
    ?.querySelector('[data-trace-node]')
    ?.getAttribute('data-trace-node');

describe('AutoTrace', () => {
  it('draws one node per agent, each with the state of its agent, and the header counts', () => {
    const { container } = renderTrace({
      delegations: [
        aStep({ key: 'a', step: '1', at: 1_000, notes: ['the cause and its line'] }),
        aStep({ key: 'b', step: '2', at: 2_000, state: 'running' }),
        aStep({ key: 'c', step: '3', at: 3_000, state: 'accepted' }),
      ],
    });

    const block = screen.getByRole('region', { name: 'Chain' });
    within(block).getByText('3 agents');
    within(block).getByText('1 of 3 done');
    expect(stateOf({ container, key: 'a' })).toBe('done');
    expect(stateOf({ container, key: 'b' })).toBe('running');
    expect(stateOf({ container, key: 'c' })).toBe('queued');
  });

  it('shows what the first handed over under the agent that received it', () => {
    const { container } = renderTrace({
      delegations: [
        aStep({ key: 'a', step: '1', at: 1_000, notes: ['the cause'] }),
        aStep({ key: 'b', step: '2', at: 2_000, state: 'running' }),
      ],
    });

    const receiving = container.querySelector('[data-trace-row="delegation-b"]');
    expect(receiving?.querySelector('[data-trace-incoming]')?.textContent).toBe(
      'from step 1:the cause',
    );
    expect(
      container
        .querySelector('[data-trace-row="delegation-a"]')
        ?.querySelector('[data-trace-incoming]'),
    ).toBeNull();
  });

  it('says who a waiting agent waits for from the stored step order, and only Waiting when none is stored', () => {
    const { container } = renderTrace({
      delegations: [
        aStep({ key: 'a', step: '1', at: 1_000, state: 'running' }),
        aStep({ key: 'b', step: '2', at: 2_000, state: 'accepted' }),
      ],
    });

    const waiting = container.querySelector('[data-trace-row="delegation-b"]');
    expect(waiting?.querySelector('[data-agents-state]')?.textContent).toMatch(/^Waits for \w+/);
    expect(
      container
        .querySelector('[data-trace-row="delegation-a"]')
        ?.querySelector('[data-agents-state]')?.textContent,
    ).not.toMatch(/^Waits for/);
  });

  it('shows two agents of the same step both running and never invents an order between them', () => {
    const { container } = renderTrace({
      delegations: [
        aStep({ key: 'a', step: '1', at: 1_000, state: 'running' }),
        aStep({ key: 'b', step: '1', at: 1_001, state: 'running' }),
      ],
    });

    expect(stateOf({ container, key: 'a' })).toBe('running');
    expect(stateOf({ container, key: 'b' })).toBe('running');
  });

  it('counts a failed agent in the header and names it in words, not by colour alone', () => {
    const { container } = renderTrace({
      delegations: [
        aStep({ key: 'a', step: '1', at: 1_000 }),
        aStep({
          key: 'bad',
          step: '2',
          at: 2_000,
          verdict: 'not_ok',
          needs: 'a fix in pricing.ts',
        }),
      ],
    });

    screen.getByText('1 of 2 done, 1 failed');
    expect(stateOf({ container, key: 'bad' })).toBe('failed');
    expect(
      container.querySelector('[data-trace-row="delegation-bad"] [data-agents-state]')?.textContent,
    ).toContain('Not ok');
  });

  it('shows a planned step with no agent yet as a dashed node with its wait text', () => {
    const { container } = renderTrace({
      planSteps: [
        { id: '1', title: 'First part' },
        { id: '2', title: 'Second part' },
      ],
      delegations: [aStep({ key: 'a', step: '1', at: 1_000, state: 'running', planRevision: 1 })],
    });

    const planned = container.querySelector('[data-trace-planned="2"]');
    expect(planned?.querySelector('[data-trace-node]')?.getAttribute('data-trace-node')).toBe(
      'queued',
    );
    expect(planned?.textContent).toContain('Second part');
    expect(planned?.textContent).toMatch(/Wait/);
  });

  it('folds done steps past five agents and opens them with Show', () => {
    const { container } = renderTrace({ delegations: FIFTEEN });

    expect(nodesOf({ container })).toBe(3);
    const [show] = screen.getAllByRole('button', { name: 'Show' });
    if (show === undefined) {
      throw new Error('a Show button was expected');
    }
    fireEvent.click(show);
    expect(nodesOf({ container })).toBe(9);
    fireEvent.click(screen.getByRole('button', { name: 'Fold' }));
    expect(nodesOf({ container })).toBe(3);
  });

  it('opens the agent from its node by keyboard-reachable button', () => {
    const onOpenChild = vi.fn();
    const { container } = renderTrace({
      onOpenChild,
      delegations: [
        aStep({ key: 'a', step: '1', at: 1_000 }),
        aStep({ key: 'run', step: '2', at: 2_000, state: 'running' }),
      ],
    });

    const node = container.querySelector<HTMLElement>('[data-agents-row="delegation-a"]');
    if (node === null) {
      throw new Error('the node was expected');
    }
    fireEvent.click(within(node).getByRole('button', { name: /^Open / }));
    expect(onOpenChild).toHaveBeenCalledWith('agent-a');
  });

  it('folds a finished run into one row and opens it with Show steps', () => {
    const { container } = renderTrace({
      phase: 'done',
      delegations: Array.from({ length: 7 }, (_, i) =>
        aStep({ key: `d${i}`, step: String(i + 1), at: (i + 1) * 1_000 }),
      ),
    });

    screen.getByText('7 of 7 done');
    expect(nodesOf({ container })).toBe(0);
    fireEvent.click(screen.getByRole('button', { name: 'Show steps' }));
    expect(nodesOf({ container })).toBe(7);
  });

  it('scrolls to the block of its tree from the dock', () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    const { container } = renderTrace({
      delegations: [
        aStep({ key: 'a', step: '1' }),
        aStep({ key: 'b', step: '2', state: 'running' }),
      ],
    });
    const segmentKey =
      container.querySelector('[data-auto-trace]')?.getAttribute('data-auto-trace') ?? '';

    scrollToTrace({ segmentKey });

    expect(scrollIntoView).toHaveBeenCalledOnce();
  });

  it('says waiting for approval, not 0 agents, for a plan with no agent', () => {
    renderTrace({
      delegations: [],
      planSteps: Array.from({ length: 8 }, (_, n) => ({
        id: String(n + 1),
        title: `work ${n + 1}`,
      })),
    });

    screen.getByText(/8 steps · waiting for approval/);
    expect(screen.queryByText(/0 agents/)).toBeNull();
    expect(screen.getAllByText(/work \d/).length).toBe(8);
  });

  it('shortens a file path in the task to its file name', () => {
    const { container } = renderTrace({
      delegations: [
        aStep({
          key: 'a',
          step: '1',
          at: 1_000,
          said: 'Rounded totals in packages/ledger-core/src/round.ts once',
        }),
        aStep({ key: 'b', step: '2', at: 2_000, state: 'running' }),
      ],
    });

    const row = container.querySelector('[data-agents-row="delegation-a"]');
    expect(row?.textContent).toContain('Rounded totals in round.ts once');
    expect(row?.textContent).not.toContain('packages/ledger-core');
  });
});

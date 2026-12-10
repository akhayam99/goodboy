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

describe('AutoTrace', () => {
  it('draws three agents open, and shows what the first handed over on the node that received it', () => {
    renderTrace({
      delegations: [
        aStep({ key: 'a', step: '1', at: 1_000, notes: ['the cause and its line'] }),
        aStep({ key: 'b', step: '2', at: 2_000, state: 'running' }),
        aStep({ key: 'c', step: '3', at: 3_000, state: 'accepted' }),
      ],
    });

    const block = screen.getByRole('group', { name: 'Chain' });
    within(block).getByText('from step 1:');
    within(block).getByText('the cause and its line');
    expect(within(block).queryByText(/^to 2/)).toBeNull();
    within(block).getByText('3 agents · 1 done · 1 running · 1 waiting');
  });

  it('shows a planned step with no agent yet as a waiting line, and the step number on the row of a running agent', () => {
    const { container } = renderTrace({
      planSteps: [
        { id: '1', title: 'First part' },
        { id: '2', title: 'Second part' },
        { id: '3', title: 'Third part' },
      ],
      delegations: [
        { ...aStep({ key: 'a', step: '1', at: 1_000, state: 'running', planRevision: 1 }) },
      ],
    });

    screen.getByText('Plan v1');
    expect(container.querySelector('[data-trace-planned="2"]')).not.toBeNull();
    expect(container.querySelector('[data-trace-planned="3"]')).not.toBeNull();
    expect(container.querySelectorAll('[data-agents-step]')).toHaveLength(1);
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

  it('keeps a not ok open and opens the agent from its node', () => {
    const onOpenChild = vi.fn();
    const { container } = renderTrace({
      onOpenChild,
      delegations: [
        ...Array.from({ length: 5 }, (_, i) =>
          aStep({ key: `d${i}`, step: String(i + 1), at: (i + 1) * 1_000 }),
        ),
        aStep({
          key: 'bad',
          step: '6',
          at: 6_000,
          verdict: 'not_ok',
          needs: 'a fix in pricing.ts',
        }),
        aStep({ key: 'run', step: '7', at: 7_000, state: 'running' }),
      ],
    });

    const node = container.querySelector<HTMLElement>('[data-agents-row="delegation-bad"]');
    if (node === null) {
      throw new Error('the not ok node was expected');
    }
    within(node).getByText('6');
    const open = within(node).getByRole('button', { name: /^Open / });
    expect(open.getAttribute('aria-label')).toContain('not ok');
    expect(within(node).queryByRole('button', { name: 'Transcript' })).toBeNull();
    fireEvent.click(open);
    expect(onOpenChild).toHaveBeenCalledWith('agent-bad');
  });

  it('folds a finished run into its head and one row, with Done', () => {
    const { container } = renderTrace({
      phase: 'done',
      delegations: Array.from({ length: 7 }, (_, i) =>
        aStep({ key: `d${i}`, step: String(i + 1), at: (i + 1) * 1_000 }),
      ),
    });

    screen.getByText('Done');
    expect(nodesOf({ container })).toBe(0);
    fireEvent.click(screen.getByRole('button', { name: 'Show steps' }));
    expect(nodesOf({ container })).toBe(7);
  });

  it('does not say Done between steps while the run still works', () => {
    renderTrace({
      delegations: Array.from({ length: 7 }, (_, i) =>
        aStep({ key: `d${i}`, step: String(i + 1), at: (i + 1) * 1_000 }),
      ),
    });

    expect(screen.queryByText('Done')).toBeNull();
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

  it('counts the waiting steps of a plan in its agents', () => {
    renderTrace({
      delegations: [
        aStep({ key: 'a', step: '1', planRevision: 1 }),
        aStep({ key: 'b', step: '2', planRevision: 1, state: 'running' }),
      ],
      planSteps: Array.from({ length: 5 }, (_, n) => ({
        id: String(n + 1),
        title: `work ${n + 1}`,
      })),
    });

    screen.getByText(/5 agents/);
  });

  it('puts every row of the block on the same column tracks', () => {
    const { container } = renderTrace({
      planSteps: [
        { id: '1', title: 'First part' },
        { id: '2', title: 'Second part' },
        { id: '3', title: 'Third part' },
      ],
      delegations: [
        aStep({ key: 'a', step: '1', at: 1_000, planRevision: 1 }),
        aStep({ key: 'b', step: '2', at: 2_000, state: 'running', planRevision: 1 }),
      ],
    });

    const sequences = Array.from(container.querySelectorAll('[data-fit-row]')).map((row) =>
      Array.from(row.querySelectorAll('[data-trace-cell]'))
        .map((cell) => cell.getAttribute('data-trace-cell'))
        .join(','),
    );
    const templates = new Set(
      Array.from(container.querySelectorAll<HTMLElement>('[data-fit-row]')).map(
        (row) => row.style.gridTemplateColumns,
      ),
    );
    expect(sequences).toHaveLength(3);
    expect(new Set(sequences).size).toBe(1);
    expect(templates.size).toBe(1);
  });

  it('hangs the handoff under the receiving node, indented to the line column', () => {
    const { container } = renderTrace({
      delegations: [
        aStep({ key: 'a', step: '1', at: 1_000, notes: ['the cause'] }),
        aStep({ key: 'b', step: '2', at: 2_000, state: 'running' }),
      ],
    });

    const receiving = container.querySelector('[data-agents-row="delegation-b"]');
    const hang = receiving?.parentElement?.querySelector('[data-trace-hang]');
    expect(hang?.textContent).toBe('from step 1:the cause');
    expect(hang?.querySelector<HTMLElement>('div')?.style.gridColumn).toBe('4 / -1');
    expect(container.querySelector('[data-agents-row="delegation-a"]')?.parentElement).not.toBe(
      hang?.parentElement,
    );
  });

  it('shortens a file path in the line to its file name and keeps the full text in the tooltip', () => {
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

  it('draws a planned step with a hollow dot on the same grid', () => {
    const { container } = renderTrace({
      planSteps: [
        { id: '1', title: 'First part' },
        { id: '2', title: 'Second part' },
      ],
      delegations: [aStep({ key: 'a', step: '1', at: 1_000, state: 'running', planRevision: 1 })],
    });

    const planned = container.querySelector('[data-trace-planned="2"]');
    expect(
      planned?.querySelector('[data-trace-cell="mark"] [aria-label="Waiting"]'),
    ).not.toBeNull();
    expect(planned?.querySelector('[data-trace-cell="line"]')?.textContent).toBe('Second part');
  });
});

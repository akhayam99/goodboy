// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useAppStore } from '../../../../store';
import { aView, FIXTURE_SESSION } from '../../testing/autoViewFixtures';
import { aStep } from '../../testing/traceFixtures';
import { AutoTrace } from './AutoTrace';
import { scrollToTrace } from './scrollToTrace';
import { traceModelOf } from './traceModelOf';
import type { AutoDelegation } from '@goodboy/db';

afterEach(cleanup);

type RenderParams = {
  readonly delegations: ReadonlyArray<AutoDelegation>;
  readonly onOpenChild?: () => void;
};

const renderTrace = ({ delegations, onOpenChild = vi.fn() }: RenderParams) => {
  const view = aView({ phase: 'waiting', delegations });
  useAppStore.setState({ autoTreeViews: { [FIXTURE_SESSION]: [view] } });
  const trace = traceModelOf({ view });
  if (trace === null) {
    throw new Error('no trace');
  }
  return render(
    <AutoTrace
      sessionId={FIXTURE_SESSION}
      view={view}
      trace={trace}
      onOpenChild={onOpenChild}
      onOpenArtifact={vi.fn()}
    />,
  );
};

const FIFTEEN: ReadonlyArray<AutoDelegation> = [
  ...Array.from({ length: 6 }, (_, index) =>
    aStep({
      key: `d${index}`,
      step: String(index + 1),
      at: (index + 1) * 1_000,
      notes: [`handed ${index + 1}`],
    }),
  ),
  aStep({ key: 'r1', step: '7a', at: 7_000, state: 'running' }),
  aStep({ key: 'r2', step: '7b', at: 7_001, state: 'running' }),
  aStep({ key: 'w8', step: '8', at: 8_000, state: 'accepted' }),
  aStep({ key: 'w9', step: '9', at: 9_000, state: 'accepted' }),
];

describe('AutoTrace', () => {
  it('draws three agents open with the handoff line between them', () => {
    renderTrace({
      delegations: [
        aStep({ key: 'a', step: '1', at: 1_000, notes: ['the cause and its line'] }),
        aStep({ key: 'b', step: '2', at: 2_000, state: 'running' }),
        aStep({ key: 'c', step: '3', at: 3_000, state: 'accepted' }),
      ],
    });

    const block = screen.getByRole('group', { name: 'Chain' });
    expect(within(block).getAllByRole('listitem').length).toBe(4);
    within(block).getByText('to 2');
    within(block).getByText('the cause and its line');
    within(block).getByText('3 agents · 1 done · 1 running · 1 waiting');
  });

  it('folds done steps past five agents and opens them with Show', () => {
    const { container } = renderTrace({ delegations: FIFTEEN });

    expect(container.querySelectorAll('[data-trace-node]').length).toBe(3);
    fireEvent.click(screen.getAllByRole('button', { name: 'Show' })[0] as HTMLElement);
    expect(container.querySelectorAll('[data-trace-node]').length).toBe(9);
    fireEvent.click(screen.getByRole('button', { name: 'Fold' }));
    expect(container.querySelectorAll('[data-trace-node]').length).toBe(3);
  });

  it('keeps a not ok open and opens the agent transcript from its node', () => {
    const onOpenChild = vi.fn();
    const { container } = renderTrace({
      onOpenChild,
      delegations: [
        ...Array.from({ length: 5 }, (_, index) =>
          aStep({ key: `d${index}`, step: String(index + 1), at: (index + 1) * 1_000 }),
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

    const node = container.querySelector('[data-state="notOk"]') as HTMLElement;
    within(node).getByText('not ok');
    within(node).getByText('needs a fix in pricing.ts');
    fireEvent.click(within(node).getByRole('button', { name: 'Transcript' }));
    expect(onOpenChild).toHaveBeenCalledWith('agent-bad');
  });

  it('folds a finished run into its head and one row', () => {
    const { container } = renderTrace({
      delegations: Array.from({ length: 7 }, (_, index) =>
        aStep({ key: `d${index}`, step: String(index + 1), at: (index + 1) * 1_000 }),
      ),
    });

    screen.getByText('Done');
    expect(container.querySelectorAll('[data-trace-node]').length).toBe(0);
    fireEvent.click(screen.getByRole('button', { name: 'Show steps' }));
    expect(container.querySelectorAll('[data-trace-node]').length).toBe(7);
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
    const treeId =
      container.querySelector('[data-auto-trace]')?.getAttribute('data-auto-trace') ?? '';

    scrollToTrace({ treeId });

    expect(scrollIntoView).toHaveBeenCalledOnce();
  });
});

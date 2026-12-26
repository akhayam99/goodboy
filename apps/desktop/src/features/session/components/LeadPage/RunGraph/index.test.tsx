// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../../store/storyHarness')).dbModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).dbLibModuleMock(),
);

import { useState } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  brandId,
  type Agent,
  type IsoDateTime,
  type OpenQuestion,
  type OpenQuestionId,
} from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { currentStack } from '../../../../../store/slices/navigation/currentStack';
import type { AutoTreeView } from '../../../../../store/slices/auto-view/state';
import { FIXTURE_SESSION } from '../../../../auto/testing/autoViewFixtures';
import { descendantAgentsOf } from '../../../descendantAgentsOf';
import {
  AT,
  gAgent,
  gDelegation,
  gRefusal,
  gResult,
  gRootAgent,
  gView,
  graphOf,
} from '../../../../auto/testing/runGraphFixtures';
import { useRunGraph } from '../../../../auto/chat/hooks/useRunGraph';
import { RunGraph } from '.';
import { laneParentKeyOf } from './laneParentKeyOf';

const session = aSession({ id: FIXTURE_SESSION });
const root = gRootAgent();

let useAppStore: StoryStore;

const AGENTS: ReadonlyArray<Agent> = [
  root,
  gAgent({ key: 'a', kind: 'scout' }),
  gAgent({ key: 'b', kind: 'planner' }),
  gAgent({ key: 'c', kind: 'reviewer' }),
  gAgent({ key: 'd', kind: 'tester', status: 'failed' }),
  gAgent({ key: 'e', kind: 'implementer', status: 'running' }),
];

const VIEW: AutoTreeView = gView({
  delegations: [
    gDelegation({ key: 'a', role: 'scout', at: AT + 1, runId: 'run-1' }),
    gDelegation({ key: 'b', role: 'planner', at: AT + 2, runId: 'run-1' }),
    gDelegation({ key: 'c', role: 'reviewer', at: AT + 3, runId: 'run-2' }),
    gDelegation({ key: 'd', role: 'tester', at: AT + 4, runId: 'run-2', outcome: 'failed' }),
    gDelegation({ key: 'e', role: 'implementer', at: AT + 5, runId: 'run-3', state: 'running' }),
  ],
  results: [
    gResult({ runId: 'run-2', key: 'b', role: 'planner' }),
    gResult({ runId: 'run-3', key: 'c', role: 'reviewer' }),
  ],
  refusals: [
    gRefusal({ id: 'refusal-1', at: AT + 6, runId: 'run-3', code: 'same_brief_relaunch' }),
  ],
});

const questionOf = ({ status }: { readonly status: OpenQuestion['status'] }): OpenQuestion => ({
  id: brandId<OpenQuestionId>({ value: 'question-1' }),
  sessionId: FIXTURE_SESSION,
  createdByAgentId: AGENTS[5]?.id ?? root.id,
  text: 'How many retries before a Harborline delivery counts as stuck?',
  suggestedAnswers: [],
  isBlocking: true,
  userAnswer: null,
  status,
  createdAt: brandId<IsoDateTime>({ value: '2026-10-13T12:04:00.000Z' }),
});

type HarnessProps = {
  readonly view?: AutoTreeView;
  readonly initialOpenKey?: string | null;
};

const Harness = ({ view = VIEW, initialOpenKey = null }: HarnessProps) => {
  const [openKey, setOpenKey] = useState<string | null>(initialOpenKey);
  const model = useRunGraph({ sessionId: session.id, rootAgentId: root.id, view });
  if (model === null) {
    return null;
  }
  return (
    <RunGraph
      session={session}
      agent={root}
      view={view}
      model={model}
      openKey={openKey}
      onOpenKeyChange={({ key }) => setOpenKey(key)}
    />
  );
};

const helperTree = () => {
  const view = gView({
    delegations: [
      gDelegation({ key: 'b', role: 'planner', at: AT + 1, runId: 'run-1' }),
      gDelegation({ key: 'c', role: 'reviewer', at: AT + 2, runId: 'run-2' }),
      gDelegation({ key: 'a', role: 'scout', at: AT + 3, runId: 'run-3' }),
    ],
    results: [
      gResult({ runId: 'run-2', key: 'b', role: 'planner' }),
      gResult({ runId: 'run-3', key: 'c', role: 'reviewer' }),
    ],
  });
  return {
    graph: graphOf({
      view,
      agents: descendantAgentsOf({ agents: AGENTS.slice(0, 4), rootId: root.id }),
    }),
  };
};

type SeedParams = {
  readonly status?: OpenQuestion['status'];
  readonly agents?: ReadonlyArray<Agent>;
};

const seed = ({ status = 'open', agents = AGENTS }: SeedParams = {}) =>
  useAppStore.setState({
    currentSessionId: FIXTURE_SESSION,
    sessions: [session],
    sessionPhaseRuns: { [FIXTURE_SESSION]: agents },
    sessionOpenQuestions: { [FIXTURE_SESSION]: [questionOf({ status })] },
  });

const rowButtons = () => screen.getAllByRole('button', { name: /^\d+(\.\d+)? .+, [A-Z]/ });

type RowAtParams = {
  readonly index: number;
};

const rowAt = ({ index }: RowAtParams): HTMLElement => {
  const buttons = rowButtons();
  const found = buttons.at(index);
  if (found === undefined) {
    throw new Error(`no row button at ${index}`);
  }
  return found;
};

const refusedRow = (): HTMLElement => {
  const found = rowButtons().find(
    (button) => button.getAttribute('aria-label')?.endsWith(', Refused') === true,
  );
  if (found === undefined) {
    throw new Error('no refused row');
  }
  return found;
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

describe('RunGraph', () => {
  it('draws every agent as a numbered row with one state word, newest first', () => {
    seed();
    render(<Harness />);

    const names = rowButtons().map((button) => button.getAttribute('aria-label'));
    expect(names).toHaveLength(6);
    expect(names.map((name) => name?.split(' ')[0])).toEqual([
      '2.4',
      '2.3',
      '2.2',
      '2.1',
      '2',
      '1',
    ]);
    expect(names.some((name) => name?.endsWith(', Failed') === true)).toBe(true);
    expect(names.some((name) => name?.endsWith(', Refused') === true)).toBe(true);
  });

  it('counts the agents in the head from the same graph as the rows', () => {
    seed();
    render(<Harness />);

    const graph = graphOf({
      view: VIEW,
      agents: descendantAgentsOf({ agents: AGENTS, rootId: root.id }),
    });
    const meta = document.querySelector('[data-run-graph-meta]');
    expect(meta?.textContent).toContain(`${graph.counts.agents} agents`);
    expect(rowButtons()).toHaveLength(graph.counts.agents + graph.counts.refused);
  });

  it('opens one story under its row and closes it on a second click and on Escape', () => {
    seed();
    render(<Harness />);
    const first = rowAt({ index: 0 });
    const second = rowAt({ index: 1 });

    fireEvent.click(first);
    expect(first.getAttribute('aria-expanded')).toBe('true');
    expect(document.querySelectorAll('[data-agent-story]')).toHaveLength(1);

    fireEvent.click(second);
    expect(first.getAttribute('aria-expanded')).toBe('false');
    expect(second.getAttribute('aria-expanded')).toBe('true');
    expect(document.querySelectorAll('[data-agent-story]')).toHaveLength(1);

    fireEvent.keyDown(second, { key: 'Escape' });
    expect(document.querySelectorAll('[data-agent-story]')).toHaveLength(0);
  });

  it('moves with Up, Down, Home and End and opens with Enter', () => {
    seed();
    render(<Harness />);
    const first = rowAt({ index: 0 });
    const second = rowAt({ index: 1 });
    const last = rowAt({ index: -1 });

    act(() => first.focus());
    fireEvent.keyDown(first, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(second);
    fireEvent.keyDown(second, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(first);
    fireEvent.keyDown(first, { key: 'End' });
    expect(document.activeElement).toBe(last);
    fireEvent.keyDown(last, { key: 'Home' });
    expect(document.activeElement).toBe(first);
    fireEvent.click(first);
    expect(first.getAttribute('aria-controls')).not.toBeNull();
    expect(document.querySelectorAll('[data-agent-story]')).toHaveLength(1);
  });

  it('says why a refused agent was not started, in plain words, with no code', () => {
    seed();
    render(<Harness />);

    fireEvent.click(refusedRow());

    expect(refusedRow().textContent).toContain('Refused: ');
    expect(document.body.textContent).not.toContain('same_brief_relaunch');
    expect(document.querySelector('[data-agent-story]')?.textContent).toContain('Asked by');
  });

  it('shows Answer on the row that waits on you and drops it once the question is answered', () => {
    seed();
    render(<Harness />);

    const answer = screen.getByRole('button', { name: 'Answer' });
    fireEvent.click(answer);
    const stack = currentStack(useAppStore.getState());
    expect(stack.entries.length).toBeGreaterThan(0);

    act(() => seed({ status: 'answered' }));
    expect(screen.queryByRole('button', { name: 'Answer' })).toBeNull();
  });

  it('draws only the tree it is given when the page moves to another tree', () => {
    seed();
    const { rerender } = render(<Harness />);
    expect(rowButtons()).toHaveLength(6);

    const other = gView({
      delegations: [
        gDelegation({ key: 'a', role: 'scout', at: AT + 1, runId: 'run-9', state: 'running' }),
      ],
    });
    act(() => seed({ agents: [root, gAgent({ key: 'a', kind: 'scout', status: 'running' })] }));
    rerender(<Harness view={other} />);

    expect(rowButtons()).toHaveLength(1);
  });

  it('says the role, the number and what came out, with the colour of the state', () => {
    seed();
    render(<Harness />);

    const refused = refusedRow();
    expect(refused.querySelector('[data-run-news] .text-danger')?.textContent).toBe('Refused: ');
    expect(refused.querySelector('[data-agent-node]')?.getAttribute('data-agent-node')).toBe(
      'failed',
    );
    for (const row of rowButtons()) {
      const number = row.getAttribute('aria-label')?.split(' ')[0] ?? '';
      expect(row.textContent).toMatch(new RegExp(`^[A-Z][a-z]+ ${number.replace('.', '\\.')}`));
      expect(row.querySelector('[data-agent-node] svg')).not.toBeNull();
    }
  });

  it('hangs a helper of a helper on the same line, so no mark floats', () => {
    const { graph } = helperTree();
    const parents = graph.rows.map((row) => laneParentKeyOf({ row, graph }));
    const top = graph.rows[0]?.key;
    expect(parents).toEqual([null, top, top]);
  });

  type FinishedParams = {
    readonly count: number;
  };

  const seedFinished = ({ count }: FinishedParams): AutoTreeView => {
    const keys = Array.from({ length: count }, (_, index) => `f${index}`);
    seed({
      agents: [
        root,
        ...keys.map((key) => gAgent({ key, kind: 'scout' })),
        gAgent({ key: 'e', kind: 'implementer', status: 'running' }),
      ],
    });
    return gView({
      delegations: [
        ...keys.map((key, index) =>
          gDelegation({ key, role: 'scout', at: AT + 1 + index, runId: 'run-1' }),
        ),
        gDelegation({
          key: 'e',
          role: 'implementer',
          at: AT + 9_000,
          runId: 'run-3',
          state: 'running',
        }),
      ],
      messageTimes: [AT + 5_000],
    });
  };

  it('shows a small finished request agent by agent', () => {
    render(<Harness view={seedFinished({ count: 2 })} />);

    expect(rowButtons()).toHaveLength(3);
    expect(document.body.textContent).not.toContain('Closed');
  });

  it('folds a big finished request, says who was in it and opens it on a click', () => {
    render(<Harness view={seedFinished({ count: 5 })} />);

    const fold = screen.getByRole('button', { name: /^5 agents, \S+ to \S+, 5 done$/ });
    expect(fold.textContent).toContain('5 Scouts');
    expect(rowButtons()).toHaveLength(1);

    fireEvent.click(fold);

    expect(rowButtons()).toHaveLength(6);
    expect(screen.getAllByText(/^You · /).length).toBeGreaterThan(0);
  });
});

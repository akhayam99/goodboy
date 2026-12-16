// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../store/storyHarness')).dbModuleMock());
vi.mock('../../shared/lib/db', async () =>
  (await import('../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { brandId, type AgentId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../store/storyHarness';
import { currentStack } from '../../store/slices/navigation/currentStack';
import { runViewFocusOf } from '../../store/slices/navigation/runViewFocusOf';
import { AutoDelegationLines } from '../auto/chat/AutoDelegationLines';
import { agentEventsOf } from '../auto/graph/agentEventsOf';
import { FIXTURE_SESSION } from '../auto/testing/autoViewFixtures';
import {
  AT,
  gAgent,
  gDelegation,
  gResult,
  gRootAgent,
  gView,
  graphOf,
} from '../auto/testing/runGraphFixtures';
import { AgentAddressLine } from './components/AgentDetailPane/AgentAddressLine';
import { graphEventsOf } from './timeline/spine/graphEventsOf';

const session = aSession({ id: FIXTURE_SESSION });
const root = gRootAgent();
const REVIEWER = brandId<AgentId>({ value: 'agent-b' });

const VIEW = gView({
  delegations: [
    gDelegation({ key: 'a', role: 'implementer', at: AT + 1, runId: 'run-1' }),
    gDelegation({
      key: 'b',
      role: 'reviewer',
      at: AT + 2,
      runId: 'run-2',
      result: {
        outcome: 'completed',
        declared: {
          envelope: { verdict: 'not_ok', said: 'Missing a retry guard.', needs: '', notes: [] },
        },
      },
    }),
  ],
  results: [gResult({ runId: 'run-2', key: 'a' })],
});

const AGENTS = [
  root,
  gAgent({ key: 'a', kind: 'implementer' }),
  gAgent({ key: 'b', kind: 'reviewer' }),
];

const GRAPH = graphOf({ view: VIEW, agents: AGENTS.slice(1) });

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({
    currentSessionId: FIXTURE_SESSION,
    sessions: [session],
    sessionPhaseRuns: { [FIXTURE_SESSION]: AGENTS },
    autoTreeViews: { [FIXTURE_SESSION]: [VIEW] },
  });
});

afterEach(cleanup);

const reviewer = AGENTS[2] ?? root;

describe('one address for one agent in every reader', () => {
  it('reads Reviewer 1.1 on the chat card, in Activity and in the agent page head', () => {
    const { container } = render(
      <AutoDelegationLines
        sessionId={FIXTURE_SESSION}
        view={VIEW}
        delegations={VIEW.delegations}
        agents={AGENTS}
        onOpenChild={vi.fn()}
        onOpenArtifact={vi.fn()}
      />,
    );
    const card = container.textContent ?? '';

    const graph = graphOf({ view: VIEW, agents: AGENTS.slice(1) });
    const activity = graphEventsOf({
      runId: 'run-2',
      graph,
      events: agentEventsOf({ view: VIEW, graph }),
      mountIdByAgentId: new Map(),
    })
      .flatMap((event) => event.parts)
      .flatMap((part) => (part.kind === 'agent' ? [part.label] : []));

    cleanup();
    render(<AgentAddressLine session={session} agent={reviewer} view={VIEW} graph={GRAPH} />);
    const head = document.querySelector('[data-agent-address]')?.textContent ?? '';

    expect(card).toContain('Reviewer 1.1');
    expect(activity).toContain('Reviewer 1.1');
    expect(head).toContain('Reviewer 1.1');
  });

  it('says who started the agent and links to the graph row and the Lead turn', () => {
    render(<AgentAddressLine session={session} agent={reviewer} view={VIEW} graph={GRAPH} />);

    screen.getByText('Started by after Implementer 1 reported');

    fireEvent.click(screen.getByRole('button', { name: 'Show in graph' }));
    expect(runViewFocusOf({ state: useAppStore.getState(), agentId: root.id })).toMatchObject({
      storyAgentId: REVIEWER,
    });

    fireEvent.click(screen.getByRole('button', { name: 'Open in chat' }));
    const stack = currentStack(useAppStore.getState());
    expect(stack.entries[stack.index]?.place).toMatchObject({ at: 'session' });
  });

  it('draws no address and no link for an agent the graph no longer holds', () => {
    const gone = gAgent({ key: 'gone', kind: 'reviewer' });

    render(<AgentAddressLine session={session} agent={gone} view={VIEW} graph={GRAPH} />);

    expect(document.querySelector('[data-agent-address]')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Show in graph' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Open in chat' })).toBeNull();
  });
});

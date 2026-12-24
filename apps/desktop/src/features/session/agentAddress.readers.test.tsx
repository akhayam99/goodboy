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
import { AgentHeaderActions } from './components/AgentHeaderActions';
import { AgentTitle } from './components/AgentDetailPane/AgentTitle';
import { agentHeaderOmitOf } from './components/AgentDetailPane/agentHeaderOmitOf';
import { leadLinksOf } from './components/AgentDetailPane/leadLinksOf';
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

const linksOf = ({ agentId }: { readonly agentId: AgentId }) =>
  leadLinksOf({ sessionId: FIXTURE_SESSION, leadAgentId: root.id, agentId, graph: GRAPH });

const openMenu = () => {
  render(
    <AgentHeaderActions
      agent={reviewer}
      sessionId={FIXTURE_SESSION}
      hasStateButton={false}
      omit={agentHeaderOmitOf()}
      links={linksOf({ agentId: REVIEWER })}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'More agent actions' }));
};

describe('one address for one agent in every reader', () => {
  it('reads Reviewer 1.1 on the chat card, in Activity and in the agent page title', () => {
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

    const activity = graphEventsOf({
      runId: 'run-2',
      graph: GRAPH,
      events: agentEventsOf({ view: VIEW, graph: GRAPH }),
      mountIdByAgentId: new Map(),
    })
      .flatMap((event) => event.parts)
      .flatMap((part) => (part.kind === 'agent' ? [part.label] : []));

    cleanup();
    const title = render(<AgentTitle agent={reviewer} sessionId={FIXTURE_SESSION} />);

    expect(card).toContain('Reviewer 1.1');
    expect(activity).toContain('Reviewer 1.1');
    expect(title.container.textContent).toMatch(/^Reviewer 1\.1 · /);
  });

  it('opens the graph row and the Lead turn from the menu, above Rename and Delete', () => {
    openMenu();

    expect(
      screen.getAllByRole('menuitem').map((item) => item.getAttribute('data-menu-label')),
    ).toEqual(['Show in graph', 'Show in Lead chat', 'Rename', 'Delete agent']);

    fireEvent.click(screen.getByRole('menuitem', { name: 'Show in graph' }));
    expect(runViewFocusOf({ state: useAppStore.getState(), agentId: root.id })).toMatchObject({
      storyAgentId: REVIEWER,
    });

    fireEvent.click(screen.getByRole('button', { name: 'More agent actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Show in Lead chat' }));
    const stack = currentStack(useAppStore.getState());
    expect(stack.entries[stack.index]?.place).toMatchObject({ at: 'session' });
  });

  it('gives no link for an agent the graph no longer holds', () => {
    expect(linksOf({ agentId: gAgent({ key: 'gone', kind: 'reviewer' }).id })).toEqual([]);
  });
});

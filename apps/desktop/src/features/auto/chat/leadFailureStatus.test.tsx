// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { EMPTY_DURATION_HISTORY } from '@goodboy/core/estimates';
import type { AutoDelegation, AutoPhase } from '@goodboy/db';
import { brandId, type AgentId, type WorkspaceId } from '@goodboy/types';
import { aSession, anAgent } from '@goodboy/types/testing';
import { ToastProvider } from '../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import { ConversationDock } from '../../chat/components/ConversationDock';
import { ObjectMenuProvider } from '../../actions/components/ObjectMenuProvider';
import { WorkTimeProvider } from '../../workTreeModel/components/WorkTimeProvider';
import { autoGroupOf } from '../autoGroupOf';
import { aDelegation, aView, FIXTURE_SESSION } from '../testing/autoViewFixtures';
import { AutoDelegationLines } from './AutoDelegationLines';
import { AutoTurnCard } from './AutoTurnCard';

let useAppStore: StoryStore;

const WORKSPACE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const ROOT_ID = brandId<AgentId>({ value: 'agent-auto' });
const session = aSession({ id: FIXTURE_SESSION, goal: 'Fix retries in ledger-core' });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

type FailedParams = {
  readonly key: string;
  readonly at: number;
  readonly reason?: string | null;
};

const failedOf = ({ key, at, reason = 'model_not_available' }: FailedParams): AutoDelegation => ({
  ...aDelegation({ key, role: 'debugger', state: 'settled', outcome: 'failed', settledAt: at }),
  reason,
  createdAt: at - 500,
});

type NextParams = {
  readonly key: string;
  readonly at: number;
  readonly replaces?: string | null;
  readonly state?: AutoDelegation['state'];
  readonly outcome?: AutoDelegation['outcome'];
};

const nextOf = ({
  key,
  at,
  replaces = null,
  state = 'running',
  outcome = null,
}: NextParams): AutoDelegation => ({
  ...aDelegation({
    key,
    role: 'debugger',
    state,
    outcome,
    replaces,
    settledAt: state === 'settled' ? at + 100 : null,
  }),
  reason: outcome === 'failed' ? 'model_not_available' : null,
  createdAt: at,
});

type MountParams = {
  readonly delegations: ReadonlyArray<AutoDelegation>;
  readonly phase: AutoPhase;
};

const cardOf = ({ delegations, phase }: MountParams) => {
  const view = aView({ phase, delegations: [...delegations] });
  useAppStore.setState({
    autoTreeViews: { [FIXTURE_SESSION]: [view] },
    sessionTurnSpans: { [FIXTURE_SESSION]: [] },
    workspaceDurationHistory: { [WORKSPACE]: EMPTY_DURATION_HISTORY },
  });
  return (
    <ToastProvider>
      <ObjectMenuProvider>
        <WorkTimeProvider sessionId={FIXTURE_SESSION} workspaceId={WORKSPACE}>
          <AutoTurnCard
            sessionId={FIXTURE_SESSION}
            view={view}
            delegations={delegations}
            agents={[]}
          >
            <AutoDelegationLines
              sessionId={FIXTURE_SESSION}
              view={view}
              delegations={delegations}
              agents={[]}
              onOpenChild={vi.fn()}
              onOpenArtifact={vi.fn()}
            />
          </AutoTurnCard>
        </WorkTimeProvider>
      </ObjectMenuProvider>
    </ToastProvider>
  );
};

type DockParams = MountParams & {
  readonly childKey: string;
  readonly status?: 'failed' | 'stopped';
};

const dockOf = ({ delegations, phase, childKey, status = 'failed' }: DockParams) => {
  const continueStoppedAgent = vi.fn(async () => undefined);
  const navigate = vi.fn();
  useAppStore.setState({
    continueStoppedAgent,
    navigate,
    sessions: [session],
    sessionPhaseRuns: {
      [session.id]: [
        anAgent({ id: ROOT_ID, kind: 'auto', status: 'running' }),
        anAgent({
          id: brandId<AgentId>({ value: `agent-${childKey}` }),
          status,
          parentAgentId: ROOT_ID,
        }),
      ],
    },
    autoTreeViews: { [session.id]: [aView({ phase, delegations: [...delegations] })] },
  });
  render(
    <ConversationDock
      session={session}
      agentId={brandId<AgentId>({ value: `agent-${childKey}` })}
      lead={null}
      hasAsks={false}
      isMessageTyped={false}
      live={null}
      stop={null}
      isStopArmed={false}
      failure={null}
    />,
  );
  return { continueStoppedAgent, navigate };
};

const RETRY = { name: 'Retry' } as const;

describe('a failed child the Lead is acting on', () => {
  it('says Running, paints no row red and names each replacement while an agent runs', () => {
    const delegations = [
      failedOf({ key: 'a', at: 1_000 }),
      nextOf({
        key: 'b',
        at: 2_000,
        replaces: 'delegation-a',
        state: 'settled',
        outcome: 'failed',
      }),
      nextOf({ key: 'c', at: 4_000, replaces: 'delegation-b', state: 'running' }),
    ];
    render(cardOf({ delegations, phase: 'waiting' }));
    fireEvent.click(screen.getByRole('button', { name: '2 earlier tries' }));

    screen.getByText('Running');
    expect(screen.queryByText('Failed')).toBeNull();
    expect(document.querySelector('[data-state="failed"]')).toBeNull();
    expect(screen.getAllByText(/The Lead replaced it with/)).toHaveLength(2);
    screen.getByText('0 of 1 done');
    screen.getByRole('button', { name: 'Hide earlier tries' });
  });

  it('folds the replaced attempts into one row that opens', () => {
    const delegations = [
      failedOf({ key: 'a', at: 1_000 }),
      nextOf({ key: 'b', at: 2_000, replaces: 'delegation-a', state: 'running' }),
    ];
    render(cardOf({ delegations, phase: 'waiting' }));

    expect(document.querySelectorAll('[data-agents-row]')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: '1 earlier try' }));
    expect(document.querySelectorAll('[data-agents-row]')).toHaveLength(2);
  });

  it('shows Lead is handling it, and no Retry on the page, while the run waits on another agent', () => {
    const delegations = [
      failedOf({ key: 'a', at: 1_000 }),
      nextOf({ key: 'b', at: 2_000, state: 'running' }),
    ];
    const { continueStoppedAgent } = dockOf({ delegations, phase: 'waiting', childKey: 'a' });

    screen.getByText('The Lead is still working on this step.');
    expect(screen.queryByRole('button', RETRY)).toBeNull();
    expect(continueStoppedAgent).not.toHaveBeenCalled();
  });

  it('hides Retry and starts no second replacement while the Lead waits on its replacement', () => {
    const delegations = [
      failedOf({ key: 'a', at: 1_000 }),
      nextOf({ key: 'b', at: 2_000, replaces: 'delegation-a', state: 'running' }),
    ];
    const { continueStoppedAgent } = dockOf({ delegations, phase: 'waiting', childKey: 'a' });

    expect(screen.queryByRole('button', RETRY)).toBeNull();
    screen.getByText(/The Lead replaced this agent with/);
    expect(continueStoppedAgent).not.toHaveBeenCalled();
  });

  it('reads Failed with one Retry once the run is at rest, and Retry sends one message', async () => {
    const delegations = [failedOf({ key: 'a', at: 1_000 })];
    render(cardOf({ delegations, phase: 'answering' }));
    expect(document.querySelector('[data-state="failed"]')).not.toBeNull();
    cleanup();

    const { continueStoppedAgent } = dockOf({ delegations, phase: 'answering', childKey: 'a' });
    expect(screen.getAllByRole('button', RETRY)).toHaveLength(1);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', RETRY));
    });

    expect(continueStoppedAgent).toHaveBeenCalledTimes(1);
  });

  it('keeps Failed and Retry when the user stopped the run', () => {
    const delegations = [failedOf({ key: 'a', at: 1_000 })];
    dockOf({ delegations, phase: 'stopped', childKey: 'a' });

    expect(screen.getAllByRole('button', RETRY)).toHaveLength(1);
    expect(screen.queryByText('The Lead is still working on this step.')).toBeNull();
  });

  it('opens the replacement from a replaced child page, with no Retry', () => {
    const delegations = [
      failedOf({ key: 'a', at: 1_000 }),
      nextOf({ key: 'b', at: 2_000, replaces: 'delegation-a', state: 'running' }),
    ];
    const { navigate } = dockOf({ delegations, phase: 'answering', childKey: 'a' });

    expect(screen.queryByRole('button', RETRY)).toBeNull();
    const open = screen.getByRole('button', { name: /^Open / });
    fireEvent.click(open);

    expect(navigate).toHaveBeenCalledWith({
      to: { at: 'agent', sessionId: session.id, agentId: 'agent-b' },
    });
  });

  it('follows the same rules for a replacement that fails too', () => {
    const delegations = [
      failedOf({ key: 'a', at: 1_000 }),
      nextOf({
        key: 'b',
        at: 2_000,
        replaces: 'delegation-a',
        state: 'settled',
        outcome: 'failed',
      }),
    ];
    const states = autoGroupOf({
      view: aView({ phase: 'blocked', delegations: [...delegations] }),
      agents: [],
      now: 10_000,
    })?.children.map((child) => child.state);

    expect(states).toEqual(['retried', 'failed']);
    const handling = autoGroupOf({
      view: aView({ phase: 'waiting', delegations: [...delegations] }),
      agents: [],
      now: 10_000,
    })?.children.map((child) => child.state);
    expect(handling).toEqual(['retried', 'leadHandling']);
  });

  it('shows the same words in a second window on the same session', () => {
    const delegations = [
      failedOf({ key: 'a', at: 1_000 }),
      nextOf({ key: 'b', at: 2_000, state: 'running' }),
    ];
    const first = render(cardOf({ delegations, phase: 'waiting' }));
    const firstText = first.container.textContent;
    const second = render(cardOf({ delegations, phase: 'waiting' }));

    expect(second.container.textContent).toBe(firstText);
  });

  it.each([
    { phase: 'blocked' as const, text: 'The Lead replaced it with', state: 'retried' },
    {
      phase: 'waiting' as const,
      text: 'The Lead is still working on this step.',
      state: 'leadHandling',
    },
  ])('gives the rail and the chat card one state ($state)', ({ phase, text, state }) => {
    const delegations =
      state === 'retried'
        ? [
            failedOf({ key: 'a', at: 1_000 }),
            nextOf({ key: 'b', at: 2_000, replaces: 'delegation-a', state: 'running' }),
          ]
        : [failedOf({ key: 'a', at: 1_000 }), nextOf({ key: 'b', at: 2_000, state: 'running' })];
    const rail = autoGroupOf({
      view: aView({ phase, delegations: [...delegations] }),
      agents: [],
      now: 10_000,
    })?.children[0]?.state;
    render(cardOf({ delegations, phase }));
    fireEvent.click(screen.queryByRole('button', { name: /earlier tr/ }) ?? document.body);

    expect(rail).toBe(state);
    expect(document.body.textContent).toContain(text);
  });
});

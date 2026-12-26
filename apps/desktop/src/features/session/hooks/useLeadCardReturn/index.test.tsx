// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, renderHook, screen, waitFor } from '@testing-library/react';
import { brandId, type AgentId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { anAgent, aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { agentPlace } from '../../../../store/slices/navigation/place';
import { RELEASE_FOLLOW_EVENT } from '../../../chat/releaseFollowEvent';
import { aDelegation, aView } from '../../../auto/testing/autoViewFixtures';
import { AutoDelegationLines } from '../../../auto/chat/AutoDelegationLines';
import { AutoTurnCard } from '../../../auto/chat/AutoTurnCard';
import { useAutoTreeActions } from '../../../auto/chat/useAutoTreeActions';
import { useLeadCardReturn } from '.';

const WS = brandId<WorkspaceId>({ value: 'ws-harborline' });
const SESSION = brandId<SessionId>({ value: 'session-ledger-core' });
const LEAD = brandId<AgentId>({ value: 'agent-auto' });
const CHILD = brandId<AgentId>({ value: 'agent-impl-1' });

const scrollIntoView = vi.fn();
const released = vi.fn();
let useAppStore: StoryStore;
let initial: ReturnType<StoryStore['getState']>;

beforeAll(async () => {
  useAppStore = await importStore();
  initial = useAppStore.getState();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(() => {
  Element.prototype.scrollIntoView = scrollIntoView;
  document.body.addEventListener(RELEASE_FOLLOW_EVENT, released);
  useAppStore.setState({
    currentWorkspaceId: WS,
    currentSessionId: null,
    navigation: {},
    sessions: [aSession({ id: SESSION, workspaceId: WS })],
    sessionPhaseRuns: {
      [SESSION]: [
        anAgent({ id: LEAD, sessionId: SESSION, kind: 'auto' }),
        anAgent({ id: CHILD, sessionId: SESSION, kind: 'implementer', parentAgentId: LEAD }),
      ],
    },
    setCurrentSession: async (id) => useAppStore.setState({ currentSessionId: id }),
    selectAgent: async () => undefined,
  });
  useAppStore.getState().navigate({ to: agentPlace({ sessionId: SESSION, agentId: LEAD }) });
});

afterEach(() => {
  cleanup();
  document.body.removeEventListener(RELEASE_FOLLOW_EVENT, released);
  document.body.replaceChildren();
  scrollIntoView.mockReset();
  released.mockReset();
  useAppStore.setState(initial, true);
});

const openCard = (): void => {
  const { result } = renderHook(() => useAutoTreeActions({ sessionId: SESSION }));
  result.current.openChild(CHILD);
};

const cardOf = (): HTMLElement => {
  const card = document.createElement('div');
  card.dataset['agentCard'] = CHILD;
  return card;
};

describe('coming back to the Lead chat', () => {
  it('lands at the card that opened the agent, once it is drawn', async () => {
    openCard();
    useAppStore.getState().backInSession({ sessionId: SESSION });
    renderHook(() => useLeadCardReturn({ agentId: LEAD, isLead: true }));
    expect(scrollIntoView).not.toHaveBeenCalled();

    document.body.append(cardOf());

    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledOnce());
    expect(released).toHaveBeenCalledOnce();
  });

  it('opens at the latest message the next time', () => {
    openCard();
    useAppStore.getState().backInSession({ sessionId: SESSION });
    document.body.append(cardOf());
    renderHook(() => useLeadCardReturn({ agentId: LEAD, isLead: true })).unmount();
    scrollIntoView.mockReset();

    renderHook(() => useLeadCardReturn({ agentId: LEAD, isLead: true }));

    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('opens the folded group that holds the agent you come back from', () => {
    const view = aView({
      phase: 'done',
      delegations: Array.from({ length: 12 }, (_, index) =>
        aDelegation({
          key: `impl-${index + 1}`,
          role: 'implementer',
          state: 'settled',
          outcome: 'completed',
        }),
      ),
    });
    const show = () =>
      render(
        <AutoTurnCard
          sessionId={SESSION}
          view={view}
          delegations={view.delegations}
          agents={[]}
          isLatest={false}
        >
          <AutoDelegationLines
            sessionId={SESSION}
            view={view}
            delegations={view.delegations}
            agents={[]}
            onOpenChild={vi.fn()}
            onOpenArtifact={vi.fn()}
          />
        </AutoTurnCard>,
      );
    show();
    screen.getByRole('button', { name: /^Built it 12 agents/ });
    expect(document.querySelector(`[data-agent-card="${CHILD}"]`)).toBeNull();
    cleanup();

    openCard();
    useAppStore.getState().backInSession({ sessionId: SESSION });
    show();

    expect(document.querySelector(`[data-agent-card="${CHILD}"]`)).not.toBeNull();
  });
});

// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../store/storyHarness')).dbModuleMock({}),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);

vi.mock('../HandoffChip', () => ({ HandoffChip: () => null }));
vi.mock('../PlanChip', () => ({ PlanChip: () => null }));
vi.mock('../ResolverThreadsCard', () => ({ ResolverThreadsCard: () => null }));
vi.mock('../ScribeTextCard', () => ({ ScribeTextCard: () => null }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { brandId, type AgentId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { anAgent, aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { selectOpenDrawer } from '../../../../store/slices/drawer/selectOpenDrawer';
import { sessionPlace } from '../../../../store/slices/navigation/place';
import { MarkdownReferenceProvider } from '../../../../app/components/MarkdownReferences/MarkdownReferenceProvider';
import { LeadVoiceContext } from '../../leadVoiceContext';
import { AssistantText } from './AssistantText';

const WORKSPACE = brandId<WorkspaceId>({ value: 'ws-harborline' });
const SESSION = brandId<SessionId>({ value: 'session-ledger-core' });
const BUILDER = brandId<AgentId>({ value: 'agent-builder' });
const SECOND_BUILDER = brandId<AgentId>({ value: 'agent-builder-two' });

const MESSAGE = "ho chiesto all'implementer di raggruppare i commit";

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({
    currentWorkspaceId: WORKSPACE,
    sessions: [aSession({ id: SESSION, workspaceId: WORKSPACE })],
  });
  useAppStore.getState().navigate({ to: sessionPlace({ sessionId: SESSION }) });
});

afterEach(cleanup);

type BuilderParams = {
  readonly id: AgentId;
  readonly status: 'running' | 'completed';
};

const builder = ({ id, status }: BuilderParams) =>
  anAgent({ id, sessionId: SESSION, name: 'Builder', kind: 'implementer', status });

const renderLeadMessage = () =>
  render(
    <MarkdownReferenceProvider>
      <LeadVoiceContext.Provider value>
        <AssistantText text={MESSAGE} sessionId={SESSION} />
      </LeadVoiceContext.Provider>
    </MarkdownReferenceProvider>,
  );

describe('a Lead message that names an agent by its role', () => {
  it('draws the one running implementer as a chip that opens its transcript', async () => {
    useAppStore.setState({
      sessionPhaseRuns: { [SESSION]: [builder({ id: BUILDER, status: 'running' })] },
    });

    renderLeadMessage();
    fireEvent.click(await screen.findByRole('button', { name: 'Open Implementer' }));

    const drawer = selectOpenDrawer(useAppStore.getState());
    expect(drawer?.kind).toBe('transcript');
    expect(drawer?.kind === 'transcript' ? drawer.payload.agentId : null).toBe(BUILDER);
  });

  it('keeps the words plain when two implementers run', () => {
    useAppStore.setState({
      sessionPhaseRuns: {
        [SESSION]: [
          builder({ id: BUILDER, status: 'running' }),
          builder({ id: SECOND_BUILDER, status: 'running' }),
        ],
      },
    });

    renderLeadMessage();

    expect(screen.queryByRole('button', { name: 'Open Implementer' })).toBeNull();
    screen.getByText(MESSAGE);
  });

  it('keeps the words plain outside the Lead', () => {
    useAppStore.setState({
      sessionPhaseRuns: { [SESSION]: [builder({ id: BUILDER, status: 'running' })] },
    });

    render(
      <MarkdownReferenceProvider>
        <AssistantText text={MESSAGE} sessionId={SESSION} />
      </MarkdownReferenceProvider>,
    );

    expect(screen.queryByRole('button', { name: 'Open Implementer' })).toBeNull();
  });

  it('hides a reason code in a Lead reply and leaves a plain reply as written', () => {
    const reply = 'The debugger failed (model_not_available), so I stop here.';
    const { unmount } = render(
      <MarkdownReferenceProvider>
        <LeadVoiceContext.Provider value>
          <AssistantText text={reply} sessionId={SESSION} />
        </LeadVoiceContext.Provider>
      </MarkdownReferenceProvider>,
    );

    expect(screen.queryByText(/model_not_available/)).toBeNull();
    screen.getByText('The debugger failed, so I stop here.');
    unmount();

    render(
      <MarkdownReferenceProvider>
        <AssistantText text={reply} sessionId={SESSION} />
      </MarkdownReferenceProvider>,
    );

    screen.getByText(/model_not_available/);
  });
});

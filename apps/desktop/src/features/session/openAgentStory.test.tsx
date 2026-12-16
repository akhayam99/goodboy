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
import { cleanup, render } from '@testing-library/react';
import { brandId, type AgentId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../store/storyHarness';
import { captureWindowLocation } from '../../store/slices/navigation/captureWindowLocation';
import { runViewFocusOf } from '../../store/slices/navigation/runViewFocusOf';
import { parseLocation } from '../workspace/windowLayout';
import { FIXTURE_SESSION } from '../auto/testing/autoViewFixtures';
import {
  AT,
  gAgent,
  gDelegation,
  gResult,
  gRootAgent,
  gView,
} from '../auto/testing/runGraphFixtures';
import { useRunGraph } from '../auto/chat/hooks/useRunGraph';
import { RunGraph } from './components/LeadPage/RunGraph';
import { useRunView } from './hooks/useRunView';
import { openAgentStory } from './openAgentStory';

const session = aSession({ id: FIXTURE_SESSION });
const root = gRootAgent();
const IMPLEMENTER = brandId<AgentId>({ value: 'agent-a' });
const REVIEWER = brandId<AgentId>({ value: 'agent-b' });
const GONE = brandId<AgentId>({ value: 'agent-gone' });

const VIEW = gView({
  delegations: [
    gDelegation({ key: 'a', role: 'implementer', at: AT + 1, runId: 'run-1' }),
    gDelegation({ key: 'b', role: 'reviewer', at: AT + 2, runId: 'run-2' }),
  ],
  results: [gResult({ runId: 'run-2', key: 'a' })],
});

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({
    currentSessionId: FIXTURE_SESSION,
    sessions: [session],
    sessionPhaseRuns: {
      [FIXTURE_SESSION]: [root, gAgent({ key: 'a' }), gAgent({ key: 'b', kind: 'reviewer' })],
    },
  });
});

afterEach(cleanup);

const Page = () => {
  const runView = useRunView({ agentId: root.id });
  const model = useRunGraph({ sessionId: session.id, rootAgentId: root.id, view: VIEW });
  if (model === null) {
    return null;
  }
  return (
    <RunGraph
      session={session}
      agent={root}
      view={VIEW}
      model={model}
      openKey={runView.openKey}
      storyAgentId={runView.storyAgentId}
      onOpenKeyChange={runView.setOpenKey}
    />
  );
};

const open = ({ storyAgentId }: { readonly storyAgentId: AgentId | null }) =>
  openAgentStory({ sessionId: FIXTURE_SESSION, leadAgentId: root.id, storyAgentId });

describe('the address of an agent story', () => {
  it('opens the run Agents view with the addressed agent story open', () => {
    open({ storyAgentId: REVIEWER });

    render(<Page />);

    const stories = document.querySelectorAll('[data-agent-story]');
    expect(stories).toHaveLength(1);
    expect(stories[0]?.getAttribute('data-agent-story')).toBe('delegation:delegation-b');
  });

  it('keeps the story open when the page moves to the agent and back', () => {
    open({ storyAgentId: REVIEWER });
    useAppStore.getState().navigate({
      to: { at: 'agent', sessionId: FIXTURE_SESSION, agentId: REVIEWER },
    });

    useAppStore.getState().back();

    expect(runViewFocusOf({ state: useAppStore.getState(), agentId: root.id })).toMatchObject({
      storyAgentId: REVIEWER,
    });
    render(<Page />);
    expect(document.querySelectorAll('[data-agent-story]')).toHaveLength(1);
  });

  it('restores the story after a reload of the window', async () => {
    open({ storyAgentId: IMPLEMENTER });
    const saved = parseLocation({
      value: JSON.parse(JSON.stringify(captureWindowLocation({ state: useAppStore.getState() }))),
    });
    if (saved === null) {
      throw new Error('the window location did not parse');
    }

    useAppStore.setState({ navigation: {} });
    await useAppStore.getState().restoreLocation({ location: saved });

    expect(runViewFocusOf({ state: useAppStore.getState(), agentId: root.id })).toMatchObject({
      storyAgentId: IMPLEMENTER,
    });
  });

  it('opens the graph with no story and no error when the agent is gone', () => {
    open({ storyAgentId: GONE });

    render(<Page />);

    expect(document.querySelectorAll('[data-run-graph]')).toHaveLength(1);
    expect(document.querySelectorAll('[data-agent-story]')).toHaveLength(0);
  });

  it('drops the address once the reader opens another row', () => {
    open({ storyAgentId: REVIEWER });
    const { getAllByRole } = render(<Page />);
    const [first] = getAllByRole('button', { name: /^1 work for a/ });

    first?.click();

    expect(
      runViewFocusOf({ state: useAppStore.getState(), agentId: root.id })?.storyAgentId,
    ).toBeUndefined();
  });
});

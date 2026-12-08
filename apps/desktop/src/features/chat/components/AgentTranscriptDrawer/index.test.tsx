// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(() => new Promise<never>(() => undefined)),
}));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));
vi.mock('../ChatView', () => ({
  ChatView: ({
    agentId,
    hasComposer,
    mode,
  }: {
    agentId?: string;
    hasComposer?: boolean;
    mode?: string;
  }) => (
    <div
      data-testid="drawer-transcript"
      data-agent={agentId}
      data-composer={String(hasComposer)}
      data-mode={mode}
    >
      <ul>
        <li data-tool-use-ids="toolu-harborline-1 toolu-harborline-3">Ran 2 commands</li>
      </ul>
    </div>
  ),
}));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { Agent, AgentId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { SESSION, SESSION_ID } from '../../../../app/components/MockScene/scenes/resolveSeed';
import { AgentTranscriptDrawer } from '.';

const RESOLVER = 'agent-fix-drawer' as AgentId;
const PLANNER = 'agent-planner-drawer' as AgentId;

const agentOf = (id: AgentId, overrides: Partial<Agent>): Agent => ({
  id,
  sessionId: SESSION_ID,
  ordinal: 1,
  name: 'Planner',
  kind: 'planner',
  status: 'completed',
  ...overrides,
});

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({
    sessions: [SESSION],
    currentSessionId: SESSION_ID,
    selectedAgentId: { [SESSION_ID]: null },
    sessionPhaseRuns: {
      [SESSION_ID]: [
        agentOf(RESOLVER, { name: 'resolve: retry backoff', kind: 'resolver' }),
        agentOf(PLANNER, {}),
      ],
    },
  });
});

afterEach(() => {
  cleanup();
});

describe('AgentTranscriptDrawer', () => {
  it('titles a fix run drawer Tool calls and shows its record without a reply field', () => {
    render(
      <AgentTranscriptDrawer sessionId={SESSION_ID} agentId={RESOLVER} onClose={() => undefined} />,
    );

    expect(screen.getByRole('heading', { name: 'Tool calls' })).toBeDefined();
    const transcript = screen.getByTestId('drawer-transcript');
    expect(transcript.getAttribute('data-agent')).toBe(RESOLVER);
    expect(transcript.getAttribute('data-composer')).toBe('false');
    expect(transcript.getAttribute('data-mode')).toBe('record');
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('gives every other agent the same title, the tool calls only and no reply field', () => {
    render(
      <AgentTranscriptDrawer sessionId={SESSION_ID} agentId={PLANNER} onClose={() => undefined} />,
    );

    expect(screen.getByRole('heading', { name: 'Tool calls' })).toBeDefined();
    expect(screen.queryByText('Steps')).toBeNull();
    expect(screen.getByTestId('drawer-transcript').getAttribute('data-mode')).toBe('steps');
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('says so when the agent is gone', () => {
    render(
      <AgentTranscriptDrawer
        sessionId={SESSION_ID}
        agentId={'agent-gone' as AgentId}
        onClose={() => undefined}
      />,
    );

    expect(screen.getByText('This agent is no longer in the session.')).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Send' })).toBeNull();
  });
  it('scrolls to the row holding the failing call when the drawer opens on it', () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    useAppStore.setState({
      drawer: {
        kind: 'transcript',
        sessionId: SESSION_ID,
        payload: { agentId: PLANNER, toolUseId: 'toolu-harborline-3' },
      },
    });

    render(
      <AgentTranscriptDrawer sessionId={SESSION_ID} agentId={PLANNER} onClose={() => undefined} />,
    );

    expect(scrollIntoView).toHaveBeenCalledOnce();
    expect(scrollIntoView.mock.contexts[0]).toBe(screen.getByText('Ran 2 commands'));
  });

  it('opens at the end, with no scroll of its own, when the failing call is not known', () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    useAppStore.setState({
      drawer: { kind: 'transcript', sessionId: SESSION_ID, payload: { agentId: PLANNER } },
    });

    render(
      <AgentTranscriptDrawer sessionId={SESSION_ID} agentId={PLANNER} onClose={() => undefined} />,
    );

    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});

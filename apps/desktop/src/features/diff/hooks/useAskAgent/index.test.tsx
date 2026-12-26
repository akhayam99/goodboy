// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(() => new Promise<never>(() => undefined)),
}));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));

import type { ReactNode } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, screen } from '@testing-library/react';
import { brandId, type AgentId, type SessionId } from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { ToastProvider } from '../../../../shared/components/Toast';
import { aView } from '../../../auto/testing/autoViewFixtures';
import type { DiffLineTarget } from '../../components/DiffView/types';
import { useAskAgent } from '.';

type StoreState = ReturnType<StoryStore['getState']>;

const SESSION_ID = brandId<SessionId>({ value: 'session-payments-api' });
const IMPLEMENTER = brandId<AgentId>({ value: 'agent-implementer' });
const LEAD = brandId<AgentId>({ value: 'agent-lead' });
const PR_REVIEWER = brandId<AgentId>({ value: 'agent-pr-reviewer' });
const TARGET = {
  filePath: 'src/webhooks/retry.ts',
  anchor: { side: 'new', lineNumber: 42 },
  text: 'const delay = base * 2 ** attempt;',
} satisfies DiffLineTarget;

let useAppStore: StoryStore;
let restore: Partial<StoreState> = {};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({
    sessionPhaseRuns: {
      [SESSION_ID]: [anAgent({ id: IMPLEMENTER, sessionId: SESSION_ID, name: 'Implementer' })],
    },
    selectedAgentId: { [SESSION_ID]: null },
  });
});

afterEach(() => {
  cleanup();
  useAppStore.setState(restore);
  restore = {};
});

const wrapper = ({ children }: { readonly children: ReactNode }) => (
  <ToastProvider>{children}</ToastProvider>
);

describe('useAskAgent', () => {
  it('opens the agent conversation in the drawer with the quote, and the diff stays', () => {
    const navigate = vi.fn<StoreState['navigate']>();
    restore = { navigate: useAppStore.getState().navigate };
    useAppStore.setState({ navigate });
    const { result } = renderHook(() => useAskAgent({ sessionId: SESSION_ID }), { wrapper });

    result.current({
      filePath: 'src/webhooks/retry.ts',
      anchor: { side: 'new', lineNumber: 42 },
      text: 'const delay = base * 2 ** attempt;',
    });

    const state = useAppStore.getState();
    expect(state.drawer).toEqual({
      kind: 'transcript',
      sessionId: SESSION_ID,
      payload: { agentId: IMPLEMENTER },
    });
    expect(state.agentDraft[IMPLEMENTER]).toContain('src/webhooks/retry.ts:42');
    expect(state.agentDraft[IMPLEMENTER]).toContain('> const delay = base * 2 ** attempt;');
    expect(navigate).not.toHaveBeenCalled();
    expect(state.selectedAgentId[SESSION_ID]).toBeNull();
  });

  describe('with a Lead in the session', () => {
    beforeEach(() => {
      const view = aView();
      useAppStore.setState({
        sessionPhaseRuns: {
          [SESSION_ID]: [
            anAgent({ id: IMPLEMENTER, sessionId: SESSION_ID, name: 'Implementer' }),
            anAgent({ id: LEAD, sessionId: SESSION_ID, name: 'Lead' }),
            anAgent({ id: PR_REVIEWER, sessionId: SESSION_ID, name: 'PR reviewer' }),
          ],
        },
        selectedAgentId: { [SESSION_ID]: IMPLEMENTER },
        autoTreeViews: { [SESSION_ID]: [{ ...view, tree: { ...view.tree, rootAgentId: LEAD } }] },
      });
    });

    it('writes the quote in the composer of the Lead, not the agent on screen', () => {
      const { result } = renderHook(() => useAskAgent({ sessionId: SESSION_ID }), { wrapper });

      expect(result.current(TARGET)).toBe(true);

      const state = useAppStore.getState();
      expect(state.agentDraft[LEAD]).toContain('src/webhooks/retry.ts:42');
      expect(state.agentDraft[IMPLEMENTER]).toBeUndefined();
      expect(state.drawer).toEqual({
        kind: 'transcript',
        sessionId: SESSION_ID,
        payload: { agentId: LEAD },
      });
    });

    it('keeps the PR reviewer for the review flow', () => {
      const { result } = renderHook(
        () => useAskAgent({ sessionId: SESSION_ID, preferKind: 'pr-reviewer' }),
        { wrapper },
      );

      result.current(TARGET);

      const state = useAppStore.getState();
      expect(state.agentDraft[PR_REVIEWER]).toContain('src/webhooks/retry.ts:42');
      expect(state.agentDraft[LEAD]).toBeUndefined();
    });
  });

  it('asks the only agent of a session that holds just a PR reviewer', () => {
    useAppStore.setState({
      sessionPhaseRuns: {
        [SESSION_ID]: [anAgent({ id: PR_REVIEWER, sessionId: SESSION_ID, name: 'PR reviewer' })],
      },
    });
    const { result } = renderHook(
      () => useAskAgent({ sessionId: SESSION_ID, preferKind: 'pr-reviewer' }),
      { wrapper },
    );

    result.current(TARGET);

    expect(useAppStore.getState().agentDraft[PR_REVIEWER]).toContain('src/webhooks/retry.ts:42');
  });

  it('tells what to do when the session has no agent, and writes nothing', async () => {
    useAppStore.setState({ sessionPhaseRuns: { [SESSION_ID]: [] } });
    const { result } = renderHook(() => useAskAgent({ sessionId: SESSION_ID }), { wrapper });

    act(() => {
      expect(result.current(TARGET)).toBe(false);
    });

    expect(await screen.findByText(/Press Start a run/)).toBeDefined();
    expect(screen.queryByText(/Start one first/)).toBeNull();
    expect(useAppStore.getState().agentDraft).toEqual({});
    expect(useAppStore.getState().drawer).toBeNull();
  });
});

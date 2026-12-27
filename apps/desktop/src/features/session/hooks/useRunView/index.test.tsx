// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { brandId, type AgentId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { sessionPlace } from '../../../../store/slices/navigation/place';
import { FIXTURE_ROOT, FIXTURE_SESSION } from '../../../auto/testing/autoViewFixtures';
import { useRunView } from '.';

let useAppStore: StoryStore;

const OTHER = brandId<AgentId>({ value: 'agent-other-lead' });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({ currentSessionId: FIXTURE_SESSION });
  useAppStore.getState().navigate({
    to: sessionPlace({ sessionId: FIXTURE_SESSION, lens: 'workflows', agentId: FIXTURE_ROOT }),
  });
});

afterEach(cleanup);

describe('useRunView', () => {
  it('starts on Chat and keeps the view and the open row in the address', () => {
    const { result } = renderHook(() => useRunView({ agentId: FIXTURE_ROOT }));
    expect(result.current.isAgents).toBe(false);

    act(() => result.current.showAgents());
    expect(result.current.isAgents).toBe(true);
    expect(result.current.openKey).toBeNull();

    act(() =>
      result.current.setOpen({
        openKey: 'delegation:delegation-a',
        folds: { 'request:0': true, 'request:1': false },
      }),
    );
    expect(result.current.openKey).toBe('delegation:delegation-a');
    expect(result.current.folds).toEqual({ 'request:0': true, 'request:1': false });

    act(() => result.current.showChat());
    expect(result.current.isAgents).toBe(false);
  });

  it('applies only to the Lead it was set for', () => {
    const { result } = renderHook(() => useRunView({ agentId: FIXTURE_ROOT }));
    const other = renderHook(() => useRunView({ agentId: OTHER }));

    act(() => result.current.showAgents());

    expect(result.current.isAgents).toBe(true);
    expect(other.result.current.isAgents).toBe(false);
  });

  it('is left behind when the page moves to a new place', () => {
    const { result } = renderHook(() => useRunView({ agentId: FIXTURE_ROOT }));
    act(() => result.current.showAgents());

    act(() =>
      useAppStore.getState().navigate({
        to: sessionPlace({ sessionId: FIXTURE_SESSION, lens: 'workflows', agentId: OTHER }),
      }),
    );

    expect(result.current.isAgents).toBe(false);
  });
});

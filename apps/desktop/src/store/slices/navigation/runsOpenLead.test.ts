// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).dbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type AgentId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { anAgent, aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../storyHarness';
import { lensPlace } from './canonicalLocation';
import { crumbsOf } from './crumbsOf';
import { currentStack } from './currentStack';
import { agentPlace, sessionPlace } from './place';
import type { Location } from './types';

const WS = brandId<WorkspaceId>({ value: 'ws-harborline' });
const S1 = brandId<SessionId>({ value: 'session-ledger-core' });
const OLDER = brandId<AgentId>({ value: 'agent-older-lead' });
const LATEST = brandId<AgentId>({ value: 'agent-latest-lead' });

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

const leadOf = ({ id, ordinal }: { readonly id: AgentId; readonly ordinal: number }) =>
  anAgent({ id, sessionId: S1, kind: 'auto', ordinal, name: `Lead ${ordinal}` });

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({
    currentWorkspaceId: WS,
    sessions: [aSession({ id: S1, workspaceId: WS })],
    sessionPhaseRuns: {
      [S1]: [leadOf({ id: OLDER, ordinal: 1 }), leadOf({ id: LATEST, ordinal: 2 })],
    },
  });
});

const topPlace = () => {
  const stack = currentStack(useAppStore.getState());
  return stack.entries[stack.index]?.place;
};

describe('Runs opens the latest Lead', () => {
  it('lands the Runs tab on the newest Lead, with no list page in between', () => {
    useAppStore.getState().navigate({
      to: lensPlace({ state: useAppStore.getState(), sessionId: S1, lens: 'workflows' }),
    });

    expect(topPlace()).toMatchObject({
      at: 'session',
      view: { lens: 'workflows', agentId: LATEST, target: null },
    });
  });

  it('puts the Lead one level under the Overview, never under a Runs crumb', () => {
    useAppStore.getState().navigate({ to: agentPlace({ sessionId: S1, agentId: LATEST }) });

    const state = useAppStore.getState();
    const place = topPlace();
    expect(place?.at).toBe('session');
    if (place === undefined) {
      return;
    }
    expect(crumbsOf({ state, place }).map((crumb) => crumb.label)).toEqual(['Overview', 'Lead 2']);
  });

  it('opens an older address of the list on the latest Lead', async () => {
    const stored: Location = JSON.parse(
      JSON.stringify({
        workspaceId: WS,
        place: {
          at: 'session',
          sessionId: S1,
          view: { lens: 'workflows', agentId: null, target: null },
        },
        studio: null,
        focus: { drawer: null, scroll: {} },
      }),
    );

    await useAppStore.getState().restoreLocation({ location: stored });

    expect(topPlace()).toMatchObject({ view: { lens: 'workflows', agentId: LATEST } });
  });

  it('keeps the plain Runs place when the session has no Lead and no run', () => {
    useAppStore.setState({ sessionPhaseRuns: { [S1]: [] } });

    const place = lensPlace({ state: useAppStore.getState(), sessionId: S1, lens: 'workflows' });

    expect(place).toEqual(sessionPlace({ sessionId: S1, lens: 'workflows' }));
  });
});

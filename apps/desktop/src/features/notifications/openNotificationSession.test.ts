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
import type { Notification } from '@goodboy/db';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type MountId,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryWorkspace,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../store/storyHarness';
import { locationKey } from '../../store/slices/navigation/locationKey';
import { ATTENTION_HANDLED_EVENT } from '../session/attentionHandledEvent';
import { attentionTargetChannel } from '../session/attentionTargetChannel';
import { openNotificationSession } from './openNotificationSession';

const HARBORLINE = brandId<WorkspaceId>({ value: 'ws-harborline' });
const NORTHWIND = brandId<WorkspaceId>({ value: 'ws-northwind' });
const SESSION_ONE = brandId<SessionId>({ value: 'session-ledger-core' });
const AGENT_ONE = brandId<AgentId>({ value: 'agent-notify-relay' });
const PAYMENTS_MOUNT = brandId<MountId>({ value: 'mount-payments-api' });

const buildNotification = (overrides: Partial<Notification> = {}): Notification => ({
  id: 'n1',
  title: 'open session',
  coalesceKey: 'single',
  read: false,
  sessionId: SESSION_ONE,
  ts: brandId<IsoDateTime>({ value: '2026-08-31T12:00:00.000Z' }),
  kind: 'error',
  body: null,
  severity: 'warning',
  workspaceId: null,
  action: null,
  actedAt: null,
  ...overrides,
});

let store: StoryStore;
const handledEvents: Array<Event> = [];

const onHandled = (event: Event) => {
  handledEvents.push(event);
};

const keyOfCurrent = (): string => {
  const state = store.getState();
  const stack = state.navigation[state.currentWorkspaceId ?? ''];
  const entry = stack?.entries[stack.index];
  return entry === undefined ? '' : locationKey(entry);
};

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({});
  handledEvents.length = 0;
  globalThis.addEventListener(ATTENTION_HANDLED_EVENT, onHandled);
  attentionTargetChannel.take({ workspaceId: NORTHWIND, now: Date.now() });
  store.setState({
    currentWorkspaceId: HARBORLINE,
    boardReady: true,
    workspaces: [
      buildStoryWorkspace({ id: HARBORLINE, name: 'Harborline', slug: 'harborline' }),
      buildStoryWorkspace({ id: NORTHWIND, name: 'Northwind', slug: 'northwind' }),
    ],
    sessions: [aSession({ id: SESSION_ONE })],
    archivedSessions: {},
    navigation: {},
    setCurrentSession: async (id: SessionId | null) => {
      store.setState({ currentSessionId: id });
    },
  });
});

afterEach(() => {
  globalThis.removeEventListener(ATTENTION_HANDLED_EVENT, onHandled);
});

describe('openNotificationSession', () => {
  it('opens the session directly when it already belongs to this window', async () => {
    openNotificationSession({ notification: buildNotification({ workspaceId: HARBORLINE }) });

    await vi.waitFor(() => expect(keyOfCurrent()).toBe(`s/${SESSION_ONE}`));
    expect(store.getState().currentWorkspaceId).toBe(HARBORLINE);
    expect(handledEvents).toHaveLength(0);
  });

  it('opens the retry-step-summary agent when its session belongs to this window', async () => {
    openNotificationSession({
      notification: buildNotification({
        workspaceId: HARBORLINE,
        action: { kind: 'retry-step-summary', sessionId: SESSION_ONE, agentId: AGENT_ONE },
      }),
    });

    await vi.waitFor(() => expect(keyOfCurrent()).toContain(`agent/${AGENT_ONE}`));
    expect(keyOfCurrent()).toContain(`s/${SESSION_ONE}`);
  });

  it('falls back to the session for an old notification with no action', async () => {
    openNotificationSession({
      notification: buildNotification({ workspaceId: HARBORLINE, action: null }),
    });

    await vi.waitFor(() => expect(keyOfCurrent()).toBe(`s/${SESSION_ONE}`));
  });

  it('opens the other workspace first, then lands on the session', async () => {
    const opened: Array<WorkspaceId> = [];
    store.setState({
      currentWorkspaceId: NORTHWIND,
      openWorkspace: async ({ id }) => {
        opened.push(id);
        store.setState({ currentWorkspaceId: id });
        return { kind: 'opened' };
      },
    });

    openNotificationSession({ notification: buildNotification({ workspaceId: HARBORLINE }) });

    await vi.waitFor(() => expect(keyOfCurrent()).toBe(`s/${SESSION_ONE}`));
    expect(opened).toEqual([HARBORLINE]);
    expect(store.getState().currentWorkspaceId).toBe(HARBORLINE);
  });

  it('leaves the place for the window that shows the other workspace, never navigates here', async () => {
    store.setState({
      sessions: [],
      openWorkspace: async () => ({ kind: 'opened' }),
    });

    openNotificationSession({ notification: buildNotification({ workspaceId: NORTHWIND }) });

    await vi.waitFor(() =>
      expect(attentionTargetChannel.take({ workspaceId: NORTHWIND, now: Date.now() })).toEqual({
        workspaceId: NORTHWIND,
        sessionId: SESSION_ONE,
        reason: null,
        agentId: null,
      }),
    );
    expect(keyOfCurrent()).toBe('');
  });

  it('says Already handled and opens an archived session', async () => {
    store.setState({
      sessions: [],
      archivedSessions: { [HARBORLINE]: [aSession({ id: SESSION_ONE })] },
    });

    openNotificationSession({ notification: buildNotification({ workspaceId: HARBORLINE }) });

    await vi.waitFor(() => expect(keyOfCurrent()).toBe(`s/${SESSION_ONE}`));
    expect(handledEvents).toHaveLength(1);
  });

  it('says Already handled and opens the session for a place of an archived session', async () => {
    store.setState({
      sessions: [],
      archivedSessions: { [HARBORLINE]: [aSession({ id: SESSION_ONE })] },
    });

    openNotificationSession({
      notification: buildNotification({
        workspaceId: HARBORLINE,
        action: {
          kind: 'open-place',
          sessionId: SESSION_ONE,
          reason: 'ci-failed',
          mountId: PAYMENTS_MOUNT,
        },
      }),
    });

    await vi.waitFor(() => expect(keyOfCurrent()).toBe(`s/${SESSION_ONE}`));
    expect(handledEvents).toHaveLength(1);
  });

  it('says Already handled and moves nowhere when the session is gone', async () => {
    store.setState({ sessions: [] });

    openNotificationSession({ notification: buildNotification({ workspaceId: HARBORLINE }) });

    await vi.waitFor(() => expect(handledEvents).toHaveLength(1));
    expect(keyOfCurrent()).toBe('');
  });
});

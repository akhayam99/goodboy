// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { insertAgent, insertSession, insertWorkspace } from '@goodboy/db';
import {
  brandId,
  type AgentId,
  type ProviderRunId,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStorySession,
  buildStoryWorkspace,
  importStore,
  injectDbFault,
  openStorySqlite,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import { useLimitContinueClock } from './index';

const NOW_MS = Date.UTC(2026, 9, 23, 12, 0, 0);
const HARBORLINE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const NORTHWIND = brandId<WorkspaceId>({ value: 'workspace-northwind' });
const SESSION_ID = brandId<SessionId>({ value: 'session-harborline' });
const AGENT_ID = brandId<AgentId>({ value: 'agent-harborline' });
const RUN_ID = brandId<ProviderRunId>({ value: 'run-stopped' });
const HOUR_MS = 60 * 60_000;

let store: StoryStore;
let dbCalls: ReadonlyArray<{ readonly mock: { calls: Array<ReadonlyArray<unknown>> } }>;

const calls = () => dbCalls.flatMap((call) => call.mock.calls);

const forgetCalls = () => {
  for (const call of dbCalls) {
    call.mock.calls.length = 0;
  }
};

const slice = () => store.getState();

const openWorkspace = (workspaceId: WorkspaceId) =>
  act(async () => {
    await slice().loadLimitStops({ workspaceId });
  });

const wait = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

const focus = () =>
  act(async () => {
    window.dispatchEvent(new Event('focus'));
    await vi.advanceTimersByTimeAsync(0);
  });

const offer = () =>
  act(async () => {
    await slice().recordLimitStop({
      stop: {
        runId: RUN_ID,
        agentId: AGENT_ID,
        sessionId: SESSION_ID,
        provider: 'anthropic',
        resetAtMs: NOW_MS + 6 * HOUR_MS,
        isScheduled: false,
        input: {
          sessionId: SESSION_ID,
          agentId: AGENT_ID,
          content: 'Finish the export',
          retry: { attempt: 0, provider: 'anthropic', model: 'sonnet-5.5', attachmentRefs: [] },
        },
      },
    });
  });

const schedule = () =>
  act(async () => {
    await slice().continueAfterLimit({ runId: RUN_ID });
    await slice().startDueLimitStops();
  });

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  for (const [id, name] of [
    [HARBORLINE, 'Harborline'] as const,
    [NORTHWIND, 'Northwind'] as const,
  ]) {
    await insertWorkspace({
      db,
      workspace: buildStoryWorkspace({ id, name, slug: name.toLowerCase() }),
    });
  }
  const session = buildStorySession({
    id: SESSION_ID,
    workspaceId: HARBORLINE,
    goal: 'Export the ledger',
  });
  await insertSession(db, session);
  await insertAgent(db, {
    id: AGENT_ID,
    sessionId: SESSION_ID,
    ordinal: 0,
    name: 'implementer',
    status: 'failed',
    providerRunId: RUN_ID,
  });
  store.setState({ sessions: [session], providerProbeSeq: 1 });
  vi.useFakeTimers({ now: NOW_MS, toFake: ['Date', 'setInterval', 'clearInterval'] });
  dbCalls = [vi.spyOn(db, 'select'), vi.spyOn(db, 'execute')];
  forgetCalls();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('useLimitContinueClock', () => {
  it('sets no timer and reads nothing while no stop waits', async () => {
    renderHook(() => useLimitContinueClock());
    await openWorkspace(HARBORLINE);
    forgetCalls();

    expect(vi.getTimerCount()).toBe(0);
    await wait(HOUR_MS);
    await focus();

    expect(calls()).toEqual([]);
  });

  it('sets no timer for an offer nobody clicked', async () => {
    renderHook(() => useLimitContinueClock());
    await openWorkspace(HARBORLINE);
    await offer();
    forgetCalls();

    expect(vi.getTimerCount()).toBe(0);
    await focus();
    expect(calls()).toEqual([]);
  });

  it('checks while a stop waits and stops when the person cancels it', async () => {
    renderHook(() => useLimitContinueClock());
    await openWorkspace(HARBORLINE);
    await offer();
    await schedule();
    forgetCalls();

    expect(vi.getTimerCount()).toBe(1);
    await wait(30_000);
    expect(calls()).not.toEqual([]);

    await act(async () => {
      await slice().cancelLimitContinue({ runId: RUN_ID });
    });
    expect(vi.getTimerCount()).toBe(0);
  });

  it('keeps checking for a stop of another workspace until it said so', async () => {
    renderHook(() => useLimitContinueClock());
    await openWorkspace(HARBORLINE);
    await offer();
    await schedule();
    store.setState({ limitStops: {} });
    await openWorkspace(NORTHWIND);
    expect(vi.getTimerCount()).toBe(1);

    vi.setSystemTime(NOW_MS + 6 * HOUR_MS + 2 * 60_000);
    await focus();
    await wait(30_000);

    expect(slice().isLimitReadDue).toBe(false);
  });

  it('shows the offer as soon as the sign-ins are read, with no wait and no focus', async () => {
    await offer();
    store.setState({ limitStops: {}, providerProbeSeq: 0 });
    renderHook(() => useLimitContinueClock());
    await openWorkspace(HARBORLINE);
    expect(slice().limitStops).toEqual({});

    act(() => store.setState({ providerProbeSeq: 1 }));

    await vi.waitFor(() => expect(Object.keys(slice().limitStops)).toEqual([RUN_ID]));
  });

  it('keeps checking after a read that failed', async () => {
    renderHook(() => useLimitContinueClock());
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    injectDbFault({ match: /SELECT l\.\*/ });

    await openWorkspace(HARBORLINE);

    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
    expect(vi.getTimerCount()).toBe(1);
  });
});

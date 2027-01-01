// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  listAnsweredQuestionsForSessions,
  listArtifactsForSession,
  listArtifactsForSessions,
} from '@goodboy/db';
import { anAgent, TEST_NOW } from '@goodboy/types/testing';
import { followArtifactAnnouncements } from '../../../store/runtime/auto/followArtifactAnnouncements';
import { firstWorkspacePaint } from '../../../store/slices/boot/firstWorkspacePaint';
import { stageInfosOf } from '../../../store/slices/session-view/stageInfosOf';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryReportArtifact,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import { harborline, sessionOf } from '../../workspace/testing/sessionColumn';
import { SESSION_READS_RETRY_MS, startSessionReads } from './startSessionReads';

const FINISHED = sessionOf({ goal: 'Read the ledger export' });
const OTHER = sessionOf({ goal: 'Retry window' });
const SCOUT = {
  ...anAgent({ sessionId: FINISHED.id, kind: 'scout', status: 'completed' }),
  completedAt: TEST_NOW,
  lastViewedAt: TEST_NOW,
};

let useAppStore: StoryStore;
let stop: () => void = () => undefined;

const start = async (): Promise<void> => {
  stop = await startSessionReads();
  await vi.advanceTimersByTimeAsync(3_000);
};

const reasonNow = (): string | null | undefined => {
  const state = useAppStore.getState();
  return stageInfosOf({ state, sessions: state.sessions })[FINISHED.id]?.reason;
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  vi.useFakeTimers();
  Reflect.set(window, '__TAURI_INTERNALS__', {
    metadata: { currentWindow: { label: 'main' } },
  });
  await resetStoryStore();
  firstWorkspacePaint.open();
  vi.mocked(listArtifactsForSession).mockResolvedValue([]);
  vi.mocked(listArtifactsForSessions).mockReset().mockResolvedValue([]);
  vi.mocked(listAnsweredQuestionsForSessions).mockClear();
  useAppStore.setState({
    workspaces: [harborline],
    sessions: [FINISHED, OTHER],
    sessionPhaseRuns: { [FINISHED.id]: [SCOUT] },
    sessionArtifacts: {},
    sessionAnsweredQuestions: {},
    loadChats: async () => undefined,
  });
});

afterEach(() => {
  stop();
  stop = () => undefined;
  Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
  vi.useRealTimers();
});

describe('what the Mac reads by itself after launch', () => {
  it('gives the Board the report of a session nobody opened, with one question for all', async () => {
    vi.mocked(listArtifactsForSessions).mockResolvedValue([
      buildStoryReportArtifact({ sessionId: FINISHED.id, agentId: SCOUT.id }),
    ]);
    expect(reasonNow()).toBe('answered');

    await start();

    expect(reasonNow()).toBe('report ready');
    expect(listArtifactsForSessions).toHaveBeenCalledTimes(1);
    expect(listArtifactsForSessions).toHaveBeenCalledWith(
      expect.objectContaining({ sessionIds: [FINISHED.id, OTHER.id] }),
    );
    expect(listAnsweredQuestionsForSessions).toHaveBeenCalledTimes(1);
    expect(useAppStore.getState().sessionAnsweredQuestions[OTHER.id]).toEqual([]);
  });

  it('asks again after a read that failed', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(listArtifactsForSessions).mockRejectedValueOnce(new Error('database is locked'));
    await start();
    await vi.advanceTimersByTimeAsync(SESSION_READS_RETRY_MS);

    expect(useAppStore.getState().sessionArtifacts[OTHER.id]).toEqual([]);
  });

  it('reads only the session that is new', async () => {
    await start();
    const added = sessionOf({ goal: 'Rounding drift' });
    useAppStore.setState((state) => ({ sessions: [...state.sessions, added] }));
    await vi.advanceTimersByTimeAsync(3_000);

    expect(listArtifactsForSessions).toHaveBeenLastCalledWith(
      expect.objectContaining({ sessionIds: [added.id] }),
    );
  });

  it('reads a session that arrived during the read, right after it', async () => {
    const added = sessionOf({ goal: 'Rounding drift' });
    vi.mocked(listArtifactsForSessions).mockImplementationOnce(async () => {
      useAppStore.setState((state) => ({ sessions: [...state.sessions, added] }));
      return [];
    });

    await useAppStore.getState().loadDocumentsOfSessions();

    expect(useAppStore.getState().sessionArtifacts[added.id]).toEqual([]);
    expect(listArtifactsForSessions).toHaveBeenCalledTimes(2);
  });

  it('stops looking when new sessions never end', async () => {
    vi.mocked(listArtifactsForSessions).mockImplementation(async () => {
      const added = sessionOf({ goal: 'One more' });
      useAppStore.setState((state) => ({ sessions: [...state.sessions, added] }));
      return [];
    });

    await useAppStore.getState().loadDocumentsOfSessions();

    expect(listArtifactsForSessions).toHaveBeenCalledTimes(5);
  });

  it('shows a document that another window wrote during the read', async () => {
    const report = buildStoryReportArtifact({ sessionId: FINISHED.id, agentId: SCOUT.id });
    let tellWritten = (_payload: unknown): void => undefined;
    await followArtifactAnnouncements({
      bus: {
        emit: async () => undefined,
        listen: async ({ onPayload }) => {
          tellWritten = onPayload;
          return () => undefined;
        },
      },
      get: useAppStore.getState,
      set: useAppStore.setState,
    });
    vi.mocked(listArtifactsForSession).mockResolvedValue([report]);
    vi.mocked(listArtifactsForSessions).mockImplementationOnce(async () => {
      tellWritten({ sessionId: FINISHED.id });
      return [];
    });

    await useAppStore.getState().loadDocumentsOfSessions();
    await vi.advanceTimersByTimeAsync(0);

    expect(reasonNow()).toBe('report ready');
  });

  it('keeps the newer documents of a session that was opened during the read', async () => {
    const newer = buildStoryReportArtifact({ sessionId: FINISHED.id, agentId: SCOUT.id });
    vi.mocked(listArtifactsForSessions).mockImplementation(async () => {
      useAppStore.setState({ sessionArtifacts: { [FINISHED.id]: [newer] } });
      return [];
    });
    await start();

    expect(useAppStore.getState().sessionArtifacts[FINISHED.id]).toEqual([newer]);
  });
});

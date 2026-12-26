import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextAgentId, nextProviderRunId, nextSessionId } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  STORY_NOW,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { useTranscriptLoad } from '.';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

const SESSION_ID = nextSessionId();
const AGENT_ID = nextAgentId();
const RUN_ID = nextProviderRunId();

let useAppStore: StoryStore;
const loadAgentTranscript = vi.fn(async () => undefined);

const mount = () =>
  renderHook(() =>
    useTranscriptLoad({
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      isActive: true,
      isSelecting: true,
    }),
  );

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  loadAgentTranscript.mockClear();
  useAppStore.setState({
    loadAgentTranscript,
    transcripts: {
      [AGENT_ID]: [{ kind: 'assistant_text', runId: RUN_ID, delta: 'live-one', at: STORY_NOW }],
    },
    transcriptGaps: {},
  });
});

afterEach(cleanup);

describe('useTranscriptLoad', () => {
  it('reads the stored rows of a chat that holds only live ones, and shows those meanwhile', () => {
    useAppStore.setState({ transcriptGaps: { [AGENT_ID]: 'unread' } });

    const { result } = mount();

    expect(loadAgentTranscript).toHaveBeenCalledTimes(1);
    expect(result.current.isCached).toBe(true);
  });

  it('asks for nothing while the rest is being read, nor in a loop after that read failed', () => {
    useAppStore.setState({ transcriptGaps: { [AGENT_ID]: 'reading' } });
    mount();

    act(() => useAppStore.setState({ transcriptGaps: { [AGENT_ID]: 'failed' } }));

    expect(loadAgentTranscript).not.toHaveBeenCalled();
  });

  it('asks for nothing when the whole chat is in memory', () => {
    mount();

    expect(loadAgentTranscript).not.toHaveBeenCalled();
  });
});

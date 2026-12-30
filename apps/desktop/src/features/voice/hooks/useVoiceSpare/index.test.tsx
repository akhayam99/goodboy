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

import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { voiceWarmPool } from '../../../../store/slices/voice/warm/voiceWarmPool';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  resetStorySpies,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { toggleAssistant } from '../../toggleAssistant';
import { useVoiceSpare } from '.';

const callsTo = (command: string) =>
  storySpies.tauriInvoke.mock.calls.filter(([name]) => name === command);

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  resetStorySpies();
  stubStoryInvoke({
    voice_warm_start: { processId: 'spare' },
    voice_warm_close: null,
    voice_engine_warm: undefined,
  });
});

afterEach(() => {
  cleanup();
  voiceWarmPool.close();
});

describe('the spare voice process', () => {
  it('does not start when the app mounts', () => {
    renderHook(() => useVoiceSpare());

    expect(callsTo('voice_warm_start')).toHaveLength(0);
    expect(callsTo('voice_engine_warm')).toHaveLength(0);
  });

  it('warms the speech engine and starts once when the assistant pane opens', async () => {
    renderHook(() => useVoiceSpare());

    await act(async () => {
      toggleAssistant();
    });

    expect(store.getState().drawer?.kind).toBe('assistant');
    expect(callsTo('voice_engine_warm')).toHaveLength(1);
    await vi.waitFor(() => expect(callsTo('voice_warm_start')).toHaveLength(1));
  });

  it('starts none when voice closes before the prompt is loaded', async () => {
    const { unmount } = renderHook(() => useVoiceSpare());

    act(() => {
      toggleAssistant();
    });
    unmount();
    await vi.dynamicImportSettled();

    expect(callsTo('voice_engine_warm')).toHaveLength(1);
    expect(callsTo('voice_warm_start')).toHaveLength(0);
  });
});

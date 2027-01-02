import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextAgentId, ratioToReference } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from './storyHarness';

vi.mock('@tauri-apps/api/core', async () => (await import('./storyHarness')).tauriCoreModuleMock());
vi.mock('../shared/lib/db', async () => (await import('./storyHarness')).dbLibModuleMock());
vi.mock('@goodboy/db', async () => (await import('./storyHarness')).dbModuleMock());

const SHELL_SELECTORS = 300;
const STREAM_SELECTORS = 3;
const TICKS = 50;
const SAMPLES = 60;
const MOST_TIMES_THE_PLAIN_TICKS = 2.5;
const TICK_AGENT = nextAgentId();

let useAppStore: StoryStore;
let shellCalls = 0;
let streamCalls = 0;

type MountParams = {
  readonly useStore: StoryStore;
};

const mountShellSelectors = ({ useStore }: MountParams): void => {
  for (let index = 0; index < SHELL_SELECTORS; index += 1) {
    renderHook(() =>
      useStore((state) => {
        shellCalls += 1;
        return state.sessions.length + state.workspaces.length;
      }),
    );
  }
};

const mountStreamSelectors = ({ useStore }: MountParams): void => {
  for (let index = 0; index < STREAM_SELECTORS; index += 1) {
    renderHook(() =>
      useStore((state) => {
        streamCalls += 1;
        return state.transcripts[TICK_AGENT]?.length ?? 0;
      }),
    );
  }
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  shellCalls = 0;
  streamCalls = 0;
});

afterEach(() => {
  useAppStore.setState({ transcripts: {} });
});

const ticksOf = ({ useStore }: MountParams): void => {
  for (let tick = 0; tick < TICKS; tick += 1) {
    act(() => {
      useStore.setState((state) => ({
        transcripts: { ...state.transcripts, [TICK_AGENT]: Array.from({ length: tick + 1 }) },
      }));
    });
  }
};

const plainTicksOf = ({ useStore }: MountParams): void => {
  const state = useStore.getState();
  const shown = new Map<number, number>();
  for (let tick = 0; tick < TICKS; tick += 1) {
    act(() => {
      const transcripts = { ...state.transcripts, [TICK_AGENT]: Array.from({ length: tick + 1 }) };
      const next = { ...state, transcripts };
      for (let index = 0; index < SHELL_SELECTORS + STREAM_SELECTORS; index += 1) {
        shown.set(index, next.sessions.length + (next.transcripts[TICK_AGENT]?.length ?? 0));
      }
    });
  }
};

describe('a streaming tick against mounted selectors', () => {
  it('runs no shell selector and costs a few times the plain writes', async () => {
    mountShellSelectors({ useStore: useAppStore });
    mountStreamSelectors({ useStore: useAppStore });
    const shellBefore = shellCalls;
    const streamBefore = streamCalls;

    ticksOf({ useStore: useAppStore });

    expect(shellCalls - shellBefore).toBe(0);
    expect(streamCalls - streamBefore).toBeGreaterThanOrEqual(TICKS * STREAM_SELECTORS);

    const { ratio, detail } = await ratioToReference({
      subject: () => ticksOf({ useStore: useAppStore }),
      reference: () => plainTicksOf({ useStore: useAppStore }),
      samples: SAMPLES,
    });

    expect(ratio, detail).toBeLessThan(MOST_TIMES_THE_PLAIN_TICKS);
  });
});

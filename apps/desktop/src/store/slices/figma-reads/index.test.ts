// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextSessionId, nextWorkspaceId } from '@goodboy/types/testing';
import {
  buildStorySession,
  importStore,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../storyHarness';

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

const WORKSPACE_ID = nextWorkspaceId();
const SESSION_ID = nextSessionId();
const URL = 'https://www.figma.com/design/AcmeFileKey123/Harborline?node-id=12-34';
const OTHER_URL = 'https://www.figma.com/design/AcmeFileKey123/Harborline?node-id=56-78';
const TAB_ID = 'tab-figma-read';

const FRAME_PAGE = {
  title: 'Harborline - Figma',
  url: URL,
  text: 'Checkout\nPay now',
  isCut: false,
};
const LOGIN_PAGE = {
  title: 'Log in to Figma',
  url: 'https://www.figma.com/login',
  text: 'Log in',
  isCut: false,
};

type Page = typeof FRAME_PAGE;

let useAppStore: StoryStore;
let page: Page;
let pageGate: Promise<void> | null;
let opened: number;
const added = vi.fn();

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  page = FRAME_PAGE;
  pageGate = null;
  opened = 0;
  added.mockReset();
  added.mockResolvedValue(undefined);
  stubStoryInvoke({
    browser_tab_open: () => {
      opened += 1;
      return { id: TAB_ID };
    },
    browser_page_text: async () => {
      await pageGate;
      return page;
    },
    browser_pick: { doc: 'doc-1', picks: [] },
    browser_element_snapshot: 'iVBORw==',
    browser_tab_close: null,
  });
  useAppStore.setState({
    sessions: [buildStorySession({ id: SESSION_ID, workspaceId: WORKSPACE_ID })],
    sessionSlots: { [SESSION_ID]: [{ key: 'figma_frame', value: URL, enabled: true }] },
    addGoalAttachments: added,
  });
});

afterEach(() => {
  vi.useRealTimers();
  storySpies.tauriInvoke.mockReset();
});

const readFrame = async ({ url = URL, isRetry = false } = {}) => {
  const reading = useAppStore.getState().readFigmaFrame({ sessionId: SESSION_ID, url, isRetry });
  await vi.advanceTimersByTimeAsync(60_000);
  return reading;
};

describe('readFigmaFrame', () => {
  it('reads the frame in the browser, saves its picture and text to the session and is ready', async () => {
    const read = await readFrame();
    expect(read).toEqual({ phase: 'ready', url: URL });
    expect(useAppStore.getState().figmaReads[SESSION_ID]).toEqual({ phase: 'ready', url: URL });
    expect(added).toHaveBeenCalledWith({ type: 'session', id: SESSION_ID }, [
      expect.objectContaining({ fileName: 'figma-frame-AcmeFileKey123-12-34.png' }),
      expect.objectContaining({ fileName: 'figma-frame-AcmeFileKey123-12-34.md' }),
    ]);
  });

  it('asks once when the user is signed out, and does not read again until a retry', async () => {
    page = LOGIN_PAGE;
    const first = await readFrame();
    expect(first).toEqual({ phase: 'blocked', url: URL, reason: 'not_signed_in' });
    await readFrame();
    await readFrame();
    expect(opened).toBe(1);
    expect(added).not.toHaveBeenCalled();
    page = FRAME_PAGE;
    const resumed = await readFrame({ isRetry: true });
    expect(resumed).toEqual({ phase: 'ready', url: URL });
    expect(opened).toBe(2);
    expect(added).toHaveBeenCalledTimes(1);
  });

  it('shares one read between two turns that ask at the same time', async () => {
    const first = useAppStore.getState().readFigmaFrame({ sessionId: SESSION_ID, url: URL });
    const second = useAppStore.getState().readFigmaFrame({ sessionId: SESSION_ID, url: URL });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(await first).toEqual({ phase: 'ready', url: URL });
    expect(await second).toEqual({ phase: 'ready', url: URL });
    expect(opened).toBe(1);
  });

  it('drops the answer of a read whose link was removed while it ran', async () => {
    let release: () => void = () => undefined;
    pageGate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const reading = useAppStore.getState().readFigmaFrame({ sessionId: SESSION_ID, url: URL });
    await vi.advanceTimersByTimeAsync(10);
    useAppStore.getState().clearFigmaRead({ sessionId: SESSION_ID });
    release();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(await reading).toBeNull();
    expect(useAppStore.getState().figmaReads[SESSION_ID]).toBeUndefined();
    expect(added).not.toHaveBeenCalled();
  });

  it('drops the answer of a read for a link that is no longer the linked one', async () => {
    let release: () => void = () => undefined;
    pageGate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const reading = useAppStore.getState().readFigmaFrame({ sessionId: SESSION_ID, url: URL });
    await vi.advanceTimersByTimeAsync(10);
    useAppStore.setState({
      sessionSlots: { [SESSION_ID]: [{ key: 'figma_frame', value: OTHER_URL, enabled: true }] },
    });
    release();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(await reading).toBeNull();
    expect(added).not.toHaveBeenCalled();
  });

  it('is blocked with a save reason, and not ready, when the session cannot keep the files', async () => {
    added.mockRejectedValue(new Error('disk full'));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const read = await readFrame();
    expect(read).toEqual({ phase: 'blocked', url: URL, reason: 'not_saved' });
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('is blocked as unreadable when the session has no workspace to read in', async () => {
    useAppStore.setState({ sessions: [] });
    expect(await readFrame()).toEqual({ phase: 'blocked', url: URL, reason: 'unreadable' });
    expect(opened).toBe(0);
  });
});

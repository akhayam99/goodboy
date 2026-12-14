// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextSessionId, nextWorkspaceId } from '@goodboy/types/testing';
import { resetStorySpies, storySpies, stubStoryInvoke } from '../../../store/storyHarness';
import { readFigmaFrameInBrowser } from './readFigmaFrameInBrowser';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);

const PICTURE = `iVBORw0KGgo${'A'.repeat(8_000)}`;
const SESSION_ID = nextSessionId();
const WORKSPACE_ID = nextWorkspaceId();
const URL = 'https://www.figma.com/design/AcmeFileKey123/Harborline?node-id=12-34';
const TAB_ID = 'tab-figma-read';

const FRAME_PAGE = {
  title: 'Harborline - Figma',
  url: URL,
  text: 'Checkout\nPay now',
  isCut: false,
};
const LOGIN_PAGE = {
  title: 'Log in to Figma',
  url: 'https://www.figma.com/login?redirect_url=%2Fdesign%2FAcmeFileKey123',
  text: 'Log in',
  isCut: false,
};
const NO_ACCESS_PAGE = { ...FRAME_PAGE, text: "You don't have access to this file." };
const LOADING_PAGE = { title: 'Figma', url: URL, text: '', isCut: false };

type Page = typeof FRAME_PAGE;

const closes: string[] = [];
const opens: unknown[] = [];

type StubParams = {
  readonly pages: ReadonlyArray<Page>;
  readonly picture?: string | null;
};

const stubBrowser = ({ pages, picture = PICTURE }: StubParams) => {
  let read = 0;
  stubStoryInvoke({
    browser_tab_open: (args: unknown) => {
      opens.push(args);
      return { id: TAB_ID };
    },
    browser_page_text: () => {
      const page = pages[Math.min(read, pages.length - 1)];
      read += 1;
      return page;
    },
    browser_pick: { doc: 'doc-1', picks: [] },
    browser_element_snapshot: picture,
    browser_tab_close: (args: { readonly args: { readonly tabId: string } }) => {
      closes.push(args.args.tabId);
      return null;
    },
  });
};

const readFrame = ({ isCurrent = () => true }: { readonly isCurrent?: () => boolean } = {}) => {
  const reading = readFigmaFrameInBrowser({
    sessionId: SESSION_ID,
    workspaceId: WORKSPACE_ID,
    url: URL,
    isCurrent,
  });
  void vi.advanceTimersByTimeAsync(60_000);
  return reading;
};

beforeEach(() => {
  resetStorySpies();
  closes.length = 0;
  opens.length = 0;
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});

afterEach(() => {
  vi.useRealTimers();
  storySpies.tauriInvoke.mockReset();
});

describe('readFigmaFrameInBrowser', () => {
  it('opens the frame in a hidden tab of the session and reads its text and picture', async () => {
    stubBrowser({ pages: [LOADING_PAGE, FRAME_PAGE] });
    const reading = await readFrame();
    expect(reading).toEqual({
      kind: 'read',
      text: 'Checkout\nPay now',
      isCut: false,
      imageBase64: PICTURE,
    });
    expect(opens).toEqual([
      expect.objectContaining({
        args: expect.objectContaining({ sessionId: SESSION_ID, url: URL, isShown: false }),
      }),
    ]);
    expect(closes).toEqual([TAB_ID]);
  });

  it('keeps the text when the picture cannot be taken', async () => {
    stubBrowser({ pages: [FRAME_PAGE], picture: null });
    expect(await readFrame()).toMatchObject({ kind: 'read', imageBase64: null });
  });

  it('fails instead of attaching a page the tab moved to while it settled', async () => {
    stubBrowser({ pages: [FRAME_PAGE, LOGIN_PAGE] });
    expect(await readFrame()).toEqual({ kind: 'failed', reason: 'not_signed_in' });
    expect(closes).toEqual([TAB_ID]);
  });

  it('drops a blank picture and keeps the text', async () => {
    stubBrowser({ pages: [FRAME_PAGE], picture: 'iVBORw0KGgoAAAAA' });
    expect(await readFrame()).toMatchObject({ kind: 'read', imageBase64: null });
  });

  it('asks the user to sign in when Figma sends the tab to its login page', async () => {
    stubBrowser({ pages: [LOGIN_PAGE] });
    expect(await readFrame()).toEqual({ kind: 'failed', reason: 'not_signed_in' });
    expect(closes).toEqual([TAB_ID]);
  });

  it('says there is no access when the file is closed to the account', async () => {
    stubBrowser({ pages: [NO_ACCESS_PAGE] });
    expect(await readFrame()).toEqual({ kind: 'failed', reason: 'no_access' });
  });

  it('gives up with a network reason when the page never loads', async () => {
    stubBrowser({ pages: [LOADING_PAGE] });
    expect(await readFrame()).toEqual({ kind: 'failed', reason: 'network' });
    expect(closes).toEqual([TAB_ID]);
  });

  it('stops and closes the tab when the read is no longer the current one', async () => {
    stubBrowser({ pages: [LOADING_PAGE] });
    let isCurrent = true;
    const reading = readFrame({ isCurrent: () => isCurrent });
    isCurrent = false;
    expect(await reading).toEqual({ kind: 'stale' });
    expect(closes).toEqual([TAB_ID]);
  });

  it('fails as unreadable when the tab cannot open', async () => {
    stubStoryInvoke({
      browser_tab_open: () => {
        throw new Error('invalid-address');
      },
    });
    expect(await readFrame()).toEqual({ kind: 'failed', reason: 'unreadable' });
    expect(closes).toEqual([]);
  });
});

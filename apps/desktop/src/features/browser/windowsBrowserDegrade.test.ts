// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextSessionId, nextWorkspaceId } from '@goodboy/types/testing';
import {
  buildStorySession,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../store/storyHarness';
import { DOCK_OPEN } from '../commands/map/dockOpen';
import { destinationPaletteKeyOf } from '../palette/destinationPaletteKeyOf';
import { goToEntries } from '../palette/sources/goToEntries';
import { openBeside } from './openBeside';
import { openSiteInView } from './openSiteInView';
import { openWebLink } from './openWebLink';
import { toggleBrowserDock } from './toggleBrowserDock';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../shared/lib/db', async () =>
  (await import('../../store/storyHarness')).sqliteDbLibModuleMock(),
);

const WORKSPACE_ID = nextWorkspaceId();
const SESSION_ID = nextSessionId();
const URL = 'https://docs.harborline.dev/tax';
const PLAIN = { metaKey: false, ctrlKey: false };
const WINDOWS_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const MAC_UA = 'Macintosh';

const BROWSER_KEY = destinationPaletteKeyOf({ id: 'browser' });

type UrlArgs = { readonly url: string };

let store: StoryStore;
let outside: string[];

const hostCalls = () =>
  storySpies.tauriInvoke.mock.calls.filter(([name]) => String(name).startsWith('browser_tab'));

const paletteKeys = (): ReadonlyArray<string> =>
  goToEntries({ hasWorkspace: true }).map((entry) => entry.key);

const browserPanelRefusal = () =>
  DOCK_OPEN.pre({ args: { tool: 'browser' }, state: store.getState() });

const useUserAgent = (ua: string): void => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(ua);
};

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  outside = [];
  await resetStoryStore();
  store.setState({
    currentWorkspaceId: WORKSPACE_ID,
    currentSessionId: SESSION_ID,
    sessions: [buildStorySession({ id: SESSION_ID, workspaceId: WORKSPACE_ID })],
  });
  stubStoryInvoke({
    browser_tab_rows_list: () => [],
    browser_tab_list: () => [],
    open_url: ({ url }: UrlArgs) => {
      outside = [...outside, url];
      return null;
    },
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('the browser pane on Windows', () => {
  it('sends a plain link with a session to the default browser', async () => {
    useUserAgent(WINDOWS_UA);

    await openWebLink({ sessionId: SESSION_ID, url: URL, event: PLAIN });

    expect(outside).toEqual([URL]);
    expect(hostCalls()).toEqual([]);
    expect(store.getState().drawer).toBeNull();
  });

  it('opens a page beside a session in the default browser instead', async () => {
    useUserAgent(WINDOWS_UA);

    const outcome = await openBeside({
      sessionId: SESSION_ID,
      target: { kind: 'web', url: URL },
    });

    expect(outcome).toBe('opened');
    expect(outside).toEqual([URL]);
    expect(hostCalls()).toEqual([]);
    expect(store.getState().drawer).toBeNull();
  });

  it('says a site opened when Fido sends it to the default browser', async () => {
    useUserAgent(WINDOWS_UA);

    expect(await openSiteInView({ sessionId: SESSION_ID, url: URL })).toBe(true);
    expect(outside).toEqual([URL]);
    expect(hostCalls()).toEqual([]);
  });

  it('fails a local file beside a session without touching the host', async () => {
    useUserAgent(WINDOWS_UA);

    const outcome = await openBeside({
      sessionId: SESSION_ID,
      target: { kind: 'local', path: 'C:\\work\\ledger-core\\index.html' },
      shouldReport: false,
    });

    expect(outcome).toBe('failed');
    expect(outside).toEqual([]);
    expect(hostCalls()).toEqual([]);
  });

  it('never opens the browser dock from the rail or the menu', () => {
    useUserAgent(WINDOWS_UA);

    toggleBrowserDock({ isToggle: true });

    expect(store.getState().drawer).toBeNull();
  });

  it('leaves Browser out of the palette', () => {
    useUserAgent(WINDOWS_UA);

    expect(paletteKeys()).not.toContain(BROWSER_KEY);
  });

  it('refuses the open the browser panel command with a reason', () => {
    useUserAgent(WINDOWS_UA);

    expect(browserPanelRefusal()).toEqual({ reason: "The browser panel isn't on Windows yet." });
  });
});

describe('the browser pane on macOS', () => {
  it('still opens the browser dock', () => {
    useUserAgent(MAC_UA);

    toggleBrowserDock({ isToggle: true });

    expect(store.getState().drawer?.kind).toBe('browser');
  });

  it('keeps Browser in the palette and allows its panel command', () => {
    useUserAgent(MAC_UA);

    expect(paletteKeys()).toContain(BROWSER_KEY);
    expect(browserPanelRefusal()).toBeNull();
  });
});

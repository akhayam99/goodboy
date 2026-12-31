// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { anAgent, nextWorkspaceId } from '@goodboy/types/testing';
import type { AutoDelegation } from '@goodboy/db';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStorySession,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import { READ_ONLY_FACTS } from '../../../__tests__/helpers/lendFixtures';
import type { BrowserTab } from '../../../store/slices/browser/types';
import type { BrowserLendEvent, TabLend } from '../../../store/slices/browser-lend/types';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import {
  registerDelegationDecisionPort,
  type DelegationDecisionPort,
} from '../delegationDecisionPort';
import { aDelegation, aView, FIXTURE_ROOT, FIXTURE_SESSION } from '../testing/autoViewFixtures';
import { LONG_BRIEF } from '../../../app/components/MockScene/scenes/surfaces/browser-start/longBriefs';
import { LeadChatUnderTest } from '../testing/LeadChatUnderTest';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

const SITE = 'https://analytics.acme.test';
const WWW = 'https://www.analytics.acme.test';
const OPEN = 'Open analytics.acme.test';
const WORKSPACE_ID = nextWorkspaceId();

type AskParams = {
  readonly isRestarted?: boolean;
  readonly task?: string;
};

const scoutOf = ({ isRestarted = false, task }: AskParams = {}): AutoDelegation => {
  const base = aDelegation({ key: 'scout', role: 'scout', state: 'awaiting_confirm' });
  return {
    ...base,
    request: {
      ...base.request,
      ...(task !== undefined && { task }),
      browser: { url: `${SITE}/`, site: SITE, ...(isRestarted && { isRestarted }) },
    },
  };
};

const lendOf = (facts: Partial<TabLend> = {}): TabLend => ({
  tabId: 'live-1',
  sessionId: FIXTURE_SESSION,
  origin: SITE,
  lentAt: 1,
  lastRead: null,
  ...READ_ONLY_FACTS,
  canAct: true,
  isReady: false,
  generation: 4,
  ...facts,
});

const hear = (event: Partial<BrowserLendEvent>): void => {
  act(() =>
    store.getState().applyBrowserLendEvent({
      event: { ...lendOf(), state: 'lent', endReason: null, ...event },
    }),
  );
};

type PassParams = {
  readonly ms: number;
};

const pass = ({ ms }: PassParams): void => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};

type RowParams = {
  readonly id: string;
  readonly url: string;
};

const rowOf = ({ id, url }: RowParams): BrowserTab => ({
  id,
  sessionId: FIXTURE_SESSION,
  projectId: null,
  url,
  title: '',
  position: 0,
  createdAt: 1,
  updatedAt: 1,
});

type SaveArgs = { readonly args: { readonly id: string; readonly url: string } };
type OpenArgs = { readonly args: { readonly url: string } };

let store: StoryStore;
let port: ReturnType<typeof vi.fn<DelegationDecisionPort>>;

const callsOf = (command: string) =>
  storySpies.tauriInvoke.mock.calls.filter(([name]) => name === command).map(([, args]) => args);

const renderDock = async ({ isRestarted = false, task }: AskParams = {}): Promise<AutoTreeView> => {
  const view = aView({
    phase: 'waiting',
    delegations: [scoutOf({ isRestarted, ...(task !== undefined && { task }) })],
  });
  store.setState({ autoTreeViews: { [FIXTURE_SESSION]: [view] } });
  render(
    <LeadChatUnderTest
      view={view}
      rootAgent={anAgent({ id: FIXTURE_ROOT })}
      onOpenArtifact={vi.fn()}
    />,
  );
  await screen.findByRole('button', { name: /^(Open|Use) / });
  return view;
};

const pressOpen = async (): Promise<void> => {
  fireEvent.click(screen.getByRole('button', { name: OPEN }));
  await waitFor(() =>
    expect(store.getState().browserStarts[FIXTURE_SESSION]?.step).toBe('waiting'),
  );
};

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  port = vi.fn<DelegationDecisionPort>(async ({ decision }) =>
    decision === 'confirm' ? 'confirmed' : 'declined',
  );
  registerDelegationDecisionPort({ port });
  store.setState({
    currentWorkspaceId: WORKSPACE_ID,
    currentSessionId: FIXTURE_SESSION,
    sessions: [buildStorySession({ id: FIXTURE_SESSION, workspaceId: WORKSPACE_ID })],
    browserSessionTabs: { [FIXTURE_SESSION]: [] },
    loadAutoTrees: async () => undefined,
    loadWorkspaceValue: async () => null,
  });
  stubStoryInvoke({
    browser_tab_row_save: ({ args }: SaveArgs) => rowOf({ id: args.id, url: args.url }),
    browser_tab_open: ({ args }: OpenArgs) => ({
      id: 'live-1',
      sessionId: FIXTURE_SESSION,
      url: args.url,
      title: '',
      state: 'live',
      isShown: false,
      hiddenSinceMs: null,
      openerId: null,
      isPasskeyBlocked: false,
    }),
    browser_tab_lend: () => lendOf(),
    browser_tab_take_back: null,
    browser_tab_close: null,
    browser_tab_reload: null,
  });
});

afterEach(() => {
  cleanup();
  registerDelegationDecisionPort({ port: null });
});

describe('the card of a scout that works in the browser', () => {
  it('opens the page, lends it and starts the scout once the page is ready', async () => {
    await renderDock();
    screen.getByText('Clicks and types, asks before what may send, pay or delete.');
    expect(screen.queryByRole('radio')).toBeNull();

    await pressOpen();
    expect(store.getState().drawer).toMatchObject({
      kind: 'browser',
      sessionId: FIXTURE_SESSION,
    });
    expect(callsOf('browser_tab_lend')).toEqual([
      {
        args: {
          tabId: 'live-1',
          sessionId: FIXTURE_SESSION,
          site: SITE,
          start: 'hand',
          isCovered: false,
        },
      },
    ]);
    expect(port).not.toHaveBeenCalled();

    hear({ isReady: true });
    await waitFor(() =>
      expect(port).toHaveBeenCalledWith({
        delegationId: 'delegation-scout',
        decision: 'confirm',
        tabId: 'live-1',
        site: SITE,
      }),
    );
    expect(port).toHaveBeenCalledOnce();
    await waitFor(() => expect(store.getState().browserStarts).toEqual({}));
  });

  it('says at level 5 what one press covers, and sends the wide yes', async () => {
    store.setState({
      workspaceValues: { [WORKSPACE_ID]: { 'auto.level': JSON.stringify({ defaultLevel: 5 }) } },
    });
    await renderDock();
    screen.getByText(
      'It can click, type, attach files, save and post on analytics.acme.test for this session. It asks before it pays, deletes, merges, shares, signs in or messages people.',
    );

    await pressOpen();
    expect(callsOf('browser_tab_lend')).toEqual([
      {
        args: {
          tabId: 'live-1',
          sessionId: FIXTURE_SESSION,
          site: SITE,
          start: 'hand',
          isCovered: true,
        },
      },
    ]);
  });

  it('offers Retry in place of the yes while the level could not be read', async () => {
    const view = aView({ phase: 'waiting', delegations: [scoutOf()] });
    let answer: () => Promise<string | null> = async () => {
      throw new Error('database is locked');
    };
    store.setState({
      loadWorkspaceValue: () => answer(),
      autoTreeViews: { [FIXTURE_SESSION]: [view] },
    });
    render(
      <LeadChatUnderTest
        view={view}
        rootAgent={anAgent({ id: FIXTURE_ROOT })}
        onOpenArtifact={vi.fn()}
      />,
    );

    const retry = await screen.findByRole('button', { name: 'Retry' });
    screen.getByText("Couldn't read how far the agent goes in the browser. database is locked");
    screen.getByRole('button', { name: 'Not now' });
    expect(screen.queryByRole('button', { name: OPEN })).toBeNull();

    let release: () => void = () => undefined;
    answer = () =>
      new Promise((resolve) => {
        release = () => resolve(null);
      });
    fireEvent.click(retry);
    await screen.findByRole('button', { name: 'Retrying' });
    expect(callsOf('browser_tab_open')).toEqual([]);

    await act(async () => release());
    await screen.findByRole('button', { name: OPEN });
    expect(screen.queryByText(/^Couldn't read/)).toBeNull();

    await pressOpen();
    expect(callsOf('browser_tab_lend')).toMatchObject([{ args: { isCovered: false } }]);
  });

  it('keeps Retry when the level still could not be read', async () => {
    const loadWorkspaceValue = vi.fn(async () => {
      throw new Error('database is locked');
    });
    const view = aView({ phase: 'waiting', delegations: [scoutOf()] });
    store.setState({ loadWorkspaceValue, autoTreeViews: { [FIXTURE_SESSION]: [view] } });
    render(
      <LeadChatUnderTest
        view={view}
        rootAgent={anAgent({ id: FIXTURE_ROOT })}
        onOpenArtifact={vi.fn()}
      />,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));

    await waitFor(() => expect(loadWorkspaceValue).toHaveBeenCalledTimes(2));
    await screen.findByRole('button', { name: 'Retry' });
    expect(callsOf('browser_tab_lend')).toEqual([]);
  });

  it('sends the narrow yes when the level goes down while the page opens', async () => {
    const setLevel = (defaultLevel: number): void =>
      store.setState({
        workspaceValues: { [WORKSPACE_ID]: { 'auto.level': JSON.stringify({ defaultLevel }) } },
      });
    setLevel(5);
    await renderDock();
    const button = screen.getByRole('button', { name: OPEN });
    fireEvent.click(button);
    act(() => setLevel(3));

    await waitFor(() => expect(callsOf('browser_tab_lend')).toHaveLength(1));
    expect(callsOf('browser_tab_lend')).toMatchObject([{ args: { isCovered: false } }]);
  });

  it('tries again with the level of now after a start that failed', async () => {
    const setLevel = (defaultLevel: number): void =>
      store.setState({
        workspaceValues: { [WORKSPACE_ID]: { 'auto.level': JSON.stringify({ defaultLevel }) } },
      });
    setLevel(5);
    port.mockRejectedValueOnce(new Error('database is locked'));
    await renderDock();
    await pressOpen();
    hear({ isReady: true });
    await screen.findByText(/database is locked/);
    act(() => setLevel(3));
    stubStoryInvoke({ browser_tab_lend: () => lendOf({ isReady: true }) });
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => expect(port).toHaveBeenCalledTimes(2));
    expect(callsOf('browser_tab_lend')).toMatchObject([
      { args: { isCovered: true } },
      { args: { isCovered: false } },
    ]);
  });

  it('keeps the yes the card showed when the level goes up while the page loads', async () => {
    await renderDock();
    await pressOpen();
    hear({ isAway: true, place: WWW });
    act(() =>
      store.setState({
        workspaceValues: { [WORKSPACE_ID]: { 'auto.level': JSON.stringify({ defaultLevel: 5 }) } },
      }),
    );
    screen.getByText('Clicks and types, asks before what may send, pay or delete.');
  });

  it('shows a goal and short steps of a long brief, and the whole brief on a press', async () => {
    await renderDock({ task: LONG_BRIEF });
    const card = screen.getByRole('group', { name: 'Open analytics.acme.test?' });
    const limits = /use only the browser commands as offered/;

    within(card).getByText(
      'Add the top pages of last week to the description of the refunds report',
    );
    expect(within(card).getAllByRole('listitem')).toHaveLength(5);
    expect(card.textContent).not.toMatch(limits);

    fireEvent.click(within(card).getByRole('button', { name: 'Show the full brief' }));
    expect(card.textContent).toMatch(limits);
    within(card).getByRole('button', { name: OPEN });
    within(card).getByRole('button', { name: 'Not now' });
    expect(port).not.toHaveBeenCalled();

    fireEvent.click(within(card).getByRole('button', { name: 'Hide the full brief' }));
    await waitFor(() => expect(card.textContent).not.toMatch(limits));
  });

  it('opens one page for two clicks', async () => {
    await renderDock();
    const button = screen.getByRole('button', { name: OPEN });
    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() => expect(callsOf('browser_tab_lend')).toHaveLength(1));
    expect(callsOf('browser_tab_open')).toHaveLength(1);
  });

  it('starts nothing while signed out and goes on by itself after the sign in', async () => {
    await renderDock();
    await pressOpen();
    hear({ isAway: true, isAtSignIn: true });

    screen.getByText('Sign in, or open another page of this site');
    screen.getByRole('button', { name: 'Not now' });
    expect(screen.queryByRole('button', { name: OPEN })).toBeNull();
    hear({ isAway: false, isAtSignIn: true });
    screen.getByText('Sign in, or open another page of this site');
    expect(port).not.toHaveBeenCalled();

    hear({ isReady: true });
    await waitFor(() => expect(port).toHaveBeenCalledOnce());
  });

  it('says which site opened instead and uses it only after a click', async () => {
    await renderDock();
    await pressOpen();
    hear({ isAway: true });
    expect(screen.queryByText('Sign in, or open another page of this site')).toBeNull();
    expect(screen.queryByText(/ opened /)).toBeNull();

    hear({ isAway: true, place: WWW });
    screen.getByText('analytics.acme.test opened www.analytics.acme.test');
    expect(callsOf('browser_tab_lend')).toHaveLength(1);
    expect(port).not.toHaveBeenCalled();

    stubStoryInvoke({
      browser_tab_lend: () => {
        const next = lendOf({ origin: WWW, generation: 5 });
        const { applyBrowserLendEvent } = store.getState();
        applyBrowserLendEvent({ event: { ...lendOf(), state: 'ended', endReason: 'taken' } });
        applyBrowserLendEvent({ event: { ...next, state: 'lent', endReason: null } });
        return next;
      },
    });
    const use = screen.getByRole('button', { name: 'Use www.analytics.acme.test' });
    fireEvent.click(use);
    fireEvent.click(use);
    await waitFor(() =>
      expect(store.getState().browserStarts[FIXTURE_SESSION]).toMatchObject({
        step: 'waiting',
        site: WWW,
      }),
    );
    expect(callsOf('browser_tab_lend')).toHaveLength(2);
    expect(callsOf('browser_tab_lend')[1]).toEqual({
      args: {
        tabId: 'live-1',
        sessionId: FIXTURE_SESSION,
        site: WWW,
        start: 'hand',
        isCovered: false,
      },
    });
    expect(callsOf('browser_tab_open')).toHaveLength(1);

    hear({ origin: WWW, generation: 5, isReady: true });
    await waitFor(() =>
      expect(port).toHaveBeenCalledWith({
        delegationId: 'delegation-scout',
        decision: 'confirm',
        tabId: 'live-1',
        site: WWW,
      }),
    );
  });

  it('uses nothing when the tab moved on after the person read the site', async () => {
    await renderDock();
    await pressOpen();
    hear({ isAway: true, place: 'https://northwind.test' });
    await act(() =>
      store.getState().moveBrowserStart({
        sessionId: FIXTURE_SESSION,
        delegationId: 'delegation-scout',
        site: WWW,
      }),
    );
    expect(callsOf('browser_tab_lend')).toHaveLength(1);
    expect(store.getState().browserStarts[FIXTURE_SESSION]?.step).toBe('waiting');
  });

  it('keeps the site the person chose when the start fails and is tried again', async () => {
    await renderDock();
    await pressOpen();
    hear({ isAway: true, place: WWW });
    stubStoryInvoke({
      browser_tab_lend: () => {
        throw { kind: 'failed', message: 'tab-gone' };
      },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Use www.analytics.acme.test' }));
    const retry = await screen.findByRole('button', { name: 'Retry' });

    stubStoryInvoke({
      browser_tab_lend: () => lendOf({ origin: WWW, generation: 5, isReady: true }),
    });
    fireEvent.click(retry);
    await waitFor(() => expect(port).toHaveBeenCalledWith(expect.objectContaining({ site: WWW })));
  });

  it('says a page is not secure and goes back to the first site on Retry', async () => {
    await renderDock();
    await pressOpen();
    hear({ isAway: true, place: WWW });
    stubStoryInvoke({
      browser_tab_lend: () => lendOf({ origin: WWW, generation: 5, isAway: true }),
    });
    fireEvent.click(screen.getByRole('button', { name: 'Use www.analytics.acme.test' }));
    await waitFor(() =>
      expect(store.getState().browserStarts[FIXTURE_SESSION]).toMatchObject({
        step: 'waiting',
        site: WWW,
      }),
    );
    hear({ origin: WWW, generation: 5, isAway: true, isInsecure: true });
    screen.getByText("This page isn't secure, so the agent can't work here.");
    screen.getByRole('button', { name: 'Not now' });
    expect(screen.queryByRole('button', { name: /^Use / })).toBeNull();

    stubStoryInvoke({
      browser_tab_take_back: null,
      browser_tab_navigate: null,
      browser_tab_lend: () => lendOf({ generation: 6, isAway: true }),
    });
    const retry = screen.getByRole('button', { name: 'Retry' });
    fireEvent.click(retry);
    fireEvent.click(retry);
    await waitFor(() =>
      expect(store.getState().browserStarts[FIXTURE_SESSION]).toMatchObject({
        step: 'waiting',
        site: SITE,
      }),
    );
    expect(callsOf('browser_tab_navigate')).toEqual([
      { args: { tabId: 'live-1', url: `${SITE}/` } },
    ]);
    expect(callsOf('browser_tab_lend')).toHaveLength(3);
    expect(callsOf('browser_tab_lend')[2]).toEqual({
      args: {
        tabId: 'live-1',
        sessionId: FIXTURE_SESSION,
        site: SITE,
        start: 'hand',
        isCovered: false,
      },
    });
    expect(callsOf('browser_tab_open')).toHaveLength(1);
    expect(screen.queryByText(/isn't secure/)).toBeNull();

    hear({ generation: 6, isReady: true });
    await waitFor(() =>
      expect(port).toHaveBeenCalledWith(expect.objectContaining({ tabId: 'live-1', site: SITE })),
    );
  });

  it('keeps the card with Retry when the way back to the first site fails', async () => {
    await renderDock();
    await pressOpen();
    hear({ isAway: true, isInsecure: true });
    stubStoryInvoke({
      browser_tab_take_back: null,
      browser_tab_navigate: () => {
        throw { kind: 'failed', message: 'tab-gone' };
      },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await screen.findByText('This tab closed. Open the page again.');
    screen.getByRole('button', { name: 'Retry' });
    expect(callsOf('browser_tab_lend')).toHaveLength(1);
    expect(port).not.toHaveBeenCalled();
  });

  it('starts nothing when declined on the way back to the first site', async () => {
    await renderDock();
    await pressOpen();
    hear({ isAway: true, isInsecure: true });
    let land = (): void => undefined;
    stubStoryInvoke({
      browser_tab_take_back: null,
      browser_tab_navigate: () =>
        new Promise<null>((resolve) => {
          land = () => resolve(null);
        }),
    });
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(callsOf('browser_tab_navigate')).toHaveLength(1));
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    await waitFor(() => expect(store.getState().browserStarts).toEqual({}));
    await act(async () => land());

    expect(callsOf('browser_tab_lend')).toHaveLength(1);
    expect(port).toHaveBeenCalledOnce();
    expect(port).toHaveBeenCalledWith({ delegationId: 'delegation-scout', decision: 'decline' });
  });

  it('stops the start before it says no, so the no is the last word', async () => {
    await renderDock();
    await pressOpen();
    let startsAtNo: unknown = null;
    port.mockImplementation(async () => {
      startsAtNo = store.getState().browserStarts;
      return 'declined';
    });
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));

    await waitFor(() => expect(startsAtNo).toEqual({}));
    expect(callsOf('browser_tab_take_back')).toHaveLength(1);
  });

  it('says the page is still loading after 20 seconds and loads it again on Retry', async () => {
    await renderDock();
    await pressOpen();
    vi.useFakeTimers();
    try {
      hear({ isAtSignIn: true });
      pass({ ms: 30_000 });
      expect(screen.queryByText('The page is still loading')).toBeNull();

      hear({ isAtSignIn: false });
      pass({ ms: 19_900 });
      expect(screen.queryByText('The page is still loading')).toBeNull();
      pass({ ms: 200 });
      screen.getByText('The page is still loading');

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
        await Promise.resolve();
      });
      expect(callsOf('browser_tab_reload')).toEqual([{ args: { tabId: 'live-1' } }]);
      expect(screen.queryByText('The page is still loading')).toBeNull();
      pass({ ms: 20_100 });
      screen.getByText('The page is still loading');
    } finally {
      vi.useRealTimers();
    }
    hear({ isReady: true });
    await waitFor(() => expect(port).toHaveBeenCalledOnce());
  });

  it('writes a long host whole on the card and on the button', async () => {
    const long = `https://www.${'reports-and-analytics.'.repeat(4)}acme.test`;
    await renderDock();
    await pressOpen();
    hear({ isAway: true, place: long });
    screen.getByText(`analytics.acme.test opened ${new URL(long).host}`);
    screen.getByRole('button', { name: `Use ${new URL(long).host}` });
  });

  it('keeps the card with Retry when the page does not open', async () => {
    stubStoryInvoke({
      browser_tab_open: () => {
        throw { kind: 'refused', message: 'tab-gone' };
      },
    });
    await renderDock();
    fireEvent.click(screen.getByRole('button', { name: OPEN }));

    await screen.findByRole('button', { name: 'Retry' });
    expect(port).not.toHaveBeenCalled();
    expect(callsOf('browser_tab_lend')).toHaveLength(0);
  });

  it('keeps the card with Retry when the start fails and retries on the same tab', async () => {
    port.mockRejectedValueOnce(new Error('database is locked'));
    await renderDock();
    await pressOpen();
    hear({ isReady: true });

    await screen.findByText(/database is locked/);
    stubStoryInvoke({ browser_tab_lend: () => lendOf({ isReady: true }) });
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => expect(port).toHaveBeenCalledTimes(2));
    expect(callsOf('browser_tab_open')).toHaveLength(1);
  });

  it('puts the first card back when the tab closes or is taken back', async () => {
    await renderDock();
    await pressOpen();
    hear({ state: 'ended', endReason: 'closed' });
    act(() =>
      store.setState({
        browserSessionTabs: { [FIXTURE_SESSION]: [] },
        browserLiveTabs: {},
      }),
    );
    screen.getByRole('button', { name: OPEN });
    expect(store.getState().browserStarts).toEqual({});

    await pressOpen();
    hear({ state: 'ended', endReason: 'taken' });
    screen.getByRole('button', { name: 'Use the analytics.acme.test tab' });
    expect(store.getState().browserStarts).toEqual({});
    expect(port).not.toHaveBeenCalled();
  });

  it('drops a late ready of an old lend', async () => {
    await renderDock();
    await pressOpen();
    hear({ isReady: true, generation: 3 });

    expect(store.getState().browserLends[FIXTURE_SESSION]?.['live-1']?.generation).toBe(4);
    expect(port).not.toHaveBeenCalled();
    expect(store.getState().browserStarts[FIXTURE_SESSION]?.step).toBe('waiting');
  });

  it('gives the tab back when another window started it first', async () => {
    port.mockResolvedValue('lost');
    await renderDock();
    await pressOpen();
    hear({ isReady: true });

    await waitFor(() => expect(callsOf('browser_tab_take_back')).toHaveLength(1));
    expect(store.getState().browserStarts).toEqual({});
  });

  it('uses the tab that is already on the site and never reloads it', async () => {
    store.setState({
      browserSessionTabs: {
        [FIXTURE_SESSION]: [
          rowOf({ id: 'docs', url: 'https://docs.acme.test/' }),
          rowOf({ id: 'first', url: `${SITE}/home` }),
          rowOf({ id: 'shown', url: `${SITE}/reports` }),
        ],
      },
      browserActiveTab: { [FIXTURE_SESSION]: 'shown' },
      browserLiveTabs: { [FIXTURE_SESSION]: { first: 'live-8', shown: 'live-9' } },
    });
    stubStoryInvoke({
      browser_tab_lend: () => lendOf({ tabId: 'live-9', isReady: true }),
    });
    await renderDock();
    fireEvent.click(screen.getByRole('button', { name: 'Use the analytics.acme.test tab' }));

    await waitFor(() =>
      expect(port).toHaveBeenCalledWith(expect.objectContaining({ tabId: 'live-9' })),
    );
    expect(callsOf('browser_tab_open')).toHaveLength(0);
  });

  it('declines while it waits and gives the tab back', async () => {
    await renderDock();
    await pressOpen();
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));

    await waitFor(() => expect(callsOf('browser_tab_take_back')).toHaveLength(1));
    expect(port).toHaveBeenCalledWith({ delegationId: 'delegation-scout', decision: 'decline' });
    expect(store.getState().browserStarts).toEqual({});
  });

  it('says Goodboy restarted and offers the page again', async () => {
    await renderDock({ isRestarted: true });

    screen.getByText('Goodboy restarted');
    screen.getByRole('button', { name: `${OPEN} again` });
  });

  it('drops the wait when the card is retired and frees the tab when the Lead is over', async () => {
    const view = await renderDock();
    await pressOpen();
    store.setState({
      autoTreeViews: {
        [FIXTURE_SESSION]: [{ ...view, delegations: [{ ...scoutOf(), state: 'settled' }] }],
      },
    });
    act(() => store.getState().followBrowserWork({ sessionId: FIXTURE_SESSION }));
    await waitFor(() => expect(callsOf('browser_tab_take_back')).toHaveLength(1));
    expect(store.getState().browserStarts).toEqual({});

    hear({ isReady: true, generation: 5 });
    expect(port).not.toHaveBeenCalled();
    act(() => store.getState().followBrowserWork({ sessionId: FIXTURE_SESSION }));
    expect(callsOf('browser_tab_take_back')).toHaveLength(1);
    store.setState({
      autoTreeViews: { [FIXTURE_SESSION]: [{ ...view, tree: { ...view.tree, phase: 'stopped' } }] },
    });
    act(() => store.getState().followBrowserWork({ sessionId: FIXTURE_SESSION }));
    await waitFor(() => expect(callsOf('browser_tab_take_back')).toHaveLength(2));
  });
});

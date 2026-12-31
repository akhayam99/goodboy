// @vitest-environment node
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextSessionId } from '@goodboy/types/testing';
import {
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../storyHarness';
import { READ_ONLY_FACTS } from '../../../__tests__/helpers/lendFixtures';
import type { BrowserLendEvent, TabLend } from './types';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).sqliteDbLibModuleMock(),
);

const SESSION = nextSessionId();
const OTHER = nextSessionId();
const ORIGIN = 'http://localhost:5173';

const lendOf = ({
  tabId,
  sessionId,
}: {
  readonly tabId: string;
  readonly sessionId: typeof SESSION;
}): TabLend => ({
  tabId,
  sessionId,
  origin: ORIGIN,
  lentAt: 1,
  lastRead: null,
  ...READ_ONLY_FACTS,
});

const eventOf = (event: Partial<BrowserLendEvent>): BrowserLendEvent => ({
  tabId: 'live-1',
  sessionId: SESSION,
  origin: ORIGIN,
  state: 'lent',
  endReason: null,
  lastRead: null,
  ...READ_ONLY_FACTS,
  ...event,
});

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

describe('the browser lend slice', () => {
  it('loads the lends of one session and leaves the others alone', async () => {
    stubStoryInvoke({ browser_tab_lends: [lendOf({ tabId: 'live-1', sessionId: SESSION })] });

    await store.getState().loadBrowserLends({ sessionId: SESSION });

    expect(Object.keys(store.getState().browserLends)).toEqual([SESSION]);
    expect(store.getState().browserLends[SESSION]?.['live-1']).toBeDefined();
  });

  it('applies a lend only after the command answered, and keeps the state when it is refused', async () => {
    stubStoryInvoke({
      browser_tab_lend: () => {
        throw { kind: 'refused', message: 'lend_unavailable' };
      },
    });

    const outcome = await store.getState().lendBrowserTab({
      tabId: 'live-1',
      sessionId: SESSION,
      site: ORIGIN,
      start: 'hand',
      isCovered: true,
    });

    expect(outcome.kind).toBe('refused');
    expect(store.getState().browserLends).toEqual({});
  });

  it('drops the answer of a lend that an event overtook', async () => {
    let answer: (lend: TabLend) => void = () => undefined;
    stubStoryInvoke({
      browser_tab_lend: () =>
        new Promise<TabLend>((resolve) => {
          answer = resolve;
        }),
    });

    const pending = store.getState().lendBrowserTab({
      tabId: 'live-1',
      sessionId: SESSION,
      site: ORIGIN,
      start: 'hand',
      isCovered: true,
    });
    store
      .getState()
      .applyBrowserLendEvent({ event: eventOf({ state: 'ended', endReason: 'closed' }) });
    answer(lendOf({ tabId: 'live-1', sessionId: SESSION }));

    expect((await pending).kind).toBe('stale');
    expect(store.getState().browserLends).toEqual({});
  });

  it('drops the lend on every end and leaves the lend of another session', () => {
    store
      .getState()
      .applyBrowserLendEvent({ event: eventOf({ tabId: 'live-9', sessionId: OTHER }) });

    for (const endReason of ['taken', 'closed', 'session', 'window'] as const) {
      store.getState().applyBrowserLendEvent({ event: eventOf({}) });
      expect(store.getState().browserLends[SESSION]?.['live-1']).toBeDefined();
      store.getState().applyBrowserLendEvent({ event: eventOf({ state: 'ended', endReason }) });
      expect(store.getState().browserLends[SESSION]).toBeUndefined();
    }

    expect(store.getState().browserLends[OTHER]?.['live-9']).toBeDefined();
  });

  it('takes a lend back through the host', async () => {
    stubStoryInvoke({ browser_tab_take_back: null });
    store.getState().applyBrowserLendEvent({ event: eventOf({}) });

    const outcome = await store
      .getState()
      .takeBackBrowserTab({ tabId: 'live-1', sessionId: SESSION });

    expect(outcome.kind).toBe('done');
    expect(store.getState().browserLends).toEqual({});
  });

  it('keeps the newer act when the lend answer arrives after an act event', async () => {
    let answer: (lend: TabLend) => void = () => undefined;
    stubStoryInvoke({
      browser_tab_lend: () =>
        new Promise<TabLend>((resolve) => {
          answer = resolve;
        }),
    });
    const lastAct = { at: 9, kind: 'click', label: 'Open filters', text: null } as const;

    const pending = store.getState().lendBrowserTab({
      tabId: 'live-1',
      sessionId: SESSION,
      site: ORIGIN,
      start: 'hand',
      isCovered: true,
    });
    store.getState().applyBrowserLendEvent({ event: eventOf({ lastAct }) });
    answer(lendOf({ tabId: 'live-1', sessionId: SESSION }));

    expect((await pending).kind).toBe('done');
    expect(store.getState().browserLends[SESSION]?.['live-1']?.lastAct).toEqual(lastAct);
  });

  it('stays ready when the ready event lands before the older answer of the lend', async () => {
    let answer: (lend: TabLend) => void = () => undefined;
    stubStoryInvoke({
      browser_tab_lend: () =>
        new Promise<TabLend>((resolve) => {
          answer = resolve;
        }),
    });

    const pending = store.getState().lendBrowserTab({
      tabId: 'live-1',
      sessionId: SESSION,
      site: ORIGIN,
      start: 'hand',
      isCovered: true,
    });
    store
      .getState()
      .applyBrowserLendEvent({ event: eventOf({ canAct: true, isReady: true, generation: 2 }) });
    answer({
      ...lendOf({ tabId: 'live-1', sessionId: SESSION }),
      canAct: true,
      isReady: false,
      generation: 2,
    });

    expect((await pending).kind).toBe('done');
    expect(store.getState().browserLends[SESSION]?.['live-1']?.isReady).toBe(true);
  });

  it('takes the answer of a new lend over a late event of the lend before it', async () => {
    let answer: (lend: TabLend) => void = () => undefined;
    stubStoryInvoke({
      browser_tab_lend: () =>
        new Promise<TabLend>((resolve) => {
          answer = resolve;
        }),
    });

    const pending = store.getState().lendBrowserTab({
      tabId: 'live-1',
      sessionId: SESSION,
      site: ORIGIN,
      start: 'hand',
      isCovered: true,
    });
    store.getState().applyBrowserLendEvent({ event: eventOf({ isReady: true, generation: 1 }) });
    answer({ ...lendOf({ tabId: 'live-1', sessionId: SESSION }), isReady: false, generation: 2 });
    await pending;

    expect(store.getState().browserLends[SESSION]?.['live-1']).toMatchObject({
      generation: 2,
      isReady: false,
    });
  });

  it('keeps what an event said when an older load of the same session lands after a load of another', async () => {
    const answers = new Map<string, (lends: ReadonlyArray<TabLend>) => void>();
    stubStoryInvoke({
      browser_tab_lends: ({ args }: { readonly args: { readonly sessionId: string } }) =>
        new Promise<ReadonlyArray<TabLend>>((resolve) => {
          answers.set(args.sessionId, resolve);
        }),
    });

    const loadA = store.getState().loadBrowserLends({ sessionId: SESSION });
    store
      .getState()
      .applyBrowserLendEvent({ event: eventOf({ state: 'ended', endReason: 'closed' }) });
    const loadB = store.getState().loadBrowserLends({ sessionId: OTHER });
    answers.get(SESSION)?.([lendOf({ tabId: 'live-1', sessionId: SESSION })]);
    await loadA;
    answers.get(OTHER)?.([]);
    await loadB;

    expect(store.getState().browserLends[SESSION]).toBeUndefined();
  });

  it('settles a take back as refused when a lent event arrives while it waits', async () => {
    let refuse: () => void = () => undefined;
    stubStoryInvoke({
      browser_tab_take_back: () =>
        new Promise<null>((_resolve, reject) => {
          refuse = () => reject({ kind: 'refused', message: 'tab-gone' });
        }),
    });
    store.getState().applyBrowserLendEvent({ event: eventOf({}) });

    const pending = store.getState().takeBackBrowserTab({ tabId: 'live-1', sessionId: SESSION });
    store.getState().applyBrowserLendEvent({
      event: eventOf({ lastRead: { at: 5, what: 'page', role: 'scout' } }),
    });
    refuse();

    const outcome = await pending;
    expect(outcome.kind).toBe('refused');
    expect(store.getState().browserLends[SESSION]?.['live-1']).toBeDefined();
  });

  it('settles a take back as done when the ended taken event of that tab lands before the answer', async () => {
    let answer: () => void = () => undefined;
    stubStoryInvoke({
      browser_tab_take_back: () =>
        new Promise<null>((resolve) => {
          answer = () => resolve(null);
        }),
    });
    store.getState().applyBrowserLendEvent({ event: eventOf({}) });

    const pending = store.getState().takeBackBrowserTab({ tabId: 'live-1', sessionId: SESSION });
    store
      .getState()
      .applyBrowserLendEvent({ event: eventOf({ state: 'ended', endReason: 'taken' }) });
    answer();

    expect((await pending).kind).toBe('done');
    expect(store.getState().browserLends).toEqual({});
  });

  it('still settles a take back as stale when another end overtakes it', async () => {
    let answer: () => void = () => undefined;
    stubStoryInvoke({
      browser_tab_take_back: () =>
        new Promise<null>((resolve) => {
          answer = () => resolve(null);
        }),
    });
    store.getState().applyBrowserLendEvent({ event: eventOf({}) });

    const pending = store.getState().takeBackBrowserTab({ tabId: 'live-1', sessionId: SESSION });
    store
      .getState()
      .applyBrowserLendEvent({ event: eventOf({ state: 'ended', endReason: 'closed' }) });
    answer();

    expect((await pending).kind).toBe('stale');
  });

  it('still settles a take back as stale when a taken event of another tab lands first', async () => {
    let answer: () => void = () => undefined;
    stubStoryInvoke({
      browser_tab_take_back: () =>
        new Promise<null>((resolve) => {
          answer = () => resolve(null);
        }),
    });
    store.getState().applyBrowserLendEvent({ event: eventOf({}) });

    const pending = store.getState().takeBackBrowserTab({ tabId: 'live-1', sessionId: SESSION });
    store.getState().applyBrowserLendEvent({
      event: eventOf({ tabId: 'live-2', state: 'ended', endReason: 'taken' }),
    });
    store
      .getState()
      .applyBrowserLendEvent({ event: eventOf({ state: 'ended', endReason: 'window' }) });
    answer();

    expect((await pending).kind).toBe('stale');
  });
});

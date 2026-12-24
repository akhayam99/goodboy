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
import type { BrowserLendAsk, BrowserLendEvent, TabLend } from './types';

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
const ORIGIN = 'https://acme.test';

const ASK: BrowserLendAsk = {
  id: 'ask-1',
  kind: 'click',
  label: 'Send invoice',
  text: null,
  askedAt: 10,
  also: null,
  to: null,
  moreFields: 0,
  fields: [{ label: 'Customer', value: 'Northwind' }],
};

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

const lendOf = (lend: Partial<TabLend>): TabLend => ({
  tabId: 'live-1',
  sessionId: SESSION,
  origin: ORIGIN,
  lentAt: 1,
  lastRead: null,
  ...READ_ONLY_FACTS,
  ...lend,
});

const entry = (store: StoryStore) => store.getState().browserLends[SESSION]?.['live-1'];

const ANSWER = { tabId: 'live-1', sessionId: SESSION, askId: 'ask-1' };

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

describe('letting a lent tab act', () => {
  it('turns the act right on only after the host answered', async () => {
    let answer: (lend: TabLend) => void = () => undefined;
    stubStoryInvoke({
      browser_tab_let_act: () =>
        new Promise<TabLend>((resolve) => {
          answer = resolve;
        }),
    });
    store.getState().applyBrowserLendEvent({ event: eventOf({}) });

    const pending = store.getState().letBrowserTabAct({ tabId: 'live-1', sessionId: SESSION });
    expect(entry(store)?.canAct).toBe(false);
    answer(lendOf({ canAct: true }));

    expect((await pending).kind).toBe('done');
    expect(entry(store)?.canAct).toBe(true);
  });

  it('keeps read only and reports the refusal when the host refuses', async () => {
    stubStoryInvoke({
      browser_tab_let_act: () => {
        throw { kind: 'refused', message: 'act_unsupported' };
      },
    });
    store.getState().applyBrowserLendEvent({ event: eventOf({}) });

    const outcome = await store
      .getState()
      .letBrowserTabAct({ tabId: 'live-1', sessionId: SESSION });

    expect(outcome.kind).toBe('refused');
    expect(entry(store)?.canAct).toBe(false);
  });

  it('keeps an ask that arrived while the grant was on its way back', async () => {
    let answer: (lend: TabLend) => void = () => undefined;
    stubStoryInvoke({
      browser_tab_let_act: () =>
        new Promise<TabLend>((resolve) => {
          answer = resolve;
        }),
    });
    store.getState().applyBrowserLendEvent({ event: eventOf({}) });

    const pending = store.getState().letBrowserTabAct({ tabId: 'live-1', sessionId: SESSION });
    store.getState().applyBrowserLendEvent({
      event: eventOf({ canAct: true, ask: ASK, isAtSignIn: true }),
    });
    answer(lendOf({ canAct: true }));

    expect((await pending).kind).toBe('done');
    expect(entry(store)?.ask?.id).toBe('ask-1');
    expect(entry(store)?.isAtSignIn).toBe(true);
    expect(entry(store)?.canAct).toBe(true);
  });

  it('keeps a lend that is away and wakes it under the same generation', () => {
    const away = { canAct: true, isAway: true, isReady: false, generation: 4 };
    store.getState().applyBrowserLendEvent({ event: eventOf(away) });
    expect(entry(store)).toMatchObject({ state: 'lent', ...away });

    const back = { ...away, isAway: false, isReady: true };
    store.getState().applyBrowserLendEvent({ event: eventOf(back) });
    expect(entry(store)).toMatchObject({ state: 'lent', ...back });
  });

  it('counts two presses as one', async () => {
    const calls: Array<number> = [];
    let answer: (lend: TabLend) => void = () => undefined;
    stubStoryInvoke({
      browser_tab_let_act: () => {
        calls.push(1);
        return new Promise<TabLend>((resolve) => {
          answer = resolve;
        });
      },
    });
    store.getState().applyBrowserLendEvent({ event: eventOf({}) });

    const first = store.getState().letBrowserTabAct({ tabId: 'live-1', sessionId: SESSION });
    const second = await store.getState().letBrowserTabAct({ tabId: 'live-1', sessionId: SESSION });
    answer(lendOf({ canAct: true }));

    expect(second.kind).toBe('stale');
    expect((await first).kind).toBe('done');
    expect(calls).toHaveLength(1);
  });
});

describe('an event with act facts', () => {
  it('shows the ask and the last act of an event', () => {
    store.getState().applyBrowserLendEvent({
      event: eventOf({
        canAct: true,
        ask: ASK,
        lastAct: { at: 5, kind: 'type', label: 'Customer', text: 'Northwind 42' },
      }),
    });

    expect(entry(store)?.ask).toEqual(ASK);
    expect(entry(store)?.lastAct?.text).toBe('Northwind 42');
  });

  it('clears the ask when an event says the turn ended and keeps the right', () => {
    store.getState().applyBrowserLendEvent({ event: eventOf({ canAct: true, ask: ASK }) });
    store.getState().applyBrowserLendEvent({
      event: eventOf({ canAct: true, ask: null, askEnd: 'turnEnded' }),
    });

    expect(entry(store)?.ask).toBeNull();
    expect(entry(store)?.askEnd).toBe('turnEnded');
    expect(entry(store)?.canAct).toBe(true);
  });

  it('keeps the newer act when an older one arrives later', () => {
    store.getState().applyBrowserLendEvent({
      event: eventOf({ lastAct: { at: 9, kind: 'click', label: 'Open filters', text: null } }),
    });
    store.getState().applyBrowserLendEvent({
      event: eventOf({ lastAct: { at: 4, kind: 'scroll', label: 'the page', text: null } }),
    });

    expect(entry(store)?.lastAct?.label).toBe('Open filters');
  });
});

describe('answering an ask', () => {
  it('drops the ask only after the host took the answer', async () => {
    let answer: () => void = () => undefined;
    stubStoryInvoke({
      browser_act_answer: () =>
        new Promise<null>((resolve) => {
          answer = () => resolve(null);
        }),
    });
    store.getState().applyBrowserLendEvent({ event: eventOf({ canAct: true, ask: ASK }) });

    const pending = store.getState().answerBrowserAsk({ ...ANSWER, isAllowed: true });
    expect(entry(store)?.ask?.id).toBe('ask-1');
    answer();

    expect((await pending).kind).toBe('done');
    expect(entry(store)?.ask).toBeNull();
  });

  it('keeps the ask and reports the refusal when the host says no', async () => {
    stubStoryInvoke({
      browser_act_answer: () => {
        throw { kind: 'refused', message: 'ask_gone' };
      },
    });
    store.getState().applyBrowserLendEvent({ event: eventOf({ canAct: true, ask: ASK }) });

    const outcome = await store.getState().answerBrowserAsk({ ...ANSWER, isAllowed: true });

    expect(outcome.kind).toBe('refused');
    expect(entry(store)?.ask?.id).toBe('ask-1');
  });

  it('counts two presses as one', async () => {
    const calls: Array<number> = [];
    let answer: () => void = () => undefined;
    stubStoryInvoke({
      browser_act_answer: () => {
        calls.push(1);
        return new Promise<null>((resolve) => {
          answer = () => resolve(null);
        });
      },
    });
    store.getState().applyBrowserLendEvent({ event: eventOf({ canAct: true, ask: ASK }) });

    const first = store.getState().answerBrowserAsk({ ...ANSWER, isAllowed: true });
    const second = await store.getState().answerBrowserAsk({ ...ANSWER, isAllowed: false });
    answer();

    expect(second.kind).toBe('stale');
    expect((await first).kind).toBe('done');
    expect(calls).toHaveLength(1);
  });

  it('drops a late answer for an ask that an event already replaced', async () => {
    let answer: () => void = () => undefined;
    stubStoryInvoke({
      browser_act_answer: () =>
        new Promise<null>((resolve) => {
          answer = () => resolve(null);
        }),
    });
    store.getState().applyBrowserLendEvent({ event: eventOf({ canAct: true, ask: ASK }) });

    const pending = store.getState().answerBrowserAsk({ ...ANSWER, isAllowed: true });
    store.getState().applyBrowserLendEvent({
      event: eventOf({ canAct: true, ask: { ...ASK, id: 'ask-2', label: 'Delete invoice' } }),
    });
    answer();

    expect((await pending).kind).toBe('stale');
    expect(entry(store)?.ask?.id).toBe('ask-2');
  });

  it('does not call the host for an ask that is gone', async () => {
    const calls: Array<number> = [];
    stubStoryInvoke({
      browser_act_answer: () => {
        calls.push(1);
        return null;
      },
    });
    store.getState().applyBrowserLendEvent({ event: eventOf({ canAct: true }) });

    const outcome = await store.getState().answerBrowserAsk({ ...ANSWER, isAllowed: true });

    expect(outcome.kind).toBe('stale');
    expect(calls).toHaveLength(0);
  });
});

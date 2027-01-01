// @vitest-environment happy-dom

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

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import type { Session } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../storyHarness';
import { READ_ONLY_FACTS } from '../../../__tests__/helpers/lendFixtures';
import { needsYouOf } from '../../../features/board/needsYou/needsYouOf';
import { seedColumn, sessionOf } from '../../../features/workspace/testing/sessionColumn';
import { blockingReasonsOf } from '../../../features/notifications/away/blockingReasonsOf';
import { attentionCountOf } from './attentionCountOf';
import type { BrowserLend } from '../browser-lend/types';
import { stageInfoOf } from './stageInfoOf';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

const seeded = ({ session }: { readonly session: Session }): Session => {
  seedColumn({
    store: useAppStore,
    sessions: [session],
    currentSessionId: session.id,
  });
  return session;
};

const lendOf = ({
  session,
  patch,
}: {
  readonly session: Session;
  readonly patch: Partial<BrowserLend>;
}): BrowserLend => ({
  tabId: 'live-invoices',
  sessionId: session.id,
  origin: 'https://acme.test',
  ...READ_ONLY_FACTS,
  canAct: true,
  ask: {
    id: 'ask-1',
    kind: 'click',
    label: 'Send invoice',
    text: null,
    askedAt: Date.parse('2026-10-06T09:00:00.000Z'),
    also: null,
    to: null,
    moreFields: 0,
    isReplacing: false,
    because: null,
    fields: [],
  },
  ...patch,
});

const putLend = ({ session, lend }: { readonly session: Session; readonly lend: BrowserLend }) =>
  useAppStore.setState({ browserLends: { [session.id]: { [lend.tabId]: lend } } });

describe('a browser ask in the attention registry', () => {
  it('lifts a pending ask of a session that is not open, with the time it was asked', () => {
    const session = seeded({ session: sessionOf({ goal: 'Invoice Northwind' }) });
    useAppStore.setState({ currentSessionId: null });
    putLend({ session, lend: lendOf({ session, patch: {} }) });

    const info = stageInfoOf(useAppStore.getState(), session);

    expect(info).toMatchObject({
      stage: 'attention',
      attention: 'browser-ask',
      attentionSince: Date.parse('2026-10-06T09:00:00.000Z'),
    });
  });

  it('stays in Needs you while no run is live, for as long as the question is open', () => {
    const session = seeded({ session: sessionOf({ goal: 'Invoice Northwind' }) });
    useAppStore.setState({ agentTurnState: {}, autoTreeViews: {} });
    putLend({ session, lend: lendOf({ session, patch: {} }) });

    const info = stageInfoOf(useAppStore.getState(), session);

    expect(blockingReasonsOf({ info })).toEqual(['browser-ask']);
    expect(attentionCountOf({ items: [{ id: session.id, info }] }).count).toBe(1);
  });

  it('counts the session in Needs you through the same function as every other ask', () => {
    const session = seeded({ session: sessionOf({ goal: 'Invoice Northwind' }) });
    putLend({ session, lend: lendOf({ session, patch: {} }) });
    const info = stageInfoOf(useAppStore.getState(), session);

    const needsYou = needsYouOf({
      sessions: [session],
      infos: { [session.id]: info },
      openQuestions: {},
    });

    expect(needsYou.sessionCount).toBe(1);
    expect(needsYou.moves[0]?.reason).toBe('browser-ask');
  });

  it('lifts a session whose tab waits on a sign-in page, and lets go once it is over', () => {
    const session = seeded({ session: sessionOf({ goal: 'Invoice Northwind' }) });
    const atSignIn = lendOf({ session, patch: { ask: null, isAtSignIn: true } });
    putLend({ session, lend: atSignIn });

    const info = stageInfoOf(useAppStore.getState(), session);
    expect(info).toMatchObject({
      stage: 'attention',
      attention: 'browser-ask',
      attentionSince: null,
    });
    expect(blockingReasonsOf({ info })).toEqual(['browser-ask']);
    expect(attentionCountOf({ items: [{ id: session.id, info }] }).count).toBe(1);

    const event = { state: 'lent' as const, endReason: null, lastRead: null };
    useAppStore.getState().applyBrowserLendEvent({
      event: { ...atSignIn, ...event, isAtSignIn: false },
    });
    expect(stageInfoOf(useAppStore.getState(), session).attention).toBeNull();

    putLend({ session, lend: atSignIn });
    useAppStore.getState().applyBrowserLendEvent({
      event: { ...atSignIn, ...event, state: 'ended', endReason: 'taken' },
    });
    expect(stageInfoOf(useAppStore.getState(), session).attention).toBeNull();
  });

  it('drops the ask once an event cleared it, or a lend that ended', () => {
    const session = seeded({ session: sessionOf({ goal: 'Invoice Northwind' }) });

    putLend({ session, lend: lendOf({ session, patch: { ask: null } }) });
    expect(stageInfoOf(useAppStore.getState(), session).attention).toBeNull();

    useAppStore.setState({ browserLends: {} });
    expect(stageInfoOf(useAppStore.getState(), session).attention).toBeNull();

    putLend({ session, lend: lendOf({ session, patch: { canAct: false } }) });
    expect(stageInfoOf(useAppStore.getState(), session).attention).toBeNull();
  });
});

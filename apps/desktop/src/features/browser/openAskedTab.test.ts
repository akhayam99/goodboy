// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../store/storyHarness')).dbModuleMock());
vi.mock('../../shared/lib/db', async () =>
  (await import('../../store/storyHarness')).dbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextSessionId } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../store/storyHarness';
import { READ_ONLY_FACTS } from '../../__tests__/helpers/lendFixtures';
import type { BrowserTab } from '../../store/slices/browser/types';
import type { BrowserLend } from '../../store/slices/browser-lend/types';
import { openAskedTab } from './openAskedTab';

const SESSION = nextSessionId();

type IdParams = {
  readonly id: string;
};

const tabOf = ({ id }: IdParams): BrowserTab => ({
  id,
  sessionId: SESSION,
  projectId: null,
  url: `https://acme.test/${id}`,
  title: id,
  position: 0,
  createdAt: 1,
  updatedAt: 1,
});

const askingOf = ({ id }: IdParams): BrowserLend => ({
  tabId: `live-${id}`,
  sessionId: SESSION,
  origin: 'https://acme.test',
  ...READ_ONLY_FACTS,
  canAct: true,
  ask: {
    id: 'ask-1',
    kind: 'click',
    label: 'Send invoice',
    text: null,
    askedAt: 10,
    also: null,
    to: null,
    moreFields: 0,
    isReplacing: false,
    because: null,
    fields: [],
  },
});

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({
    browserSessionTabs: { [SESSION]: [tabOf({ id: 'docs' }), tabOf({ id: 'orders' })] },
    browserActiveTab: { [SESSION]: 'docs' },
    browserShownPin: {},
    browserLiveTabs: {
      [SESSION]: { docs: 'live-docs', orders: 'live-orders', billing: 'live-billing' },
    },
  });
});

describe('openAskedTab', () => {
  it('shows the session tab that asks', () => {
    store.setState({
      browserLends: { [SESSION]: { 'live-orders': askingOf({ id: 'orders' }) } },
      browserShownPin: { [SESSION]: 'billing' },
    });

    openAskedTab({ sessionId: SESSION });

    expect(store.getState().browserActiveTab[SESSION]).toBe('orders');
    expect(store.getState().browserShownPin[SESSION]).toBeNull();
    expect(store.getState().drawer).toMatchObject({ kind: 'browser', sessionId: SESSION });
  });

  it('shows the tab that waits for a sign in, after one that asks', () => {
    const orders = { ...askingOf({ id: 'orders' }), ask: null, isAtSignIn: true };
    store.setState({ browserLends: { [SESSION]: { 'live-orders': orders } } });

    openAskedTab({ sessionId: SESSION });
    expect(store.getState().browserActiveTab[SESSION]).toBe('orders');

    store.setState({
      browserLends: {
        [SESSION]: { 'live-orders': orders, 'live-docs': askingOf({ id: 'docs' }) },
      },
    });
    openAskedTab({ sessionId: SESSION });
    expect(store.getState().browserActiveTab[SESSION]).toBe('docs');
  });

  it('shows the project pin that asks instead of the tab that was open', () => {
    store.setState({
      browserLends: { [SESSION]: { 'live-billing': askingOf({ id: 'billing' }) } },
    });

    openAskedTab({ sessionId: SESSION });

    expect(store.getState().browserShownPin[SESSION]).toBe('billing');
    expect(store.getState().drawer).toMatchObject({ kind: 'browser', sessionId: SESSION });
  });
});

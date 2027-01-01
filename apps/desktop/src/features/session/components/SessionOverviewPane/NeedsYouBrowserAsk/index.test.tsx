// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { brandId, type SessionId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { READ_ONLY_FACTS } from '../../../../../__tests__/helpers/lendFixtures';
import type { BrowserLend } from '../../../../../store/slices/browser-lend/types';
import { IDLE_HOLD } from '../../../testing/idleHold';
import { NeedsYouSection } from '../NeedsYouSection';
import { needsYouItemsOf } from '../needsYouItemsOf';

const SESSION_ID = brandId<SessionId>({ value: 'session-harborline' });

const LEND: BrowserLend = {
  tabId: 'live-invoices',
  sessionId: SESSION_ID,
  origin: 'https://acme.test',
  ...READ_ONLY_FACTS,
  canAct: true,
  ask: {
    id: 'ask-1',
    kind: 'click',
    label: 'Send invoice',
    text: null,
    askedAt: 1,
    also: null,
    to: null,
    moreFields: 0,
    isReplacing: false,
    because: null,
    fields: [{ label: 'Customer', value: 'Northwind' }],
  },
};

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({
    browserSessionTabs: {
      [SESSION_ID]: [
        {
          id: 'invoices',
          sessionId: SESSION_ID,
          projectId: null,
          url: 'https://acme.test/invoices',
          title: 'Invoices',
          position: 0,
          createdAt: 1,
          updatedAt: 1,
        },
      ],
    },
    browserLiveTabs: { [SESSION_ID]: { invoices: 'live-invoices' } },
    browserLends: { [SESSION_ID]: { 'live-invoices': LEND } },
  });
});

afterEach(cleanup);

type ShowParams = {
  readonly lend?: BrowserLend;
};

const show = ({ lend = LEND }: ShowParams = {}) =>
  render(
    <NeedsYouSection
      sessionId={SESSION_ID}
      slots={needsYouItemsOf({
        moves: [],
        questions: [],
        permission: null,
        leadWaits: [],
        browserAsk: lend,
      }).map((item) => ({ item, isGone: false }))}
      mode="free"
      noteById={new Map()}
      actionsFor={() => {
        throw new Error('no card');
      }}
      kickerById={new Map()}
      isMovePrimary
      hold={IDLE_HOLD}
    />,
  );

describe('a browser ask in the Needs you section', () => {
  it('says what the Scout asks and offers only Open the tab, never a yes', () => {
    show();

    screen.getByText('The Scout asks to press "Send invoice" on acme.test');
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual([
      'Open the tab',
    ]);
  });

  it('asks for the sign in with the same door', () => {
    show({ lend: { ...LEND, ask: null, isAtSignIn: true } });

    screen.getByText('Sign in to acme.test');
    screen.getByText('The Scout waits in the browser.');
    screen.getByRole('button', { name: 'Open the tab' });
  });

  it('opens the browser on the tab that asks', () => {
    show();

    fireEvent.click(screen.getByRole('button', { name: 'Open the tab' }));

    expect(store.getState().browserActiveTab[SESSION_ID]).toBe('invoices');
    expect(store.getState().drawer).toMatchObject({ kind: 'browser', sessionId: SESSION_ID });
  });
});

// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { AutoDelegation } from '@goodboy/db';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { READ_ONLY_FACTS } from '../../../../__tests__/helpers/lendFixtures';
import type { BrowserTab } from '../../../../store/slices/browser/types';
import type { BrowserLend, BrowserLendLastAct } from '../../../../store/slices/browser-lend/types';
import { actTextOf } from '../../../browser/lendWords';
import { aDelegation, aView, FIXTURE_SESSION } from '../../testing/autoViewFixtures';
import { AutoDelegationLines } from '../AutoDelegationLines';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

const SITE = 'https://analytics.acme.test';
const PAUSED = "Paused: the tab isn't on screen";
const PICKED: BrowserLendLastAct = {
  at: 5,
  kind: 'choose',
  label: 'Date range',
  text: 'Last 7 days',
};

const LEND: BrowserLend = {
  tabId: 'live-analytics',
  sessionId: FIXTURE_SESSION,
  origin: SITE,
  ...READ_ONLY_FACTS,
  canAct: true,
  lastAct: PICKED,
};

const tabOf = ({ id }: { readonly id: string }): BrowserTab => ({
  id,
  sessionId: FIXTURE_SESSION,
  projectId: null,
  url: `${SITE}/${id}`,
  title: id,
  position: 0,
  createdAt: 1,
  updatedAt: 1,
});

let store: StoryStore;

const show = ({ state }: { readonly state: AutoDelegation['state'] }) => {
  const base = aDelegation({
    key: 'scout',
    role: 'scout',
    state,
    outcome: state === 'settled' ? 'completed' : null,
  });
  const scout: AutoDelegation = {
    ...base,
    request: {
      ...base.request,
      browser: { url: `${SITE}/`, site: SITE, tabId: 'live-analytics' },
    },
  };
  const view = aView({ phase: 'waiting', delegations: [scout] });
  store.setState({ autoTreeViews: { [FIXTURE_SESSION]: [view] } });
  render(
    <AutoDelegationLines
      sessionId={FIXTURE_SESSION}
      view={view}
      delegations={view.delegations}
      agents={[]}
      onOpenChild={vi.fn()}
      onOpenArtifact={vi.fn()}
    />,
  );
};

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({
    browserSessionTabs: { [FIXTURE_SESSION]: [tabOf({ id: 'analytics' }), tabOf({ id: 'docs' })] },
    browserActiveTab: { [FIXTURE_SESSION]: 'analytics' },
    browserLiveTabs: { [FIXTURE_SESSION]: { analytics: 'live-analytics', docs: 'live-docs' } },
    browserLends: { [FIXTURE_SESSION]: { 'live-analytics': LEND } },
  });
  store.getState().openDrawer({ kind: 'browser', sessionId: FIXTURE_SESSION, payload: null });
});

afterEach(cleanup);

describe('the row of an agent that works in the browser', () => {
  it('says the last act in the words of the line over the page', () => {
    show({ state: 'running' });

    screen.getByText(actTextOf({ act: PICKED }));
    expect(screen.queryByText(PAUSED)).toBeNull();
  });

  it('says it is paused while another tab shows, and shows the tab again', () => {
    store.setState({ browserActiveTab: { [FIXTURE_SESSION]: 'docs' } });
    show({ state: 'running' });

    screen.getByText(PAUSED);
    fireEvent.click(screen.getByRole('button', { name: 'Show the tab' }));

    expect(store.getState().browserActiveTab[FIXTURE_SESSION]).toBe('analytics');
    expect(screen.queryByText(PAUSED)).toBeNull();
    screen.getByText('Picked Last 7 days in Date range');
  });

  it('says it is paused while the pane is closed, and opens it', () => {
    store.setState({ drawer: null });
    show({ state: 'running' });

    screen.getByText(PAUSED);
    fireEvent.click(screen.getByRole('button', { name: 'Show the tab' }));

    expect(store.getState().drawer).toMatchObject({
      kind: 'browser',
      sessionId: FIXTURE_SESSION,
    });
  });

  it('says nothing about the tab once it is taken back or the agent is done', () => {
    store.setState({ browserActiveTab: { [FIXTURE_SESSION]: 'docs' } });
    show({ state: 'settled' });
    expect(screen.queryByText(PAUSED)).toBeNull();
    cleanup();

    store.setState({ browserLends: {} });
    show({ state: 'running' });
    expect(screen.queryByText(PAUSED)).toBeNull();
  });
});

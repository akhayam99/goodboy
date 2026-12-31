// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);
vi.mock('../../../browser/openSiteTab', () => ({ openSiteTab: vi.fn(async () => 'live-1') }));

import { READ_ONLY_FACTS } from '../../../../__tests__/helpers/lendFixtures';
import type { AutoTreeView } from '../../../../store/slices/auto-view/state';
import type { OfferStartParams, TabLend } from '../../../../store/slices/browser-lend/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { FIXTURE_SESSION, aDelegation, aView } from '../../testing/autoViewFixtures';
import { LeadSite } from '../../decisions/LeadSite';
import { registerDelegationDecisionPort } from '../../delegationDecisionPort';
import { useOfferedBrowserStart } from '.';

const SITE = 'https://reports.acme.test';
const PAGE = `${SITE}/refunds`;
const SENTENCE = 'Put the block at the end of the description.';
const COVER = {
  message: 'message-1',
  saidAt: 1,
  sentence: SENTENCE,
  kind: 'save',
  pages: [PAGE],
  files: [],
  isAgain: false,
} as const;

const scout = aDelegation({ key: 'scout', role: 'scout', state: 'awaiting_confirm' });
const waiting = aView({ phase: 'waiting', delegations: [scout] });

const offered: OfferStartParams = {
  sessionId: FIXTURE_SESSION,
  delegationId: scout.id,
  url: PAGE,
  site: SITE,
  by: 'level',
  cover: COVER,
};

const lendOf = (): TabLend => ({
  tabId: 'live-1',
  sessionId: FIXTURE_SESSION,
  origin: SITE,
  lentAt: 1,
  lastRead: null,
  ...READ_ONLY_FACTS,
  canAct: true,
  isReady: false,
  generation: 4,
});

type ProbeProps = {
  readonly views: ReadonlyArray<AutoTreeView>;
};

const Probe = ({ views }: ProbeProps) => {
  useOfferedBrowserStart({ sessionId: FIXTURE_SESSION, views });
  return (
    <LeadSite
      id="site"
      sessionId={FIXTURE_SESSION}
      action={{
        delegationId: scout.id,
        words: { goal: 'Add the block', steps: [], brief: null },
        choices: [],
        browser: null,
      }}
      ask={{ url: PAGE, site: SITE, tabId: null, isRestarted: false, cover: COVER }}
    />
  );
};

let store: StoryStore;

const lendCalls = () =>
  storySpies.tauriInvoke.mock.calls.filter(([name]) => name === 'browser_tab_lend');

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  registerDelegationDecisionPort({ port: vi.fn(async () => 'confirmed' as const) });
  store.setState({
    currentSessionId: FIXTURE_SESSION,
    browserSessionTabs: { [FIXTURE_SESSION]: [] },
    loadAutoTrees: async () => undefined,
  });
  stubStoryInvoke({ browser_tab_lend: lendOf, browser_tab_take_back: null });
});

afterEach(() => {
  cleanup();
  registerDelegationDecisionPort({ port: null });
});

describe('work in the browser the runtime offers to start', () => {
  it('starts once, with who allowed it and the save he asked for, and says so', async () => {
    render(<Probe views={[waiting]} />);
    screen.getByRole('button', { name: 'Open reports.acme.test' });
    expect(lendCalls()).toHaveLength(0);

    act(() => store.getState().offerBrowserStart(offered));

    await screen.findByText('Opening reports.acme.test');
    await waitFor(() => expect(lendCalls()).toHaveLength(1));
    expect(lendCalls()[0]?.[1]).toEqual({
      args: {
        tabId: 'live-1',
        sessionId: FIXTURE_SESSION,
        site: SITE,
        start: 'level',
        cover: COVER,
      },
    });
    screen.getByText(new RegExp(SENTENCE));
  });

  it('waits for the work it was offered for', async () => {
    const { rerender } = render(<Probe views={[]} />);
    act(() => store.getState().offerBrowserStart(offered));
    await act(async () => Promise.resolve());
    expect(store.getState().browserStarts[FIXTURE_SESSION]?.step).toBe('offered');

    rerender(<Probe views={[waiting]} />);
    await waitFor(() => expect(lendCalls()).toHaveLength(1));
  });

  it('shows the plain card when the host knows a no', async () => {
    stubStoryInvoke({
      browser_tab_lend: () => {
        throw { kind: 'refused', message: 'site-refused' };
      },
    });
    render(<Probe views={[waiting]} />);
    act(() => store.getState().offerBrowserStart(offered));

    await waitFor(() => expect(lendCalls()).toHaveLength(1));
    await waitFor(() => expect(store.getState().browserStarts).toEqual({}));
    screen.getByText('Open reports.acme.test?');
    screen.getByRole('button', { name: 'Open reports.acme.test' });
  });

  it('is a yes by hand after a start that failed', async () => {
    stubStoryInvoke({
      browser_tab_lend: () => {
        throw { kind: 'refused', message: 'tab-closed' };
      },
    });
    render(<Probe views={[waiting]} />);
    act(() => store.getState().offerBrowserStart(offered));
    const retry = await screen.findByRole('button', { name: 'Retry' });
    screen.getByText('Open reports.acme.test?');

    stubStoryInvoke({ browser_tab_lend: lendOf });
    act(() => retry.click());
    await waitFor(() => expect(lendCalls()).toHaveLength(2));
    expect(lendCalls()[1]?.[1]).toMatchObject({ args: { start: 'hand', cover: COVER } });
  });
});

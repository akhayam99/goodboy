// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../store/storyHarness')).dbModuleMock({
    listAskThreads: async () => [],
  }),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, waitFor, within } from '@testing-library/react';
import { PaneShell, PaneTitleRow } from '@goodboy/ui';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  installFakeResizeObserver,
  type FakeResizeObservers,
} from '../../../../test/fakeResizeObserver';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { SessionHeadFrame } from '../../../../features/session/components/SessionHeadFrame';
import { PageHeadFill } from '../../../../features/session/components/PageHeadFill';
import { branchPlace, sessionPlace } from '../../../../store/slices/navigation/place';
import type { Place } from '../../../../store/slices/navigation/types';
import {
  AGENT_ROUNDING_ID,
  FLOW_SESSION,
  FLOW_SESSION_ID,
  NOW,
  SESSIONS,
} from '../../MockScene/scenes/flow-audit/fixtures';
import { seedShellChrome } from '../../MockScene/scenes/shellChrome';
import { seedWorkflowRun } from '../../MockScene/scenes/flow-audit/seeds';
import { SessionHead } from '..';

const OPEN_HEAD_PX = 100;
const FOLDED_HEAD_PX = 48;
const VIEW_PX = 600;
const CONTENT_PX = 4000;
const END_PX = CONTENT_PX - VIEW_PX;

type TabProps = {
  readonly tab: string;
};

const Reading = () => (
  <ol>
    {Array.from({ length: 40 }, (_, index) => (
      <li key={index}>Ledger line {index}</li>
    ))}
  </ol>
);

const LeadPage = () => (
  <>
    <PageHeadFill>
      <PaneTitleRow
        title="Rebase ledger-core on main"
        badge={<span>Needs you</span>}
        meta={<span>feat/ledger-rounding · comment on payments-api</span>}
        actions={<button type="button">Stop run</button>}
      />
    </PageHeadFill>
    <PaneShell page="agent">
      <Reading />
    </PaneShell>
  </>
);

const BranchPage = ({ tab }: TabProps) => (
  <>
    <PageHeadFill>
      <PaneTitleRow
        title="Round ledger totals once, at the end"
        badge={<span>Open</span>}
        meta={<span>Up to date with origin</span>}
        actions={<button type="button">Rebase on main</button>}
      />
      <div data-head-folds="" role="tablist" aria-label="Branch pages" />
    </PageHeadFill>
    <PaneShell page="branch" revealKey={tab}>
      <Reading />
    </PaneShell>
  </>
);

const OverviewPage = () => (
  <PaneShell page="overview">
    <Reading />
  </PaneShell>
);

let useAppStore: StoryStore;
let observers: FakeResizeObservers;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  observers = installFakeResizeObserver();
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    callback(0);
    return 0;
  });
  await resetStoryStore();
  seedWorkflowRun();
  seedShellChrome({
    session: FLOW_SESSION,
    siblings: SESSIONS.filter((candidate) => candidate.id !== FLOW_SESSION.id),
    branches: {},
    telemetryAt: NOW,
    lens: null,
  });
  useAppStore.setState({
    currentWorkspaceId: FLOW_SESSION.workspaceId,
    selectedAgentId: {},
    sessionProjectMounts: {},
    navigate: useAppStore.getInitialState().navigate,
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

type GoParams = {
  readonly to: Place;
};

const go = ({ to }: GoParams): void => {
  act(() => useAppStore.getState().navigate({ to }));
};

type NodeParams = {
  readonly selector: string;
};

const nodeOf = ({ selector }: NodeParams): HTMLElement => {
  const node = document.querySelector<HTMLElement>(selector);
  if (node === null) {
    throw new Error(`no ${selector}`);
  }
  return node;
};

const bandOf = (): HTMLElement => nodeOf({ selector: '[data-session-head-band]' });

const foldOf = (): string | null => bandOf().getAttribute('data-head-fold');

const viewportOf = (): HTMLElement => nodeOf({ selector: '[data-page-scroller]' });

const sizePage = (): void => {
  Object.defineProperty(bandOf(), 'offsetHeight', { value: OPEN_HEAD_PX, configurable: true });
  const viewport = viewportOf();
  Object.defineProperty(viewport, 'scrollHeight', { value: CONTENT_PX, configurable: true });
  Object.defineProperty(viewport, 'clientHeight', { value: VIEW_PX, configurable: true });
  act(() => observers.resizeAll());
};

type ScrollParams = {
  readonly top: number;
};

const readTo = ({ top }: ScrollParams): void => {
  const viewport = viewportOf();
  act(() => {
    fireEvent.wheel(viewport, { deltaY: top - viewport.scrollTop });
    viewport.scrollTop = top;
    fireEvent.scroll(viewport);
  });
};

const appScrollTo = ({ top }: ScrollParams): void => {
  const viewport = viewportOf();
  act(() => {
    viewport.scrollTop = top;
    fireEvent.scroll(viewport);
  });
};

type OpenParams = {
  readonly place: Place;
  readonly page: React.JSX.Element;
};

const openPage = async ({ place, page }: OpenParams) => {
  go({ to: place });
  const view = render(
    <ToastProvider>
      <SessionHeadFrame head={<SessionHead session={FLOW_SESSION} />}>{page}</SessionHeadFrame>
    </ToastProvider>,
  );
  await waitFor(() => expect(document.querySelector('[data-page-scroller]')).not.toBeNull());
  sizePage();
  return view;
};

const LEAD = sessionPlace({ sessionId: FLOW_SESSION_ID, agentId: AGENT_ROUNDING_ID });

const PAGES = [
  { name: 'Lead', place: LEAD, page: <LeadPage /> },
  {
    name: 'Branch',
    place: branchPlace({ sessionId: FLOW_SESSION_ID, tab: 'pr' }),
    page: <BranchPage tab="pr" />,
  },
  { name: 'Overview', place: sessionPlace({ sessionId: FLOW_SESSION_ID }), page: <OverviewPage /> },
] as const;

describe('the session head fold', () => {
  describe.each(PAGES)('on the $name page', ({ place, page }) => {
    it('folds after 24px down and opens after 8px up', async () => {
      await openPage({ place, page });
      readTo({ top: 20 });
      expect(foldOf()).not.toBe('folded');

      readTo({ top: 30 });
      expect(foldOf()).toBe('folded');

      readTo({ top: 25 });
      expect(foldOf()).toBe('folded');
      readTo({ top: 22 });
      expect(foldOf()).toBe('open');
    });

    it('opens at the top of the page', async () => {
      await openPage({ place, page });
      readTo({ top: 900 });
      expect(foldOf()).toBe('folded');

      appScrollTo({ top: 0 });

      expect(foldOf()).toBe('open');
    });

    it('opens on a click on the folded row and not on a button in it', async () => {
      await openPage({ place, page });
      readTo({ top: 900 });
      const buttons = within(bandOf()).getAllByRole('button');
      act(() => buttons[buttons.length - 1]?.click());
      expect(foldOf()).toBe('folded');

      act(() => bandOf().click());

      expect(foldOf()).toBe('open');
    });

    it('opens when keyboard focus lands inside the head', async () => {
      await openPage({ place, page });
      readTo({ top: 900 });
      const button = within(bandOf()).getAllByRole('button')[0];
      if (button === undefined) {
        throw new Error('no button in the head');
      }
      vi.spyOn(button, 'matches').mockReturnValue(true);

      act(() => {
        button.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
      });

      expect(foldOf()).toBe('open');
    });

    it('never moves the composer edge: the page under the head keeps its frame', async () => {
      await openPage({ place, page });
      const pane = nodeOf({ selector: '[data-under-head]' });
      const style = pane.getAttribute('style');

      readTo({ top: 900 });
      expect(foldOf()).toBe('folded');
      Object.defineProperty(bandOf(), 'offsetHeight', {
        value: FOLDED_HEAD_PX,
        configurable: true,
      });
      act(() => observers.resizeAll());

      expect(nodeOf({ selector: '[data-under-head]' })).toBe(pane);
      expect(pane.getAttribute('style')).toBe(style);
      expect(bandOf().parentElement?.style.getPropertyValue('--head-inset')).toBe(
        `${FOLDED_HEAD_PX}px`,
      );
      expect(foldOf()).toBe('folded');
    });

    it('keeps a chat pinned to its end where it is through a fold', async () => {
      await openPage({ place, page });
      readTo({ top: 900 });
      expect(foldOf()).toBe('folded');

      appScrollTo({ top: END_PX });
      act(() => observers.resizeAll());

      expect(viewportOf().scrollTop).toBe(END_PX);
      expect(foldOf()).toBe('folded');
    });

    it('swaps at once, without waiting for a frame', async () => {
      await openPage({ place, page });
      vi.stubGlobal('requestAnimationFrame', () => 0);

      readTo({ top: 900 });

      expect(foldOf()).toBe('folded');
    });
  });

  it('opens on a tab change on the Branch page', async () => {
    const { rerender } = await openPage({
      place: branchPlace({ sessionId: FLOW_SESSION_ID, tab: 'pr' }),
      page: <BranchPage tab="pr" />,
    });
    readTo({ top: 900 });
    expect(foldOf()).toBe('folded');

    rerender(
      <ToastProvider>
        <SessionHeadFrame head={<SessionHead session={FLOW_SESSION} />}>
          <BranchPage tab="files" />
        </SessionHeadFrame>
      </ToastProvider>,
    );

    expect(foldOf()).toBe('open');
  });

  it('keeps the current tab as a pill after the title and opens the head on a click', async () => {
    await openPage({ place: sessionPlace({ sessionId: FLOW_SESSION_ID }), page: <OverviewPage /> });
    readTo({ top: 900 });
    expect(foldOf()).toBe('folded');
    const band = bandOf();
    const pill = band.querySelector<HTMLElement>('[data-folded-tab]');
    if (pill === null) {
      throw new Error('no folded tab pill');
    }
    expect(pill.textContent).toBe('Overview');
    const title = within(band).getByTestId('overview-title');
    expect(title.compareDocumentPosition(pill) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);

    act(() => pill.click());

    expect(foldOf()).toBe('open');
  });

  it('marks the meta line as a fold row and lets it grow with a chip instead of cutting it', async () => {
    await openPage({ place: LEAD, page: <LeadPage /> });

    const meta = nodeOf({ selector: '[data-session-head-band] [data-slot="pane-meta"]' });

    expect(meta.hasAttribute('data-head-folds')).toBe(true);
    expect(meta.className).toContain('min-h-4');
    expect(meta.className.split(' ')).not.toContain('h-4');
    expect(bandOf().className).toContain('data-[head-fold=folded]:[&_[data-head-folds]]:hidden');
    expect(bandOf().className).toContain(
      'data-[head-fold=open]:[&_[data-head-folds]]:motion-safe:animate-fade-in',
    );
  });

  it('spaces the head the same above and below, open and folded, from the band alone', async () => {
    await openPage({ place: LEAD, page: <LeadPage /> });
    const spacers = /(^|:)(p[tby]?|mt|mb)-/;
    const header = nodeOf({ selector: '[data-session-head]' });

    expect(bandOf().className.split(' ')).toContain('py-tight');
    expect(header.className.split(' ').filter((name) => spacers.test(name))).toEqual([]);
    expect(bandOf().className).not.toMatch(/data-\[head-fold=folded\]:p[tb]-/);

    readTo({ top: 900 });

    expect(foldOf()).toBe('folded');
    expect(bandOf().className.split(' ')).toContain('py-tight');
  });

  it('puts the session name before the title and folds the trail, meta and tabs on a page head', async () => {
    await openPage({ place: LEAD, page: <LeadPage /> });
    readTo({ top: 900 });

    const band = bandOf();
    const name = within(band).getByTestId('overview-title');
    const separator = band.querySelector('[data-head-fold-separator]');
    const page = band.querySelector<HTMLElement>('[data-session-head-page]');
    if (separator === null || page === null) {
      throw new Error('no folded row parts');
    }
    expect(name.compareDocumentPosition(separator) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
    expect(separator.compareDocumentPosition(page) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
    expect(separator.getAttribute('aria-hidden')).toBe('true');
    within(page).getByText('Rebase ledger-core on main');
    within(page).getByRole('button', { name: 'Stop run' });
  });
});

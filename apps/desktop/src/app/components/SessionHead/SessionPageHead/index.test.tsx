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
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { PageColumn, PaneTitleRow } from '@goodboy/ui';
import { ToastProvider } from '../../../../shared/components/Toast';
import { installFakeResizeObserver } from '../../../../test/fakeResizeObserver';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { SessionHeadFrame } from '../../../../features/session/components/SessionHeadFrame';
import { PageHeadFill } from '../../../../features/session/components/PageHeadFill';
import { ArtifactShellHeader } from '../../../../features/artifacts/components/ArtifactShell/ArtifactShellHeader';
import { artifactStateOf } from '../../../../features/artifacts/artifactStateOf';
import { NO_PLAN_STATE_INPUTS } from '../../../../features/plans/planStateInputs';
import { captureLocation } from '../../../../store/slices/navigation/captureLocation';
import { branchPlace, sessionPlace } from '../../../../store/slices/navigation/place';
import type { Place } from '../../../../store/slices/navigation/types';
import { ConversationColumn } from '../../../../features/chat/components/ConversationColumn';
import {
  AGENT_ROUNDING_ID,
  CHAT_ARTIFACTS,
  FLOW_SESSION,
  FLOW_SESSION_ID,
  NOW,
  SESSIONS,
} from '../../MockScene/scenes/flow-audit/fixtures';
import { seedShellChrome } from '../../MockScene/scenes/shellChrome';
import { seedWorkflowRun } from '../../MockScene/scenes/flow-audit/seeds';
import { SessionHead } from '..';

const FIRST_ARTIFACT_ID = CHAT_ARTIFACTS[0]?.id ?? null;

const ARTIFACT_PLACE = sessionPlace({
  sessionId: FLOW_SESSION_ID,
  lens: 'plans',
  target: FIRST_ARTIFACT_ID === null ? null : { kind: 'artifact', artifactId: FIRST_ARTIFACT_ID },
});

const BRANCH_PLACE = branchPlace({ sessionId: FLOW_SESSION_ID, tab: 'pr' });

const LEAD_PLACE = sessionPlace({ sessionId: FLOW_SESSION_ID, agentId: AGENT_ROUNDING_ID });

const ArtifactPage = () => (
  <PageHeadFill>
    <ArtifactShellHeader
      kind="report"
      title="Rollout plan for payments-api"
      state={artifactStateOf({
        kind: 'report',
        status: 'superseded',
        isNew: false,
        ...NO_PLAN_STATE_INPUTS,
      })}
      chip={null}
      actions={<button type="button">Copy as Markdown</button>}
      meta={<span>written by the planner</span>}
    />
  </PageHeadFill>
);

const BranchPageStandIn = () => (
  <PageHeadFill>
    <PaneTitleRow
      title="Round ledger totals once, at the end"
      badge={<span>Open</span>}
      meta={<span>#412 into main</span>}
      actions={<button type="button">Fix 1 comment</button>}
    />
    <div role="tablist" aria-label="Branch pages" />
  </PageHeadFill>
);

type PageCase = {
  readonly name: string;
  readonly place: Place;
  readonly page: () => React.JSX.Element;
  readonly title: string;
  readonly crumbs: ReadonlyArray<string>;
};

const PAGES: ReadonlyArray<PageCase> = [
  {
    name: 'artifact',
    place: ARTIFACT_PLACE,
    page: ArtifactPage,
    title: 'Rollout plan for payments-api',
    crumbs: ['Overview', 'Artifacts'],
  },
  {
    name: 'branch',
    place: BRANCH_PLACE,
    page: BranchPageStandIn,
    title: 'Round ledger totals once, at the end',
    crumbs: ['Overview'],
  },
];

const LeadPageStandIn = () => (
  <>
    <PageHeadFill>
      <PaneTitleRow
        title="Rebase ledger-core on main"
        meta={<span>feat/ledger-rounding</span>}
        actions={<button type="button">Stop run</button>}
      />
    </PageHeadFill>
    <div data-page-body="">
      <ConversationColumn>
        <p>Rebased ledger-core on main.</p>
      </ConversationColumn>
    </div>
  </>
);

const BranchBodyStandIn = () => (
  <>
    <BranchPageStandIn />
    <div data-page-body="">
      <PageColumn>
        <p>Two comments on payments-api.</p>
      </PageColumn>
    </div>
  </>
);

type EdgeCase = {
  readonly name: string;
  readonly place: Place;
  readonly page: () => React.JSX.Element;
};

const EDGE_PAGES: ReadonlyArray<EdgeCase> = [
  { name: 'Lead', place: LEAD_PLACE, page: LeadPageStandIn },
  { name: 'branch', place: BRANCH_PLACE, page: BranchBodyStandIn },
];

const EDGE_TOKEN = /^(mx-auto|max-w-\[var\(--[a-z-]+\)\]|px-\d+|@max-\[720px\]:px-\d+)$/;

type EdgeParams = {
  readonly column: HTMLElement;
};

const edgeOf = ({ column }: EdgeParams): string =>
  column.className
    .split(/\s+/)
    .filter((token) => EDGE_TOKEN.test(token))
    .sort()
    .join(' ');

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  installFakeResizeObserver();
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

afterEach(cleanup);

type GoParams = {
  readonly to: Place;
};

const go = ({ to }: GoParams): void => {
  act(() => useAppStore.getState().navigate({ to }));
};

type RenderParams = {
  readonly page: () => React.JSX.Element;
};

const renderFramed = ({ page: Page }: RenderParams) =>
  render(
    <ToastProvider>
      <SessionHeadFrame head={<SessionHead session={FLOW_SESSION} />}>
        <Page />
      </SessionHeadFrame>
    </ToastProvider>,
  );

const headOf = (): HTMLElement => {
  const heads = document.querySelectorAll<HTMLElement>('[data-session-head]');
  expect(heads).toHaveLength(1);
  const head = heads[0];
  if (head === undefined) {
    throw new Error('no session head');
  }
  return head;
};

const pageSlotOf = (): HTMLElement => {
  const slot = headOf().querySelector<HTMLElement>('[data-session-head-page]');
  if (slot === null) {
    throw new Error('no page slot in the head');
  }
  return slot;
};

const placeView = () => {
  const { place } = captureLocation({ state: useAppStore.getState() });
  return place.at === 'session' ? place.view : null;
};

const isBefore = (first: Element, second: Element): boolean =>
  (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;

describe('SessionPageHead', () => {
  describe.each(PAGES)('on the $name page', ({ place, page, title, crumbs }) => {
    it('draws the name, then the crumbs, then the page head, all inside one head', async () => {
      go({ to: place });
      renderFramed({ page });
      await waitFor(() => expect(pageSlotOf().childElementCount).toBeGreaterThan(0));

      const head = headOf();
      const name = within(head).getByTestId('overview-title');
      const trail = head.querySelector('[data-session-crumbs]');
      if (trail === null) {
        throw new Error('no crumbs in the head');
      }
      expect(head.getAttribute('data-head-nav')).toBe('crumbs');
      expect(isBefore(name, trail)).toBe(true);
      expect(isBefore(trail, pageSlotOf())).toBe(true);
      within(pageSlotOf()).getByText(title);
      for (const crumb of crumbs) {
        within(trail instanceof HTMLElement ? trail : head).getByText(crumb);
      }
    });

    it('draws nothing of the page head outside the session head', async () => {
      go({ to: place });
      renderFramed({ page });
      await waitFor(() => expect(pageSlotOf().childElementCount).toBeGreaterThan(0));

      const outside = [...document.querySelectorAll('[data-slot="pane-title-row"]')].filter(
        (row) => !headOf().contains(row),
      );
      expect(outside).toEqual([]);
    });

    it('opens the Overview when the session name is clicked', async () => {
      go({ to: place });
      renderFramed({ page });
      await waitFor(() => expect(pageSlotOf().childElementCount).toBeGreaterThan(0));

      fireEvent.click(within(headOf()).getByTestId('overview-title'));

      expect(placeView()).toMatchObject({ lens: null, target: null, agentId: null });
    });

    it('starts a rename from F2 and never from a double click on the name', async () => {
      go({ to: place });
      renderFramed({ page });
      await waitFor(() => expect(pageSlotOf().childElementCount).toBeGreaterThan(0));
      const name = within(headOf()).getByTestId('overview-title');

      fireEvent.doubleClick(name);
      expect(screen.queryByRole('textbox', { name: 'Session title' })).toBeNull();

      fireEvent.keyDown(name, { key: 'F2' });
      screen.getByRole('textbox', { name: 'Session title' });
    });

    it('goes back through the first crumb to the Overview', async () => {
      go({ to: place });
      renderFramed({ page });
      await waitFor(() => expect(pageSlotOf().childElementCount).toBeGreaterThan(0));

      fireEvent.click(within(headOf()).getByRole('button', { name: 'Back to Overview' }));

      expect(placeView()).toMatchObject({ lens: null, target: null });
    });
  });

  it('opens the page of a middle crumb from the artifact page', async () => {
    go({ to: ARTIFACT_PLACE });
    renderFramed({ page: ArtifactPage });
    await waitFor(() => expect(pageSlotOf().childElementCount).toBeGreaterThan(0));

    fireEvent.click(within(headOf()).getByRole('button', { name: 'Artifacts' }));

    expect(placeView()).toMatchObject({ lens: 'plans', target: null });
  });

  it('puts the artifact state pill right after the title and keeps it out of the actions', async () => {
    go({ to: ARTIFACT_PLACE });
    renderFramed({ page: ArtifactPage });
    await waitFor(() => expect(pageSlotOf().childElementCount).toBeGreaterThan(0));

    const title = within(pageSlotOf()).getByTestId('artifact-title');
    const pill = within(pageSlotOf()).getByTestId('artifact-state-chip');
    const actions = within(pageSlotOf()).getByRole('button', { name: 'Copy as Markdown' });
    expect(title.parentElement?.contains(pill)).toBe(true);
    expect(isBefore(pill, actions)).toBe(true);
    expect(actions.parentElement?.contains(pill)).toBe(false);
  });

  describe.each(EDGE_PAGES)('on the $name page', ({ place, page }) => {
    it('puts the head on the left edge of the content column', async () => {
      go({ to: place });
      renderFramed({ page });
      await waitFor(() => expect(pageSlotOf().childElementCount).toBeGreaterThan(0));

      const headColumn = headOf().closest('[data-page-column]');
      const bodyColumn = document.querySelector('[data-page-body] [data-page-column]');
      if (!(headColumn instanceof HTMLElement) || !(bodyColumn instanceof HTMLElement)) {
        throw new Error('no page column');
      }
      expect(headColumn.getAttribute('data-width')).toBe('column');
      expect(edgeOf({ column: bodyColumn })).toBe(edgeOf({ column: headColumn }));
    });
  });

  it('keeps the head tabs on a tab page and gives it no page slot', async () => {
    go({ to: sessionPlace({ sessionId: FLOW_SESSION_ID }) });
    renderFramed({ page: ArtifactPage });

    await waitFor(() => expect(headOf().getAttribute('data-head-nav')).toBe('tabs'));
    expect(headOf().querySelector('[data-session-head-page]')).toBeNull();
  });
});

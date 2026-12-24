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
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { PaneShell, PaneTitleRow } from '@goodboy/ui';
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
import { ArtifactShellMeta } from '../../../../features/artifacts/components/ArtifactShell/ArtifactShellMeta';
import { artifactStateOf } from '../../../../features/artifacts/artifactStateOf';
import { NO_PLAN_STATE_INPUTS } from '../../../../features/plans/planStateInputs';
import { branchPlace, sessionPlace } from '../../../../store/slices/navigation/place';
import type { Place } from '../../../../store/slices/navigation/types';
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
      title="Rollout plan for payments-api"
      actions={<button type="button">Copy as Markdown</button>}
      meta={
        <ArtifactShellMeta
          kind="report"
          state={artifactStateOf({
            kind: 'report',
            status: 'superseded',
            isNew: false,
            ...NO_PLAN_STATE_INPUTS,
          })}
          at={null}
        />
      }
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

const LeadTitleStandIn = () => (
  <PageHeadFill>
    <PaneTitleRow
      title="Rebase ledger-core on main"
      meta={<span>feat/ledger-rounding</span>}
      actions={<button type="button">Stop run</button>}
    />
  </PageHeadFill>
);

type PageCase = {
  readonly name: string;
  readonly place: Place;
  readonly page: () => React.JSX.Element;
  readonly title: string;
  readonly word: string;
};

const PAGES: ReadonlyArray<PageCase> = [
  {
    name: 'artifact',
    place: ARTIFACT_PLACE,
    page: ArtifactPage,
    title: 'Rollout plan for payments-api',
    word: 'Artifacts',
  },
  {
    name: 'branch',
    place: BRANCH_PLACE,
    page: BranchPageStandIn,
    title: 'Round ledger totals once, at the end',
    word: 'Overview',
  },
  {
    name: 'Lead',
    place: LEAD_PLACE,
    page: LeadTitleStandIn,
    title: 'Rebase ledger-core on main',
    word: 'Overview',
  },
];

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

const goCold = ({ to }: GoParams): void => {
  go({ to });
  act(() => useAppStore.setState({ navigation: {} }));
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

const isBefore = (first: Element, second: Element): boolean =>
  (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;

describe('SessionPageHead', () => {
  describe.each(PAGES)('on the $name page', ({ place, page, title, word }) => {
    it('draws one back button, then the page head, and nothing else before the title', async () => {
      goCold({ to: place });
      renderFramed({ page });
      await waitFor(() => expect(pageSlotOf().childElementCount).toBeGreaterThan(0));

      const head = headOf();
      const backs = head.querySelectorAll('[data-slot="back"]');
      expect(head.getAttribute('data-head-nav')).toBe('page');
      expect(backs).toHaveLength(1);
      expect(backs[0]?.textContent).toBe(`Back to ${word}`);
      const heading = within(pageSlotOf()).getByText(title);
      expect([...head.querySelectorAll('button')].filter((one) => isBefore(one, heading))).toEqual([
        backs[0],
      ]);
    });

    it('draws no New, no Close and no session name', async () => {
      go({ to: place });
      renderFramed({ page });
      await waitFor(() => expect(pageSlotOf().childElementCount).toBeGreaterThan(0));

      const head = within(headOf());
      expect(head.queryByRole('button', { name: 'New in this session' })).toBeNull();
      expect(head.queryByRole('button', { name: 'Close session' })).toBeNull();
      expect(head.queryByTestId('overview-title')).toBeNull();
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
  });

  it('says the kind and the state of an artifact as text under the title, with no pill', async () => {
    go({ to: ARTIFACT_PLACE });
    renderFramed({ page: ArtifactPage });
    await waitFor(() => expect(pageSlotOf().childElementCount).toBeGreaterThan(0));

    expect(within(pageSlotOf()).queryByTestId('artifact-state-chip')).toBeNull();
    expect(within(pageSlotOf()).getByTestId('artifact-shell-meta').textContent).toBe(
      'Report · Replaced · newer revision',
    );
  });

  it('puts the title of a plain page in the head, with its body left where it was', async () => {
    go({ to: ARTIFACT_PLACE });
    renderFramed({
      page: () => (
        <PaneShell page="activity" title="Activity">
          <p>one entry</p>
        </PaneShell>
      ),
    });
    await waitFor(() => expect(pageSlotOf().textContent).toContain('Activity'));

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(headOf().textContent).not.toContain('one entry');
  });

  it('keeps the head tabs on a tab page and gives it no page slot', async () => {
    go({ to: sessionPlace({ sessionId: FLOW_SESSION_ID }) });
    renderFramed({ page: ArtifactPage });

    await waitFor(() => expect(headOf().getAttribute('data-head-nav')).toBe('tabs'));
    expect(headOf().querySelector('[data-session-head-page]')).toBeNull();
  });
});

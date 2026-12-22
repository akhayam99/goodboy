// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../store/storyHarness')).dbModuleMock({
    listAskThreads: async () => [],
  }),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { selectIsAskOpen } from '../../../store/slices/ask/selectIsAskOpen';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { brandId } from '@goodboy/types';
import type { AgentId } from '@goodboy/types';
import type { LensKind } from '../../../store';
import type { TerminalTabId } from '../../../shared/types/terminal';
import { selectGridTool } from '../../../store/slices/drawer/selectGridTool';
import { selectDetailDrawer } from '../../../store/slices/drawer/selectDetailDrawer';
import { selectDockDrawer } from '../../../store/slices/drawer/selectDockDrawer';
import { ToastProvider } from '../../../shared/components/Toast';
import { ObjectMenuContext } from '../../../features/actions/components/ObjectMenuProvider/objectMenuContext';
import { installFakeResizeObserver } from '../../../test/fakeResizeObserver';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import { SessionWorkspace } from '../../../features/session/components/SessionWorkspace';
import { SessionHeadContext } from '../../../features/session/sessionHeadContext';
import { escapeLadder } from '../../../features/session/escapeLadder';
import { captureLocation } from '../../../store/slices/navigation/captureLocation';
import { sessionPlace } from '../../../store/slices/navigation/place';
import type { Place } from '../../../store/slices/navigation/types';
import {
  CHAT_ARTIFACTS,
  FLOW_AGENTS,
  FLOW_SESSION,
  FLOW_SESSION_ID,
  NOW,
  SESSIONS,
} from '../MockScene/scenes/flow-audit/fixtures';
import { seedShellChrome } from '../MockScene/scenes/shellChrome';
import { seedWorkflowRun } from '../MockScene/scenes/flow-audit/seeds';
import { SessionHead } from '.';
import { SessionCrumbs } from '../../../features/session/components/SessionCrumbs';

const TABS: ReadonlyArray<readonly [string, LensKind | null]> = [
  ['Overview', null],
  ['Artifacts', 'plans'],
  ['Context', 'context'],
];

const FIRST_ARTIFACT_ID = CHAT_ARTIFACTS[0]?.id ?? null;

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

const ARTIFACT_PLACE = sessionPlace({
  sessionId: FLOW_SESSION_ID,
  lens: 'plans',
  target: FIRST_ARTIFACT_ID === null ? null : { kind: 'artifact', artifactId: FIRST_ARTIFACT_ID },
});

afterEach(cleanup);

type GoParams = {
  readonly to: Place;
};

const go = ({ to }: GoParams): void => {
  act(() => useAppStore.getState().navigate({ to }));
};

const renderWorkspace = () =>
  render(
    <ToastProvider>
      <SessionHeadContext.Provider value={SessionHead}>
        <SessionWorkspace session={FLOW_SESSION} />
      </SessionHeadContext.Provider>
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

type HeadShape = {
  readonly nav: string | null;
  readonly isFirstRow: boolean;
  readonly headClass: string;
  readonly rowClass: string | null;
  readonly title: string | null;
  readonly pageTitles: ReadonlyArray<string>;
};

const shapeOf = (): HeadShape => {
  const head = headOf();
  const workspace = head.closest('[data-page-column]')?.parentElement ?? null;
  const row = head.querySelector('[data-slot="pane-title-row"]');
  const pageTitles = [...document.querySelectorAll('[data-page-header] h1')]
    .filter((title) => title.closest('[inert]') === null)
    .map((title) => title.textContent ?? '');
  return {
    nav: head.getAttribute('data-head-nav'),
    isFirstRow: workspace?.firstElementChild === head.closest('[data-page-column]'),
    headClass: head.className,
    rowClass: row?.className ?? null,
    title: head.querySelector('[data-testid="overview-title"]')?.textContent ?? null,
    pageTitles,
  };
};

const titleRowLabels = (): ReadonlyArray<string> => {
  const row = headOf().querySelector('[data-slot="pane-title-row"]');
  return [...(row?.querySelectorAll('button') ?? [])]
    .map((button) => button.getAttribute('aria-label') ?? button.textContent?.trim() ?? '')
    .slice(1);
};

const crumbLabels = (): ReadonlyArray<string> =>
  [...document.querySelectorAll('[data-session-crumbs] li')].map(
    (crumb) => crumb.textContent ?? '',
  );

const trailLabels = (): ReadonlyArray<string> => {
  const trail = headOf().querySelector('[data-session-trail]');
  return [...(trail?.querySelectorAll('button') ?? [])]
    .filter((button) => button.closest('[data-session-crumbs]') === null)
    .map((button) => button.getAttribute('aria-label') ?? button.textContent?.trim() ?? '');
};

const nameText = (): string =>
  document.querySelector('[data-testid="overview-title"]')?.textContent ?? '';

describe('the session head', () => {
  it('renders the same title row and tab strip at the same top on every session tab', () => {
    const shapes = TABS.map(([name, lens]) => {
      go({ to: sessionPlace({ sessionId: FLOW_SESSION_ID, lens }) });
      const view = renderWorkspace();
      const shape = shapeOf();
      const selected = document.querySelector('[data-session-head] [aria-selected="true"]');
      expect(selected?.textContent, name).toContain(name);
      view.unmount();
      return shape;
    });

    const first = shapes[0];
    expect(first?.nav).toBe('tabs');
    expect(first?.isFirstRow).toBe(true);
    expect(first?.title).toContain('Stop retried webhooks');
    for (const shape of shapes) {
      expect(shape).toEqual(first);
      expect(shape.pageTitles).toEqual([]);
    }
  });

  it('holds only New, More and Close in the title row on every tab', () => {
    go({ to: sessionPlace({ sessionId: FLOW_SESSION_ID, lens: 'context' }) });
    renderWorkspace();

    expect(titleRowLabels()).toEqual([
      'New in this session',
      'More session actions',
      'Close session',
    ]);
  });

  it('adds one Restore icon to the title row only while the session is maximized', () => {
    go({ to: sessionPlace({ sessionId: FLOW_SESSION_ID }) });
    const workspaceId = FLOW_SESSION.workspaceId;
    renderWorkspace();
    expect(screen.queryByRole('button', { name: 'Restore the sessions' })).toBeNull();

    act(() =>
      useAppStore.getState().setStageMaximized({ workspaceId, sessionId: FLOW_SESSION_ID }),
    );
    expect(titleRowLabels()).toEqual([
      'New in this session',
      'More session actions',
      'Restore the sessions',
      'Close session',
    ]);

    fireEvent.click(screen.getByRole('button', { name: 'Restore the sessions' }));
    expect(useAppStore.getState().shellStageMaximized[workspaceId]).toBeNull();
    expect(screen.queryByRole('button', { name: 'Restore the sessions' })).toBeNull();
  });

  it('starts the rename on a click of the title on the Overview, and on F2', () => {
    go({ to: sessionPlace({ sessionId: FLOW_SESSION_ID }) });
    renderWorkspace();

    fireEvent.click(within(headOf()).getByTestId('overview-title'));

    const field = screen.getByRole('textbox', { name: 'Session title' });
    fireEvent.keyDown(field, { key: 'Escape' });
    expect(screen.queryByRole('textbox', { name: 'Session title' })).toBeNull();
    fireEvent.keyDown(within(headOf()).getByTestId('overview-title'), { key: 'F2' });
    screen.getByRole('textbox', { name: 'Session title' });
    expect(captureLocation({ state: useAppStore.getState() }).place).toEqual(
      sessionPlace({ sessionId: FLOW_SESSION_ID }),
    );
  });

  it('opens the Overview on a click of the title on another tab, and renames on F2 there', () => {
    go({ to: sessionPlace({ sessionId: FLOW_SESSION_ID, lens: 'context' }) });
    renderWorkspace();

    fireEvent.keyDown(within(headOf()).getByTestId('overview-title'), { key: 'F2' });
    const field = screen.getByRole('textbox', { name: 'Session title' });
    fireEvent.keyDown(field, { key: 'Escape' });
    fireEvent.click(within(headOf()).getByTestId('overview-title'));

    expect(screen.queryByRole('textbox', { name: 'Session title' })).toBeNull();
    expect(captureLocation({ state: useAppStore.getState() }).place).toEqual(
      sessionPlace({ sessionId: FLOW_SESSION_ID }),
    );
  });

  it('opens the session menu on right click of the title row', () => {
    go({ to: sessionPlace({ sessionId: FLOW_SESSION_ID, lens: 'context' }) });
    const open = vi.fn();
    render(
      <ToastProvider>
        <ObjectMenuContext.Provider value={{ open }}>
          <SessionHeadContext.Provider value={SessionHead}>
            <SessionWorkspace session={FLOW_SESSION} />
          </SessionHeadContext.Provider>
        </ObjectMenuContext.Provider>
      </ToastProvider>,
    );

    const title = document.querySelector('[data-session-head] h1, [data-session-head] h2');
    if (title === null) {
      throw new Error('the session head shows no title');
    }
    fireEvent.contextMenu(title);

    expect(open).toHaveBeenCalledTimes(1);
    expect(open.mock.calls[0]?.[0]).toMatchObject({
      target: { kind: 'session', sessionId: FLOW_SESSION_ID },
    });
  });

  it('lists Rename, Pin, Stop all, Archive and Delete in More session actions', () => {
    go({ to: sessionPlace({ sessionId: FLOW_SESSION_ID, lens: 'context' }) });
    renderWorkspace();

    fireEvent.click(screen.getByRole('button', { name: 'More session actions' }));

    const rows = screen
      .getAllByRole('menuitem')
      .map((row) => row.textContent?.replace(/\s+/g, ' ').trim() ?? '');
    expect(rows).toHaveLength(5);
    for (const [index, word] of [
      'Rename',
      'Pin session',
      'Stop all running agents',
      'Archive',
      'Delete',
    ].entries()) {
      expect(rows[index]).toContain(word);
    }
    expect(rows.some((row) => row.includes('Ask about this session'))).toBe(false);
    expect(rows.some((row) => row.includes('Refresh session'))).toBe(false);
  });

  it('opens the Ask panel in the dock, leaves the Terminal as it was and keeps Ask out of the Context tab', () => {
    go({ to: sessionPlace({ sessionId: FLOW_SESSION_ID, lens: 'context' }) });
    renderWorkspace();
    act(() =>
      useAppStore.getState().openDrawer({
        kind: 'terminal',
        sessionId: FLOW_SESSION_ID,
        payload: { terminalId: brandId<TerminalTabId>({ value: 'term-ledger' }) },
      }),
    );

    expect(document.querySelector('[data-testid="context-ask"]')).toBeNull();
    act(() => useAppStore.getState().openAsk({ sessionId: FLOW_SESSION_ID }));

    expect(selectIsAskOpen({ state: useAppStore.getState(), sessionId: FLOW_SESSION_ID })).toBe(
      true,
    );
    expect(selectDetailDrawer({ state: useAppStore.getState() })).toBeNull();
    expect(selectGridTool({ state: useAppStore.getState(), kind: 'terminal' })).not.toBeNull();
  });

  it('keeps one menu on a detail page: the trail holds New and Close as icons, and no session menu', async () => {
    go({ to: ARTIFACT_PLACE });
    renderWorkspace();
    await waitFor(() => expect(headOf().getAttribute('data-head-nav')).toBe('crumbs'));

    expect(trailLabels()).toEqual(['New in this session', 'Close session']);
  });

  it('replaces the tabs with the session name and Artifacts on an artifact, and names the page once', async () => {
    expect(FIRST_ARTIFACT_ID).not.toBeNull();
    go({ to: ARTIFACT_PLACE });
    renderWorkspace();

    await waitFor(() => expect(headOf().getAttribute('data-head-nav')).toBe('crumbs'));
    const labels = crumbLabels();
    expect(labels.slice(0, 2)).toEqual([nameText(), 'Artifacts']);
    const titleRow = headOf().querySelector(
      '[data-session-head-page] [data-slot="pane-title-row"]',
    );
    const current = headOf().querySelector('[aria-current="page"]');
    expect(titleRow === null).toBe(current !== null);
    expect(labels).toHaveLength(current === null ? 2 : 3);
  });

  it('draws no back button in the title row, and the session name, first in the trail, goes back to the Overview', async () => {
    go({ to: sessionPlace({ sessionId: FLOW_SESSION_ID, lens: 'plans' }) });
    const tab = renderWorkspace();
    expect(document.querySelector('[data-session-back]')).toBeNull();
    tab.unmount();

    go({ to: ARTIFACT_PLACE });
    renderWorkspace();
    await waitFor(() => expect(headOf().getAttribute('data-head-nav')).toBe('crumbs'));

    const row = headOf().querySelector('[data-slot="pane-title-row"]');
    expect(row?.querySelector('[data-session-back]') ?? null).toBeNull();
    const backs = document.querySelectorAll<HTMLButtonElement>('[data-session-back]');
    expect(backs).toHaveLength(1);
    const back = backs[0] ?? null;
    expect(back?.getAttribute('data-testid')).toBe('overview-title');
    expect(back?.closest('[data-session-crumbs] li:first-child')).not.toBeNull();
    expect(back?.querySelector('svg')).toBeNull();

    act(() => back?.click());

    const { place } = captureLocation({ state: useAppStore.getState() });
    expect(place).toEqual(sessionPlace({ sessionId: FLOW_SESSION_ID }));
  });

  it.each([
    ['Artifacts', '[data-crumb="1"]', 'plans'],
    ['the session overview', '[data-session-back]', null],
  ] as const)('opens the place of %s when its crumb is pressed', async (_name, selector, lens) => {
    go({ to: ARTIFACT_PLACE });
    renderWorkspace();
    await waitFor(() => expect(crumbLabels().length).toBeGreaterThan(1));

    const crumb = document.querySelector(selector);
    expect(crumb).not.toBeNull();
    if (crumb !== null) {
      fireEvent.click(crumb);
    }

    const { place } = captureLocation({ state: useAppStore.getState() });
    expect(place.at === 'session' ? place.view : null).toMatchObject({ lens, target: null });
    await waitFor(() => expect(headOf().getAttribute('data-head-nav')).toBe('tabs'));
  });

  it('goes one crumb up on Esc', async () => {
    go({ to: ARTIFACT_PLACE });
    renderWorkspace();
    await waitFor(() => expect(headOf().getAttribute('data-head-nav')).toBe('crumbs'));

    act(() => escapeLadder({}));

    const { place } = captureLocation({ state: useAppStore.getState() });
    expect(place.at === 'session' ? place.view : null).toMatchObject({
      lens: 'plans',
      target: null,
      agentId: null,
    });
    await waitFor(() => expect(headOf().getAttribute('data-head-nav')).toBe('tabs'));
  });

  it('closes the session to Home with the Close button, which names ⌘W', async () => {
    go({ to: sessionPlace({ sessionId: FLOW_SESSION_ID }) });
    renderWorkspace();
    const close = await screen.findByRole('button', { name: 'Close session' });

    fireEvent.click(close);

    expect(captureLocation({ state: useAppStore.getState() }).place).toEqual({ at: 'home' });
    expect(useAppStore.getState().currentSessionId).toBeNull();
  });

  it('leaves the session where it is when Esc is pressed on a tab', async () => {
    go({ to: sessionPlace({ sessionId: FLOW_SESSION_ID }) });
    renderWorkspace();
    await screen.findByRole('button', { name: 'Close session' });

    act(() => escapeLadder({}));

    expect(captureLocation({ state: useAppStore.getState() }).place.at).toBe('session');
  });

  it('folds the middle crumbs of a five deep agent chain and opens a folded place', async () => {
    const template = FLOW_AGENTS[0];
    if (template === undefined) {
      throw new Error('no agent fixture');
    }
    const ids = [1, 2, 3, 4, 5].map((depth) =>
      brandId<AgentId>({ value: `mock-chain-agent-${depth}` }),
    );
    const chain = ids.map((id, index) => ({
      ...template,
      id,
      name: `Chain agent ${index + 1}`,
      workflowRunId: undefined,
      stepId: undefined,
      parentAgentId: ids[index - 1],
    }));
    useAppStore.setState({ sessionPhaseRuns: { [FLOW_SESSION_ID]: chain } });
    go({ to: sessionPlace({ sessionId: FLOW_SESSION_ID, agentId: ids[4] ?? null }) });
    render(
      <SessionCrumbs
        session={FLOW_SESSION}
        name={<span>Harborline checkout retry</span>}
        isPageNamed
      />,
    );

    expect(crumbLabels()).toEqual(['Harborline checkout retry', '', 'Chain agent 4']);

    fireEvent.click(screen.getByRole('button', { name: 'Show hidden crumbs' }));
    const menu = screen.getByRole('menu', { name: 'Hidden crumbs' });
    const rows = within(menu).getAllByRole('menuitem');
    expect(rows.map((row) => row.textContent)).toEqual([
      'Chain agent 1',
      'Chain agent 2',
      'Chain agent 3',
    ]);

    fireEvent.click(rows[1] ?? menu);

    const { place } = captureLocation({ state: useAppStore.getState() });
    expect(place.at === 'session' ? place.view.agentId : null).toBe(ids[1]);
  });

  it.each([
    [true, ['Harborline checkout retry']],
    [false, ['Harborline checkout retry', '']],
  ] as const)(
    'names a page once for a deep linked agent whose name is not loaded yet (title row: %s)',
    (isPageNamed, labels) => {
      useAppStore.setState({ sessionPhaseRuns: { [FLOW_SESSION_ID]: [] } });
      go({
        to: sessionPlace({
          sessionId: FLOW_SESSION_ID,
          agentId: brandId<AgentId>({ value: 'mock-agent-not-loaded' }),
        }),
      });
      render(
        <SessionCrumbs
          session={FLOW_SESSION}
          name={<span>Harborline checkout retry</span>}
          isPageNamed={isPageNamed}
        />,
      );

      expect(crumbLabels()).toEqual(labels);
      const current = document.querySelector('[data-crumb-current]');
      if (isPageNamed) {
        expect(current).toBeNull();
        return;
      }
      expect(current?.querySelector('[data-crumb-loading]')?.getAttribute('aria-label')).toBe(
        'Loading',
      );
    },
  );
});

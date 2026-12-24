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
  FLOW_SESSION,
  FLOW_SESSION_ID,
  NOW,
  SESSIONS,
} from '../MockScene/scenes/flow-audit/fixtures';
import { seedShellChrome } from '../MockScene/scenes/shellChrome';
import { seedWorkflowRun } from '../MockScene/scenes/flow-audit/seeds';
import { SessionHead } from '.';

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

const goCold = ({ to }: GoParams): void => {
  go({ to });
  act(() => useAppStore.setState({ navigation: {} }));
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

const backButton = (): HTMLElement => {
  const [back, ...others] = headOf().querySelectorAll<HTMLElement>('[data-slot="back"]');
  if (back === undefined || others.length > 0) {
    throw new Error('the head has no single back button');
  }
  return back;
};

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

  it('draws the back button first on a page below a tab, with no session name, no New and no Close', async () => {
    expect(FIRST_ARTIFACT_ID).not.toBeNull();
    go({ to: ARTIFACT_PLACE });
    renderWorkspace();
    await waitFor(() => expect(headOf().getAttribute('data-head-nav')).toBe('page'));

    expect(headOf().querySelector('button')).toBe(backButton());
    expect(within(headOf()).queryByTestId('overview-title')).toBeNull();
    expect(within(headOf()).queryByRole('button', { name: 'New in this session' })).toBeNull();
    expect(within(headOf()).queryByRole('button', { name: 'Close session' })).toBeNull();
  });

  it('draws no back button on a tab', () => {
    go({ to: sessionPlace({ sessionId: FLOW_SESSION_ID, lens: 'plans' }) });
    renderWorkspace();

    expect(headOf().getAttribute('data-head-nav')).toBe('tabs');
    expect(document.querySelector('[data-slot="back"]')).toBeNull();
  });

  it('names the parent when no page of the session came before, and lands on it', async () => {
    goCold({ to: ARTIFACT_PLACE });
    renderWorkspace();
    await waitFor(() => expect(backButton().textContent).toBe('Back to Artifacts'));

    fireEvent.click(backButton());

    const { place } = captureLocation({ state: useAppStore.getState() });
    expect(place.at === 'session' ? place.view : null).toMatchObject({
      lens: 'plans',
      target: null,
    });
    await waitFor(() => expect(headOf().getAttribute('data-head-nav')).toBe('tabs'));
  });

  it('names the page that was on screen before, and lands on it', async () => {
    go({ to: sessionPlace({ sessionId: FLOW_SESSION_ID, lens: 'context' }) });
    go({ to: ARTIFACT_PLACE });
    renderWorkspace();
    await waitFor(() => expect(backButton().textContent).toBe('Back to Context'));

    fireEvent.click(backButton());

    expect(captureLocation({ state: useAppStore.getState() }).place).toEqual(
      sessionPlace({ sessionId: FLOW_SESSION_ID, lens: 'context' }),
    );
  });

  it('names no page while the agents of the session are not read', () => {
    useAppStore.setState({ sessionPhaseRuns: {} });
    goCold({
      to: sessionPlace({
        sessionId: FLOW_SESSION_ID,
        agentId: brandId<AgentId>({ value: 'mock-agent-not-loaded' }),
      }),
    });
    renderWorkspace();

    expect(backButton().getAttribute('aria-label')).toBe('Back');
    expect(backButton().hasAttribute('disabled')).toBe(true);
  });

  it('keeps the page head and its Close in a split pane that has lost the focus', async () => {
    const other = SESSIONS.find((candidate) => candidate.id !== FLOW_SESSION.id);
    if (other === undefined) {
      throw new Error('no second session fixture');
    }
    goCold({ to: ARTIFACT_PLACE });
    act(() =>
      useAppStore.setState({
        shellStage: {
          [FLOW_SESSION.workspaceId]: {
            kind: 'split',
            axis: 'row',
            weights: [1, 1],
            children: [
              { kind: 'leaf', id: FLOW_SESSION_ID },
              { kind: 'leaf', id: other.id },
            ],
          },
        },
      }),
    );
    renderWorkspace();
    await waitFor(() => expect(backButton().textContent).toBe('Back to Artifacts'));
    const buttons = headOf().querySelectorAll('[data-slot="page-head-end"] button');
    expect(buttons[buttons.length - 1]?.getAttribute('aria-label')).toBe('Close session');

    act(() => useAppStore.setState({ currentSessionId: other.id }));

    expect(headOf().getAttribute('data-head-nav')).toBe('page');
    expect(backButton().textContent).toBe('Back to Artifacts');
    within(headOf()).getByRole('button', { name: 'Close session' });
  });

  it('goes where the back button says on Esc', async () => {
    goCold({ to: ARTIFACT_PLACE });
    renderWorkspace();
    await waitFor(() => expect(headOf().getAttribute('data-head-nav')).toBe('page'));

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
});

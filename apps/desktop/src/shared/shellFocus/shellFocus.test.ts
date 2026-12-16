// @vitest-environment happy-dom

import { brandId } from '@goodboy/types';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArtifactId, SessionId, WorkspaceId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import type { TerminalTabId } from '../types/terminal';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../store/storyHarness';
import { gridWithLayout } from '../../store/slices/drawer/dockTabs/gridWithLayout';
import { gridWithStageTool } from '../../store/slices/drawer/dockStage/gridWithStageTool';
import { panelFocusKeyOf } from '../../store/slices/drawer/panelFocusKeyOf';
import { shellPanelsOf } from '../../store/slices/drawer/shellPanelsOf';
import type { DrawerRequest } from '../../store/slices/drawer/state';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../store/storyHarness')).dbModuleMock());
vi.mock('../lib/db', async () => (await import('../../store/storyHarness')).dbLibModuleMock());

import { closeSlot } from '../../app/hooks/useAppShortcuts/closeSlot';
import { useSidebarHidden } from '../../app/hooks/useSidebarHidden';
import { resetShellLayout } from '../../features/settings/resetShellLayout';
import { focusStageSession } from '../navigation/focusStageSession';
import { selectIsSessionShown } from '../navigation/selectIsSessionShown';
import { toggleTerminalDock } from '../../features/terminal/toggleTerminalDock';
import { focusPanelElement } from './focusPanelElement';
import { focusShellPanel } from './focusShellPanel';
import { moveKeyboardToCell } from './moveKeyboardToCell';
import { splitShellColumn } from './splitShellColumn';
import { stepPanelFocus } from './stepPanelFocus';
import { toggleMaximizeShellPanel } from './toggleMaximizeShellPanel';

const SESSION_ID = brandId<SessionId>({ value: 'session-harborline' });

const TERMINAL: DrawerRequest = {
  kind: 'terminal',
  sessionId: null,
  payload: { terminalId: brandId<TerminalTabId>({ value: 'term-harborline' }) },
};

const BROWSER: DrawerRequest = { kind: 'browser', sessionId: null, payload: null };

const PLAN: DrawerRequest = {
  kind: 'artifact-document',
  sessionId: SESSION_ID,
  payload: { artifactId: brandId<ArtifactId>({ value: 'plan-payments-api' }), revision: null },
};

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({
    sessions: [aSession({ id: SESSION_ID })],
    currentSessionId: SESSION_ID,
  });
});

afterEach(() => {
  document.body.innerHTML = '';
});

const focusKey = (): string =>
  panelFocusKeyOf({ panels: shellPanelsOf({ state: store.getState() }) });

const tools = (): ReadonlyArray<ReadonlyArray<string>> =>
  shellPanelsOf({ state: store.getState() }).tools.map((column) =>
    column.map((panel) => panel.kind),
  );

const stackPair = (): void => {
  store.setState({
    drawerGrid: gridWithLayout({
      grid: store.getState().drawerGrid,
      layout: { columns: [['terminal', 'browser']], groups: {} },
      active: null,
    }),
  });
};

type KeysParams = {
  readonly keys: ReadonlyArray<string>;
};

const mountTargets = ({ keys }: KeysParams): void => {
  keys.forEach((key) => {
    const target = document.createElement('div');
    target.tabIndex = -1;
    target.dataset.dockFocus = key;
    document.body.append(target);
  });
};

const focusedTarget = (): string | null =>
  document.activeElement instanceof HTMLElement
    ? (document.activeElement.dataset.dockFocus ?? null)
    : null;

describe('the frame focus', () => {
  it('walks page, detail and the tools with F6 and back with shift F6, moving the keyboard too', () => {
    store.getState().openDrawer(TERMINAL);
    store.getState().openDrawer(BROWSER);
    store.getState().openDrawer(PLAN);
    mountTargets({ keys: ['page', 'detail', 'terminal', 'browser'] });
    focusShellPanel({ key: 'page' });

    const walk = [1, 1, 1, 1].map(() => {
      stepPanelFocus({ step: 1 });
      return [focusKey(), focusedTarget()];
    });
    stepPanelFocus({ step: -1 });

    expect(walk).toEqual([
      ['detail', 'detail'],
      ['terminal', 'terminal'],
      ['browser', 'browser'],
      ['page', 'page'],
    ]);
    expect(focusKey()).toBe('browser');
    expect(tools()).toEqual([['terminal'], ['browser']]);
  });

  it('walks a tool staged between the sessions right after the page', () => {
    store.getState().openDrawer(BROWSER);
    store.getState().openDrawer(TERMINAL);
    const staged = gridWithStageTool({ grid: store.getState().drawerGrid, key: 'browser' });
    expect(staged).not.toBeNull();
    store.setState({ drawerGrid: staged ?? store.getState().drawerGrid });
    mountTargets({ keys: ['page', 'browser', 'terminal'] });
    focusShellPanel({ key: 'page' });
    focusPanelElement({ key: 'page' });

    const walk = [1, 1, 1].map(() => {
      stepPanelFocus({ step: 1 });
      return focusedTarget();
    });
    stepPanelFocus({ step: -1 });

    expect(walk).toEqual(['browser', 'terminal', 'page']);
    expect(focusedTarget()).toBe('terminal');
  });

  it('writes nothing when the panel named already has the focus', () => {
    store.getState().openDrawer(TERMINAL);
    const before = store.getState();

    focusShellPanel({ key: 'terminal' });

    expect(store.getState()).toBe(before);
  });

  it('closes the focused tool with cmd shift W and keeps the other open', () => {
    store.getState().openDrawer(TERMINAL);
    store.getState().openDrawer(BROWSER);
    focusShellPanel({ key: 'terminal' });

    closeSlot({});

    expect(tools()).toEqual([['browser']]);
  });

  it('closes the focused detail and leaves the tools', () => {
    store.getState().openDrawer(TERMINAL);
    store.getState().openDrawer(PLAN);

    closeSlot({});

    expect(shellPanelsOf({ state: store.getState() }).detail).toBeNull();
    expect(tools()).toEqual([['terminal']]);
  });

  it('focuses an open Terminal with ctrl backtick first, then closes it', () => {
    store.setState({ currentWorkspaceId: brandId<WorkspaceId>({ value: 'ws-northwind' }) });
    store.getState().openDrawer(TERMINAL);
    store.getState().openDrawer(BROWSER);
    mountTargets({ keys: ['terminal', 'browser'] });

    toggleTerminalDock({ isToggle: true, shouldFocusFirst: true });
    expect([focusKey(), focusedTarget(), tools()]).toEqual([
      'terminal',
      'terminal',
      [['terminal'], ['browser']],
    ]);

    toggleTerminalDock({ isToggle: true, shouldFocusFirst: true });
    expect(tools()).toEqual([['browser']]);
  });

  it('closes an open Terminal from its rail button even when it has no focus', () => {
    store.setState({ currentWorkspaceId: brandId<WorkspaceId>({ value: 'ws-northwind' }) });
    store.getState().openDrawer(TERMINAL);
    store.getState().openDrawer(BROWSER);

    toggleTerminalDock({ isToggle: true });

    expect(tools()).toEqual([['browser']]);
  });

  it('keeps the height of two stacked panels and goes back to the start on a reset', () => {
    store.getState().openDrawer(TERMINAL);
    store.getState().openDrawer(BROWSER);
    stackPair();

    splitShellColumn({ keys: ['terminal', 'browser'], share: 0.7234 });
    expect(store.getState().drawerGrid.splits).toEqual({ 'terminal/browser': 0.723 });

    splitShellColumn({ keys: ['terminal', 'browser'], share: null });
    expect(store.getState().drawerGrid.splits).toEqual({});
  });

  it('writes no height for panels that are no longer stacked that way', () => {
    store.getState().openDrawer(TERMINAL);
    store.getState().openDrawer(BROWSER);
    const before = store.getState().drawerGrid;

    splitShellColumn({ keys: ['terminal', 'browser'], share: 0.4 });

    expect(store.getState().drawerGrid).toBe(before);
  });
});

describe('the maximize key', () => {
  it('maximizes the panel in front, then restores on the next press', () => {
    store.getState().openDrawer(TERMINAL);
    store.getState().openDrawer(BROWSER);
    focusShellPanel({ key: 'browser' });

    toggleMaximizeShellPanel({});
    expect(store.getState().maximizedDock).toBe('browser');

    toggleMaximizeShellPanel({});
    expect(store.getState().maximizedDock).toBeNull();
  });

  it('does nothing while no panel has the focus', () => {
    toggleMaximizeShellPanel({});

    expect(store.getState().maximizedDock ?? null).toBeNull();
  });
});

const OTHER_ID = brandId<SessionId>({ value: 'session-beside' });

const splitStage = (): WorkspaceId => {
  const workspaceId = brandId<WorkspaceId>({ value: 'workspace-harborline' });
  store.setState({
    currentWorkspaceId: workspaceId,
    sessions: [aSession({ id: SESSION_ID }), aSession({ id: OTHER_ID })],
    shellStageMaximized: {},
    shellStage: {
      [workspaceId]: {
        kind: 'split',
        axis: 'row',
        weights: [0.5, 0.5],
        children: [
          { kind: 'leaf', id: SESSION_ID },
          { kind: 'leaf', id: OTHER_ID },
        ],
      },
    },
  });
  return workspaceId;
};

describe('the sessions side by side and the keyboard', () => {
  it('maximizes the session in front wherever the cursor is, then restores it', () => {
    const workspaceId = splitStage();

    toggleMaximizeShellPanel({});
    expect(store.getState().shellStageMaximized[workspaceId]).toBe(SESSION_ID);

    toggleMaximizeShellPanel({});
    expect(store.getState().shellStageMaximized[workspaceId] ?? null).toBeNull();
  });

  it('closes the session in front with cmd shift W, not the drawer beside it', async () => {
    splitStage();
    store.getState().openDrawer(PLAN);
    focusShellPanel({ key: 'page' });
    const closeStageCell = vi.fn(async () => ({ isDone: true, sentence: null }));
    const closeDrawer = vi.fn();
    const closeDrawerEntry = vi.fn();
    store.setState({ closeStageCell, closeDrawer, closeDrawerEntry });

    closeSlot({});

    await vi.waitFor(() => expect(closeStageCell).toHaveBeenCalledTimes(1));
    expect(closeStageCell).toHaveBeenCalledWith(expect.objectContaining({ sessionId: SESSION_ID }));
    expect(closeDrawer).not.toHaveBeenCalled();
    expect(closeDrawerEntry).not.toHaveBeenCalled();
  });

  it('leaves the sessions alone while a tool has the focus', () => {
    const workspaceId = splitStage();
    store.getState().openDrawer(TERMINAL);
    focusShellPanel({ key: 'terminal' });

    toggleMaximizeShellPanel({});

    expect(store.getState().shellStageMaximized[workspaceId] ?? null).toBeNull();
    expect(store.getState().maximizedDock).toBe('terminal');
  });

  it('takes the keyboard out of the old cell, and leaves a field outside the cells alone', () => {
    document.body.innerHTML = `
      <input id="outside" />
      <div tabindex="-1" data-pane-cell="${SESSION_ID}"><input id="inside" /></div>
      <div tabindex="-1" data-pane-cell="${OTHER_ID}"></div>`;

    document.querySelector<HTMLElement>('#inside')?.focus();
    moveKeyboardToCell({ sessionId: OTHER_ID });
    expect(document.activeElement?.getAttribute('data-pane-cell')).toBe(OTHER_ID);

    document.querySelector<HTMLElement>('#outside')?.focus();
    moveKeyboardToCell({ sessionId: SESSION_ID });
    expect(document.activeElement?.id).toBe('outside');
  });

  it('moves the keyboard to a cell that mounts on the next frame', async () => {
    document.body.innerHTML = `
      <div tabindex="-1" data-pane-cell="${SESSION_ID}"><input id="inside" /></div>`;
    document.querySelector<HTMLElement>('#inside')?.focus();

    moveKeyboardToCell({ sessionId: OTHER_ID });
    document.body.insertAdjacentHTML(
      'beforeend',
      `<div tabindex="-1" data-pane-cell="${OTHER_ID}"></div>`,
    );
    await new Promise((resolve) => requestAnimationFrame(resolve));

    expect(document.activeElement?.getAttribute('data-pane-cell')).toBe(OTHER_ID);
  });

  it('keeps the open plan of the cell it focuses', () => {
    splitStage();
    const plan = brandId<ArtifactId>({ value: 'plan-notify-relay' });
    store.setState({
      activeLens: { [OTHER_ID]: 'plans' },
      focusedArtifactId: { [OTHER_ID]: plan },
    });

    focusStageSession({ sessionId: OTHER_ID });

    expect(store.getState().currentSessionId).toBe(OTHER_ID);
    expect(store.getState().focusedArtifactId[OTHER_ID]).toBe(plan);
  });

  it('counts a session as hidden while the one beside it is maximized', () => {
    const workspaceId = splitStage();
    expect(selectIsSessionShown({ state: store.getState(), sessionId: OTHER_ID })).toBe(true);

    store.setState({ shellStageMaximized: { [workspaceId]: SESSION_ID } });

    expect(selectIsSessionShown({ state: store.getState(), sessionId: OTHER_ID })).toBe(false);
    expect(selectIsSessionShown({ state: store.getState(), sessionId: SESSION_ID })).toBe(true);
  });
});

describe('the layout reset and the sidebar setting', () => {
  it('restores a maximized tool when it resets the panels', async () => {
    const resetDockGrid = vi.fn(async () => false);
    store.setState({
      maximizedDock: 'terminal',
      resetDockGrid,
      saveSetting: vi.fn(async () => undefined),
    });

    await resetShellLayout({ sessionId: null });

    expect(store.getState().maximizedDock ?? null).toBeNull();
    expect(resetDockGrid).toHaveBeenCalledTimes(1);
  });

  it('leaves the panels of a workspace opened while the sidebar was saving', async () => {
    const harborline = brandId<WorkspaceId>({ value: 'workspace-harborline' });
    const northwind = brandId<WorkspaceId>({ value: 'workspace-northwind' });
    const resetDockGrid = vi.fn(async () => true);
    store.setState({
      currentWorkspaceId: harborline,
      maximizedDock: 'terminal',
      resetDockGrid,
      saveSetting: vi.fn(async () => {
        store.setState({ currentWorkspaceId: northwind });
      }),
    });

    await resetShellLayout({ sessionId: null });

    expect(resetDockGrid).not.toHaveBeenCalled();
    expect(store.getState().maximizedDock).toBe('terminal');
  });

  it('shows an error when the sidebar setting fails to save, and a retry saves it', async () => {
    const reportError = vi.fn();
    const saveSetting = vi
      .fn()
      .mockRejectedValueOnce(new Error('disk full'))
      .mockResolvedValueOnce(undefined);
    store.setState({ reportError, saveSetting });
    const { result } = renderHook(() => useSidebarHidden());

    act(() => result.current.toggle());
    await vi.waitFor(() =>
      expect(reportError).toHaveBeenCalledWith(
        expect.objectContaining({ title: "Couldn't hide the sidebar" }),
      ),
    );

    act(() => result.current.toggle());
    await vi.waitFor(() => expect(saveSetting).toHaveBeenCalledTimes(2));
    expect(reportError).toHaveBeenCalledTimes(1);
  });
});

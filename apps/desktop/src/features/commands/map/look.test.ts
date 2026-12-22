vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { innerColumnStore } from '@goodboy/ui';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import { selectGridTool } from '../../../store/slices/drawer/selectGridTool';
import { getAppliedMaterial, switchMaterial } from '../../../shared/lib/material';
import type { PlanInputStep } from '../plan';
import type { AnyVoiceCommand } from '../voiceCommand';
import { voiceTurnListOf } from '../../../test/voiceTurnListOf';

const zoom = vi.hoisted(() => ({
  zoomIn: vi.fn(async () => undefined),
  zoomOut: vi.fn(async () => undefined),
  zoomReset: vi.fn(async () => undefined),
  zoomTo: vi.fn(async (_params: { readonly factor: number }) => undefined),
  currentZoom: vi.fn(() => 2.5),
}));

vi.mock('../../../shared/lib/zoom', () => zoom);

const WORKSPACE = brandId<WorkspaceId>({ value: 'ws-northwind' });

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('./commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({ currentWorkspaceId: WORKSPACE });
  switchMaterial({ to: 'solid' });
  vi.clearAllMocks();
});

const runStep = async ({ step }: { readonly step: PlanInputStep }) => {
  const kit = voiceTestKit({ store, extra: commandMap });
  await store.getState().startPlan({
    utterance: 'test',
    ports: kit.ports,
    steps: [step],
  });
  return store.getState().voicePlan?.steps[0];
};

const undoLast = async (): Promise<boolean> => {
  const entry = voiceTurnListOf({ state: store.getState() })[0];
  return store.getState().undoHistoryEntry({
    entryId: entry?.id ?? '',
    ports: voiceTestKit({ store, extra: commandMap }).ports,
  });
};

describe('window.translucent', () => {
  it('turns the glass material on and the undo turns it off again', async () => {
    const step = await runStep({
      step: { commandId: 'window.translucent', args: { mode: 'on' } },
    });

    expect(step?.status).toBe('done');
    expect(getAppliedMaterial()).toBe('glass');
    expect(await undoLast()).toBe(true);
    expect(getAppliedMaterial()).toBe('solid');
  });

  it("refuses a mode that isn't on or off", async () => {
    const step = await runStep({
      step: { commandId: 'window.translucent', args: { mode: 'maybe' } },
    });

    expect(step?.status).toBe('failed');
    expect(getAppliedMaterial()).toBe('solid');
  });
});

describe('sidebar.toggle', () => {
  it('saves the hidden setting and the undo saves the shown one', async () => {
    const saveSetting = vi.fn(async () => undefined);
    store.setState({ saveSetting });

    const step = await runStep({ step: { commandId: 'sidebar.toggle', args: { mode: 'hide' } } });

    expect(step?.status).toBe('done');
    expect(saveSetting).toHaveBeenLastCalledWith('sidebar.hidden', '1');
    expect(await undoLast()).toBe(true);
    expect(saveSetting).toHaveBeenLastCalledWith('sidebar.hidden', '0');
  });

  it('fails in plain words and records nothing when the save throws, then works on retry', async () => {
    store.setState({
      saveSetting: vi.fn(async () => {
        throw new Error('db down');
      }),
    });
    await runStep({ step: { commandId: 'sidebar.toggle', args: { mode: 'hide' } } });

    const failed = store.getState().voicePlan?.steps[0];
    expect(failed?.status).toBe('failed');
    expect(failed?.reason).toBe("Couldn't change the sidebar.");
    expect(
      voiceTurnListOf({ state: store.getState() }).filter((entry) => entry.status === 'done'),
    ).toEqual([]);

    const saveSetting = vi.fn(async () => undefined);
    store.setState({ saveSetting });
    await store
      .getState()
      .retryStep({ planId: store.getState().voicePlan?.id ?? '', stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
    expect(saveSetting).toHaveBeenCalledTimes(1);
  });
});

describe('dock.open, dock.close and dock.maximize', () => {
  it('opens a tool in the dock and the undo closes exactly that tool', async () => {
    const step = await runStep({ step: { commandId: 'dock.open', args: { tool: 'monitoring' } } });

    expect(step?.status).toBe('done');
    expect(selectGridTool({ state: store.getState(), kind: 'monitoring' })).not.toBeNull();
    expect(await undoLast()).toBe(true);
    expect(selectGridTool({ state: store.getState(), kind: 'monitoring' })).toBeNull();
  });

  it("closes an open tool and says so when the tool isn't open", async () => {
    const closed = await runStep({
      step: { commandId: 'dock.close', args: { tool: 'monitoring' } },
    });

    expect(closed?.reason).toBe("The monitoring panel isn't open.");

    store.getState().openDrawer({ kind: 'monitoring', sessionId: null, payload: null });
    const step = await runStep({ step: { commandId: 'dock.close', args: { tool: 'monitoring' } } });

    expect(step?.status).toBe('done');
    expect(selectGridTool({ state: store.getState(), kind: 'monitoring' })).toBeNull();
  });

  it("maximizes only a tool that is open and refuses a tool that doesn't exist", async () => {
    const notOpen = await runStep({
      step: { commandId: 'dock.maximize', args: { tool: 'monitoring' } },
    });
    store.getState().openDrawer({ kind: 'monitoring', sessionId: null, payload: null });
    const open = await runStep({
      step: { commandId: 'dock.maximize', args: { tool: 'monitoring' } },
    });
    const unknown = await runStep({ step: { commandId: 'dock.open', args: { tool: 'toaster' } } });

    expect(notOpen?.status).toBe('failed');
    expect(open?.status).toBe('done');
    expect(store.getState().maximizedDock).toBe('monitoring');
    expect(unknown?.status).toBe('failed');
  });

  it('opens Ask on the session the plan saw, not the one on screen at run time', async () => {
    const openDrawer = vi.spyOn(store.getState(), 'openDrawer');
    store.setState({ currentSessionId: brandId<SessionId>({ value: 'sess-moved-to' }) });

    const step = await runStep({
      step: { commandId: 'dock.open', args: { tool: 'ask', session: 'sess-seen' } },
    });
    const none = await runStep({ step: { commandId: 'dock.open', args: { tool: 'ask' } } });

    expect(step?.status).toBe('done');
    expect(step?.describe).toContain(' panel on ');
    expect(openDrawer).toHaveBeenCalledWith({ kind: 'ask', sessionId: 'sess-seen', payload: null });
    expect(none?.reason).toBe('Say which session to ask about.');
  });

  it('refuses to open a tool with no workspace', async () => {
    store.setState({ currentWorkspaceId: null });

    const step = await runStep({ step: { commandId: 'dock.open', args: { tool: 'browser' } } });

    expect(step?.reason).toBe('Open a workspace first.');
  });
});

describe('zoom', () => {
  it('zooms in at the top and the undo gives back the exact level it saw', async () => {
    await runStep({ step: { commandId: 'zoom.in', args: {} } });

    expect(zoom.zoomIn).toHaveBeenCalledTimes(1);
    expect(await undoLast()).toBe(true);
    expect(zoom.zoomOut).not.toHaveBeenCalled();
    expect(zoom.zoomTo).toHaveBeenLastCalledWith({ factor: 2.5 });
  });

  it('resets the zoom and the undo restores the level before', async () => {
    zoom.currentZoom.mockReturnValueOnce(1.3);
    const reset = await runStep({ step: { commandId: 'zoom.reset', args: {} } });

    expect(zoom.zoomReset).toHaveBeenCalledTimes(1);
    expect(reset?.undoId).not.toBeNull();
    expect(await undoLast()).toBe(true);
    expect(zoom.zoomTo).toHaveBeenLastCalledWith({ factor: 1.3 });
  });

  it('sets a spoken level and refuses one out of range', async () => {
    const set = await runStep({ step: { commandId: 'zoom.set', args: { percent: 150 } } });
    const tooBig = await runStep({ step: { commandId: 'zoom.set', args: { percent: 900 } } });

    expect(set?.describe).toBe('Set the zoom to 150%');
    expect(zoom.zoomTo).toHaveBeenCalledWith({ factor: 1.5 });
    expect(tooBig?.reason).toBe('Say a zoom between 50 and 250 percent.');
  });
});

describe('innerColumn.toggle', () => {
  const registerColumn = () => {
    const shown = { isShown: true };
    const column = {
      id: 'rail',
      label: 'Hide sessions',
      toggle: () => {
        shown.isShown = !shown.isShown;
        innerColumnStore.rename({ key, label: shown.isShown ? 'Hide sessions' : 'Show sessions' });
      },
    };
    const key = innerColumnStore.add({ column });
    return { shown, key };
  };

  it('look-18 hides a shown column, keeps a hidden one hidden, and the undo shows it back', async () => {
    const { shown, key } = registerColumn();

    const hidden = await runStep({
      step: { commandId: 'innerColumn.toggle', args: { mode: 'hide' } },
    });

    expect(hidden?.describe).toBe('Hide the inner column');
    expect(shown.isShown).toBe(false);

    const again = await runStep({
      step: { commandId: 'innerColumn.toggle', args: { mode: 'hide' } },
    });

    expect(again?.status).toBe('done');
    expect(shown.isShown).toBe(false);

    await runStep({ step: { commandId: 'innerColumn.toggle', args: { mode: 'show' } } });
    await runStep({ step: { commandId: 'innerColumn.toggle', args: { mode: 'hide' } } });
    expect(await undoLast()).toBe(true);
    expect(shown.isShown).toBe(true);
    innerColumnStore.remove({ key });
  });
});

describe('menu.resetPanels', () => {
  it('look-16 resets the layout from the board with no session', async () => {
    const saveSetting = vi.fn(async () => undefined);
    const resetDockGrid = vi.fn(async () => true);
    store.setState({ currentSessionId: null, saveSetting, resetDockGrid });

    const step = await runStep({ step: { commandId: 'menu.resetPanels', args: {} } });

    expect(step?.status).toBe('done');
    expect(step?.describe).toBe('Reset the panels');
    expect(resetDockGrid).toHaveBeenCalledWith({
      workspaceId: store.getState().currentWorkspaceId,
    });
  });

  it('look-16 names no session from inside one, because the layout belongs to the window', async () => {
    store.setState({
      currentSessionId: brandId<SessionId>({ value: 'sess-seen' }),
      saveSetting: vi.fn(async () => undefined),
      resetDockGrid: vi.fn(async () => true),
    });

    const step = await runStep({ step: { commandId: 'menu.resetPanels', args: {} } });

    expect(step?.status).toBe('done');
    expect(step?.describe).toBe('Reset the panels');
  });
});

describe('help.toggle', () => {
  it('look-17 opens the help only when it is closed and closes it only when open', async () => {
    store.setState({ isHelpOpen: false });

    const opened = await runStep({ step: { commandId: 'help.toggle', args: { mode: 'show' } } });
    await runStep({ step: { commandId: 'help.toggle', args: { mode: 'show' } } });

    expect(opened?.describe).toBe('Open the help');
    expect(store.getState().isHelpOpen).toBe(true);

    await runStep({ step: { commandId: 'help.toggle', args: { mode: 'hide' } } });

    expect(store.getState().isHelpOpen).toBe(false);
  });
});

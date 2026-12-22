// @vitest-environment happy-dom
const db = vi.hoisted(() => ({
  values: new Map<string, string>(),
}));

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../store/storyHarness')).dbModuleMock({
    setWorkspaceValue: vi.fn(
      async ({ workspaceId, value }: { readonly workspaceId: string; readonly value: string }) => {
        db.values.set(workspaceId, value);
      },
    ),
  }),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { BOARD_PLACE, sessionPlace } from '../../../../store/slices/navigation/place';
import { watchWindowDockGrid } from '../../../workspace/hooks/useWindowDockGrid/watchWindowDockGrid';
import { dockPanelEntries } from '../../../palette/sources/dockPanelEntries';
import { dropRailTool } from './dropRailTool';

const WS = brandId<WorkspaceId>({ value: 'ws-harborline' });
const LEDGER = brandId<SessionId>({ value: 'session-ledger-core' });
const NOTIFY = brandId<SessionId>({ value: 'session-notify-relay' });

let store: StoryStore;
let stop: (() => void) | null = null;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

const state = () => store.getState();

const settle = async () => {
  await vi.advanceTimersByTimeAsync(10);
};

type PlaceParams = {
  readonly sessionId: SessionId | null;
};

const goTo = async ({ sessionId }: PlaceParams) => {
  state().navigate({ to: sessionId === null ? BOARD_PLACE : sessionPlace({ sessionId }) });
  await settle();
};

const bottomKeys = () => state().drawerGrid.bottom?.keys ?? [];

const columnKinds = () =>
  state()
    .drawerGrid.columns.flat()
    .map((panel) => panel.kind);

beforeEach(async () => {
  vi.useFakeTimers();
  db.values.clear();
  await resetStoryStore();
  store.setState({
    currentWorkspaceId: WS,
    currentSessionId: null,
    sessions: [
      aSession({ id: LEDGER, workspaceId: WS }),
      aSession({ id: NOTIFY, workspaceId: WS }),
    ],
    setCurrentSession: async (id: SessionId | null) => {
      store.setState({ currentSessionId: id });
    },
    selectAgent: async () => undefined,
  });
  stop = watchWindowDockGrid({ store, delayMs: 0 });
  await goTo({ sessionId: LEDGER });
});

afterEach(() => {
  stop?.();
  stop = null;
  vi.useRealTimers();
});

describe('a tool dragged out of the right rail', () => {
  it('drops an open tool at the bottom and brings it back beside the page', async () => {
    state().openDrawer({ kind: 'monitoring', sessionId: null, payload: null });
    state().openDrawer({ kind: 'browser', sessionId: LEDGER, payload: null });

    expect(
      await dropRailTool({
        pane: 'monitoring',
        sessionId: LEDGER,
        target: { at: 'bottom', index: 0 },
      }),
    ).toBe(true);
    expect(bottomKeys()).toEqual(['monitoring']);

    expect(
      await dropRailTool({ pane: 'monitoring', sessionId: LEDGER, target: { at: 'page' } }),
    ).toBe(true);
    expect(bottomKeys()).toEqual([]);
    expect(columnKinds()).toContain('monitoring');
  });

  it('opens a closed tool where it is dropped', async () => {
    expect(
      await dropRailTool({
        pane: 'monitoring',
        sessionId: LEDGER,
        target: { at: 'bottom', index: 0 },
      }),
    ).toBe(true);

    expect(columnKinds()).toEqual(['monitoring']);
    expect(bottomKeys()).toEqual(['monitoring']);
  });

  it('places nothing once the window left the session it was dragged in', async () => {
    state().openDrawer({ kind: 'monitoring', sessionId: null, payload: null });
    await goTo({ sessionId: NOTIFY });

    expect(
      await dropRailTool({
        pane: 'monitoring',
        sessionId: LEDGER,
        target: { at: 'bottom', index: 0 },
      }),
    ).toBe(false);
    expect(bottomKeys()).toEqual([]);
  });

  it('keeps the tool at the bottom after the Board and back, saved on the window', async () => {
    await dropRailTool({
      pane: 'monitoring',
      sessionId: LEDGER,
      target: { at: 'bottom', index: 0 },
    });

    await goTo({ sessionId: null });
    await goTo({ sessionId: LEDGER });

    expect(bottomKeys()).toEqual(['monitoring']);
    expect(JSON.parse(db.values.get(WS) ?? '{}')).toMatchObject({
      bottom: { keys: ['monitoring'] },
    });
  });
});

describe('moving a tool to the bottom with the keyboard', () => {
  type LabelParams = {
    readonly label: string;
  };

  const runEntry = async ({ label }: LabelParams) => {
    const entry = dockPanelEntries({ grid: state().drawerGrid, workspaceId: WS }).find(
      (candidate) => candidate.label === label,
    );
    if (entry === undefined) {
      throw new Error(`the palette lists ${label}`);
    }
    entry.run();
    await settle();
  };

  it('moves Monitoring to the bottom from the palette, then back to the right, and Undo returns it', async () => {
    state().openDrawer({ kind: 'monitoring', sessionId: null, payload: null });

    await runEntry({ label: 'Move Monitoring to the bottom' });
    expect(bottomKeys()).toEqual(['monitoring']);

    await runEntry({ label: 'Move Monitoring to the right' });
    expect(bottomKeys()).toEqual([]);

    await state().undoLastOperation({});
    expect(bottomKeys()).toEqual(['monitoring']);
  });
});

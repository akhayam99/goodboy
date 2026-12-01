// @vitest-environment happy-dom

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SessionId } from '@goodboy/types';
import { nextSessionId } from '@goodboy/types/testing';
import { selectGridTool } from '../../../store/slices/drawer/selectGridTool';
import { selectDrawerPanel } from '../../../store/slices/drawer/selectDrawerPanel';
import { STORE_IMPORT_TIMEOUT_MS, importStore, resetStoryStore } from '../../../store/storyHarness';
import type { StoryStore } from '../../../store/storyHarness';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);

import { togglePane } from './togglePane';

const SESSION_ID: SessionId = nextSessionId();

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({ currentSessionId: SESSION_ID });
});

const shownKind = (): string | null => selectDrawerPanel(store.getState())?.kind ?? null;

describe('togglePane', () => {
  it('opens the Scripts panel for the Scripts chord, and leaves the page it was pressed on', async () => {
    store.getState().openStudio({ studio: { kind: 'impact', scope: null } });

    togglePane({ sessionId: SESSION_ID, pane: 'scripts' });

    expect(store.getState().appStudio).toBeNull();
    await vi.waitFor(() =>
      expect(selectGridTool({ state: store.getState(), kind: 'scripts' })).not.toBeNull(),
    );
    expect(shownKind()).toBe('scripts');
    expect(selectGridTool({ state: store.getState(), kind: 'terminal' })).toBeNull();
  });

  it('closes the Scripts panel on a second press', () => {
    togglePane({ sessionId: SESSION_ID, pane: 'scripts' });
    expect(shownKind()).toBe('scripts');

    togglePane({ sessionId: SESSION_ID, pane: 'scripts' });
    expect(shownKind()).toBeNull();
  });

  it('keeps a panel of the grid beside a page that is not its own', () => {
    store.getState().openDrawer({ kind: 'scripts', sessionId: SESSION_ID, payload: null });
    store.getState().openStudio({ studio: { kind: 'impact', scope: null } });

    expect(shownKind()).toBe('scripts');
    expect(store.getState().appStudio?.kind).toBe('impact');
  });

  it('toggles Monitor in the dock', () => {
    togglePane({ sessionId: SESSION_ID, pane: 'monitoring' });
    expect(shownKind()).toBe('monitoring');

    togglePane({ sessionId: SESSION_ID, pane: 'monitoring' });
    expect(shownKind()).toBeNull();
  });
});

// @vitest-environment happy-dom

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SessionId } from '@goodboy/types';
import { nextSessionId } from '@goodboy/types/testing';
import { sessionPlace } from '../../../store/slices/navigation/place';
import { STORE_IMPORT_TIMEOUT_MS, importStore, resetStoryStore } from '../../../store/storyHarness';
import type { StoryStore } from '../../../store/storyHarness';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);

import { closeSlot } from './closeSlot';

const SESSION_ID: SessionId = nextSessionId();

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({ currentSessionId: SESSION_ID });
});

afterEach(() => {
  document.body.innerHTML = '';
});

describe('closeSlot', () => {
  it('closes the top of the slot and leaves nothing behind', () => {
    store.getState().openDrawer({
      kind: 'conversation',
      sessionId: SESSION_ID,
      payload: { threadId: 'thread-harborline' },
    });
    store.getState().openDrawer({
      kind: 'conversation',
      sessionId: SESSION_ID,
      payload: { threadId: 'thread-northwind' },
    });

    closeSlot({});

    expect(store.getState().drawer).toBeNull();
    expect(store.getState().drawerBack).toBeNull();
  });

  it('leaves the page where it is when the top of the slot is a drawer', () => {
    store.getState().navigate({ to: sessionPlace({ sessionId: SESSION_ID }) });
    store.getState().navigate({ to: sessionPlace({ sessionId: SESSION_ID, lens: 'context' }) });
    store.getState().openDrawer({
      kind: 'conversation',
      sessionId: SESSION_ID,
      payload: { threadId: 'thread-northwind' },
    });
    const before = store.getState().navigation;

    closeSlot({});

    expect(store.getState().drawer).toBeNull();
    expect(store.getState().navigation).toEqual(before);
  });

  it('leaves a drawer parked under a page alone', () => {
    store.getState().openDrawer({
      kind: 'conversation',
      sessionId: SESSION_ID,
      payload: { threadId: 'thread-harborline' },
    });
    store.getState().openStudio({ studio: { kind: 'impact', scope: null } });

    closeSlot({});

    expect(store.getState().drawer?.kind).toBe('conversation');
    expect(store.getState().appStudio?.kind).toBe('impact');
  });

  it('leaves the drawer alone while a dialog is open over it', () => {
    store.getState().openDrawer({
      kind: 'conversation',
      sessionId: SESSION_ID,
      payload: { threadId: 'thread-harborline' },
    });
    document.body.innerHTML = '<div role="dialog"></div>';

    closeSlot({});

    expect(store.getState().drawer?.kind).toBe('conversation');
  });
});

import { describe, expect, it, beforeAll, vi } from 'vitest';
import { importStore, STORE_IMPORT_TIMEOUT_MS, type StoryStore } from '../../../store/storyHarness';
import { OPENABLE_PLACE_IDS } from '../map/openablePlaceIds';
import { PLACE_OPEN } from '../map/placeOpen';
import { resolveSpokenArgs } from './resolveSpokenArgs';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

describe('a place asked for by voice', () => {
  it.each([
    ['your list', 'notes'],
    ['my list', 'notes'],
    ['la mia lista', 'notes'],
    ['promemoria', 'notes'],
    ['i miei promemoria', 'notes'],
    ['note', 'notes'],
    ['notes', 'notes'],
    ['reminders', 'notes'],
    ['le note', 'notes'],
    ['impact', 'impact'],
    ['workspace', 'workspacePage'],
    ['projects', 'workspacePage'],
    ['Fido', 'voice'],
    ['Goodboy', 'voice'],
  ])('opens %s as %s', async (said, place) => {
    expect(OPENABLE_PLACE_IDS).toContain(place);
    const result = await resolveSpokenArgs({
      schema: PLACE_OPEN.args,
      raw: { place: said },
      picked: {},
      state: store.getState(),
      screen: { sessionId: null, terminalTabId: null, workspaceId: null },
      outcomes: [],
      risk: 'read',
    });
    expect(result).toMatchObject({ args: { place } });
  });

  it.each(['questo promemoria', 'il promemoria', 'this reminder'])(
    'opens no page for "%s", which is one reminder',
    async (said) => {
      const result = await resolveSpokenArgs({
        schema: PLACE_OPEN.args,
        raw: { place: said },
        picked: {},
        state: store.getState(),
        screen: { sessionId: null, terminalTabId: null, workspaceId: null },
        outcomes: [],
        risk: 'read',
      });
      expect(result).toMatchObject({ kind: 'notFound' });
    },
  );
});

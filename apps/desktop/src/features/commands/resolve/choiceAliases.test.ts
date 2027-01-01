import { beforeAll, describe, expect, it, vi } from 'vitest';
import { importStore, STORE_IMPORT_TIMEOUT_MS, type StoryStore } from '../../../store/storyHarness';
import { SETTINGS_OPEN } from '../map/settingsOpen';
import type { AnyVoiceCommand } from '../voiceCommand';
import { CHOICE_ALIASES } from './choiceAliases';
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
let commands: ReadonlyArray<AnyVoiceCommand> = [];

beforeAll(async () => {
  store = await importStore();
  commands = (await import('../map/commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

describe('the other words for a choice', () => {
  it('belong to a choice that a command still offers', () => {
    const offered = new Set(
      commands.flatMap((command) =>
        Object.values(command.args).flatMap((spec) => spec.choices ?? []),
      ),
    );

    expect(offered.size).toBeGreaterThan(50);
    expect(Object.keys(CHOICE_ALIASES).filter((choice) => !offered.has(choice))).toEqual([]);
  });

  it.each([
    ['profile', 'about-you'],
    ['profilo', 'about-you'],
    ['il mio profilo', 'about-you'],
    ['chi sono', 'about-you'],
    ['perfil', 'about-you'],
    ['about you', 'about-you'],
    ['limits', 'limits'],
    ['spending', 'limits'],
    ['limite di spesa', 'limits'],
    ['permissions', 'permissions'],
    ['permessi', 'permissions'],
    ['appearance', 'appearance'],
    ['tema', 'appearance'],
    ['storage', 'storage'],
    ['backup', 'backup'],
  ])('opens the settings asked for as "%s" on %s', async (said, section) => {
    const result = await resolveSpokenArgs({
      schema: SETTINGS_OPEN.args,
      raw: { section: said },
      picked: {},
      state: store.getState(),
      screen: { sessionId: null, terminalTabId: null, workspaceId: null },
      outcomes: [],
      risk: 'read',
    });

    expect(result).toMatchObject({ args: { section } });
  });
});

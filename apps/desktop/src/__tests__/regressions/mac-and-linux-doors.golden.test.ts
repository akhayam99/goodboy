// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, describe, expect, it, vi } from 'vitest';
import { STORE_IMPORT_TIMEOUT_MS } from '../../store/storyHarness';
import { DOOR_WORDS } from './testing/doorWords';

const AGENTS = {
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
  linux: 'Mozilla/5.0 (X11; Linux x86_64)',
} as const;

const TOLD = [...Object.values(DOOR_WORDS), /\bMacs?\b|\bcomputer\b|Finder|[Kk]eychain/];

afterEach(() => {
  vi.restoreAllMocks();
  vi.resetModules();
});

describe('the doors of a Mac and of Linux say what they said before Windows', () => {
  it.each(Object.entries(AGENTS))(
    '%s',
    async (system, agent) => {
      vi.resetModules();
      vi.spyOn(globalThis.navigator, 'userAgent', 'get').mockReturnValue(agent);
      const { DOOR_READERS, openDoorStore } = await import('./testing/systemDoors');
      await openDoorStore();
      const lines = Object.values(DOOR_READERS)
        .flatMap((read) => read())
        .filter((door) => TOLD.some((words) => words.test(door.text)))
        .map((door) => `${door.at}: ${door.text}`);

      await expect(`${lines.join('\n')}\n`).toMatchFileSnapshot(
        `__snapshots__/mac-and-linux/doors-${system}.txt`,
      );
    },
    STORE_IMPORT_TIMEOUT_MS * 2,
  );
});

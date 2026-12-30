// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);

import { beforeAll, describe, expect, it, vi } from 'vitest';
import { isOffered } from '../../shared/platform/isOffered';
import { OFFERS, type SystemThing } from '../../shared/platform/offers';
import { STORE_IMPORT_TIMEOUT_MS } from '../../store/storyHarness';
import { DOOR_WORDS } from './testing/doorWords';
import { DOOR_READERS, openDoorStore } from './testing/systemDoors';

vi.hoisted(() => {
  Object.defineProperty(globalThis.navigator, 'userAgent', {
    configurable: true,
    get: () => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
  });
});

const isThing = (name: string): name is SystemThing => Object.hasOwn(OFFERS, name);

const MISSING = Object.keys(OFFERS)
  .filter(isThing)
  .filter((thing) => !isOffered({ thing }));

beforeAll(openDoorStore, STORE_IMPORT_TIMEOUT_MS);

describe('a Windows page has no door to a thing Windows does not have', () => {
  it('knows it runs on Windows', () => {
    expect(MISSING).toContain('talking');
  });

  it.each(Object.entries(DOOR_READERS))('%s', (_, read) => {
    const doors = read();
    const dead = MISSING.flatMap((thing) =>
      doors
        .filter((door) => DOOR_WORDS[thing].test(door.text))
        .map((door) => `${thing}: ${door.at}: ${door.text}`),
    );

    expect(doors.length).toBeGreaterThan(0);
    expect(dead).toEqual([]);
  });
});

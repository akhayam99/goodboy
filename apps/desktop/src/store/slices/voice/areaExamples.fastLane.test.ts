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

import { beforeAll, describe, expect, it, vi } from 'vitest';
import { STORE_IMPORT_TIMEOUT_MS } from '../../../store/storyHarness';
import { matchFastLane } from '../../../features/commands/fastLane/matchFastLane';
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import { areaExamplesOf } from '../../../features/voice/areaExamplesOf';

let commands: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  commands = (await import('../../../features/commands/map/commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

describe('the example phrases of the empty Goodboy chat', () => {
  it('shows two phrases per area, and every one runs on the fast lane, without the model', () => {
    const areas = areaExamplesOf({ commands, limit: 99 });
    const misses = areas
      .flatMap((area) => area.phrases)
      .filter((phrase) => matchFastLane({ text: phrase, commands }).kind !== 'match');

    expect(areas.length).toBeGreaterThan(0);
    expect(areas.every((area) => area.phrases.length <= 2)).toBe(true);
    expect(misses).toEqual([]);
  });
});

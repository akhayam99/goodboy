vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { voiceToolsOf, type VoiceTool } from '@goodboy/core/voice';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { STORE_IMPORT_TIMEOUT_MS, importStore } from '../../../../store/storyHarness';
import type { AnyVoiceCommand } from '../../../commands/voiceCommand';
import { commandToolsOf } from '../commandToolsOf';
import { lookToolsOf } from './lookToolsOf';

let commands: ReadonlyArray<AnyVoiceCommand>;
let tools: ReadonlyArray<VoiceTool>;

beforeAll(async () => {
  await importStore();
  commands = (await import('../../../commands/map/commandMap')).COMMAND_MAP;
  tools = voiceToolsOf({ doTools: commandToolsOf({ commands }) });
}, STORE_IMPORT_TIMEOUT_MS);

describe('look.tools', () => {
  it('returns the do tools that match the words, with their argument lines', () => {
    const found = lookToolsOf({ commands, tools, query: 'merge a pull request' });

    expect(found.names).toContain('pullRequest.merge');
    expect(found.text).toContain('- pullRequest.merge(');
  });

  it('answers in Italian as well', () => {
    const found = lookToolsOf({ commands, tools, query: 'archivia la sessione' });

    expect(found.names).toContain('session.archive');
  });

  it('returns at most eight tools and never a look tool', () => {
    const found = lookToolsOf({ commands, tools, query: 'open the session' });

    expect(found.names.length).toBeLessThanOrEqual(8);
    expect(found.names.some((name) => name.startsWith('look.'))).toBe(false);
  });

  it('says plainly when nothing matches', () => {
    const found = lookToolsOf({ commands, tools, query: 'zzzz qqqq' });

    expect(found.names).toEqual([]);
    expect(found.text).toContain('No do tool matches those words');
  });
});

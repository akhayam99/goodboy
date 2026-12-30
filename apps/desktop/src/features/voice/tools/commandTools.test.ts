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
vi.mock('../../chat/turn', async () =>
  (await import('../../../store/storyHarness')).turnModuleMock(),
);

import { describe, expect, it, vi } from 'vitest';
import { LOOK_TOOLS, toolLinesOf, voiceToolsOf } from '@goodboy/core/voice';
import { COMMAND_MAP } from '../../commands/map/commandMap';
import { commandToolsOf } from './commandToolsOf';

const doTools = commandToolsOf({ commands: COMMAND_MAP });
const spoken = COMMAND_MAP.filter((command) => command.control === undefined);

describe('command map as do tools', () => {
  it('makes one do tool for every spoken command of the map, by its id', () => {
    expect(doTools.map((tool) => tool.name)).toEqual(spoken.map((command) => command.id));
    expect(doTools.length).toBeGreaterThan(250);
  });

  it('keeps the args the model may fill and never marks a do tool untrusted', () => {
    for (const tool of doTools) {
      const command = spoken.find((candidate) => candidate.id === tool.name);
      expect(tool.access).toBe('do');
      expect(tool.isUntrusted).toBe(false);
      expect(tool.args.map((arg) => arg.name)).toEqual(
        Object.entries(command?.args ?? {}).flatMap(([name, spec]) =>
          spec.fromScreen === undefined ? [name] : [],
        ),
      );
    }
  });

  it('never tells the model what is open for a question', () => {
    const ask = doTools.find((tool) => tool.name === 'list.ask');
    expect(ask?.args.map((arg) => arg.name)).toEqual(['question']);
  });

  it('joins the look, do, ask and say tools under unique names', () => {
    const all = voiceToolsOf({ doTools });
    const names = all.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    expect(all.filter((tool) => tool.access === 'look')).toEqual(LOOK_TOOLS);
    expect(toolLinesOf({ tools: all }).length).toBeGreaterThan(all.length);
  });
});

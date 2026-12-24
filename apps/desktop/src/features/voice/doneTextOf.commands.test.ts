vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));

import { beforeAll, describe, expect, it, vi } from 'vitest';
import { STORE_IMPORT_TIMEOUT_MS, importStore } from '../../store/storyHarness';
import type { AnyVoiceCommand } from '../commands/voiceCommand';
import { doneTextOf } from './doneTextOf';

let commands: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  await importStore();
  commands = (await import('../commands/map/commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

describe('the words of a finished step', () => {
  it('has a past form for the verb of every command', () => {
    const verbs = [
      ...new Set(
        commands.flatMap((command) =>
          command.verb === undefined ? [] : [command.verb.split(' ')[0] ?? ''],
        ),
      ),
    ];
    expect(verbs.length).toBeGreaterThan(20);
    expect(verbs.filter((verb) => doneTextOf({ text: `${verb} it` }) === null)).toEqual([]);
  });

  it('says a pressed key as done', () => {
    expect(doneTextOf({ text: 'Press Y in the terminal tab northwind' })).toBe(
      'Pressed Y in the terminal tab northwind',
    );
  });
});

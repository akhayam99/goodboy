// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);

import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import { STORE_IMPORT_TIMEOUT_MS, importStore } from '../../../store/storyHarness';
import { inventedIdsOf } from './inventedIdsOf';

let commands: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  await importStore();
  commands = (await import('../../../features/commands/map/commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

const idsOf = ({ args }: { readonly args: { readonly [name: string]: string } }) =>
  inventedIdsOf({
    steps: [{ commandId: 'session.open', args }],
    commands,
    shown: 'sessions: ses-1 Retry webhooks',
  });

describe('the ids a model made up', () => {
  it('counts an id the prompt never showed and leaves a shown one', () => {
    expect(idsOf({ args: { session: 'ses-9' } })).toEqual(['ses-9']);
    expect(idsOf({ args: { session: 'ses-1' } })).toEqual([]);
  });

  it('counts a command that is not in the map', () => {
    expect(
      inventedIdsOf({ steps: [{ commandId: 'ledger.explode', args: {} }], commands, shown: '' }),
    ).toEqual(['ledger.explode']);
  });
});

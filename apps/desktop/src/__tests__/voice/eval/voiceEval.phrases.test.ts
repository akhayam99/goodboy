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
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import { readVoiceEval } from './readVoiceEval';
import type { EvalStep } from './voiceEvalTypes';

const EVAL = readVoiceEval();

type LangsParams = {
  readonly lang: string;
  readonly plan: ReadonlyArray<EvalStep>;
};

let commands: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  commands = (await import('../../../features/commands/map/commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

const langsOf = (): ReadonlyMap<string, ReadonlySet<string>> => {
  const table = new Map<string, Set<string>>();
  const note = ({ lang, plan }: LangsParams): void => {
    for (const step of plan) {
      table.set(step.cmd, new Set([...(table.get(step.cmd) ?? []), lang]));
    }
  };
  for (const evalCase of EVAL.cases) {
    note({ lang: evalCase.lang, plan: evalCase.plan });
  }
  for (const conversation of EVAL.followup) {
    for (const turn of conversation.turns) {
      note({ lang: conversation.lang, plan: turn.plan });
    }
  }
  return table;
};

describe('the eval is part of the map', () => {
  it('holds an Italian and an English phrase for every command of the map', () => {
    const table = langsOf();

    expect(
      commands
        .filter(
          (command) =>
            !(
              table.get(command.id)?.has('it') === true && table.get(command.id)?.has('en') === true
            ),
        )
        .map((command) => command.id),
    ).toEqual([]);
  });
});

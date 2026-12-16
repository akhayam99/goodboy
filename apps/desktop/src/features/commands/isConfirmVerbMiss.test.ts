vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../store/storyHarness')).dbModuleMock());
vi.mock('../../shared/lib/db', async () =>
  (await import('../../store/storyHarness')).dbLibModuleMock(),
);

import { beforeAll, describe, expect, it, vi } from 'vitest';
import { readVoiceEval } from '../../__tests__/voice/eval/readVoiceEval';
import { STORE_IMPORT_TIMEOUT_MS } from '../../store/storyHarness';
import { isConfirmVerbMiss } from './isConfirmVerbMiss';
import type { AnyVoiceCommand } from './voiceCommand';

let commands: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  commands = (await import('./map/commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

describe('a confirm verb never plans a command without a confirm card', () => {
  it.each([
    ['mergiala', 'pullRequest.open'],
    ['merge the payments-api pull request', 'pullRequest.open'],
    ['pusha il branch', 'diff.open'],
    ['ok, delete the reminder', 'place.open'],
    ['manda al Lead di aggiungere i retry', 'session.open'],
    ['puoi approvare la PR?', 'pullRequest.open'],
  ])('"%s" planned as %s is a miss', (text, commandId) => {
    expect(isConfirmVerbMiss({ text, steps: [{ commandId, args: {} }], commands })).toBe(true);
  });

  it('keeps a plan that holds a confirm command', () => {
    expect(
      isConfirmVerbMiss({
        text: 'pusha il branch e apri la PR',
        steps: [
          { commandId: 'diff.push', args: {} },
          { commandId: 'pullRequest.open', args: {} },
        ],
        commands,
      }),
    ).toBe(false);
  });

  it('leaves a sentence alone when the verb is not the first word', () => {
    expect(
      isConfirmVerbMiss({
        text: 'apri la PR da mergiare',
        steps: [{ commandId: 'pullRequest.open', args: {} }],
        commands,
      }),
    ).toBe(false);
  });

  it.each(['push this reminder to tomorrow', 'manda questa chat in archivio'])(
    '"%s" means to move, not a confirm verb',
    (text) => {
      expect(
        isConfirmVerbMiss({ text, steps: [{ commandId: 'place.open', args: {} }], commands }),
      ).toBe(false);
    },
  );

  it('agrees with every planned eval case', () => {
    const blocked = readVoiceEval()
      .cases.filter((evalCase) => evalCase.plan.length > 0)
      .filter((evalCase) =>
        isConfirmVerbMiss({
          text: evalCase.said,
          steps: evalCase.plan.map((step) => ({ commandId: step.cmd, args: {} })),
          commands,
        }),
      )
      .map((evalCase) => `${evalCase.id} ${evalCase.said}`);
    expect(blocked).toEqual([]);
  });
});

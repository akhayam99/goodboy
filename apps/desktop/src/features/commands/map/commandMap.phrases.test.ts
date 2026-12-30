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
import { riskOf } from '../riskOf';
import type { AnyVoiceCommand } from '../voiceCommand';

const TEMPLATE_ENDS: ReadonlyArray<string> = [' di', ' to', ':'];

const AFFIRMATIONS: ReadonlySet<string> = new Set(['sì', 'si', 'yes', 'ok', 'sure']);

type TextParams = {
  readonly text: string;
};

let commandMap: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  commandMap = (await import('./commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

describe('every command of the map', () => {
  it('owns each of its phrases alone, so the fast lane never has to pick', () => {
    const owners = new Map<string, ReadonlyArray<string>>();
    for (const command of commandMap) {
      for (const phrase of [...command.phrases.it, ...command.phrases.en]) {
        const key = phrase.trim().toLowerCase();
        owners.set(key, [...(owners.get(key) ?? []), command.id]);
      }
    }

    expect(
      [...owners.entries()]
        .filter(([, ids]) => new Set(ids).size > 1)
        .map(([phrase, ids]) => `${phrase}: ${[...new Set(ids)].join(', ')}`),
    ).toEqual([]);
  });

  it('never gives session.start a phrase that only asks for a new session', () => {
    const start = commandMap.find((command) => command.id === 'session.start');

    expect(
      [...(start?.phrases.it ?? []), ...(start?.phrases.en ?? [])].filter((phrase) =>
        /^(nuova|new|crea|make|prepara)\b/i.test(phrase.trim()),
      ),
    ).toEqual([]);
  });

  it('keeps control words to the control commands, so a yes always acts on the card', () => {
    const plainOf = ({ text }: TextParams): string =>
      text
        .toLowerCase()
        .replace(/[^\p{L}\p{N} ]/gu, ' ')
        .split(' ')
        .filter((word) => word !== '')
        .join(' ');
    const controlPhrases = commandMap
      .filter((command) => command.control !== undefined)
      .flatMap((command) => [...command.phrases.it, ...command.phrases.en])
      .map((phrase) => plainOf({ text: phrase }));

    expect(
      commandMap
        .filter((command) => command.control === undefined)
        .flatMap((command) =>
          [...command.phrases.it, ...command.phrases.en]
            .filter((phrase) => {
              const plain = plainOf({ text: phrase });
              return controlPhrases.includes(plain) || AFFIRMATIONS.has(plain.split(' ')[0] ?? '');
            })
            .map((phrase) => `${command.id}: ${phrase}`),
        ),
    ).toEqual([]);
  });

  it('lists every phrase that begins with a template of another command, so the longer exact phrase wins', () => {
    const plainOf = ({ text }: TextParams): string =>
      text
        .toLowerCase()
        .replace(/[^\p{L}\p{N} ]/gu, '')
        .split(' ')
        .filter((word) => word !== '')
        .join(' ');
    const templates = commandMap.flatMap((command) =>
      [...command.phrases.it, ...command.phrases.en]
        .filter((phrase) => TEMPLATE_ENDS.some((end) => phrase.trim().toLowerCase().endsWith(end)))
        .map((phrase) => ({ id: command.id, plain: plainOf({ text: phrase }) })),
    );

    const collisions = commandMap.flatMap((command) =>
      [...command.phrases.it, ...command.phrases.en]
        .filter((phrase) =>
          templates.some(
            (template) =>
              template.id !== command.id &&
              plainOf({ text: phrase }).startsWith(`${template.plain} `),
          ),
        )
        .map((phrase) => `${command.id}: ${phrase}`),
    );

    expect(collisions).toEqual([
      "lead.continue: di' al Lead di andare avanti",
      'lead.continue: tell the lead to carry on',
    ]);
  });

  it('has at least one Italian and one English typical phrase', () => {
    expect(
      commandMap
        .filter(
          (command) =>
            command.phrases.it.every((phrase) => phrase.trim() === '') ||
            command.phrases.en.every((phrase) => phrase.trim() === '') ||
            command.phrases.it.length === 0 ||
            command.phrases.en.length === 0,
        )
        .map((command) => command.id),
    ).toEqual([]);
  });

  it('puts send, spend, permission and delete commands in the confirm class', () => {
    const risky = commandMap.filter((command) =>
      ['send', 'spend', 'permission', 'delete', 'host'].includes(command.effect),
    );

    expect(risky.length).toBeGreaterThan(8);
    expect(
      risky.filter((command) => riskOf({ command }) !== 'confirm').map((command) => command.id),
    ).toEqual([]);
  });

  it('names an inverse that exists for every undo, and a verb for every confirm', () => {
    const ids = new Set(commandMap.map((command) => command.id));
    const missing = commandMap.filter(
      (command) => typeof command.undo === 'object' && !ids.has(command.undo.inverse),
    );
    const noVerb = commandMap.filter(
      (command) =>
        riskOf({ command }) === 'confirm' &&
        command.source.kind === 'store' &&
        command.verb === undefined,
    );

    expect(missing.map((command) => command.id)).toEqual([]);
    expect(noVerb.map((command) => command.id)).toEqual([]);
  });

  it('uses the first word of the area as a stable group', () => {
    expect(new Set(commandMap.map((command) => command.area))).toEqual(
      new Set([
        'navigation',
        'sessions',
        'lead',
        'agents',
        'terminal',
        'look',
        'voice',
        'pullRequests',
        'reviews',
        'changes',
        'storage',
        'mail',
        'slack',
        'meetings',
        'questions',
        'board',
        'capture',
        'tasks',
        'plans',
        'chats',
        'ports',
        'branches',
        'projects',
        'documents',
        'files',
        'context',
        'calendar',
        'notifications',
      ]),
    );
  });
});

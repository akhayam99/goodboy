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
import { COORDINATOR_PHRASES, FAST_CASES } from '../../../test/fastLaneCases';
import type { AnyVoiceCommand } from '../voiceCommand';
import { compiledPatternsOf } from './compiledPatternsOf';
import { matchFastLane } from './matchFastLane';
import { FAST_ENTRIES } from './patterns/fastEntries';

let commands: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  commands = (await import('../map/commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

type FirstParams = {
  readonly said: string;
};

const firstStepOf = ({ said }: FirstParams) => {
  const verdict = matchFastLane({ text: said, commands });
  return verdict.kind === 'match' ? (verdict.groups[0]?.[0] ?? null) : null;
};

describe('the voice in calls', () => {
  it.each([
    ['Parla anche in call.', 'on'],
    ['rispondi a voce anche in chiamata', 'on'],
    ['speak in calls too', 'on'],
    ['habla también en las llamadas', 'on'],
    ['parle aussi en appel', 'on'],
    ['sprich auch in Anrufen', 'on'],
    ['In call stai zitto.', 'off'],
    ['stai zitto in chiamata', 'off'],
    ["don't speak in calls", 'off'],
    ['no hables en las llamadas', 'off'],
    ['ne parle pas en appel', 'off'],
    ['sprich nicht in Anrufen', 'off'],
  ])('reads "%s" as %s', (said, value) => {
    expect(firstStepOf({ said })).toEqual({
      commandId: 'setting.set',
      args: { setting: 'replyInCalls', value },
    });
  });
});

describe('words the fast lane read wrong', () => {
  it.each([
    'porta tutti i progetti su main',
    'porta i progetti su main',
    'bring every project up to main',
    'bring all my projects to main',
  ])('reads "%s" as the pull of every project, with no model', (said) => {
    expect(firstStepOf({ said })?.commandId).toBe('project.updateMain');
  });

  it.each([
    'add a test for the half even rounding',
    'aggiungi un test per il retry dei webhook',
    'write a test for the settlement export',
  ])('never reads the coding work "%s" as a new session', (said) => {
    expect(firstStepOf({ said })?.commandId).not.toBe('session.start');
  });

  it.each(['ask for a review on the pr', 'chiedi una review sulla pr'])(
    'never reads "%s" as a change to the plan',
    (said) => {
      expect(firstStepOf({ said })?.commandId).not.toBe('plan.requestChanges');
    },
  );

  it.each(['run cargo test in ledger-core', 'lancia pnpm test con filtro retry in payments-api'])(
    'leaves the command line "%s" to the model, so it asks before it runs',
    (said) => {
      expect(firstStepOf({ said })).toBeNull();
    },
  );

  it('sends the words after "ask in chat", never the word chat', () => {
    expect(firstStepOf({ said: 'ask in chat what broke the build' })).toMatchObject({
      commandId: 'chat.send',
      args: { text: 'what broke the build' },
    });
    expect(firstStepOf({ said: 'ask in chat' })).toBeNull();
  });

  it('still runs a saved script by its name', () => {
    expect(firstStepOf({ said: 'run lint' })).toMatchObject({
      commandId: 'script.run',
      args: { script: { spoken: 'lint' } },
    });
  });

  it.each([
    ['fix the failing checks', 'failing checks'],
    ['rilancia i check', 'rerun'],
  ])('names the step in "%s"', (said, move) => {
    expect(firstStepOf({ said })).toMatchObject({ commandId: 'suggestion.run', args: { move } });
  });
});

describe('the fast lane patterns', () => {
  it('compile, name only commands of the map and only args of their schema', () => {
    const ids = new Set(commands.map((command) => command.id));

    expect(FAST_ENTRIES.filter((entry) => !ids.has(entry.commandId))).toEqual([]);
    expect(
      compiledPatternsOf({ commands, entries: FAST_ENTRIES }).filter((p) => p === null),
    ).toEqual([]);
  });

  it('give every pattern an it and an en phrase', () => {
    expect(
      FAST_ENTRIES.filter(
        (entry) => entry.phrases.it.length === 0 || entry.phrases.en.length === 0,
      ),
    ).toEqual([]);
  });
});

describe('the synonyms of accepting a suggested reply', () => {
  it.each([
    'approva la risposta proposta',
    'accetta la risposta suggerita',
    'approva la bozza del commento',
    'approve the comment draft',
    'accept the suggested reply',
  ])('"%s" is one accept step on the open comment', (said) => {
    expect(firstStepOf({ said })?.commandId).toBe('reviewComment.accept');
  });

  it.each([
    ['approva il piano', 'plan.approve'],
    ['modifica la risposta al commento', 'reviewComment.editReply'],
    ['tieni la bozza del commento', 'reviewComment.keepDraft'],
  ])('"%s" keeps its own command', (said, commandId) => {
    expect(firstStepOf({ said })?.commandId).toBe(commandId);
  });
});

describe('one-step phrases of the eval', () => {
  it.each(FAST_CASES)('$id "$said" is a single $commandId step', (item) => {
    const step = firstStepOf({ said: item.said });

    expect(step?.commandId).toBe(item.commandId);
    const { session, ...given } = step?.args ?? {};
    expect(Object.keys(given).sort()).toEqual(
      [...(item.slots ?? []), ...Object.keys(item.fixed ?? {})]
        .filter((name) => name !== 'session')
        .sort(),
    );
    expect([undefined, { spoken: 'this' }]).toContainEqual(
      item.slots?.includes('session') === true ? undefined : session,
    );
    for (const [name, value] of Object.entries(item.fixed ?? {})) {
      expect(step?.args[name]).toBe(value);
    }
  });

  it('keeps the words of a text slot exactly as they were said', () => {
    const step = firstStepOf({
      said: "rispondi al Lead: tieni la vecchia tabella per un'altra settimana",
    });

    expect(step?.args['text']).toBe("tieni la vecchia tabella per un'altra settimana");
  });

  it('drops filler words around the phrase', () => {
    expect(firstStepOf({ said: 'ehm, per favore apri il calendario' })?.commandId).toBe(
      'place.open',
    );
    expect(firstStepOf({ said: 'open the calendar please' })?.commandId).toBe('place.open');
  });

  it('folds accents and case', () => {
    expect(firstStepOf({ said: 'PASSA AL TEMA CHIARO' })?.commandId).toBe('theme.set');
    expect(firstStepOf({ said: 'modalita scura' })?.commandId).toBe('theme.set');
  });

  it('reads the other languages of the command language list', () => {
    expect(firstStepOf({ said: 'tema oscuro' })?.args['theme']).toBe('dark');
    expect(firstStepOf({ said: 'mode sombre' })?.args['theme']).toBe('dark');
    expect(firstStepOf({ said: 'mode clair' })?.args['theme']).toBe('light');
    expect(firstStepOf({ said: 'dunkler Modus' })?.args['theme']).toBe('dark');
    expect(firstStepOf({ said: 'busca doble crédito' })?.commandId).toBe('search.run');
  });
});

describe('a question about the thread or the mail on screen', () => {
  it.each([
    ['ask about this thread: is the bug real?', 'is the bug real'],
    ['Ask about this mail what do they want', 'what do they want'],
    ['chiedi su questo thread: il bug è vero?', 'il bug è vero'],
    ['chiedi su questa mail cosa vogliono', 'cosa vogliono'],
  ])('takes the question of "%s" with no model', (said, question) => {
    expect(firstStepOf({ said })).toEqual({ commandId: 'list.ask', args: { question } });
  });

  it.each(['ask about this thread', 'fai una domanda su questa mail'])(
    'opens Ask with no question for "%s"',
    (said) => {
      expect(firstStepOf({ said })).toEqual({ commandId: 'list.ask', args: {} });
    },
  );

  it.each([
    'reply to this thread that Friday works',
    'rispondi a questo thread che va bene venerdì',
    'ask the lead to run the tests',
    'chiedi al lead se i test sono verdi',
    'ask the reviewer about this thread',
    'did anyone name me on Slack today?',
    'qualcuno mi ha nominato su Slack oggi?',
    'what does this thread say?',
    'ask in chat what broke the build',
    'chiedi una review sulla pr',
  ])('never takes "%s"', (said) => {
    expect(firstStepOf({ said })?.commandId).not.toBe('list.ask');
  });
});

describe('phrases the fast lane never owns', () => {
  it.each(COORDINATOR_PHRASES)('"%s" never makes a plan here', (said) => {
    expect(firstStepOf({ said })).toBeNull();
  });

  it('sends a phrase that joins two verbs to the coordinator', () => {
    expect(
      matchFastLane({ text: 'apri il calendario e archivia questa sessione', commands }),
    ).toEqual({
      kind: 'multi',
    });
    expect(matchFastLane({ text: 'open the calendar then go back', commands })).toEqual({
      kind: 'multi',
    });
  });

  it('sends a list of verbs split by a comma to the coordinator', () => {
    expect(firstStepOf({ said: 'apri il calendario, ferma il reviewer' })).toBeNull();
  });

  it('never reads a bulk word as the name of an object', () => {
    expect(firstStepOf({ said: 'ferma tutto' })).toEqual({
      commandId: 'session.stopEverything',
      args: {},
    });
    expect(firstStepOf({ said: 'delete the all session' })).toBeNull();
  });

  it('leaves a control word to the control lane', () => {
    for (const said of ['sì', 'yes', 'cancel', 'try again', 'undo that']) {
      expect(firstStepOf({ said })).toBeNull();
    }
  });
});

describe('the speed of a match', () => {
  it('takes under 5 ms on the fixture phrases', () => {
    for (const item of FAST_CASES) {
      matchFastLane({ text: item.said, commands });
    }
    const rounds = 20;
    const startedAt = performance.now();
    for (let round = 0; round < rounds; round += 1) {
      for (const item of FAST_CASES) {
        matchFastLane({ text: item.said, commands });
      }
    }
    const perMatch = (performance.now() - startedAt) / (rounds * FAST_CASES.length);

    expect(perMatch).toBeLessThan(5);
  });
});

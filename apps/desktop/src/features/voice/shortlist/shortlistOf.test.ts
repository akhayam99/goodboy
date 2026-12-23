vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { beforeAll, describe, expect, it, vi } from 'vitest';
import { STORE_IMPORT_TIMEOUT_MS, importStore } from '../../../store/storyHarness';
import type { AnyVoiceCommand } from '../../commands/voiceCommand';
import { SHORTLIST_CAP, shortlistOf } from './shortlistOf';

const NAMES: ReadonlyArray<string> = ['ledger-core', 'payments-api', 'notify-relay'];

let commands: ReadonlyArray<AnyVoiceCommand>;

type PhraseParams = {
  readonly said: string;
  readonly place?: string;
  readonly isSessionOpen?: boolean;
  readonly focusKinds?: ReadonlyArray<string>;
};

const listOf = ({
  said,
  place = 'board',
  isSessionOpen = false,
  focusKinds = [],
}: PhraseParams): ReadonlyArray<string> =>
  shortlistOf({ commands, utterance: said, place, isSessionOpen, focusKinds, names: NAMES });

beforeAll(async () => {
  await importStore();
  commands = (await import('../../commands/map/commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

describe('the tool shortlist', () => {
  it.each([
    ['mergia la PR di payments-api', 'pullRequest.merge'],
    ["merge 318 when it's green", 'pullRequest.mergeWhenGreen'],
    ['open a pull request for this branch', 'pullRequest.create'],
    ['pusha il branch', 'diff.push'],
    ['fai il rebase su main', 'mount.rebase'],
  ])('lists the git tool for "%s"', (said, expected) => {
    expect(listOf({ said })).toContain(expected);
  });

  it.each([
    ['archivia questa sessione', 'session.archive'],
    ['delete the parquet session', 'session.delete'],
    ['fissa in alto la sessione dei webhook di payments', 'session.pin'],
    ['new session on ledger-core to add a CSV export', 'session.create'],
  ])('lists the session tool for "%s"', (said, expected) => {
    expect(listOf({ said })).toContain(expected);
  });

  it.each([
    'riesci ad avviare una nuova sessione per ACME-12?',
    'puoi avviare una sessione per ACME-12?',
    'can you start a new session for ACME-12?',
    'nuova sessione per ACME-12',
    'nuova sessione con il task che su linear è ACME-12',
  ])('lists the start from an issue for "%s"', (said) => {
    expect(listOf({ said })).toContain('record.launch');
  });

  it.each([
    ['stop the reviewer', 'agent.stop'],
    ["apri il transcript dell'implementer", 'agent.open'],
    ['tell the lead to also update the changelog', 'lead.send'],
    ['raise the budget to five dollars', 'lead.raiseBudget'],
  ])('lists the agent and Lead tool for "%s"', (said, expected) => {
    expect(listOf({ said })).toContain(expected);
  });

  it.each([
    ['go back', 'nav.back'],
    ['apri il calendario', 'place.open'],
    ['passa al tema chiaro', 'theme.set'],
    ['portami alle impostazioni dei modelli', 'settings.open'],
  ])('lists the navigation and settings tool for "%s"', (said, expected) => {
    expect(listOf({ said })).toContain(expected);
  });

  it.each([
    'approva la bozza suggerita',
    'accetta il testo suggerito per il commento',
    'approva la bozza di risposta al commento',
  ])('ranks the accept tool first for "%s"', (said) => {
    expect(listOf({ said, isSessionOpen: true })[0]).toBe('reviewComment.accept');
  });

  it('lists the tool of each part of a sentence with two actions', () => {
    const listed = listOf({ said: 'mergia la PR dei webhook e archivia la sessione' });

    expect(listed).toContain('pullRequest.merge');
    expect(listed).toContain('session.archive');
  });

  it('does not let a project name pull in the commands that share its words', () => {
    const named = listOf({ said: 'run lint in ledger-core' });

    expect(named).toContain('script.run');
  });

  it('never lists more than the cap and never lists a tool twice', () => {
    const listed = listOf({
      said: 'apri la sessione, ferma il reviewer e mergia la PR',
      isSessionOpen: true,
    });

    expect(listed.length).toBeLessThanOrEqual(SHORTLIST_CAP);
    expect(new Set(listed).size).toBe(listed.length);
  });

  it('honours a smaller cap', () => {
    const listed = shortlistOf({
      commands,
      utterance: 'open the session',
      place: 'board',
      isSessionOpen: false,
      focusKinds: [],
      names: NAMES,
      cap: 5,
    });

    expect(listed.length).toBeLessThanOrEqual(5);
  });

  it('adds the tools of the focus kind when the words name nothing', () => {
    const listed = listOf({ said: 'zzzz', place: 'nowhere', focusKinds: ['pullRequest'] });

    expect(listed.length).toBeGreaterThan(0);
    expect(listed.every((id) => id.startsWith('pullRequest.'))).toBe(true);
  });

  it('lists nothing for a sentence with no known word and no context', () => {
    expect(listOf({ said: 'zzzz qqqq', place: 'nowhere' })).toEqual([]);
  });

  it('never lists a control command such as the yes of a confirm', () => {
    const listed = listOf({ said: 'yes confirm cancel undo' });

    expect(listed.some((id) => id.startsWith('voice.'))).toBe(false);
  });
});

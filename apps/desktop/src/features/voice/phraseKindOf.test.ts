import { describe, expect, it } from 'vitest';
import { COMMAND_MAP } from '../commands/map/commandMap';
import { COMMAND_STARTS } from '../commands/commandStarts';
import { phraseKindOf } from './phraseKindOf';

type Row = {
  readonly text: string;
  readonly hasSearchResults: boolean;
  readonly hasMatch?: boolean;
  readonly expected: { readonly kind: 'do' | 'ask'; readonly strength: 'strong' | 'weak' } | null;
};

const TABLE: ReadonlyArray<Row> = [
  { text: 'payments-api', hasSearchResults: true, expected: null },
  { text: 'settings', hasSearchResults: true, expected: null },
  { text: 'open', hasSearchResults: true, expected: null },
  { text: 'zzqx', hasSearchResults: false, expected: null },
  {
    text: 'open in editor',
    hasSearchResults: true,
    hasMatch: true,
    expected: { kind: 'do', strength: 'weak' },
  },
  {
    text: 'fix the rounding',
    hasSearchResults: true,
    hasMatch: true,
    expected: { kind: 'do', strength: 'weak' },
  },
  { text: 'zzqx wwv', hasSearchResults: false, expected: { kind: 'do', strength: 'strong' } },
  {
    text: 'switch to light theme',
    hasSearchResults: true,
    expected: { kind: 'do', strength: 'strong' },
  },
  { text: 'open settings', hasSearchResults: true, expected: { kind: 'do', strength: 'strong' } },
  { text: 'harborline export', hasSearchResults: true, expected: null },
  {
    text: 'rounding drift export',
    hasSearchResults: true,
    expected: { kind: 'do', strength: 'weak' },
  },
  {
    text: 'rounding drift in the settlement export',
    hasSearchResults: true,
    hasMatch: true,
    expected: { kind: 'do', strength: 'weak' },
  },
  {
    text: 'rounding drift in the settlement export',
    hasSearchResults: true,
    expected: { kind: 'do', strength: 'strong' },
  },
  {
    text: 'archivia sessione',
    hasSearchResults: true,
    expected: { kind: 'do', strength: 'strong' },
  },
  {
    text: 'allow the test run',
    hasSearchResults: true,
    expected: { kind: 'do', strength: 'strong' },
  },
  {
    text: 'apri ledger-core',
    hasSearchResults: true,
    hasMatch: true,
    expected: { kind: 'do', strength: 'weak' },
  },
  { text: 'para ledger', hasSearchResults: true, expected: null },
  { text: 'va bene', hasSearchResults: true, expected: null },
  { text: 'come stai', hasSearchResults: true, expected: null },
  { text: 'was merged', hasSearchResults: true, expected: null },
  {
    text: 'what is running',
    hasSearchResults: true,
    expected: { kind: 'ask', strength: 'strong' },
  },
  { text: 'what failed', hasSearchResults: true, expected: { kind: 'ask', strength: 'strong' } },
  {
    text: 'what failed',
    hasSearchResults: true,
    hasMatch: true,
    expected: { kind: 'ask', strength: 'weak' },
  },
  { text: 'is it merged?', hasSearchResults: true, expected: { kind: 'ask', strength: 'strong' } },
  {
    text: 'apri le impostazioni',
    hasSearchResults: true,
    expected: { kind: 'do', strength: 'strong' },
  },
  {
    text: 'apri impostazioni',
    hasSearchResults: true,
    expected: { kind: 'do', strength: 'strong' },
  },
  {
    text: 'cosa sta girando',
    hasSearchResults: true,
    expected: { kind: 'ask', strength: 'strong' },
  },
  { text: 'perché fallito', hasSearchResults: true, expected: { kind: 'ask', strength: 'strong' } },
  {
    text: 'abre los ajustes',
    hasSearchResults: true,
    expected: { kind: 'do', strength: 'weak' },
  },
  { text: 'muestra ajustes', hasSearchResults: true, expected: null },
  {
    text: 'qué está corriendo',
    hasSearchResults: true,
    expected: { kind: 'ask', strength: 'strong' },
  },
  { text: 'cuál falló', hasSearchResults: true, expected: { kind: 'ask', strength: 'strong' } },
  {
    text: 'ouvre les réglages',
    hasSearchResults: true,
    expected: { kind: 'do', strength: 'weak' },
  },
  { text: 'montre réglages', hasSearchResults: true, expected: null },
  { text: 'quoi de neuf', hasSearchResults: true, expected: { kind: 'ask', strength: 'strong' } },
  {
    text: 'où est ledger-core',
    hasSearchResults: true,
    expected: { kind: 'ask', strength: 'strong' },
  },
  {
    text: 'öffne die Einstellungen',
    hasSearchResults: true,
    expected: { kind: 'do', strength: 'weak' },
  },
  {
    text: 'zeige Einstellungen',
    hasSearchResults: true,
    expected: null,
  },
  {
    text: 'was läuft gerade?',
    hasSearchResults: true,
    expected: { kind: 'ask', strength: 'strong' },
  },
  {
    text: 'warum gescheitert',
    hasSearchResults: true,
    expected: { kind: 'ask', strength: 'strong' },
  },
];

describe('phraseKindOf', () => {
  it.each(TABLE)(
    'reads "$text" (results: $hasSearchResults)',
    ({ text, hasSearchResults, hasMatch, expected }) => {
      expect(phraseKindOf({ starts: COMMAND_STARTS, text, hasSearchResults, hasMatch })).toEqual(
        expected,
      );
    },
  );

  it('takes every start word from a phrase of the command map', () => {
    const firstWords = new Set(
      COMMAND_MAP.flatMap((command) => [...command.phrases.it, ...command.phrases.en]).map(
        (phrase) => (phrase.trim().toLowerCase().split(/\s+/)[0] ?? '').replace(/[,.!?]/g, ''),
      ),
    );
    for (const start of COMMAND_STARTS) {
      expect(firstWords.has(start)).toBe(true);
    }
    for (const word of ['open', 'apri', 'archivia', 'allow', 'consenti', 'switch']) {
      expect(COMMAND_STARTS.has(word)).toBe(true);
    }
    for (const word of ['the', 'il', 'yes', 'no', 'para', 'va', 'come', 'was']) {
      expect(COMMAND_STARTS.has(word)).toBe(false);
    }
  });

  it('reads blank text as no phrase', () => {
    expect(
      phraseKindOf({ starts: COMMAND_STARTS, text: '   ', hasSearchResults: false }),
    ).toBeNull();
  });
});

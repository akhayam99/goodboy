import { describe, expect, it } from 'vitest';
import { phraseKindOf } from './phraseKindOf';

type Row = {
  readonly text: string;
  readonly hasSearchResults: boolean;
  readonly isExactMatch?: boolean;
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
    isExactMatch: true,
    expected: { kind: 'do', strength: 'weak' },
  },
  { text: 'fix the rounding', hasSearchResults: true, isExactMatch: true, expected: null },
  { text: 'zzqx wwv', hasSearchResults: false, expected: { kind: 'do', strength: 'strong' } },
  {
    text: 'switch to light theme',
    hasSearchResults: true,
    expected: { kind: 'do', strength: 'strong' },
  },
  { text: 'open settings', hasSearchResults: true, expected: { kind: 'do', strength: 'weak' } },
  { text: 'harborline export', hasSearchResults: true, expected: null },
  {
    text: 'rounding drift export',
    hasSearchResults: true,
    expected: { kind: 'do', strength: 'weak' },
  },
  {
    text: 'rounding drift in the settlement export',
    hasSearchResults: true,
    expected: { kind: 'do', strength: 'strong' },
  },
  {
    text: 'what is running',
    hasSearchResults: true,
    expected: { kind: 'ask', strength: 'strong' },
  },
  { text: 'what failed', hasSearchResults: true, expected: { kind: 'ask', strength: 'weak' } },
  { text: 'is it merged?', hasSearchResults: true, expected: { kind: 'ask', strength: 'strong' } },
  {
    text: 'apri le impostazioni',
    hasSearchResults: true,
    expected: { kind: 'do', strength: 'strong' },
  },
  { text: 'apri impostazioni', hasSearchResults: true, expected: { kind: 'do', strength: 'weak' } },
  {
    text: 'cosa sta girando',
    hasSearchResults: true,
    expected: { kind: 'ask', strength: 'strong' },
  },
  { text: 'perché fallito', hasSearchResults: true, expected: { kind: 'ask', strength: 'weak' } },
  {
    text: 'abre los ajustes',
    hasSearchResults: true,
    expected: { kind: 'do', strength: 'strong' },
  },
  { text: 'muestra ajustes', hasSearchResults: true, expected: { kind: 'do', strength: 'weak' } },
  {
    text: 'qué está corriendo',
    hasSearchResults: true,
    expected: { kind: 'ask', strength: 'strong' },
  },
  { text: 'cuál falló', hasSearchResults: true, expected: { kind: 'ask', strength: 'weak' } },
  {
    text: 'ouvre les réglages',
    hasSearchResults: true,
    expected: { kind: 'do', strength: 'strong' },
  },
  { text: 'montre réglages', hasSearchResults: true, expected: { kind: 'do', strength: 'weak' } },
  { text: 'quoi de neuf', hasSearchResults: true, expected: { kind: 'ask', strength: 'strong' } },
  {
    text: 'où est ledger-core',
    hasSearchResults: true,
    expected: { kind: 'ask', strength: 'strong' },
  },
  {
    text: 'öffne die Einstellungen',
    hasSearchResults: true,
    expected: { kind: 'do', strength: 'strong' },
  },
  {
    text: 'zeige Einstellungen',
    hasSearchResults: true,
    expected: { kind: 'do', strength: 'weak' },
  },
  {
    text: 'was läuft gerade',
    hasSearchResults: true,
    expected: { kind: 'ask', strength: 'strong' },
  },
  {
    text: 'warum gescheitert',
    hasSearchResults: true,
    expected: { kind: 'ask', strength: 'weak' },
  },
];

describe('phraseKindOf', () => {
  it.each(TABLE)(
    'reads "$text" (results: $hasSearchResults)',
    ({ text, hasSearchResults, isExactMatch, expected }) => {
      expect(phraseKindOf({ text, hasSearchResults, isExactMatch })).toEqual(expected);
    },
  );

  it('reads blank text as no phrase', () => {
    expect(phraseKindOf({ text: '   ', hasSearchResults: false })).toBeNull();
  });
});

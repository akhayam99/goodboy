import type { VoiceWord } from '../../../../../../store/slices/voice-words/state';
import { useAppStore } from '../../../../../../store';

export type VoiceWordsSeed = 'empty' | 'one' | 'many' | 'long';

type Params = {
  readonly seed: VoiceWordsSeed;
};

type WordAtParams = {
  readonly index: number;
};

const NAMES = [
  'Harborline',
  'ledger-core',
  'Northwind',
  'notify-relay',
  'Cascadia',
  'payments-api',
  'Acme',
] as const;

const MANY = 200;

const LONG: ReadonlyArray<VoiceWord> = [
  { word: 'HarborlineCascadiaNorthwindAcmeLedgerCor', isLearned: true, usedAt: 3 },
  { word: 'ledger-core', isLearned: true, usedAt: 2 },
  { word: 'Northwind', isLearned: false, usedAt: 1 },
];

const wordAt = ({ index }: WordAtParams): string => {
  const name = NAMES[index % NAMES.length] ?? NAMES[0];
  return index < NAMES.length ? name : `${name}-${Math.floor(index / NAMES.length)}`;
};

const WORDS = {
  empty: [],
  one: [{ word: 'Harborline', isLearned: true, usedAt: 1 }],
  many: Array.from({ length: MANY }, (_, index) => ({
    word: wordAt({ index }),
    isLearned: index % 3 !== 1,
    usedAt: MANY - index,
  })),
  long: LONG,
} as const satisfies Readonly<Record<VoiceWordsSeed, ReadonlyArray<VoiceWord>>>;

export const seedVoiceWords = ({ seed }: Params): void => {
  useAppStore.setState({ voiceWords: WORDS[seed], voiceWordsRead: 'ready' });
};

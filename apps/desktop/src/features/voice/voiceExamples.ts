export type VoiceExample = {
  readonly phrase: string;
  readonly language: string;
};

export type VoiceExampleArea = {
  readonly area: string;
  readonly examples: ReadonlyArray<VoiceExample>;
};

export const VOICE_EXAMPLES: ReadonlyArray<VoiceExampleArea> = [
  {
    area: 'sessions',
    examples: [
      { phrase: 'apri la sessione del rounding drift e lancia i test', language: 'it' },
      { phrase: 'archive the finished notify-relay sessions', language: 'en' },
    ],
  },
  {
    area: 'lead',
    examples: [{ phrase: 'chiedi a Lead di ricontrollare i test falliti', language: 'it' }],
  },
  {
    area: 'pullRequests',
    examples: [{ phrase: 'merge payments-api#318 when checks pass', language: 'en' }],
  },
  { area: 'terminal', examples: [{ phrase: 'lancia pnpm test in ledger-core', language: 'it' }] },
  { area: 'look', examples: [{ phrase: 'switch to light theme', language: 'en' }] },
];

import type { FastEntry } from '../fastTypes';

export const ASK_PATTERNS: ReadonlyArray<FastEntry> = [
  {
    commandId: 'ask.status',
    phrases: {
      it: [
        'a che punto è {thing}',
        'a che stato è {thing}',
        "com'è messa {thing}",
        "com'è messo {thing}",
        'qual è lo stato di {thing}',
      ],
      en: [
        'what is the status of {thing}',
        "what's the status of {thing}",
        'how is {thing} going',
        'where are we with {thing}',
      ],
      es: ['cómo va {thing}'],
      fr: ['où en est {thing}'],
      de: ['wie steht es um {thing}'],
    },
  },
  {
    commandId: 'ask.prChecks',
    phrases: {
      it: ['la PR di {session} è verde', 'i check di {session} sono verdi'],
      en: ['is the {session} PR green', 'are the checks of {session} green'],
    },
  },
  {
    commandId: 'ask.prChecks',
    fixed: { pullRequest: { spoken: 'its' } },
    phrases: {
      it: ['e la sua PR è verde', 'la sua PR è verde', 'i suoi check sono verdi'],
      en: ['is its PR green', 'and is its PR green', 'are its checks green'],
      es: ['está verde su PR'],
      fr: ['sa PR est verte'],
      de: ['ist sein PR grün'],
    },
  },
  {
    commandId: 'ask.lastChange',
    phrases: {
      it: ['cosa è cambiato in {session}'],
      en: ['what changed in {session}'],
    },
  },
  {
    commandId: 'ask.budget',
    phrases: {
      it: ['quanto ho speso per {session}'],
      en: ['how much did I spend on {session}'],
    },
  },
];

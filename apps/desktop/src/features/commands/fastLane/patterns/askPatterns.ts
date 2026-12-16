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

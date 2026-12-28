import type { FastEntry } from '../fastTypes';

export const REPLY_PATTERNS: ReadonlyArray<FastEntry> = [
  {
    commandId: 'setting.set',
    fixed: { setting: 'replyInCalls', value: 'on' },
    phrases: {
      it: [
        'parla anche in call',
        'parla anche in chiamata',
        'parla in call',
        'rispondi a voce anche in call',
        'rispondi a voce anche in chiamata',
        'leggi le risposte anche in call',
      ],
      en: [
        'speak in calls too',
        'speak in calls',
        'talk in calls too',
        'read aloud in calls',
        'read answers aloud in calls',
        'answer out loud in calls',
      ],
      es: ['habla también en las llamadas', 'habla en las llamadas'],
      fr: ['parle aussi en appel', 'parle pendant les appels'],
      de: ['sprich auch in anrufen', 'sprich in anrufen'],
    },
  },
  {
    commandId: 'setting.set',
    fixed: { setting: 'replyInCalls', value: 'off' },
    phrases: {
      it: [
        'in call stai zitto',
        'in call stai zitta',
        'in chiamata stai zitto',
        'in chiamata stai zitta',
        'stai zitto in call',
        'stai zitto in chiamata',
        'non parlare in call',
        'non parlare in chiamata',
        'in call non parlare',
      ],
      en: [
        'stay silent in calls',
        'be quiet in calls',
        'stay quiet in calls',
        "don't speak in calls",
        "don't talk in calls",
        'in calls stay silent',
      ],
      es: ['no hables en las llamadas', 'cállate en las llamadas'],
      fr: ['ne parle pas en appel', 'reste silencieux en appel'],
      de: ['sprich nicht in anrufen', 'sei still in anrufen'],
    },
  },
];

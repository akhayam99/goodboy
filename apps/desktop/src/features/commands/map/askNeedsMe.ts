import { needsMeAnswerOf } from '../answers/needsMeAnswerOf';
import type { AnyVoiceCommand } from '../voiceCommand';
import { askCommand } from './askCommand';

export const ASK_NEEDS_ME: AnyVoiceCommand = askCommand<Record<string, never>>({
  id: 'ask.needsMe',
  args: {},
  phrases: {
    it: [
      'cosa mi aspetta',
      'cosa serve da me',
      'cosa richiede la mia attenzione',
      'cosa mi aspetta adesso',
      'cosa ha bisogno di me',
    ],
    en: ['what needs me', 'what needs me now', 'what is waiting for me', 'what needs me next'],
    es: ['qué me necesita'],
    fr: ["qu'est-ce qui m'attend"],
    de: ['was wartet auf mich'],
  },
  describe: () => 'What needs you',
  answer: ({ state, now }) => needsMeAnswerOf({ state, now }),
});

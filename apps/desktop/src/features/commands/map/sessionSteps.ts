import type { AnyVoiceCommand } from '../voiceCommand';
import { sessionStepCommand } from './sessionStepCommand';

export const SESSION_STEPS: ReadonlyArray<AnyVoiceCommand> = [
  sessionStepCommand({
    id: 'session.next',
    delta: 1,
    word: 'next',
    phrases: {
      it: ['sessione successiva', 'vai alla prossima sessione'],
      en: ['next session', 'go to the next session'],
      es: ['siguiente sesión'],
      fr: ['session suivante'],
      de: ['nächste Sitzung'],
    },
  }),
  sessionStepCommand({
    id: 'session.prev',
    delta: -1,
    word: 'previous',
    phrases: {
      it: ['sessione precedente', 'torna alla sessione prima'],
      en: ['previous session', 'go to the previous session'],
      es: ['sesión anterior'],
      fr: ['session précédente'],
      de: ['vorherige Sitzung'],
    },
  }),
];

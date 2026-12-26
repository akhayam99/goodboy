import type { AnyVoiceCommand } from '../voiceCommand';
import { homeStepCommand } from './homeStepCommand';

export const HOME_NEXT: AnyVoiceCommand = homeStepCommand({
  id: 'home.next',
  by: 1,
  elsewhere: 'session.nextNeedsYou',
  phrases: {
    it: ['prossima richiesta', 'vai alla prossima richiesta'],
    en: ['next request', 'show the next request'],
    es: ['siguiente solicitud'],
    fr: ['demande suivante'],
    de: ['nächste Anfrage'],
  },
});

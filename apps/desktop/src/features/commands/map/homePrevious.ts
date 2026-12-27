import type { AnyVoiceCommand } from '../voiceCommand';
import { homeStepCommand } from './homeStepCommand';

export const HOME_PREVIOUS: AnyVoiceCommand = homeStepCommand({
  id: 'home.previous',
  by: -1,
  phrases: {
    it: ['richiesta precedente', 'torna alla richiesta precedente'],
    en: ['previous request', 'show the previous request'],
    es: ['solicitud anterior'],
    fr: ['demande précédente'],
    de: ['vorherige Anfrage'],
  },
});

import type { AnyVoiceCommand } from '../voiceCommand';
import { browserStepCommand } from './browserStepCommand';

export const BROWSER_NEXT_TAB: AnyVoiceCommand = browserStepCommand({
  id: 'browser.nextTab',
  step: 1,
  phrases: {
    it: ['vai alla scheda successiva del browser', 'scheda successiva'],
    en: ['go to the next browser tab', 'next tab'],
    es: ['ve a la siguiente pestaña del navegador'],
    fr: ["va à l'onglet suivant du navigateur"],
    de: ['wechsle zum nächsten browser tab'],
  },
});

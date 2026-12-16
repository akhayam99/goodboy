import type { AnyVoiceCommand } from '../voiceCommand';
import { browserStepCommand } from './browserStepCommand';

export const BROWSER_PREV_TAB: AnyVoiceCommand = browserStepCommand({
  id: 'browser.prevTab',
  step: -1,
  phrases: {
    it: ['vai alla scheda precedente del browser', 'scheda precedente'],
    en: ['go to the previous browser tab', 'previous tab'],
    es: ['ve a la pestaña anterior del navegador'],
    fr: ["va à l'onglet précédent du navigateur"],
    de: ['wechsle zum vorherigen browser tab'],
  },
});

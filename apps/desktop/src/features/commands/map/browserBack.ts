import { browserHost } from '../../browser/browserHost';
import type { AnyVoiceCommand } from '../voiceCommand';
import { browserHistoryCommand } from './browserHistoryCommand';

export const BROWSER_BACK: AnyVoiceCommand = browserHistoryCommand({
  id: 'browser.back',
  verb: 'Go back in',
  step: browserHost.back,
  phrases: {
    it: ['torna indietro nel browser', 'pagina precedente del browser'],
    en: ['go back in the browser', 'browser back'],
    es: ['vuelve atrás en el navegador'],
    fr: ['reviens en arrière dans le navigateur'],
    de: ['gehe im browser zurück'],
  },
});

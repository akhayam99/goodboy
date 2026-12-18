import { browserHost } from '../../browser/browserHost';
import type { AnyVoiceCommand } from '../voiceCommand';
import { browserHistoryCommand } from './browserHistoryCommand';

export const BROWSER_FORWARD: AnyVoiceCommand = browserHistoryCommand({
  id: 'browser.forward',
  verb: 'Go forward in',
  step: browserHost.forward,
  phrases: {
    it: ['vai avanti nel browser', 'pagina successiva del browser'],
    en: ['go forward in the browser', 'browser forward'],
    es: ['avanza en el navegador'],
    fr: ['avance dans le navigateur'],
    de: ['gehe im browser vor'],
  },
});

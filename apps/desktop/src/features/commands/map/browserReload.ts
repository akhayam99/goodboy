import { browserHost } from '../../browser/browserHost';
import type { AnyVoiceCommand } from '../voiceCommand';
import { browserHistoryCommand } from './browserHistoryCommand';

export const BROWSER_RELOAD: AnyVoiceCommand = browserHistoryCommand({
  id: 'browser.reload',
  verb: 'Reload',
  step: browserHost.reload,
  phrases: {
    it: ['ricarica la pagina del browser', 'ricarica la pagina', 'aggiorna la pagina'],
    en: ['reload the browser page', 'reload the page', 'refresh the page'],
    es: ['recarga la página del navegador'],
    fr: ['recharge la page du navigateur'],
    de: ['lade die browser seite neu'],
  },
});

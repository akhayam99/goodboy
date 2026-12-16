import { openReportSheet } from '../../bug-report/openReportSheet';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

export const MENU_REPORT_BUG: AnyVoiceCommand = commandFromStoreWrite({
  command: {
    id: 'menu.reportBug',
    area: 'navigation',
    page: 'anywhere',
    args: {},
    effect: 'navigate',
    risk: 'read',
    undo: 'none',
    phrases: {
      it: ['segnala un bug', 'apri la segnalazione di un problema'],
      en: ['report a bug', 'open the bug report'],
      es: ['informa de un error'],
      fr: ['signale un bug'],
      de: ['melde einen fehler'],
    },
    pre: () => null,
    describe: () => 'Open the bug report',
    run: async () => {
      openReportSheet();
      return { isOk: true, touched: [] };
    },
  },
});

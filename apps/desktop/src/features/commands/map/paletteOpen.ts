import { requestPalette } from '../../palette/requestPalette';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type NoArgs = Record<never, never>;

export const PALETTE_OPEN: AnyVoiceCommand = commandFromStoreWrite<NoArgs>({
  command: {
    id: 'palette.open',
    area: 'navigation',
    page: 'anywhere',
    args: {},
    effect: 'navigate',
    risk: 'read',
    undo: 'none',
    phrases: {
      it: ['apri la ricerca comandi', 'apri la palette', 'apri i comandi'],
      en: ['open the palette', 'open search or run', 'open commands'],
    },
    pre: () => null,
    describe: () => 'Open search or run',
    run: async () => {
      requestPalette({});
      return { isOk: true, touched: [] };
    },
  },
});

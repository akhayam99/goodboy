import { zoomReset } from '../../../shared/lib/zoom';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type NoArgs = Record<never, never>;

export const ZOOM_RESET: AnyVoiceCommand = commandFromStoreWrite<NoArgs>({
  command: {
    id: 'zoom.reset',
    area: 'look',
    page: 'anywhere',
    args: {},
    effect: 'write',
    risk: 'reversible',
    undo: 'none',
    phrases: {
      it: ['zoom normale', 'dimensione reale'],
      en: ['reset the zoom', 'actual size'],
    },
    pre: () => null,
    describe: () => 'Reset the zoom',
    run: async () => {
      await zoomReset();
      return {
        isOk: true,
        touched: [{ kind: 'setting', id: 'zoom' }],
      };
    },
  },
});

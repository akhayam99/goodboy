import { zoomOut } from '../../../shared/lib/zoom';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type NoArgs = Record<never, never>;

export const ZOOM_OUT: AnyVoiceCommand = commandFromStoreWrite<NoArgs>({
  command: {
    id: 'zoom.out',
    area: 'look',
    page: 'anywhere',
    args: {},
    effect: 'write',
    risk: 'reversible',
    undo: { inverse: 'zoom.in' },
    phrases: {
      it: ['più piccolo', 'rimpicciolisci il testo', 'zoom indietro'],
      en: ['zoom out', 'make the text smaller'],
    },
    pre: () => null,
    describe: () => 'Zoom out',
    run: async () => {
      await zoomOut();
      return {
        isOk: true,
        touched: [{ kind: 'setting', id: 'zoom' }],
        inverse: { args: {} },
      };
    },
  },
});

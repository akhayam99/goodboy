import { zoomIn } from '../../../shared/lib/zoom';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type NoArgs = Record<never, never>;

export const ZOOM_IN: AnyVoiceCommand = commandFromStoreWrite<NoArgs>({
  command: {
    id: 'zoom.in',
    area: 'look',
    page: 'anywhere',
    args: {},
    effect: 'write',
    risk: 'reversible',
    undo: { inverse: 'zoom.out' },
    phrases: {
      it: ['più grande', 'ingrandisci il testo', 'zoom avanti'],
      en: ['zoom in', 'make the text bigger'],
    },
    pre: () => null,
    describe: () => 'Zoom in',
    run: async () => {
      await zoomIn();
      return {
        isOk: true,
        touched: [{ kind: 'setting', id: 'zoom' }],
        inverse: { args: {} },
      };
    },
  },
});

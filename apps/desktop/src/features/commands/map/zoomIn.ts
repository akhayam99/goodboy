import { currentZoom, zoomIn } from '../../../shared/lib/zoom';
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
    canRunAfterOutsideText: true,
    undo: { inverse: 'zoom.set' },
    restoredText: 'Zoom restored',
    phrases: {
      it: ['più grande', 'ingrandisci il testo', 'zoom avanti'],
      en: ['zoom in', 'make the text bigger'],
    },
    pre: () => null,
    describe: () => 'Zoom in',
    run: async () => {
      const percent = Math.round(currentZoom() * 100);
      await zoomIn();
      return {
        isOk: true,
        touched: [{ kind: 'setting', id: 'zoom' }],
        inverse: { args: { percent } },
      };
    },
  },
});

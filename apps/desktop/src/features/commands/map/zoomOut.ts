import { currentZoom, zoomOut } from '../../../shared/lib/zoom';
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
    canRunAfterOutsideText: true,
    undo: { inverse: 'zoom.set' },
    restoredText: 'Zoom restored',
    phrases: {
      it: ['più piccolo', 'rimpicciolisci il testo', 'zoom indietro'],
      en: ['zoom out', 'make the text smaller'],
    },
    pre: () => null,
    describe: () => 'Zoom out',
    run: async () => {
      const percent = Math.round(currentZoom() * 100);
      await zoomOut();
      return {
        isOk: true,
        touched: [{ kind: 'setting', id: 'zoom' }],
        inverse: { args: { percent } },
      };
    },
  },
});

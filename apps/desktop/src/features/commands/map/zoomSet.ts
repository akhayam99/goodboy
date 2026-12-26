import { currentZoom, zoomTo } from '../../../shared/lib/zoom';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type ZoomArgs = {
  readonly percent: number;
};

const MIN_PERCENT = 50;
const MAX_PERCENT = 250;

export const ZOOM_SET: AnyVoiceCommand = commandFromStoreWrite<ZoomArgs>({
  command: {
    id: 'zoom.set',
    area: 'look',
    page: 'anywhere',
    args: { percent: { kind: 'number' } },
    effect: 'write',
    risk: 'reversible',
    canRunAfterOutsideText: true,
    undo: { inverse: 'zoom.set' },
    restoredText: 'Zoom restored',
    phrases: {
      it: ['zoom al centocinquanta per cento', 'metti lo zoom a cento'],
      en: ['set the zoom to 150 percent', 'zoom to 100 percent'],
    },
    pre: ({ args }) =>
      Number.isFinite(args.percent) && args.percent >= MIN_PERCENT && args.percent <= MAX_PERCENT
        ? null
        : { reason: `Say a zoom between ${MIN_PERCENT} and ${MAX_PERCENT} percent.` },
    describe: ({ args }) => `Set the zoom to ${Math.round(args.percent)}%`,
    run: async ({ args }) => {
      const percent = Math.round(currentZoom() * 100);
      await zoomTo({ factor: args.percent / 100 });
      return {
        isOk: true,
        touched: [{ kind: 'setting', id: 'zoom' }],
        inverse: { args: { percent } },
      };
    },
  },
});

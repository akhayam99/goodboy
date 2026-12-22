import { resetShellLayout } from '../../settings/resetShellLayout';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type NoArgs = Record<never, never>;

export const PANELS_RESET: AnyVoiceCommand = commandFromStoreWrite<NoArgs>({
  command: {
    id: 'menu.resetPanels',
    area: 'look',
    page: 'anywhere',
    args: {},
    effect: 'write',
    risk: 'act',
    undo: 'none',
    phrases: {
      it: ['rimetti a posto i pannelli', 'ripristina il layout'],
      en: ['reset the panels', 'reset the layout'],
    },
    pre: () => null,
    describe: () => 'Reset the panels',
    run: async () => {
      try {
        await resetShellLayout();
      } catch {
        return { isOk: false, reason: "Couldn't reset the panels." };
      }
      return { isOk: true, touched: [] };
    },
  },
});

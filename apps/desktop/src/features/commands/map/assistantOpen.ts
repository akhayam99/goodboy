import { selectGridTool } from '../../../store/slices/drawer/selectGridTool';
import { ASSISTANT_NAME } from '../../voice/ASSISTANT_NAME';
import { SPOKEN_ASSISTANT_NAMES } from '../../voice/SPOKEN_ASSISTANT_NAMES';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type NoArgs = Record<never, never>;

export const ASSISTANT_OPEN: AnyVoiceCommand = commandFromStoreWrite<NoArgs>({
  command: {
    id: 'assistant.open',
    area: 'navigation',
    page: 'anywhere',
    args: {},
    effect: 'navigate',
    risk: 'read',
    undo: 'none',
    phrases: {
      it: SPOKEN_ASSISTANT_NAMES.flatMap((name) => [
        `apri ${name}`,
        `apri la chat di ${name}`,
        `mostrami ${name}`,
      ]),
      en: SPOKEN_ASSISTANT_NAMES.flatMap((name) => [
        `open ${name}`,
        `open the ${name} chat`,
        `show me ${name}`,
      ]),
    },
    pre: () => null,
    describe: () => `Open ${ASSISTANT_NAME}`,
    run: async ({ env }) => {
      const state = env.getState();
      if (selectGridTool({ state, kind: 'assistant' }) === null) {
        state.openDrawer({ kind: 'assistant', sessionId: null, payload: null });
      }
      return { isOk: true, touched: [{ kind: 'setting', id: 'assistant' }] };
    },
  },
});

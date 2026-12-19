import { selectGridTool } from '../../../store/slices/drawer/selectGridTool';
import { ASSISTANT_NAME } from '../../voice/ASSISTANT_NAME';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

const SPOKEN_NAME = ASSISTANT_NAME.toLowerCase();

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
      it: [`apri ${SPOKEN_NAME}`, `apri la chat di ${SPOKEN_NAME}`, `mostrami ${SPOKEN_NAME}`],
      en: [`open ${SPOKEN_NAME}`, `open the ${SPOKEN_NAME} chat`, `show me ${SPOKEN_NAME}`],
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

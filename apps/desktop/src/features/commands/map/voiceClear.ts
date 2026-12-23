import { voiceWorkspaceOf } from '../../voice/voiceWorkspaceOf';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type NoArgs = Record<never, never>;

const NO_WORKSPACE = 'Open a workspace first.';

export const VOICE_CLEAR: AnyVoiceCommand = commandFromStoreWrite<NoArgs>({
  command: {
    id: 'voice.clear',
    area: 'voice',
    page: 'anywhere',
    args: {},
    effect: 'delete',
    risk: 'confirm',
    verb: 'Clear',
    undo: 'none',
    phrases: {
      it: ['svuota la conversazione con Goodboy'],
      en: ['clear the Goodboy conversation'],
      es: ['borra la conversación con Goodboy'],
      fr: ['efface la conversation avec Goodboy'],
      de: ['lösch die Unterhaltung mit Goodboy'],
    },
    pre: ({ state }) => (voiceWorkspaceOf({ state }) === null ? { reason: NO_WORKSPACE } : null),
    describe: () => 'Clear the conversation with Goodboy: every phrase of this workspace',
    run: async ({ env }) => {
      const state = env.getState();
      const workspaceId = voiceWorkspaceOf({ state });
      if (workspaceId === null) {
        return { isOk: false, reason: NO_WORKSPACE };
      }
      const isCleared = await state.clearVoiceTurns({ workspaceId });
      return isCleared
        ? { isOk: true, touched: [] }
        : { isOk: false, reason: "Couldn't clear the conversation. It is still there." };
    },
  },
});

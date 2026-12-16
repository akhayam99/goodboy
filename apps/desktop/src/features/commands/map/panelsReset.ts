import type { SessionId } from '@goodboy/types';
import { resetShellLayout } from '../../settings/resetShellLayout';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { sessionLabelOf } from './sessionLabelOf';

type ResetArgs = {
  readonly session?: SessionId;
};

export const PANELS_RESET: AnyVoiceCommand = commandFromStoreWrite<ResetArgs>({
  command: {
    id: 'menu.resetPanels',
    area: 'look',
    page: 'anywhere',
    args: { session: { kind: 'session', isOptional: true, isScreenDefault: true } },
    effect: 'write',
    risk: 'act',
    undo: 'none',
    phrases: {
      it: ['rimetti a posto i pannelli', 'ripristina il layout'],
      en: ['reset the panels', 'reset the layout'],
    },
    pre: () => null,
    describe: ({ args, state }) =>
      args.session === undefined
        ? 'Reset the panels'
        : `Reset the panels of ${sessionLabelOf({ state, sessionId: args.session })}`,
    run: async ({ args }) => {
      const sessionId = args.session ?? null;
      try {
        await resetShellLayout({ sessionId });
      } catch {
        return { isOk: false, reason: "Couldn't reset the panels." };
      }
      return {
        isOk: true,
        touched: sessionId === null ? [] : [{ kind: 'session', id: sessionId }],
      };
    },
  },
});

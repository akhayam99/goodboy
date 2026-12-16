import type { SessionId } from '@goodboy/types';
import { resetShellLayout } from '../../settings/resetShellLayout';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { sessionLabelOf } from './sessionLabelOf';

type ResetArgs = {
  readonly session: SessionId;
};

export const PANELS_RESET: AnyVoiceCommand = commandFromStoreWrite<ResetArgs>({
  command: {
    id: 'menu.resetPanels',
    area: 'look',
    page: 'anywhere',
    args: { session: { kind: 'session' } },
    effect: 'write',
    risk: 'act',
    undo: 'none',
    phrases: {
      it: ['rimetti a posto i pannelli', 'ripristina il layout'],
      en: ['reset the panels', 'reset the layout'],
    },
    pre: () => null,
    describe: ({ args, state }) =>
      `Reset the panels of ${sessionLabelOf({ state, sessionId: args.session })}`,
    run: async ({ args }) => {
      try {
        await resetShellLayout({ sessionId: args.session });
      } catch {
        return { isOk: false, reason: "Couldn't reset the panels." };
      }
      return { isOk: true, touched: [{ kind: 'session', id: args.session }] };
    },
  },
});

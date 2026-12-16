import { CONTEXT_SECTION_LABEL } from '../../session/components/ContextDrawer/contextSections';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { CONTEXT_SLOT_SECTIONS, type ContextSlotArgs } from './contextSlotArgs';
import { sessionLabelOf } from './sessionLabelOf';

export const CONTEXT_SLOT_VERSIONS: AnyVoiceCommand = commandFromStoreWrite<ContextSlotArgs>({
  command: {
    id: 'contextSlot.versions',
    area: 'context',
    page: 'anywhere',
    args: {
      session: { kind: 'session', isScreenDefault: true },
      section: { kind: 'choice', choices: CONTEXT_SLOT_SECTIONS },
    },
    effect: 'navigate',
    risk: 'read',
    undo: 'none',
    phrases: {
      it: ["mostra le versioni dell'obiettivo", 'versioni precedenti del riassunto'],
      en: ['show the versions of the goal', 'earlier versions of the summary'],
    },
    pre: () => null,
    describe: ({ args, state }) =>
      `Show the versions of the ${CONTEXT_SECTION_LABEL[args.section].toLowerCase()} of ${sessionLabelOf({ state, sessionId: args.session })}`,
    run: async ({ args, env }) => {
      env.getState().openContextDrawer({
        sessionId: args.session,
        section: args.section,
        view: 'versions',
      });
      return { isOk: true, touched: [{ kind: 'session', id: args.session }] };
    },
  },
});

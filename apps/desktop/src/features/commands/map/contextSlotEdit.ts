import { CONTEXT_SECTION_SLOT } from '../../session/components/ContextDrawer/contextSectionSlots';
import { CONTEXT_SECTION_LABEL } from '../../session/components/ContextDrawer/contextSections';
import type { AppStore } from '../../../store/store';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { CONTEXT_SLOT_SECTIONS, type ContextSlotArgs } from './contextSlotArgs';
import { sessionLabelOf } from './sessionLabelOf';

type EditArgs = ContextSlotArgs & {
  readonly text: string;
};

type ReadParams = {
  readonly args: ContextSlotArgs;
  readonly state: AppStore;
};

const LOCKED = 'Editing opens when the update finishes.';

const isLockedOf = ({ args, state }: ReadParams): boolean =>
  state.summarizerStatus[args.session]?.status === 'running';

const valueOf = ({ args, state }: ReadParams): string =>
  (state.sessionSlots[args.session] ?? []).find(
    (slot) => slot.key === CONTEXT_SECTION_SLOT[args.section],
  )?.value ?? '';

export const CONTEXT_SLOT_EDIT: AnyVoiceCommand = commandFromStoreWrite<EditArgs>({
  command: {
    id: 'contextSlot.edit',
    area: 'context',
    page: 'anywhere',
    args: {
      session: { kind: 'session', isScreenDefault: true },
      section: { kind: 'choice', choices: CONTEXT_SLOT_SECTIONS },
      text: { kind: 'text' },
    },
    effect: 'write',
    risk: 'reversible',
    undo: { inverse: 'contextSlot.edit' },
    restoredText: 'Context restored',
    phrases: {
      it: ["cambia l'obiettivo in ritentare i webhook falliti", 'riscrivi il riassunto'],
      en: ['change the goal to retry failed webhooks', 'rewrite the summary'],
    },
    pre: ({ args, state }) => {
      if (args.text.trim() === '') {
        return { reason: 'Say the new text.' };
      }
      return isLockedOf({ args, state }) ? { reason: LOCKED } : null;
    },
    describe: ({ args, state }) =>
      `Change the ${CONTEXT_SECTION_LABEL[args.section].toLowerCase()} of ${sessionLabelOf({ state, sessionId: args.session })} to "${args.text.trim()}"`,
    run: async ({ args, env }) => {
      const state = env.getState();
      if (isLockedOf({ args, state })) {
        return { isOk: false, reason: LOCKED };
      }
      const before = valueOf({ args, state });
      try {
        await state.upsertSessionSlot(
          args.session,
          CONTEXT_SECTION_SLOT[args.section],
          args.text.trim(),
        );
      } catch (error) {
        return {
          isOk: false,
          reason: error instanceof Error ? error.message : "Couldn't save the context.",
        };
      }
      return {
        isOk: true,
        touched: [{ kind: 'session', id: args.session }],
        inverse: { args: { session: args.session, section: args.section, text: before } },
      };
    },
  },
});

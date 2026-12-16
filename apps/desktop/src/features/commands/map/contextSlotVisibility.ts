import { CONTEXT_SECTION_SLOT } from '../../session/components/ContextDrawer/contextSectionSlots';
import { CONTEXT_SECTION_LABEL } from '../../session/components/ContextDrawer/contextSections';
import { slotVisibility } from '../../session/components/ContextDrawer/roleVisibility';
import { answerOf } from '../answers/answerOf';
import type { AnyVoiceCommand } from '../voiceCommand';
import { askCommand } from './askCommand';
import { CONTEXT_SLOT_SECTIONS, type ContextSlotArgs } from './contextSlotArgs';

export const CONTEXT_SLOT_VISIBILITY: AnyVoiceCommand = askCommand<ContextSlotArgs>({
  id: 'contextSlot.visibility',
  args: {
    session: { kind: 'session', isScreenDefault: true },
    section: { kind: 'choice', choices: CONTEXT_SLOT_SECTIONS },
  },
  phrases: {
    it: ["chi vede l'obiettivo", 'chi legge il riassunto'],
    en: ['who sees the goal', 'who reads the summary'],
  },
  describe: ({ args }) => `Who sees the ${CONTEXT_SECTION_LABEL[args.section].toLowerCase()}`,
  answer: ({ args, now }) => {
    const visibility = slotVisibility({ slot: CONTEXT_SECTION_SLOT[args.section] });
    return answerOf({
      headline: `${CONTEXT_SECTION_LABEL[args.section]}: ${visibility.summary}`,
      facts: [{ label: 'Note', value: visibility.note }],
      now,
    });
  },
});

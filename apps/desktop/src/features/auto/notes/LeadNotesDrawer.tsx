import { DrawerFrame } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { CONCEPT_ICONS } from '../../../shared/components/conceptIcons';
import { EMPTY_ARRAY, useAppStore } from '../../../store';
import { CHECK_STATE } from '../../../store/slices/notifications/errorRecovery';
import { NAMES } from '../../../shared/utils/names';
import { useAutoTreeViews } from '../useAutoTreeViews';
import { LeadFactView } from './LeadFactView';
import { leadFactsOf } from './leadFactsOf';
import { lockLeadHeading } from './lockLeadHeading';
import { LeadNoteRowView } from './LeadNoteRowView';
import { leadAgentsLineOf, leadNoteRowsOf, leadNoteWriteOf } from './leadNotesRowsOf';

type Props = {
  readonly sessionId: SessionId;
  readonly onClose: () => void;
};

export const LeadNotesDrawer = ({ sessionId, onClose }: Props) => {
  const slots = useAppStore((state) => state.sessionSlots[sessionId] ?? EMPTY_ARRAY);
  const agents = useAppStore((state) => state.sessionPhaseRuns[sessionId] ?? EMPTY_ARRAY);
  const views = useAutoTreeViews({ sessionId });
  const rows = leadNoteRowsOf({ slots });
  return (
    <DrawerFrame
      title={NAMES.notes}
      icon={CONCEPT_ICONS.context}
      iconClassName="text-muted-foreground"
      meta="Your own edit is never overwritten."
      onClose={onClose}
    >
      <div data-lead-notes="" className="flex min-w-0 flex-col gap-4">
        {rows.map((row) => (
          <LeadNoteRowView
            key={row.heading}
            row={row}
            onSave={(text) => {
              const write = leadNoteWriteOf({ slots, heading: row.heading, text });
              void (async () => {
                await useAppStore.getState().upsertSessionSlot(sessionId, write.key, write.value);
                if (write.lockedHeading !== null) {
                  await lockLeadHeading({ sessionId, heading: write.lockedHeading });
                }
              })().catch((error: unknown) =>
                useAppStore.getState().reportError({
                  title: "Couldn't save the note",
                  error,
                  sessionId,
                  recovery: CHECK_STATE,
                }),
              );
            }}
          />
        ))}
        {leadFactsOf({ view: views.at(-1) ?? null }).map((fact) => (
          <LeadFactView key={fact.heading} fact={fact} />
        ))}
        <section data-lead-note="Agents" className="flex min-w-0 flex-col gap-1">
          <h3 className="text-ui text-foreground">Agents</h3>
          <p className="text-meta text-muted-foreground">{leadAgentsLineOf({ agents })}</p>
        </section>
      </div>
    </DrawerFrame>
  );
};

import type { SessionId } from '@goodboy/types';
import { Button } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { isLeadNotesUpdated } from './isLeadNotesUpdated';

type Props = {
  readonly sessionId: SessionId;
  readonly isUpdatedHidden: boolean;
};

export const AutoDockNotes = ({ sessionId, isUpdatedHidden }: Props) => {
  const round = useAppStore((state) => state.summarizerRounds[sessionId] ?? null);
  if (!isLeadNotesUpdated({ round }) || isUpdatedHidden) {
    return null;
  }
  return (
    <div data-dock-notes="" className="flex min-w-0 flex-col gap-2 text-meta">
      <div className="flex min-h-7 min-w-0 items-center gap-tight text-ui">
        <span role="status" aria-live="polite" className="text-muted-foreground">
          Notes updated
        </span>
        <Button
          variant="quiet"
          size="xs"
          onClick={() =>
            useAppStore.getState().openDrawer({ kind: 'lead-notes', sessionId, payload: null })
          }
        >
          See notes
        </Button>
      </div>
    </div>
  );
};

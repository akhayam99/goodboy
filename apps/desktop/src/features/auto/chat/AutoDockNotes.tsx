import { useState } from 'react';
import type { SessionId } from '@goodboy/types';
import { Button } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { CHECK_STATE } from '../../../store/slices/notifications/errorRecovery';
import { keepNewGoal } from '../keepNewGoal';
import { realLeadStartPorts } from '../realLeadStartPorts';
import { startLeadFromNotes } from '../startLeadFromNotes';
import { leadNotesNoticeOf } from './leadNotesNoticeOf';

type Props = {
  readonly sessionId: SessionId;
  readonly isUpdatedHidden: boolean;
};

type StartParams = {
  readonly goal: string;
};

export const AutoDockNotes = ({ sessionId, isUpdatedHidden }: Props) => {
  const round = useAppStore((state) => state.summarizerRounds[sessionId] ?? null);
  const dismissedGoal = useAppStore((state) => state.dismissedNewGoals[sessionId] ?? null);
  const [isStarting, setIsStarting] = useState(false);
  const notice = leadNotesNoticeOf({ round, dismissedGoal });
  const isUpdatedShown = notice.isUpdated && !isUpdatedHidden;
  if (!isUpdatedShown && notice.newGoal === null) {
    return null;
  }
  const { newGoal } = notice;
  const start = async ({ goal }: StartParams): Promise<void> => {
    setIsStarting(true);
    try {
      await startLeadFromNotes({ sessionId, newGoal: goal, ports: realLeadStartPorts });
    } catch (error) {
      await useAppStore.getState().reportError({
        title: "Couldn't start a new Lead",
        error,
        sessionId,
        recovery: CHECK_STATE,
      });
    } finally {
      setIsStarting(false);
    }
  };
  const keep = async ({ goal }: StartParams): Promise<void> => {
    try {
      await keepNewGoal({ sessionId, goal });
    } catch (error) {
      await useAppStore.getState().reportError({
        title: "Couldn't keep the goal",
        error,
        sessionId,
        recovery: CHECK_STATE,
      });
    }
  };
  return (
    <div data-dock-notes="" className="flex min-w-0 flex-col gap-2 text-meta">
      {!isUpdatedShown ? null : (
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
      )}
      {newGoal === null ? null : (
        <section
          aria-label="Start a new Lead"
          data-notes-offer=""
          className="flex min-w-0 flex-col gap-2 rounded-md border border-border-soft p-3"
        >
          <p className="min-w-0 text-foreground">{`This looks like a new goal: ${newGoal}`}</p>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              isBusy={isStarting}
              busyLabel="Starting"
              onClick={() => void start({ goal: newGoal })}
            >
              Start a new Lead
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={isStarting}
              onClick={() => void keep({ goal: newGoal })}
            >
              Keep it here
            </Button>
          </div>
        </section>
      )}
    </div>
  );
};

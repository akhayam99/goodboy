import type { SessionId } from '@goodboy/types';
import { Button, StatusDot } from '@goodboy/ui';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { useMergedHoldActions } from './hooks/useMergedHoldActions';
import type { AutoTreeActions } from './useAutoTreeActions';

type Props = {
  readonly sessionId: SessionId;
  readonly view: AutoTreeView;
  readonly actions: AutoTreeActions;
};

const MERGED_TITLE = 'This branch is merged.';
const CLOSED_TITLE = 'This pull request is closed.';
const WAITING_LINE = 'Your message is waiting. Choose where it goes.';

export const AutoDockMerged = ({ sessionId, view, actions }: Props) => {
  const model = useMergedHoldActions({ sessionId, view, actions });
  if (view.mergedHold == null) {
    return null;
  }
  const isBusy = model.busy !== null;
  const title = view.mergedHold.endedAs === 'closed' ? CLOSED_TITLE : MERGED_TITLE;
  return (
    <section
      aria-label={title}
      data-merged-card=""
      className="flex min-w-0 flex-col gap-tight rounded-md border border-border-soft p-default text-meta"
    >
      <div className="flex min-w-0 items-center gap-tight">
        <StatusDot tone="merged" size="sm" />
        <span className="min-w-0 truncate text-ui text-foreground">{title}</span>
      </div>
      <p className="min-w-0 text-muted-foreground">{WAITING_LINE}</p>
      <div className="flex min-w-0 flex-wrap items-center gap-tight">
        {model.canStartNewLead && (
          <Button
            variant="secondary"
            size="sm"
            isBusy={model.busy === 'start'}
            busyLabel="Starting"
            disabled={isBusy}
            onClick={() => void model.startNewLead()}
          >
            Start a new Lead
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          isBusy={model.busy === 'continue'}
          busyLabel="Sending"
          disabled={isBusy}
          onClick={() => void model.continueHere()}
        >
          Continue here
        </Button>
      </div>
    </section>
  );
};

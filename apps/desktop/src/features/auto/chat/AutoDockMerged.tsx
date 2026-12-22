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

const TITLE = 'This branch is merged.';

export const AutoDockMerged = ({ sessionId, view, actions }: Props) => {
  const model = useMergedHoldActions({ sessionId, view, actions });
  if (view.mergedHold == null) {
    return null;
  }
  const isBusy = model.busy !== null;
  return (
    <section
      aria-label={TITLE}
      data-merged-card=""
      className="flex min-w-0 flex-col gap-tight rounded-md border border-border-soft p-default text-meta"
    >
      <div className="flex min-w-0 items-center gap-tight">
        <StatusDot tone="merged" size="sm" />
        <span className="min-w-0 truncate text-ui text-foreground">{TITLE}</span>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-tight">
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

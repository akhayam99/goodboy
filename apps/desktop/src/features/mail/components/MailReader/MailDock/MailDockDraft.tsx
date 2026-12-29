import { Button } from '@goodboy/ui';
import { DraftField } from '../../../../../shared/components/DraftField';
import { DockDraftBy } from '../../../../../shared/dock/DockDraftBy';
import { actionIntentOf } from '../../../../actions/actionIntentOf';
import type { MailDockState } from '../../../hooks/useMailDock/mailDockTypes';

type Props = {
  readonly state: MailDockState;
};

export const MailDockDraft = ({ state: dock }: Props) => {
  const { draft } = dock;
  if (draft === null) {
    return null;
  }
  return (
    <>
      <DockDraftBy readBy={draft.readBy} sources={draft.sources} />
      <DraftField
        label="Draft"
        minRows={3}
        maxRows={8}
        value={draft.text}
        onChange={dock.setDraftText}
      />
      <div className="flex min-w-0 items-center justify-end gap-tight">
        <span className="min-w-0 flex-1 truncate text-meta text-faint-foreground">
          {draft.isPut
            ? `In your drafts, to ${draft.to}`
            : `To ${draft.to}, you send it from your mail app`}
        </span>
        <Button variant="ghost" intent={actionIntentOf({ verb: 'discard' })} onClick={dock.discard}>
          Discard
        </Button>
        {draft.isPut ? null : (
          <Button
            isBusy={dock.busy === 'put'}
            busyLabel="Saving"
            onClick={() => void dock.putDraft()}
          >
            Put it in drafts
          </Button>
        )}
      </div>
    </>
  );
};

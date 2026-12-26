import { Button, Textarea } from '@goodboy/ui';
import { actionIntentOf } from '../../../../actions/actionIntentOf';
import type { MailDockState } from '../../../hooks/useMailDock/mailDockTypes';
import { MailDockFrame } from './MailDockFrame';

type Props = {
  readonly state: MailDockState;
};

export const MailDockDraft = ({ state: dock }: Props) => {
  const { draft } = dock;
  if (draft === null) {
    return null;
  }
  return (
    <MailDockFrame error={dock.error}>
      <span className="text-meta text-muted-foreground">
        {`Draft by ${draft.readBy.label}, from ${draft.sources}`}
      </span>
      <Textarea
        aria-label="Draft"
        autoGrow
        minRows={3}
        value={draft.text}
        onChange={(event) => dock.setDraftText({ text: event.target.value })}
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
    </MailDockFrame>
  );
};

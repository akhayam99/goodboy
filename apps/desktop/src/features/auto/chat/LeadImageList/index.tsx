import { useState } from 'react';
import type { SessionId } from '@goodboy/types';
import { Button } from '@goodboy/ui';
import type { AutoAttachmentView, AutoTreeView } from '../../../../store/slices/auto-view/state';
import { usePendingAction } from '../../../../shared/hooks/usePendingAction';
import { setAttachmentResolved } from '../../setAttachmentResolved';

type Props = {
  readonly sessionId: SessionId;
  readonly view: AutoTreeView;
};

const SHOWN_MAX = 6;

type ToggleParams = {
  readonly attachment: AutoAttachmentView;
};

export const LeadImageList = ({ sessionId, view }: Props) => {
  const [isAllShown, setIsAllShown] = useState(false);
  const pending = usePendingAction({ sessionId });
  const attachments = view.attachments ?? [];
  const toggle = ({ attachment }: ToggleParams): void => {
    void pending.run({
      key: attachment.id,
      failureTitle: "Couldn't update the image",
      task: () =>
        setAttachmentResolved({
          sessionId,
          treeId: view.tree.id,
          attachmentId: attachment.id,
          isResolved: attachment.state !== 'resolved',
        }),
    });
  };
  return (
    <ul aria-label="Images of this chat" className="flex min-w-0 flex-col gap-1 p-tight text-meta">
      {(isAllShown ? attachments : attachments.slice(-SHOWN_MAX)).map((attachment) => (
        <li key={attachment.id} className="flex min-w-0 items-center gap-tight">
          <span className="min-w-0 flex-1 truncate text-foreground">{attachment.fileName}</span>
          <span className="shrink-0 text-muted-foreground">{attachment.state}</span>
          <Button
            variant="quiet"
            size="xs"
            isBusy={pending.pendingKeys.has(attachment.id)}
            onClick={() => toggle({ attachment })}
          >
            {attachment.state === 'resolved' ? 'Reopen image' : 'Mark image done'}
          </Button>
        </li>
      ))}
      {attachments.length > SHOWN_MAX && (
        <li key="more">
          <Button
            variant="quiet"
            size="xs"
            aria-expanded={isAllShown}
            onClick={() => setIsAllShown((wasShown) => !wasShown)}
          >
            {isAllShown
              ? 'Show fewer images'
              : `Show ${attachments.length - SHOWN_MAX} older images`}
          </Button>
        </li>
      )}
    </ul>
  );
};

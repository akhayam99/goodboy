import { useState } from 'react';
import { Image } from '@goodboy/ui/icons';
import type { SessionId } from '@goodboy/types';
import { Button, ICON_SIZE, Reveal } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { CHECK_STATE } from '../../../store/slices/notifications/errorRecovery';
import type { AutoAttachmentView, AutoTreeView } from '../../../store/slices/auto-view/state';
import { setAttachmentResolved } from '../setAttachmentResolved';

type Props = {
  readonly sessionId: SessionId;
  readonly view: AutoTreeView;
};

const SHOWN_MAX = 6;

type ToggleParams = {
  readonly attachment: AutoAttachmentView;
};

export const AutoDockAttachments = ({ sessionId, view }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  const attachments = view.attachments ?? [];
  if (attachments.length === 0) {
    return null;
  }
  const inPlay = attachments.filter((attachment) => attachment.state !== 'resolved');
  const toggle = async ({ attachment }: ToggleParams): Promise<void> => {
    try {
      await setAttachmentResolved({
        sessionId,
        treeId: view.tree.id,
        attachmentId: attachment.id,
        isResolved: attachment.state !== 'resolved',
      });
    } catch (error) {
      await useAppStore.getState().reportError({
        title: "Couldn't update the image",
        error,
        sessionId,
        recovery: CHECK_STATE,
      });
    }
  };
  return (
    <div data-dock-attachments="" className="flex min-w-0 flex-col gap-1 text-meta">
      <Button
        variant="quiet"
        size="xs"
        aria-expanded={isOpen}
        className="self-start px-0"
        onClick={() => setIsOpen((wasOpen) => !wasOpen)}
      >
        <Image size={ICON_SIZE.control} aria-hidden />
        {`${inPlay.length} of ${attachments.length} images still in play`}
      </Button>
      <Reveal open={isOpen}>
        <ul aria-label="Images of this chat" className="flex min-w-0 flex-col gap-1">
          {attachments.slice(-SHOWN_MAX).map((attachment) => (
            <li key={attachment.id} className="flex min-w-0 items-center gap-tight">
              <span className="min-w-0 truncate text-foreground">{attachment.fileName}</span>
              <span className="shrink-0 text-muted-foreground">{attachment.state}</span>
              <Button variant="quiet" size="xs" onClick={() => void toggle({ attachment })}>
                {attachment.state === 'resolved' ? 'Reopen image' : 'Mark image done'}
              </Button>
            </li>
          ))}
          {attachments.length > SHOWN_MAX && (
            <li key="more" className="text-muted-foreground">
              {`+${attachments.length - SHOWN_MAX} older`}
            </li>
          )}
        </ul>
      </Reveal>
    </div>
  );
};

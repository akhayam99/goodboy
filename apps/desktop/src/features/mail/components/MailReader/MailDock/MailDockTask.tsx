import type { MailMessage, WorkspaceId } from '@goodboy/types';
import { useState } from 'react';
import { TaskSheet } from '../../../../tracker-create/TaskSheet';
import { mailsWithOpened } from '../../../view/mailsWithOpened';
import { mailTaskSourceOf } from '../../../work/mailTaskSourceOf';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly mails: ReadonlyArray<MailMessage>;
  readonly message: MailMessage;
  readonly link: string;
  readonly onClose: () => void;
};

export const MailDockTask = ({ workspaceId, mails, message, link, onClose }: Props) => {
  const [source] = useState(() =>
    mailTaskSourceOf({
      workspaceId,
      mails: mailsWithOpened({ mails, opened: message }),
      subject: message.subject,
      permalink: link,
    }),
  );
  return <TaskSheet source={source} onClose={onClose} />;
};

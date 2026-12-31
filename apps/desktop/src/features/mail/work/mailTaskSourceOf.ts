import type { MailMessage, WorkspaceId } from '@goodboy/types';
import type { TaskSource } from '../../tracker-create/trackerCreateTypes';
import { mailThreadQuoteOf } from './mailThreadQuoteOf';
import { mailThreadReadableOf } from './mailThreadReadableOf';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly mails: ReadonlyArray<MailMessage>;
  readonly subject: string;
  readonly permalink: string;
};

export const mailTaskSourceOf = ({
  workspaceId,
  mails,
  subject,
  permalink,
}: Params): TaskSource => ({
  kind: 'mail',
  workspaceId,
  isPublic: false,
  permalink,
  title: subject,
  quote: mailThreadQuoteOf({ mails: mailThreadReadableOf({ mails }) }),
  quoteName: 'this mail',
  linkName: 'this mail',
});

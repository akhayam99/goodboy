import type { MailMark, MailMessage } from '@goodboy/types';

type Params = {
  readonly hash: string;
  readonly mails: ReadonlyArray<MailMessage>;
  readonly lastMailAt: number;
  readonly marks: ReadonlyArray<MailMark>;
};

export const isMailRowUnread = ({ hash, mails, lastMailAt, marks }: Params): boolean =>
  mails.some((mail) => mail.box === 'inbox') &&
  !marks.some(
    (mark) => mark.kind === 'seen' && mark.rowHash === hash && mark.lastMailAt >= lastMailAt,
  );

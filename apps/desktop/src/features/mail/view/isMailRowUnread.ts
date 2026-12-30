import type { MailMark, MailMessage } from '@goodboy/types';

type Params = {
  readonly hashes: ReadonlyArray<string>;
  readonly mails: ReadonlyArray<MailMessage>;
  readonly markAt: number;
  readonly marks: ReadonlyArray<MailMark>;
};

export const isMailRowUnread = ({ hashes, mails, markAt, marks }: Params): boolean =>
  mails.some((mail) => mail.box === 'inbox') &&
  !marks.some(
    (mark) => mark.kind === 'seen' && hashes.includes(mark.rowHash) && mark.lastMailAt >= markAt,
  );

import type { MailMark } from '@goodboy/types';
import type { MailViewRow } from './mailViewTypes';

type Params = {
  readonly row: MailViewRow;
  readonly marks: ReadonlyArray<MailMark>;
  readonly now: number;
};

export const mailRowStateOf = ({ row, marks, now }: Params): 'open' | 'done' | 'later' => {
  const theirs = marks.filter((mark) => mark.rowHash === row.hash);
  if (theirs.some((mark) => mark.kind === 'done' && mark.lastMailAt >= row.lastMailAt)) {
    return 'done';
  }
  const isWaiting = theirs.some(
    (mark) =>
      mark.kind === 'later' &&
      mark.until !== null &&
      mark.until > now &&
      mark.lastMailAt >= row.lastMailAt,
  );
  return isWaiting ? 'later' : 'open';
};

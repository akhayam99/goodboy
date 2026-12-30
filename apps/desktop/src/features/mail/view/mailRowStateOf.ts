import type { MailMark } from '@goodboy/types';
import { mailMarkAtOf } from './mailMarkAtOf';
import type { MailViewRow } from './mailViewTypes';

type Params = {
  readonly row: MailViewRow;
  readonly marks: ReadonlyArray<MailMark>;
  readonly now: number;
};

export const mailRowStateOf = ({ row, marks, now }: Params): 'open' | 'done' | 'later' => {
  const markAt = mailMarkAtOf({ row });
  const theirs = marks.filter(
    ({ rowHash }) => rowHash === row.hash || row.oldHashes.includes(rowHash),
  );
  if (theirs.some((mark) => mark.kind === 'done' && mark.lastMailAt >= markAt)) {
    return 'done';
  }
  const isWaiting = theirs.some(
    (mark) =>
      mark.kind === 'later' && mark.until !== null && mark.until > now && mark.lastMailAt >= markAt,
  );
  return isWaiting ? 'later' : 'open';
};

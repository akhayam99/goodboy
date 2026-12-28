import type { MailMark, MailMessage } from '@goodboy/types';
import { mailTimeKeyOf } from './mailTimeKeyOf';
import type { MailMove } from './state';

type MarkedRow = Readonly<{ hash: string; mails: ReadonlyArray<MailMessage> }>;

type Params = {
  readonly moves: ReadonlyArray<MailMove>;
  readonly marks: ReadonlyArray<MailMark>;
  readonly rows: ReadonlyArray<MarkedRow>;
};

type CoveredParams = {
  readonly move: MailMove;
  readonly mark: MailMark;
  readonly row: MarkedRow;
};

const NEAR_MS = 2 * 60 * 1000;

const coveredOf = ({ move, mark, row }: CoveredParams): ReadonlyArray<MailMessage> => {
  const mails = row.mails.filter(({ accountId }) => accountId === move.accountId);
  const timed = mails.flatMap((message) => {
    const key = mailTimeKeyOf({ message });
    const time = key === null ? undefined : move.times.get(key);
    return time === undefined ? [] : [{ message, time }];
  });
  if (timed.length > 0) {
    return timed.filter(({ time }) => time <= mark.lastMailAt).map(({ message }) => message);
  }
  const wasNamed = [...move.times.values()].includes(mark.lastMailAt);
  if (wasNamed) {
    return [];
  }
  const near = mails.filter(({ at }) => Math.abs(at - mark.lastMailAt) <= NEAR_MS);
  return near.length === 1 ? near : [];
};

export const movedMailMarksOf = ({ moves, marks, rows }: Params): ReadonlyArray<MailMark> => {
  if (moves.length === 0) {
    return [];
  }
  const byHash = new Map(rows.map((row) => [row.hash, row]));
  return moves.flatMap((move) =>
    move.marks.flatMap((mark) => {
      const row = byHash.get(mark.rowHash);
      const held = marks.find(
        ({ rowHash, kind, createdAt }) =>
          rowHash === mark.rowHash && kind === mark.kind && createdAt === mark.createdAt,
      );
      if (row === undefined || held === undefined) {
        return [];
      }
      const lastMailAt = Math.max(
        held.lastMailAt,
        ...coveredOf({ move, mark, row }).map(({ at }) => at),
      );
      return lastMailAt === held.lastMailAt ? [] : [{ ...held, lastMailAt }];
    }),
  );
};

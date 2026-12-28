import { describe, expect, it } from 'vitest';
import type { MailMark, MailMessage } from '@goodboy/types';
import { MAIL_NOW, mailMessageOf } from '../../../features/mail/view/testing/mailMessageOf';
import { movedMailMarksOf } from './movedMailMarksOf';

const DONE: MailMark = {
  rowHash: 'a1b2',
  kind: 'done',
  lastMailAt: MAIL_NOW,
  until: null,
  createdAt: MAIL_NOW + 60_000,
};

type AtParams = { readonly uid: number; readonly seconds: number };

const mailAt = ({ uid, seconds }: AtParams): MailMessage => ({
  ...mailMessageOf({ uid }),
  at: MAIL_NOW + seconds * 1000,
});

type MovedParams = {
  readonly mails: ReadonlyArray<MailMessage>;
  readonly times?: ReadonlyArray<readonly [string, number]>;
  readonly marks?: ReadonlyArray<MailMark>;
};

const moved = ({ mails, times = [], marks = [DONE] }: MovedParams) =>
  movedMailMarksOf({
    moves: [{ accountId: mailMessageOf().accountId, marks: [DONE], times: new Map(times) }],
    marks,
    rows: [{ hash: DONE.rowHash, mails }],
  });

describe('the marks of a mailbox that moved', () => {
  it('follow the marked mail to its new time, however far', () => {
    expect(
      moved({ mails: [mailAt({ uid: 1, seconds: 900 })], times: [['inbox mail-1', MAIL_NOW]] }),
    ).toEqual([{ ...DONE, lastMailAt: MAIL_NOW + 900_000 }]);
  });

  it('leave out a mail that came after the mark', () => {
    const mails = [mailAt({ uid: 1, seconds: 1 }), mailAt({ uid: 2, seconds: 5 })];

    expect(
      moved({
        mails,
        times: [
          ['inbox mail-1', MAIL_NOW],
          ['inbox mail-2', MAIL_NOW + 4_000],
        ],
      }),
    ).toEqual([{ ...DONE, lastMailAt: MAIL_NOW + 1_000 }]);
    expect(moved({ mails, times: [['inbox mail-1', MAIL_NOW]] })).toEqual([
      { ...DONE, lastMailAt: MAIL_NOW + 1_000 },
    ]);
  });

  it('find the marked mail by its time when Mail had given nothing', () => {
    expect(moved({ mails: [mailAt({ uid: 1, seconds: 2 })] })).toEqual([
      { ...DONE, lastMailAt: MAIL_NOW + 2_000 },
    ]);
    expect(moved({ mails: [mailAt({ uid: 1, seconds: 3_600 })] })).toEqual([]);
    expect(
      moved({ mails: [mailAt({ uid: 1, seconds: 1 }), mailAt({ uid: 2, seconds: 5 })] }),
    ).toEqual([]);
  });

  it('leave out a near reply while the marked mail is not read yet', () => {
    expect(
      moved({ mails: [mailAt({ uid: 2, seconds: 30 })], times: [['inbox mail-1', MAIL_NOW]] }),
    ).toEqual([]);
  });

  it('stay away once undone, and once they moved', () => {
    const mails = [mailAt({ uid: 1, seconds: 1 })];
    const times = [['inbox mail-1', MAIL_NOW]] as const;

    expect(moved({ mails, times, marks: [] })).toEqual([]);
    expect(moved({ mails, times, marks: [{ ...DONE, lastMailAt: MAIL_NOW + 1_000 }] })).toEqual([]);
  });

  it('never trust an id the mail did not bring', () => {
    const mail = { ...mailAt({ uid: 1, seconds: 3_600 }), id: 'uid:inbox:1' };

    expect(moved({ mails: [mail], times: [['inbox uid:inbox:1', MAIL_NOW]] })).toEqual([]);
  });
});

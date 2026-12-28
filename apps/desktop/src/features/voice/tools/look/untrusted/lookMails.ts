import type { HandleTable } from '@goodboy/core/voice';
import type { WorkspaceId } from '@goodboy/types';
import { formatAge } from '../../../../../shared/utils/time/formatAge';
import { countNoun } from '../../../../../shared/utils/countNoun';
import type { AppStore } from '../../../../../store/store';
import type { ResolvedValue } from '../../../../commands/resolvedArgs';
import type { MailLookPlace, MailLookRow } from '../../../../mail/look/mailLookTypes';
import { noMailReasonOf } from '../../../../mail/look/noMailReasonOf';
import { mailOpenedOf } from '../../../../mail/view/mailOpenedOf';
import { readableMailsOf } from '../../../../mail/view/readableMailsOf';
import { mailFactLineOf } from '../../../../mail/work/mailFactLineOf';
import { MAIL_ARG_KIND } from './mailArgKind';
import { notAvailableOf } from './notAvailableOf';
import type { UntrustedRead } from './untrustedRead';

type Params = {
  readonly state: AppStore;
  readonly workspaceId: WorkspaceId | null;
  readonly handles: HandleTable<ResolvedValue>;
  readonly query: string;
  readonly now: number;
};

type MailLine = {
  readonly mail: string;
  readonly from: string;
  readonly subject: string;
  readonly age: string;
  readonly place: string;
  readonly isNew: boolean;
  readonly isOpenNow: boolean;
};

export type MailsRead = UntrustedRead & {
  readonly mails?: ReadonlyArray<MailLine>;
  readonly total?: number;
  readonly notRead?: string;
  readonly warnings?: ReadonlyArray<string>;
  readonly isStillReading?: boolean;
};

type RowParams = { readonly found: MailLookRow };

type WordsParams = RowParams & { readonly words: ReadonlyArray<string> };

const SOURCE = 'mail';
const MAX_ROWS = 10;
const MAX_WARNINGS = 3;
const MAX_NAME = 60;
const MAX_SUBJECT = 90;
const PLACES: Readonly<Record<MailLookPlace, string>> = {
  you: 'For you',
  know: 'Good to know',
  away: 'Set aside',
  warning: 'Warnings',
  done: 'Done',
  later: 'Later',
};

const isFound = ({ found, words }: WordsParams): boolean => {
  const text = found.row.mails
    .map((mail) => `${mail.from.name} ${mail.from.address} ${mail.subject} ${mail.text}`)
    .join(' ')
    .toLowerCase();
  return words.every((word) => text.includes(word));
};

export const lookMails = ({ state, workspaceId, handles, query, now }: Params): MailsRead => {
  const reason = noMailReasonOf({ state, workspaceId });
  const look = workspaceId === null ? undefined : state.mailLooks[workspaceId];
  if (reason !== null || workspaceId === null || look === undefined) {
    return notAvailableOf({
      source: SOURCE,
      reason: reason ?? "The mail isn't read yet. Ask again in a minute.",
    });
  }
  const isReadable = ({ found }: RowParams): boolean =>
    readableMailsOf({ mails: found.row.mails, sealed: state.mailSealed }).length > 0;
  const words = query
    .toLowerCase()
    .split(/[^\p{L}\p{N}@.]+/u)
    .filter((word) => word !== '');
  const wanted = look.rows.filter((found) =>
    words.length === 0 ? found.place === 'you' : isFound({ found, words }),
  );
  const honest = wanted.filter(({ imitation }) => imitation === null);
  const readable = honest.filter((found) => isReadable({ found }));
  const closed = honest.length - readable.length;
  const warnings = (words.length === 0 ? look.rows : wanted).flatMap(({ imitation }) =>
    imitation === null ? [] : [`A mail that pretends to be ${imitation.of}. It was not read.`],
  );
  const shown = [...readable]
    .sort((a, b) => b.row.lastMailAt - a.row.lastMailAt)
    .slice(0, MAX_ROWS);
  const mails = shown.map(({ row, place }): MailLine => {
    const opened = mailOpenedOf({ row });
    const name = mailFactLineOf({ text: row.sender.name, max: MAX_NAME });
    return {
      mail: handles.handleOf({ kind: MAIL_ARG_KIND, value: row.hash }),
      from: name === '' ? row.sender.address.slice(0, MAX_NAME) : name,
      subject: mailFactLineOf({ text: opened?.subject ?? '', max: MAX_SUBJECT }),
      age: formatAge({ from: row.lastMailAt, now }),
      place: PLACES[place],
      isNew: row.isUnread,
      isOpenNow: state.mailOnScreen[workspaceId] === row.hash,
    };
  });
  return {
    text: mails.length === 0 ? 'No mail matches.' : '',
    source: SOURCE,
    isTruncated: readable.length > shown.length,
    concluded: countNoun({ count: readable.length, one: 'mail' }),
    mails,
    total: readable.length,
    ...(closed > 0 && {
      notRead: `${countNoun({ count: closed, one: 'more mail' })} may hold a code, so no agent reads it.`,
    }),
    ...(warnings.length > 0 && { warnings: warnings.slice(0, MAX_WARNINGS) }),
    ...(state.mailInboxes[workspaceId]?.list?.isPartial === true && { isStillReading: true }),
  };
};

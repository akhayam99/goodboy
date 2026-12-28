import type { MailContext, MailItem, MailKind } from './mailRuleTypes';
import { mailSubjectOf } from './mailSubjectOf';
import { mailTurnOf } from './mailTurnOf';

type Params = {
  readonly kinds: ReadonlyMap<MailItem, MailKind>;
  readonly context: MailContext;
};

type ShapeParams = { readonly mail: MailItem };

const NUMBERS = /\d{1,20}/g;

const subjectShapeOf = ({ mail }: ShapeParams): string =>
  `${mail.from.address} ${mailSubjectOf({ subject: mail.subject }).base.replace(NUMBERS, '#')}`;

export const steadyKindsOf = ({ kinds, context }: Params): ReadonlyMap<MailItem, MailKind> => {
  const news = new Set(
    [...kinds].filter(([, kind]) => kind === 'news').map(([mail]) => subjectShapeOf({ mail })),
  );
  return new Map(
    [...kinds].map(([mail, kind]) => {
      const isSame =
        kind === 'notice' &&
        news.has(subjectShapeOf({ mail })) &&
        mailTurnOf({ mails: [mail], kind, context }) === 'done';
      return [mail, isSame ? 'news' : kind];
    }),
  );
};

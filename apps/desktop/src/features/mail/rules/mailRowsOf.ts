import { mailGroupOf } from './mailGroupOf';
import { mailItemsOf } from './mailItemsOf';
import { mailKindOf } from './mailKindOf';
import type { MailContext, MailGroupReason, MailItem, MailKind, MailRow } from './mailRuleTypes';
import { mailSubjectOf } from './mailSubjectOf';
import { mailTurnOf } from './mailTurnOf';
import { mailWorkOf } from './mailWorkOf';

type Bucket = {
  readonly key: string;
  readonly kind: MailKind;
  readonly reason: MailGroupReason;
  readonly mails: ReadonlyArray<MailItem>;
};

type PartnerParams = { readonly mail: MailItem; readonly context: MailContext };

type JoinParams = PartnerParams & { readonly buckets: ReadonlyMap<string, Bucket> };

type RowParams = { readonly bucket: Bucket; readonly context: MailContext };

type Params = { readonly mails: ReadonlyArray<MailItem>; readonly context: MailContext };

const REJOIN_MS = 14 * 24 * 60 * 60 * 1000;

const partnersOf = ({ mail, context }: PartnerParams): ReadonlyArray<string> =>
  [mail.from.address, ...mail.to].filter((address) => !context.myAddresses.includes(address));

const talkKeyOf = ({ mail, context, buckets }: JoinParams): string | null => {
  const talks = [...buckets.values()].filter((bucket) => bucket.kind === 'person');
  if (mail.refs.length > 0) {
    const thread = talks.find((bucket) => bucket.mails.some(({ id }) => mail.refs.includes(id)));
    return thread?.key ?? null;
  }
  const { base, isReply } = mailSubjectOf({ subject: mail.subject });
  if (!isReply) {
    return null;
  }
  const partners = partnersOf({ mail, context });
  const talk = talks.find((bucket) => {
    const last = bucket.mails.at(-1);
    return (
      last !== undefined &&
      mail.at - last.at <= REJOIN_MS &&
      mailSubjectOf({ subject: last.subject }).base === base &&
      partnersOf({ mail: last, context }).some((address) => partners.includes(address))
    );
  });
  return talk?.key ?? null;
};

const mailRowOf = ({ bucket, context }: RowParams): MailRow => {
  const { key, kind, mails, reason } = bucket;
  const turn = mailTurnOf({ mails, kind, context });
  const linked = kind === 'person' ? mailItemsOf({ mails, context }) : [];
  const items = kind === 'code' ? [key.slice('code:'.length)] : linked;
  const session = context.openWork.find((ref) => ref.items.some((item) => items.includes(item)));
  const isNew = mails.every(
    ({ from }) =>
      !context.myAddresses.includes(from.address) && !context.knownPeople.includes(from.address),
  );
  return {
    key,
    kind,
    mails,
    reason: mails.length === 1 ? 'alone' : reason,
    turn,
    work: mailWorkOf({ mails, kind, turn, items, context, hasSession: session !== undefined }),
    sessionId: session?.sessionId ?? null,
    isFirstContact: kind === 'person' && isNew,
  };
};

export const mailRowsOf = ({ mails, context }: Params): ReadonlyArray<MailRow> => {
  const unique = [
    ...new Map(mails.map((mail) => [`${mail.id} ${mail.from.address}`, mail])).values(),
  ];
  const buckets = new Map<string, Bucket>();
  for (const mail of unique.sort((left, right) => left.at - right.at)) {
    const kind = mailKindOf({ mail });
    const group = mailGroupOf({ mail, kind });
    const thread = kind === 'person' ? talkKeyOf({ mail, context, buckets }) : null;
    const key = thread ?? group.key;
    const bucket = buckets.get(key) ?? { key, kind, reason: group.reason, mails: [] };
    buckets.set(key, { ...bucket, mails: [...bucket.mails, mail] });
  }
  return [...buckets.values()].map((bucket) => mailRowOf({ bucket, context }));
};

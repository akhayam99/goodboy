import type { MailDomainAge, MailMessage } from '@goodboy/types';
import { formatIntl } from '../../../shared/utils/time/formatIntl';
import { countNoun } from '../../../shared/utils/countNoun';
import { formatAge } from '../../../shared/utils/time/formatAge';
import { isDomainWithin } from './isDomainWithin';
import { MAIL_BRANDS } from './MAIL_BRANDS';
import type { MailImitationReason } from './mailViewTypes';
import type { MailSenderFacts } from './senderFactsOf';

export type SenderCheckTone = 'ok' | 'bad' | 'unknown';

export type SenderCheckRow = {
  readonly label: string;
  readonly answer: string;
  readonly tone: SenderCheckTone;
};

export type SenderCheckReport = {
  readonly tone: SenderCheckTone;
  readonly title: string;
  readonly rows: ReadonlyArray<SenderCheckRow>;
};

type Params = {
  readonly message: MailMessage;
  readonly facts: MailSenderFacts;
  readonly logo: string | null;
  readonly age: MailDomainAge | null;
  readonly isWrittenTo: boolean;
  readonly now: number;
};

type AgeParams = {
  readonly age: MailDomainAge | null;
  readonly now: number;
};

type BrandParams = Pick<Params, 'message' | 'facts'>;

type FactsParams = Pick<Params, 'facts'>;

type ImitationParams = {
  readonly reason: MailImitationReason;
  readonly of: string;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const YOUNG_DAYS = 90;

const brandOf = ({ facts }: FactsParams): string => {
  const brand = MAIL_BRANDS.find((entry) =>
    entry.domains.some((parent) => isDomainWithin({ domain: facts.domain, parent })),
  );
  return brand?.label ?? facts.domain;
};

const nameAnswerOf = ({ reason, of }: ImitationParams): string => {
  if (reason === 'letters') {
    return `Written to look like ${of}`;
  }
  return reason === 'unsigned' ? `Uses the address of ${of}` : `Says ${of} from another domain`;
};

const signatureRowOf = ({ message, facts }: BrandParams): SenderCheckRow => {
  const label = 'Signature';
  const { signedBy, imitation } = facts;
  if (imitation?.reason === 'unsigned') {
    const answer =
      signedBy === null ? 'Not signed by their host' : `Signed by ${signedBy}, not by their host`;
    return { label, answer, tone: 'bad' };
  }
  if (imitation !== null) {
    const answer =
      signedBy === null
        ? `Not signed by ${imitation.of}`
        : `Signed by ${signedBy}, not by ${imitation.of}`;
    return { label, answer, tone: 'bad' };
  }
  if (message.isVerified) {
    return { label, answer: `Signed by ${signedBy ?? facts.domain}`, tone: 'ok' };
  }
  if (message.isReported) {
    return { label, answer: "The signature doesn't match the sender", tone: 'bad' };
  }
  return { label, answer: 'Your mail host says nothing about it', tone: 'unknown' };
};

const logoRowOf = ({ message, facts, logo }: Params): SenderCheckRow => {
  const label = 'Logo';
  if (!message.isVerified) {
    return { label, answer: 'Not asked without a valid signature', tone: 'unknown' };
  }
  return logo === null
    ? { label, answer: 'No certified logo', tone: 'unknown' }
    : { label, answer: `Certified for ${brandOf({ facts })}`, tone: 'ok' };
};

const domainRowOf = ({ age, now }: AgeParams): SenderCheckRow => {
  const label = 'Domain';
  if (age === null) {
    return { label, answer: "Couldn't ask the registry", tone: 'unknown' };
  }
  if (age.registeredAt === null) {
    return { label, answer: 'The registry gives no date', tone: 'unknown' };
  }
  const days = Math.max(0, Math.floor((now - age.registeredAt) / DAY_MS));
  if (days < YOUNG_DAYS) {
    const answer = `Registered ${formatAge({ from: age.registeredAt, now })}`;
    return { label, answer, tone: 'bad' };
  }
  const since = formatIntl({ at: age.registeredAt, options: { month: 'long', year: 'numeric' } });
  return { label, answer: `Registered in ${since}`, tone: 'ok' };
};

const historyRowOf = ({ facts, isWrittenTo }: Params): SenderCheckRow => {
  const label = 'You and them';
  const count = countNoun({ count: facts.mailCount, one: 'mail' });
  if (isWrittenTo) {
    return { label, answer: `You wrote to them, ${count} in 30 days`, tone: 'ok' };
  }
  if (facts.mailCount > 1) {
    return { label, answer: `${count} from them in 30 days`, tone: 'ok' };
  }
  const answer = 'First mail from this address in 30 days';
  return { label, answer, tone: facts.imitation === null ? 'unknown' : 'bad' };
};

const linksRowOf = ({ message, facts }: Params): SenderCheckRow => {
  const label = 'Links';
  if (message.linkHosts.length === 0) {
    return { label, answer: 'None', tone: 'ok' };
  }
  const [first] = facts.foreignLinkHosts;
  if (first === undefined) {
    return { label, answer: `All go to ${facts.domain}`, tone: 'ok' };
  }
  const count = facts.foreignLinkHosts.length;
  const answer =
    count === 1 ? `Go to another site, ${first}` : `Go to ${count} other sites, like ${first}`;
  return { label, answer, tone: facts.imitation === null ? 'unknown' : 'bad' };
};

export const senderCheckOf = ({
  message,
  facts,
  age,
  now,
  logo,
  isWrittenTo,
}: Params): SenderCheckReport => {
  const params: Params = { message, facts, age, now, logo, isWrittenTo };
  const { imitation } = facts;
  const second: SenderCheckRow =
    imitation === null
      ? logoRowOf(params)
      : { label: 'Name', answer: nameAnswerOf(imitation), tone: 'bad' };
  const address: ReadonlyArray<SenderCheckRow> =
    facts.namesake === null || imitation !== null
      ? []
      : [{ label: 'Address', answer: 'Not the address you write to', tone: 'bad' }];
  const rows = [
    signatureRowOf({ message, facts }),
    ...address,
    second,
    domainRowOf({ age, now }),
    historyRowOf(params),
    linksRowOf(params),
  ];
  if (imitation !== null) {
    const title =
      imitation.reason === 'unsigned'
        ? `Can't confirm this is ${imitation.of}`
        : `This isn't ${imitation.of}`;
    return { tone: 'bad', title, rows };
  }
  if (rows.some((row) => row.tone === 'bad')) {
    return { tone: 'bad', title: 'Something looks off', rows };
  }
  if (!message.isVerified) {
    return { tone: 'unknown', title: "Can't tell who sent this", rows };
  }
  const isCertified = logo !== null;
  return {
    tone: 'ok',
    title: isCertified ? `This is ${brandOf({ facts })}` : 'Nothing looks wrong',
    rows,
  };
};

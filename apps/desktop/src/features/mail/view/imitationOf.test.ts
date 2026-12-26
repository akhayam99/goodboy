// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { imitatedMailsOf } from './imitatedMailsOf';
import { imitationOf } from './imitationOf';
import { MAIL_BRANDS } from './MAIL_BRANDS';
import { senderCheckOf } from './senderCheckOf';
import { senderFactsOf } from './senderFactsOf';
import { MAIL_NOW, mailMessageOf } from './testing/mailMessageOf';

type CaseParams = {
  readonly from: string;
  readonly name?: string;
  readonly isVerified?: boolean;
  readonly isReported?: boolean;
};

const PEOPLE = [{ name: 'Nora Vale', address: 'nora@northwind.example' }];

const judge = ({ from, name = '', isVerified = true, isReported = true }: CaseParams) =>
  imitationOf({
    message: mailMessageOf({ from, name, isVerified, isReported }),
    knownPeople: PEOPLE,
    knownBrands: MAIL_BRANDS,
  });

describe('imitationOf', () => {
  it.each([
    ['digit for a letter', 'alert@paypa1-help.example', '', 'PayPal', 'letters'],
    ['extra words', 'a@paypal-help.example', '', 'PayPal', 'domain'],
    ['brand glued to a bait word', 'a@paypalsecurity.example', '', 'PayPal', 'domain'],
    ['split brand', 'a@pay-pal.example', '', 'PayPal', 'domain'],
    ['cyrillic letter', 'a@p\u0430ypal.example', '', 'PayPal', 'letters'],
    ['punycode domain', 'a@xn--pypal-4ve.example', '', 'PayPal', 'letters'],
    ['brand subdomain', 'a@paypal.com.verify.example', '', 'PayPal', 'domain'],
    ['name with a foreign domain', 'a@gmail.com', 'PayPal Security', 'PayPal', 'name'],
    ['italian bank name', 'a@gmail.com', 'Assistenza Poste Italiane', 'Poste Italiane', 'name'],
    ['short brand with bait', 'a@ups-support.example', '', 'UPS', 'domain'],
  ])('catches a %s', (_case, from, name, of, reason) => {
    expect(judge({ from, name })).toEqual({ of, reason });
  });

  it('flags a brand address that is not verified', () => {
    expect(judge({ from: 'service@paypal.com', isVerified: false })).toEqual({
      of: 'PayPal',
      reason: 'unsigned',
    });
  });

  it.each([
    ['a verified brand mail', 'service@paypal.com', 'PayPal'],
    ['a verified brand subdomain', 'a@email.apple.com', 'Apple'],
    ['a name that contains a brand word', 'mr@amazonas.example', 'Mr Amazonas'],
    ['a domain that contains a brand word', 'hello@applepie.example', 'Apple Pie'],
    ['a surname that is a brand', 'fiona@gmail.com', 'Fiona Apple'],
    ['a brand word inside another domain', 'a@pop-ups.example', ''],
    ['a person on their own address', 'nora@northwind.example', 'Nora Vale'],
  ])('leaves %s alone', (_case, from, name) => {
    expect(judge({ from, name })).toBeNull();
  });

  it('catches a lookalike of a domain the person writes with', () => {
    expect(judge({ from: 'nora@n0rthwind.example' })).toEqual({
      of: 'northwind.example',
      reason: 'letters',
    });
  });

  it('catches the name of a known person on an unverified new address', () => {
    expect(judge({ from: 'n.vale@gmail.com', name: 'Nora Vale', isVerified: false })).toEqual({
      of: 'Nora Vale',
      reason: 'name',
    });
    expect(judge({ from: 'n.vale@gmail.com', name: 'Nora Vale' })).toBeNull();
  });

  it('refuses a written address whose signature the host refused', () => {
    expect(judge({ from: 'nora@northwind.example', isVerified: false })).toEqual({
      of: 'Nora Vale',
      reason: 'unsigned',
    });
    expect(
      judge({ from: 'nora@northwind.example', isVerified: false, isReported: false }),
    ).toBeNull();
  });

  it('learns who the person writes with from what they sent', () => {
    const messages = [
      mailMessageOf({ uid: 1, box: 'sent', to: ['sam@acme.example'] }),
      mailMessageOf({ uid: 2, from: 'sam@acme.example', name: 'Sam Keller' }),
      mailMessageOf({ uid: 3, from: 'sam@acrne.example', name: 'Sam Keller' }),
    ];

    expect([...imitatedMailsOf({ messages }).values()]).toEqual([
      { of: 'acme.example', reason: 'letters' },
    ]);
  });
});

describe('senderFactsOf', () => {
  it('reads the signature, the history and the foreign links of a sender', () => {
    const message = mailMessageOf({
      uid: 2,
      from: 'service@paypal.com',
      signedBy: 'paypal.com',
      linkHosts: ['www.paypal.com', 'login-secure.example', 'Login-Secure.example'],
    });
    const older = mailMessageOf({ uid: 1, from: 'Service@PayPal.com', hoursAgo: 500 });

    expect(senderFactsOf({ message, messages: [older, message] })).toEqual({
      domain: 'paypal.com',
      signedBy: 'paypal.com',
      firstSeenAt: MAIL_NOW - 500 * 3_600_000,
      mailCount: 2,
      foreignLinkHosts: ['login-secure.example'],
      imitation: null,
      namesake: null,
    });
  });

  it('accuses nobody when the mail host reported nothing', () => {
    const silent = { isVerified: false, isReported: false };
    expect(judge({ from: 'service@paypal.com', ...silent })).toBeNull();
    expect(judge({ from: 'n.vale@gmail.com', name: 'Nora Vale', ...silent })).toBeNull();
  });
});

type CheckParams = CaseParams & { readonly logo?: string | null };

const verdictOf = ({
  from,
  name = '',
  isVerified = true,
  isReported = true,
  logo = null,
}: CheckParams) => {
  const message = mailMessageOf({ uid: 2, from, name, isVerified, isReported });
  const messages = [
    mailMessageOf({ uid: 1, box: 'sent', to: ['nora@northwind.example'] }),
    mailMessageOf({ uid: 3, from: 'nora@northwind.example', name: 'Nora Vale' }),
    message,
  ];
  const facts = senderFactsOf({ message, messages });
  const report = senderCheckOf({
    message,
    facts,
    logo,
    age: null,
    isWrittenTo: false,
    now: MAIL_NOW,
  });
  return { facts, report };
};

describe('senderCheckOf', () => {
  it('says the same name from another address looks off', () => {
    const { facts, report } = verdictOf({ from: 'n.vale@gmail.com', name: 'Nora Vale' });

    expect(facts.namesake).toBe('Nora Vale');
    expect(report.title).toBe('Something looks off');
    expect(report.rows).toContainEqual({
      label: 'Address',
      answer: 'Not the address you write to',
      tone: 'bad',
    });
  });

  it('cannot tell when the host says nothing', () => {
    const { report } = verdictOf({
      from: 'a@unknown.example',
      isVerified: false,
      isReported: false,
    });

    expect(report).toMatchObject({ tone: 'unknown', title: "Can't tell who sent this" });
  });

  it('names a listed brand by its label and another company by its domain', () => {
    const svg = 'data:image/svg+xml;base64,AA==';
    const listed = verdictOf({ from: 'service@paypal.com', name: 'Robin', logo: svg });
    const other = verdictOf({ from: 'a@acme.example', name: 'PayPal Inc Team', logo: svg });

    expect(listed.report.title).toBe('This is PayPal');
    expect(other.report.title).not.toContain('This is PayPal');
  });

  it('cannot confirm a written address whose signature failed', () => {
    const { report } = verdictOf({ from: 'nora@northwind.example', isVerified: false });

    expect(report).toMatchObject({ tone: 'bad', title: "Can't confirm this is Nora Vale" });
  });
});

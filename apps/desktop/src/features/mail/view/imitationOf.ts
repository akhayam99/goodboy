import type { MailMessage } from '@goodboy/types';
import { isDomainWithin } from './isDomainWithin';
import { isImitatingLabel } from './isImitatingLabel';
import { mailDomainOf } from './mailDomainOf';
import { mailNameWordsOf } from './mailNameWordsOf';
import { mailSkeletonOf } from './mailSkeletonOf';
import type { MailBrand, MailImitation, MailSender } from './mailViewTypes';
import { punycodeLabelOf } from './punycodeLabelOf';
import { registrableDomainOf } from './registrableDomainOf';

type Params = {
  readonly message: MailMessage;
  readonly knownPeople: ReadonlyArray<MailSender>;
  readonly knownBrands: ReadonlyArray<MailBrand>;
};

type SenderParams = {
  readonly message: MailMessage;
  readonly domain: string;
};

type BrandParams = SenderParams & { readonly knownBrands: ReadonlyArray<MailBrand> };

type PeopleParams = SenderParams & { readonly knownPeople: ReadonlyArray<MailSender> };

const MAX_LABELS = 8;
const MIN_KNOWN_LABEL = 4;

type DomainParams = { readonly domain: string };

const domainLabelsOf = ({ domain }: DomainParams): ReadonlyArray<string> =>
  domain
    .split('.')
    .slice(0, -1)
    .slice(-MAX_LABELS)
    .map((label) => punycodeLabelOf({ label }));

const brandImitationOf = ({ message, domain, knownBrands }: BrandParams): MailImitation | null => {
  const owner = knownBrands.find((brand) =>
    brand.domains.some((parent) => isDomainWithin({ domain, parent })),
  );
  if (owner !== undefined) {
    const isRefuted = message.isReported && !message.isVerified;
    return isRefuted ? { of: owner.label, reason: 'unsigned' } : null;
  }
  const labels = domainLabelsOf({ domain });
  const words = mailNameWordsOf({ name: message.from.name });
  for (const brand of knownBrands) {
    const names = brand.names;
    const label = labels.find((entry) => isImitatingLabel({ words: entry.split('-'), names }));
    const isNamed = isImitatingLabel({ words, names });
    if (label === undefined && !isNamed) {
      continue;
    }
    const shown = (label ?? message.from.name).toLowerCase().replaceAll(/[\s-]/g, '');
    const isSpelled = names.some((name) => shown.includes(name.replaceAll(' ', '')));
    if (!isSpelled) {
      return { of: brand.label, reason: 'letters' };
    }
    return { of: brand.label, reason: label === undefined ? 'name' : 'domain' };
  }
  return null;
};

const peopleImitationOf = ({
  message,
  domain,
  knownPeople,
}: PeopleParams): MailImitation | null => {
  const own = registrableDomainOf({ domain });
  const theirs = new Set(
    knownPeople.map((person) =>
      registrableDomainOf({ domain: mailDomainOf({ address: person.address }) }),
    ),
  );
  if (!theirs.has(own)) {
    const label = punycodeLabelOf({ label: own.split('.')[0] ?? '' });
    for (const known of theirs) {
      const wanted = known.split('.')[0] ?? '';
      if (wanted.length < MIN_KNOWN_LABEL) {
        continue;
      }
      if (
        label !== wanted &&
        mailSkeletonOf({ text: label }) === mailSkeletonOf({ text: wanted })
      ) {
        return { of: known, reason: 'letters' };
      }
      const words = label.split('-');
      if (words.length > 1 && isImitatingLabel({ words, names: [wanted] })) {
        return { of: known, reason: 'domain' };
      }
    }
  }
  if (message.isVerified || !message.isReported) {
    return null;
  }
  const words = mailNameWordsOf({ name: message.from.name });
  if (words.length < 2) {
    return null;
  }
  const shown = mailSkeletonOf({ text: words.join(' ') });
  const person = knownPeople.find(
    ({ name }) => mailSkeletonOf({ text: mailNameWordsOf({ name }).join(' ') }) === shown,
  );
  return person === undefined ? null : { of: person.name, reason: 'name' };
};

export const imitationOf = ({
  message,
  knownPeople,
  knownBrands,
}: Params): MailImitation | null => {
  const address = message.from.address.toLowerCase();
  const domain = mailDomainOf({ address });
  if (domain === '') {
    return null;
  }
  const brand = brandImitationOf({ message, domain, knownBrands });
  if (brand !== null) {
    return brand;
  }
  if (knownPeople.some((person) => person.address.toLowerCase() === address)) {
    return null;
  }
  return peopleImitationOf({ message, domain, knownPeople });
};

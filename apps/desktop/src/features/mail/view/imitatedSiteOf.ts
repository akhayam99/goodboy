import { isImitatingLabel } from './isImitatingLabel';
import { isListedDomain } from './isListedDomain';
import { MAIL_BRANDS } from './MAIL_BRANDS';
import { mailSkeletonOf } from './mailSkeletonOf';
import { punycodeLabelOf } from './punycodeLabelOf';
import { registrableDomainOf } from './registrableDomainOf';
import { sharedSuffixOf } from './sharedSuffixOf';

type Params = {
  readonly host: string;
  readonly senderSite: string;
};

const MAX_LABELS = 8;
const MIN_SENDER_LABEL = 4;

export const imitatedSiteOf = ({ host, senderSite }: Params): string | null => {
  const shared = sharedSuffixOf({ domain: host });
  if (shared === null && isListedDomain({ domain: host })) {
    return null;
  }
  const labels = host
    .split('.')
    .slice(0, shared === null ? -1 : -shared.split('.').length)
    .slice(-MAX_LABELS)
    .map((label) => punycodeLabelOf({ label }));
  const brand = MAIL_BRANDS.find(({ names }) =>
    labels.some((label) => isImitatingLabel({ words: label.split('-'), names })),
  );
  if (brand !== undefined) {
    return brand.label;
  }
  const site = registrableDomainOf({ domain: host });
  const own = punycodeLabelOf({ label: site.split('.')[0] ?? '' });
  const wanted = senderSite.split('.')[0] ?? '';
  const isLookalike =
    wanted.length >= MIN_SENDER_LABEL &&
    own !== wanted &&
    mailSkeletonOf({ text: own }) === mailSkeletonOf({ text: wanted });
  return isLookalike ? senderSite : null;
};

import { innerSiteOf } from './innerSiteOf';
import { isDomainWithin } from './isDomainWithin';
import { MAIL_FORWARDERS } from './MAIL_FORWARDERS';
import { registrableDomainOf } from './registrableDomainOf';

type Params = {
  readonly url: URL;
  readonly host: string;
};

const COUNTING_LABELS: ReadonlySet<string> = new Set([
  'click',
  'clicks',
  'clk',
  'ct',
  'redirect',
  'track',
  'tracker',
  'tracking',
  'trk',
]);

type PathParams = { readonly url: URL };

const pathTextOf = ({ url }: PathParams): string => {
  try {
    return decodeURIComponent(url.pathname);
  } catch {
    return url.pathname;
  }
};

export const isForwardingLink = ({ url, host }: Params): boolean => {
  const site = registrableDomainOf({ domain: host });
  if ([...MAIL_FORWARDERS].some((parent) => isDomainWithin({ domain: host, parent }))) {
    return true;
  }
  const labels = host.slice(0, -site.length).split('.');
  if (labels.some((label) => COUNTING_LABELS.has(label))) {
    return true;
  }
  return [
    innerSiteOf({ text: pathTextOf({ url }), isAnywhere: true }),
    ...[...url.searchParams].flat().map((text) => innerSiteOf({ text, isAnywhere: false })),
  ].some((inner) => inner !== null && inner !== site);
};

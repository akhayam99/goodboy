import { isDomainWithin } from './isDomainWithin';
import { MAIL_FORWARDERS } from './MAIL_FORWARDERS';
import { registrableDomainOf } from './registrableDomainOf';
import { webAddressOf } from './webAddressOf';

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

export const isForwardingLink = ({ url, host }: Params): boolean => {
  const site = registrableDomainOf({ domain: host });
  if ([...MAIL_FORWARDERS].some((parent) => isDomainWithin({ domain: host, parent }))) {
    return true;
  }
  const labels = host.slice(0, -site.length).split('.');
  if (labels.some((label) => COUNTING_LABELS.has(label))) {
    return true;
  }
  return [...url.searchParams.values()].some((value) => {
    const inner = webAddressOf({ text: value });
    return inner !== null && registrableDomainOf({ domain: inner.hostname }) !== site;
  });
};

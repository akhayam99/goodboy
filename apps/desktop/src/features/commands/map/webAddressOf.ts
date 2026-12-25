import { isLoopbackHost } from '../../browser/isLoopbackHost';
import { sitesNamedIn } from '../site/sitesNamedIn';
import { siteTokensOf } from '../site/siteTokensOf';
import { spelledAddressOf } from '../site/spelledAddressOf';

type Params = {
  readonly spoken: string;
};

type HostParams = {
  readonly host: string;
};

const WEB_PROTOCOLS: ReadonlySet<string> = new Set(['http:', 'https:']);

const SCHEME = /^[a-z][a-z0-9+.-]*:(?=\/)/i;

const SITE_GLUE: ReadonlySet<string> = new Set([
  'the',
  'il',
  'lo',
  'la',
  'l',
  'di',
  'del',
  'of',
  'sito',
  'site',
  'website',
  'web',
  'pagina',
  'page',
  'home',
  'homepage',
]);

const namedSiteUrlOf = ({ spoken }: Params): string | null => {
  const [only, ...others] = sitesNamedIn({ text: spoken });
  if (only === undefined || others.length > 0) {
    return null;
  }
  const isOnlyTheName = siteTokensOf({ text: spoken }).every(
    (key, index) => (index >= only.from && index < only.to) || SITE_GLUE.has(key),
  );
  return isOnlyTheName ? only.site.url : null;
};

const isLocal = ({ host }: HostParams): boolean => isLoopbackHost({ host: host.toLowerCase() });

const withScheme = ({ spoken }: Params): string | null => {
  const scheme = SCHEME.exec(spoken)?.[0].toLowerCase() ?? null;
  if (scheme !== null) {
    return WEB_PROTOCOLS.has(scheme) ? spoken : null;
  }
  const host = spoken.split(/[/:]/)[0] ?? '';
  if (isLocal({ host })) {
    return `http://${spoken}`;
  }
  const labels = host.split('.');
  return labels.length > 1 && labels.every((label) => label !== '') ? `https://${spoken}` : null;
};

export const webAddressOf = ({ spoken }: Params): string | null => {
  const named = namedSiteUrlOf({ spoken });
  if (named !== null) {
    return named;
  }
  const address = withScheme({
    spoken: spelledAddressOf({ text: spoken }).replace(/\s+/gu, ''),
  });
  if (address === null) {
    return null;
  }
  try {
    const url = new URL(address);
    return WEB_PROTOCOLS.has(url.protocol) && url.hostname !== '' ? url.toString() : null;
  } catch {
    return null;
  }
};

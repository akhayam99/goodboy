type Params = {
  readonly value: string;
};

export type CustomBaseUrlCheck =
  | { readonly kind: 'ok'; readonly url: string; readonly host: string }
  | { readonly kind: 'invalid'; readonly reason: string };

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

type HostParams = {
  readonly host: string;
};

const isLocalHost = ({ host }: HostParams): boolean =>
  LOCAL_HOSTS.includes(host) || host.endsWith('.localhost');

export const checkCustomBaseUrl = ({ value }: Params): CustomBaseUrlCheck => {
  const trimmed = value.trim();
  if (trimmed === '') {
    return { kind: 'invalid', reason: 'Enter the base URL.' };
  }
  if (!URL.canParse(trimmed)) {
    return { kind: 'invalid', reason: 'That is not a web address.' };
  }
  const parsed = new URL(trimmed);
  if (parsed.username !== '' || parsed.password !== '') {
    return { kind: 'invalid', reason: 'Leave the key out of the address.' };
  }
  if (parsed.search !== '' || parsed.hash !== '') {
    return { kind: 'invalid', reason: 'Use the base address only, without a query.' };
  }
  const isSecure = parsed.protocol === 'https:';
  const isLocalHttp = parsed.protocol === 'http:' && isLocalHost({ host: parsed.hostname });
  if (!isSecure && !isLocalHttp) {
    return { kind: 'invalid', reason: 'Use https, or http on localhost only.' };
  }
  const path = parsed.pathname.replace(/\/+$/, '');
  return { kind: 'ok', url: `${parsed.origin}${path}`, host: parsed.host };
};

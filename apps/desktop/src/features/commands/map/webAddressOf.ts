type Params = {
  readonly spoken: string;
};

const LOCAL_HOSTS: ReadonlySet<string> = new Set(['localhost', '127.0.0.1', '0.0.0.0']);

const WEB_PROTOCOLS: ReadonlySet<string> = new Set(['http:', 'https:']);

const SCHEME = /^[a-z][a-z0-9+.-]*:(?=\/)/i;

const withScheme = ({ spoken }: Params): string | null => {
  const scheme = SCHEME.exec(spoken)?.[0].toLowerCase() ?? null;
  if (scheme !== null) {
    return WEB_PROTOCOLS.has(scheme) ? spoken : null;
  }
  const host = spoken.split(/[/:]/)[0]?.toLowerCase() ?? '';
  return LOCAL_HOSTS.has(host) ? `http://${spoken}` : `https://${spoken}`;
};

export const webAddressOf = ({ spoken }: Params): string | null => {
  const text = spoken.trim().replace(/\s+/g, '');
  if (text === '') {
    return null;
  }
  const address = withScheme({ spoken: text });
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

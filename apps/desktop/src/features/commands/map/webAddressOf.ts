type Params = {
  readonly spoken: string;
};

const LOCAL_HOSTS: ReadonlySet<string> = new Set(['localhost', '127.0.0.1', '0.0.0.0']);

const WEB_PROTOCOLS: ReadonlySet<string> = new Set(['http:', 'https:']);

const withScheme = ({ spoken }: Params): string => {
  const lower = spoken.toLowerCase();
  if ([...WEB_PROTOCOLS].some((protocol) => lower.startsWith(protocol))) {
    return spoken;
  }
  const host = spoken.split(/[/:]/)[0]?.toLowerCase() ?? '';
  return LOCAL_HOSTS.has(host) ? `http://${spoken}` : `https://${spoken}`;
};

export const webAddressOf = ({ spoken }: Params): string | null => {
  const text = spoken.trim().replace(/\s+/g, '');
  if (text === '') {
    return null;
  }
  try {
    const url = new URL(withScheme({ spoken: text }));
    return WEB_PROTOCOLS.has(url.protocol) && url.hostname !== '' ? url.toString() : null;
  } catch {
    return null;
  }
};

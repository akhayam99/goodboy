type Params = {
  readonly value: unknown;
};

const LOCAL_HOSTS: ReadonlySet<string> = new Set(['localhost', '127.0.0.1', '[::1]']);

export const browserAddressOf = ({ value }: Params): string | null | 'invalid' => {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  if (typeof value !== 'string' || !URL.canParse(value.trim())) {
    return 'invalid';
  }
  const url = new URL(value.trim());
  const isSecure = url.protocol === 'https:';
  const isLocal = url.protocol === 'http:' && LOCAL_HOSTS.has(url.hostname);
  if ((!isSecure && !isLocal) || url.username !== '' || url.password !== '') {
    return 'invalid';
  }
  return url.href;
};

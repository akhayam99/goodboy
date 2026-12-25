type Params = { readonly domain: string };

const SECOND_LEVELS: ReadonlySet<string> = new Set(['co', 'com', 'org', 'net', 'gov', 'ac']);

export const registrableDomainOf = ({ domain }: Params): string => {
  const labels = domain.split('.');
  const second = labels.at(-2) ?? '';
  const isDeep = (labels.at(-1) ?? '').length === 2 && SECOND_LEVELS.has(second);
  return labels.slice(isDeep ? -3 : -2).join('.');
};

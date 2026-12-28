import { sharedSuffixOf } from './sharedSuffixOf';

type Params = { readonly domain: string };

const SECOND_LEVELS: ReadonlySet<string> = new Set([
  'ac',
  'co',
  'com',
  'edu',
  'gob',
  'gouv',
  'gov',
  'govt',
  'gv',
  'ltd',
  'mil',
  'ne',
  'net',
  'nhs',
  'nic',
  'or',
  'org',
  'plc',
  'sch',
]);

export const registrableDomainOf = ({ domain }: Params): string => {
  const labels = domain.split('.');
  const second = labels.at(-2) ?? '';
  const isCountry = (labels.at(-1) ?? '').length === 2;
  const shared = sharedSuffixOf({ domain });
  if (shared !== null) {
    return labels.slice(-shared.split('.').length - 1).join('.');
  }
  const isDeep = isCountry && SECOND_LEVELS.has(second);
  return labels.slice(isDeep ? -3 : -2).join('.');
};

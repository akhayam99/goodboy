import { SHARED_SUFFIXES } from './SHARED_SUFFIXES';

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
  const isShared = SHARED_SUFFIXES.has(labels.slice(-2).join('.'));
  const isDeep = isShared || (isCountry && SECOND_LEVELS.has(second));
  return labels.slice(isDeep ? -3 : -2).join('.');
};

import { SHARED_SUFFIXES } from './SHARED_SUFFIXES';

type Params = { readonly domain: string };

export const sharedSuffixOf = ({ domain }: Params): string | null => {
  const labels = domain.split('.');
  const endings = [labels.slice(-3).join('.'), labels.slice(-2).join('.')];
  return endings.find((ending) => SHARED_SUFFIXES.has(ending)) ?? null;
};

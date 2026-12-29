import { SHARED_SUFFIXES } from './SHARED_SUFFIXES';

type Params = { readonly domain: string };

const REGIONAL_BUCKETS =
  /(?:^|\.)(s3(?:-website|-accelerate)?(?:\.dualstack)?(?:[.-][a-z]{2}(?:-[a-z]{1,12}){1,3}-\d)?\.amazonaws\.com(?:\.cn)?)$/;

export const sharedSuffixOf = ({ domain }: Params): string | null => {
  const buckets = REGIONAL_BUCKETS.exec(domain)?.[1];
  if (buckets !== undefined) {
    return buckets;
  }
  const labels = domain.split('.');
  const endings = [labels.slice(-3).join('.'), labels.slice(-2).join('.')];
  return endings.find((ending) => SHARED_SUFFIXES.has(ending)) ?? null;
};

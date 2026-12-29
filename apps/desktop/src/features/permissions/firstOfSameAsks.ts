import { sameAskKeyOf } from '../../store/slices/permissions/sameAskKeyOf';
import type { OpenPermissionAsk } from './openPermissionAsksOf';

type Params = {
  readonly asks: ReadonlyArray<OpenPermissionAsk>;
};

export const firstOfSameAsks = ({ asks }: Params): ReadonlyArray<OpenPermissionAsk> => {
  const seen = new Set<string>();
  return asks.filter((ask) => {
    const key = sameAskKeyOf(ask);
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
};

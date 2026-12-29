import { sameAskKeyOf } from '../../store/slices/permissions/sameAskKeyOf';
import type { OpenPermissionAsk } from './openPermissionAsksOf';

type Params = {
  readonly asks: ReadonlyArray<OpenPermissionAsk>;
  readonly item: OpenPermissionAsk;
};

export const sameAsksOf = ({ asks, item }: Params): ReadonlyArray<OpenPermissionAsk> => {
  const key = sameAskKeyOf(item);
  return asks.filter((ask) => ask.toolUseId !== item.toolUseId && sameAskKeyOf(ask) === key);
};

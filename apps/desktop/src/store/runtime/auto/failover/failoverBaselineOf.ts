import type { ProviderFailureClass } from '@goodboy/core/providers';
import type { AutoJsonObject } from '@goodboy/db';
import type { ProviderId } from '@goodboy/types';
import { isRecord } from '@goodboy/types/helpers';

type Params = {
  readonly baseline: unknown;
  readonly from: ProviderId;
  readonly failure: ProviderFailureClass;
  readonly tail: string;
  readonly isHeld: boolean;
};

export const failoverBaselineOf = ({
  baseline,
  from,
  failure,
  tail,
  isHeld,
}: Params): AutoJsonObject => {
  const kept = isRecord(baseline)
    ? Object.entries(baseline).filter(([key]) => key !== 'failover')
    : [];
  return { ...Object.fromEntries(kept), failover: { from, failure, tail, isHeld } };
};

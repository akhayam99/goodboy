import { failoverClassOf } from '@goodboy/core/auto';
import type { ProviderFailureClass } from '@goodboy/core/providers';
import { PROVIDER_IDS, type ProviderId } from '@goodboy/types';
import { isRecord } from '@goodboy/types/helpers';

export type FailoverInfo = Readonly<{
  from: ProviderId;
  failure: ProviderFailureClass;
  tail: string;
  isHeld: boolean;
  isAsked: boolean;
  nextCheckAt: number;
}>;

type Params = {
  readonly baseline: unknown;
};

export const failoverOf = ({ baseline }: Params): FailoverInfo | null => {
  if (!isRecord(baseline)) {
    return null;
  }
  const failover = baseline['failover'];
  if (!isRecord(failover)) {
    return null;
  }
  const from = PROVIDER_IDS.find((candidate) => candidate === failover['from']);
  const failure = failoverClassOf({
    failure: typeof failover['failure'] === 'string' ? failover['failure'] : null,
  });
  if (from === undefined || failure === null) {
    return null;
  }
  return {
    from,
    failure,
    tail: typeof failover['tail'] === 'string' ? failover['tail'] : '',
    isHeld: failover['isHeld'] === true,
    isAsked: failover['isAsked'] === true,
    nextCheckAt: typeof failover['nextCheckAt'] === 'number' ? failover['nextCheckAt'] : 0,
  };
};

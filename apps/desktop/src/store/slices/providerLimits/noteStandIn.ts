import type { ProviderStandIn } from '../../../features/providers/failure/providerFailureTypes';
import { standInLineOf } from '../../../features/providers/failure/standInLineOf';
import type { GetFn } from '../../slice-types';

type Params = {
  readonly get: GetFn;
  readonly standIn: ProviderStandIn;
};

export const noteStandIn = ({ get, standIn }: Params): void => {
  const { kind } = standIn.out.cause;
  if (kind !== 'usage_limit' && kind !== 'authentication') {
    return;
  }
  const coalesceKey = `provider-stand-in:${standIn.out.providerId}`;
  const title = standInLineOf({ standIn });
  const isTold = get().notifications.some(
    (notification) => notification.coalesceKey === coalesceKey && notification.title === title,
  );
  if (isTold) {
    return;
  }
  void get().emitNotification({ kind: 'provider-stand-in', severity: 'info', title, coalesceKey });
};

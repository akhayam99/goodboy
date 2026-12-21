import type { AutoDelegation } from '@goodboy/db';

type Params = {
  readonly delegation: AutoDelegation;
};

export const isAutoDelegationDeclined = ({ delegation }: Params): boolean =>
  delegation.state === 'settled' &&
  delegation.outcome === 'stopped' &&
  delegation.reason === 'declined';

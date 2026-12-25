import type { AutoDelegation } from '@goodboy/db';
import { displayPlacesOf } from '../displayPlacesOf';
import { displayTextOf } from '../displayTextOf';

type Params = {
  readonly delegation: Pick<AutoDelegation, 'target'>;
};

export const delegationProjectOf = ({ delegation }: Params): string | null => {
  const mount = delegation.target['mountName'];
  if (typeof mount !== 'string') {
    return null;
  }
  const places = displayPlacesOf({ delegations: [delegation] });
  const name = displayTextOf({ text: mount, places });
  return name === '' ? null : name;
};

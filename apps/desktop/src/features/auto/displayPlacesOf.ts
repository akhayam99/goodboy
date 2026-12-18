import type { AutoDelegation } from '@goodboy/db';
import type { DisplayPlace } from './displayTextOf';
import { textField } from './chat/readJson';

type Params = {
  readonly delegations: ReadonlyArray<Pick<AutoDelegation, 'target'>>;
};

export const displayPlacesOf = ({ delegations }: Params): ReadonlyArray<DisplayPlace> =>
  delegations.flatMap((delegation): ReadonlyArray<DisplayPlace> => {
    const key = textField({ source: delegation.target, key: 'mountId' });
    const area = textField({ source: delegation.target, key: 'mountName' });
    const branch = textField({ source: delegation.target, key: 'branch' });
    if (key === null || area === null) {
      return [];
    }
    return [{ key, label: branch === null ? area : `${area} on ${branch}` }];
  });

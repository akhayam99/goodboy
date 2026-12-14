import type { AutoDelegation } from '@goodboy/db';
import { textFieldOf } from '../../../../shared/utils/textFieldOf';

type Params = {
  readonly routing: AutoDelegation['routing'];
};

export const askedEffortOf = ({ routing }: Params): string | undefined => {
  if (routing['effortAsked'] === null) {
    return undefined;
  }
  return (
    textFieldOf({ source: routing, key: 'effortAsked' }) ??
    textFieldOf({ source: routing, key: 'effort' }) ??
    undefined
  );
};

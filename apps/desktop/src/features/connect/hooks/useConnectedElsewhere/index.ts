import { useState } from 'react';
import type { IntegrationKeyStatus } from '../../../../store/slices/integrations/state';
import type { KeyBinding } from '../../../../store/slices/integrations/verifyKey';

type Params = {
  readonly binding: KeyBinding | null;
  readonly status: IntegrationKeyStatus | null;
};

type StatusParams = Pick<Params, 'status'>;

const isBroken = ({ status }: StatusParams): boolean =>
  status === 'refused' || status === 'missing';

export const useConnectedElsewhere = ({ binding, status }: Params): boolean => {
  const [wasMissing] = useState(binding === null);
  const [wasBroken] = useState(isBroken({ status }));
  if (wasMissing) {
    return binding !== null;
  }
  return wasBroken && status === 'works';
};

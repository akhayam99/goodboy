import { useMemo } from 'react';
import type { PortRow } from '@goodboy/core/monitoring';
import type { PortLayer } from '../../../actions/kinds/port';
import type { PortActionTarget } from '../../../actions/types';
import { portLabel } from '../../portLabel';
import { usePortOwnerPresentation } from '../usePortOwnerPresentation';
import { portTargetOf } from '../../portTarget';

type Params = {
  readonly row: PortRow;
  readonly layer: PortLayer;
  readonly isProcess?: boolean;
};

export const usePortTarget = ({ row, layer, isProcess = false }: Params): PortActionTarget => {
  const ownerLabel = usePortOwnerPresentation({ row })?.label ?? null;
  const description = portLabel({ row });
  return useMemo(
    () => portTargetOf({ row, layer, description, ownerLabel, isProcess }),
    [row, layer, description, ownerLabel, isProcess],
  );
};

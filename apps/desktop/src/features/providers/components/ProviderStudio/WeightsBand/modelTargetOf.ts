import type { WeightClass } from '@goodboy/types/weights';
import type { ObjectTarget } from '../../../../actions/types';
import { PROVIDER_LABEL } from '../../../providerLabel';
import { WEIGHT_COPY } from './weightCopy';
import { WEIGHT_ORDER } from './weightOrder';
import type { WeightRow } from './weightViewOf';

type MoveParams = {
  readonly row: WeightRow;
  readonly weight: WeightClass;
};

type RowParams = {
  readonly row: WeightRow;
};

type SwitchParams = RowParams & {
  readonly isOn: boolean;
};

export type ModelRowHandlers = {
  readonly onMove: (params: MoveParams) => Promise<void>;
  readonly onReset: (params: RowParams) => Promise<void>;
  readonly onSwitch: (params: SwitchParams) => Promise<void>;
};

type Params = RowParams & {
  readonly handlers: ModelRowHandlers;
};

export const modelTargetOf = ({ row, handlers }: Params): ObjectTarget => ({
  kind: 'model',
  facts: {
    provider: PROVIDER_LABEL[row.provider],
    choices: WEIGHT_ORDER.filter((weight) => weight !== row.weight).map((weight) => ({
      weight,
      label: WEIGHT_COPY[weight].label,
    })),
    isMoved: row.isMoved,
    isLastOn: row.isLastOn,
    onMove: ({ weight }) => handlers.onMove({ row, weight }),
    onReset: () => handlers.onReset({ row }),
    onTurnOff: () => handlers.onSwitch({ row, isOn: false }),
  },
});

import type { AutoDelegation } from '@goodboy/db';
import { listField, textField } from '../chat/readJson';
import type { RunGraphTry } from './runGraphTypes';

type Params = {
  readonly attempts: ReadonlyArray<AutoDelegation>;
};

type FailoversParams = {
  readonly delegation: AutoDelegation;
};

const failoversOf = ({ delegation }: FailoversParams): ReadonlyArray<string> =>
  listField({ source: delegation.result, key: 'failovers' }).flatMap((value) =>
    typeof value === 'string' && value.trim() !== '' ? [value.trim()] : [],
  );

export const triesOf = ({ attempts }: Params): ReadonlyArray<RunGraphTry> =>
  [...attempts]
    .sort((first, second) => second.createdAt - first.createdAt)
    .map((delegation) => ({
      delegationId: delegation.id,
      atMs: delegation.createdAt,
      settledAtMs: delegation.settledAt,
      outcome: delegation.outcome,
      provider: textField({ source: delegation.routing, key: 'provider' }),
      model: textField({ source: delegation.routing, key: 'model' }),
      failovers: failoversOf({ delegation }),
    }));

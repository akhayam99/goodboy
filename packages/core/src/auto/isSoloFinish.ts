import { isDeclaredNotOk } from './isDeclaredNotOk';
import { runMoveOf, type MoveDelegation } from './runMoveOf';

export type SoloDelegation = MoveDelegation;

export type IsSoloFinishParams = {
  readonly delegations: ReadonlyArray<SoloDelegation>;
  readonly generation: number;
  readonly outcome?: string | null;
  readonly result?: unknown;
};

export const isSoloFinish = ({
  delegations,
  generation,
  outcome,
  result,
}: IsSoloFinishParams): boolean => {
  if (runMoveOf({ delegations, generation }) !== 'solo') {
    return false;
  }
  const own = delegations.filter((delegation) => delegation.generation === generation);
  const last = own[own.length - 1];
  if ((outcome ?? last?.outcome) !== 'completed') {
    return false;
  }
  return !isDeclaredNotOk({ result: result === undefined ? last?.result : result });
};

import { isDeclaredNotOk } from './isDeclaredNotOk';
import { runMoveOf, type MoveDelegation } from './runMoveOf';

export type SoloDelegation = MoveDelegation;

export type IsSoloFinishParams = {
  readonly delegations: ReadonlyArray<SoloDelegation>;
  readonly generation: number;
  readonly outcome?: string | null;
  readonly result?: unknown;
  readonly userAt: number;
};

export const isSoloFinish = ({
  delegations,
  generation,
  outcome,
  result,
  userAt,
}: IsSoloFinishParams): boolean => {
  const own = delegations.filter((delegation) => delegation.generation === generation);
  const last = own[own.length - 1];
  const measured =
    last === undefined || result === undefined
      ? delegations
      : delegations.map((delegation) => (delegation === last ? { ...last, result } : delegation));
  if (runMoveOf({ delegations: measured, generation, userAt }) !== 'solo') {
    return false;
  }
  if ((outcome ?? last?.outcome) !== 'completed') {
    return false;
  }
  return !isDeclaredNotOk({ result: result === undefined ? last?.result : result });
};

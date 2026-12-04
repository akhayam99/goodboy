import { runMoveOf, type MoveDelegation } from './runMoveOf';

export type SoloDelegation = MoveDelegation;

export type IsSoloFinishParams = {
  readonly delegations: ReadonlyArray<SoloDelegation>;
  readonly generation: number;
  readonly outcome?: string | null;
};

export const isSoloFinish = ({ delegations, generation, outcome }: IsSoloFinishParams): boolean => {
  if (runMoveOf({ delegations, generation }) !== 'solo') {
    return false;
  }
  const own = delegations.filter((delegation) => delegation.generation === generation);
  return (outcome ?? own[own.length - 1]?.outcome) === 'completed';
};

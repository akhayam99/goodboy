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
  const only = delegations.find((delegation) => delegation.generation === generation);
  return (outcome ?? only?.outcome) === 'completed';
};

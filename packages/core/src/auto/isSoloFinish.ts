const SOLO_ROLE = 'implementer';

export type SoloDelegation = Readonly<{
  generation: number;
  role: string;
  outcome: string | null;
  request: Readonly<Record<string, unknown>>;
}>;

export type IsSoloFinishParams = {
  readonly delegations: ReadonlyArray<SoloDelegation>;
  readonly generation: number;
  readonly outcome?: string | null;
};

export const isSoloFinish = ({ delegations, generation, outcome }: IsSoloFinishParams): boolean => {
  const own = delegations.filter((delegation) => delegation.generation === generation);
  const only = own[0];
  if (only === undefined || own.length !== 1) {
    return false;
  }
  if (only.request['solo'] !== true || only.role !== SOLO_ROLE) {
    return false;
  }
  return (outcome ?? only.outcome) === 'completed';
};

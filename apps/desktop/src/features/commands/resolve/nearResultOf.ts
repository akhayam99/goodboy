import type { ArgResult } from './argResult';
import { candidateOf } from './candidateOf';
import type { Ranked } from './rankEntries';

type Params = {
  readonly argName: string;
  readonly reason: string;
  readonly near: ReadonlyArray<Ranked>;
};

export const nearResultOf = ({ argName, reason, near }: Params): ArgResult =>
  near.length === 0
    ? { kind: 'notFound', reason }
    : {
        kind: 'clarify',
        argName,
        question: `${reason} Did you mean ${near.length === 1 ? 'this one' : 'one of these'}?`,
        candidates: near.map(({ entry }) => candidateOf({ entry })),
        isNear: true,
      };

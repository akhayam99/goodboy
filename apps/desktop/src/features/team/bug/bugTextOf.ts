import { BRANCH_READ } from './BRANCH_READ';
import { bugBranchesLineOf } from './bugBranchesLineOf';
import { bugPlaceNameOf } from './bugPlaceNameOf';
import type { BugFinding } from './bugLookTypes';
import { NO_CAUSE } from './NO_CAUSE';
import { SURE_WORDS } from './SURE_WORDS';

type Params = { readonly finding: BugFinding };

export const bugTextOf = ({
  finding: { cause, sure, places, proof, unknown, lookedAt, branches },
}: Params): string =>
  [
    cause ?? `${NO_CAUSE}.`,
    ...(places.length === 0
      ? []
      : [`Where: ${places.map((place) => bugPlaceNameOf({ place })).join(', ')}`]),
    ...(branches.length === 0 ? [] : [`${BRANCH_READ}: ${bugBranchesLineOf({ branches })}`]),
    ...(sure === null ? [] : [SURE_WORDS[sure]]),
    ...(proof === null ? [] : [`To prove it: ${proof}`]),
    ...(unknown === null ? [] : [`Not found out: ${unknown}`]),
    ...(cause !== null || lookedAt === null ? [] : [`Looked at: ${lookedAt}`]),
  ].join('\n');

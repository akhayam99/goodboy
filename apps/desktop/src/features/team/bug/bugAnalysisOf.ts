import { formatDate } from '../../../shared/utils/time/formatDate';
import { BRANCH_READ } from './BRANCH_READ';
import { bugBranchesLineOf } from './bugBranchesLineOf';
import { bugPlaceNameOf } from './bugPlaceNameOf';
import type { BugFinding, BugPlace } from './bugLookTypes';
import { NO_CAUSE } from './NO_CAUSE';
import { SHORT_SHA } from './SHORT_SHA';
import { SURE_WORDS } from './SURE_WORDS';

type Params = { readonly finding: BugFinding };

type PlaceParams = { readonly place: BugPlace };

const HEADING = 'Analysis:';

const changedPlaceOf = ({ place }: PlaceParams): string => {
  const { change } = place;
  const name = `\`${bugPlaceNameOf({ place })}\``;
  return change?.kind === 'committed'
    ? `${name}, last changed ${formatDate({ at: change.changedAt * 1000 })} in ${change.sha.slice(0, SHORT_SHA)}`
    : name;
};

export const bugAnalysisOf = ({
  finding: { cause, sure, places, proof, unknown, lookedAt, branches },
}: Params): string =>
  [
    HEADING,
    cause ?? `${NO_CAUSE}.`,
    ...(places.length === 0
      ? []
      : [`Where: ${places.map((place) => changedPlaceOf({ place })).join('; ')}`]),
    ...(branches.length === 0 ? [] : [`${BRANCH_READ}: ${bugBranchesLineOf({ branches })}`]),
    ...(sure === null ? [] : [SURE_WORDS[sure]]),
    ...(proof === null ? [] : [`To prove it: ${proof}`]),
    ...(unknown === null ? [] : [`Not found out: ${unknown}`]),
    ...(cause !== null || lookedAt === null ? [] : [`Looked at: ${lookedAt}`]),
  ].join('\n\n');

import { joinFacts } from '../../../../shared/utils/joinFacts';
import type { ArtifactState } from '../../artifactStateOf';

type Params = {
  readonly kind: string;
  readonly state: ArtifactState | null;
};

export const artifactLineOf = ({ kind, state }: Params): string => {
  if (state === null || state.group === 'read') {
    return kind;
  }
  return joinFacts({
    facts: [kind, state.label, state.detail === kind ? null : state.detail],
  });
};

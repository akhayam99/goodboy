import type { SessionArtifact } from '@goodboy/types';
import { joinFacts } from '../../../../shared/utils/joinFacts';
import { artifactMetaFields } from './artifactMetaFields';

type Params = {
  readonly artifact: SessionArtifact;
  readonly author: string | undefined;
};

export const artifactFactsOf = ({ artifact, author }: Params): string => {
  const { eyebrowLabel, dateLabel } = artifactMetaFields({ artifact });
  return joinFacts({ facts: [eyebrowLabel, dateLabel, `v${artifact.revision}`, author] });
};

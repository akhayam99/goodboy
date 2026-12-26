import type { ActionPlacement } from '../types';
import type { ArtifactFacts } from './artifact';

type Params = {
  readonly facts: Pick<ArtifactFacts, 'status'>;
};

export const artifactCopyPlacementOf = ({ facts }: Params): ActionPlacement =>
  facts.status === 'discarded' ? 'palette' : 'everywhere';

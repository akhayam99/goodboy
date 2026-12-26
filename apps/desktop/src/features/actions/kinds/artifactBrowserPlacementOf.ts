import type { ActionPlacement, ActionViewing } from '../types';
import type { ArtifactFacts } from './artifact';

type Params = {
  readonly facts: Pick<ArtifactFacts, 'kind' | 'status'>;
  readonly viewing?: ActionViewing | null;
};

export const artifactBrowserPlacementOf = ({ facts, viewing }: Params): ActionPlacement =>
  facts.status !== 'discarded' && (facts.kind === 'wireframe' || viewing?.kind === 'artifact')
    ? 'everywhere'
    : 'palette';

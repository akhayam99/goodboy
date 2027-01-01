import type { SliceDeps } from '../../slice-types';
import {
  expireArtifactScouts,
  joinArtifactScouts,
  recoverArtifactScouts,
  startReportScouts,
  startWireframeScouts,
  stopArtifactGeneration,
} from './artifactScoutRun';

export const createArtifactScoutActions = ({ set, get }: SliceDeps) => ({
  startWireframeScouts: startWireframeScouts(set, get),
  startReportScouts: startReportScouts(set, get),
  joinArtifactScouts: joinArtifactScouts(set, get),
  expireArtifactScouts: expireArtifactScouts(set, get),
  recoverArtifactScouts: recoverArtifactScouts(set, get),
  stopArtifactGeneration: stopArtifactGeneration(set, get),
});

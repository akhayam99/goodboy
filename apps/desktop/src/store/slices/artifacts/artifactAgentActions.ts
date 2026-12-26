import type { SliceDeps } from '../../slice-types';
import { spawnReportAgent } from './spawnReportAgent';
import { spawnWireframeAgent } from './spawnWireframeAgent';

export const createArtifactAgentActions = ({ get }: SliceDeps) => ({
  spawnReportAgent: spawnReportAgent(get),
  spawnWireframeAgent: spawnWireframeAgent(get),
});

import { addAcpAgent } from './addAcpAgent';
import { loadAcpAgents } from './loadAcpAgents';
import { removeAcpAgent } from './removeAcpAgent';
import type { SliceDeps } from '../../slice-types';

export const createAcpAgentsSlice = ({ set, get }: SliceDeps) => ({
  loadAcpAgents: loadAcpAgents({ set }),
  addAcpAgent: addAcpAgent({ set, get }),
  removeAcpAgent: removeAcpAgent({ set, get }),
});

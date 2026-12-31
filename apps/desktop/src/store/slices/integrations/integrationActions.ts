import type { SliceDeps } from '../../slice-types';
import { disconnectIntegration } from './disconnectIntegration';
import { saveToolConnection } from './saveToolConnection';

export const createIntegrationActions = ({ set, get }: SliceDeps) => ({
  disconnectIntegration: disconnectIntegration(set, get),
  saveToolConnection: saveToolConnection({ set, get }),
});

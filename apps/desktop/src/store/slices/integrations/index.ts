import { checkIntegrationKey } from './checkIntegrationKey';
import { checkTools } from './checkTools';
import { disconnectIntegration } from './disconnectIntegration';
import { forgetIntegrationCredential } from './forgetIntegrationCredential';
import { loadIntegrationCredentials } from './loadIntegrationCredentials';
import { loadIntegrations } from './loadIntegrations';
import { noteToolUseCounts } from './noteToolUseCounts';
import { refreshViewerIdentity } from './refreshViewerIdentity';
import { saveToolConnection } from './saveToolConnection';
import { createToolNeedsSlice } from '../tool-needs';
import { updateSlackConfig } from './updateSlackConfig';
import type { SliceDeps } from '../../slice-types';

export const createIntegrationsSlice = ({ set, get }: SliceDeps) => {
  return {
    ...createToolNeedsSlice({ set, get }),
    loadIntegrations: loadIntegrations(set, get),
    refreshViewerIdentity: refreshViewerIdentity({ set, get }),
    checkTools: checkTools({ set, get }),
    loadIntegrationCredentials: loadIntegrationCredentials(set),
    forgetIntegrationCredential: forgetIntegrationCredential(set, get),
    disconnectIntegration: disconnectIntegration(set, get),
    updateSlackConfig: updateSlackConfig({ set, get }),
    checkIntegrationKey: checkIntegrationKey({ set, get }),
    saveToolConnection: saveToolConnection({ set, get }),
    noteToolUseCounts: noteToolUseCounts({ set, get }),
  };
};

import { cancelProviderConnect } from './cancelProviderConnect';
import { checkProviderAvailability } from './checkProviderAvailability';
import { ensureFreshAvailability } from './ensureFreshAvailability';
import { markProviderFailure } from './markProviderFailure';
import { clearModelUnavailable } from './clearModelUnavailable';
import { forgetListedModels } from './forgetListedModels';
import { learnListedModels } from './learnListedModels';
import { listedModelsWriter } from './listedModelsWriter';
import { clearModelsOfOtherPlan } from './clearModelsOfOtherPlan';
import { clearRefusedModels } from './clearRefusedModels';
import { followHiddenModelsCatalog } from './followHiddenModelsCatalog';
import { learnAccountModelsUnavailable } from './learnAccountModelsUnavailable';
import { learnModelUnavailable } from './learnModelUnavailable';
import { unavailableModelsWriter } from './unavailableModelsWriter';
import { connectProvider } from './connectProvider';
import { dismissProviderConnect } from './dismissProviderConnect';
import { hydrateCliRequirements } from './hydrateCliRequirements';
import { learnCliRequirement } from './learnCliRequirement';
import { logoutProvider } from './logoutProvider';
import { probeAgent } from './probeAgent';
import { refreshProviders } from './refreshProviders';
import { testProviderConnection } from './testProviderConnection';
import { updateProviderCli } from './updateProviderCli';
import { createCustomProvidersSlice } from '../customProviders';
import { createAcpAgentsSlice } from '../acpAgents';
import type { SliceDeps } from '../../slice-types';

export type { ProviderConnectPhase, ProviderConnectStep } from './types';

export const createProvidersSlice = ({ set, get }: SliceDeps) => {
  const writeUnavailableModels = unavailableModelsWriter({ set, get });
  const writeListedModels = listedModelsWriter({ set, get });
  return {
    ...createCustomProvidersSlice({ set, get }),
    ...createAcpAgentsSlice({ set, get }),
    testProviderConnection: testProviderConnection({ set, get }),
    refreshProviders: refreshProviders({ set, get }),
    checkProviderAvailability: checkProviderAvailability({ set, get }),
    ensureFreshAvailability: ensureFreshAvailability({ get }),
    markProviderFailure: markProviderFailure({ set, get }),
    probeAgent: probeAgent({ set, get }),
    logoutProvider: logoutProvider(set, get),
    connectProvider: connectProvider(set, get),
    cancelProviderConnect: cancelProviderConnect(set, get),
    dismissProviderConnect: dismissProviderConnect(set),
    updateProviderCli: updateProviderCli(set, get),
    hydrateCliRequirements: hydrateCliRequirements(set, get),
    learnCliRequirement: learnCliRequirement(set, get),
    learnModelUnavailable: learnModelUnavailable({ write: writeUnavailableModels }),
    learnAccountModelsUnavailable: learnAccountModelsUnavailable({ write: writeUnavailableModels }),
    clearModelsOfOtherPlan: clearModelsOfOtherPlan({ write: writeUnavailableModels }),
    clearRefusedModels: clearRefusedModels({ write: writeUnavailableModels }),
    followHiddenModelsCatalog: followHiddenModelsCatalog({ get }),
    learnListedModels: learnListedModels({
      write: writeUnavailableModels,
      writeListed: writeListedModels,
    }),
    forgetListedModels: forgetListedModels({ writeListed: writeListedModels }),
    clearModelUnavailable: clearModelUnavailable({ write: writeUnavailableModels }),
  };
};

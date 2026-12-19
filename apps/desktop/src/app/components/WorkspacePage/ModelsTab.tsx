import { DefaultsBands } from '../../../features/providers/components/ProviderStudio/DefaultsPanel/DefaultsBands';
import { EveryRunModels } from '../../../features/workflows/components/EveryRun/EveryRunModels';
import type { WorkspaceTabProps } from './tabProps';

export const ModelsTab = ({ workspaceId }: WorkspaceTabProps) => (
  <>
    <DefaultsBands workspaceId={workspaceId} />
    <EveryRunModels workspaceId={workspaceId} />
  </>
);

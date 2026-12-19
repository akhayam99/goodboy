import { DefaultsBands } from '../../../providers/components/ProviderStudio/DefaultsPanel/DefaultsBands';
import type { WorkspaceTabProps } from './tabProps';

export const ModelsTab = ({ workspaceId }: WorkspaceTabProps) => (
  <DefaultsBands workspaceId={workspaceId} />
);

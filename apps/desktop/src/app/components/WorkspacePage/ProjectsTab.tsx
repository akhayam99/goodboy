import { WorkspacePageBody } from '../../../features/settings/components/SettingsStudio/WorkspacePageBody';
import type { WorkspaceTabProps } from './tabProps';

export const ProjectsTab = ({ workspaceId, section, requestClose }: WorkspaceTabProps) => (
  <WorkspacePageBody
    workspaceId={workspaceId}
    page="projects"
    {...(section !== null && { section })}
    requestClose={requestClose}
  />
);

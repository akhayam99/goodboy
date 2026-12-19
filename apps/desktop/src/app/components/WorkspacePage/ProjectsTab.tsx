import { WorkspaceDisconnectBand } from '../../../features/settings/components/SettingsStudio/WorkspaceDisconnectBand';
import { WorkspaceProjectsSection } from '../../../features/settings/components/SettingsStudio/WorkspaceProjectsSection';
import {
  isFolderOptionsSection,
  isTrackWithGitSection,
} from '../../../features/workspace/workspaceAddressOf';
import { WorkspaceDetailsForm } from '../../../shared/components/WorkspaceDetailsForm';
import type { WorkspaceTabProps } from './tabProps';

export const ProjectsTab = ({ workspaceId, section, requestClose }: WorkspaceTabProps) => (
  <>
    <WorkspaceDetailsForm workspaceId={workspaceId} />
    <WorkspaceProjectsSection
      workspaceId={workspaceId}
      isTrackWithGit={isTrackWithGitSection({ section })}
      isFolderOptions={isFolderOptionsSection({ section })}
    />
    <WorkspaceDisconnectBand workspaceId={workspaceId} requestClose={requestClose} />
  </>
);

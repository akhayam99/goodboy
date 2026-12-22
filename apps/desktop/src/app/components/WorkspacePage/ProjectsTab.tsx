import { WorkspaceDisconnectBand } from '../../../features/settings/components/SettingsStudio/WorkspaceDisconnectBand';
import { WorkspaceProjectsSection } from '../../../features/settings/components/SettingsStudio/WorkspaceProjectsSection';
import {
  isFolderOptionsSection,
  isTrackWithGitSection,
} from '../../../features/workspace/workspaceAddressOf';
import { projectIdOfSection } from '../../../features/workspace/projectSection';
import { useSettingRowAnchor } from '../../../features/settings/settingRowAnchor';
import { WorkspaceDetailsForm } from '../../../shared/components/WorkspaceDetailsForm';
import type { WorkspaceTabProps } from './tabProps';

export const ProjectsTab = ({ workspaceId, section, requestClose }: WorkspaceTabProps) => {
  const nameAnchor = useSettingRowAnchor({ rowKey: 'workspace-name' });
  return (
    <>
      <WorkspaceDetailsForm workspaceId={workspaceId} nameAnchor={nameAnchor} />
      <WorkspaceProjectsSection
        workspaceId={workspaceId}
        isTrackWithGit={isTrackWithGitSection({ section })}
        isFolderOptions={isFolderOptionsSection({ section })}
        focusedProjectId={projectIdOfSection({ section })}
      />
      <WorkspaceDisconnectBand workspaceId={workspaceId} requestClose={requestClose} />
    </>
  );
};

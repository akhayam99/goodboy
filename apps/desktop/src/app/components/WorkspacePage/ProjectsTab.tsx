import { WorkspaceDisconnectBand } from '../../../features/settings/components/SettingsStudio/WorkspaceDisconnectBand';
import { WorkspaceProjectsSection } from '../../../features/settings/components/SettingsStudio/WorkspaceProjectsSection';
import { useAppStore } from '../../../store';
import {
  isDetailsSection,
  isFolderOptionsSection,
  isTrackWithGitSection,
} from '../../../features/workspace/workspaceAddressOf';
import { projectIdOfSection } from '../../../features/workspace/projectSection';
import { useSettingRowAnchor } from '../../../features/settings/settingRowAnchor';
import { RepoEntry } from '../../../features/workspace/components/RepoEntry';
import { WorkspaceDetailsForm } from '../../../shared/components/WorkspaceDetailsForm';
import type { WorkspaceTabProps } from './tabProps';

export const ProjectsTab = ({ workspaceId, section, requestClose }: WorkspaceTabProps) => {
  const nameAnchor = useSettingRowAnchor({ rowKey: 'workspace-name' });
  const amendStudio = useAppStore((state) => state.amendStudio);
  const closeDetails = () =>
    amendStudio({ studio: { kind: 'workspace', tab: 'projects', section: null } });
  return (
    <>
      {isDetailsSection({ section }) ? (
        <WorkspaceDetailsForm
          workspaceId={workspaceId}
          nameAnchor={nameAnchor}
          onClose={closeDetails}
        />
      ) : null}
      <RepoEntry workspaceId={workspaceId} />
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

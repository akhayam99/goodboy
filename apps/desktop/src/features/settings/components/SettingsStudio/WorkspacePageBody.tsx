import type { ReactNode } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { PermissionsSettings } from '../../../permissions/components/PermissionsSettings';
import { WorkspaceStorageNotice } from '../../../storage/components/WorkspaceStorageNotice';
import { WorkspaceAfterMergeSection } from './WorkspaceAfterMergeSection';
import { WorkspaceBranchNamingBand } from './WorkspaceBranchNamingBand';
import { MergeReachSection } from './MergeReachSection';
import { RepoTrustSection } from './RepoTrustSection';
import { SecurityFindingsSection } from './SecurityFindingsSection';
import { WorkspaceProfileSection } from './WorkspaceProfileSection';
import { WorkspaceProjectsSection } from './WorkspaceProjectsSection';
import { WorkspaceReviewRepliesSection } from './WorkspaceReviewRepliesSection';
import { WorkspaceNameBand } from './WorkspaceNameBand';
import { WorkspaceDisconnectBand } from './WorkspaceDisconnectBand';
import { isFolderOptionsSection, isTrackWithGitSection, type PlanPage } from './workspacePages';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly page: PlanPage;
  readonly section?: string;
  readonly requestClose: () => void;
};

export const WorkspacePageBody = ({
  workspaceId,
  page,
  section,
  requestClose,
}: Props): ReactNode => {
  switch (page) {
    case 'projects':
      return (
        <>
          <WorkspaceNameBand workspaceId={workspaceId} />
          <WorkspaceProjectsSection
            workspaceId={workspaceId}
            isTrackWithGit={isTrackWithGitSection({ section })}
            isFolderOptions={isFolderOptionsSection({ section })}
          />
          <WorkspaceStorageNotice workspaceId={workspaceId} />
          <WorkspaceDisconnectBand workspaceId={workspaceId} requestClose={requestClose} />
        </>
      );
    case 'profile':
      return <WorkspaceProfileSection workspaceId={workspaceId} />;
    case 'general':
      return null;
    case 'branches':
      return (
        <>
          <WorkspaceBranchNamingBand workspaceId={workspaceId} />
          <WorkspaceAfterMergeSection workspaceId={workspaceId} />
        </>
      );
    case 'review-replies':
      return <WorkspaceReviewRepliesSection workspaceId={workspaceId} />;
    case 'permissions':
      return (
        <>
          <MergeReachSection workspaceId={workspaceId} />
          <PermissionsSettings
            workspaceId={workspaceId}
            afterRules={
              <>
                <RepoTrustSection workspaceId={workspaceId} />
                <SecurityFindingsSection workspaceId={workspaceId} />
              </>
            }
          />
        </>
      );
    default: {
      const exhaustive: never = page;
      return exhaustive;
    }
  }
};

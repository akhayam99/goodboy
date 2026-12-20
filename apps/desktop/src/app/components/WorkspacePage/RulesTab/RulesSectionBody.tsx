import type { ReactNode } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { ProviderLimitsBand } from '../../../../features/budget/components/ProviderLimitsBand';
import { WorkspaceDefaultModeBand } from '../../../../features/settings/components/SettingsStudio/WorkspaceDefaultModeBand';
import { PermissionsSettings } from '../../../../features/permissions/components/PermissionsSettings';
import { MergeReachSection } from '../../../../features/settings/components/SettingsStudio/MergeReachSection';
import { RepoTrustSection } from '../../../../features/settings/components/SettingsStudio/RepoTrustSection';
import { RunsAdvancedBand } from '../../../../features/settings/components/SettingsStudio/RunsAdvancedBand';
import { SecurityFindingsSection } from '../../../../features/settings/components/SettingsStudio/SecurityFindingsSection';
import { WorkspaceAfterMergeSection } from '../../../../features/settings/components/SettingsStudio/WorkspaceAfterMergeSection';
import { WorkspaceBranchNamingBand } from '../../../../features/settings/components/SettingsStudio/WorkspaceBranchNamingBand';
import { WorkspaceProfileSection } from '../../../../features/settings/components/SettingsStudio/WorkspaceProfileSection';
import { WorkspaceReviewRepliesSection } from '../../../../features/settings/components/SettingsStudio/WorkspaceReviewRepliesSection';
import { GuidanceBand } from '../../../../features/workflows/components/WorkflowRulesPanel/GuidanceBand';
import { LevelBand } from '../../../../features/workflows/components/WorkflowRulesPanel/LevelBand';
import { ReplyLengthBand } from '../../../../features/workflows/components/WorkflowRulesPanel/ReplyLengthBand';
import { SpendBand } from '../../../../features/workflows/components/WorkflowRulesPanel/SpendBand';
import type { RulesSection } from '../../../../features/workspace/rulesSection';
import { StarredProjectsRow } from './StarredProjectsRow';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly section: RulesSection;
};

export const RulesSectionBody = ({ workspaceId, section }: Props): ReactNode => {
  switch (section) {
    case 'about-you':
      return (
        <>
          <WorkspaceProfileSection workspaceId={workspaceId} />
          <ReplyLengthBand workspaceId={workspaceId} />
        </>
      );
    case 'guidance':
      return (
        <>
          <GuidanceBand workspaceId={workspaceId} />
          <StarredProjectsRow />
        </>
      );
    case 'initiative':
      return (
        <>
          <LevelBand workspaceId={workspaceId} />
          <MergeReachSection workspaceId={workspaceId} />
          <RunsAdvancedBand workspaceId={workspaceId} />
        </>
      );
    case 'permissions':
      return (
        <>
          <WorkspaceDefaultModeBand workspaceId={workspaceId} />
          <PermissionsSettings workspaceId={workspaceId} />
        </>
      );
    case 'spending':
      return (
        <>
          <SpendBand workspaceId={workspaceId} />
          <ProviderLimitsBand workspaceId={workspaceId} />
        </>
      );
    case 'trust':
      return (
        <>
          <RepoTrustSection workspaceId={workspaceId} />
          <SecurityFindingsSection workspaceId={workspaceId} />
        </>
      );
    case 'branches':
      return (
        <>
          <WorkspaceBranchNamingBand workspaceId={workspaceId} />
          <WorkspaceAfterMergeSection workspaceId={workspaceId} />
        </>
      );
    case 'replies-and-commits':
      return <WorkspaceReviewRepliesSection workspaceId={workspaceId} />;
    default: {
      const exhaustive: never = section;
      return exhaustive;
    }
  }
};
